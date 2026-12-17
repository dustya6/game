const button = document.getElementById('detect') as HTMLButtonElement;
const status = document.getElementById('status') as HTMLDivElement;
const list = document.getElementById('games') as HTMLUListElement;

button.addEventListener('click', async () => {
  button.disabled = true;
  status.textContent = 'Détection en cours…';
  list.innerHTML = '';
  try {
    const games = await window.api.detectGames();
    status.textContent = `${games.length} jeu(x) détecté(s)`;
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
    status.textContent = `Erreur : ${String(error)}`;
  } finally {
    button.disabled = false;
  }
});
