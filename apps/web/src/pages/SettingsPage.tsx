import { useState } from 'react';
import { api, ApiError } from '@/api/client';
import { useAuth } from '@/app/auth-context';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function SettingsPage() {
  const { user, refetch } = useAuth();
  const prefs = user?.preferences;

  const [baseCurrency, setBaseCurrency] = useState(prefs?.baseCurrency ?? 'EUR');
  const [timezone, setTimezone] = useState(prefs?.timezone ?? 'Europe/Helsinki');
  const [notificationEmail, setNotificationEmail] = useState(
    prefs?.notificationEmail ?? user?.email ?? '',
  );
  const [emailEnabled, setEmailEnabled] = useState(!!prefs?.emailEnabled);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await api.updatePreferences({
        baseCurrency,
        timezone,
        notificationEmail,
        emailEnabled,
      });
      await refetch();
      setMessage('Settings saved');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted">Preferences and notification email</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
          <CardDescription>Base currency, timezone, and email alerts</CardDescription>
        </CardHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="currency">Base currency</Label>
            <Input
              id="currency"
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value.toUpperCase())}
              maxLength={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="timezone">Timezone</Label>
            <Input id="timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Notification email</Label>
            <Input
              id="email"
              type="email"
              value={notificationEmail}
              onChange={(e) => setNotificationEmail(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
            />
            Enable email notifications (requires SMTP on server)
          </label>

          {message && <p className="text-sm text-gain">{message}</p>}
          {error && <p className="text-sm text-loss">{error}</p>}

          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>{user?.email}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
