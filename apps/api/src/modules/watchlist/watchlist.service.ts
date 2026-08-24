import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.module';
import { InstrumentsService } from '../instruments/instruments.service';

@Injectable()
export class WatchlistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly instruments: InstrumentsService,
  ) {}

  async list(userId: string) {
    const items = await this.prisma.watchlistItem.findMany({
      where: { userId },
      include: {
        instrument: {
          include: { quotes: { orderBy: { marketDate: 'desc' }, take: 1 } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return items.map((item) => {
      const q = item.instrument.quotes[0];
      return {
        id: item.id,
        instrumentId: item.instrumentId,
        name: item.instrument.name,
        providerSymbol: item.instrument.providerSymbol,
        ticker: item.instrument.providerSymbol.split('.')[0],
        exchangeCode: item.instrument.exchangeCode,
        type: item.instrument.type,
        currency: item.instrument.currency,
        price: q?.price.toString() ?? null,
        changePct: q?.changePct?.toString() ?? null,
        asOf: q?.asOf.toISOString() ?? null,
        quality: q?.quality ?? 'missing',
      };
    });
  }

  async add(userId: string, body: {
    instrumentId?: string;
    providerSymbol?: string;
    name?: string;
    type?: string;
    currency?: string;
    exchangeCode?: string;
    isin?: string;
    country?: string;
  }) {
    let instrumentId = body.instrumentId;
    if (!instrumentId && body.providerSymbol) {
      const inst = await this.instruments.resolveFromSearchHit({
        providerSymbol: body.providerSymbol,
        name: body.name ?? body.providerSymbol,
        type: body.type ?? 'other',
        currency: body.currency ?? 'USD',
        exchangeCode: body.exchangeCode ?? body.providerSymbol.split('.').pop() ?? 'US',
        isin: body.isin,
        country: body.country,
      });
      instrumentId = inst.id;
    }
    if (!instrumentId) throw new NotFoundException('instrumentId or providerSymbol required');

    try {
      const item = await this.prisma.watchlistItem.create({
        data: { userId, instrumentId },
      });
      return { id: item.id, instrumentId };
    } catch {
      throw new ConflictException('Already on watchlist');
    }
  }

  async remove(userId: string, instrumentId: string) {
    await this.prisma.watchlistItem.deleteMany({ where: { userId, instrumentId } });
    return { ok: true };
  }
}
