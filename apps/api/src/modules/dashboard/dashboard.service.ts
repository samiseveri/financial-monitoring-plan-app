import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.module';
import { PortfolioService } from '../portfolio/portfolio.service';
import { WatchlistService } from '../watchlist/watchlist.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly portfolio: PortfolioService,
    private readonly watchlist: WatchlistService,
  ) {}

  async get(userId: string) {
    const { metrics, aggregate, instruments } = await this.portfolio.compute(userId);
    const sorted = [...metrics].sort((a, b) => Number(b.dayPct) - Number(a.dayPct));
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    const watch = await this.watchlist.list(userId);
    const recentAlerts = await this.prisma.alertExecution.findMany({
      where: { alert: { userId }, fired: true },
      include: { alert: true },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    const latestReport = await this.prisma.report.findFirst({
      where: { userId, type: 'daily' },
      orderBy: { generatedAt: 'desc' },
    });

    return {
      asOf: new Date().toISOString(),
      portfolio: {
        valueEur: aggregate.value,
        dayPlEur: aggregate.dayPl,
        dayPlPct: aggregate.dayPct,
        totalPlEur: aggregate.totalPl,
        totalReturnPct: aggregate.totalReturnPct,
      },
      allocation: metrics.map((m) => ({
        label: instruments.get(m.instrumentId)?.name ?? m.instrumentId,
        valueEur: m.marketValue,
        pct: m.allocationPct,
      })),
      bestWorst: {
        best: best
          ? {
              name: instruments.get(best.instrumentId)?.name ?? best.instrumentId,
              dayPct: best.dayPct,
              dayPlEur: best.dayPl,
            }
          : null,
        worst: worst
          ? {
              name: instruments.get(worst.instrumentId)?.name ?? worst.instrumentId,
              dayPct: worst.dayPct,
              dayPlEur: worst.dayPl,
            }
          : null,
      },
      watchlist: watch.slice(0, 8),
      recentAlerts: recentAlerts.map((e) => ({
        id: e.id,
        condition: e.alert.condition,
        observedValue: e.observedValue?.toString() ?? null,
        createdAt: e.createdAt.toISOString(),
      })),
      latestReport: latestReport
        ? { id: latestReport.id, date: latestReport.periodKey, type: latestReport.type }
        : null,
    };
  }
}
