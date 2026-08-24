import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function AlertsPage() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ['alerts'], queryFn: api.alerts });
  const [scope, setScope] = useState('instrument');
  const [condition, setCondition] = useState('price_gte');
  const [threshold, setThreshold] = useState('');
  const [instrumentId, setInstrumentId] = useState('');
  const [error, setError] = useState('');

  async function create(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.createAlert({
        scope,
        condition,
        threshold,
        instrumentId: instrumentId || undefined,
        channels: ['in_app', 'email'],
        cooldownSeconds: 86400,
      });
      setThreshold('');
      qc.invalidateQueries({ queryKey: ['alerts'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Alerts</h1>
        <p className="text-muted">Rule-based alerts evaluated after quote sync (EOD/delayed)</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create alert</CardTitle>
          <CardDescription>Evaluated using stored quotes — not real-time ticks</CardDescription>
        </CardHeader>
        <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Scope</Label>
            <select className="h-10 w-full rounded-lg border border-border bg-surface px-3" value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="instrument">Instrument</option>
              <option value="portfolio">Portfolio</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label>Condition</Label>
            <select className="h-10 w-full rounded-lg border border-border bg-surface px-3" value={condition} onChange={(e) => setCondition(e.target.value)}>
              <option value="price_gte">Price ≥</option>
              <option value="price_lte">Price ≤</option>
              <option value="day_change_pct_gte">Day % ≥</option>
              <option value="day_change_pct_lte">Day % ≤</option>
              <option value="portfolio_value_gte">Portfolio value ≥</option>
              <option value="portfolio_value_lte">Portfolio value ≤</option>
              <option value="portfolio_day_pl_gte">Portfolio day P/L ≥</option>
              <option value="portfolio_day_pl_lte">Portfolio day P/L ≤</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label>Threshold</Label>
            <Input value={threshold} onChange={(e) => setThreshold(e.target.value)} required />
          </div>
          {scope === 'instrument' && (
            <div className="space-y-2">
              <Label>Instrument ID</Label>
              <Input value={instrumentId} onChange={(e) => setInstrumentId(e.target.value)} placeholder="From instrument detail URL" />
            </div>
          )}
          {error && <p className="text-sm text-loss md:col-span-2">{error}</p>}
          <div className="md:col-span-2"><Button type="submit">Create</Button></div>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your alerts</CardTitle>
          <CardDescription>{isLoading ? 'Loading…' : `${data.length} alert(s)`}</CardDescription>
        </CardHeader>
        <div className="space-y-3">
          {data.map((a) => (
            <div key={String(a.id)} className="rounded-lg border border-border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">
                    {String(a.condition)} @ {String(a.threshold)}
                    {a.instrumentName ? ` · ${String(a.instrumentName)}` : ''}
                  </p>
                  <p className="text-xs text-muted">
                    {a.enabled ? 'Enabled' : 'Disabled'} · cooldown {String(a.cooldownSeconds)}s
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await api.updateAlert(String(a.id), { enabled: !a.enabled });
                      qc.invalidateQueries({ queryKey: ['alerts'] });
                    }}
                  >
                    {a.enabled ? 'Disable' : 'Enable'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await api.deleteAlert(String(a.id));
                      qc.invalidateQueries({ queryKey: ['alerts'] });
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
              <div className="mt-2 text-xs text-muted">
                Recent executions:{' '}
                {((a.executions as Array<Record<string, unknown>>) ?? [])
                  .map((e) => `${e.marketDate}:${e.fired ? 'fired' : 'skip'}`)
                  .join(', ') || 'none'}
              </div>
            </div>
          ))}
          {!data.length && !isLoading && <p className="py-8 text-center text-muted">No alerts configured</p>}
        </div>
      </Card>
    </div>
  );
}
