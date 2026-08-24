import { Injectable } from '@nestjs/common';
import { ReportType } from '@market-monitor/domain';
import { PrismaService } from '../../prisma/prisma.module';

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  periodBounds(type: ReportType, asOf: Date): { start: Date; end: Date } {
    const end = new Date(Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate()));
    let start = new Date(end);
    if (type === 'daily') {
      start = end;
    } else if (type === 'monthly') {
      start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
    } else if (type === 'quarterly') {
      const q = Math.floor(end.getUTCMonth() / 3) * 3;
      start = new Date(Date.UTC(end.getUTCFullYear(), q, 1));
    } else {
      start = new Date(Date.UTC(end.getUTCFullYear(), 0, 1));
    }
    return { start, end };
  }

  async isHoliday(exchangeCode: string, date: Date) {
    const row = await this.prisma.exchangeHoliday.findUnique({
      where: {
        exchangeCode_holidayDate: {
          exchangeCode,
          holidayDate: new Date(date.toISOString().slice(0, 10) + 'T00:00:00.000Z'),
        },
      },
    });
    return !!row;
  }

  isWeekend(date: Date) {
    const d = date.getUTCDay();
    return d === 0 || d === 6;
  }
}
