import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  applyTransactions,
  aggregatePortfolio,
  markToMarket,
  Transaction as DomainTx,
} from '@market-monitor/domain';
import { PrismaService } from '../../prisma/prisma.module';
import { InstrumentsService } from '../instruments/instruments.service';
import { QueueService } from '../jobs/queue.service';
import { MarketSyncService } from '../market-data/market-sync.service';

@Injectable()
export class PortfolioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly instruments: InstrumentsService,
    private readonly queues: QueueService,
    private readonly sync: MarketSyncService,
  ) {}

  async getPortfolio(userId: string) {
    const portfolio = await this.prisma.portfolio.findUnique({ where: { userId } });
    if (!portfolio) throw new NotFoundException('Portfolio not found');
    return portfolio;
  }

  async listTransactions(userId: string) {
    const portfolio = await this.getPortfolio(userId);
    const txs = await this.prisma.transaction.findMany({
      where: { portfolioId: portfolio.id },
      include: { instrument: true },
      orderBy: { tradedOn: 'desc' },
    });
    return txs.map((t) => ({
      id: t.id,
      type: t.type,
      quantity: t.quantity.toString(),
      price: t.price.toString(),
      fee: t.fee.toString(),
      currency: t.currency,
      tradedOn: t.tradedOn.toISOString().slice(0, 10),
      instrumentId: t.instrumentId,
      instrumentName: t.instrument?.name ?? null,
      providerSymbol: t.instrument?.providerSymbol ?? null,
    }));
  }

  async addTransaction(
    userId: string,
    dto: {
      type: string;
      quantity: string;
      price: string;
      fee?: string;
      currency: string;
      tradedOn: string;
      instrumentId?: string;
      providerSymbol?: string;
      name?: string;
      instrumentType?: string;
      exchangeCode?: string;
      isin?: string;
    },
  ) {
    const portfolio = await this.getPortfolio(userId);
    const type = dto.type;
    if (!['buy', 'sell', 'deposit', 'withdrawal'].includes(type)) {
      throw new BadRequestException('Invalid transaction type');
    }

    let instrumentId = dto.instrumentId ?? null;
    if ((type === 'buy' || type === 'sell') && !instrumentId) {
      if (!dto.providerSymbol) throw new BadRequestException('Instrument required');
      const inst = await this.instruments.resolveFromSearchHit({
        providerSymbol: dto.providerSymbol,
        name: dto.name ?? dto.providerSymbol,
        type: dto.instrumentType ?? 'other',
        currency: dto.currency,
        exchangeCode: dto.exchangeCode ?? dto.providerSymbol.split('.').pop() ?? 'US',
        isin: dto.isin,
      });
      instrumentId = inst.id;
    }

    const tx = await this.prisma.transaction.create({
      data: {
        portfolioId: portfolio.id,
        instrumentId,
        type,
        quantity: new Prisma.Decimal(dto.quantity),
        price: new Prisma.Decimal(dto.price),
        fee: new Prisma.Decimal(dto.fee ?? '0'),
        currency: dto.currency,
        tradedOn: new Date(dto.tradedOn + 'T00:00:00.000Z'),
      },
    });

    if (instrumentId) await this.queues.enqueueSyncInstrument(instrumentId);
    return { id: tx.id };
  }

  async deleteTransaction(userId: string, id: string) {
    const portfolio = await this.getPortfolio(userId);
    await this.prisma.transaction.deleteMany({ where: { id, portfolioId: portfolio.id } });
    return { ok: true };
  }

  async getHoldings(userId: string) {
    const { metrics, aggregate, instruments } = await this.compute(userId);
    return {
      holdings: metrics.map((m) => ({
        ...m,
        name: instruments.get(m.instrumentId)?.name ?? m.instrumentId,
        providerSymbol: instruments.get(m.instrumentId)?.providerSymbol ?? '',
        ticker: (instruments.get(m.instrumentId)?.providerSymbol ?? '').split('.')[0],
      })),
      summary: aggregate,
    };
  }

  async compute(userId: string) {
    const portfolio = await this.getPortfolio(userId);
    const txs = await this.prisma.transaction.findMany({
      where: { portfolioId: portfolio.id },
      orderBy: { tradedOn: 'asc' },
    });

    const domainTxs: DomainTx[] = txs.map((t) => ({
      id: t.id,
      instrumentId: t.instrumentId,
      type: t.type as DomainTx['type'],
      quantity: t.quantity.toString(),
      price: t.price.toString(),
      fee: t.fee.toString(),
      currency: t.currency,
      tradedOn: t.tradedOn.toISOString().slice(0, 10),
    }));

    const applied = applyTransactions(domainTxs);
    const ids = applied.positions.map((p) => p.instrumentId);
    const instrumentRows = await this.prisma.instrument.findMany({
      where: { id: { in: ids } },
      include: { quotes: { orderBy: { marketDate: 'desc' }, take: 1 } },
    });
    const instruments = new Map(instrumentRows.map((i) => [i.id, i]));

    const currencies = new Set(instrumentRows.map((i) => i.currency));
    currencies.add('EUR');
    const fx = await this.latestFx([...currencies]);

    const quotes = instrumentRows.map((i) => ({
      instrumentId: i.id,
      price: i.quotes[0]?.price.toString() ?? '0',
      previousClose: i.quotes[0]?.previousClose?.toString() ?? null,
      currency: i.currency,
    }));

    const cashFx = Number(fx.EUR ?? '1');
    const cashEur = (Number(applied.cash) * cashFx).toFixed(2);
    const metrics = markToMarket(applied.positions, quotes, fx);
    const aggregate = aggregatePortfolio(metrics, cashEur);

    return { metrics, aggregate, instruments, applied, portfolio };
  }

  async latestFx(currencies: string[]) {
    const load = async () => {
      const map: Record<string, string> = { EUR: '1' };
      for (const c of currencies) {
        if (c === 'EUR') continue;
        const row = await this.prisma.fxRate.findFirst({
          where: { quoteCurrency: c },
          orderBy: { rateDate: 'desc' },
        });
        if (row && Number(row.rate) > 0) map[c] = row.rate.toString();
      }
      return map;
    };
    let map = await load();
    const missing = currencies.filter((c) => c !== 'EUR' && !map[c]);
    if (missing.length) {
      await this.sync.syncFx();
      map = await load();
    }
    return map;
  }

  async createDailySnapshot(userId: string, snapshotDate = new Date()) {
    const { metrics, aggregate, portfolio } = await this.compute(userId);
    const date = new Date(snapshotDate.toISOString().slice(0, 10) + 'T00:00:00.000Z');
    return this.prisma.portfolioSnapshot.upsert({
      where: { portfolioId_snapshotDate: { portfolioId: portfolio.id, snapshotDate: date } },
      create: {
        portfolioId: portfolio.id,
        snapshotDate: date,
        valueEur: new Prisma.Decimal(aggregate.value),
        positions: JSON.parse(JSON.stringify(metrics)) as Prisma.InputJsonValue,
      },
      update: {
        valueEur: new Prisma.Decimal(aggregate.value),
        positions: JSON.parse(JSON.stringify(metrics)) as Prisma.InputJsonValue,
      },
    });
  }
}
