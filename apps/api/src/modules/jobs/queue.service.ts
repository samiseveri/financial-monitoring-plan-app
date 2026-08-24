import { Injectable, Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';

export const QUEUE_MARKET = 'market-sync';
export const QUEUE_REPORTS = 'reports';
export const QUEUE_ALERTS = 'alerts';
export const QUEUE_NOTIFY = 'notifications';

@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);
  private connection: IORedis | null = null;
  private queues = new Map<string, Queue>();

  constructor(private readonly config: ConfigService) {}

  getRedis(): IORedis {
    if (!this.connection) {
      const url = this.config.get<string>('REDIS_URL', 'redis://localhost:6379');
      this.connection = new IORedis(url, { maxRetriesPerRequest: null });
    }
    return this.connection;
  }

  getQueue(name: string): Queue {
    let q = this.queues.get(name);
    if (!q) {
      q = new Queue(name, { connection: this.getRedis() });
      this.queues.set(name, q);
    }
    return q;
  }

  async enqueueSyncInstrument(instrumentId: string) {
    try {
      await this.getQueue(QUEUE_MARKET).add(
        'sync-instrument',
        { instrumentId },
        { removeOnComplete: 100, removeOnFail: 50, jobId: `sync-${instrumentId}-${Date.now()}` },
      );
    } catch (e) {
      this.logger.warn(`Failed to enqueue sync for ${instrumentId}: ${String(e)}`);
    }
  }

  async enqueueGenerateReport(payload: {
    userId: string;
    portfolioId: string;
    type: string;
    periodKey?: string;
  }) {
    try {
      await this.getQueue(QUEUE_REPORTS).add('generate-report', payload, {
        removeOnComplete: 50,
        removeOnFail: 50,
      });
    } catch (e) {
      this.logger.warn(`Failed to enqueue report: ${String(e)}`);
    }
  }

  async enqueueEvaluateAlerts(payload: { userId?: string } = {}) {
    try {
      await this.getQueue(QUEUE_ALERTS).add('evaluate-alerts', payload, {
        removeOnComplete: 50,
        removeOnFail: 20,
      });
    } catch (e) {
      this.logger.warn(`Failed to enqueue alerts: ${String(e)}`);
    }
  }

  async enqueueDrainNotifications() {
    try {
      await this.getQueue(QUEUE_NOTIFY).add('drain', {}, { removeOnComplete: 20 });
    } catch (e) {
      this.logger.warn(`Failed to enqueue notification drain: ${String(e)}`);
    }
  }
}

export type JobHandler = (job: Job) => Promise<void>;

export function createWorker(name: string, connection: IORedis, handler: JobHandler) {
  return new Worker(name, handler, { connection });
}
