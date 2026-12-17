import {
  getMe,
  getMyGames,
  isLoggedIn,
  login,
  logout,
  register,
  sendDetectedGames,
} from './api';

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

loginBtn.addEventListener('click', () => void handleAuth(false));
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
