import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  alertIdempotencyKey,
  evaluateAlert,
  AlertRule,
} from '@market-monitor/domain';
import { PrismaService } from '../../prisma/prisma.module';
import { PortfolioService } from '../portfolio/portfolio.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly portfolio: PortfolioService,
    private readonly notifications: NotificationsService,
  ) {}

  list(userId: string) {
    return this.prisma.alert.findMany({
      where: { userId },
      include: {
        instrument: true,
        executions: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
      orderBy: { createdAt: 'desc' },
    }).then((rows) =>
      rows.map((a) => ({
        id: a.id,
        scope: a.scope,
        condition: a.condition,
        threshold: a.threshold.toString(),
        cooldownSeconds: a.cooldownSeconds,
        channels: a.channels,
        enabled: a.enabled,
        instrumentId: a.instrumentId,
        instrumentName: a.instrument?.name ?? null,
        executions: a.executions.map((e) => ({
          id: e.id,
          fired: e.fired,
          marketDate: e.marketDate.toISOString().slice(0, 10),
          observedValue: e.observedValue?.toString() ?? null,
          createdAt: e.createdAt.toISOString(),
        })),
      })),
    );
  }

  async create(
    userId: string,
    dto: {
      scope: string;
      condition: string;
      threshold: string;
      instrumentId?: string;
      cooldownSeconds?: number;
      channels?: string[];
    },
  ) {
    return this.prisma.alert.create({
      data: {
        userId,
        scope: dto.scope,
        condition: dto.condition,
        threshold: new Prisma.Decimal(dto.threshold),
        instrumentId: dto.instrumentId,
        cooldownSeconds: dto.cooldownSeconds ?? 86400,
        channels: dto.channels ?? ['in_app'],
      },
    });
  }

  async update(userId: string, id: string, dto: Partial<{ enabled: boolean; threshold: string; cooldownSeconds: number; channels: string[] }>) {
    await this.prisma.alert.updateMany({
      where: { id, userId },
      data: {
        ...(dto.enabled !== undefined && { enabled: dto.enabled }),
        ...(dto.threshold !== undefined && { threshold: new Prisma.Decimal(dto.threshold) }),
        ...(dto.cooldownSeconds !== undefined && { cooldownSeconds: dto.cooldownSeconds }),
        ...(dto.channels !== undefined && { channels: dto.channels }),
      },
    });
    return { ok: true };
  }

  async remove(userId: string, id: string) {
    await this.prisma.alert.deleteMany({ where: { id, userId } });
    return { ok: true };
  }

  async evaluateAll(userId?: string) {
    const alerts = await this.prisma.alert.findMany({
      where: { enabled: true, ...(userId ? { userId } : {}) },
    });
    const byUser = new Map<string, typeof alerts>();
    for (const a of alerts) {
      const list = byUser.get(a.userId) ?? [];
      list.push(a);
      byUser.set(a.userId, list);
    }

    const marketDate = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z');
    const marketDateStr = marketDate.toISOString().slice(0, 10);

    for (const [uid, userAlerts] of byUser) {
      const { aggregate, metrics } = await this.portfolio.compute(uid);
      const instrumentIds = [
        ...new Set(userAlerts.map((a) => a.instrumentId).filter(Boolean) as string[]),
      ];
      const quotesRows = await this.prisma.instrumentQuote.findMany({
        where: { instrumentId: { in: instrumentIds } },
        orderBy: { marketDate: 'desc' },
      });
      const latest = new Map<string, (typeof quotesRows)[0]>();
      for (const q of quotesRows) {
        if (!latest.has(q.instrumentId)) latest.set(q.instrumentId, q);
      }

      const quotes: Record<string, { price: string; changePct: string }> = {};
      for (const [id, q] of latest) {
        quotes[id] = {
          price: q.price.toString(),
          changePct: q.changePct?.toString() ?? '0',
        };
      }
      for (const m of metrics) {
        if (!quotes[m.instrumentId]) {
          quotes[m.instrumentId] = { price: '0', changePct: m.dayPct };
        }
      }

      for (const alert of userAlerts) {
        const rule: AlertRule = {
          id: alert.id,
          scope: alert.scope as AlertRule['scope'],
          condition: alert.condition as AlertRule['condition'],
          threshold: alert.threshold.toString(),
          instrumentId: alert.instrumentId,
          enabled: alert.enabled,
        };
        const result = evaluateAlert(rule, {
          marketDate: marketDateStr,
          quotes,
          portfolioValue: aggregate.value,
          portfolioDayPl: aggregate.dayPl,
        });

        const key = alertIdempotencyKey(alert.id, marketDateStr, alert.condition);
        try {
          await this.prisma.alertExecution.create({
            data: {
              alertId: alert.id,
              marketDate,
              fired: result.fired,
              observedValue: new Prisma.Decimal(result.observedValue || '0'),
              idempotencyKey: key,
            },
          });
        } catch {
          continue;
        }

        if (!result.fired) continue;

        const recent = await this.prisma.alertExecution.findFirst({
          where: {
            alertId: alert.id,
            fired: true,
            createdAt: { gte: new Date(Date.now() - alert.cooldownSeconds * 1000) },
            NOT: { idempotencyKey: key },
          },
        });
        if (recent) continue;

        const channels = (alert.channels as string[]) ?? ['in_app'];
        await this.notifications.create(uid, {
          title: 'Alert triggered',
          body: `${alert.condition} (threshold ${alert.threshold}) observed ${result.observedValue}`,
          channels,
        });
      }
    }
  }
}
