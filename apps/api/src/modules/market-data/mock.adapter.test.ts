import { describe, expect, it } from 'vitest';
import { MockMarketDataAdapter } from './mock.adapter';

describe('MockMarketDataAdapter fixtures', () => {
  const adapter = new MockMarketDataAdapter();

  it('searches NVIDIA and disambiguates exchanges', async () => {
    const hits = await adapter.search('NVIDIA');
    expect(hits.some((h) => h.providerSymbol === 'NVDA.US')).toBe(true);
    expect(hits.some((h) => h.providerSymbol === 'NVD.XETRA')).toBe(true);
  });

  it('returns unavailable composition for Finnish fund-like symbols', async () => {
    const c = await adapter.getComposition('SEB003.FUND');
    expect(c.status).toBe('unavailable');
    expect(c.holdings).toHaveLength(0);
  });

  it('returns holdings for an ETF fixture', async () => {
    const c = await adapter.getComposition('IWDA.LSE');
    expect(c.status).toBe('full');
    expect(c.holdings.length).toBeGreaterThan(0);
  });
});
