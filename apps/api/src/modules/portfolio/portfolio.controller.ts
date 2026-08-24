import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { PortfolioService } from './portfolio.service';

class CreateTxDto {
  @IsString() type!: string;
  @IsString() quantity!: string;
  @IsString() price!: string;
  @IsOptional() @IsString() fee?: string;
  @IsString() currency!: string;
  @IsString() tradedOn!: string;
  @IsOptional() @IsString() instrumentId?: string;
  @IsOptional() @IsString() providerSymbol?: string;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() instrumentType?: string;
  @IsOptional() @IsString() exchangeCode?: string;
  @IsOptional() @IsString() isin?: string;
}

@Controller('portfolio')
@UseGuards(AuthGuard)
export class PortfolioController {
  constructor(private readonly portfolio: PortfolioService) {}

  @Get('holdings')
  holdings(@CurrentUser() user: AuthUser) {
    return this.portfolio.getHoldings(user.id);
  }

  @Get('transactions')
  transactions(@CurrentUser() user: AuthUser) {
    return this.portfolio.listTransactions(user.id);
  }

  @Post('transactions')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTxDto) {
    return this.portfolio.addTransaction(user.id, dto);
  }

  @Delete('transactions/:id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.portfolio.deleteTransaction(user.id, id);
  }
}
