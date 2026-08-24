import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.module';
import { MARKET_DATA_PORT, MarketDataPort } from '../market-data/market-data.port';
import { QueueService } from '../jobs/queue.service';
import { MarketSyncService } from '../market-data/market-sync.service';

@Injectable()
export class InstrumentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(MARKET_DATA_PORT) private readonly marketData: MarketDataPort,
    private readonly queues: QueueService,
    private readonly sync: MarketSyncService,
  ) {}

  async search(query: string) {
    const q = query.trim();
    if (q.length < 1) return [];
    const hits = await this.marketData.search(q);
    return hits.map((h) => ({
      providerSymbol: h.providerSymbol,
      name: h.name,
      isin: h.isin ?? null,
      type: h.type,
      currency: h.currency,
      exchangeCode: h.exchangeCode,
      country: h.country ?? null,
      label: `${h.exchangeCode}: ${h.providerSymbol.split('.')[0]}`,
    }));
  }

  async ensureExchange(code: string, name?: string) {
    return this.prisma.exchange.upsert({
      where: { code },
      create: { code, name: name ?? code, timezone: code === 'HE' ? 'Europe/Helsinki' : 'UTC' },
      update: {},
    });
  }

  async upsertFromProviderSymbol(providerSymbol: string, hint?: {
    name?: string;
    type?: string;
    currency?: string;
    exchangeCode?: string;
    isin?: string;
    country?: string;
  }) {
    const exchangeCode = hint?.exchangeCode ?? providerSymbol.split('.').pop() ?? 'US';
    await this.ensureExchange(exchangeCode);

    const instrument = await this.prisma.instrument.upsert({
      where: {
        provider_providerSymbol: { provider: 'eodhd', providerSymbol },
      },
      create: {
        provider: 'eodhd',
        providerSymbol,
        name: hint?.name ?? providerSymbol,
        type: hint?.type ?? 'other',
        currency: hint?.currency ?? 'USD',
        exchangeCode,
        isin: hint?.isin,
        country: hint?.country,
      },
      update: {
        ...(hint?.name ? { name: hint.name } : {}),
        ...(hint?.type ? { type: hint.type } : {}),
        ...(hint?.currency ? { currency: hint.currency } : {}),
        ...(hint?.isin ? { isin: hint.isin } : {}),
        ...(hint?.country ? { country: hint.country } : {}),
      },
    });

    await this.sync.syncInstrument(instrument.id).catch(() => undefined);
    await this.queues.enqueueSyncInstrument(instrument.id);
    return instrument;
  }

  async resolveFromSearchHit(hit: {
    providerSymbol: string;
    name: string;
    type: string;
    currency: string;
    exchangeCode: string;
    isin?: string | null;
    country?: string | null;
  }) {
    return this.upsertFromProviderSymbol(hit.providerSymbol, {
      name: hit.name,
      type: hit.type,
      currency: hit.currency,
      exchangeCode: hit.exchangeCode,
      isin: hit.isin ?? undefined,
      country: hit.country ?? undefined,
    });
  }

  async getById(id: string) {
    const instrument = await this.prisma.instrument.findUnique({
      where: { id },
      include: {
        quotes: { orderBy: { marketDate: 'desc' }, take: 1 },
        bars: { orderBy: { barDate: 'desc' }, take: 1 },
      },
    });
    if (!instrument) throw new NotFoundException('Instrument not found');
    return this.toDetailDto(instrument);
  }

  async getBars(id: string, range: string) {
    const instrument = await this.prisma.instrument.findUnique({ where: { id } });
    if (!instrument) throw new NotFoundException('Instrument not found');

    const from = this.rangeStart(range);
    const bars = await this.prisma.priceBar.findMany({
      where: { instrumentId: id, barDate: { gte: from } },
      orderBy: { barDate: 'asc' },
    });

    return bars.map((b) => ({
      date: b.barDate.toISOString().slice(0, 10),
      open: b.open.toString(),
      high: b.high.toString(),
      low: b.low.toString(),
      close: b.close.toString(),
      volume: b.volume?.toString() ?? null,
    }));
  }

  async getPeriods(id: string) {
    const bars = await this.prisma.priceBar.findMany({
      where: { instrumentId: id },
      orderBy: { barDate: 'desc' },
      take: 1400,
    });
    if (bars.length === 0) {
      return { '1D': null, '1W': null, '1M': null, '3M': null, '6M': null, '1Y': null, '5Y': null };
    }
    const last = bars[0];
    const lastClose = Number(last.close);
    const findAgo = (days: number) => {
      const target = new Date(last.barDate);
      target.setUTCDate(target.getUTCDate() - days);
      const bar = bars.find((b) => b.barDate <= target) ?? bars[bars.length - 1];
      const prev = Number(bar.close);
      if (!prev) return null;
      return {
        pct: (((lastClose - prev) / prev) * 100).toFixed(2),
        abs: (lastClose - prev).toFixed(4),
      };
    };
    return {
      '1D': findAgo(1),
      '1W': findAgo(7),
      '1M': findAgo(30),
      '3M': findAgo(90),
      '6M': findAgo(180),
      '1Y': findAgo(365),
      '5Y': findAgo(365 * 5),
    };
  }

  private rangeStart(range: string) {
    const d = new Date();
    const map: Record<string, number> = {
      '1D': 5,
      '1W': 14,
      '1M': 40,
      '3M': 100,
      '6M': 200,
      '1Y': 400,
      '5Y': 1900,
      MAX: 4000,
    };
    d.setUTCDate(d.getUTCDate() - (map[range] ?? 400));
    return d;
  }

  private toDetailDto(instrument: {
    id: string;
    name: string;
    providerSymbol: string;
    type: string;
    currency: string;
    exchangeCode: string;
    isin: string | null;
    country: string | null;
    quotes: Array<{
      price: Prisma.Decimal;
      previousClose: Prisma.Decimal | null;
      changeAbs: Prisma.Decimal | null;
      changePct: Prisma.Decimal | null;
      asOf: Date;
      quality: string;
      source: string;
    }>;
  }) {
    const q = instrument.quotes[0];
    return {
      id: instrument.id,
      name: instrument.name,
      providerSymbol: instrument.providerSymbol,
      ticker: instrument.providerSymbol.split('.')[0],
      type: instrument.type,
      currency: instrument.currency,
      exchangeCode: instrument.exchangeCode,
      isin: instrument.isin,
      country: instrument.country,
      quote: q
        ? {
            price: q.price.toString(),
            previousClose: q.previousClose?.toString() ?? null,
            changeAbs: q.changeAbs?.toString() ?? null,
            changePct: q.changePct?.toString() ?? null,
            asOf: q.asOf.toISOString(),
            quality: q.quality,
            source: q.source,
          }
        : null,
    };
  }
}
