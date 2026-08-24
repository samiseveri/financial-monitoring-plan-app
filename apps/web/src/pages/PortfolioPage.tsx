import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { api, SearchHit } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatMoney, formatPct, signedClass } from '@/lib/utils';

export function PortfolioPage() {
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const holdingsQ = useQuery({ queryKey: ['holdings'], queryFn: api.holdings });
  const txsQ = useQuery({ queryKey: ['transactions'], queryFn: api.transactions });

  const [type, setType] = useState('buy');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('');
  const [fee, setFee] = useState('0');
  const [currency, setCurrency] = useState('EUR');
  const [tradedOn, setTradedOn] = useState(new Date().toISOString().slice(0, 10));
  const [instrumentId, setInstrumentId] = useState(params.get('instrumentId') ?? '');
  const [search, setSearch] = useState(params.get('add') ?? '');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [selected, setSelected] = useState<SearchHit | null>(null);
  const [error, setError] = useState('');

  async function onSearch(q: string) {
    setSearch(q);
    if (q.length < 2) return setHits([]);
    setHits(await api.searchInstruments(q));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.addTransaction({
        type,
        quantity: type === 'deposit' || type === 'withdrawal' ? '1' : quantity,
        price: type === 'deposit' || type === 'withdrawal' ? quantity : price,
        fee,
        currency,
        tradedOn,
        instrumentId: instrumentId || undefined,
        providerSymbol: selected?.providerSymbol,
        name: selected?.name,
        instrumentType: selected?.type,
        exchangeCode: selected?.exchangeCode,
        isin: selected?.isin ?? undefined,
      });
      setPrice('');
      setSelected(null);
      setInstrumentId('');
      qc.invalidateQueries({ queryKey: ['holdings'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    }
  }

  const summary = holdingsQ.data?.summary;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Portfolio</h1>
        <p className="text-muted">Transactions and holdings (average cost)</p>
      </div>

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card><CardDescription>Value</CardDescription><p className="text-xl font-bold">{formatMoney(summary.value)}</p></Card>
          <Card><CardDescription>Today P/L</CardDescription><p className={`text-xl font-bold ${signedClass(summary.dayPl)}`}>{formatMoney(summary.dayPl)} ({formatPct(summary.dayPct)})</p></Card>
          <Card><CardDescription>Total P/L</CardDescription><p className={`text-xl font-bold ${signedClass(summary.totalPl)}`}>{formatMoney(summary.totalPl)}</p></Card>
          <Card><CardDescription>Return</CardDescription><p className={`text-xl font-bold ${signedClass(summary.totalReturnPct)}`}>{formatPct(summary.totalReturnPct)}</p></Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Add transaction</CardTitle>
          <CardDescription>Buy/sell require an instrument; deposit/withdrawal are cash events</CardDescription>
        </CardHeader>
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Type</Label>
            <select className="h-10 w-full rounded-lg border border-border bg-surface px-3" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="buy">Buy</option>
              <option value="sell">Sell</option>
              <option value="deposit">Deposit</option>
              <option value="withdrawal">Withdrawal</option>
            </select>
          </div>
          {(type === 'buy' || type === 'sell') && (
            <div className="space-y-2 md:col-span-2">
              <Label>Instrument search</Label>
              <Input value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Search ticker or name" />
              {hits.slice(0, 5).map((h) => (
                <button
                  type="button"
                  key={h.providerSymbol}
                  className="block w-full rounded border border-border px-3 py-2 text-left text-sm hover:bg-surface-hover"
                  onClick={() => {
                    setSelected(h);
                    setCurrency(h.currency);
                    setHits([]);
                    setSearch(`${h.name} (${h.providerSymbol})`);
                  }}
                >
                  {h.name} · {h.label} · {h.currency}
                </button>
              ))}
              {selected && <p className="text-xs text-muted">Selected: {selected.providerSymbol}</p>}
              {instrumentId && !selected && <p className="text-xs text-muted">Using instrument id {instrumentId}</p>}
            </div>
          )}
          <div className="space-y-2">
            <Label>{type === 'deposit' || type === 'withdrawal' ? 'Amount' : 'Quantity'}</Label>
            <Input value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
          </div>
          {type !== 'deposit' && type !== 'withdrawal' && (
            <div className="space-y-2">
              <Label>Price</Label>
              <Input value={price} onChange={(e) => setPrice(e.target.value)} required />
            </div>
          )}
          <div className="space-y-2">
            <Label>Fee</Label>
            <Input value={fee} onChange={(e) => setFee(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Currency</Label>
            <Input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
          </div>
          <div className="space-y-2">
            <Label>Trade date</Label>
            <Input type="date" value={tradedOn} onChange={(e) => setTradedOn(e.target.value)} required />
          </div>
          {error && <p className="text-sm text-loss md:col-span-2">{error}</p>}
          <div className="md:col-span-2">
            <Button type="submit">Save transaction</Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Holdings</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Qty</th>
                <th className="p-2">Avg cost</th>
                <th className="p-2">Value</th>
                <th className="p-2">Day</th>
                <th className="p-2">Total P/L</th>
                <th className="p-2">Alloc</th>
              </tr>
            </thead>
            <tbody>
              {(holdingsQ.data?.holdings ?? []).map((h) => (
                <tr key={String(h.instrumentId)} className="border-t border-border">
                  <td className="p-2">
                    <Link className="text-primary hover:underline" to={`/instruments/${h.instrumentId}`}>{String(h.name)}</Link>
                  </td>
                  <td className="p-2">{String(h.quantity)}</td>
                  <td className="p-2">{formatMoney(h.averageCost as string)}</td>
                  <td className="p-2">{formatMoney(h.marketValue as string)}</td>
                  <td className={`p-2 ${signedClass(h.dayPct as string)}`}>{formatPct(h.dayPct as string)}</td>
                  <td className={`p-2 ${signedClass(h.unrealizedPl as string)}`}>{formatMoney(h.unrealizedPl as string)}</td>
                  <td className="p-2">{formatPct(h.allocationPct as string)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!holdingsQ.data?.holdings.length && (
            <p className="py-8 text-center text-muted">No holdings yet</p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Transactions</CardTitle>
        </CardHeader>
        <div className="space-y-2">
          {(txsQ.data ?? []).map((t) => (
            <div key={String(t.id)} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-sm">
              <div>
                <span className="font-medium uppercase">{String(t.type)}</span>{' '}
                {t.instrumentName ? String(t.instrumentName) : 'Cash'} · {String(t.quantity)} @ {String(t.price)} {String(t.currency)}
                <div className="text-xs text-muted">{String(t.tradedOn)}</div>
              </div>
              <Button size="sm" variant="ghost" onClick={async () => {
                await api.deleteTransaction(String(t.id));
                qc.invalidateQueries({ queryKey: ['holdings'] });
                qc.invalidateQueries({ queryKey: ['transactions'] });
              }}>Delete</Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
