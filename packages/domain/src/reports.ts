export type ReportType = 'daily' | 'monthly' | 'quarterly' | 'annual';

export interface ReportDocument {
  version: 1;
  meta: {
    type: ReportType;
    periodKey: string;
    periodStart: string;
    periodEnd: string;
    generatedAt: string;
    status: 'complete' | 'partial' | 'failed';
    baseCurrency: string;
  };
  portfolioSummary: {
    valueEur: string;
    dayPlEur: string;
    dayPlPct: string;
    totalPlEur: string;
    totalReturnPct: string;
    startValueEur?: string;
    endValueEur?: string;
    contributions?: string;
    withdrawals?: string;
    periodReturnPct?: string;
  };
  investments: Array<{
    instrumentId: string;
    name: string;
    valueEur: string;
    dayPlEur: string;
    dayPct: string;
    totalPlEur: string;
    returnPct: string;
    allocationPct: string;
  }>;
  compositionBreakdowns: Array<{
    instrumentId: string;
    name: string;
    status: string;
    asOf?: string;
    holdings: Array<{ name: string; ticker?: string; weightPct?: string; dayPct?: string }>;
  }>;
  watchlist: Array<{
    instrumentId: string;
    name: string;
    dayPct: string;
    price: string;
  }>;
  summary: {
    best?: { name: string; dayPct: string };
    worst?: { name: string; dayPct: string };
    largestContributor?: { name: string; dayPlEur: string };
    largestLoss?: { name: string; dayPlEur: string };
  };
  disclaimers: string[];
}

export function hashInputs(parts: string[]): string {
  let h = 0;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return String(h >>> 0);
}

export function periodKey(type: ReportType, date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  if (type === 'daily') return `${y}-${m}-${d}`;
  if (type === 'monthly') return `${y}-${m}`;
  if (type === 'quarterly') return `${y}-Q${Math.floor(date.getUTCMonth() / 3) + 1}`;
  return String(y);
}
