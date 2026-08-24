import { Controller, Get, Header, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { ReportsService } from './reports.service';
import { ReportDocument, ReportType } from '@market-monitor/domain';

@Controller('reports')
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query('type') type?: string,
    @Query('year') year?: string,
  ) {
    return this.reports.list(user.id, type, year);
  }

  @Get('tree')
  tree(@CurrentUser() user: AuthUser, @Query('year') year = String(new Date().getUTCFullYear())) {
    return this.reports.tree(user.id, year);
  }

  @Post('generate')
  generate(@CurrentUser() user: AuthUser, @Query('type') type: ReportType = 'daily') {
    return this.reports.generate(user.id, type);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.reports.get(user.id, id);
  }

  @Get(':id/export.csv')
  @Header('Content-Type', 'text/csv')
  async csv(@CurrentUser() user: AuthUser, @Param('id') id: string, @Res() res: Response) {
    const report = await this.reports.get(user.id, id);
    const csv = this.reports.toCsv(report.content as unknown as ReportDocument);
    res.setHeader('Content-Disposition', `attachment; filename="report-${report.periodKey}.csv"`);
    res.send(csv);
  }

  @Get(':id/export.pdf')
  async pdf(@CurrentUser() user: AuthUser, @Param('id') id: string, @Res() res: Response) {
    const report = await this.reports.get(user.id, id);
    const content = report.content as unknown as ReportDocument;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Report ${content.meta.periodKey}</title>
      <style>body{font-family:sans-serif;padding:24px;color:#111}h1{font-size:20px}table{border-collapse:collapse;width:100%;margin-top:12px}td,th{border:1px solid #ccc;padding:6px;font-size:12px}</style>
      </head><body>
      <h1>${content.meta.type.toUpperCase()} report ${content.meta.periodKey}</h1>
      <p>Portfolio value: ${content.portfolioSummary.valueEur} EUR | Day P/L: ${content.portfolioSummary.dayPlEur} (${content.portfolioSummary.dayPlPct}%)</p>
      <table><thead><tr><th>Name</th><th>Value</th><th>Day %</th><th>P/L</th><th>Alloc %</th></tr></thead><tbody>
      ${content.investments.map((i) => `<tr><td>${i.name}</td><td>${i.valueEur}</td><td>${i.dayPct}</td><td>${i.totalPlEur}</td><td>${i.allocationPct}</td></tr>`).join('')}
      </tbody></table>
      <p style="margin-top:24px;font-size:11px;color:#666">${content.disclaimers.join(' ')}</p>
      <script>window.onload=()=>window.print()</script>
      </body></html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  }
}
