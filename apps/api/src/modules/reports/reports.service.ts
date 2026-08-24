import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import {
  ReportDocument,
  ReportType,
  periodKey,
  computePeriodReturn,
} from '@market-monitor/domain';
import { PrismaService } from '../../prisma/prisma.module';
import { PortfolioService } from '../portfolio/portfolio.service';
import { WatchlistService } from '../watchlist/watchlist.service';
import { CompositionsService } from '../compositions/compositions.service';
import { CalendarService } from '../calendar/calendar.service';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly portfolio: PortfolioService,
    private readonly watchlist: WatchlistService,
    private readonly compositions: CompositionsService,
    private readonly calendar: CalendarService,
  ) {}

  async list(userId: string, type?: string, year?: string) {
    return this.prisma.report.findMany({
      where: {
        userId,
        ...(type ? { type } : {}),
        ...(year ? { periodKey: { startsWith: year } } : {}),
      },
      orderBy: { periodKey: 'desc' },
      select: {
        id: true,
        type: true,
        periodKey: true,
        periodStart: true,
        periodEnd: true,
        status: true,
        generatedAt: true,
      },
    });
  }

  async tree(userId: string, year: string) {
    const reports = await this.list(userId, undefined, year);
    const months: Record<string, { daily: typeof reports; monthly?: (typeof reports)[0] }> = {};
    const quarters: Record<string, (typeof reports)[0]> = {};
    let annual: (typeof reports)[0] | undefined;

    for (const r of reports) {
      if (r.type === 'daily') {
        const m = r.periodKey.slice(0, 7);
        months[m] ??= { daily: [] };
        months[m].daily.push(r);
      } else if (r.type === 'monthly') {
        months[r.periodKey] ??= { daily: [] };
        months[r.periodKey].monthly = r;
      } else if (r.type === 'quarterly') {
        quarters[r.periodKey] = r;
      } else if (r.type === 'annual') {
        annual = r;
      }
    }

    return { year, months, quarters, annual };
  }

  async get(userId: string, id: string) {
    const report = await this.prisma.report.findFirst({ where: { id, userId } });
    if (!report) throw new NotFoundException('Report not found');
    return report;
  }

  async generate(userId: string, type: ReportType, asOf = new Date()) {
    const portfolio = await this.portfolio.getPortfolio(userId);
    const key = periodKey(type, asOf);
    const { start, end } = this.calendar.periodBounds(type, asOf);

    await this.portfolio.createDailySnapshot(userId, end);

    const { metrics, aggregate, instruments, applied } = await this.portfolio.compute(userId);
    const watch = await this.watchlist.list(userId);

    const compositionBreakdowns = [];
    for (const m of metrics) {
      const inst = instruments.get(m.instrumentId);
      if (!inst || (inst.type !== 'etf' && inst.type !== 'fund' && inst.type !== 'index')) continue;
      const comp = await this.compositions.getForInstrument(m.instrumentId);
      compositionBreakdowns.push({
        instrumentId: m.instrumentId,
        name: inst.name,
        status: comp.status,
        asOf: comp.asOf ?? undefined,
        holdings: comp.holdings.map((h) => ({
          name: h.name,
          ticker: h.ticker ?? undefined,
          weightPct: h.weightPct ?? undefined,
        })),
      });
    }

    const sortedDay = [...metrics].sort((a, b) => Number(b.dayPct) - Number(a.dayPct));
    const sortedPl = [...metrics].sort((a, b) => Number(b.dayPl) - Number(a.dayPl));

    let startValue = aggregate.value;
    let contributions = applied.contributions;
    let withdrawals = applied.withdrawals;
    if (type !== 'daily') {
      const startSnap = await this.prisma.portfolioSnapshot.findFirst({
        where: { portfolioId: portfolio.id, snapshotDate: { lte: start } },
        orderBy: { snapshotDate: 'desc' },
      });
      startValue = startSnap?.valueEur.toString() ?? aggregate.value;
    }

    const period = computePeriodReturn(startValue, aggregate.value, contributions, withdrawals);

    const doc: ReportDocument = {
      version: 1,
      meta: {
        type,
        periodKey: key,
        periodStart: start.toISOString().slice(0, 10),
        periodEnd: end.toISOString().slice(0, 10),
        generatedAt: new Date().toISOString(),
        status: 'complete',
        baseCurrency: 'EUR',
      },
      portfolioSummary: {
        valueEur: aggregate.value,
        dayPlEur: aggregate.dayPl,
        dayPlPct: aggregate.dayPct,
        totalPlEur: aggregate.totalPl,
        totalReturnPct: aggregate.totalReturnPct,
        startValueEur: startValue,
        endValueEur: aggregate.value,
        contributions,
        withdrawals,
        periodReturnPct: period.returnPct,
      },
      investments: metrics.map((m) => ({
        instrumentId: m.instrumentId,
        name: instruments.get(m.instrumentId)?.name ?? m.instrumentId,
        valueEur: m.marketValue,
        dayPlEur: m.dayPl,
        dayPct: m.dayPct,
        totalPlEur: m.unrealizedPl,
        returnPct: m.unrealizedPct,
        allocationPct: m.allocationPct,
      })),
      compositionBreakdowns,
      watchlist: watch.map((w) => ({
        instrumentId: w.instrumentId,
        name: w.name,
        dayPct: w.changePct ?? '0',
        price: w.price ?? '0',
      })),
      summary: {
        best: sortedDay[0]
          ? {
              name: instruments.get(sortedDay[0].instrumentId)?.name ?? '',
              dayPct: sortedDay[0].dayPct,
            }
          : undefined,
        worst: sortedDay[sortedDay.length - 1]
          ? {
              name: instruments.get(sortedDay[sortedDay.length - 1].instrumentId)?.name ?? '',
              dayPct: sortedDay[sortedDay.length - 1].dayPct,
            }
          : undefined,
        largestContributor: sortedPl[0]
          ? {
              name: instruments.get(sortedPl[0].instrumentId)?.name ?? '',
              dayPlEur: sortedPl[0].dayPl,
            }
          : undefined,
        largestLoss: sortedPl[sortedPl.length - 1]
          ? {
              name: instruments.get(sortedPl[sortedPl.length - 1].instrumentId)?.name ?? '',
              dayPlEur: sortedPl[sortedPl.length - 1].dayPl,
            }
          : undefined,
      },
      disclaimers: [
        'Prices may be delayed or end-of-day. Not investment advice.',
        'Historical reports are immutable snapshots and are not recalculated when market data is revised.',
        'Missing fund/index holdings are shown as unavailable rather than invented.',
      ],
    };

    const inputsHash = createHash('sha256')
      .update(JSON.stringify({ key, value: aggregate.value, n: metrics.length }))
      .digest('hex');

    return this.prisma.report.upsert({
      where: {
        userId_portfolioId_type_periodKey: {
          userId,
          portfolioId: portfolio.id,
          type,
          periodKey: key,
        },
      },
      create: {
        userId,
        portfolioId: portfolio.id,
        type,
        periodKey: key,
        periodStart: start,
        periodEnd: end,
        status: 'complete',
        content: JSON.parse(JSON.stringify(doc)) as Prisma.InputJsonValue,
        inputsHash,
      },
      update: {},
    });
  }

  async generateDueReports() {
    const users = await this.prisma.user.findMany({ select: { id: true } });
    const now = new Date();
    if (this.calendar.isWeekend(now)) return;
    for (const u of users) {
      await this.generate(u.id, 'daily', now);
      if (now.getUTCDate() === 1) await this.generate(u.id, 'monthly', new Date(now.getTime() - 86400000));
      const month = now.getUTCMonth();
      if (now.getUTCDate() === 1 && [0, 3, 6, 9].includes(month)) {
        await this.generate(u.id, 'quarterly', new Date(now.getTime() - 86400000));
      }
      if (now.getUTCMonth() === 0 && now.getUTCDate() === 1) {
        await this.generate(u.id, 'annual', new Date(now.getTime() - 86400000));
      }
    }
  }

  toCsv(content: ReportDocument): string {
    const lines = ['name,valueEur,dayPct,totalPlEur,allocationPct'];
    for (const i of content.investments) {
      lines.push(
        `"${i.name}",${i.valueEur},${i.dayPct},${i.totalPlEur},${i.allocationPct}`,
      );
    }
    return lines.join('\n');
  }
}
