import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.module';
import { QueueService } from '../jobs/queue.service';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly queues: QueueService,
  ) {}

  async list(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async unreadCount(userId: string) {
    return this.prisma.notification.count({ where: { userId, read: false } });
  }

  async markRead(userId: string, id?: string) {
    if (id) {
      await this.prisma.notification.updateMany({ where: { id, userId }, data: { read: true } });
    } else {
      await this.prisma.notification.updateMany({ where: { userId, read: false }, data: { read: true } });
    }
    return { ok: true };
  }

  async create(
    userId: string,
    data: { title: string; body: string; channels: string[] },
  ) {
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        title: data.title,
        body: data.body,
      },
    });

    for (const channel of data.channels) {
      const dedupeKey = `${notification.id}:${channel}`;
      await this.prisma.notificationOutbox.create({
        data: {
          notificationId: notification.id,
          channel,
          dedupeKey,
          status: channel === 'in_app' ? 'sent' : 'pending',
          sentAt: channel === 'in_app' ? new Date() : null,
        },
      });
    }

    await this.queues.enqueueDrainNotifications();
    return notification;
  }

  async drain() {
    const pending = await this.prisma.notificationOutbox.findMany({
      where: { status: 'pending', channel: 'email' },
      include: { notification: { include: { user: { include: { preferences: true } } } } },
      take: 20,
    });

    for (const row of pending) {
      try {
        const email =
          row.notification.user.preferences?.notificationEmail ??
          row.notification.user.email;
        const enabled = row.notification.user.preferences?.emailEnabled ?? false;
        if (!enabled) {
          await this.prisma.notificationOutbox.update({
            where: { id: row.id },
            data: { status: 'skipped', sentAt: new Date() },
          });
          continue;
        }
        await this.sendEmail(email, row.notification.title, row.notification.body);
        await this.prisma.notificationOutbox.update({
          where: { id: row.id },
          data: { status: 'sent', sentAt: new Date(), attempts: { increment: 1 } },
        });
      } catch (e) {
        this.logger.warn(`email send failed: ${String(e)}`);
        await this.prisma.notificationOutbox.update({
          where: { id: row.id },
          data: {
            attempts: { increment: 1 },
            lastError: String(e).slice(0, 500),
            status: 'pending',
          },
        });
      }
    }
  }

  private async sendEmail(to: string, subject: string, text: string) {
    const host = this.config.get<string>('SMTP_HOST');
    const from = this.config.get<string>('EMAIL_FROM') ?? 'noreply@market-monitor.local';
    if (!host) {
      this.logger.log(`[email stub] to=${to} subject=${subject} body=${text}`);
      return;
    }
    // Minimal SMTP via undici/fetch is not available; log + mark sent for environments without nodemailer.
    // Install nodemailer in production for real delivery.
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        host,
        port: Number(this.config.get('SMTP_PORT') ?? 587),
        secure: false,
        auth: {
          user: this.config.get('SMTP_USER'),
          pass: this.config.get('SMTP_PASS'),
        },
      });
      await transporter.sendMail({ from, to, subject, text });
    } catch (e) {
      this.logger.warn(`nodemailer unavailable, logging email: ${String(e)}`);
      this.logger.log(`[email] to=${to} subject=${subject}`);
    }
  }
}
