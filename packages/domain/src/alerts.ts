export interface AlertRule {
  id: string;
  scope: 'instrument' | 'portfolio';
  condition:
    | 'price_gte'
    | 'price_lte'
    | 'day_change_pct_gte'
    | 'day_change_pct_lte'
    | 'portfolio_value_gte'
    | 'portfolio_value_lte'
    | 'portfolio_day_pl_gte'
    | 'portfolio_day_pl_lte';
  threshold: string;
  instrumentId?: string | null;
  enabled: boolean;
}

export interface MarketContext {
  marketDate: string;
  quotes: Record<string, { price: string; changePct: string }>;
  portfolioValue?: string;
  portfolioDayPl?: string;
}

export interface AlertEvalResult {
  fired: boolean;
  observedValue: string;
}

export function evaluateAlert(alert: AlertRule, ctx: MarketContext): AlertEvalResult {
  const t = Number(alert.threshold);
  if (alert.scope === 'instrument' && alert.instrumentId) {
    const q = ctx.quotes[alert.instrumentId];
    if (!q) return { fired: false, observedValue: '0' };
    const price = Number(q.price);
    const pct = Number(q.changePct);
    switch (alert.condition) {
      case 'price_gte':
        return { fired: price >= t, observedValue: q.price };
      case 'price_lte':
        return { fired: price <= t, observedValue: q.price };
      case 'day_change_pct_gte':
        return { fired: pct >= t, observedValue: q.changePct };
      case 'day_change_pct_lte':
        return { fired: pct <= t, observedValue: q.changePct };
      default:
        return { fired: false, observedValue: '0' };
    }
  }

  const value = Number(ctx.portfolioValue ?? '0');
  const dayPl = Number(ctx.portfolioDayPl ?? '0');
  switch (alert.condition) {
    case 'portfolio_value_gte':
      return { fired: value >= t, observedValue: String(value) };
    case 'portfolio_value_lte':
      return { fired: value <= t, observedValue: String(value) };
    case 'portfolio_day_pl_gte':
      return { fired: dayPl >= t, observedValue: String(dayPl) };
    case 'portfolio_day_pl_lte':
      return { fired: dayPl <= t, observedValue: String(dayPl) };
    default:
      return { fired: false, observedValue: '0' };
  }
}

export function alertIdempotencyKey(alertId: string, marketDate: string, condition: string) {
  return `${alertId}:${marketDate}:${condition}`;
}
