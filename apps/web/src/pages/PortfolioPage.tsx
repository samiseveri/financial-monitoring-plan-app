import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function PortfolioPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Portfolio</h1>
          <p className="text-muted">Manage your holdings and transactions</p>
        </div>
        <Button disabled>
          <Plus className="mr-2 h-4 w-4" />
          Add investment
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Holdings</CardTitle>
          <CardDescription>Phase 3 — transaction CRUD and position math</CardDescription>
        </CardHeader>
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center text-muted">
          <p>No holdings yet.</p>
          <Link to="/markets">
            <Button variant="secondary" size="sm">
              Search markets to add your first holding
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
