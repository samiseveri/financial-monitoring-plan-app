import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { WatchlistService } from './watchlist.service';

class AddWatchlistDto {
  @IsOptional() @IsString() instrumentId?: string;
  @IsOptional() @IsString() providerSymbol?: string;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() type?: string;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsString() exchangeCode?: string;
  @IsOptional() @IsString() isin?: string;
  @IsOptional() @IsString() country?: string;
}

@Controller('watchlist')
@UseGuards(AuthGuard)
export class WatchlistController {
  constructor(private readonly watchlist: WatchlistService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.watchlist.list(user.id);
  }

  @Post()
  add(@CurrentUser() user: AuthUser, @Body() dto: AddWatchlistDto) {
    return this.watchlist.add(user.id, dto);
  }

  @Delete(':instrumentId')
  remove(@CurrentUser() user: AuthUser, @Param('instrumentId') instrumentId: string) {
    return this.watchlist.remove(user.id, instrumentId);
  }
}
