const button = document.getElementById('detect') as HTMLButtonElement;
const statusEl = document.getElementById('status') as HTMLDivElement;
const list = document.getElementById('games') as HTMLUListElement;

button.addEventListener('click', async () => {
  button.disabled = true;
  statusEl.textContent = 'Détection en cours…';
  list.innerHTML = '';
  try {
    const games = await window.api.detectGames();
    statusEl.textContent = `${games.length} jeu(x) détecté(s)`;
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
  } catch (error) {
    statusEl.textContent = `Erreur : ${String(error)}`;
  } finally {
    button.disabled = false;
  }
});
