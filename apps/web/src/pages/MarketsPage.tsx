import { Search } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function MarketsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Markets</h1>
        <p className="text-muted">Search stocks, ETFs, funds, and indexes</p>
      </div>

      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input
          placeholder="Search by name, ticker, or ISIN…"
          className="pl-10"
          disabled
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Search results</CardTitle>
          <CardDescription>Phase 2 — EODHD search with exchange disambiguation</CardDescription>
        </CardHeader>
        <div className="py-12 text-center text-sm text-muted">
          Instrument search coming in Phase 2
        </div>
      </Card>
    </div>
  );
}
