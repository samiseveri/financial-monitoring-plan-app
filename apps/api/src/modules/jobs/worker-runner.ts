import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  QueueService,
  QUEUE_MARKET,
  QUEUE_REPORTS,
  QUEUE_ALERTS,
  QUEUE_NOTIFY,
  createWorker,
} from '../jobs/queue.service';
import { MarketSyncService } from '../market-data/market-sync.service';
import { ReportsService } from '../reports/reports.service';
import { AlertsService } from '../alerts/alerts.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class WorkerRunner implements OnModuleInit {
  private readonly logger = new Logger(WorkerRunner.name);

  constructor(
    private readonly queues: QueueService,
    private readonly sync: MarketSyncService,
    private readonly reports: ReportsService,
    private readonly alerts: AlertsService,
    private readonly notifications: NotificationsService,
  ) {}

  async onModuleInit() {
    const connection = this.queues.getRedis();

    createWorker(QUEUE_MARKET, connection, async (job: Job) => {
      if (job.name === 'sync-instrument') {
        await this.sync.syncInstrument(job.data.instrumentId);
      } else if (job.name === 'sync-all') {
        await this.sync.syncFx();
        await this.sync.syncAllUserInstruments();
      } else if (job.name === 'sync-fx') {
        await this.sync.syncFx();
      }
    });

    createWorker(QUEUE_REPORTS, connection, async (job: Job) => {
      if (job.name === 'generate-report') {
        await this.reports.generate(job.data.userId, job.data.type ?? 'daily');
      } else if (job.name === 'generate-due') {
        await this.reports.generateDueReports();
      }
    });

    createWorker(QUEUE_ALERTS, connection, async (job: Job) => {
      await this.alerts.evaluateAll(job.data?.userId);
    });

    createWorker(QUEUE_NOTIFY, connection, async () => {
      await this.notifications.drain();
    });

    // Repeatable schedules
    await this.queues.getQueue(QUEUE_MARKET).add(
      'sync-fx',
      {},
      { repeat: { pattern: '30 16 * * 1-5', tz: 'Europe/Helsinki' }, jobId: 'fx-daily' },
    );
    await this.queues.getQueue(QUEUE_MARKET).add(
      'sync-all',
      {},
      { repeat: { pattern: '0 20 * * 1-5', tz: 'Europe/Helsinki' }, jobId: 'quotes-daily-eu' },
    );
    await this.queues.getQueue(QUEUE_MARKET).add(
      'sync-all',
      {},
      { repeat: { pattern: '0 7 * * 1-5', tz: 'Europe/Helsinki' }, jobId: 'quotes-daily-us-followup' },
    );
    await this.queues.getQueue(QUEUE_REPORTS).add(
      'generate-due',
      {},
      { repeat: { pattern: '15 7 * * 1-5', tz: 'Europe/Helsinki' }, jobId: 'reports-daily' },
    );
    await this.queues.getQueue(QUEUE_ALERTS).add(
      'evaluate-alerts',
      {},
      { repeat: { every: 60 * 60 * 1000 }, jobId: 'alerts-hourly' },
    );

    this.logger.log('Workers registered with repeatable schedules');
  }
}
