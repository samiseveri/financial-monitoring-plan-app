import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { join } from 'path';
import { PrismaModule } from './prisma/prisma.module';
import { MarketDataModule } from './modules/market-data/market-data.module';
import { MarketSyncModule } from './modules/market-data/market-sync.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { PortfolioModule } from './modules/portfolio/portfolio.module';
import { InstrumentsModule } from './modules/instruments/instruments.module';
import { WatchlistModule } from './modules/watchlist/watchlist.module';
import { CompositionsModule } from './modules/compositions/compositions.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { WorkerRunner } from './modules/jobs/worker-runner';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        join(__dirname, '../../../.env'),
        join(__dirname, '../../.env'),
        '.env',
      ],
    }),
    PrismaModule,
    JobsModule,
    MarketDataModule,
    MarketSyncModule,
    InstrumentsModule,
    WatchlistModule,
    PortfolioModule,
    CompositionsModule,
    AlertsModule,
    NotificationsModule,
    ReportsModule,
    CalendarModule,
  ],
  providers: [WorkerRunner],
})
export class WorkerModule {}
