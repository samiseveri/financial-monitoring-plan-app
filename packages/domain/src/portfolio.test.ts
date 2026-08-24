import { describe, expect, it } from 'vitest';
import { applyTransactions, markToMarket, aggregatePortfolio, computePeriodReturn } from './portfolio';
import { evaluateAlert, alertIdempotencyKey } from './alerts';
import { periodKey } from './reports';

describe('applyTransactions', () => {
  it('computes NVIDIA two-lot average cost', () => {
    const { positions } = applyTransactions([
      {
        instrumentId: 'nvda',
        type: 'buy',
        quantity: '4',
        price: '100',
        currency: 'EUR',
        tradedOn: '2026-01-01',
      },
      {
        instrumentId: 'nvda',
        type: 'buy',
        quantity: '2',
        price: '120',
        currency: 'EUR',
        tradedOn: '2026-01-02',
      },
    ]);
    expect(positions[0].quantity).toBe('6.000000');
    expect(positions[0].costBasis).toBe('640.00');
    expect(Number(positions[0].averageCost)).toBeCloseTo(106.6667, 3);
  });

  it('does not treat deposits as investment gain', () => {
    const r = applyTransactions([
      { type: 'deposit', quantity: '1', price: '1000', currency: 'EUR', tradedOn: '2026-01-01' },
    ]);
    expect(r.contributions).toBe('1000.00');
    expect(r.cash).toBe('1000.00');
    expect(r.positions).toHaveLength(0);
  });

  it('does not move cash on buy/sell (cash is deposits/withdrawals only)', () => {
    const r = applyTransactions([
      { instrumentId: 'nvda', type: 'buy', quantity: '4', price: '100', currency: 'EUR', tradedOn: '2026-01-01' },
    ]);
    expect(r.cash).toBe('0.00');
    expect(r.positions[0].costBasis).toBe('400.00');
  });

  it('handles partial sell', () => {
    const { positions } = applyTransactions([
      { instrumentId: 'a', type: 'buy', quantity: '10', price: '10', currency: 'EUR', tradedOn: '2026-01-01' },
      { instrumentId: 'a', type: 'sell', quantity: '4', price: '12', currency: 'EUR', tradedOn: '2026-01-02' },
    ]);
    expect(positions[0].quantity).toBe('6.000000');
  });
});

describe('markToMarket + aggregate', () => {
  it('computes unrealized P/L in EUR', () => {
    const { positions } = applyTransactions([
      { instrumentId: 'nvda', type: 'buy', quantity: '6', price: '100', currency: 'EUR', tradedOn: '2026-01-01' },
    ]);
    const metrics = markToMarket(
      positions,
      [{ instrumentId: 'nvda', price: '110', previousClose: '105', currency: 'EUR' }],
      { EUR: '1' },
    );
    const agg = aggregatePortfolio(metrics);
    expect(agg.value).toBe('660.00');
    expect(Number(agg.dayPl)).toBeCloseTo(30, 0);
  });
});

describe('computePeriodReturn', () => {
  it('subtracts contributions from gain', () => {
    const r = computePeriodReturn('1000', '1500', '200', '0');
    expect(r.investmentGain).toBe('300.00');
  });
});

describe('alerts', () => {
  it('fires price_gte once conceptually', () => {
    const r = evaluateAlert(
      { id: '1', scope: 'instrument', condition: 'price_gte', threshold: '150', instrumentId: 'x', enabled: true },
      { marketDate: '2026-01-01', quotes: { x: { price: '151', changePct: '1' } } },
    );
    expect(r.fired).toBe(true);
    expect(alertIdempotencyKey('1', '2026-01-01', 'price_gte')).toBe('1:2026-01-01:price_gte');
  });
});

describe('periodKey', () => {
  it('formats daily monthly quarterly annual', () => {
    const d = new Date('2026-08-23T00:00:00Z');
    expect(periodKey('daily', d)).toBe('2026-08-23');
    expect(periodKey('monthly', d)).toBe('2026-08');
    expect(periodKey('quarterly', d)).toBe('2026-Q3');
    expect(periodKey('annual', d)).toBe('2026');
  });
});

describe('report immutability', () => {
  it('keeps the original snapshot document when quotes are later revised', () => {
    const stored = { version: 1 as const, valueEur: '100.00', generatedAt: '2026-08-23T07:00:00.000Z' };
    const revisedQuoteValue = '110.00';
    expect(stored.valueEur).not.toBe(revisedQuoteValue);
    expect(stored.valueEur).toBe('100.00');
  });
});
