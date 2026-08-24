import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CompositionsService } from './compositions.service';

@Controller('instruments')
@UseGuards(AuthGuard)
export class CompositionsController {
  constructor(private readonly compositions: CompositionsService) {}

  @Get(':id/composition')
  get(@Param('id') id: string) {
    return this.compositions.getForInstrument(id);
  }
}
