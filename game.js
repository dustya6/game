'use strict';

const BUSINESSES = [
  { id: 'kiosk',    icon: '🗞️', name: 'Kiosque à journaux',   desc: 'Un petit commerce de proximité qui rapporte peu mais sûrement.', baseCost: 15,        income: 1 },
  { id: 'coiffeur', icon: '✂️', name: 'Salon de coiffure',    desc: 'Coupe, taille, brushing : une clientèle fidèle.',               baseCost: 100,       income: 6 },
  { id: 'boutique', icon: '🛍️', name: 'Boutique en ligne',    desc: 'Vends tes produits sur internet, 24h/24.',                     baseCost: 600,       income: 30 },
  { id: 'trading',  icon: '📊', name: 'Agence de trading',    desc: 'Des courtiers qui font fructifier ton capital en bourse.',      baseCost: 4000,      income: 180 },
  { id: 'resto',    icon: '🍽️', name: 'Restaurant',           desc: 'Un restaurant bien placé, midi et soir.',                      baseCost: 20000,     income: 900 },
  { id: 'usine',    icon: '🏭', name: 'Usine',                desc: 'Production de masse, marge industrielle.',                     baseCost: 120000,    income: 5200 },
  { id: 'banque',   icon: '🏛️', name: 'Banque privée',        desc: 'Tes clients déposent, tu prêtes, tu gagnes.',                  baseCost: 800000,    income: 35000 },
  { id: 'startup',  icon: '🚀', name: 'Start-up tech',        desc: 'L appli du siècle. Peut-être.',                                baseCost: 5000000,   income: 210000 },
  { id: 'corp',     icon: '🌆', name: 'Groupe immobilier',    desc: 'Un empire de pierres et de contrats.',                         baseCost: 30000000,  income: 1300000 }
];

const PROPERTIES = [
  { id: 'chambre',  icon: '🚪', name: 'Chambre d’étudiant',   desc: 'Ta première location. Modeste mais elle paie le loyer.', baseCost: 500,       rent: 15 },
  { id: 'appart',   icon: '🏢', name: 'Appartement',          desc: 'Un deux-pièces en centre-ville.',                         baseCost: 5000,      rent: 120 },
  { id: 'maison',   icon: '🏡', name: 'Maison de ville',      desc: 'Avec jardin et garage.',                                  baseCost: 40000,     rent: 950 },
  { id: 'villa',    icon: '🏖️', name: 'Villa avec piscine',   desc: 'Le grand standing.',                                      baseCost: 300000,    rent: 7500 },
  { id: 'immeuble', icon: '🏬', name: 'Immeuble résidentiel', desc: 'Dix appartements qui travaillent pour toi.',              baseCost: 2000000,   rent: 55000 },
  { id: 'tour',     icon: '🏙️', name: 'Tour de bureaux',      desc: 'Le summum de la skyline.',                                baseCost: 15000000,  rent: 450000 }
];

const RANKS = [
  { at: 0,          label: '📎 Stagiaire' },
  { at: 1000,       label: '🧑‍💼 Entrepreneur' },
  { at: 50000,      label: '🤵 Homme d’affaires' },
  { at: 1000000,    label: '💰 Magnat' },
  { at: 100000000,  label: '👑 Milliardaire' },
  { at: 1000000000, label: '🌆 Titan de l’immobilier' }
];

const EVENTS = [
  { text: '📈 Bonne affaire en bourse ! +10 % de ton capital.', good: true,  apply: s => { s.cash *= 1.10; } },
  { text: '🧾 Contrôle fiscal... −8 % de ton capital.',       good: false, apply: s => { s.cash *= 0.92; } },
  { text: '🤝 Contrat majeur décroché ! Tu encaisses 30 s de revenus.', good: true, apply: s => { s.cash += incomePerSec(s) * 30; } },
  { text: '🔥 Panne dans tes locaux. −5 % du capital.',        good: false, apply: s => { s.cash *= 0.95; } },
  { text: '🎁 Un investisseur croit en toi ! +15 % du capital.', good: true,  apply: s => { s.cash *= 1.15; } }
];

const SAVE_KEY = 'business_tycoon_save_v1';

let state = {
  cash: 0,
  totalEarned: 0,
  businesses: {},   // id -> nombre acheté
  properties: {},   // id -> true si acheté
  stock: { shares: 0, price: 100, history: [100] }
};

let activeTab = 'business';
let eventTimer = null;

function businessCost(b, owned) { return Math.ceil(b.baseCost * Math.pow(1.15, owned)); }
function propertyOwned(p) { return !!state.properties[p.id]; }

function incomePerSec(s) {
  let total = 0;
  for (const b of BUSINESSES) total += (s.businesses[b.id] || 0) * b.income;
  for (const p of PROPERTIES) if (s.properties[p.id]) total += p.rent;
  return total;
}

function clickPower() {
  let owned = 0;
  for (const b of BUSINESSES) owned += state.businesses[b.id] || 0;
  return 1 + Math.floor(owned / 2);
}

function netWorth() {
  let v = state.cash;
  for (const b of BUSINESSES) v += (state.businesses[b.id] || 0) * businessCost(b, state.businesses[b.id] || 0) * 0.7;
  for (const p of PROPERTIES) if (state.properties[p.id]) v += p.baseCost * 0.8;
  v += state.stock.shares * state.stock.price;
  return v;
}

function rank() {
  const w = netWorth();
  let r = RANKS[0];
  for (const rk of RANKS) if (w >= rk.at) r = rk;
  return r.label;
}

function fmt(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2).replace('.', ',') + ' Md$';
  if (n >= 1e6) return (n / 1e6).toFixed(2).replace('.', ',') + ' M$';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace('.', ',') + ' k$';
  return Math.floor(n).toLocaleString('fr-FR') + ' $';
}

function save() { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    state = Object.assign(state, s);
    state.stock = Object.assign({ shares: 0, price: 100, history: [100] }, s.stock);
    if (!Array.isArray(state.stock.history) || state.stock.history.length === 0) state.stock.history = [state.stock.price];
  } catch (e) { /* sauvegarde illisible : on repart à zéro */ }
}

/* ---------- Rendu ---------- */

const $ = id => document.getElementById(id);

function renderHeader() {
  $('cash').textContent = fmt(state.cash);
  $('income').textContent = fmt(incomePerSec(state)) + '/s';
  $('networth').textContent = fmt(netWorth());
  $('rank').textContent = rank();
  $('click-power').textContent = '+' + fmt(clickPower()) + ' par clic';
}

function renderCards() {
  const container = $('cards');
  container.innerHTML = '';
  const items = activeTab === 'business' ? BUSINESSES : PROPERTIES;
  for (const item of items) {
    const card = document.createElement('div');
    const isBiz = activeTab === 'business';
    const owned = isBiz ? (state.businesses[item.id] || 0) : propertyOwned(item);
    const cost = isBiz ? businessCost(item, owned) : item.baseCost;
    const rev = isBiz ? item.income * (owned || 0) : (owned ? item.rent : 0);
    const revLabel = isBiz ? item.income + '/s/unité' : item.rent + '/s';
    card.className = 'card' + (owned ? (isBiz ? ' owned' : ' maxed') : '');
    card.innerHTML =
      '<div class="head"><span class="icon">' + item.icon + '</span>' +
      '<span class="name">' + item.name + '</span>' +
      (isBiz ? '<span class="count">×' + owned + '</span>' : '') + '</div>' +
      '<div class="desc">' + item.desc + '</div>' +
      '<div class="infos"><span class="cost">' + fmt(cost) + '</span>' +
      '<span class="rev">' + (owned ? ' rapporte ' + fmt(rev) + '/s' : revLabel) + '</span></div>';
    const btn = document.createElement('button');
    if (!isBiz && owned) {
      btn.textContent = '✔ Acheté — loyer : ' + fmt(item.rent) + '/s';
      btn.className = 'owned-btn';
      btn.disabled = true;
    } else {
      btn.textContent = (isBiz ? 'Acheter' : 'Acheter ce bien') + ' — ' + fmt(cost);
      btn.disabled = state.cash < cost;
      btn.onclick = () => buy(item, isBiz);
    }
    card.appendChild(btn);
    container.appendChild(card);
  }
}

function renderStock() {
  const st = state.stock;
  $('stock-price').textContent = fmt(st.price);
  $('stock-shares').textContent = st.shares;
  $('stock-value').textContent = fmt(st.shares * st.price);
  $('buy-1').disabled = state.cash < st.price;
  $('buy-10').disabled = state.cash < st.price * 10;
  $('buy-max').disabled = state.cash < st.price;
  $('sell-1').disabled = st.shares < 1;
  $('sell-10').disabled = st.shares < 10;
  $('sell-all').disabled = st.shares < 1;
  drawChart();
}

function drawChart() {
  const c = $('chart'), ctx = c.getContext('2d');
  const h = state.stock.history;
  ctx.clearRect(0, 0, c.width, c.height);
  if (h.length < 2) return;
  const min = Math.min(...h), max = Math.max(...h);
  const range = max - min || 1;
  ctx.beginPath();
  h.forEach((p, i) => {
    const x = (i / (h.length - 1)) * c.width;
    const y = c.height - 4 - ((p - min) / range) * (c.height - 8);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  const last = h[h.length - 1], first = h[0];
  ctx.strokeStyle = last >= first ? '#3ddc84' : '#ff5c5c';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function renderAll() {
  renderHeader();
  renderCards();
  renderStock();
}

/* ---------- Actions ---------- */

function buy(item, isBiz) {
  const owned = isBiz ? (state.businesses[item.id] || 0) : (propertyOwned(item) ? 1 : 0);
  const cost = isBiz ? businessCost(item, owned) : item.baseCost;
  if (state.cash < cost) return;
  if (!isBiz && owned) return;
  state.cash -= cost;
  if (isBiz) state.businesses[item.id] = owned + 1;
  else state.properties[item.id] = true;
  setNews('✅ ' + item.name + (isBiz ? ' acheté (×' + (owned + 1) + ')' : ' acquis !') + ' pour ' + fmt(cost) + '.');
  renderAll();
}

function work() {
  const gain = clickPower();
  state.cash += gain;
  state.totalEarned += gain;
  renderAll();
}

function buyShares(n) {
  const st = state.stock;
  n = Math.min(n, Math.floor(state.cash / st.price));
  if (n <= 0) return;
  state.cash -= n * st.price;
  st.shares += n;
  renderAll();
}

function sellShares(n) {
  const st = state.stock;
  n = Math.min(n, st.shares);
  if (n <= 0) return;
  st.shares -= n;
  state.cash += n * st.price;
  state.totalEarned += n * st.price;
  renderAll();
}

function setNews(t) { $('news').textContent = t; }

function toast(text, bad) {
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : '');
  el.textContent = text;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

function scheduleEvent() {
  clearTimeout(eventTimer);
  eventTimer = setTimeout(() => {
    const ev = EVENTS[Math.floor(Math.random() * EVENTS.length)];
    ev.apply(state);
    toast(ev.text, !ev.good);
    setNews(ev.text);
    renderAll();
    scheduleEvent();
  }, 25000 + Math.random() * 25000);
}

/* ---------- Boucles ---------- */

function tick() {
  const inc = incomePerSec(state) / 10;
  state.cash += inc;
  state.totalEarned += inc;
  renderHeader();
  renderCards();
  renderStock();
}

function stockTick() {
  const st = state.stock;
  const change = (Math.random() - 0.48) * 0.08;
  st.price = Math.max(5, st.price * (1 + change));
  st.history.push(st.price);
  if (st.history.length > 60) st.history.shift();
  renderStock();
}

/* ---------- Init ---------- */

function init() {
  load();
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeTab = tab.dataset.tab;
      renderCards();
    });
  });
  $('work-btn').addEventListener('click', work);
  $('buy-1').addEventListener('click', () => buyShares(1));
  $('buy-10').addEventListener('click', () => buyShares(10));
  $('buy-max').addEventListener('click', () => buyShares(Infinity));
  $('sell-1').addEventListener('click', () => sellShares(1));
  $('sell-10').addEventListener('click', () => sellShares(10));
  $('sell-all').addEventListener('click', () => sellShares(Infinity));
  $('reset-btn').addEventListener('click', () => {
    if (confirm('Vraiment tout effacer et recommencer à zéro ?')) {
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    }
  });
  window.addEventListener('beforeunload', save);
  setInterval(save, 5000);
  renderAll();
  setInterval(tick, 100);
  setInterval(stockTick, 800);
  scheduleEvent();
}

init();
