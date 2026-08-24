import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '@/api/client';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatMoney, formatPct, signedClass } from '@/lib/utils';

export function WatchlistPage() {
  const qc = useQueryClient();
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['watchlist'],
    queryFn: api.watchlist,
  });

  async function remove(instrumentId: string) {
    await api.removeWatchlist(instrumentId);
    qc.invalidateQueries({ queryKey: ['watchlist'] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Watchlist</h1>
          <p className="text-muted">Tracked instruments with delayed/EOD prices</p>
        </div>
        <Link to="/markets"><Button>Search markets</Button></Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your watchlist</CardTitle>
          <CardDescription>{isLoading ? 'Loading…' : `${data.length} instrument(s)`}</CardDescription>
        </CardHeader>
        {error && <p className="text-sm text-loss">Failed to load watchlist</p>}
        {data.length === 0 && !isLoading ? (
          <p className="py-12 text-center text-muted">No instruments yet. Search markets to add some.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted">
                <tr>
                  <th className="p-2">Name</th>
                  <th className="p-2">Price</th>
                  <th className="p-2">Day %</th>
                  <th className="p-2">As of</th>
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr key={String(row.id)} className="border-t border-border">
                    <td className="p-2">
                      <Link className="font-medium text-primary hover:underline" to={`/instruments/${row.instrumentId}`}>
                        {String(row.name)}
                      </Link>
                      <div className="text-xs text-muted">{String(row.providerSymbol)} · {String(row.quality)}</div>
                    </td>
                    <td className="p-2">{formatMoney(row.price as string, String(row.currency))}</td>
                    <td className={`p-2 ${signedClass(row.changePct as string)}`}>{formatPct(row.changePct as string)}</td>
                    <td className="p-2 text-xs text-muted">{row.asOf ? new Date(String(row.asOf)).toLocaleString() : '—'}</td>
                    <td className="p-2">
                      <Button size="sm" variant="ghost" onClick={() => remove(String(row.instrumentId))}>Remove</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
