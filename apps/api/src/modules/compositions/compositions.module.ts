import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JobsModule } from '../jobs/jobs.module';
import { CompositionsController } from './compositions.controller';
import { CompositionsService } from './compositions.service';

@Module({
  imports: [AuthModule, JobsModule],
  controllers: [CompositionsController],
  providers: [CompositionsService],
  exports: [CompositionsService],
})
export class CompositionsModule {}
