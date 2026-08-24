import { Injectable } from '@nestjs/common';
import {
  MarketDataPort,
  ProviderBar,
  ProviderComposition,
  ProviderQuote,
  ProviderSearchHit,
} from './market-data.port';

/** Fixture adapter for offline tests only — not used in production UI as live data. */
@Injectable()
export class MockMarketDataAdapter implements MarketDataPort {
  async search(query: string): Promise<ProviderSearchHit[]> {
    const q = query.toLowerCase();
    const all: ProviderSearchHit[] = [
      {
        providerSymbol: 'NVDA.US',
        name: 'NVIDIA Corporation',
        type: 'stock',
        currency: 'USD',
        exchangeCode: 'US',
        country: 'USA',
        isin: 'US67066G1040',
      },
      {
        providerSymbol: 'NVD.XETRA',
        name: 'NVIDIA Corporation',
        type: 'stock',
        currency: 'EUR',
        exchangeCode: 'XETRA',
        country: 'Germany',
      },
      {
        providerSymbol: 'NOKIA.HE',
        name: 'Nokia Oyj',
        type: 'stock',
        currency: 'EUR',
        exchangeCode: 'HE',
        country: 'Finland',
        isin: 'FI0009000681',
      },
      {
        providerSymbol: 'IWDA.LSE',
        name: 'iShares Core MSCI World UCITS ETF',
        type: 'etf',
        currency: 'USD',
        exchangeCode: 'LSE',
        country: 'UK',
      },
      {
        providerSymbol: 'SEB003.FUND',
        name: 'SEB Finland Fund (example without holdings)',
        type: 'fund',
        currency: 'EUR',
        exchangeCode: 'FUND',
        country: 'Finland',
      },
    ];
    return all.filter(
      (x) =>
        x.name.toLowerCase().includes(q) ||
        x.providerSymbol.toLowerCase().includes(q) ||
        (x.isin && x.isin.toLowerCase().includes(q)),
    );
  }

  async getQuote(providerSymbol: string): Promise<ProviderQuote | null> {
    return {
      providerSymbol,
      price: '100.00000000',
      previousClose: '98.00000000',
      changeAbs: '2.00000000',
      changePct: '2.0408',
      asOf: new Date().toISOString(),
      quality: 'eod',
    };
  }

  async getHistory(providerSymbol: string, from: string, to: string): Promise<ProviderBar[]> {
    const bars: ProviderBar[] = [];
    const start = new Date(from);
    const end = new Date(to);
    let price = 90;
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue;
      price += 0.1;
      const c = price.toFixed(8);
      bars.push({
        date: d.toISOString().slice(0, 10),
        open: c,
        high: c,
        low: c,
        close: c,
      });
    }
    return bars;
  }

  async getComposition(providerSymbol: string): Promise<ProviderComposition> {
    if (providerSymbol.endsWith('.FUND') || providerSymbol.endsWith('.HE')) {
      return { status: 'unavailable', holdings: [] };
    }
    if (providerSymbol.includes('IWDA') || providerSymbol.endsWith('.INDX')) {
      return {
        status: 'full',
        asOf: new Date().toISOString().slice(0, 10),
        holdings: [
          { name: 'Holding A', ticker: 'AAA', weightPct: '10' },
          { name: 'Holding B', ticker: 'BBB', weightPct: '8' },
        ],
      };
    }
    return { status: 'unavailable', holdings: [] };
  }
}
