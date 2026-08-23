import { Link } from 'react-router-dom';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function WatchlistPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Watchlist</h1>
        <p className="text-muted">Track instruments without owning them</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your watchlist</CardTitle>
          <CardDescription>Phase 2 — add instruments from Markets search</CardDescription>
        </CardHeader>
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center text-muted">
          <p>No instruments on your watchlist.</p>
          <Link to="/markets">
            <Button variant="secondary" size="sm">Browse markets</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
