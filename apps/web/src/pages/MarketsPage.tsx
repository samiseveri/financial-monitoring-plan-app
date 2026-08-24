import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Star } from 'lucide-react';
import { api, ApiError, SearchHit } from '@/api/client';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function MarketsPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        setResults(await api.searchInstruments(q.trim()));
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Search failed');
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  async function addWatchlist(hit: SearchHit) {
    setMessage('');
    try {
      await api.addWatchlist(hit);
      setMessage(`Added ${hit.name} to watchlist`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not add');
    }
  }

  async function openDetail(hit: SearchHit) {
    const inst = await api.resolveInstrument(hit);
    navigate(`/instruments/${inst.id}`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Markets</h1>
        <p className="text-muted">Search stocks, ETFs, funds, and indexes via EODHD</p>
      </div>

      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input
          placeholder="Search by name, ticker, or ISIN…"
          className="pl-10"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {error && <p className="text-sm text-loss">{error}</p>}
      {message && <p className="text-sm text-gain">{message}</p>}

      <Card>
        <CardHeader>
          <CardTitle>Search results</CardTitle>
          <CardDescription>
            {loading ? 'Searching…' : `${results.length} result(s) — select exchange carefully`}
          </CardDescription>
        </CardHeader>
        <div className="space-y-2">
          {results.length === 0 && !loading && (
            <p className="py-8 text-center text-sm text-muted">Type at least 2 characters to search</p>
          )}
          {results.map((hit) => (
            <div
              key={hit.providerSymbol}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
            >
              <button className="text-left" onClick={() => openDetail(hit)}>
                <p className="font-medium">{hit.name}</p>
                <p className="text-xs text-muted">
                  {hit.label} · {hit.type} · {hit.currency}
                  {hit.isin ? ` · ${hit.isin}` : ''}
                  {hit.country ? ` · ${hit.country}` : ''}
                </p>
              </button>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => addWatchlist(hit)}>
                  <Star className="mr-1 h-3.5 w-3.5" /> Watch
                </Button>
                <Link to={`/portfolio?add=${encodeURIComponent(hit.providerSymbol)}`}>
                  <Button size="sm">Add to portfolio</Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
