export interface UserDto {
  id: string;
  email: string;
  createdAt: string;
}

export interface UserPreferencesDto {
  baseCurrency: string;
  timezone: string;
  theme: 'system' | 'light' | 'dark';
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: UserDto;
}
