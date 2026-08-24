export type InstrumentType = 'stock' | 'etf' | 'fund' | 'index' | 'other';
export type QuoteQuality = 'realtime' | 'delayed' | 'eod' | 'stale' | 'missing';

export interface ProviderSearchHit {
  providerSymbol: string;
  name: string;
  isin?: string;
  type: InstrumentType;
  currency: string;
  exchangeCode: string;
  country?: string;
}

export interface ProviderQuote {
  providerSymbol: string;
  price: string;
  previousClose?: string;
  changeAbs?: string;
  changePct?: string;
  asOf: string;
  quality: QuoteQuality;
}

export interface ProviderBar {
  date: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume?: string;
}

export interface ProviderHolding {
  name: string;
  ticker?: string;
  weightPct?: string;
  currency?: string;
}

export interface ProviderComposition {
  asOf?: string;
  status: 'full' | 'partial' | 'unavailable';
  holdings: ProviderHolding[];
}

export interface MarketDataPort {
  search(query: string): Promise<ProviderSearchHit[]>;
  getQuote(providerSymbol: string): Promise<ProviderQuote | null>;
  getHistory(providerSymbol: string, from: string, to: string): Promise<ProviderBar[]>;
  getComposition(providerSymbol: string): Promise<ProviderComposition>;
}

export const MARKET_DATA_PORT = Symbol('MARKET_DATA_PORT');
