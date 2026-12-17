import type { DetectedGame } from '../main/detect';
import type { AuthTokens, User, UserGame, Game } from '@gamers-hub/shared-types';

const BASE_URL = localStorage.getItem('apiBaseUrl') ?? 'http://localhost:3000/api/v1';

let accessToken: string | null = localStorage.getItem('accessToken');
let refreshToken: string | null = localStorage.getItem('refreshToken');

async function request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 401 && retry && refreshToken) {
    const refreshed = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (refreshed.ok) {
      const tokens = (await refreshed.json()) as AuthTokens;
      setTokens(tokens);
      return request<T>(path, options, false);
    }
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message ?? `Erreur HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

function setTokens(tokens: AuthTokens): void {
  accessToken = tokens.accessToken;
  refreshToken = tokens.refreshToken;
  localStorage.setItem('accessToken', tokens.accessToken);
  localStorage.setItem('refreshToken', tokens.refreshToken);
}

export function isLoggedIn(): boolean {
  return accessToken !== null;
}

export function logout(): void {
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

export function login(email: string, password: string): Promise<AuthTokens> {
  return request<AuthTokens>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }).then((tokens) => {
    setTokens(tokens);
    return tokens;
  });
}

export function register(email: string, username: string, password: string): Promise<AuthTokens> {
  return request<AuthTokens>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, username, password }),
  }).then((tokens) => {
    setTokens(tokens);
    return tokens;
  });
}

export function getMe(): Promise<User> {
  return request<User>('/auth/me');
}

export function getMyGames(): Promise<(UserGame & { game: Game })[]> {
  return request('/users/me/games');
}

export function sendDetectedGames(detected: DetectedGame[]): Promise<{ added: number }> {
  return request('/games/detect', {
    method: 'POST',
    body: JSON.stringify({ detected }),
  });
}
