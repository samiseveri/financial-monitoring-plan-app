import { FileText } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function ReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="text-muted">Daily through annual portfolio reports</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Report history
          </CardTitle>
          <CardDescription>Phase 5 — daily reports with immutable snapshots</CardDescription>
        </CardHeader>
        <div className="py-16 text-center text-muted">
          <p className="text-sm">No reports generated yet.</p>
          <p className="mt-1 text-xs">Daily reports will appear here after Phase 5.</p>
        </div>
      </Card>
    </div>
  );
}
