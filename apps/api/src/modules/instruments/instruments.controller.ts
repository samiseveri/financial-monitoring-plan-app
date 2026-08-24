import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '../auth/auth.guard';
import { InstrumentsService } from './instruments.service';

class ResolveInstrumentDto {
  @IsString()
  providerSymbol!: string;

  @IsString()
  name!: string;

  @IsString()
  type!: string;

  @IsString()
  currency!: string;

  @IsString()
  exchangeCode!: string;

  @IsOptional()
  @IsString()
  isin?: string;

  @IsOptional()
  @IsString()
  country?: string;
}

@Controller('instruments')
@UseGuards(AuthGuard)
export class InstrumentsController {
  constructor(private readonly instruments: InstrumentsService) {}

  @Get('search')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  search(@Query('q') q = '') {
    return this.instruments.search(q);
  }

  @Post('resolve')
  resolve(@Body() dto: ResolveInstrumentDto) {
    return this.instruments.resolveFromSearchHit(dto);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.instruments.getById(id);
  }

  @Get(':id/bars')
  bars(@Param('id') id: string, @Query('range') range = '1Y') {
    return this.instruments.getBars(id, range);
  }

  @Get(':id/periods')
  periods(@Param('id') id: string) {
    return this.instruments.getPeriods(id);
  }
}
