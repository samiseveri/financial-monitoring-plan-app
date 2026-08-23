import { Link } from 'react-router-dom';
import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

function MetricCard({
  label,
  value,
  sub,
  positive,
}: {
  label: string;
  value: string;
  sub?: string;
  positive?: boolean;
}) {
  return (
    <Card>
      <CardDescription>{label}</CardDescription>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {sub && (
        <p className={`mt-1 flex items-center gap-1 text-sm ${positive ? 'text-gain' : 'text-loss'}`}>
          {positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
          {sub}
        </p>
      )}
    </Card>
  );
}

export function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted">Your portfolio overview</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Portfolio value" value="—" />
        <MetricCard label="Today P/L" value="—" />
        <MetricCard label="Total P/L" value="—" />
        <MetricCard label="Total return" value="—" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Allocation</CardTitle>
            <CardDescription>By position — available after you add holdings</CardDescription>
          </CardHeader>
          <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted">
            No holdings yet
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Watchlist</CardTitle>
            <CardDescription>Instruments you're tracking</CardDescription>
          </CardHeader>
          <div className="flex h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border text-sm text-muted">
            <p>Your watchlist is empty</p>
            <Link to="/markets">
              <Button variant="secondary" size="sm">
                Search markets <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
