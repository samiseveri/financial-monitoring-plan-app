import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  MarketDataPort,
  ProviderBar,
  ProviderComposition,
  ProviderQuote,
  ProviderSearchHit,
  InstrumentType,
} from './market-data.port';

@Injectable()
export class EodhdAdapter implements MarketDataPort {
  private readonly logger = new Logger(EodhdAdapter.name);
  private lastCall = 0;
  private readonly minIntervalMs = 70;

  constructor(private readonly config: ConfigService) {}

  private get apiKey() {
    return this.config.get<string>('EODHD_API_KEY')?.trim() ?? '';
  }

  private async throttle() {
    const wait = this.minIntervalMs - (Date.now() - this.lastCall);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.lastCall = Date.now();
  }

  private async getJson<T>(url: string, retries = 3): Promise<T> {
    if (!this.apiKey) {
      throw new Error('EODHD_API_KEY is not configured');
    }
    let lastErr: unknown;
    for (let i = 0; i < retries; i++) {
      await this.throttle();
      try {
        const res = await fetch(url);
        if (res.status === 429) {
          await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
          continue;
        }
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`EODHD ${res.status}: ${text.slice(0, 200)}`);
        }
        return (await res.json()) as T;
      } catch (e) {
        lastErr = e;
        this.logger.warn(`EODHD request failed (attempt ${i + 1}): ${String(e)}`);
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  }

  private mapType(raw?: string, code?: string): InstrumentType {
    const t = (raw ?? '').toLowerCase();
    const c = (code ?? '').toUpperCase();
    if (t.includes('etf') || c.includes('ETF')) return 'etf';
    if (t.includes('fund') || c === 'EUFUND' || t.includes('mutual')) return 'fund';
    if (t.includes('index') || c === 'INDX') return 'index';
    if (t.includes('common stock') || t.includes('stock') || t === 'equity') return 'stock';
    return 'other';
  }

  async search(query: string): Promise<ProviderSearchHit[]> {
    const q = encodeURIComponent(query.trim());
    const url = `https://eodhd.com/api/search/${q}?api_token=${this.apiKey}&limit=25&fmt=json`;
    const data = await this.getJson<
      Array<{
        Code?: string;
        Exchange?: string;
        Name?: string;
        Type?: string;
        Country?: string;
        Currency?: string;
        ISIN?: string;
      }>
    >(url);

    if (!Array.isArray(data)) return [];

    return data
      .filter((r) => r.Code && r.Exchange)
      .map((r) => {
        const exchangeCode = String(r.Exchange).toUpperCase();
        const code = String(r.Code).toUpperCase();
        return {
          providerSymbol: `${code}.${exchangeCode}`,
          name: r.Name ?? `${code}.${exchangeCode}`,
          isin: r.ISIN || undefined,
          type: this.mapType(r.Type, exchangeCode),
          currency: (r.Currency ?? 'USD').toUpperCase(),
          exchangeCode,
          country: r.Country,
        };
      });
  }

  async getQuote(providerSymbol: string): Promise<ProviderQuote | null> {
    const url = `https://eodhd.com/api/real-time/${encodeURIComponent(providerSymbol)}?api_token=${this.apiKey}&fmt=json`;
    try {
      const data = await this.getJson<{
        code?: string;
        close?: number | string;
        previousClose?: number | string;
        change_p?: number | string;
        change?: number | string;
        timestamp?: number;
      }>(url);

      const price = Number(data.close);
      if (!Number.isFinite(price)) return null;
      const prev = data.previousClose != null ? Number(data.previousClose) : undefined;
      const changeAbs = data.change != null ? Number(data.change) : prev != null ? price - prev : undefined;
      const changePct =
        data.change_p != null
          ? Number(data.change_p)
          : prev && prev !== 0
            ? ((price - prev) / prev) * 100
            : undefined;
      const asOf = data.timestamp
        ? new Date(data.timestamp * 1000).toISOString()
        : new Date().toISOString();

      return {
        providerSymbol,
        price: price.toFixed(8),
        previousClose: prev != null && Number.isFinite(prev) ? prev.toFixed(8) : undefined,
        changeAbs: changeAbs != null && Number.isFinite(changeAbs) ? changeAbs.toFixed(8) : undefined,
        changePct: changePct != null && Number.isFinite(changePct) ? changePct.toFixed(4) : undefined,
        asOf,
        quality: 'delayed',
      };
    } catch (e) {
      this.logger.warn(`real-time failed for ${providerSymbol}, falling back to EOD: ${String(e)}`);
      const bars = await this.getHistory(providerSymbol, this.daysAgo(10), this.daysAgo(0));
      if (bars.length === 0) return null;
      const last = bars[bars.length - 1];
      const prev = bars.length > 1 ? bars[bars.length - 2] : undefined;
      const price = Number(last.close);
      const prevClose = prev ? Number(prev.close) : undefined;
      return {
        providerSymbol,
        price: last.close,
        previousClose: prev?.close,
        changeAbs:
          prevClose != null ? (price - prevClose).toFixed(8) : undefined,
        changePct:
          prevClose && prevClose !== 0
            ? (((price - prevClose) / prevClose) * 100).toFixed(4)
            : undefined,
        asOf: `${last.date}T21:00:00.000Z`,
        quality: 'eod',
      };
    }
  }

  async getHistory(providerSymbol: string, from: string, to: string): Promise<ProviderBar[]> {
    const url = `https://eodhd.com/api/eod/${encodeURIComponent(providerSymbol)}?api_token=${this.apiKey}&from=${from}&to=${to}&period=d&fmt=json&order=a`;
    const data = await this.getJson<
      Array<{ date: string; open: number; high: number; low: number; close: number; volume?: number }>
    >(url);
    if (!Array.isArray(data)) return [];
    return data.map((b) => ({
      date: b.date,
      open: Number(b.open).toFixed(8),
      high: Number(b.high).toFixed(8),
      low: Number(b.low).toFixed(8),
      close: Number(b.close).toFixed(8),
      volume: b.volume != null ? String(b.volume) : undefined,
    }));
  }

  async getComposition(providerSymbol: string): Promise<ProviderComposition> {
    const url = `https://eodhd.com/api/fundamentals/${encodeURIComponent(providerSymbol)}?api_token=${this.apiKey}&fmt=json`;
    try {
      const data = await this.getJson<{
        ETF_Data?: {
          Holdings?: Record<string, { Name?: string; Code?: string; Assets_?: string }>;
          Top_10_Holdings?: Record<string, { Name?: string; Code?: string; Assets_?: string }>;
        };
        Components?: Record<string, { Name?: string; Code?: string; Exchange?: string; Weight?: string }>;
        General?: { UpdatedAt?: string };
      }>(url);

      const holdings: ProviderComposition['holdings'] = [];

      const etfHoldings = data.ETF_Data?.Holdings ?? data.ETF_Data?.Top_10_Holdings;
      if (etfHoldings) {
        for (const h of Object.values(etfHoldings)) {
          holdings.push({
            name: h.Name ?? h.Code ?? 'Unknown',
            ticker: h.Code,
            weightPct: h.Assets_ != null ? String(h.Assets_) : undefined,
          });
        }
      }

      if (data.Components) {
        for (const h of Object.values(data.Components)) {
          holdings.push({
            name: h.Name ?? h.Code ?? 'Unknown',
            ticker: h.Code,
            weightPct: h.Weight != null ? String(h.Weight) : undefined,
          });
        }
      }

      if (holdings.length === 0) {
        return { status: 'unavailable', holdings: [] };
      }

      const withWeights = holdings.filter((h) => h.weightPct != null).length;
      return {
        asOf: data.General?.UpdatedAt,
        status: withWeights >= holdings.length * 0.5 ? 'full' : 'partial',
        holdings: holdings.slice(0, 50),
      };
    } catch (e) {
      this.logger.warn(`composition unavailable for ${providerSymbol}: ${String(e)}`);
      return { status: 'unavailable', holdings: [] };
    }
  }

  private daysAgo(n: number) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  }
}
