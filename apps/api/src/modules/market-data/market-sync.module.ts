import { Module } from '@nestjs/common';
import { MarketDataModule } from './market-data.module';
import { MarketSyncService } from './market-sync.service';
import { JobsModule } from '../jobs/jobs.module';

@Module({
  imports: [MarketDataModule, JobsModule],
  providers: [MarketSyncService],
  exports: [MarketSyncService],
})
export class MarketSyncModule {}
