import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { api } from '@/api/client';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatMoney, formatPct, signedClass } from '@/lib/utils';

const COLORS = ['#3b82f6', '#22c55e', '#eab308', '#ef4444', '#a855f7', '#06b6d4'];

export function DashboardPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard });

  if (isLoading) return <p className="text-muted">Loading dashboard…</p>;
  if (error) return <p className="text-loss">Failed to load dashboard</p>;

  const portfolio = data?.portfolio as Record<string, string> | undefined;
  const allocation = (data?.allocation as Array<{ label: string; valueEur: string; pct: string }>) ?? [];
  const bestWorst = data?.bestWorst as {
    best: { name: string; dayPct: string } | null;
    worst: { name: string; dayPct: string } | null;
  };
  const watchlist = (data?.watchlist as Array<Record<string, unknown>>) ?? [];
  const recentAlerts = (data?.recentAlerts as Array<Record<string, unknown>>) ?? [];
  const latestReport = data?.latestReport as { id: string; date: string } | null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted">Live portfolio overview from your database</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardDescription>Portfolio value</CardDescription>
          <p className="mt-1 text-2xl font-bold">{formatMoney(portfolio?.valueEur)}</p>
        </Card>
        <Card>
          <CardDescription>Today P/L</CardDescription>
          <p className={`mt-1 text-2xl font-bold ${signedClass(portfolio?.dayPlEur)}`}>
            {formatMoney(portfolio?.dayPlEur)} <span className="text-base">{formatPct(portfolio?.dayPlPct)}</span>
          </p>
        </Card>
        <Card>
          <CardDescription>Total P/L</CardDescription>
          <p className={`mt-1 text-2xl font-bold ${signedClass(portfolio?.totalPlEur)}`}>
            {formatMoney(portfolio?.totalPlEur)}
          </p>
        </Card>
        <Card>
          <CardDescription>Total return</CardDescription>
          <p className={`mt-1 text-2xl font-bold ${signedClass(portfolio?.totalReturnPct)}`}>
            {formatPct(portfolio?.totalReturnPct)}
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Allocation</CardTitle>
            <CardDescription>By position (EUR)</CardDescription>
          </CardHeader>
          {allocation.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-3 text-sm text-muted">
              <p>No holdings yet</p>
              <Link to="/markets"><Button variant="secondary" size="sm">Search markets</Button></Link>
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={allocation.map((a) => ({ name: a.label, value: Number(a.valueEur) }))} dataKey="value" nameKey="name" outerRadius={80}>
                    {allocation.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Best / worst today</CardTitle>
          </CardHeader>
          <div className="space-y-3 text-sm">
            <p>
              Best:{' '}
              <span className="text-gain">
                {bestWorst?.best ? `${bestWorst.best.name} ${formatPct(bestWorst.best.dayPct)}` : '—'}
              </span>
            </p>
            <p>
              Worst:{' '}
              <span className="text-loss">
                {bestWorst?.worst ? `${bestWorst.worst.name} ${formatPct(bestWorst.worst.dayPct)}` : '—'}
              </span>
            </p>
            {latestReport && (
              <p>
                Latest report:{' '}
                <Link className="text-primary hover:underline" to={`/reports/${latestReport.id}`}>
                  {latestReport.date}
                </Link>
              </p>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Watchlist</CardTitle>
          </CardHeader>
          <div className="space-y-2 text-sm">
            {watchlist.slice(0, 6).map((w) => (
              <div key={String(w.instrumentId)} className="flex justify-between border-t border-border pt-2">
                <Link to={`/instruments/${w.instrumentId}`} className="text-primary hover:underline">
                  {String(w.name)}
                </Link>
                <span className={signedClass(w.changePct as string)}>{formatPct(w.changePct as string)}</span>
              </div>
            ))}
            {!watchlist.length && <p className="text-muted">Watchlist empty</p>}
          </div>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent alerts</CardTitle>
          </CardHeader>
          <div className="space-y-2 text-sm">
            {recentAlerts.map((a) => (
              <div key={String(a.id)} className="border-t border-border pt-2">
                {String(a.condition)} · observed {String(a.observedValue)}
              </div>
            ))}
            {!recentAlerts.length && <p className="text-muted">No recent alert firings</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
