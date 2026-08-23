export interface UpdatePreferencesRequest {
  baseCurrency?: string;
  timezone?: string;
  theme?: 'system' | 'light' | 'dark';
}

export interface MeResponse {
  id: string;
  email: string;
  preferences: {
    baseCurrency: string;
    timezone: string;
    theme: 'system' | 'light' | 'dark';
  };
}
