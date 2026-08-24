import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatMoney, formatPct, signedClass } from '@/lib/utils';

export function ReportDetailPage() {
  const { id = '' } = useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ['report', id],
    queryFn: () => api.getReport(id),
    enabled: !!id,
  });

  if (isLoading) return <p className="text-muted">Loading report…</p>;
  if (error || !data) return <p className="text-loss">Report not found</p>;

  const content = data.content as {
    meta: { type: string; periodKey: string; status: string; generatedAt: string };
    portfolioSummary: Record<string, string>;
    investments: Array<Record<string, string>>;
    watchlist: Array<Record<string, string>>;
    compositionBreakdowns: Array<{
      name: string;
      status: string;
      asOf?: string;
      holdings: Array<{ name: string; ticker?: string; weightPct?: string }>;
    }>;
    summary: Record<string, { name: string; dayPct?: string; dayPlEur?: string } | undefined>;
    disclaimers: string[];
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/reports" className="text-sm text-primary hover:underline">← Reports</Link>
          <h1 className="text-2xl font-bold capitalize">
            {content.meta.type} report {content.meta.periodKey}
          </h1>
          <p className="text-muted">
            Status {content.meta.status} · generated {new Date(content.meta.generatedAt).toLocaleString()}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/v1/reports/${id}/export.csv`}>
            <Button variant="secondary">CSV</Button>
          </a>
          <a href={`/api/v1/reports/${id}/export.pdf`} target="_blank" rel="noreferrer">
            <Button>PDF / Print</Button>
          </a>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardDescription>Value</CardDescription>
          <p className="text-xl font-bold">{formatMoney(content.portfolioSummary.valueEur)}</p>
        </Card>
        <Card>
          <CardDescription>Day P/L</CardDescription>
          <p className={`text-xl font-bold ${signedClass(content.portfolioSummary.dayPlEur)}`}>
            {formatMoney(content.portfolioSummary.dayPlEur)} ({formatPct(content.portfolioSummary.dayPlPct)})
          </p>
        </Card>
        <Card>
          <CardDescription>Total P/L</CardDescription>
          <p className={`text-xl font-bold ${signedClass(content.portfolioSummary.totalPlEur)}`}>
            {formatMoney(content.portfolioSummary.totalPlEur)}
          </p>
        </Card>
        <Card>
          <CardDescription>Period return</CardDescription>
          <p className="text-xl font-bold">{formatPct(content.portfolioSummary.periodReturnPct)}</p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Investments</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Value</th>
                <th className="p-2">Day %</th>
                <th className="p-2">P/L</th>
                <th className="p-2">Alloc</th>
              </tr>
            </thead>
            <tbody>
              {content.investments.map((i) => (
                <tr key={i.instrumentId} className="border-t border-border">
                  <td className="p-2">{i.name}</td>
                  <td className="p-2">{formatMoney(i.valueEur)}</td>
                  <td className={`p-2 ${signedClass(i.dayPct)}`}>{formatPct(i.dayPct)}</td>
                  <td className={`p-2 ${signedClass(i.totalPlEur)}`}>{formatMoney(i.totalPlEur)}</td>
                  <td className="p-2">{formatPct(i.allocationPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <ul className="space-y-1 text-sm">
          <li>Best: {content.summary.best?.name ?? '—'} {content.summary.best ? formatPct(content.summary.best.dayPct) : ''}</li>
          <li>Worst: {content.summary.worst?.name ?? '—'} {content.summary.worst ? formatPct(content.summary.worst.dayPct) : ''}</li>
          <li>Largest contributor: {content.summary.largestContributor?.name ?? '—'} {content.summary.largestContributor ? formatMoney(content.summary.largestContributor.dayPlEur) : ''}</li>
          <li>Largest loss: {content.summary.largestLoss?.name ?? '—'} {content.summary.largestLoss ? formatMoney(content.summary.largestLoss.dayPlEur) : ''}</li>
        </ul>
      </Card>

      {content.compositionBreakdowns?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Fund / index breakdown</CardTitle>
          </CardHeader>
          {content.compositionBreakdowns.map((c) => (
            <div key={c.name} className="mb-4">
              <p className="font-medium">
                {c.name} · {c.status}
                {c.asOf ? ` · as of ${c.asOf}` : ''}
              </p>
              {c.status === 'unavailable' ? (
                <p className="text-sm text-muted">Holdings unavailable</p>
              ) : (
                <ul className="mt-1 text-sm text-muted">
                  {c.holdings.slice(0, 10).map((h, i) => (
                    <li key={i}>
                      {h.name} {h.ticker ? `(${h.ticker})` : ''} {h.weightPct ? `· ${h.weightPct}%` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Watchlist</CardTitle>
        </CardHeader>
        <ul className="space-y-1 text-sm">
          {content.watchlist.map((w) => (
            <li key={w.instrumentId} className="flex justify-between">
              <span>{w.name}</span>
              <span className={signedClass(w.dayPct)}>{formatPct(w.dayPct)}</span>
            </li>
          ))}
        </ul>
      </Card>

      <p className="text-xs text-muted">{content.disclaimers.join(' ')}</p>
    </div>
  );
}
