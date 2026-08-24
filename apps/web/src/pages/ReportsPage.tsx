import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function ReportsPage() {
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['reports-tree', year],
    queryFn: () => api.reportsTree(year),
  });

  const months = (data?.months as Record<string, { daily: Array<{ id: string; periodKey: string }>; monthly?: { id: string; periodKey: string } }>) ?? {};
  const quarters = (data?.quarters as Record<string, { id: string; periodKey: string }>) ?? {};
  const annual = data?.annual as { id: string; periodKey: string } | undefined;

  async function generate(type: string) {
    await api.generateReport(type);
    qc.invalidateQueries({ queryKey: ['reports-tree'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-muted">Immutable snapshot reports (daily → annual)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input className="w-28" value={year} onChange={(e) => setYear(e.target.value)} />
          <Button variant="secondary" onClick={() => generate('daily')}>Generate daily</Button>
          <Button variant="secondary" onClick={() => generate('monthly')}>Monthly</Button>
          <Button variant="secondary" onClick={() => generate('quarterly')}>Quarterly</Button>
          <Button variant="secondary" onClick={() => generate('annual')}>Annual</Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>History {year}</CardTitle>
          <CardDescription>{isLoading ? 'Loading…' : 'Browse stored reports'}</CardDescription>
        </CardHeader>
        <div className="space-y-4">
          {Object.keys(months)
            .sort()
            .reverse()
            .map((m) => (
              <div key={m} className="rounded-lg border border-border p-3">
                <p className="font-medium">{m}</p>
                <div className="mt-2 space-y-1 text-sm">
                  {months[m].monthly && (
                    <Link className="block text-primary hover:underline" to={`/reports/${months[m].monthly!.id}`}>
                      Monthly report {months[m].monthly!.periodKey}
                    </Link>
                  )}
                  {months[m].daily.map((d) => (
                    <Link key={d.id} className="block text-primary hover:underline" to={`/reports/${d.id}`}>
                      Daily {d.periodKey}
                    </Link>
                  ))}
                </div>
              </div>
            ))}

          <div className="rounded-lg border border-border p-3">
            <p className="font-medium">Quarters / Annual</p>
            <div className="mt-2 space-y-1 text-sm">
              {Object.values(quarters).map((q) => (
                <Link key={q.id} className="block text-primary hover:underline" to={`/reports/${q.id}`}>
                  {q.periodKey}
                </Link>
              ))}
              {annual && (
                <Link className="block text-primary hover:underline" to={`/reports/${annual.id}`}>
                  Annual {annual.periodKey}
                </Link>
              )}
              {!Object.keys(quarters).length && !annual && (
                <p className="text-muted">No quarterly/annual reports yet</p>
              )}
            </div>
          </div>

          {!Object.keys(months).length && !isLoading && (
            <p className="py-8 text-center text-muted">No reports yet — generate a daily report</p>
          )}
        </div>
      </Card>
    </div>
  );
}
