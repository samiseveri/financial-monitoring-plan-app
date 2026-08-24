import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { IsArray, IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { AlertsService } from './alerts.service';

class CreateAlertDto {
  @IsString() scope!: string;
  @IsString() condition!: string;
  @IsString() threshold!: string;
  @IsOptional() @IsString() instrumentId?: string;
  @IsOptional() @IsNumber() cooldownSeconds?: number;
  @IsOptional() @IsArray() channels?: string[];
}

class UpdateAlertDto {
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsString() threshold?: string;
  @IsOptional() @IsNumber() cooldownSeconds?: number;
  @IsOptional() @IsArray() channels?: string[];
}

@Controller('alerts')
@UseGuards(AuthGuard)
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.alerts.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateAlertDto) {
    return this.alerts.create(user.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateAlertDto) {
    return this.alerts.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.alerts.remove(user.id, id);
  }
}
