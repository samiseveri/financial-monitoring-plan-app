import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module';

/** Background worker entrypoint (BullMQ jobs in Phase 2+). */
async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  console.log('Worker started (no processors yet — Phase 2+)');
  return app;
}

bootstrap();
