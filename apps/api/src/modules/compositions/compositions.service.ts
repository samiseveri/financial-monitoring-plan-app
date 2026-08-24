import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.module';
import { QueueService } from '../jobs/queue.service';

@Injectable()
export class CompositionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queues: QueueService,
  ) {}

  async getForInstrument(instrumentId: string) {
    const instrument = await this.prisma.instrument.findUnique({ where: { id: instrumentId } });
    if (!instrument) throw new NotFoundException('Instrument not found');

    const snapshot = await this.prisma.compositionSnapshot.findFirst({
      where: { instrumentId },
      orderBy: { asOfDate: 'desc' },
      include: { constituents: true },
    });

    if (!snapshot) {
      await this.queues.enqueueSyncInstrument(instrumentId);
      return {
        instrumentId,
        status: 'unavailable',
        asOf: null,
        holdings: [],
        message: 'Composition data is not available yet or the provider does not supply holdings for this instrument.',
      };
    }

    return {
      instrumentId,
      status: snapshot.status,
      asOf: snapshot.asOfDate.toISOString().slice(0, 10),
      holdings: snapshot.constituents.map((c) => ({
        name: c.name,
        ticker: c.ticker,
        weightPct: c.weightPct?.toString() ?? null,
        currency: c.currency,
      })),
      message:
        snapshot.status === 'unavailable'
          ? 'Holdings are not available from the market-data provider for this instrument.'
          : snapshot.status === 'partial'
            ? 'Only partial holdings/weights are available from the provider.'
            : null,
    };
  }
}
