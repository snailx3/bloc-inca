import { CATEGORIES as BUILTIN } from './words.js?v=58';
import { SLOT_BONUSES, mountSlot } from './slot.js?v=58';
import { PUBLIC, BRAND } from './config.js?v=58';
import { PERSO, APP } from './changelog.js?v=58';
const CHANGES = PUBLIC ? APP : PERSO;

// Google Sheet partagé en lecture (une colonne = une catégorie, ligne 1 = "emoji Nom").
const SHEET_CSV = '';

/* ================= Storage ================= */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('tu.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('tu.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('tu.' + k); } catch {} },
};

/* ================= Constants ================= */
// Emoji absent du téléphone (vieil Android) : il s'affiche comme un caractère inexistant, on ne le propose pas.
const emojiOk = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true });
  const px = e => { x.clearRect(0, 0, 24, 24); x.font = '18px sans-serif'; x.textBaseline = 'top'; x.fillText(e, 0, 2); return x.getImageData(0, 0, 24, 24).data.join(); };
  let none; try { none = px('\u{1FFFD}'); } catch { return () => true; }
  return e => px(e) !== none;
})();
const ANIMALS = [
  ['Renards', '🦊'], ['Pandas', '🐼'], ['Loutres', '🦦'], ['Hiboux', '🦉'], ['Pieuvres', '🐙'],
  ['Lamas', '🦙'], ['Paresseux', '🦥'], ['Flamants', '🦩'], ['Grenouilles', '🐸'], ['Tigres', '🐯'],
  ['Koalas', '🐨'], ['Pingouins', '🐧'], ['Hérissons', '🦔'], ['Crocos', '🐊'], ['Licornes', '🦄'],
  ['Castors', '🦫'], ['Requins', '🦈'], ['Ours', '🐻'], ['Lions', '🦁'], ['Singes', '🐵'],
  ['Cochons', '🐷'], ['Poussins', '🐥'], ['Baleines', '🐳'], ['Escargots', '🐌'], ['Zèbres', '🦓'],
].filter(a => emojiOk(a[1]));
const TEAM_COLORS = ['#FF8FB1', '#2BB39A'];
const ROUND_RULES = {
  1: { name: 'Décrire', emoji: '🗣️', text: 'Fais deviner avec autant de mots que tu veux, sans dire le mot. Ton équipe peut proposer autant de réponses qu’elle veut.' },
  2: { name: 'Un seul mot', emoji: '☝️', text: 'Un seul mot pour faire deviner. Ton équipe n’a droit qu’à une seule réponse. Faux = on passe.' },
  3: { name: 'Mimer', emoji: '🤸', text: 'Plus un mot : tu mimes (bruitages autorisés). Toujours une seule réponse.' },
};
// Défis intégrés (copie de l'onglet « Défis » du Sheet) : r = manches où le défi peut sortir.
const CHALLENGES = [
  ...['Debout sur une jambe', 'Une main dans la poche', 'Garder un objet en équilibre sur la tête', 'Sourire en permanence', 'Assis par terre', 'Dos à ton équipe une fois sur deux', 'Accroupi tout le tour', 'Sur la pointe des pieds', 'Faire un tour sur toi-même avant chaque mot'].map(t => ({ t, r: [1, 2, 3] })),
  ...['Chuchoter tout le tour', 'Avec un accent au choix', 'Parler comme un robot', 'Comme un commentateur sportif', 'En chantant', 'Très lentement', 'Sans jamais dire « euh »', 'Avec la voix d’un personnage de dessin animé', 'Comme un présentateur du journal télévisé', 'Les mains dans le dos', 'En te pinçant le nez'].map(t => ({ t, r: [1, 2] })),
  ...['Uniquement avec des questions', 'Sans dire « le », « la », « les »', 'Sans jamais montrer du doigt'].map(t => ({ t, r: [1] })),
  ...['Mimer avec une seule main', 'Mimer au ralenti', 'Mimer en restant assis', 'Mimer sans bruitage', 'Mimer les yeux fermés', 'Mimer en faisant des grimaces', 'Mimer sur un pied'].map(t => ({ t, r: [3] })),
];
const PLAYER_COLORS = ['#FF8FB1', '#2BB39A', '#FFC23D', '#7DB3FF', '#C9A0FF', '#FF9F6B', '#8FD694', '#F4A6C6'];
const PLAYER_EMOJI = ['😀', '😎', '🤓', '🤠', '🤩', '😺', '🤖', '🦄'];
// Classement Contre la montre : lu dans l'onglet Records du Sheet, écrit via un script Google Apps Script.
const RECORDS_CSV = '';
const RECORDS_URL = '';
const CHALLENGE_PTS = 5;
const LAST_GAME_WEIGHT = 0.25; // words from the previous game are 4x less likely
const FAMILIES = [
  ['Perso', []],
  ['Écrans & fiction', ['films', 'series-tv', 'dessins-animes-disney', 'personnages-de-fiction', 'super-heros-mechants', 'tele-emissions', 'jeux-video']],
  ['Personnalités', ['celebrites-francaises', 'stars-internationales', 'chanteurs-groupes', 'histoire-personnages-historiques']],
  ['Musique', ['chansons-cultes', 'musique-instruments']],
  ['Monde & savoir', ['pays-villes', 'monuments-lieux-celebres', 'actualite-2024-2026', 'inventions-technologie', 'sciences-espace-nature', 'marques']],
  ['Vie quotidienne', ['objets-du-quotidien', 'cuisine-plats', 'vetements-accessoires', 'transports-vehicules', 'metiers', 'fetes-traditions-vacances', 'animaux', 'sports-gestes-sportifs']],
  ['À mimer & jeux de mots', ['verbes-d-action', 'expressions-francaises', 'corps-emotions-situations', 'contes-legendes-mythologie', 'arts-litterature-bd', 'jeux-de-societe-jeux-d-enfance']],
];

/* ================= State ================= */
const CLM_BASES = [20, 40, 60];
let remote = PUBLIC ? null : LS.get('remoteCats', null); // { at, cats }
let catEdits = PUBLIC ? {} : LS.get('catEdits', {}); // version perso : mots modifiés sur ce téléphone pour les catégories fournies
const rawBaseCats = () => (remote && remote.cats && remote.cats.length ? remote.cats : BUILTIN);
const baseCats = () => rawBaseCats().map(c => catEdits[c.id] ? { ...c, words: catEdits[c.id].words, edited: true } : c);
function migrateSettings(s) {
  const d = defaultSettings();
  if (!s) return d;
  return { ...d, ...s, fun: { ...d.fun, ...(s.fun || {}) }, clm: { ...d.clm, ...(s.clm || {}) } };
}
let settings = migrateSettings(LS.get('settings', null));
if (!settings.clmV2) { settings.clm.group = '2'; settings.clmV2 = true; }
if (!CLM_BASES.includes(settings.clm.base)) settings.clm.base = 40; // anciens réglages : 50 mots ou nombre perso
let custom = LS.get('custom', []); // catégories créées sur ce téléphone
let game = LS.get('game', null);
let view = 'home';
let ui = {};
let tick = null;
let bump = null;
let settingsBack = 'home';
let onlineScores = LS.get('clmOnline', []);
const getPath = (o, path) => path.split('.').reduce((a, k) => a && a[k], o);
function setPath(o, path, v) { const ks = path.split('.'); while (ks.length > 1) o = o[ks.shift()]; o[ks[0]] = v; }

function defaultSettings() {
  const [a, b] = pickTwoAnimals();
  return {
    wordCount: 60, timer: 60, allowPassR1: true, sound: true,
    passCost: 3, passLimitOn: false, passLimit: 3, carryBonus: 10, warnAt: 10,
    wheel: false,
    fun: { on: false, golden: true, rain: false, loser: true, nostra: false, steal: false, trap: false, double: false, challenge: true, catchup: true },
    clm: { group: '2', players: ['', ''], base: 40, decreasing: true, timer: 60, emojis: [] },
    cats: baseCats().map(c => c.id),
    teams: [team(a, 0), team(b, 1)],
  };
}
function team(animal, i) { return { name: 'Les ' + animal[0], emoji: animal[1], color: TEAM_COLORS[i], timeHandicap: 0, pointHandicap: 0 }; }
function pickTwoAnimals(exclude = []) {
  const pool = ANIMALS.filter(a => !exclude.includes(a[1]));
  const s = shuffle(pool);
  return [s[0], s[1]];
}
const saveSettings = () => LS.set('settings', settings);
const RESUME_MAX_MS = 30 * 60 * 1000; // une partie inactive depuis 30 min n'est plus proposée
const keepGame = () => { if (game) LS.set('game', game); }; // sans compter comme une action, pour les 30 min de reprise
const saveGame = () => { if (game) { game.touched = Date.now(); LS.set('game', game); } else LS.del('game'); };

/* ================= Utils ================= */
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function splitWord(w) { const m = w.match(/^(.*?)\s*\(([^)]+)\)\s*$/); return m ? [m[1], m[2]] : [w, '']; }
function allCats() { return [...baseCats(), ...custom]; }
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200); }
function flash(kind = '') { const f = document.getElementById('flash'); f.className = 'on ' + kind; requestAnimationFrame(() => setTimeout(() => (f.className = kind), 60)); }
// "de" accordé : de Les Ours → des Ours, de Le Gang → du Gang, de Arthur → d’Arthur.
function deNom(n) {
  const m = String(n).match(/^(les|le|la)\s+(.*)$/i) || String(n).match(/^(l['’])(.+)$/i);
  if (m) { const a = m[1].toLowerCase(); return a === 'les' ? `des ${m[2]}` : a === 'le' ? `du ${m[2]}` : a === 'la' ? `de la ${m[2]}` : `de l’${m[2]}`; }
  return /^[aeiouyhàâéèêëîïôûü]/i.test(n) ? `d’${n}` : `de ${n}`;
}
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const clampInt = (v, min, max, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };

/* ================= Sheet sync ================= */
const slug = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
// Ligne 1 = "emoji Nom", ligne 2 = famille (facultative), puis les mots.
function sheetToCats(rows) {
  if (!rows.length) return [];
  const known = new Set(FAMILIES.map(f => f[0]));
  const r2 = (rows[1] || []).map(x => (x || '').trim()).filter(Boolean);
  const hasFam = r2.length > 0 && r2.filter(x => known.has(x)).length >= r2.length / 2;
  const start = hasFam ? 2 : 1;
  const cats = [];
  rows[0].forEach((h, col) => {
    const head = (h || '').trim(); if (!head) return;
    const m = head.match(/^(\S+)\s+(.+)$/);
    const hasEmoji = m && !/[\p{L}\p{N}]/u.test(m[1]);
    const name = hasEmoji ? m[2].trim() : head;
    const words = rows.slice(start).map(r => (r[col] || '').trim()).filter(Boolean);
    const fam = hasFam ? ((rows[1][col] || '').trim() || 'Autres') : null;
    if (words.length) cats.push({ id: slug(name), name, emoji: hasEmoji ? m[1] : '📝', words, fam });
  });
  return cats;
}
async function syncSheet() {
  if (PUBLIC) return false;
  let ok = false;
  try {
    const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(SHEET_CSV, { signal: ctrl.signal, cache: 'no-store' }); clearTimeout(to);
    if (!r.ok) return ok;
    const cats = sheetToCats(parseCSV(await r.text()));
    if (cats.length < 1 || cats.reduce((n, c) => n + c.words.length, 0) < 20) return ok;
    const known = new Set(LS.get('knownCats', BUILTIN.map(c => c.id)));
    const fresh = cats.filter(c => !known.has(c.id)).map(c => c.id);
    if (fresh.length) settings.cats = [...settings.cats, ...fresh];
    LS.set('knownCats', [...known, ...fresh]);
    remote = { at: Date.now(), cats }; LS.set('remoteCats', remote);
    for (const id of Object.keys(catEdits)) { const rc = cats.find(c => c.id === id); if (rc && JSON.stringify(rc.words) === JSON.stringify(catEdits[id].words)) delete catEdits[id]; }
    LS.set('catEdits', catEdits);
    const merged = custom.filter(c => c.pushed && cats.some(r => r.id === slug(c.name)));
    if (merged.length) {
      for (const c of merged) { const rid = slug(c.name); settings.cats = settings.cats.filter(x => x !== c.id); if (!settings.cats.includes(rid)) settings.cats.push(rid); }
      custom = custom.filter(c => !merged.includes(c)); LS.set('custom', custom);
    }
    settings.cats = settings.cats.filter(id => allCats().some(c => c.id === id));
    saveSettings();
    ok = true;
    if (view === 'setup' || view === 'cats' || view === 'settings') render();
  } catch {}
  return ok;
}

/* ================= Audio ================= */
let actx = null;
function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { actx = null; } } if (actx && actx.state === 'suspended') actx.resume(); return actx; }
// Kit sonore doux (sinus à décroissance rapide, façon marimba / pop d'appli moderne).
function note(freq, dur, when = 0, vol = 0.22, o = {}) {
  const c = audio(); if (!c || !settings.sound) return;
  const t0 = c.currentTime + when;
  const parts = [[1, 1], ...(o.partials || [])];
  for (const [m, pv] of parts) {
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(freq * m, t0);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide * m, t0 + (o.glideT || dur * 0.6));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol * pv, t0 + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination); osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
}
const MARIMBA = { partials: [[4, 0.18], [10, 0.04]] };
const sfx = {
  count() { note(587, 0.35, 0, 0.26, MARIMBA); vibrate([25]); },
  start() { note(784, 0.3, 0, 0.24, MARIMBA); note(1175, 0.5, 0.11, 0.24, MARIMBA); },
  warn() { [0, 0.22, 0.44].forEach(w => note(698, 0.22, w, 0.2, MARIMBA)); vibrate([80, 60, 80, 60, 80]); },
  end() { note(196, 1.5, 0, 0.55, { type: 'triangle', partials: [[2, 0.6], [3, 0.35], [4, 0.18]], glide: 147, glideT: 1.1 }); note(98, 1.4, 0, 0.3); vibrate([400]); },
  ok() { note(880, 0.22, 0, 0.45, { glide: 1320, glideT: 0.05, partials: [[2, 0.22]] }); note(1760, 0.18, 0.05, 0.16, MARIMBA); },
  gold() { [784, 988, 1175, 1568].forEach((f, k) => note(f, 0.35, k * 0.08, 0.34, MARIMBA)); vibrate([30, 40, 30]); },
  jackpot() {
    [523, 659, 784, 1047].forEach((f, k) => note(f, 0.22, k * 0.09, 0.42, { type: 'triangle', partials: [[2, 0.35]] }));
    [1047, 1319, 1568].forEach(f => note(f, 1.1, 0.4, 0.3, { type: 'triangle', partials: [[2, 0.25], [3, 0.1]] }));
    [2093, 2637, 3136, 2637, 3136, 4186].forEach((f, k) => note(f, 0.12, 0.45 + k * 0.07, 0.16)); // pièces
  },
  tickDown() { note(523, 0.08, 0, 0.08); },
  fail() { note(262, 0.34, 0, 0.55, { type: 'triangle', glide: 147, glideT: 0.24, partials: [[2, 0.55], [3, 0.3]] }); vibrate([60]); }, // grave mais audible sur un haut-parleur de téléphone
};
function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch {} }

let wakeLock = null;
async function keepAwake(on) {
  // Dans l'app Android (Capacitor), on passe par le plugin natif KeepAwake.
  const ka = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.KeepAwake;
  if (ka) { try { await (on ? ka.keepAwake() : ka.allowSleep()); } catch {} return; }
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => (wakeLock = null)); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}

/* ================= Game logic ================= */
function buildPool() {
  const seen = new Set(); const pool = [];
  for (const c of allCats()) {
    if (!settings.cats.includes(c.id)) continue;
    for (const w of c.words) { const k = w.trim(); if (k && !seen.has(k.toLowerCase())) { seen.add(k.toLowerCase()); pool.push({ w: k, c: c.name }); } }
  }
  return pool;
}

function newGame() {
  const pool = buildPool();
  if (pool.length < 4) { toast('Choisis au moins une catégorie avec des mots'); return; }
  const last = new Set(LS.get('lastWords', []));
  // Weighted sampling without replacement (Efraimidis–Spirakis)
  const n = Math.min(settings.wordCount, pool.length);
  const words = pool
    .map(p => ({ p, k: Math.pow(Math.random(), 1 / (last.has(p.w) ? LAST_GAME_WEIGHT : 1)) }))
    .sort((a, b) => b.k - a.k).slice(0, n).map(x => x.p);
  LS.set('lastWords', words.map(x => x.w));
  if (n < settings.wordCount) toast(`Seulement ${n} mots disponibles dans ces catégories`);
  game = {
    id: Date.now(), started: Date.now(),
    settings: JSON.parse(JSON.stringify(settings)),
    words, round: 1, pile: words.map((_, i) => i),
    results: { 1: {}, 2: {}, 3: {} },
    team: Math.random() < 0.5 ? 0 : 1, carry: null, carryTeam: null,
    phase: 'ready', turn: null, saved: false,
    golden: {}, bonus: { 1: [0, 0], 2: [0, 0], 3: [0, 0] }, catchup: null, nextChallenge: null, ev: [], turnNo: 0,
  };
  startRoundFun();
  saveGame(); goTo('game', true);
}

const T = () => game.settings.teams;
const GS = () => game.settings;
const fun = k => GS().fun && GS().fun.on && GS().fun[k];
/* ----- Roue de la chance (bandit manchot) : bonus gagnés pour une manche ----- */
const wbOf = (r = game.round) => game.wb && game.wb[r];
const wbHas = (code, teamIdx, r = game.round) => { const w = wbOf(r); return !!(w && w.team === teamIdx && w.codes.includes(code)); };
const WHEEL_CSV = '';
let remoteWheel = PUBLIC ? null : LS.get('remoteWheel', null);
function wheelList() {
  // Onglet « Roue » du Sheet : nom, emoji, effet, taille, couleur, vraie chance (par code). Sinon valeurs intégrées.
  return SLOT_BONUSES.map(b => { const r = remoteWheel && remoteWheel[b[0]]; if (!r) return b.slice();
    return [b[0], r.n || b[1], r.e || b[2], r.d || b[3], r.v > 0 ? r.v : b[4], /^#[0-9a-f]{3,8}$/i.test(r.c || '') ? r.c : b[5], b[6], r.p >= 0 ? r.p : b[7]]; });
}
async function syncWheel() {
  if (PUBLIC) return false;
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(WHEEL_CSV + '&t=' + Date.now(), { signal: ctl.signal, cache: 'no-store' }); clearTimeout(to);
    if (!res.ok) return false;
    const rows = parseCSV(await res.text()); if (!rows.length || !/code/i.test(rows[0][0] || '')) return false;
    const num = v => { const x = parseFloat(String(v || '').replace(',', '.')); return isNaN(x) ? -1 : x; };
    const m = {};
    for (const r of rows.slice(1)) { const code = (r[0] || '').trim(); if (!SLOT_BONUSES.some(b => b[0] === code)) continue; m[code] = { n: (r[1] || '').trim(), e: (r[2] || '').trim(), d: (r[3] || '').trim(), v: num(r[4]), c: (r[5] || '').trim(), p: num(r[7]) }; }
    if (!Object.keys(m).length) return false;
    remoteWheel = m; LS.set('remoteWheel', m); return true;
  } catch { return false; }
}
// Bonus que la machine peut donner : on retire ceux que les règles fun donnent déjà à l'équipe menée.
function wheelAllowed() {
  const skip = { nostra: fun('nostra'), steal: fun('steal'), double: fun('double'), trap: fun('trap') };
  return wheelList().filter(b => !skip[b[0]]);
}
function applyWheel(codes) {
  const sl = game.slot; const nr = sl.from + 1; const tm = sl.team;
  game.wb = game.wb || {}; game.wb[nr] = { team: tm, codes };
  if (codes.includes('pts15')) game.bonus[nr][tm] += 15;
  game.slotDone = game.slotDone || {}; game.slotDone[sl.from] = true;
  game.slot = null; saveGame(); nextRound();
}
function renderSlot() {
  const sl = game.slot; const t = T()[sl.team];
  const host = document.createElement('div');
  app.innerHTML = `<div class="spread"><button class="icon-btn" data-go="home" aria-label="Accueil">${ICON.home}</button><span class="round-tag">🎰 Roue de la chance</span><span style="width:44px"></span></div>`;
  app.appendChild(host);
  mountSlot(host, {
    list: wheelAllowed(), sound: GS().sound !== false, state: sl.state, force: window.__slotForce || null,
    head: `<div class="sl-head">${avatar(t, 'lg')}<h1>${esc(t.name)} tirent le levier</h1><p class="muted">Équipe menée · le bonus vaut pour la manche ${sl.from + 1}</p></div>`,
    onSave: st => { sl.state = st; saveGame(); },
    onDone: codes => applyWheel(codes),
  });
}
const GOLD_N = 3; // jackpots communs par manche (le Jackpot loser reste à 2)
const JACKPOT_MAX = 5, JACKPOT_STEP = 2; // 5 points, -1 point toutes les 2 s (1 point au bout de 8 s)
// Mots brûlés : un jackpot passé (ou chrono écoulé dessus) ne redevient jamais jackpot, sauf via la Pluie d'or.
const burntSet = (g = game) => new Set(asArr(g.burnt));
const isRain = (i, g = game) => asArr(g.rainGold && g.rainGold[g.round]).includes(i);
const isBurnt = (i, g = game) => asArr(g.burnt).includes(i) && !isRain(i, g);
function pickGolden() {
  game.expired = []; // mots de la Pluie d'or expirés dans la manche (les autres jackpots expirés sont brûlés)
  const burnt = burntSet();
  const fresh = shuffle(game.words.map((_, i) => i).filter(i => !burnt.has(i)));
  const base = fun('golden') ? fresh.slice(0, GOLD_N) : [];
  const nRain = fun('rain') ? Math.max(1, Math.round(game.words.length * (0.15 + Math.random() * 0.10))) : 0;
  const rain = shuffle(game.words.map((_, i) => i).filter(i => !base.includes(i))).slice(0, nRain);
  game.rainGold = game.rainGold || {}; game.rainGold[game.round] = rain;
  game.golden[game.round] = [...base, ...rain];
  game.loserGold = game.loserGold || {};
  game.loserGold[game.round] = fun('loser') ? fresh.filter(i => !rain.includes(i) && !base.includes(i)).slice(0, 2) : [];
}
function burnJackpot(i, teamIdx) { if (goldKind(i, teamIdx) && !isRain(i)) { game.burnt = [...asArr(game.burnt), i]; return true; } return false; }
const asArr = v => (Array.isArray(v) ? v : v == null ? [] : [v]);
// Le mot est-il un jackpot pour cette équipe ? 'gold' pour tous, 'loser' seulement pour l'équipe menée.
function goldKind(i, teamIdx, g = game) {
  if (isClm(g) || isBurnt(i, g) || asArr(g.expired).includes(i)) return null;
  if (asArr(g.golden && g.golden[g.round]).includes(i)) return 'gold';
  if (asArr(g.loserGold && g.loserGold[g.round]).includes(i) && totalScore(teamIdx, g) < totalScore(1 - teamIdx, g)) return 'loser';
  const w = g.wb && g.wb[g.round];
  if (w && w.team === teamIdx && asArr(g.wbGold && g.wbGold[g.round]).includes(i)) return 'bonus';
  return null;
}
// Équipe menée (null en cas d'égalité ou en contre la montre)
function trailing() { if (isClm()) return null; const a = totalScore(0), b = totalScore(1); return a === b ? null : a < b ? 0 : 1; }
const CLM_MIN = 200;
const NOSTRA_N = 10;
// Nostradamus : dès la manche 2, l'équipe menée voit ses 10 prochains mots avant son tour et peut en écarter.
function nostraActive() { return ((fun('nostra') && trailing() === game.team) || wbHas('nostra', game.team)) && game.round >= 2 && game.phase === 'ready' && !(game.carry != null && game.carryTeam === game.team); }
function nostraQueue() {
  if (!game.preQueue || game.preQueue.team !== game.team || game.preQueue.round !== game.round || game.preQueue.q.length !== game.pile.length || game.preQueue.q.some(i => !game.pile.includes(i))) {
    game.preQueue = { team: game.team, round: game.round, q: avoidFirst(shuffle(game.pile)), out: 0 }; saveGame();
  }
  return game.preQueue;
}
function nostraSkip(i) {
  const pq = game.preQueue; if (!pq) return;
  pq.q = [...pq.q.filter(x => x !== i), i]; pq.out++; saveGame(); render();
}
const JACKPOT_LIFE = 10000; // au-delà de 10 s à l'écran, le jackpot redevient un mot normal
function jackpotFrac() { const t = game.turn; return Math.max(0, 1 - Math.max(0, t.cardAt - remainingMs()) / JACKPOT_LIFE); }
function jackpotNow() { const t = game.turn; return Math.max(1, JACKPOT_MAX - Math.floor(Math.max(0, t.cardAt - remainingMs()) / 1000 / JACKPOT_STEP)); }
// Mot donné à l'autre équipe en fin de manche : 1 point normal (ni jackpot, ni piège, ni compte double). Rendu à la première équipe, il retrouve sa valeur.
const moved = (g, r, i) => { const o = g.orig && g.orig[r] && g.orig[r][i]; return o != null && g.results[r][i] != null && g.results[r][i] !== o; };
function wordPts(g, r, i) {
  if (moved(g, r, i)) return 1;
  const v = g.goldPts && g.goldPts[r] && g.goldPts[r][i]; if (v != null) return v;
  return g.double && g.double[r] != null && g.results[r][i] === g.double[r] ? 2 : 1;
}
/* ----- Mot piège : avant chaque manche, chaque équipe choisit 1 mot parmi 3 pour piéger l'autre.
   Trouvé au premier passage = −3 points pour l'équipe piégée. Passé (ou temps écoulé dessus) = piège désamorcé. ----- */
const TRAP_PTS = -3;
function startRoundFun() {
  pickGolden();
  game.double = game.double || {};
  game.double[game.round] = fun('double') && game.round >= 2 ? trailing() : null;
  const w = wbOf();
  if (w && w.codes.includes('double')) game.double[game.round] = w.team;
  if (w && w.codes.includes('jackpot3')) {
    const taken = new Set([...asArr(game.golden[game.round]), ...asArr(game.loserGold && game.loserGold[game.round]), ...asArr(game.burnt)]);
    game.wbGold = game.wbGold || {}; game.wbGold[game.round] = shuffle(game.words.map((_, i) => i).filter(i => !taken.has(i))).slice(0, 2);
  }
  const first = 1 - game.team; // l'équipe qui ne commence pas piège en premier
  const order = fun('trap') ? [first, 1 - first] : w && w.codes.includes('trap') ? [w.team] : [];
  if (order.length) {
    game.traps = game.traps || {}; game.traps[game.round] = {};
    game.trapPick = { order, step: 0, options: shuffle(game.pile).slice(0, 3) };
    game.phase = 'trap';
  } else game.phase = 'ready';
}
// Règles spéciales en cours pour le tour de cette équipe : [emoji, titre, détail, clé]
function activeRules(teamIdx, forTurn) {
  if (isClm()) return [];
  const out = []; const other = T()[1 - teamIdx];
  const ch = forTurn ? forTurn.challenge : game.nextChallenge;
  if (fun('challenge') && ch) out.push(['🎯', 'Défi du tour', `${ch} · +${CHALLENGE_PTS} points s’il est tenu`, 'challenge']);
  if (game.double && game.double[game.round] === teamIdx) out.push(['🔥', 'Mot compte double', 'Chaque mot vous rapporte 2 points cette manche', 'double']);
  const cu = catchupFor(teamIdx); if (cu) out.push(['🚀', `Rattrapage +${cu} s`, 'Du temps en plus à chaque tour de la manche', 'catchup']);
  if (fun('steal') && trailing() != null && trailing() !== teamIdx) out.push(['🙈', 'Mise à nu', `${other.name} peuvent aussi répondre pendant votre tour`, 'steal']);
  const trp = trapFor(teamIdx); if (trp && trp.armed) out.push(['💣', 'Mot piège', `Un mot piégé par ${other.name} se cache dans la pile`, 'trap']);
  if (wbHas('time10', teamIdx)) out.push(['⏰', '+10 s par tour', 'Bonus de la Roue de la chance', 'wheel']);
  if (wbHas('sabotage', 1 - teamIdx)) out.push(['🔧', 'Sabotage', `${other.name} vous retirent 5 s par tour`, 'wheel']);
  if (wbHas('freepass', teamIdx)) out.push(['🆓', 'Passes gratuites', 'Passer ne coûte aucune seconde cette manche', 'wheel']);
  if (wbHas('steal', 1 - teamIdx)) out.push(['🙈', 'Mise à nu', `${other.name} peuvent aussi répondre pendant votre tour`, 'steal']);
  // Jackpots : toujours affichés, avec le compte restant (0 / 2 quand ils sont tous passés)
  const left = list => { const a = asArr(list); return [a.filter(i => game.pile.includes(i) && !isBurnt(i) && !asArr(game.expired).includes(i)).length, a.length]; };
  const jp = (e, t, list, k, mine) => { const [n, tot] = left(list); if (tot) out.push([e, `${t} ${n}/${tot}`, `${n} sur ${tot} jackpot${tot > 1 ? 's' : ''} restant${n > 1 ? 's' : ''}${n ? '' : ' : tous sortis'}${mine ? ' · rien que pour vous' : ''}`, k]); };
  if (wbHas('jackpot3', teamIdx)) jp('💸', '2 jackpots', game.wbGold && game.wbGold[game.round], 'loser', true);
  jp('⭐', 'Jackpots', game.golden && game.golden[game.round], 'gold');
  if (fun('loser') && trailing() === teamIdx) jp('💸', 'Jackpot loser', game.loserGold && game.loserGold[game.round], 'loser', true);
  return out;
}
const rulesBlock = list => list.length ? `<div class="rules-now">${list.map(([e, t, d, k], n) => `<div class="rule-pill r-${k}" style="animation-delay:${0.15 + n * 0.12}s"><span class="re">${e}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></div>`).join('')}</div>` : '';
function floatPts(txt, cls = '') {
  const el = document.createElement('div'); el.className = 'float-pts ' + cls; el.textContent = txt;
  document.querySelector('.play-actions')?.appendChild(el); setTimeout(() => el.remove(), 900);
}
function bigBanner(html, cls) {
  const o = document.createElement('div'); o.className = 'trap-banner ' + cls; o.innerHTML = html;
  document.body.appendChild(o); setTimeout(() => o.remove(), 1600);
}
function trapFor(teamIdx) { const t = game.traps && game.traps[game.round]; return t && t[teamIdx]; }
function chooseTrap(i) {
  const tp = game.trapPick; const setter = tp.order[tp.step]; const target = 1 - setter;
  game.traps[game.round][target] = { i, armed: true };
  tp.step++;
  if (tp.step >= tp.order.length) { game.trapPick = null; game.phase = 'ready'; }
  else tp.options = shuffle(game.pile.filter(x => x !== i)).slice(0, 3);
  saveGame(); render(); window.scrollTo(0, 0);
}
function trapBoom() {
  sfx.end(); flash(); vibrate([200, 80, 200]);
  const b = document.createElement('div'); b.className = 'burst';
  b.innerHTML = Array.from({ length: 12 }, (_, k) => `<i style="--a:${k * 30}deg;--d:${100 + (k % 3) * 40}px">${k % 2 ? '💥' : '💣'}</i>`).join('');
  const card = document.querySelector('.word-card'); card?.appendChild(b); card?.classList.add('shake');
  setTimeout(() => b.remove(), 1100);
  const o = document.createElement('div'); o.className = 'trap-banner'; o.innerHTML = `💣 Mot piège !<small>${TRAP_PTS} points</small>`;
  document.body.appendChild(o); setTimeout(() => o.remove(), 1600);
}
function renderTrap() {
  const tp = game.trapPick; const setter = T()[tp.order[tp.step]]; const target = T()[1 - tp.order[tp.step]];
  app.innerHTML = `
    <div class="spread"><button class="icon-btn" data-go="home" aria-label="Accueil">${ICON.home}</button><span class="round-tag">Manche ${game.round} · Mot piège${tp.order.length > 1 ? ` ${tp.step + 1}/${tp.order.length}` : ''}</span><span style="width:44px"></span></div>
    <div class="ready">
      ${avatar(setter, 'lg')}
      <h1>${esc(setter.name)}</h1>
      <p class="muted">Seuls ${esc(setter.name)} regardent l’écran ! Choisissez en secret le mot qui piégera <b>${esc(target.name)}</b>.</p>
      <div class="card trap-card"><p class="small muted">Si ${esc(target.name)} le trouve dès la première fois qu’il sort, l’équipe perd 3 points. Si elle le passe, le piège saute et le mot redevient normal.</p>
        <div class="list mt">${tp.options.map(i => { const [m, vo] = splitWord(game.words[i].w); return `<button class="list-item trap-opt" data-trap="${i}"><span class="w">${esc(m)}${vo ? `<small>${esc(vo)}</small>` : ''}</span><span>💣</span></button>`; }).join('')}</div>
      </div>
    </div>`;
}

function catchupFor(teamIdx) { const c = game.catchup; return c && c.team === teamIdx ? c.secs : 0; }
function computeCatchup() {
  if (!fun('catchup')) { game.catchup = null; return; }
  const a = totalScore(0), b = totalScore(1); const diff = Math.abs(a - b);
  const secs = Math.min(20, Math.floor(diff / 5) * 5);
  game.catchup = secs > 0 ? { team: a < b ? 0 : 1, secs } : null;
}
// Défis : onglet « Défis » du Sheet (colonne A = défi, B = manches « 1,2,3 »), sinon la liste intégrée.
const CHALLENGES_CSV = '';
let remoteChallenges = PUBLIC ? null : LS.get('remoteChallenges', null);
function challengeList() {
  if (remoteChallenges && remoteChallenges.length) return remoteChallenges;
  return CHALLENGES;
}
async function syncChallenges() {
  if (PUBLIC) return false;
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(CHALLENGES_CSV + '&t=' + Date.now(), { signal: ctl.signal, cache: 'no-store' }); clearTimeout(to);
    if (!res.ok) return false;
    const rows = parseCSV(await res.text());
    if (!rows.length || !/d[ée]fi/i.test(rows[0][0] || '')) return false;
    const list = rows.slice(1).map(r => ({ t: (r[0] || '').trim(), r: ((r[1] || '1,2,3').match(/[123]/g) || ['1', '2', '3']).map(Number) })).filter(x => x.t);
    if (!list.length) return false;
    remoteChallenges = list; LS.set('remoteChallenges', list); return true;
  } catch { return false; }
}
function pickChallenge() {
  let pool = challengeList().filter(c => c.r.includes(game.round));
  if (!pool.length) pool = challengeList();
  return pool[Math.floor(Math.random() * pool.length)].t;
}
function turnDuration(teamIdx) {
  const wheelSecs = isClm() ? 0 : (wbHas('time10', teamIdx) ? 10 : 0) - (wbHas('sabotage', 1 - teamIdx) ? 5 : 0);
  if (game.carry != null && game.carryTeam === teamIdx) return Math.max(5, game.carry + (isClm() ? 0 : GS().carryBonus) + wheelSecs);
  if (isClm()) return GS().timer;
  return Math.max(5, GS().timer - (T()[teamIdx].timeHandicap || 0) + catchupFor(teamIdx) + wheelSecs);
}

/* Compte à rebours 3-2-1 avant le tour ; toucher l'écran met en pause / reprend. */
let cd = null;
function countdown() {
  audio(); if (cd) return;
  if (window.__noCd) { startTurn(); return; } // tests automatisés
  const el = document.createElement('div'); el.className = 'countdown';
  cd = { n: 3, paused: false, t: null, el };
  const show = () => { el.classList.toggle('paused', cd.paused); el.innerHTML = `<div class="cd-n">${cd.n}</div><div class="cd-hint">${cd.paused ? '⏸ En pause · touche pour reprendre' : 'Touche pour mettre en pause'}</div>`; };
  const step = () => {
    show(); sfx.count();
    cd.t = setTimeout(() => { if (!cd) return; cd.n--; if (cd.n <= 0) { cancelCountdown(); startTurn(); } else step(); }, 1000);
  };
  el.addEventListener('click', e => { e.stopPropagation(); if (!cd) return; cd.paused = !cd.paused; if (cd.paused) { clearTimeout(cd.t); show(); } else step(); });
  document.body.appendChild(el); step();
}
function cancelCountdown() { if (!cd) return; clearTimeout(cd.t); cd.el.remove(); cd = null; }

// Le dernier mot du tour (ou de la manche) précédent ne sort pas dans les 3 premiers mots du tour suivant.
function avoidFirst(q) {
  const m = game.lastMiss; if (m == null || q.length < 2) return q;
  const at = q.indexOf(m); const lim = Math.min(3, q.length - 1);
  if (at >= 0 && at < lim) { q.splice(at, 1); const k = lim + Math.floor(Math.random() * (q.length - lim + 1)); q.splice(k, 0, m); }
  return q;
}
function startTurn() {
  audio();
  const dur = turnDuration(game.team);
  game.turnNo = (game.turnNo || 0) + 1;
  game.turn = { team: game.team, dur, remaining: dur * 1000, deadline: Date.now() + dur * 1000, running: true, queue: isClm() && game.round === 1 ? game.pile.slice() : (game.preQueue && game.preQueue.team === game.team && game.preQueue.round === game.round && game.preQueue.q.length === game.pile.length) ? game.preQueue.q.slice() : shuffle(game.pile), pos: 0, thief: fun('steal') && trailing() != null && trailing() !== game.team ? trailing() : wbHas('steal', 1 - game.team) ? 1 - game.team : null, log: [], endedBy: null, endRemaining: 0, k: game.turnNo, cardAt: dur * 1000, challenge: fun('challenge') ? game.nextChallenge : null, challengeOk: false };
  game.nextChallenge = null; game.preQueue = null;
  const q = game.turn.queue;
  avoidFirst(q);
  game.lastMiss = null;
  game.carry = null; game.carryTeam = null;
  game.phase = 'playing'; saveGame();
  sfx.start(); flash('sun'); keepAwake(true);
  render(); startTick();
}

function logEv(i, st, by) {
  const t = game.turn; const now = remainingMs();
  const shownAt = t.cardAt; // renvoyé pour qu'Annuler rende au mot son temps déjà passé à l'écran
  (game.ev = game.ev || []).push({ r: game.round, k: t.k, tm: t.team, i, s: st, dt: Math.max(0, t.cardAt - now), ...(by != null && by !== t.team ? { by } : {}) }); // by : mot volé
  t.cardAt = now;
  return shownAt;
}
function currentIdx() { const t = game.turn; return t.queue[t.pos]; }
function remainingMs() { const t = game.turn; return t.running ? Math.max(0, t.deadline - Date.now()) : t.remaining; }

function startTick() {
  stopTick();
  const t = game.turn; t._warned = remainingMs() <= GS().warnAt * 1000;
  tick = setInterval(() => {
    if (!game || game.phase !== 'playing' || !game.turn.running) return;
    const ms = remainingMs();
    game.turn.remaining = ms;
    if (!game.turn._warned && ms <= GS().warnAt * 1000 && ms > 0) { game.turn._warned = true; sfx.warn(); flash('sun'); }
    if (ms <= 0) { timeUp(); return; }
    updateTimer(); persistThrottled();
  }, 200);
}
function stopTick() { if (tick) clearInterval(tick); tick = null; }
let lastPersist = 0;
function persistThrottled() { if (Date.now() - lastPersist > 1000) { lastPersist = Date.now(); saveGame(); } }

function validate(by) {
  const t = game.turn; if (!t.running) return;
  const i = currentIdx(); if (i == null) return;
  const who_ = by == null ? t.team : by;
  const tr_ = who_ === t.team && trapFor(t.team); const trapHit = tr_ && tr_.armed && tr_.i === i;
  const gk = trapHit ? null : goldKind(i, who_);
  if (gk) { game.goldPts = game.goldPts || {}; (game.goldPts[game.round] = game.goldPts[game.round] || {})[i] = jackpotNow(); }
  const at = logEv(i, 'ok', who_);
  if (trapHit) { tr_.armed = false; game.goldPts = game.goldPts || {}; (game.goldPts[game.round] = game.goldPts[game.round] || {})[i] = TRAP_PTS; }
  t.log.push({ i, s: 'ok', pos: t.pos, at, by: who_, trap: trapHit || undefined });
  game.results[game.round][i] = who_;
  game.pile = game.pile.filter(x => x !== i);
  if (gk) jackpotParty(gk, game.goldPts[game.round][i]); else sfx.ok();
  const stolen = who_ !== t.team;
  if (roundDone()) { game.lastMiss = i; endTurn('cleared'); if (trapHit) trapBoom(); return; }
  advance();
  const pts = wordPts(game, game.round, i);
  if (trapHit) trapBoom();
  else if (stolen) { bigBanner(`🙈 Volé !<small>+${pts} pour ${esc(T()[who_].name)}</small>`, 'steal'); sfx.gold(); }
  else if (!gk) floatPts(`+${pts}`, pts >= 2 ? 'double' : '');
}
function pass() {
  const t = game.turn; if (!t.running) return;
  if (!isClm() && game.round === 1 && !game.settings.allowPassR1) { toast('Pas de passe en manche 1 (réglage)'); return; }
  if (passesLeft() === 0) { toast('Plus de passe disponible ce tour'); return; }
  if (remainingMs() < PASS_LOCK_MS) return; // 5 dernières secondes : plus de passe
  const i = currentIdx(); if (i == null) return;
  const cost = passCostNow();
  const at = logEv(i, 'pass');
  sfx.fail();
  const discard = isClm() && game.round === 1;
  const trp = trapFor(t.team); const disarm = !!(trp && trp.armed && trp.i === i);
  if (disarm) { trp.armed = false; toast('💣 Ouf, c’était un mot piège : désamorcé !'); }
  const burn = burnJackpot(i, t.team);
  t.log.push({ i, s: 'pass', pos: t.pos, at, cost, discard, trap: disarm || undefined, burn: burn || undefined });
  if (discard) game.pile = game.pile.filter(x => x !== i); // un mot passé est perdu
  if (cost) { t.deadline -= cost * 1000; t.cardAt = remainingMs(); }
  if (remainingMs() <= 0) { t.remaining = 0; timeUp(); return; }
  advance();
  if (cost) penaltyFx(cost);
}
function passCostNow() { return game.turn && wbHas('freepass', game.turn.team) ? 0 : (GS().passCost || 0); }
function passesLeft() {
  if (!GS().passLimitOn) return Infinity;
  return Math.max(0, GS().passLimit - game.turn.log.filter(a => a.s === 'pass').length);
}
function penaltyFx(cost) {
  const el = document.createElement('div'); el.className = 'penalty'; el.textContent = `−${cost} s`;
  document.querySelector('.timer-wrap')?.appendChild(el);
  setTimeout(() => el.remove(), 900);
}
// Moins de 5 s au chrono : un mot jackpot ne sort pas (échangé avec le prochain mot normal).
const JACKPOT_MIN_MS = 5000;
const PASS_LOCK_MS = 5000; // on ne peut plus passer dans les 5 dernières secondes du tour
function lateJackpotGuard() {
  const t = game.turn; if (!t || isClm() || remainingMs() >= JACKPOT_MIN_MS) return;
  const i = t.queue[t.pos]; if (i == null || !goldKind(i, t.team)) return;
  // d'abord un mot normal plus loin dans la file, sinon un mot déjà passé (le jackpot attend alors le prochain mélange)
  const order = [...Array(t.queue.length).keys()].filter(k => k > t.pos).concat([...Array(t.pos).keys()]);
  for (const k of order) {
    const j = t.queue[k];
    if (game.pile.includes(j) && !goldKind(j, t.team)) { [t.queue[t.pos], t.queue[k]] = [j, i]; return; }
  }
}
function advance() {
  const t = game.turn;
  t.pos++;
  // skip words already found (can happen after undo/rebuild)
  while (t.pos < t.queue.length && !game.pile.includes(t.queue[t.pos])) t.pos++;
  if (t.pos >= t.queue.length && isClm() && game.round === 1) {
    const added = extendDeck(); game.pile.push(...added); t.queue.push(...added);
    if (!added.length) { game.noWords = true; endTurn('nowords'); return; }
  } else if (t.pos >= t.queue.length) {
    // Only passed words remain: they come back, reshuffled
    const lastLog = t.log[t.log.length - 1];
    lastLog.prevQueue = t.queue;
    t.queue = shuffle(game.pile); t.pos = 0;
    // le mot qu'on vient de passer ne ressort pas en premier
    if (t.queue.length > 1 && t.queue[0] === lastLog.i) [t.queue[0], t.queue[1]] = [t.queue[1], t.queue[0]];
    toast('Plus de nouveaux mots : les mots passés reviennent');
  }
  lateJackpotGuard();
  saveGame(); renderPlay(true);
}
function undo() {
  const t = game.turn; const a = t.log.pop(); if (!a) return;
  if (game.ev && game.ev.length && game.ev[game.ev.length - 1].k === t.k) game.ev.pop();
  if (a.prevQueue) t.queue = a.prevQueue;
  if (a.cost) { if (t.running) t.deadline += a.cost * 1000; else t.remaining += a.cost * 1000; }
  t.pos = a.pos;
  if (a.trap) { const trp = trapFor(t.team); if (trp) trp.armed = true; }
  if (a.burn) { const b = asArr(game.burnt); const k = b.lastIndexOf(a.i); if (k >= 0) { b.splice(k, 1); game.burnt = b; } }
  if (a.s === 'ok' && game.goldPts && game.goldPts[game.round]) delete game.goldPts[game.round][a.i];
  if (a.s === 'ok' || a.discard) { delete game.results[game.round][a.i]; if (!game.pile.includes(a.i)) game.pile.push(a.i); }
  t.cardAt = a.at != null ? a.at : remainingMs();
  lateJackpotGuard();
  saveGame(); renderPlay(true);
}
function togglePause() {
  const t = game.turn;
  if (t.running) { t.remaining = remainingMs(); t.running = false; keepAwake(false); }
  else { audio(); t.deadline = Date.now() + t.remaining; t.running = true; keepAwake(true); if (!tick) startTick(); }
  saveGame(); renderPlay(false);
}
function timeUp() {
  const t = game.turn; const i = currentIdx();
  if (i != null) {
    const trp = trapFor(t.team); if (trp && trp.armed && trp.i === i) trp.armed = false;
    const discard = isClm() && game.round === 1; // contre la montre, manche 1 : mot non trouvé = perdu
    burnJackpot(i, t.team);
    const at = logEv(i, 'timeout'); t.log.push({ i, s: 'timeout', pos: t.pos, at, discard: discard || undefined });
    if (discard) game.pile = game.pile.filter(x => x !== i);
    else game.lastMiss = i;
  }
  sfx.end(); flash();
  endTurn('time');
}
function endTurn(by) {
  stopTick(); keepAwake(false);
  const t = game.turn;
  t.endedBy = by; t.endedAt = Date.now(); t.endRemaining = by === 'cleared' ? Math.ceil(remainingMs() / 1000) : 0;
  if (isClm() && t.used == null) { t.used = Math.max(0, t.dur * 1000 - remainingMs()); game.time[game.round] += t.used; game.turns++; }
  t.running = false;
  game.phase = 'turnEnd'; saveGame(); render();
}
function turnWords() {
  // unique words seen during the turn, last status wins
  const m = new Map();
  for (const a of game.turn.log) m.set(a.i, a.s);
  return [...m.entries()];
}
function toggleTurnWord(i) {
  const r = game.results[game.round]; const gp = game.goldPts && game.goldPts[game.round]; const was = (game.turn.was = game.turn.was || {});
  if (r[i] != null && r[i] !== game.turn.team) { delete r[i]; if (game.goldPts && game.goldPts[game.round]) delete game.goldPts[game.round][i]; if (!game.pile.includes(i)) game.pile.push(i); }
  else if (r[i] === game.turn.team) { delete r[i]; if (gp && gp[i] != null) { was[i] = gp[i]; delete gp[i]; } if (!(isClm() && game.round === 1) && !game.pile.includes(i)) game.pile.push(i); }
  else { r[i] = game.turn.team; if (was[i] != null) gp[i] = was[i]; game.pile = game.pile.filter(x => x !== i); }
  saveGame(); render();
}
function toggleChallenge() {
  const t = game.turn; t.challengeOk = !t.challengeOk;
  game.bonus[game.round][t.team] += t.challengeOk ? CHALLENGE_PTS : -CHALLENGE_PTS;
  saveGame(); render();
}
// Contre la montre, manche 1 : plus aucun mot neuf avant d'atteindre l'objectif = partie perdue.
function clmStuck() {
  if (!isClm() || game.round !== 1 || roundDone() || game.pile.length) return false;
  const added = extendDeck(); game.pile.push(...added);
  return !added.length;
}
function continueAfterTurn() {
  const t = game.turn;
  if (clmStuck()) { game.phase = 'clmOver'; game.turn = null; ui = {}; saveGame(); render(); return; }
  const other = isClm() ? nextPlayer(t.team) : 1 - t.team;
  if (roundDone()) {
    // Round over. Player who cleared it keeps remaining time + bonus for next round.
    if (t.endedBy === 'cleared' && t.endRemaining > 0) { game.carry = t.endRemaining; game.carryTeam = t.team; game.team = t.team; }
    else { game.carry = null; game.carryTeam = null; game.team = other; }
    game.phase = 'roundEnd'; // round 3 also goes through roundEnd so words can be corrected before the final result
  } else {
    game.team = other; game.phase = 'ready';
  }
  game.turn = null; ui = {}; saveGame(); render();
}
function nextRound() {
  if (isClm()) {
    if (game.round === 3) { finishClm(); return; }
    const prev = Object.keys(game.results[game.round]).map(Number); // tous les mots validés de la manche
    game.round++;
    game.sets[game.round] = shuffle(prev);
    game.pile = game.sets[game.round].slice();
    game.phase = 'ready'; ui = {}; saveGame(); render(); return;
  }
  if (game.round === 3) { finishGame(); return; }
  if (GS().wheel && !(game.slotDone && game.slotDone[game.round]) && trailing() != null) {
    game.slot = { team: trailing(), from: game.round, state: null }; game.phase = 'slot'; ui = {}; saveGame(); render(); window.scrollTo(0, 0); return;
  }
  game.round++; game.pile = game.words.map((_, i) => i);
  computeCatchup(); startRoundFun();
  ui = {}; saveGame(); render();
}
function switchStartingTeam() {
  game.team = isClm() ? nextPlayer(game.team) : 1 - game.team; saveGame(); render();
}
// Points d'une manche : 1 par mot (2 pour le mot doré) + bonus de défi.
function roundScore(r, teamIdx, g = game) {
  let s = 0;
  for (const [i, tm] of Object.entries(g.results[r])) if (tm === teamIdx) s += wordPts(g, r, +i);
  return s + ((g.bonus && g.bonus[r] && g.bonus[r][teamIdx]) || 0);
}
function totalScore(teamIdx, g = game) {
  let s = 0; for (const r of [1, 2, 3]) s += roundScore(r, teamIdx, g);
  return s - (g.settings.teams[teamIdx].pointHandicap || 0);
}
function finishGame() {
  game.phase = 'gameEnd';
  if (!game.saved) {
    const hist = LS.get('history', []);
    hist.unshift({
      id: game.id, date: game.started, words: game.words.length, timer: game.settings.timer,
      teams: T().map((t, i) => ({ name: t.name, emoji: t.emoji, color: t.color, score: totalScore(i), rounds: [1, 2, 3].map(r => roundScore(r, i)), ph: t.pointHandicap || 0, th: t.timeHandicap || 0 })),
    });
    LS.set('history', hist.slice(0, 200));
    game.saved = true;
  }
  saveGame(); render();
}
function computeStats(g) {
  const ev = g.ev || []; if (!ev.length) return [];
  const name = tm => `${who(tm, g).emoji} ${esc(who(tm, g).name)}`;
  const ids = g.mode === 'clm' ? g.players.map((_, i) => i) : [0, 1];
  const word = i => esc(splitWord(g.words[i].w)[0]);
  const sec = ms => (ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' s';
  const turns = new Map();
  for (const e of ev) { if (!turns.has(e.k)) turns.set(e.k, { k: e.k, r: e.r, tm: e.tm, ev: [] }); turns.get(e.k).ev.push(e); }
  const T_ = [...turns.values()].map(t => {
    let run = 0, best = 0; for (const e of t.ev) { if (e.s === 'ok' && e.by == null) { run++; best = Math.max(best, run); } else if (e.s === 'pass') run = 0; }
    return { ...t, found: t.ev.filter(e => e.s === 'ok' && e.by == null).length, streak: best };
  });
  const out = [];
  if (g.mode !== 'clm') {
    const rt = [1, 2, 3].map(r => ev.filter(e => e.r === r).reduce((n, e) => n + e.dt, 0) / 1000);
    out.push(['⌛', 'Temps de jeu', `<span class="nw"><b>${fmtTime(rt[0] + rt[1] + rt[2])}</b> · M1 ${fmtTime(rt[0])} · M2 ${fmtTime(rt[1])} · M3 ${fmtTime(rt[2])}</span>`]);
  }
  const bestT = T_.reduce((a, b) => (b.found > a.found ? b : a));
  out.push(['🏆', 'Meilleur tour', `${name(bestT.tm)} : ${bestT.found} mots (manche ${bestT.r})`]);
  const dry = T_.reduce((a, b) => (b.found < a.found ? b : a));
  out.push(['🌵', 'Tour le plus sec', `${name(dry.tm)} : ${dry.found} mot${dry.found > 1 ? 's' : ''} (manche ${dry.r})`]);
  const st = T_.reduce((a, b) => (b.streak > a.streak ? b : a));
  if (st.streak > 1) out.push(['🔥', 'Plus longue série', `${name(st.tm)} : ${st.streak} mots d'affilée sans passer`]);
  const fast = ev.filter(e => e.s === 'ok' && e.dt > 0).reduce((a, b) => (!a || b.dt < a.dt ? b : a), null);
  if (fast) out.push(['⚡', 'Trouvé le plus vite', `« ${word(fast.i)} » en ${sec(fast.dt)} (${name(fast.by ?? fast.tm)})`]);
  const slowPass = ev.filter(e => e.s === 'pass').reduce((a, b) => (!a || b.dt > a.dt ? b : a), null);
  if (slowPass) out.push(['🐌', 'Passé après le plus long effort', `« ${word(slowPass.i)} » après ${sec(slowPass.dt)}`]);
  const shows = {}; ev.forEach(e => (shows[e.i] = (shows[e.i] || 0) + 1));
  const back = Object.entries(shows).sort((a, b) => b[1] - a[1])[0];
  if (back && back[1] > 3) out.push(['🔁', 'Mot revenu le plus souvent', `« ${word(+back[0])} » : vu ${back[1]} fois`]);
  const passes = {}; ev.filter(e => e.s === 'pass').forEach(e => (passes[e.i] = (passes[e.i] || 0) + 1));
  const cursed = Object.entries(passes).sort((a, b) => b[1] - a[1])[0];
  if (cursed && cursed[1] > 1) out.push(['💀', 'Mot maudit', `« ${word(+cursed[0])} » : passé ${cursed[1]} fois`]);
  const speed = ids.map(tm => [1, 2, 3].map(r => {
    const es = ev.filter(e => e.tm === tm && e.r === r); const f = es.filter(e => e.s === 'ok' && e.by == null).length;
    return f ? sec(es.reduce((n, e) => n + e.dt, 0) / f) : '–';
  }).join(' · '));
  out.push(['⏱️', 'Vitesse moyenne par mot (M1 · M2 · M3)', ids.map(tm => `${name(tm)} : ${speed[tm]}`).join('<br>')]);
  return out;
}
/* ================= Contre la montre ================= */
const isClm = (g = game) => !!(g && g.mode === 'clm');
// Classement : seulement les formats standards (20, 40 ou 60 mots, moins de mots à chaque manche, chrono de 60 s).
const CLM_TIMER = 60;
function clmEligible(c = settings.clm) { return CLM_BASES.includes(c.base) && c.decreasing && c.timer === CLM_TIMER; }
const PLAYER_POOL = ['😀', '😎', '🤓', '🤠', '🥳', '😺', '🤖', '🦄', '🐼', '🦊', '🐸', '🐵', '👻', '🎃', '🦖', '🐙', '🦁', '🐯', '🐨', '🐧', '🤡', '👽', '🧙', '🥷'].filter(emojiOk);
const playerEmoji = (i, c = settings.clm) => (c.emojis && c.emojis[i]) || PLAYER_EMOJI[i % 8];
const clmStep = b => (b === 20 ? 5 : 10); // 20 → 15 → 10, 40 → 30 → 20, 60 → 50 → 40
function clmTargets(c = settings.clm) { const b = c.base, d = c.decreasing ? clmStep(b) : 0; return [b, b - d, b - 2 * d]; }
const cfgLabel = t => t.join(' → ');
const groupLabel = g => (g === '2' ? '2 joueurs' : '3 joueurs et +');
const fmtTime = sec => `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, '0')}`;
function clmPlayers(c = settings.clm) {
  const list = c.group === '2' ? c.players.slice(0, 2) : c.players;
  return list.map((n, i) => ({ n: (n || '').trim(), i })).filter(x => x.n || x.i < (c.group === '2' ? 2 : 3)).map(x => x.n || `Joueur ${x.i + 1}`);
}
function who(i, g = game) {
  if (isClm(g)) return { name: g.players[i], emoji: (g.pemo && g.pemo[i]) || PLAYER_EMOJI[i % 8], color: PLAYER_COLORS[i % 8] };
  return g.settings.teams[i];
}
function clmFresh(exclude = new Set()) {
  const pool = buildPool();
  const seen = new Set(LS.get('clmSeen', []));
  let fresh = pool.filter(p => !seen.has(p.w.toLowerCase()) && !exclude.has(p.w));
  const need = clmTargets(game && isClm() ? game.settings.clm : settings.clm)[0] * 2;
  if (fresh.length < need && !exclude.size && pool.length >= need) { LS.set('clmSeen', []); fresh = pool; toast('Tous les mots ont été vus : la mémoire repart à zéro'); }
  return shuffle(fresh);
}
function markSeen(w) { const s = LS.get('clmSeen', []); const k = w.toLowerCase(); if (!s.includes(k)) { s.push(k); LS.set('clmSeen', s); } }
function newClmGame() {
  const c = settings.clm; const tg = clmTargets();
  const fresh = clmFresh();
  if (fresh.length < 4) { toast('Choisis au moins une catégorie avec des mots'); return; }
  const words = fresh.slice(0, tg[0] + 30);
  game = {
    mode: 'clm', id: Date.now(), started: Date.now(),
    settings: JSON.parse(JSON.stringify(settings)), players: clmPlayers(), pemo: clmPlayers().map((_, i) => playerEmoji(i)), group: c.group, targets: tg, elig: clmEligible(),
    words, round: 1, pile: words.map((_, i) => i), sets: {}, results: { 1: {}, 2: {}, 3: {} },
    team: 0, carry: null, carryTeam: null, phase: 'ready', turn: null, saved: false,
    golden: {}, bonus: { 1: [0, 0], 2: [0, 0], 3: [0, 0] }, catchup: null, nextChallenge: null, ev: [], turnNo: 0,
    time: { 1: 0, 2: 0, 3: 0 }, turns: 0,
  };
  game.settings.timer = c.timer; game.settings.fun.on = false; game.settings.wheel = false;
  saveGame(); goTo('game', true);
}
// Plus de mots neufs dans la pioche : on en ajoute 30 (jamais vus).
function extendDeck() {
  const have = new Set(game.words.map(x => x.w));
  const more = clmFresh(have).slice(0, 30);
  const start = game.words.length;
  game.words.push(...more);
  return more.map((_, k) => start + k);
}
const foundR = (r = game.round, g = game) => Object.keys(g.results[r]).length;
const found1 = () => foundR(1);
function roundDone() {
  if (isClm()) return foundR() >= game.targets[game.round - 1] || (game.round > 1 && game.pile.length === 0);
  return game.pile.length === 0;
}
const nextPlayer = i => (i + 1) % game.players.length;
function clmElapsed(g = game) { return (g.time[1] + g.time[2] + g.time[3]) / 1000; }
function clmRecord(g = game) {
  return { id: 'g' + g.id, date: g.started, players: g.players.join(', '), group: g.group, cfg: cfgLabel(g.targets), timer: g.settings.timer,
    time: Math.round(clmElapsed(g)), r: [1, 2, 3].map(r => Math.round(g.time[r] / 1000)), turns: g.turns, sent: false, elig: g.elig !== false };
}
function finishClm() {
  game.phase = 'gameEnd';
  if (!game.saved) {
    const list = LS.get('clmScores', []); list.unshift(clmRecord()); LS.set('clmScores', list.slice(0, 500));
    game.saved = true; pushRecords();
  }
  saveGame(); render();
}
// Envoie une catégorie au Google Sheet (onglet Mots) via l'Apps Script : met à jour sa colonne ou en crée une.
async function pushCat(c) {
  if (PUBLIC) return false;
  if (!RECORDS_URL) return false;
  try {
    await fetch(RECORDS_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ app: 'timesup-cats', name: c.name, emoji: c.emoji || '📝', fam: c.fam || 'Perso', words: c.words }) });
    return true;
  } catch { return false; }
}
async function pushRecords() {
  if (PUBLIC) return;
  if (!RECORDS_URL) return;
  const list = LS.get('clmScores', []); let changed = false;
  for (const r of list.filter(x => !x.sent && x.elig !== false)) {
    try {
      await fetch(RECORDS_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ app: 'timesup-clm', ...r, sent: undefined }) });
      r.sent = true; changed = true;
    } catch {}
  }
  if (changed) LS.set('clmScores', list);
}
async function syncRecords() {
  if (PUBLIC) return false;
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(RECORDS_CSV + '&t=' + Date.now(), { signal: ctl.signal, cache: 'no-store' }); clearTimeout(to);
    if (!res.ok) return false;
    const rows = parseCSV(await res.text()); if (!rows.length) return false;
    const h = rows[0].map(x => x.trim().toLowerCase()); const c = k => h.indexOf(k);
    if (c('temps_s') < 0 || c('id') < 0) return false;
    onlineScores = rows.slice(1).filter(r => r[c('id')]).map(r => ({
      id: r[c('id')], date: +r[c('date')] || 0, players: r[c('joueurs')] || '', group: r[c('groupe')] || '', cfg: r[c('mots')] || '',
      timer: +r[c('chrono')] || 0, time: +r[c('temps_s')] || 0, r: [+r[c('m1_s')] || 0, +r[c('m2_s')] || 0, +r[c('m3_s')] || 0], turns: +r[c('tours')] || 0, online: true,
    })).filter(x => x.time > 0);
    LS.set('clmOnline', onlineScores); return true;
  } catch { return false; }
}
function allScores() {
  const m = new Map();
  for (const x of LS.get('clmScores', [])) m.set(x.id, x);
  for (const x of onlineScores) m.set(x.id, { ...(m.get(x.id) || {}), ...x });
  return [...m.values()].sort((a, b) => a.time - b.time);
}
const scoresFor = (cfg, group) => allScores().filter(x => x.cfg === cfg && x.group === group && x.elig !== false && x.timer === CLM_TIMER);

const inProgress = () => !!(game && game.phase !== 'gameEnd' && game.phase !== 'clmOver');
function quitGame() { stopTick(); keepAwake(false); game = null; saveGame(); view = 'home'; render(); }

/* ================= Rendering ================= */
const app = document.getElementById('app');
const ICON = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 001.5.86l10.5-6.5a1 1 0 000-1.72L9.5 4.64A1 1 0 008 5.5z"/></svg>',
  cog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6h-6v6H5a1 1 0 01-1-1z"/></svg>',
};
const avatar = (t, cls = '') => `<div class="avatar ${cls}" style="background:${t.color}">${t.emoji}</div>`;
const topbar = (title, back = 'home', from = '') => `<div class="topbar"><button class="icon-btn" data-go="${back}" aria-label="Retour">${ICON.back}</button><h2>${title}</h2>${from ? `<button class="icon-btn" data-go="settings" data-from="${from}" aria-label="Paramètres">${ICON.cog}</button>` : ''}</div>`;

let lastScreen = '';
function render() {
  if (view === 'game' && !game) view = 'home';
  const screen = view + (view === 'game' && game ? ':' + game.phase + ':' + game.round : view === 'catEdit' && ui.cat ? ':' + ui.cat.id : '');
  const sheetTop = app.querySelector('.cs-body')?.scrollTop || 0;
  ({ home: renderHome, setup: renderSetup, clmSetup: renderClmSetup, board: renderBoard, settings: renderSettings, cats: renderCats, catEdit: renderCatEdit, history: renderHistory, rules: renderRules, privacy: renderPrivacy, legal: renderLegal, changelog: renderChangelog, game: renderGame })[view]();
  if (bump) { try { app.querySelector(bump)?.classList.add('bump'); } catch {} bump = null; }
  const sb = app.querySelector('.cs-body'); if (sb) sb.scrollTop = sheetTop;
  document.body.classList.toggle('sheet-open', !!sb);
  if (screen !== lastScreen) { app.classList.remove('view-in'); void app.offsetWidth; app.classList.add('view-in'); lastScreen = screen; }
}
/* Bandeau en bas avec « Annuler » pendant 3 s. */
let undoT = null;
function undoToast(msg, onUndo) {
  let el = document.getElementById('utoast');
  if (!el) { el = document.createElement('div'); el.id = 'utoast'; document.body.appendChild(el); }
  clearTimeout(undoT);
  el.innerHTML = `<span class="ut-m">${esc(msg)}</span><button class="ut-b">Annuler</button><i class="ut-bar"></i>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  el.querySelector('.ut-b').onclick = () => { clearTimeout(undoT); el.classList.remove('on'); onUndo(); };
  undoT = setTimeout(() => el.classList.remove('on'), 3000);
}
function hideUndo() { clearTimeout(undoT); document.getElementById('utoast')?.classList.remove('on'); }

/* ----- Home ----- */
function renderHome() {
  if (game && Date.now() - (game.touched || game.started) > RESUME_MAX_MS) { stopTick(); game = null; LS.del('game'); }
  const canResume = game && game.phase !== 'gameEnd';
  app.innerHTML = `
    <div class="logo">
      <h1><span class="l1">${BRAND.l1}</span><br><span class="l2">${BRAND.l2}</span></h1>
      <div class="sticker">3 manches</div>
    </div>
    <div class="blobs"><span>🦊</span><span>🐸</span><span>🐳</span><span>🦁</span></div>
    <p class="muted">Décrire, un mot, mimer. Deux équipes, un téléphone qu’on se passe.</p>
    <div class="grow"></div>
    <div class="stack mt-l">
      ${canResume ? `<button class="btn big block ${isClm() ? 'mint' : 'tomato'}" data-act="resume">Reprendre la partie</button>` : ''}
      <button class="btn big block ${canResume ? 'white' : 'tomato'}" data-go="setup">Nouvelle partie</button>
      <button class="btn block mint one-line clm-btn" data-go="clmSetup">⏱️ <span>Contre la montre <small class="exp">(coopératif)</small></span></button>
      <button class="btn ghost" data-go="rules">Les règles</button>
    </div>
    <div class="grow"></div>
    <div class="stack mt-l">
      <div class="row">
        <button class="btn block white one-line" data-go="cats">Mes catégories</button>
        <button class="btn block white one-line" data-go="settings">Paramètres</button>
      </div>
    </div>`;
}

/* ----- Setup ----- */
function catBlock() {
  const s = settings; const pool = buildPool().length; const open = !!ui.catsOpen;
  const sel = allCats().filter(c => s.cats.includes(c.id));
  const names = sel.slice(0, 3).map(c => c.name).join(', ') + (sel.length > 3 ? '…' : '');
  const card = `<div class="section-title">Catégories</div>
    <button class="card cat-card" data-act="cats-open">
      <span class="cc-stack">${(sel.length ? sel.slice(0, 3) : [{ emoji: '❔' }]).map(c => `<i>${esc(c.emoji || '✏️')}</i>`).join('')}</span>
      <span class="cc-txt"><b>${sel.length ? `${sel.length} catégorie${sel.length > 1 ? 's' : ''}` : 'Aucune catégorie'}</b><small>${pool} mots${sel.length ? ' · ' + esc(names) : ''}</small></span>
      <span class="cc-go">Modifier<em>›</em></span>
    </button>`;
  if (!open) return card;
  const anim = ui.sheetAnim ? ' in' : ''; ui.sheetAnim = false;
  return card + `<div class="cat-sheet${anim}">
      <div class="cs-in">
        <div class="cs-grab" aria-hidden="true"></div>
        <div class="cs-head"><b>Catégories</b><span class="badge">${pool} mots</span><span class="grow"></span><button class="chip small-chip" data-act="cats-all">${s.cats.length ? 'Tout décocher' : 'Tout cocher'}</button></div>
        <div class="cs-body">${catGroups().map(([g, list]) => `
          <div class="grp">
            <button class="gh" data-grp="${esc(g)}"><span>${esc(g)}</span><small>${list.filter(c => s.cats.includes(c.id)).length}/${list.length}</small></button>
            <div class="lb">${list.map(c => `<button class="tb ${s.cats.includes(c.id) ? 'on' : ''}" data-cat="${esc(c.id)}"><span class="e">${esc(c.emoji || '✏️')}</span><span class="n">${esc(c.name)}</span><span class="cnt">${c.words.length}</span></button>`).join('')}</div>
          </div>`).join('')}
        </div>
        <div class="cs-foot"><button class="btn block tomato" data-act="cats-close">Valider · ${sel.length} catégorie${sel.length > 1 ? 's' : ''}</button></div>
      </div>
    </div>`;
}
function renderSetup() {
  const s = settings;
  const pool = buildPool().length;
  app.innerHTML = `
    ${topbar('Nouvelle partie', 'home', 'setup')}
    <div class="section-title">Équipes</div>
    ${s.teams.map((t, i) => `
      <div class="card team-card ${i ? 'tilt-r' : 'tilt-l'}">
        <button data-act="reroll" data-i="${i}" aria-label="Changer d'animal">${avatar(t)}</button>
        <div class="grow">
          <input class="name-input" data-team-name="${i}" value="${esc(t.name)}" maxlength="24">
          <div class="handicap">
            <label>Handicap temps <input class="num" type="number" inputmode="numeric" min="0" max="120" data-th="${i}" value="${t.timeHandicap || 0}"> s</label>
            <label>points <input class="num" type="number" inputmode="numeric" min="0" max="200" data-ph="${i}" value="${t.pointHandicap || 0}"></label>
          </div>
        </div>
      </div>`).join('')}
    <p class="small muted mt">Touche l’animal pour en changer. Handicap temps : secondes en moins à chaque tour. Handicap points : points en moins au départ.</p>

    <div class="section-title">Nombre de mots</div>
    ${chipGroup('wordCount', [40, 60, 80], '', 4, 500)}

    <div class="section-title">Chrono par tour</div>
    ${chipGroup('timer', [30, 60, 90], ' s', 5, 600)}

    ${catBlock()}


    <div class="mt-l"></div>
    ${(() => { const n = buildPool().length, need = s.wordCount, ok = n >= need; return `<button class="btn big block tomato" data-act="start-game" ${ok ? '' : 'disabled'}>C’est parti !</button>
    <p class="small center mt clm-min ${ok ? 'muted' : 'warn'}"><i>${need} mots minimum${ok ? '' : ` (${n} sélectionnés)`}</i></p>`; })()}`;
}

const tipBtn = (label, msg) => `<button class="tip" data-act="tip" data-msg="${esc(msg)}">${label}</button>`;
const swRow = (key, label, sub = '') => {
  const v = key.split('.').reduce((o, k) => o && o[k], settings);
  return `<div class="switch-row"><span>${label}${sub ? `<small class="sub">${sub}</small>` : ''}</span><label class="switch"><input type="checkbox" data-opt="${key}" ${v ? 'checked' : ''}><span></span></label></div>`;
};
function chipGroup(key, values, unit, min, max) { // sans min ni max : pas de choix « Perso »
  const v = getPath(settings, key);
  return `<div class="chips">${values.map(n => `<button class="chip ${v === n ? 'on' : ''}" data-set="${key}" data-val="${n}">${n}${unit}</button>`).join('')}${min == null ? '' : `
    <label class="chip perso ${!values.includes(v) ? 'on' : ''}">Perso <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" data-num="${key}" data-min="${min}" data-max="${Math.min(max, 999)}" value="${!values.includes(v) ? v : ''}">${unit ? `<span class="u">${unit.trim()}</span>` : ''}</label>`}</div>`;
}
function funBlock() {
  const f = settings.fun;
  return `<div class="card tight">
    ${swRow('fun.on', '🎉 Règles fun', 'Jackpots, pièges, défis…')}
    ${f.on ? `<div class="fun-list">
      ${swRow('fun.golden', '⭐ Jackpot', '3 mots par manche à 5 points, qui fondent avec le temps')}
      ${swRow('fun.loser', '💸 Jackpot loser', '2 jackpots par manche, pour l’équipe qui perd')}
      ${swRow('fun.rain', '🌠 Pluie d’or', `${tipBtn('~20 %', 'Aléatoire entre 15 et 25 % des mots, retiré à chaque manche')} des mots deviennent des jackpots`)}
      ${swRow('fun.nostra', '🔮 Nostradamus', 'L’équipe qui perd voit ses 10 prochains mots et peut en écarter')}
      ${swRow('fun.steal', '🙈 Mise à nu', 'L’équipe qui perd peut aussi répondre pendant le tour adverse')}
      ${swRow('fun.trap', '💣 Mot piège', 'Chaque équipe cache un mot piège à −3 points chez l’autre')}
      ${swRow('fun.double', '🔥 Mot compte double', 'Dès la manche 2, l’équipe qui perd marque 2 points par mot')}
      ${swRow('fun.challenge', '🎯 Défi du tour', 'Une contrainte au hasard, +5 points si elle est tenue')}
      ${swRow('fun.catchup', '🚀 Rattrapage automatique', 'L’équipe en retard gagne jusqu’à +20 s par tour')}
    </div>` : ''}
    ${swRow('wheel', '🎰 Roue de la chance', 'Fin des manches 1 et 2 : l’équipe menée gagne un bonus')}
  </div>`;
}

/* ----- Settings ----- */
function renderSettings() {
  const s = settings;
  app.innerHTML = `
    ${topbar('Paramètres', settingsBack)}
    <button class="btn block white" data-go="history">📜 Historique des parties</button>

    <div class="section-title">Partie par défaut</div>
    <p class="small muted">Nombre de mots</p>
    ${chipGroup('wordCount', [40, 60, 80], '', 4, 500)}
    <p class="small muted mt">Chrono par tour</p>
    ${chipGroup('timer', [30, 60, 90], ' s', 5, 600)}
    <div class="card tight mt">${swRow('sound', 'Sons')}</div>

    <div class="section-title">Règles personnalisées</div>
    <p class="small muted">Pénalité pour passer</p>
    ${chipGroup('passCost', [0, 3, 5], ' s', 0, 30)}
    <div class="card tight mt">
      ${swRow('passLimitOn', 'Limite de passes par tour')}
      ${s.passLimitOn ? `<div class="switch-row"><span>Passes autorisées</span><input class="num" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" data-num="passLimit" data-min="0" data-max="20" value="${s.passLimit}"></div>` : ''}
      ${swRow('allowPassR1', 'Autoriser « Passer » en manche 1')}
    </div>
    <p class="small muted mt">Temps gardé par celui qui finit une manche (en plus de son temps restant)</p>
    ${chipGroup('carryBonus', [0, 5, 10], ' s', 0, 60)}
    <p class="small muted mt">Bip d’alerte avant la fin</p>
    ${chipGroup('warnAt', [5, 10, 15], ' s', 0, 60)}

    <div class="section-title">Pimenter la partie</div>
    ${funBlock()}

${PUBLIC ? `
    <div class="section-title">À propos</div>
    <div class="row">
      <button class="btn block white one-line" data-go="privacy">Confidentialité</button>
      <button class="btn block white one-line" data-go="legal">Mentions</button>
    </div>` : ''}
    <button class="link version" data-go="changelog">Version ${CHANGES[0][0]} · Nouveautés</button>
    <div class="mt-l"></div>`;
}
function renderChangelog() {
  app.innerHTML = `
    ${topbar('Nouveautés', 'settings')}
    <div class="stack">${CHANGES.map(([v, d, items]) => `<div class="card"><h3>Version ${esc(v)}</h3><div class="small muted">${esc(d)}</div><ul class="log">${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>`;
}
/* ----- Confidentialité et mentions (version publique) : textes générés par tools/build.mjs dans legal.js ----- */
let legal = null;
function withLegal(draw) {
  if (legal) { draw(legal); return; }
  const v = view; import('./legal.js').then(m => { legal = m; if (view === v) render(); }).catch(() => toast('Texte indisponible'));
}
function renderPrivacy() {
  app.innerHTML = topbar('Confidentialité', 'settings');
  withLegal(l => app.insertAdjacentHTML('beforeend', `<div class="stack legal">${l.PRIVACY.map(([t, ps]) => `<div class="card"><h3>${esc(t)}</h3>${ps.map(x => `<p class="mt muted">${esc(x)}</p>`).join('')}</div>`).join('')}<p class="small muted center">${esc(l.PRIVACY_DATE)}</p></div>`));
}
function renderLegal() {
  app.innerHTML = topbar('Mentions', 'settings');
  withLegal(l => app.insertAdjacentHTML('beforeend', `<p class="small muted">L’app utilise ces éléments libres. Touche un nom pour lire sa licence.</p>
    <div class="stack mt legal">${l.LICENCES.map(([n, k, txt]) => `<details class="card"><summary><b>${esc(n)}</b><small class="muted"> · ${esc(k)}</small></summary><pre>${esc(txt)}</pre></details>`).join('')}
      <div class="card"><h3>Marques et œuvres citées</h3><p class="mt muted">Les marques, titres et personnages cités sont seulement des mots à faire deviner. Ils appartiennent à leurs propriétaires, qui ne sont pas liés à ce jeu.</p></div></div>`));
}

function catGroups() {
  // Famille : celle du Sheet si elle existe, sinon la table FAMILIES, sinon "Autres".
  const famOf = c => c.fam || (FAMILIES.find(([, ids]) => ids.includes(c.id)) || ['Autres'])[0];
  const order = FAMILIES.map(f => f[0]);
  const groups = new Map(order.map(g => [g, []]));
  for (const c of baseCats()) { const g = famOf(c); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); }
  if (groups.has('Autres')) { const a = groups.get('Autres'); groups.delete('Autres'); groups.set('Autres', a); }
  groups.get('Perso').push(...custom);
  return [...groups.entries()].filter(([, l]) => l.length);
}

/* ----- Categories ----- */
const catRow = c => `<button class="tb" data-edit-cat="${esc(c.id)}"><span class="e">${esc(c.emoji || '✏️')}</span><span class="n">${esc(c.name)}${c.edited ? ' <em class="ed">modifiée</em>' : ''}</span><span class="cnt">${c.words.length}</span><span class="chev">›</span></button>`;
function renderCats() {
  // Version publique : seulement les catégories créées ici, celles fournies ne se modifient pas.
  if (PUBLIC) {
    app.innerHTML = `
    ${topbar('Mes catégories')}
    <p class="small muted">Crée tes catégories avec tes propres mots. Elles restent sur ce téléphone.</p>
    <button class="btn block tomato mt" data-edit-cat="new">＋ Nouvelle catégorie</button>
    ${custom.length ? `<div class="grp mt-l"><div class="lb">${custom.map(catRow).join('')}</div></div>` : '<div class="empty mt-l">Aucune catégorie créée pour l’instant.</div>'}`;
    return;
  }
  app.innerHTML = `
    ${topbar('Mes catégories')}
    <p class="small muted">Touche une catégorie pour voir, ajouter, modifier ou retirer des mots.</p>
    <button class="btn block tomato mt" data-edit-cat="new">＋ Nouvelle catégorie</button>
    <div class="mt-l">${catGroups().map(([g, list]) => `
      <div class="grp">
        <div class="gh"><span>${esc(g)}</span><small>${list.length}</small></div>
        <div class="lb">${list.map(catRow).join('')}</div>
      </div>`).join('')}
    </div>`;
}
function renderCatEdit() {
  const c = ui.cat; const own = !c.base;
  const q = (ui.wq || '').toLowerCase();
  const rows = c.words.map((w, k) => [w, k]).filter(([w]) => !q || w.toLowerCase().includes(q));
  app.innerHTML = `
    ${topbar(c.isNew ? 'Nouvelle catégorie' : `${esc(c.emoji || '✏️')} ${esc(c.name)}`, 'cats')}
    ${own ? `<div class="row"><input class="field" style="width:70px;flex:none;text-align:center;font-size:22px" maxlength="4" data-cat-emoji value="${esc(c.emoji || '✏️')}"><input class="field" placeholder="Nom de la catégorie" data-cat-name value="${esc(c.name || '')}" maxlength="40"></div>` : ''}
    <div class="add-row ${own ? 'mt' : ''}"><input class="field" data-new-word placeholder="Ajouter un mot" maxlength="80" enterkeyhint="done"><button class="btn mint add-w" data-act="add-word" aria-label="Ajouter">＋</button></div>
    <p class="small muted mt">Une VO entre parenthèses s’affiche en petit sous le mot. Pas d’article devant (sauf titres et noms propres).</p>
    <div class="gh mt"><span>${plural(c.words.length, 'mot')}</span>${c.words.length > 12 ? `<input class="field search" data-wq placeholder="Chercher" value="${esc(ui.wq || '')}">` : ''}</div>
    <div class="lb words">${rows.length ? rows.map(([w, k]) => `<div class="wrow"><input class="wi" data-wi="${k}" value="${esc(w)}" maxlength="80"><button class="x" data-rm-word="${k}" aria-label="Retirer">✕</button></div>`).join('') : `<div class="empty">${c.words.length ? 'Aucun mot trouvé.' : 'Aucun mot pour l’instant.'}</div>`}</div>
    <div class="sticky-foot">
      <button class="btn big block mint" data-act="save-cat">Enregistrer</button>
      ${c.base && c.edited ? `<button class="btn ghost block" data-act="reset-cat">Rétablir la liste d’origine</button>` : ''}
      ${!own || c.isNew ? '' : `<button class="btn ghost block" data-act="delete-cat">Supprimer cette catégorie</button>`}
    </div>`;
}
function addWord() {
  const inp = app.querySelector('[data-new-word]'); const v = (inp && inp.value || '').trim(); if (!v) return;
  syncCatFields();
  if (ui.cat.words.some(w => w.toLowerCase() === v.toLowerCase())) { toast('Ce mot est déjà dans la liste'); return; }
  const cat = ui.cat; cat.words.unshift(v); ui.wq = ''; render();
  app.querySelector('.wrow')?.classList.add('w-in');
  const n = app.querySelector('[data-new-word]'); if (n) n.focus();
  undoToast(`« ${v} » ajouté`, () => { if (ui.cat !== cat) return; const k = cat.words.indexOf(v); if (k >= 0) cat.words.splice(k, 1); syncCatFields(); render(); });
}
function syncCatFields() {
  const n = app.querySelector('[data-cat-name]'), e = app.querySelector('[data-cat-emoji]');
  if (n) ui.cat.name = n.value; if (e) ui.cat.emoji = e.value;
}

// Enregistre la catégorie ouverte : bouton Enregistrer, retour, ou app mise en arrière-plan. Rend false s'il n'y a rien de nouveau.
function commitCat() {
  const c = ui.cat; if (!c) return false;
  syncCatFields();
  app.querySelectorAll('[data-wi]').forEach(el => { c.words[+el.dataset.wi] = el.value; });
  const inp = app.querySelector('[data-new-word]'), v = (inp && inp.value || '').trim(); // mot tapé mais pas encore ajouté
  if (v) { if (!c.words.some(w => w.toLowerCase() === v.toLowerCase())) c.words.push(v); inp.value = ''; }
  const words = c.words.map(x => x.trim()).filter(Boolean);
  if (c.base) {
    if (JSON.stringify(words) === JSON.stringify(baseCats().find(x => x.id === c.id)?.words)) return false;
    const orig = rawBaseCats().find(x => x.id === c.id);
    if (orig && JSON.stringify(orig.words) === JSON.stringify(words)) delete catEdits[c.id]; else catEdits[c.id] = { words };
    LS.set('catEdits', catEdits); pushCat({ ...c, words }); return true;
  }
  if (c.isNew && !words.length && !(c.name || '').trim()) return false;
  const { isNew, base, edited, ...rest } = c; const old = custom.find(x => x.id === c.id);
  const cat = { ...rest, name: (c.name || '').trim() || 'Ma catégorie', emoji: (c.emoji || '').trim() || '✏️', words };
  if (old && ['name', 'emoji', 'words'].every(k => JSON.stringify(old[k]) === JSON.stringify(cat[k]))) return false;
  if (old) custom = custom.map(x => x.id === c.id ? cat : x); else { custom.push(cat); settings.cats.push(c.id); saveSettings(); }
  delete c.isNew; LS.set('custom', custom);
  pushCat(cat).then(ok => { if (ok) { cat.pushed = true; LS.set('custom', custom); } });
  return true;
}

/* ----- History ----- */
function renderHistory() {
  const hist = LS.get('history', []);
  const fmt = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  app.innerHTML = `
    ${topbar('Historique', 'settings')}
    <div class="list">
      ${hist.length ? hist.map(h => {
        const max = Math.max(...h.teams.map(t => t.score));
        return `<div class="card hist">
          <div class="small muted">${fmt(h.date)} · ${h.words} mots · ${h.timer} s</div>
          <div class="vs">${h.teams.map(t => `<span class="t ${t.score === max ? 'win' : ''}">${t.emoji} ${esc(t.name)} <b>${t.score}</b></span>`).join('<span class="muted">vs</span>')}</div>
          <div class="small muted">Manches : ${h.teams.map(t => t.rounds.join(' / ')).join('  —  ')}${h.teams.some(t => t.ph || t.th) ? ' · handicaps : ' + h.teams.map(t => `${t.th}s/${t.ph}pts`).join(', ') : ''}</div>
        </div>`;
      }).join('') : `<div class="empty">Pas encore de partie terminée.</div>`}
    </div>
    ${hist.length ? `<div class="mt-l"></div><button class="btn ghost" data-act="clear-history">Effacer l’historique</button>` : ''}`;
}

/* ----- Rules ----- */
function renderRules() {
  const tg = clmTargets(); const pc = settings.passCost;
  const noCheat = '<p class="small mt"><i>Interdit : traduire, épeler ou tout autre contournement.</i></p>';
  const fun = [
    settings.fun.golden && '⭐ <b>Jackpot</b> : 3 mots par manche valent 5 points, −1 point toutes les 2 s, mot normal après 10 s. Jamais dans les 5 dernières secondes du chrono.',
    settings.fun.loser && '💸 <b>Jackpot loser</b> : 2 autres mots jackpot, seulement pour l’équipe menée.',
    settings.fun.rain && '🌠 <b>Pluie d’or</b> : ~20 % des mots deviennent des jackpots.',
    settings.fun.nostra && '🔮 <b>Nostradamus</b> : dès la manche 2, l’équipe menée voit ses 10 prochains mots et peut en écarter.',
    settings.fun.steal && '🙈 <b>Mise à nu</b> : pendant le tour du leader, l’équipe menée peut répondre et marquer.',
    settings.fun.trap && '💣 <b>Mot piège</b> : chaque équipe piège 1 mot sur 3 pour l’autre. Trouvé du premier coup : −3 points.',
    settings.fun.double && '🔥 <b>Compte double</b> : dès la manche 2, l’équipe menée marque 2 points par mot.',
    settings.fun.challenge && '🎯 <b>Défi du tour</b> : une contrainte tirée au sort, +5 points si elle est tenue.',
    settings.fun.catchup && '🚀 <b>Rattrapage</b> : dès la manche 2, l’équipe en retard gagne de +5 à +20 s par tour selon l’écart.',
  ].filter(Boolean);
  app.innerHTML = `
    ${topbar('Les règles')}
    <div class="stack">
      <h2 class="rules-h">🎭 Partie classique</h2>
      <p>Deux équipes jouent à tour de rôle avec le même paquet de mots. Un joueur fait deviner un maximum de mots à son équipe avant la fin du chrono, puis passe le téléphone.</p>
      ${[1, 2, 3].map(r => `<div class="card ${r % 2 ? 'tilt-l' : 'tilt-r'}"><h3>${ROUND_RULES[r].emoji} Manche ${r} · ${ROUND_RULES[r].name}</h3><p class="mt muted">${ROUND_RULES[r].text}</p>${r === 1 ? noCheat : ''}</div>`).join('')}
      <p>La manche se termine quand tous les mots sont trouvés. Les mêmes mots reviennent, remélangés, à la manche suivante.</p>
      <p>Celui qui trouve le dernier mot garde son temps restant (+${settings.carryBonus} s) pour ouvrir la manche suivante, ou laisse la main à l’autre équipe.</p>
      <p>${pc ? `Passer coûte ${pc} s.` : 'Passer est gratuit.'} Plus de passe dans les 5 dernières secondes du tour.${settings.passLimitOn ? ` Maximum ${settings.passLimit} passes par tour.` : ''} Un mot passé revient quand il ne reste plus d’autres mots. On peut corriger les mots à la fin de chaque tour et de chaque manche.</p>
      ${fun.length && settings.fun.on ? `<div class="card"><h3>🎉 Règles fun activées</h3><p class="mt muted">${fun.join('<br>')}</p></div>` : ''}
      ${settings.wheel ? `<div class="card"><h3>🎰 Roue de la chance</h3><p class="mt muted">Fin des manches 1 et 2 : l’équipe menée tire le levier (1 relance) et gagne un bonus pour la manche suivante. Le trésor (777) donne 3 bonus d’un coup.</p></div>` : ''}

      <hr class="rules-sep">
      <h2 class="rules-h">⏱️ Contre la montre <small>(coopératif)</small></h2>
      <p>Une seule équipe contre le chrono. Un joueur fait deviner, les autres devinent ensemble, et on change de joueur à chaque tour. Le score est le temps total : plus il est court, mieux c’est.</p>
      <div class="card tilt-l"><h3>${ROUND_RULES[1].emoji} Manche 1 · ${ROUND_RULES[1].name}</h3><p class="mt muted">Des mots toujours neufs. Un mot passé ou non trouvé à la fin du chrono est perdu. Fin de la manche à ${tg[0]} mots trouvés.</p>${noCheat}</div>
      <div class="card tilt-r"><h3>${ROUND_RULES[2].emoji} Manche 2 · ${ROUND_RULES[2].name}</h3><p class="mt muted">On reprend tous les mots trouvés en manche 1. Fin de la manche à ${tg[1]} mots trouvés.</p></div>
      <div class="card tilt-l"><h3>${ROUND_RULES[3].emoji} Manche 3 · ${ROUND_RULES[3].name}</h3><p class="mt muted">On reprend tous les mots trouvés en manche 2. Fin de la partie à ${tg[2]} mots trouvés.</p></div>
      <p>Classement par nombre de mots (20, 40 ou 60) et par 2 joueurs ou 3 et +. Seules les parties avec un chrono de 60 s et moins de mots à chaque manche comptent.</p>
    </div>`;
}

/* ----- Game ----- */
function renderGame() {
  const c = isClm();
  ({ slot: renderSlot, trap: renderTrap, ready: c ? renderClmReady : renderReady, playing: () => renderPlay(false), turnEnd: renderTurnEnd, roundEnd: c ? renderClmRoundEnd : renderRoundEnd, clmOver: renderClmOver, gameEnd: c ? renderClmEnd : renderGameEnd })[game.phase]();
}

function renderReady() {
  const t = T()[game.team]; const r = ROUND_RULES[game.round];
  const dur = turnDuration(game.team);
  const carry = game.carry != null && game.carryTeam === game.team;
  if (fun('challenge') && !game.nextChallenge) { game.nextChallenge = pickChallenge(); saveGame(); }
  const cu = !carry ? catchupFor(game.team) : 0;
  app.innerHTML = `
    <div class="spread">
      <button class="icon-btn" data-go="home" aria-label="Accueil">${ICON.home}</button>
      <button class="btn small white" data-act="switch-team">Passer mon tour ⇄</button>
    </div>
    <div class="ready">
      <span class="round-tag">Manche ${game.round} / 3 · ${plural(game.pile.length, 'mot')} restant${game.pile.length > 1 ? 's' : ''}</span>
      ${avatar(t, 'lg')}
      <h1>${esc(t.name)}</h1>
      <div class="card rule-card tilt-r"><div class="big-emoji">${r.emoji}</div><h3>${r.name}</h3><p class="muted mt">${r.text}</p></div>
      ${rulesBlock(activeRules(game.team))}
      ${nostraActive() ? (() => { const pq = nostraQueue(); return `<div class="card nostra"><h3>🔮 Nostradamus</h3><p class="small muted">Vos ${Math.min(NOSTRA_N, pq.q.length)} prochains mots. Écartez ceux qui vous font peur : ils passent en fin de pile.</p>
        <div class="nl">${pq.q.slice(0, NOSTRA_N).map(i => `<div class="nw"><span>${esc(splitWord(game.words[i].w)[0])}</span><button class="chip small-chip" data-nostra="${i}">Écarter</button></div>`).join('')}</div>
        ${pq.out ? `<p class="small muted">${plural(pq.out, 'mot')} écarté${pq.out > 1 ? 's' : ''}.</p>` : ''}</div>`; })() : ''}
      <p class="muted">${carry ? `Temps restant + ${GS().carryBonus} s : <b>${dur} s</b>` : `Chrono : <b>${dur} s</b>`}${!carry && t.timeHandicap ? ` (handicap −${t.timeHandicap} s)` : ''}${cu ? ` (rattrapage +${cu} s)` : ''}${wbHas('time10', game.team) ? ' (bonus +10 s)' : ''}${wbHas('sabotage', 1 - game.team) ? ' (sabotage −5 s)' : ''}</p>
    </div>
    <button class="btn big block tomato" data-act="start-turn">Commencer</button>`;
}

function renderPlay(animate) {
  const g = game, tr = g.turn, t = who(tr.team);
  const i = currentIdx(); const item = g.words[i] || { w: '…', c: '' };
  const [main, vo] = splitWord(item.w);
  if (isClm() && g.round === 1 && tr.running && g.words[i]) markSeen(item.w);
  const passDisabled = (!isClm() && g.round === 1 && !g.settings.allowPassR1) || passesLeft() === 0 || remainingMs() < PASS_LOCK_MS;
  const gk = goldKind(i, tr.team); const isGold = !!gk;
  const left = passesLeft(); const cost = passCostNow();
  app.innerHTML = `
    <div class="play">
      <div class="play-top">
        <button class="icon-btn" data-act="undo" ${tr.log.length ? '' : 'disabled'} aria-label="Annuler">${ICON.undo}</button>
        <span class="team-pill"><span class="dot" style="background:${t.color}">${t.emoji}</span>${esc(t.name)}</span>
        <button class="icon-btn" data-act="pause" aria-label="Pause">${tr.running ? ICON.pause : ICON.play}</button>
      </div>
      ${(() => { const rs = activeRules(tr.team, tr).filter(x => x[3] !== 'challenge'); return rs.length ? `<div class="badges">${rs.map(([e, t]) => { const c = (t.match(/(\d+\/\d+)$/) || [])[1]; return `<button class="badge-r${c ? ' cnt' : ''}" data-act="tip" data-msg="${esc(e + ' ' + t)}">${e}${c ? `<small>${c}</small>` : ''}</button>`; }).join('')}</div>` : ''; })()}
      <div class="word-card ${animate ? 'pop' : ''} ${isGold && tr.running ? 'gold' : ''}">
        ${tr.running ? `${isGold ? `<div class="jackpot ${gk === 'bonus' ? 'loser' : gk}"><div class="jp-title">${gk === 'loser' ? '💸 Jackpot loser' : gk === 'bonus' ? '🎰 Jackpot bonus' : '⭐ Jackpot'}</div><div class="jp-pts"><span class="hg">⏳</span><b id="jp">${jackpotNow()}</b> pts</div><div class="jp-bar"><span id="jpbar" style="width:${jackpotFrac() * 100}%"></span></div></div>` : ''}<div class="word${main.length > 16 ? ' long' : ''}" style="--n:${Math.max(...main.split(/[\s-]+/).map(x => x.length))}">${esc(main)}</div>${vo ? `<div class="vo">(${esc(vo)})</div>` : ''}<div class="cat">${esc(item.c)}</div>`
          : `<div class="word">En pause</div><div class="vo">Touche le chrono pour reprendre</div>`}
      </div>
      <div class="timer-wrap"><button class="timer" data-act="pause" id="timer"></button></div>
      <div class="progress-mini center">Manche ${g.round} · ${isClm() ? `${foundR()} / ${g.targets[g.round - 1]} trouvés` : `${plural(g.pile.length, 'mot')} restant${g.pile.length > 1 ? 's' : ''}`} · +${tr.log.filter(a => a.s === 'ok').length} ce tour${tr.challenge ? ` · 🎯 ${esc(tr.challenge)}` : ''}</div>
      <div class="play-actions">
        <button class="btn white" data-act="pass" ${passDisabled || !tr.running ? 'disabled' : ''}><span class="pass-l">Passer${(cost || left !== Infinity) ? `<small class="cost">${[cost ? `−${cost} s` : '', left !== Infinity ? `${left} restante${left > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')}</small>` : ''}</span></button>
        <button class="btn mint" data-act="validate" ${tr.running ? '' : 'disabled'}>Validé ✓</button>
      </div>
      ${tr.thief != null ? `<button class="btn small white block steal" data-act="steal" ${tr.running ? '' : 'disabled'}>🙈 Trouvé par ${esc(T()[tr.thief].emoji + ' ' + T()[tr.thief].name)}</button>` : ''}
      <div style="display:none">
      </div>
    </div>`;
  if (isGold && tr.running && tr.burstAt !== tr.cardAt) { tr.burstAt = tr.cardAt; goldBurst(); }
  updateTimer();
}
// Jackpot trouvé : fanfare, bannière dorée et confettis plein écran.
function jackpotParty(gk, pts) {
  sfx.jackpot(); flash('sun'); vibrate([90, 50, 90, 50, 260]);
  bigBanner(`${gk === 'loser' ? '💸' : gk === 'bonus' ? '🎰' : '🎉'} JACKPOT !<small>+${pts} point${pts > 1 ? 's' : ''}</small>`, 'jackpot');
  const c = document.createElement('div'); c.className = 'jp-conf';
  const cols = ['#FFC23D', '#FF5B3A', '#2BB39A', '#3D8BFF', '#8E5BE8', '#FF8FB1'];
  c.innerHTML = Array.from({ length: 80 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${cols[k % cols.length]};animation-delay:${Math.random() * 0.5}s;animation-duration:${1.6 + Math.random() * 0.9}s;--r:${Math.random() * 720 - 360}deg"></i>`).join('');
  document.body.appendChild(c); setTimeout(() => c.remove(), 3200);
}
function goldBurst() {
  sfx.gold(); flash('sun');
  const b = document.createElement('div'); b.className = 'burst';
  b.innerHTML = Array.from({ length: 14 }, (_, k) => `<i style="--a:${k * 360 / 14}deg;--d:${110 + (k % 3) * 40}px">${k % 2 ? '✨' : '⭐'}</i>`).join('');
  document.querySelector('.word-card')?.appendChild(b); setTimeout(() => b.remove(), 1100);
}
function updateTimer() {
  const el = document.getElementById('timer'); if (!el || !game.turn) return;
  const ms = remainingMs(); const s = Math.ceil(ms / 1000);
  const frac = Math.max(0, Math.min(1, ms / (game.turn.dur * 1000)));
  const C = 2 * Math.PI * 82;
  const jp = document.getElementById('jp');
  const pb = document.querySelector('[data-act=pass]');
  if (pb && game.turn.running && !pb.disabled && remainingMs() < PASS_LOCK_MS) pb.disabled = true;
  if (jp && game.turn.running && game.turn.cardAt - remainingMs() >= JACKPOT_LIFE) {
    const i = currentIdx(); if (!burnJackpot(i, game.turn.team)) game.expired = [...asArr(game.expired), i]; saveGame(); toast('⌛ Trop tard : ce n’est plus un jackpot'); renderPlay(false); return;
  }
  if (jp && game.turn.running) { const v = String(jackpotNow()); if (jp.textContent !== v) { jp.textContent = v; jp.classList.remove('drop'); void jp.offsetWidth; jp.classList.add('drop'); if (v !== '1') sfx.tickDown(); } const bar = document.getElementById('jpbar'); if (bar) bar.style.width = (jackpotFrac() * 100) + '%'; }
  el.className = 'timer' + (!game.turn.running ? ' paused' : s <= GS().warnAt ? ' warn' : '');
  el.innerHTML = `<svg viewBox="0 0 172 172"><circle class="tr" cx="86" cy="86" r="82"/><circle cx="86" cy="86" r="82" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg>${s}${game.turn.running ? '' : '<span class="paused-label">PAUSE</span>'}`;
}

function renderTurnEnd() {
  const tr = game.turn, t = who(tr.team);
  const words = turnWords();
  const r = game.results[game.round];
  const got = words.filter(([i]) => r[i] === tr.team).reduce((n, [i]) => n + wordPts(game, game.round, i), 0) + (tr.challengeOk ? CHALLENGE_PTS : 0);
  const lock = Math.max(0, 1000 - (Date.now() - (tr.endedAt || 0)));
  app.innerHTML = `
    <div class="spread"><button class="icon-btn" data-go="home" aria-label="Accueil">${ICON.home}</button><span></span></div>
    <div class="center stack">
      <span class="round-tag">${tr.endedBy === 'cleared' ? 'Dernier mot trouvé !' : 'Temps écoulé !'}</span>
      ${avatar(t, 'lg')}
      <h2>${esc(t.name)} : ${got < 0 ? `−${-got}` : `+${got}`}</h2>
      ${isClm() ? `<p class="muted">Tour : ${Math.round((tr.used || 0) / 1000)} s · Temps total : <b>${fmtTime(clmElapsed())}</b></p>` : ''}
      <p class="muted">${words.filter(([i]) => r[i] === tr.team).length} mot${words.filter(([i]) => r[i] === tr.team).length > 1 ? 's' : ''} trouvé${words.filter(([i]) => r[i] === tr.team).length > 1 ? 's' : ''} sur ${words.length}</p>
    </div>
    ${tr.challenge ? `<div class="list-item mt"><span class="w">🎯 Défi : ${esc(tr.challenge)}<small>+5 points s’il a été tenu</small></span><button class="toggle ${tr.challengeOk ? 'ok' : 'ko'}" data-act="challenge">${tr.challengeOk ? 'Réussi ✓' : 'Raté'}</button></div>` : ''}
    ${words.length ? `<button class="btn block white mt" data-act="edit-words">✏️ ${ui.editWords ? 'Masquer les mots' : 'Modifier les mots'}</button>` : ''}
    ${!ui.editWords ? '' : `<p class="small muted mt center">Un mot trouvé sans avoir eu le temps de valider ? Corrige ici.</p>
    <div class="list mt">
      ${words.length ? words.map(([i]) => { const [m, vo] = splitWord(game.words[i].w); const ok = r[i] === tr.team; return `
        <div class="list-item"><span class="w">${(() => { const v = game.goldPts && game.goldPts[game.round] && game.goldPts[game.round][i]; return v == null || moved(game, game.round, i) ? '' : v < 0 ? `💣 ${v} · ` : `⭐ +${v} · `; })()}${esc(m)}${vo ? `<small>${esc(vo)}</small>` : ''}</span>
        <button class="toggle ${ok ? 'ok' : r[i] != null ? 'stolen' : 'ko'}" data-tw="${i}">${ok ? 'Trouvé ✓' : r[i] != null ? `Volé ${T()[r[i]].emoji}` : isClm() && game.round === 1 ? 'Perdu' : 'Pas trouvé'}</button></div>`; }).join('')
      : `<div class="empty">Aucun mot ce tour-ci.</div>`}
    </div>`}
    <div class="grow"></div>
    <div class="mt-l"></div>
    <button class="btn big block tomato" data-act="continue" ${lock ? 'disabled' : ''}>${game.noWords || (isClm() && game.round === 1 && !game.pile.length && !roundDone()) ? 'Continuer' : roundDone() ? (isClm() ? (game.round === 3 ? 'Fin de la partie' : 'Fin de la manche') : (game.round === 3 ? 'Fin de la partie' : 'Voir les scores')) : 'Au tour ' + esc(deNom(isClm() ? game.players[nextPlayer(tr.team)] : T()[1 - tr.team].name))}</button>`;
  if (lock) setTimeout(() => { const b = app.querySelector('[data-act=continue]'); if (b) b.disabled = false; }, lock);
}

function scoreboard() {
  const sc = [0, 1].map(i => totalScore(i));
  return `<div class="scoreboard">${T().map((t, i) => `
    <div class="card score-card ${sc[i] > sc[1 - i] ? 'lead' : ''}">
      ${avatar(t)}<h3>${esc(t.name)}</h3><div class="pts">${sc[i]}</div>
      <div class="sub">${[1, 2, 3].filter(r => r <= game.round).map(r => `M${r} : ${roundScore(r, i)}`).join(' · ')}${t.pointHandicap ? ` · −${t.pointHandicap}` : ''}</div>
    </div>`).join('')}</div>`;
}

function catchupPreview() {
  const a = totalScore(0), b = totalScore(1); const secs = Math.min(20, Math.floor(Math.abs(a - b) / 5) * 5);
  return secs ? `Rattrapage : ${esc(T()[a < b ? 0 : 1].name)} +${secs} s par tour.` : 'Pas de rattrapage (moins de 5 points d’écart).';
}
function renderRoundEnd() {
  const r = game.round; const res = game.results[r];
  const nextTeam = T()[game.team];
  app.innerHTML = `
    <div class="spread"><button class="icon-btn" data-go="home" aria-label="Accueil">${ICON.home}</button><span class="round-tag">Fin de la manche ${r}</span><span style="width:44px"></span></div>
    <div class="mt">${scoreboard()}</div>
    <div class="mt"><button class="btn block white" data-act="toggle-edit">${ui.edit ? 'Fermer la correction' : '✏️ Corriger les mots de la manche'}</button></div>
    ${ui.edit ? `<div class="list mt">${game.words.map((w, i) => { const [m] = splitWord(w.w); const v = res[i]; return `
      <div class="list-item"><span class="w">${esc(m)}</span>
        <span class="seg">
          ${T().map((t, ti) => `<button class="${v === ti ? 'on' : ''}" data-assign="${i}" data-to="${ti}" aria-label="${esc(t.name)}">${t.emoji}</button>`).join('')}
          <button class="${v == null ? 'on' : ''}" data-assign="${i}" data-to="none" aria-label="Personne">—</button>
        </span></div>`; }).join('')}</div>` : ''}
    <div class="grow"></div>
    <div class="mt-l"></div>
    ${r < 3 ? `<p class="center muted">Manche ${r + 1} : ${ROUND_RULES[r + 1].name}. ${game.carry != null && game.carryTeam === game.team ? `Main conservée par ${esc(nextTeam.name)} (${game.carry} s + ${GS().carryBonus} s).` : `${esc(nextTeam.name)} commence.`}${fun('catchup') ? ` ${catchupPreview()}` : ''}${GS().wheel && trailing() != null ? ` 🎰 ${esc(T()[trailing()].name)} vont tirer le levier de la Roue de la chance.` : ''}</p><div class="mt"></div>` : ''}
    <button class="btn big block tomato" data-act="next-round">${r < 3 ? 'Manche suivante' : 'Stats de la partie'}</button>`;
}

function renderGameEnd() {
  const sc = [0, 1].map(i => totalScore(i));
  const win = sc[0] === sc[1] ? -1 : sc[0] > sc[1] ? 0 : 1;
  app.innerHTML = `
    <div class="ready" style="flex:0;padding:20px 0">
      <span class="round-tag">Partie terminée</span>
      ${win < 0 ? `<div class="blobs"><span>${T()[0].emoji}</span><span>🤝</span><span>${T()[1].emoji}</span></div><h1>Égalité !</h1>`
        : `<span class="crown">👑</span>${avatar(T()[win], 'lg')}<h1>${esc(T()[win].name)} gagnent !</h1>`}
    </div>
    ${scoreboard()}
    <div class="card mt">
      <table class="rounds"><tr><th></th>${T().map(t => `<th>${t.emoji}</th>`).join('')}</tr>
      ${[1, 2, 3].map(r => `<tr><td>Manche ${r}</td>${[0, 1].map(i => `<td>${roundScore(r, i)}</td>`).join('')}</tr>`).join('')}
      ${T().some(t => t.pointHandicap) ? `<tr><td>Handicap</td>${T().map(t => `<td>${t.pointHandicap ? '−' + t.pointHandicap : 0}</td>`).join('')}</tr>` : ''}
      <tr><td><b>Total</b></td>${sc.map(s => `<td><b>${s}</b></td>`).join('')}</tr></table>
    </div>
    ${(() => { const st = computeStats(game); return st.length ? `<div class="section-title">Les stats</div><div class="stats">${st.map(([e, t, v]) => `<div class="stat"><span class="se">${e}</span><div><div class="st">${t}</div><div class="sv">${v}</div></div></div>`).join('')}</div>` : ''; })()}
    <div class="grow"></div>
    <div class="stack mt-l">
      <button class="btn big block tomato" data-act="replay">Rejouer</button>
      <button class="btn block white" data-act="quit">Accueil</button>
    </div>`;
}

/* ----- Contre la montre : écrans ----- */
function bestLine(cfg, group) {
  const top = scoresFor(cfg, group)[0];
  return top ? `<div class="best"><span class="bt">${fmtTime(top.time)}</span><span class="small muted">${esc(top.players)} · ${new Date(top.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>`
    : `<p class="small muted">Pas encore de score avec ces réglages.</p>`;
}
function renderClmSetup() {
  const c = settings.clm; const tg = clmTargets(); const ok = clmEligible();
  // Carte du classement grisée hors classement ; petite animation seulement quand l'état change.
  const flip = ui.clmOk != null && ui.clmOk !== ok; ui.clmOk = ok;
  const shown = c.group === '2' ? c.players.slice(0, 2) : c.players;
  app.innerHTML = `
    ${topbar('Contre la montre', 'home')}
    <p class="small muted">Mode coopératif · une seule équipe contre le chrono. Un joueur fait deviner, les autres devinent ensemble. Les mots ne reviennent jamais d’une partie à l’autre.</p>
    <div class="section-title">Joueurs</div>
    <div class="chips">${['2', '3+'].map(g => `<button class="chip ${c.group === g ? 'on' : ''}" data-clm-group="${g}">${groupLabel(g)}</button>`).join('')}</div>
    <div class="players mt">${shown.map((n, i) => `
      <div class="player-row"><button class="dot" data-act="reroll-player" data-i="${i}" aria-label="Changer d’emoji" style="background:${PLAYER_COLORS[i % 8]}">${playerEmoji(i)}</button>
        <input class="field" data-player="${i}" value="${esc(n)}" placeholder="Joueur ${i + 1}" maxlength="20">
        ${c.group === '3+' && i >= 3 ? `<button class="icon-btn sm" data-rm-player="${i}" aria-label="Retirer">✕</button>` : ''}</div>`).join('')}
    </div>
    ${c.group === '3+' ? `<button class="btn small white mt" data-act="add-player">＋ Ajouter un joueur</button>` : ''}

    <div class="section-title">Meilleur score</div>
    <div class="card tight score-card ${ok ? '' : 'off'} ${flip ? 'flip' : ''}">
      <div class="sc-in">
        <div class="small muted" style="padding-top:8px">${c.base} mots · ${groupLabel(c.group)}</div>
        ${bestLine(cfgLabel(clmTargets({ base: c.base, decreasing: true })), c.group)}
        ${ok ? '' : '<p class="small muted sc-no"><i>Non éligible au classement</i></p>'}
      </div>
      <button class="link" data-go="board" style="margin-bottom:10px">Voir le classement</button>
    </div>

    <div class="section-title">Nombre de mots</div>
    ${chipGroup('clm.base', CLM_BASES, '')}
    <div class="card tight mt">${swRow('clm.decreasing', 'Moins de mots à chaque manche', `${clmStep(c.base)} mots de moins par manche`)}</div>
    <p class="small muted mt">Manche 1 : ${tg[0]} mots à trouver · Manche 2 : ${tg[1]} · Manche 3 : ${tg[2]}</p>${c.decreasing ? '' : '<p class="small warn-t"><i>Non éligible au classement</i></p>'}

    <div class="section-title">Chrono par tour</div>
    ${chipGroup('clm.timer', [30, 60, 90], ' s', 5, 600)}
    ${c.timer === CLM_TIMER ? '' : '<p class="small warn-t mt"><i>Non éligible au classement</i></p>'}

    ${catBlock()}
    <div class="mt-l"></div>
    <button class="btn big block tomato" data-act="start-clm" ${buildPool().length < CLM_MIN ? 'disabled' : ''}>C’est parti !</button>
    <p class="small center mt clm-min ${buildPool().length < CLM_MIN ? 'warn' : 'muted'}"><i>${CLM_MIN} mots minimum${buildPool().length < CLM_MIN ? ` (${buildPool().length} sélectionnés)` : ''}</i></p>`;
}
function renderBoard() {
  const bw = ui.bw || settings.clm.base, bg = ui.bg2 || settings.clm.group;
  const list = scoresFor(cfgLabel(clmTargets({ base: bw, decreasing: true })), bg);
  const fmt = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  app.innerHTML = `
    ${topbar('Classement', 'clmSetup')}
    <div class="seg-row"><div class="seg2">${CLM_BASES.map(n => `<button class="${bw === n ? 'on' : ''}" data-bw="${n}">${n} mots</button>`).join('')}</div></div>
    <div class="seg-row mt"><div class="seg2">${['2', '3+'].map(g => `<button class="${bg === g ? 'on' : ''}" data-bg2="${g}">${g === '2' ? '2 joueurs' : '3 joueurs +'}</button>`).join('')}</div></div>
    <div class="card board mt">
      ${list.length ? list.slice(0, 30).map((x, k) => `<div class="b-row ${k < 3 ? 'top' : ''}"><span class="rank">${k < 3 ? ['🥇', '🥈', '🥉'][k] : k + 1}</span><span class="b-who">${esc(x.players)}<small>${fmt(x.date)}</small></span><span class="b-time">${fmtTime(x.time)}</span></div>`).join('')
      : `<div class="empty">Pas encore de score dans cette catégorie.</div>`}
    </div>
    <p class="small muted mt center">${PUBLIC ? 'Scores de ce téléphone.' : RECORDS_URL ? 'Classement partagé en ligne.' : 'Scores de ce téléphone (classement en ligne pas encore branché).'}</p>
    ${PUBLIC ? '' : '<button class="btn small white mt" data-act="board-sync">Actualiser</button>'}`;
}
function renderClmReady() {
  const p = who(game.team); const r = ROUND_RULES[game.round];
  const dur = turnDuration(game.team);
  const carry = game.carry != null && game.carryTeam === game.team;
  const prog = `${foundR()} / ${game.targets[game.round - 1]} trouvés`;
  app.innerHTML = `
    <div class="spread">
      <button class="icon-btn" data-go="home" aria-label="Accueil">${ICON.home}</button>
      <button class="btn small white" data-act="switch-team">Passer mon tour ⇄</button>
    </div>
    <div class="ready">
      <span class="round-tag">Manche ${game.round} / 3 · ${prog}</span>
      ${avatar(p, 'lg')}
      <h1>À toi, ${esc(p.name)} !</h1>
      <p class="muted" style="margin-top:-10px">${game.players.length > 2 ? 'Les autres devinent.' : `${esc(game.players[nextPlayer(game.team)])} devine.`}</p>
      <div class="card rule-card tilt-r"><div class="big-emoji">${r.emoji}</div><h3>${r.name}</h3><p class="muted mt">${r.text}${game.round === 1 ? ' Un mot passé ou non trouvé est perdu.' : ''}</p></div>
      <p class="muted">${carry ? `Temps restant : <b>${dur} s</b>` : `Chrono : <b>${dur} s</b>`} · Temps total : <b>${fmtTime(clmElapsed())}</b></p>
    </div>
    <button class="btn big block tomato" data-act="start-turn">Commencer</button>`;
}
function renderClmRoundEnd() {
  const r = game.round; const n = foundR(r);
  const nextP = who(game.team);
  app.innerHTML = `
    <div class="spread"><button class="icon-btn" data-go="home" aria-label="Accueil">${ICON.home}</button><span class="round-tag">Fin de la manche ${r}</span><span style="width:44px"></span></div>
    <div class="ready">
      <div class="card center"><div class="small muted">Manche ${r} · ${plural(n, 'mot')}</div><div class="big-time">${fmtTime(game.time[r] / 1000)}</div><div class="small muted">Temps total : <b>${fmtTime(clmElapsed())}</b></div></div>
      ${r < 3 ? `<p class="center muted">Manche ${r + 1} : ${ROUND_RULES[r + 1].name} : trouvez ${game.targets[r]} mots parmi les ${n} de cette manche.<br>${game.carry != null && game.carryTeam === game.team ? `${esc(nextP.name)} garde la main (${game.carry} s).` : `${esc(nextP.name)} commence.`}</p>` : ''}
    </div>
    <button class="btn big block tomato" data-act="next-round">${r < 3 ? 'Manche suivante' : 'Stats de la partie'}</button>`;
}
function renderClmOver() {
  const tg = game.targets[0], n = found1();
  const lost = (game.ev || []).filter(e => e.r === 1 && (e.s === 'pass' || e.s === 'timeout')).length;
  app.innerHTML = `
    <div class="spread"><button class="icon-btn" data-act="quit" aria-label="Accueil">${ICON.home}</button><span class="round-tag">Manche 1 · ${ROUND_RULES[1].name}</span><span style="width:44px"></span></div>
    <div class="clm-over">
      <div class="emo">🏺</div><h1>Plus de mots neufs !</h1>
      <p class="muted center">Les catégories cochées sont épuisées avant les ${tg} mots de la manche 1.</p>
      <div class="card"><div class="spread" style="margin:0"><b>Mots trouvés</b><b>${n} / ${tg}</b></div><div class="bar"><i style="width:${Math.round(100 * n / tg)}%"></i></div>
        <div class="kv mt">Temps joué<span>${fmtTime(clmElapsed())}</span></div><div class="kv">Mots perdus (passés ou non trouvés)<span>${lost}</span></div><div class="kv">Tours<span>${game.turns}</span></div></div>
      <p class="small muted center"><i>Partie non comptée au classement</i></p>
    </div>
    <div class="grow"></div>
    <div class="stack mt-l"><button class="btn big block mint" data-act="over-cats">Ajouter des catégories</button><button class="btn block white" data-act="quit">Accueil</button></div>`;
}
function renderClmEnd() {
  const tot = Math.round(clmElapsed()); const cfg = cfgLabel(game.targets);
  const same = scoresFor(cfg, game.group); const rank = same.findIndex(x => x.id === 'g' + game.id) + 1;
  app.innerHTML = `
    <div class="ready" style="flex:0;padding:20px 0">
      <span class="round-tag">Partie terminée</span>
      ${rank === 1 && game.elig !== false ? '<span class="crown">🏆</span>' : ''}
      <div class="big-time">${fmtTime(tot)}</div>
      <p class="muted">${game.elig === false ? '<i>Non éligible au classement</i>' : rank === 1 ? (same.length > 1 ? 'Nouveau record !' : 'Premier score pour ces réglages !') : `${rank}e sur ${same.length}`} · ${esc(cfg)} mots · ${groupLabel(game.group)}</p>
    </div>
    <div class="card">
      <table class="rounds"><tr><th></th><th>Temps</th><th>Mots</th></tr>
      ${[1, 2, 3].map(r => `<tr><td>${ROUND_RULES[r].emoji} Manche ${r}</td><td>${fmtTime(game.time[r] / 1000)}</td><td>${foundR(r)}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td><b>${fmtTime(tot)}</b></td><td>${game.turns} tours</td></tr></table>
    </div>
    ${(() => { const st = computeStats(game); return st.length ? `<div class="section-title">Les stats</div><div class="stats">${st.map(([e, t, v]) => `<div class="stat"><span class="se">${e}</span><div><div class="st">${t}</div><div class="sv">${v}</div></div></div>`).join('')}</div>` : ''; })()}
    <p class="small muted center mt">${game.elig === false ? '' : PUBLIC ? 'Score gardé sur ce téléphone.' : RECORDS_URL ? 'Score envoyé au classement en ligne.' : 'Score gardé sur ce téléphone (classement en ligne pas encore activé).'}</p>
    <div class="grow"></div>
    <div class="stack mt-l">
      <button class="btn big block tomato" data-act="replay">Rejouer</button>
      <div class="row"><button class="btn block white" data-go="board">Classement</button><button class="btn block white" data-act="quit">Accueil</button></div>
    </div>`;
}

/* ================= Events ================= */
/* Glisser pour cocher plusieurs catégories : appui de 0,2 s sur une ligne puis on glisse
   (au doigt), ou clic maintenu + glisser (souris). Un glissement rapide fait défiler la page. */
let drag = null, suppressClick = 0;
// Quitter un champ en touchant un bouton : on attend la fin du toucher pour redessiner, sinon le bouton est remplacé et le toucher perdu.
let mouseHeld = false, renderAfter = null;
document.addEventListener('mousedown', () => { mouseHeld = true; }, true);
document.addEventListener('mouseup', () => { mouseHeld = false; if (renderAfter) setTimeout(() => { if (renderAfter === view) render(); renderAfter = null; }, 0); }, true);
const renderWhenFree = () => { if (mouseHeld) renderAfter = view; else render(); };
function dragApply(tb) {
  if (!tb || tb.dataset.dd) return; tb.dataset.dd = '1';
  const id = tb.dataset.cat; const has = settings.cats.includes(id);
  if (drag.mode && !has) settings.cats.push(id);
  if (!drag.mode && has) settings.cats = settings.cats.filter(x => x !== id);
  tb.classList.toggle('on', drag.mode); tb.classList.remove('bump'); void tb.offsetWidth; tb.classList.add('bump');
}
function dragArm() { if (!drag || drag.armed) return; drag.armed = true; drag.mode = !drag.start.classList.contains('on'); dragApply(drag.start); vibrate(15); }
function dragMove(x, y) {
  if (!drag) return;
  if (!drag.armed) {
    if (Math.hypot(x - drag.x, y - drag.y) > 8) { if (drag.mouse) dragArm(); else { clearTimeout(drag.timer); drag = null; return; } }
    else return;
  }
  dragApply(document.elementFromPoint(x, y)?.closest('.tb[data-cat]'));
}
function dragEnd() {
  if (!drag) return; clearTimeout(drag.timer);
  if (drag.armed) { suppressClick = Date.now(); saveSettings(); app.querySelectorAll('.tb[data-dd]').forEach(t => delete t.dataset.dd); render(); }
  drag = null;
}
/* Panneau catégories : glisser vers le bas (poignée ou en-tête, ou liste en haut de défilement) pour fermer. */
let sheetDrag = null;
document.addEventListener('touchstart', e => {
  const inEl = e.target.closest('.cs-in'); if (!inEl || e.target.closest('button:not(.tb)')) return;
  const body = inEl.querySelector('.cs-body');
  const onTop = e.target.closest('.cs-grab, .cs-head');
  if (!onTop && !(e.target.closest('.cs-body') && body.scrollTop <= 0)) return;
  sheetDrag = { y0: e.touches[0].clientY, dy: 0, el: inEl, head: !!onTop, live: false };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!sheetDrag) return;
  const dy = e.touches[0].clientY - sheetDrag.y0;
  if (!sheetDrag.live) {
    if (drag && drag.armed) { sheetDrag = null; return; }
    if (dy > 12) { sheetDrag.live = true; sheetDrag.el.style.transition = 'none'; } else if (dy < -6) { sheetDrag = null; return; } else return;
  }
  sheetDrag.dy = Math.max(0, dy); sheetDrag.el.style.transform = `translateY(${sheetDrag.dy}px)`;
  if (e.cancelable) e.preventDefault();
}, { passive: false });
document.addEventListener('touchend', () => {
  if (!sheetDrag) return; const d = sheetDrag; sheetDrag = null; if (!d.live) return;
  suppressClick = Date.now();
  d.el.style.transition = 'transform .22s ease-out';
  if (d.dy > 110) { d.el.style.transform = 'translateY(100%)'; setTimeout(() => { if (history.state && history.state.sheet) history.back(); else { ui.catsOpen = false; render(); } }, 200); }
  else d.el.style.transform = '';
});
app.addEventListener('pointerdown', e => {
  const tb = e.target.closest('.tb[data-cat]'); if (!tb || e.button > 0) return; // pas dans « Mes catégories », où un appui long doit ouvrir la catégorie
  drag = { start: tb, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse', armed: false };
  if (!drag.mouse) drag.timer = setTimeout(dragArm, 200);
});
app.addEventListener('pointermove', e => { if (drag && drag.mouse) dragMove(e.clientX, e.clientY); });
document.addEventListener('touchmove', e => { if (!drag) return; const t = e.touches[0]; if (drag.armed) e.preventDefault(); dragMove(t.clientX, t.clientY); }, { passive: false });
['pointerup', 'touchend', 'touchcancel'].forEach(ev => document.addEventListener(ev, dragEnd));
document.addEventListener('pointercancel', () => { if (drag && !drag.armed) { clearTimeout(drag.timer); drag = null; } });
app.addEventListener('contextmenu', e => { if (e.target.closest('.tb')) e.preventDefault(); });


// Navigation : chaque écran est une entrée d'historique, pour que le bouton retour du téléphone revienne à l'écran précédent
const turnRunning = () => !!(game && game.phase === 'playing' && game.turn && game.turn.running);
function goTo(to, push) {
  cancelCountdown(); hideUndo();
  if (view === 'game' && to !== 'game' && turnRunning()) togglePause();
  if (view === 'catEdit' && commitCat()) toast('Catégorie enregistrée');
  view = to; ui = {};
  if (push) { try { history.pushState({ view: to, sb: settingsBack }, ''); } catch (e) {} }
  render(); window.scrollTo(0, 0);
}
window.addEventListener('popstate', e => {
  const st = e.state || { view: 'home' };
  if (ui.catsOpen && st.view === view) { ui.catsOpen = false; render(); return; }
  if (view === 'catEdit') { goTo('cats', true); return; } // l'éditeur n'a pas d'entrée d'historique : retour à la liste
  if (view === 'game' && st.view !== 'home') { try { history.replaceState({ view: 'home', sb: 'home' }, ''); } catch (err) {} goTo('home', false); return; } // retour depuis une partie = accueil
  if (st.sb) settingsBack = st.sb;
  goTo(st.view || 'home', false);
});
try { history.replaceState({ view: 'home', sb: 'home' }, ''); } catch (e) {}
app.addEventListener('click', e => {
  if (Date.now() - suppressClick < 400) return;
  const el = e.target.closest('button, [data-go]'); if (!el) return;
  renderAfter = null; // le bouton touché redessine lui-même
  const d = el.dataset;
  if (el.matches('.chip, .tb, .toggle, .gh, .btn')) bump = Object.entries(d).filter(([k]) => k !== 'armed').map(([k, v]) => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${CSS.escape(v)}"]`).join('') || null;
  if (d.go === 'settings') settingsBack = d.from || (['history', 'privacy', 'legal', 'changelog'].includes(view) ? settingsBack : view === 'settings' ? settingsBack : view || 'home');
  if (d.go) { goTo(d.go, true); return; }
  if (d.set) { setPath(settings, d.set, +d.val); saveSettings(); render(); return; }
  if (d.clmGroup) { settings.clm.group = d.clmGroup; while (d.clmGroup === '3+' && settings.clm.players.length < 3) settings.clm.players.push(''); saveSettings(); render(); return; }
  if (d.rmPlayer != null) { settings.clm.players.splice(+d.rmPlayer, 1); saveSettings(); render(); return; }
  if (d.bf != null) { ui.bf = d.bf; render(); return; }
  if (d.bg != null) { ui.bg = d.bg; render(); return; }
  if (d.bw != null) { ui.bw = +d.bw; render(); return; }
  if (d.bg2 != null) { ui.bg2 = d.bg2; render(); return; }
  if (d.grp != null) {
    const list = (catGroups().find(([g]) => g === d.grp) || [, []])[1].map(c => c.id);
    const allOn = list.every(id => settings.cats.includes(id));
    settings.cats = allOn ? settings.cats.filter(id => !list.includes(id)) : [...new Set([...settings.cats, ...list])];
    saveSettings(); render(); return;
  }
  if (d.cat) { const id = d.cat; settings.cats = settings.cats.includes(id) ? settings.cats.filter(x => x !== id) : [...settings.cats, id]; saveSettings(); render(); return; }
  if (d.editCat && !el.dataset.tapped) { el.dataset.tapped = '1'; el.classList.add('pressed'); setTimeout(() => el.click(), 130); return; }
  if (d.editCat) {
    const cc = custom.find(c => c.id === d.editCat), bc = baseCats().find(c => c.id === d.editCat);
    ui.cat = d.editCat === 'new' ? { isNew: true, id: 'c' + Date.now(), name: '', emoji: '✏️', words: [] } : cc ? { ...cc, words: cc.words.slice() } : { ...bc, base: true, words: bc.words.slice() };
    ui.wq = '';
    view = 'catEdit'; render(); return;
  }
  if (d.rmWord != null) {
    syncCatFields(); const cat = ui.cat, k = +d.rmWord, w = cat.words[k]; const row = el.closest('.wrow');
    const done = () => { if (ui.cat !== cat) return; cat.words.splice(k, 1); render();
      undoToast(`« ${w} » supprimé`, () => { if (ui.cat !== cat) return; syncCatFields(); cat.words.splice(Math.min(k, cat.words.length), 0, w); render(); app.querySelector(`[data-wi="${Math.min(k, cat.words.length - 1)}"]`)?.closest('.wrow')?.classList.add('w-in'); }); };
    if (row) { row.classList.add('w-out'); setTimeout(done, 170); } else done();
    return;
  }
  if (d.tw != null) { toggleTurnWord(+d.tw); return; }
  if (d.nostra != null) { nostraSkip(+d.nostra); return; }
  if (d.trap != null) { chooseTrap(+d.trap); return; }
  if (d.assign != null) {
    const i = +d.assign; const res = game.results[game.round];
    const o = ((game.orig = game.orig || {})[game.round] = game.orig[game.round] || {}); if (o[i] == null && res[i] != null) o[i] = res[i];
    if (d.to === 'none') delete res[i]; else res[i] = +d.to;
    saveGame(); render(); return;
  }
  switch (d.act) {
    case 'resume': goTo('game', true); if (game.phase === 'playing' && game.turn.running) startTick(); break;
    case 'reroll': {
      const i = +d.i; const other = settings.teams[1 - i];
      const cur = settings.teams[i];
      const options = ANIMALS.filter(a => a[1] !== other.emoji && a[1] !== cur.emoji);
      const a = options[Math.floor(Math.random() * options.length)];
      const wasDefault = ANIMALS.some(x => 'Les ' + x[0] === cur.name);
      cur.emoji = a[1]; if (wasDefault) cur.name = 'Les ' + a[0];
      saveSettings(); render(); break;
    }
    case 'cats-all': settings.cats = settings.cats.length ? [] : allCats().map(c => c.id); saveSettings(); render(); break;
    case 'start-game': if (buildPool().length >= settings.wordCount && okToReplace(el)) newGame(); break;
    case 'start-turn': countdown(); break;
    case 'switch-team': switchStartingTeam(); break;
    case 'validate': validate(); break;
    case 'steal': if (game.turn.thief != null) validate(game.turn.thief); break;
    case 'pass': pass(); break;
    case 'undo': undo(); break;
    case 'pause': togglePause(); break;
    case 'continue': continueAfterTurn(); break;
    case 'challenge': toggleChallenge(); break;
    case 'toggle-edit': ui.edit = !ui.edit; render(); break;
    case 'next-round': nextRound(); break;
    case 'replay': { const m = isClm(); stopTick(); game = null; saveGame(); goTo(m ? 'clmSetup' : 'setup', true); break; }
    case 'start-clm': if (buildPool().length >= CLM_MIN && okToReplace(el)) newClmGame(); break;
    case 'edit-words': ui.editWords = !ui.editWords; render(); break;
    case 'over-cats': stopTick(); game = null; saveGame(); goTo('clmSetup', true); ui.catsOpen = true; ui.sheetAnim = true; try { history.pushState({ view: 'clmSetup', sb: settingsBack, sheet: 1 }, ''); } catch (e) {} render(); break;
    case 'cats-open': ui.catsOpen = true; ui.sheetAnim = true; try { history.pushState({ view, sb: settingsBack, sheet: 1 }, ''); } catch (e) {} render(); break;
    case 'cats-close': if (history.state && history.state.sheet) history.back(); else { ui.catsOpen = false; render(); } break;
    case 'tip': toast(d.msg); break;
    case 'reroll-player': { const i = +el.dataset.i; const c = settings.clm; c.emojis = c.emojis || []; const used = new Set(clmPlayers().map((_, k) => playerEmoji(k))); const opts = PLAYER_POOL.filter(e => !used.has(e)); c.emojis[i] = opts[Math.floor(Math.random() * opts.length)]; saveSettings(); render(); break; }
    case 'add-player': settings.clm.players.push(''); saveSettings(); render(); break;
    case 'board-sync': el.textContent = 'Mise à jour…'; syncRecords().then(ok => { toast(ok ? 'Classement à jour' : 'Classement en ligne indisponible'); render(); }); break;
    case 'quit': quitGame(); break;
    case 'add-word': addWord(); break;
    case 'save-cat': commitCat(); toast('Catégorie enregistrée'); view = 'cats'; render(); break;
    case 'reset-cat': delete catEdits[ui.cat.id]; LS.set('catEdits', catEdits); toast('Liste d’origine rétablie'); view = 'cats'; render(); break;
    case 'delete-cat': {
      if (!confirmInline(el, 'Confirmer la suppression')) break;
      custom = custom.filter(x => x.id !== ui.cat.id); settings.cats = settings.cats.filter(x => x !== ui.cat.id);
      LS.set('custom', custom); saveSettings(); view = 'cats'; render(); break;
    }
    case 'clear-history': if (confirmInline(el, 'Toucher encore pour effacer')) { LS.set('history', []); render(); } break;
  }
});
// Une partie en cours n'est remplacée qu'après un second toucher
const okToReplace = el => !inProgress() || confirmInline(el, 'Effacer la partie en cours ?');
// Two-tap confirmation without native dialogs
function confirmInline(el, label) {
  if (el.dataset.armed) return true;
  el.dataset.armed = '1'; el.textContent = label; setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; render(); } }, 3000);
  return false;
}

app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-new-word]')) { e.preventDefault(); addWord(); } });
app.addEventListener('input', e => {
  if (e.target.matches('[data-wq]')) { ui.wq = e.target.value; const pos = e.target.selectionStart; syncCatFields(); render(); const s2 = app.querySelector('[data-wq]'); if (s2) { s2.focus(); s2.setSelectionRange(pos, pos); } }
});
app.addEventListener('change', e => {
  const el = e.target, d = el.dataset;
  if (d.teamName != null) { settings.teams[+d.teamName].name = el.value.trim() || settings.teams[+d.teamName].name; saveSettings(); }
  else if (d.th != null) { settings.teams[+d.th].timeHandicap = clampInt(el.value, 0, 120, 0); saveSettings(); }
  else if (d.ph != null) { settings.teams[+d.ph].pointHandicap = clampInt(el.value, 0, 200, 0); saveSettings(); }
  else if (d.num) { setPath(settings, d.num, clampInt(el.value, +d.min, +d.max, getPath(settings, d.num))); saveSettings(); renderWhenFree(); }
  else if (d.player != null) { settings.clm.players[+d.player] = el.value.trim(); saveSettings(); }
  else if (d.wi != null && ui.cat) { ui.cat.words[+d.wi] = el.value.trim(); }
  else if (d.opt) {
    const path = d.opt.split('.'); let o = settings; while (path.length > 1) o = o[path.shift()];
    o[path[0]] = el.checked; saveSettings(); render();
  }
});

// App Android (Capacitor) : le bouton retour suit l'historique des écrans, et un tour en cours se met en pause si l'app passe en arrière-plan
const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (turnRunning()) { keepAwake(true); updateTimer(); } return; }
  if (view === 'catEdit') commitCat();
  if (capApp) { cancelCountdown(); if (turnRunning()) togglePause(); }
});
window.addEventListener('pagehide', keepGame);
if (capApp) capApp.addListener('backButton', ({ canGoBack }) => {
  if (cd) { cancelCountdown(); return; } // pendant le 3-2-1 : on annule le départ
  if ((view === 'home' && !ui.catsOpen) || !canGoBack) { capApp.exitApp(); return; }
  history.back();
});

/* ================= Boot ================= */
if (game && Date.now() - (game.touched || game.started) > RESUME_MAX_MS) { game = null; LS.del('game'); }
if (game) {
  game.settings = migrateSettings(game.settings);
  game.golden = game.golden || {}; game.bonus = game.bonus || { 1: [0, 0], 2: [0, 0], 3: [0, 0] }; game.ev = game.ev || [];
}
// Migrate settings if categories changed
settings.cats = settings.cats.filter(id => allCats().some(c => c.id === id));
if (!settings.cats.length) settings.cats = baseCats().map(c => c.id);
if (game && game.phase === 'playing' && game.turn) {
  // App was closed mid-turn: resume paused with the time that was left
  if (game.turn.running) { game.turn.remaining = Math.max(1000, game.turn.remaining); game.turn.running = false; }
  keepGame();
}
if (game && game.phase !== 'gameEnd') view = 'home';
try { render(); } catch (err) { console.error(err); quitGame(); } // sauvegarde illisible après une mise à jour : on repart de l'accueil

syncSheet();
syncRecords(); pushRecords(); syncChallenges(); syncWheel();
// Pas de service worker dans l'app des stores : les fichiers sont déjà dans l'app.
if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname !== 'localhost') // site web : jeu hors ligne ; l'app Android (https://localhost) n'en a pas besoin
  navigator.serviceWorker.register('sw.js').catch(() => {});
