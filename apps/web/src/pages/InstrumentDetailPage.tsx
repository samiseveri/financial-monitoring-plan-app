import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatMoney, formatPct, signedClass } from '@/lib/utils';

const RANGES = ['1W', '1M', '3M', '6M', '1Y', '5Y'] as const;

export function InstrumentDetailPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const [range, setRange] = useState<string>('1Y');
  const [msg, setMsg] = useState('');

  const detail = useQuery({ queryKey: ['instrument', id], queryFn: () => api.getInstrument(id), enabled: !!id });
  const bars = useQuery({ queryKey: ['bars', id, range], queryFn: () => api.getBars(id, range), enabled: !!id });
  const periods = useQuery({ queryKey: ['periods', id], queryFn: () => api.getPeriods(id), enabled: !!id });
  const composition = useQuery({
    queryKey: ['composition', id],
    queryFn: () => api.getComposition(id),
    enabled: !!id,
  });

  const d = detail.data as {
    name?: string;
    providerSymbol?: string;
    type?: string;
    currency?: string;
    exchangeCode?: string;
    isin?: string | null;
    quote?: {
      price: string;
      changePct: string | null;
      asOf: string;
      quality: string;
    } | null;
  } | undefined;

  async function addWatch() {
    await api.addWatchlist({ instrumentId: id });
    setMsg('Added to watchlist');
    qc.invalidateQueries({ queryKey: ['watchlist'] });
  }

  const chartData = (bars.data ?? []).map((b) => ({
    date: b.date,
    close: Number(b.close),
  }));

  return (
    <div className="space-y-6">
      {detail.isLoading && <p className="text-muted">Loading…</p>}
      {detail.error && <p className="text-loss">Could not load instrument</p>}
      {d && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">{d.name}</h1>
              <p className="text-muted">
                {d.providerSymbol} · {d.exchangeCode} · {d.type} · {d.currency}
                {d.isin ? ` · ISIN ${d.isin}` : ''}
              </p>
              <p className="mt-2 text-3xl font-semibold">
                {formatMoney(d.quote?.price ?? null, d.currency)}
                <span className={`ml-3 text-lg ${signedClass(d.quote?.changePct)}`}>
                  {formatPct(d.quote?.changePct)}
                </span>
              </p>
              <p className="text-xs text-muted">
                {d.quote
                  ? `${d.quote.quality.toUpperCase()} · as of ${new Date(d.quote.asOf).toLocaleString()}`
                  : 'Price unavailable'}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={addWatch}>Add to watchlist</Button>
              <Link to={`/portfolio?instrumentId=${id}`}><Button>Add transaction</Button></Link>
            </div>
          </div>
          {msg && <p className="text-sm text-gain">{msg}</p>}

          <Card>
            <CardHeader>
              <CardTitle>Chart</CardTitle>
              <CardDescription>End-of-day closes from stored history</CardDescription>
            </CardHeader>
            <div className="mb-3 flex flex-wrap gap-2">
              {RANGES.map((r) => (
                <Button key={r} size="sm" variant={range === r ? 'default' : 'secondary'} onClick={() => setRange(r)}>
                  {r}
                </Button>
              ))}
            </div>
            <div className="h-64">
              {chartData.length === 0 ? (
                <p className="flex h-full items-center justify-center text-sm text-muted">
                  Historical data not available yet (sync may still be running)
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <XAxis dataKey="date" hide />
                    <YAxis domain={['auto', 'auto']} width={60} />
                    <Tooltip />
                    <Line type="monotone" dataKey="close" stroke="#3b82f6" dot={false} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Performance periods</CardTitle>
            </CardHeader>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {Object.entries(periods.data ?? {}).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted">{k}</p>
                  <p className={`font-semibold ${signedClass(v?.pct)}`}>{v ? formatPct(v.pct) : '—'}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Composition</CardTitle>
              <CardDescription>
                {composition.data?.asOf ? `Holdings as of ${composition.data.asOf}` : 'Fund/index holdings'}
              </CardDescription>
            </CardHeader>
            {composition.data?.message && (
              <p className="mb-3 text-sm text-muted">{composition.data.message}</p>
            )}
            {composition.data?.status === 'unavailable' || !composition.data?.holdings.length ? (
              <p className="py-8 text-center text-sm text-muted">Composition unavailable from provider</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted">
                    <tr>
                      <th className="p-2">Name</th>
                      <th className="p-2">Ticker</th>
                      <th className="p-2">Weight %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {composition.data.holdings.map((h, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="p-2">{h.name}</td>
                        <td className="p-2">{h.ticker ?? '—'}</td>
                        <td className="p-2">{h.weightPct ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
