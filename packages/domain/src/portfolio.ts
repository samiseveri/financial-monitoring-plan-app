import { add, div, formatMoney, mul, parseMoney, pctChange, sub } from './money';

export type TransactionType = 'buy' | 'sell' | 'deposit' | 'withdrawal';

export interface Transaction {
  id?: string;
  instrumentId?: string | null;
  type: TransactionType;
  quantity: string;
  price: string;
  currency: string;
  fee?: string;
  tradedOn: string;
}

export interface PositionState {
  instrumentId: string;
  quantity: string;
  costBasis: string;
  averageCost: string;
  currency: string;
  realizedPl: string;
}

export interface QuoteInput {
  instrumentId: string;
  price: string;
  previousClose?: string | null;
  currency: string;
}

export interface PositionMetrics {
  instrumentId: string;
  quantity: string;
  averageCost: string;
  costBasis: string;
  marketValue: string;
  unrealizedPl: string;
  unrealizedPct: string;
  dayPl: string;
  dayPct: string;
  currency: string;
  allocationPct: string;
}

export interface PortfolioMetrics {
  value: string;
  dayPl: string;
  dayPct: string;
  totalPl: string;
  totalReturnPct: string;
  invested: string;
  cash: string;
}

export function applyTransactions(transactions: Transaction[]): {
  positions: PositionState[];
  cash: string;
  contributions: string;
  withdrawals: string;
} {
  const sorted = [...transactions].sort((a, b) => a.tradedOn.localeCompare(b.tradedOn));
  const map = new Map<string, { qty: bigint; cost: bigint; currency: string; realized: bigint }>();
  let cash = 0n;
  let contributions = 0n;
  let withdrawals = 0n;

  for (const tx of sorted) {
    const qty = parseMoney(tx.quantity);
    const price = parseMoney(tx.price);
    const fee = parseMoney(tx.fee ?? '0');

    if (tx.type === 'deposit') {
      const amt = add(mul(qty, price), fee);
      cash = add(cash, amt);
      contributions = add(contributions, amt);
      continue;
    }
    if (tx.type === 'withdrawal') {
      const amt = add(mul(qty, price), fee);
      cash = sub(cash, amt);
      withdrawals = add(withdrawals, amt);
      continue;
    }

    const id = tx.instrumentId;
    if (!id) continue;
    const cur = map.get(id) ?? { qty: 0n, cost: 0n, currency: tx.currency, realized: 0n };

    if (tx.type === 'buy') {
      const spend = add(mul(qty, price), fee);
      cur.qty = add(cur.qty, qty);
      cur.cost = add(cur.cost, spend);
    } else if (tx.type === 'sell') {
      const proceeds = sub(mul(qty, price), fee);
      const avg = cur.qty === 0n ? 0n : div(cur.cost, cur.qty);
      const costSold = mul(avg, qty);
      cur.realized = add(cur.realized, sub(proceeds, costSold));
      cur.qty = sub(cur.qty, qty);
      cur.cost = sub(cur.cost, costSold);
      if (cur.qty <= 0n) {
        cur.qty = 0n;
        cur.cost = 0n;
      }
    }
    map.set(id, cur);
  }

  const positions: PositionState[] = [];
  for (const [instrumentId, p] of map) {
    if (p.qty <= 0n) continue;
    positions.push({
      instrumentId,
      quantity: formatMoney(p.qty, 6),
      costBasis: formatMoney(p.cost, 2),
      averageCost: formatMoney(p.qty === 0n ? 0n : div(p.cost, p.qty), 4),
      currency: p.currency,
      realizedPl: formatMoney(p.realized, 2),
    });
  }

  return {
    positions,
    cash: formatMoney(cash, 2),
    contributions: formatMoney(contributions, 2),
    withdrawals: formatMoney(withdrawals, 2),
  };
}

export function markToMarket(
  positions: PositionState[],
  quotes: QuoteInput[],
  fxToEur: Record<string, string>,
): PositionMetrics[] {
  const quoteMap = new Map(quotes.map((q) => [q.instrumentId, q]));
  const rows: Omit<PositionMetrics, 'allocationPct'>[] = [];

  for (const pos of positions) {
    const q = quoteMap.get(pos.instrumentId);
    const fx = parseMoney(fxToEur[pos.currency] ?? (pos.currency === 'EUR' ? '1' : '0'));
    const qty = parseMoney(pos.quantity);
    const cost = parseMoney(pos.costBasis);
    const price = q ? parseMoney(q.price) : 0n;
    const prev = q?.previousClose ? parseMoney(q.previousClose) : price;
    const marketNative = mul(qty, price);
    const costEur = mul(cost, fx);
    const marketEur = mul(marketNative, fx);
    const prevEur = mul(mul(qty, prev), fx);
    const unreal = sub(marketEur, costEur);
    const day = sub(marketEur, prevEur);

    rows.push({
      instrumentId: pos.instrumentId,
      quantity: pos.quantity,
      averageCost: pos.averageCost,
      costBasis: formatMoney(costEur, 2),
      marketValue: formatMoney(marketEur, 2),
      unrealizedPl: formatMoney(unreal, 2),
      unrealizedPct: formatMoney(pctChange(marketEur, costEur), 2),
      dayPl: formatMoney(day, 2),
      dayPct: formatMoney(pctChange(marketEur, prevEur), 2),
      currency: 'EUR',
    });
  }

  const total = rows.reduce((s, r) => add(s, parseMoney(r.marketValue)), 0n);
  return rows.map((r) => ({
    ...r,
    allocationPct:
      total === 0n
        ? '0.00'
        : formatMoney(div(mul(parseMoney(r.marketValue), parseMoney('100')), total), 2),
  }));
}

export function aggregatePortfolio(metrics: PositionMetrics[], cashEur = '0'): PortfolioMetrics {
  let value = parseMoney(cashEur);
  let dayPl = 0n;
  let cost = 0n;
  for (const m of metrics) {
    value = add(value, parseMoney(m.marketValue));
    dayPl = add(dayPl, parseMoney(m.dayPl));
    cost = add(cost, parseMoney(m.costBasis));
  }
  const prev = sub(value, dayPl);
  const totalPl = sub(value, cost);
  return {
    value: formatMoney(value, 2),
    dayPl: formatMoney(dayPl, 2),
    dayPct: formatMoney(pctChange(value, prev), 2),
    totalPl: formatMoney(totalPl, 2),
    totalReturnPct: formatMoney(pctChange(value, cost), 2),
    invested: formatMoney(cost, 2),
    cash: cashEur,
  };
}

export function computePeriodReturn(startValue: string, endValue: string, contributions: string, withdrawals: string) {
  const start = parseMoney(startValue);
  const end = parseMoney(endValue);
  const contrib = parseMoney(contributions);
  const wd = parseMoney(withdrawals);
  const gain = sub(sub(add(end, wd), start), contrib);
  const denom = add(start, contrib);
  return {
    gain: formatMoney(gain, 2),
    returnPct: formatMoney(pctChange(add(start, gain), start === 0n ? denom : start), 2),
    investmentGain: formatMoney(gain, 2),
  };
}

export function computeAllocation(metrics: PositionMetrics[]) {
  return metrics.map((m) => ({
    instrumentId: m.instrumentId,
    valueEur: m.marketValue,
    pct: m.allocationPct,
  }));
}
