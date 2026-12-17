import type { AuthTokens, Game, User, UserGame } from '@gamers-hub/shared-types';

interface DetectedGame {
  platform: 'steam' | 'epic' | 'riot' | 'ubisoft' | 'ea' | 'other';
  externalId: string | null;
  name: string;
}

declare global {
  interface Window {
    api: {
      detectGames: () => Promise<DetectedGame[]>;
    };
  }
}

const errorEl = document.getElementById('login-status') as HTMLDivElement;
window.addEventListener('error', (event) => {
  errorEl.textContent = `Erreur JS : ${event.message}`;
});

const BASE_URL = localStorage.getItem('apiBaseUrl') ?? 'http://localhost:3000/api/v1';

let accessToken: string | null = localStorage.getItem('accessToken');
let refreshToken: string | null = localStorage.getItem('refreshToken');

async function request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers as Record<string, string> | undefined),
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

function isLoggedIn(): boolean {
  return accessToken !== null;
}

function logout(): void {
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

function login(email: string, password: string): Promise<AuthTokens> {
  return request<AuthTokens>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }).then((tokens) => {
    setTokens(tokens);
    return tokens;
  });
}

function register(email: string, username: string, password: string): Promise<AuthTokens> {
  return request<AuthTokens>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, username, password }),
  }).then((tokens) => {
    setTokens(tokens);
    return tokens;
  });
}

function getMe(): Promise<User> {
  return request<User>('/auth/me');
}

function getMyGames(): Promise<(UserGame & { game: Game })[]> {
  return request('/users/me/games');
}

function sendDetectedGames(detected: DetectedGame[]): Promise<{ added: number }> {
  return request('/games/detect', {
    method: 'POST',
    body: JSON.stringify({ detected }),
  });
}

const loginSection = document.getElementById('login-section') as HTMLElement;
const appSection = document.getElementById('app-section') as HTMLElement;
const emailInput = document.getElementById('email') as HTMLInputElement;
const passwordInput = document.getElementById('password') as HTMLInputElement;
const loginBtn = document.getElementById('login-btn') as HTMLButtonElement;
const registerBtn = document.getElementById('register-btn') as HTMLButtonElement;
const loginStatus = document.getElementById('login-status') as HTMLDivElement;
const usernameEl = document.getElementById('username') as HTMLSpanElement;
const logoutBtn = document.getElementById('logout-btn') as HTMLButtonElement;
const detectBtn = document.getElementById('detect') as HTMLButtonElement;
const statusEl = document.getElementById('status') as HTMLDivElement;
const detectedList = document.getElementById('detected') as HTMLUListElement;
const myGamesList = document.getElementById('my-games') as HTMLUListElement;

function showApp(): void {
  loginSection.classList.add('hidden');
  appSection.classList.remove('hidden');
}

function showLogin(): void {
  appSection.classList.add('hidden');
  loginSection.classList.remove('hidden');
}

function renderGames(list: HTMLUListElement, games: { name: string; platform: string }[]): void {
  list.innerHTML = '';
  for (const game of games) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = game.name;
    const platform = document.createElement('span');
    platform.className = 'platform';
    platform.textContent = game.platform;
    li.append(name, platform);
    list.appendChild(li);
  }
}

async function refreshMyGames(): Promise<void> {
  try {
    const mine = await getMyGames();
    renderGames(myGamesList, mine.map((entry) => entry.game));
  } catch (error) {
    statusEl.textContent = `Erreur bibliothèque : ${String(error)}`;
  }
}

async function handleAuth(isRegister: boolean): Promise<void> {
  loginStatus.textContent = '';
  try {
    if (isRegister) {
      const username = emailInput.value.split('@')[0];
      await register(emailInput.value, username, passwordInput.value);
    } else {
      await login(emailInput.value, passwordInput.value);
    }
    const me = await getMe();
    usernameEl.textContent = me.username;
    showApp();
    await refreshMyGames();
  } catch (error) {
    loginStatus.textContent = String(error);
  }
}

loginBtn.addEventListener('click', () => {
  console.log('CLICK login-btn, handleAuth=', typeof handleAuth);
  void handleAuth(false);
});
registerBtn.addEventListener('click', () => void handleAuth(true));
logoutBtn.addEventListener('click', () => {
  logout();
  showLogin();
});

detectBtn.addEventListener('click', async () => {
  detectBtn.disabled = true;
  statusEl.textContent = 'Détection en cours…';
  detectedList.innerHTML = '';
  try {
    const games = await window.api.detectGames();
    renderGames(detectedList, games);
    statusEl.textContent = `${games.length} jeu(x) détecté(s), envoi vers l'API…`;
    const result = await sendDetectedGames(games);
    statusEl.textContent = `${games.length} détecté(s), ${result.added} envoyé(s) à l'API`;
    await refreshMyGames();
  } catch (error) {
    statusEl.textContent = `Erreur : ${String(error)}`;
  } finally {
    detectBtn.disabled = false;
  }
});

console.log('RENDERER-LOADED buttons=', document.querySelectorAll('button').length, 'handleAuth=', typeof handleAuth, 'loggedIn=', isLoggedIn());

if (isLoggedIn()) {
  getMe()
    .then((me) => {
      usernameEl.textContent = me.username;
      showApp();
      return refreshMyGames();
    })
    .catch(() => showLogin());
} else {
  showLogin();
}
