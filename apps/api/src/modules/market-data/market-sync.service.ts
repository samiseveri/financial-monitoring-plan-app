import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.module';
import { MARKET_DATA_PORT, MarketDataPort } from '../market-data/market-data.port';
import { QueueService } from '../jobs/queue.service';

@Injectable()
export class MarketSyncService {
  private readonly logger = new Logger(MarketSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(MARKET_DATA_PORT) private readonly marketData: MarketDataPort,
    private readonly queues: QueueService,
  ) {}

  async syncInstrument(instrumentId: string) {
    const instrument = await this.prisma.instrument.findUnique({ where: { id: instrumentId } });
    if (!instrument) return;

    try {
      const quote = await this.marketData.getQuote(instrument.providerSymbol);
      if (quote) {
        const marketDate = new Date(quote.asOf.slice(0, 10) + 'T00:00:00.000Z');
        await this.prisma.instrumentQuote.upsert({
          where: {
            instrumentId_marketDate: { instrumentId, marketDate },
          },
          create: {
            instrumentId,
            price: new Prisma.Decimal(quote.price),
            previousClose: quote.previousClose ? new Prisma.Decimal(quote.previousClose) : null,
            changeAbs: quote.changeAbs ? new Prisma.Decimal(quote.changeAbs) : null,
            changePct: quote.changePct ? new Prisma.Decimal(quote.changePct) : null,
            asOf: new Date(quote.asOf),
            quality: quote.quality,
            source: 'eodhd',
            marketDate,
          },
          update: {
            price: new Prisma.Decimal(quote.price),
            previousClose: quote.previousClose ? new Prisma.Decimal(quote.previousClose) : null,
            changeAbs: quote.changeAbs ? new Prisma.Decimal(quote.changeAbs) : null,
            changePct: quote.changePct ? new Prisma.Decimal(quote.changePct) : null,
            asOf: new Date(quote.asOf),
            quality: quote.quality,
            source: 'eodhd',
          },
        });
      }
    } catch (e) {
      this.logger.warn(`quote sync failed ${instrument.providerSymbol}: ${String(e)}`);
    }

    try {
      const to = new Date().toISOString().slice(0, 10);
      const fromDate = new Date();
      fromDate.setUTCFullYear(fromDate.getUTCFullYear() - 5);
      const from = fromDate.toISOString().slice(0, 10);
      const bars = await this.marketData.getHistory(instrument.providerSymbol, from, to);
      if (bars.length) {
        await this.prisma.priceBar.createMany({
          data: bars.map((bar) => ({
            instrumentId,
            barDate: new Date(bar.date + 'T00:00:00.000Z'),
            open: new Prisma.Decimal(bar.open),
            high: new Prisma.Decimal(bar.high),
            low: new Prisma.Decimal(bar.low),
            close: new Prisma.Decimal(bar.close),
            volume: bar.volume ? new Prisma.Decimal(bar.volume) : null,
          })),
          skipDuplicates: true,
        });
      }
    } catch (e) {
      this.logger.warn(`history sync failed ${instrument.providerSymbol}: ${String(e)}`);
    }

    try {
      const comp = await this.marketData.getComposition(instrument.providerSymbol);
      if (comp.status !== 'unavailable') {
        const asOfDate = new Date((comp.asOf ?? new Date().toISOString()).slice(0, 10) + 'T00:00:00.000Z');
        const snapshot = await this.prisma.compositionSnapshot.upsert({
          where: { instrumentId_asOfDate: { instrumentId, asOfDate } },
          create: {
            instrumentId,
            asOfDate,
            status: comp.status,
            source: 'eodhd',
          },
          update: { status: comp.status, source: 'eodhd' },
        });
        await this.prisma.compositionConstituent.deleteMany({ where: { snapshotId: snapshot.id } });
        if (comp.holdings.length) {
          await this.prisma.compositionConstituent.createMany({
            data: comp.holdings.map((h) => ({
              snapshotId: snapshot.id,
              name: h.name,
              ticker: h.ticker,
              weightPct: h.weightPct ? new Prisma.Decimal(h.weightPct) : null,
              currency: h.currency,
            })),
          });
        }
      } else {
        const asOfDate = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z');
        await this.prisma.compositionSnapshot.upsert({
          where: { instrumentId_asOfDate: { instrumentId, asOfDate } },
          create: { instrumentId, asOfDate, status: 'unavailable', source: 'eodhd' },
          update: { status: 'unavailable' },
        });
      }
    } catch (e) {
      this.logger.warn(`composition sync failed ${instrument.providerSymbol}: ${String(e)}`);
    }
  }

  async syncAllUserInstruments() {
    const ids = await this.prisma.instrument.findMany({
      where: {
        OR: [{ watchlist: { some: {} } }, { transactions: { some: {} } }],
      },
      select: { id: true },
    });
    for (const { id } of ids) {
      await this.queues.enqueueSyncInstrument(id);
    }
    await this.queues.enqueueEvaluateAlerts({});
  }

  async syncFx() {
    const url = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`ECB ${res.status}`);
      const xml = await res.text();
      const today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z');
      const timeMatch = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/);
      const rateDate = timeMatch ? new Date(`${timeMatch[1]}T00:00:00.000Z`) : today;

      const re = /currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(xml))) {
        const code = m[1];
        const perEur = Number(m[2]);
        if (!Number.isFinite(perEur) || perEur === 0) continue;
        const eurPerUnit = 1 / perEur;
        await this.prisma.fxRate.upsert({
          where: { quoteCurrency_rateDate: { quoteCurrency: code, rateDate } },
          create: {
            quoteCurrency: code,
            rate: new Prisma.Decimal(eurPerUnit.toFixed(8)),
            rateDate,
            source: 'ECB',
          },
          update: { rate: new Prisma.Decimal(eurPerUnit.toFixed(8)) },
        });
      }
      await this.prisma.fxRate.upsert({
        where: { quoteCurrency_rateDate: { quoteCurrency: 'EUR', rateDate } },
        create: { quoteCurrency: 'EUR', rate: new Prisma.Decimal(1), rateDate, source: 'ECB' },
        update: { rate: new Prisma.Decimal(1) },
      });
    } catch (e) {
      this.logger.warn(`FX sync failed: ${String(e)}`);
    }
  }
}
