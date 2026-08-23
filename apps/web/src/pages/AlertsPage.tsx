import { Bell } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function AlertsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Alerts</h1>
        <p className="text-muted">Price and portfolio notifications</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Your alerts
          </CardTitle>
          <CardDescription>Phase 6 — rule-based alerts with cooldowns</CardDescription>
        </CardHeader>
        <div className="py-16 text-center text-muted">
          <p className="text-sm">No alerts configured.</p>
          <p className="mt-1 text-xs">Alert engine coming in Phase 6.</p>
        </div>
      </Card>
    </div>
  );
}
