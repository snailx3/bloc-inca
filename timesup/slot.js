// Bandit manchot (« Roue de la chance ») : l'équipe menée tire le levier en fin de manche 1 et 2.
// Module autonome : il dessine la machine dans `root` et rend la main via opt.onDone(codes).

export const SLOT_BONUSES = [
  // [code, nom, emoji, effet, taille affichée (%), couleur, catégorie, vraie chance (%)]
  ['time10', '+10 s par tour', '⏰', 'Chaque tour de la manche suivante dure 10 secondes de plus.', 5.82, '#FF7A5C', 'Gros bonus', 4.75],
  ['pts15', '+15 points', '💰', '15 points ajoutés tout de suite au score.', 5.82, '#FF7A5C', 'Gros bonus', 4.75],
  ['double', 'Compte double', '🔥', 'Chaque mot trouvé vaut 2 points pendant la manche suivante.', 5.82, '#FF7A5C', 'Gros bonus', 4.75],
  ['nostra', 'Nostradamus', '🔮', 'Avant chaque tour de la manche suivante, l’équipe voit ses 10 prochains mots et peut en écarter.', 9.7, '#C9A0FF', 'Bonus moyen', 9.5],
  ['steal', 'Mise à nu', '🙈', 'Pendant les tours adverses de la manche suivante, l’équipe peut aussi répondre et marquer.', 9.7, '#C9A0FF', 'Bonus moyen', 9.5],
  ['sabotage', 'Sabotage', '🔧', 'L’équipe adverse a 5 secondes de moins par tour pendant la manche suivante.', 9.7, '#C9A0FF', 'Bonus moyen', 9.5],
  ['freepass', 'Passes gratuites', '🆓', 'Passer ne coûte aucune seconde pendant la manche suivante.', 16.81, '#7DB3FF', 'Petit bonus', 17.42],
  ['jackpot3', '2 jackpots', '💸', '2 mots de la manche suivante deviennent des jackpots (5 points qui fondent) pour cette équipe seulement.', 16.81, '#7DB3FF', 'Petit bonus', 17.42],
  ['trap', 'Mot piège', '💣', 'L’équipe choisit en secret 1 mot parmi 3 : s’il est trouvé par l’autre équipe à sa première sortie, elle perd 3 points.', 16.82, '#7DB3FF', 'Petit bonus', 17.41],
  ['treasure', 'Trésor', '💎', '3 bonus d’un coup : un petit, un moyen et un gros, tirés au hasard.', 3, '#F2B705', 'Trésor', 5],
];
const CATC = { 'Petit bonus': '#4B7BE5', 'Bonus moyen': '#8B5CF6', 'Gros bonus': '#E5484D' };
// Jauge à aiguille : 4 zones de 40/30/20/10 % de l'arc (petit, moyen, gros, trésor) ; l'aiguille s'arrête au milieu de la zone du bonus.
const LEVELS = [['Petit bonus', '#7DB3FF', 40], ['Bonus moyen', '#C9A0FF', 30], ['Gros bonus', '#FF7A5C', 20], ['Trésor', '#F2B705', 10]];
const ZONES = LEVELS.reduce((z, l) => { const a = z.length ? z[z.length - 1][1] : 0; z.push([a, a + l[2] * 1.8]); return z; }, []);
function gaugeHTML(cat) {
  const lv = Math.max(0, LEVELS.findIndex(l => l[0] === cat));
  const pt = a => { const r = Math.PI * (1 + a / 180); return `${(100 + 80 * Math.cos(r)).toFixed(1)} ${(100 + 80 * Math.sin(r)).toFixed(1)}`; };
  const arcs = LEVELS.map(([, c], k) => `<path d="M${pt(ZONES[k][0] + 1)} A80 80 0 0 1 ${pt(ZONES[k][1] - 1)}" stroke="${c}" stroke-width="22" fill="none"/>`).join('');
  return `<div class="gauge"><svg width="190" height="108" viewBox="0 0 200 112" aria-hidden="true"><path d="M20 100 A80 80 0 0 1 180 100" stroke="#2A1E16" stroke-width="27" fill="none"/>${arcs}
    <g class="needle" style="--a:${(ZONES[lv][0] + ZONES[lv][1]) / 2 - 90}deg"><line x1="100" y1="100" x2="100" y2="34" stroke="#2A1E16" stroke-width="5" stroke-linecap="round"/></g><circle cx="100" cy="100" r="9" fill="#2A1E16"/></svg>
    <div class="g-cap">${LEVELS[lv][0]}${lv === 3 ? ' !' : ''}</div></div>`;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const SEVEN_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="s7red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7A66"/><stop offset=".38" stop-color="#F01E2C"/><stop offset=".75" stop-color="#B30C1C"/><stop offset="1" stop-color="#7A0611"/></linearGradient>
<linearGradient id="s7gold" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#FFF8C4"/><stop offset=".3" stop-color="#FFD23F"/><stop offset=".65" stop-color="#E59A0C"/><stop offset="1" stop-color="#FFE27A"/></linearGradient>
<linearGradient id="s7gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<path id="s7p" d="M8 6 H96 V28 C78 46 62 76 58 114 H28 C32 80 46 54 64 34 H34 L30 46 H8 Z"/>
<clipPath id="s7clip"><use href="#s7p"/></clipPath>
<symbol id="s7" viewBox="-16 -10 130 138"><g transform="translate(14 0) skewX(-9)">
 <use href="#s7p" fill="none" stroke="#2A1E16" stroke-width="17" stroke-linejoin="round"/>
 <use href="#s7p" fill="none" stroke="url(#s7gold)" stroke-width="10" stroke-linejoin="round"/>
 <use href="#s7p" fill="url(#s7red)" stroke="#5A0610" stroke-width="1.5" stroke-linejoin="round"/>
 <g clip-path="url(#s7clip)"><path d="M0 0 H110 V22 C80 30 50 26 0 40 Z" fill="url(#s7gloss)"/><path d="M60 40 C52 60 46 84 44 114" stroke="#fff" stroke-opacity=".35" stroke-width="5" fill="none" stroke-linecap="round"/></g>
 <path d="M92 -4 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill="#fff"/>
</g></symbol></defs></svg>`;

// Trois bonus du trésor : un par catégorie, parmi les bonus autorisés.
export function treasureLoot(list) {
  return ['Petit bonus', 'Bonus moyen', 'Gros bonus'].map(cat => {
    const l = list.filter(s => s[6] === cat); return l.length ? l[Math.floor(Math.random() * l.length)] : null;
  }).filter(Boolean);
}

/* opt : { list (bonus autorisés, trésor compris), head (HTML du haut d'écran), sound, state ({res, used, loot}),
   onSave(state), onDone(codes) } */
export function mountSlot(root, opt) {
  const S = opt.list;
  const byCode = c => S.find(s => s[0] === c) || SLOT_BONUSES.find(s => s[0] === c);
  const st = opt.state || {}; // res : code tiré, used : relance utilisée, loot : codes du trésor
  root.innerHTML = `${SEVEN_DEFS}<div class="sl">
    ${opt.head}
    <div class="machine">
      <div class="cab" role="button" aria-label="Tirer le levier">
        <div class="marquee"><span class="mq">BONUS</span><div class="bulbs">${'<i></i>'.repeat(14)}</div></div>
        <div class="window"><div class="reel"><div class="strip"></div></div><div class="reel"><div class="strip"></div></div><div class="reel"><div class="strip"></div></div>
          <div class="payline"></div><div class="arrowL"></div><div class="arrowR"></div></div>
        <div class="cta">Tire le levier</div>
      </div>
      <div class="lever" aria-hidden="true"><div class="base"></div><div class="arm"></div></div>
    </div>
    <button class="sl-go">🎰 Lancer la machine</button>
    <div class="res"><div class="e"></div><h2></h2><p class="rd"></p><div class="gwrap"></div><div class="acts"><button class="again">🔄 Relancer le levier</button><button class="keep">Garder ce bonus</button></div><p class="rnote"></p></div>
    <div class="tz"><div class="tz-in">
      <div class="tz-tag">JACKPOT</div><h2>Trésor !</h2>
      <p class="tz-sub">Touche 2 fois le coffre ou secoue le téléphone</p>
      <div class="chest idle"><div class="rays"></div><div class="glow"></div><div class="lid"></div><div class="body"><i class="lock"></i></div></div>
      <div class="loot v"></div>
      <button class="again tz-go">C’est parti !</button>
    </div></div>
    <div class="conf"></div>
  </div>`;
  const $ = s => root.querySelector(s);
  const cab = $('.cab'), lever = $('.lever'), cta = $('.cta'), res = $('.res');
  const respinBtn = $('.res .again'), keepBtn = $('.res .keep'), rnote = $('.rnote');
  const tz = $('.tz'), chest = $('.chest'), loot = $('.loot'), tzSub = $('.tz-sub'), tzGo = $('.tz-go');
  const reels = [...root.querySelectorAll('.reel')];

  let actx = null;
  const tone = (f, d, v = .12, type = 'triangle') => {
    if (!opt.sound) return;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); const o = actx.createOscillator(), gn = actx.createGain(); o.frequency.value = f; o.type = type; gn.gain.value = v; gn.gain.exponentialRampToValueAtTime(.001, actx.currentTime + d); o.connect(gn).connect(actx.destination); o.start(); o.stop(actx.currentTime + d); } catch (e) {}
  };
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const vtot = S.reduce((n, s) => n + s[4], 0), rtot = S.reduce((n, s) => n + s[7], 0);
  const draw = () => { let r = Math.random() * vtot; for (const s of S) { r -= s[4]; if (r <= 0) return s; } return S[S.length - 1]; };
  const drawReal = () => { if (opt.force) { const f = S.find(x => x[0] === opt.force); opt.force = null; if (f) return f; } let r = Math.random() * rtot; for (const s of S) { r -= s[7]; if (r <= 0) return s; } return S[S.length - 1]; };
  const confetti = () => { const c = $('.conf'); const cols = S.map(x => x[5]); c.innerHTML = Array.from({ length: 60 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${cols[k % cols.length]};animation-delay:${Math.random() * .5}s"></i>`).join(''); setTimeout(() => { c.innerHTML = ''; }, 2600); };
  const H = 68;
  const tileHTML = s => s[0] === 'treasure' ? `<div class="tile"><span style="background:linear-gradient(135deg,#FFF0A8,#F2B705 45%,#B8860B)"><svg width="28" height="30"><use href="#s7"/></svg></span></div>` : `<div class="tile"><span style="background:${s[5]};font-size:24px">${esc(s[2])}</span></div>`;
  let cur = reels.map(() => [draw(), draw(), draw()]);
  if (st.res) { const w = byCode(st.res); cur = cur.map(c => [c[0], w, c[2]]); }
  reels.forEach((r, i) => { r.firstChild.innerHTML = cur[i].map(tileHTML).join(''); });

  let busy = false, done_ = false;
  const save = () => opt.onSave && opt.onSave({ res: st.res, used: !!st.used, loot: st.loot || null });
  const finish = codes => { if (done_) return; done_ = true; opt.onDone(codes); };

  function showRes(s, animate) {
    $('.res .e').textContent = s[2]; $('.res h2').textContent = s[1]; $('.res .rd').textContent = s[3];
    $('.res .gwrap').innerHTML = gaugeHTML(s[6]);
    respinBtn.style.display = st.used ? 'none' : '';
    keepBtn.textContent = st.used ? 'C’est parti !' : 'Garder ce bonus';
    rnote.textContent = st.used ? 'Relance utilisée : ce bonus est définitif.' : 'Une seule relance possible.';
    res.classList.remove('on'); void res.offsetWidth; res.classList.add('on');
    if (animate) [523, 659, 784, 1047].forEach((f, k) => setTimeout(() => tone(f, .25, .15), k * 90));
  }
  function spin() {
    if (busy || st.res && !st.respin) return; busy = true; st.respin = false;
    res.classList.remove('on'); cab.classList.remove('win');
    lever.classList.add('pull'); tone(180, .15, .2, 'sine'); vib(30); setTimeout(() => lever.classList.remove('pull'), 380);
    const bumpCab = c => { cab.classList.remove('bump', 'kick'); void cab.offsetWidth; cab.classList.add(c); };
    setTimeout(() => bumpCab('kick'), 160);
    cab.classList.add('spin'); cta.textContent = '…'; goBtn.classList.remove('on'); clearTimeout(goT);
    const win = drawReal(); let stopped = 0;
    // Résultat enregistré dès le tirage : fermer l'appli ne permet pas de retenter.
    st.res = win[0]; if (win[0] === 'treasure') { st.used = true; st.loot = treasureLoot(S).map(s => s[0]); } save();
    const durs = [2600, 3800, 5300]; // +2 s de suspense
    reels.forEach((r, i) => {
      const n = 40 + i * 16, mid = []; for (let k = 0; k < n; k++) mid.push(draw());
      const tiles = [draw(), draw(), win, draw(), ...mid, ...cur[i]];
      const strip = r.firstChild; strip.innerHTML = tiles.map(tileHTML).join('');
      const y0 = -(tiles.length - 3) * H, y1 = -H, dist = y1 - y0, wind = 16, tw = 170;
      const dur = durs[i], t0 = performance.now() + 230 + i * 70; let last = null;
      const OS = 18, ST = 300; // dépassement en px puis rebond amorti
      const ease = t => 1 - Math.pow(1 - t, i === 2 ? 5 : 3.2); // 3e rouleau : fin plus lente (suspense)
      const step = now => {
        const e = now - t0; let y;
        if (e < 0) y = y0;
        else if (e < tw) { const u = e / tw; y = y0 - wind * Math.sin(u * Math.PI / 2); }
        else if (e < tw + dur) { const t = (e - tw) / dur; y = (y0 - wind) + (dist + wind + OS) * ease(t); r.classList.toggle('fast', t < .5); }
        else { const u = Math.min(1, (e - tw - dur) / ST); y = y1 + OS * Math.pow(1 - u, 2) * Math.cos(u * Math.PI * 2.2); }
        strip.style.transform = `translateY(${y}px)`;
        const idx = Math.floor(-y / H); if (idx !== last) { last = idx; if (i === stopped && e > 0) tone(760 + i * 60, .025, .05); }
        if (e < tw + dur + ST) requestAnimationFrame(step);
        else {
          r.classList.remove('fast', 'stop'); void r.offsetWidth; r.classList.add('stop'); bumpCab('bump'); tone(200 + i * 80, .14, .2, 'sine'); vib(15);
          cur[i] = tiles.slice(1, 4); strip.innerHTML = cur[i].map(tileHTML).join(''); strip.style.transform = 'translateY(0)';
          strip.children[1].classList.add('hit', 'pop');
          if (++stopped === 3) setTimeout(() => landed(win), 180);
        }
      };
      requestAnimationFrame(step);
    });
  }
  function landed(s) {
    busy = false; cab.classList.remove('spin'); cab.classList.add('win'); cta.textContent = 'BONUS !';
    if (s[0] === 'treasure') { cta.textContent = '7 7 7 !'; vib([80, 60, 80, 60, 200]); setTimeout(openTreasure, 900); return; }
    confetti(); showRes(s, true); vib([60, 40, 60]);
  }
  const pull = () => { if (!res.classList.contains('on') && !tz.classList.contains('on')) spin(); };
  cab.addEventListener('click', pull); lever.addEventListener('click', pull);
  // Bouton de secours : apparaît sous la machine si personne n'a tiré le levier au bout de 5 s.
  const goBtn = $('.sl-go'); goBtn.addEventListener('click', e => { e.stopPropagation(); pull(); });
  const goT = st.res ? null : setTimeout(() => { if (!busy && !st.res) goBtn.classList.add('on'); }, 5000);
  respinBtn.addEventListener('click', e => { e.stopPropagation(); if (st.used || busy) return; st.used = true; st.respin = true; save(); res.classList.remove('on'); spin(); });
  keepBtn.addEventListener('click', () => finish([st.res]));

  // ---- Trésor ----
  let knocks = 0, tzOpen = false, lastShake = 0;
  function openTreasure(instant) {
    knocks = 0; tzOpen = false; chest.className = 'chest idle'; loot.classList.remove('on'); loot.innerHTML = ''; tzGo.classList.remove('on');
    tzSub.textContent = 'Touche 2 fois le coffre ou secoue le téléphone'; tz.classList.add('on');
    if (!instant) [784, 988, 1175, 1568].forEach((f, k) => setTimeout(() => tone(f, .3, .14), k * 110));
  }
  function showLoot(delay) {
    const got = (st.loot || []).map(byCode).filter(Boolean);
    setTimeout(() => {
      loot.innerHTML = got.map((s, k) => `<div class="lc" style="animation-delay:${k * .28}s"><span class="em" style="background:${s[5]}">${esc(s[2])}</span><b>${esc(s[1])}</b><span class="cb" style="background:${CATC[s[6]] || '#888'}">${esc(s[6])}</span><small>${esc(s[3])}</small></div>`).join('');
      loot.classList.add('on'); got.forEach((s, k) => setTimeout(() => tone(660 + k * 220, .2, .14), k * 280)); setTimeout(() => tzGo.classList.add('on'), 900);
    }, delay);
  }
  function knock() {
    if (tzOpen || !tz.classList.contains('on')) return;
    if (knocks === 0 && window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) DeviceMotionEvent.requestPermission().catch(() => {});
    knocks++;
    if (knocks === 1) { chest.className = 'chest cracked'; void chest.offsetWidth; chest.classList.add('knock'); tone(140, .18, .25, 'sine'); vib(40); tzSub.textContent = 'Encore une fois !'; return; }
    tzOpen = true; chest.className = 'chest open'; tone(220, .1, .2, 'sine'); vib([60, 40, 120]); [523, 659, 784, 1047, 1319].forEach((f, k) => setTimeout(() => tone(f, .35, .14), 80 + k * 80));
    const r = chest.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * .35;
    for (let k = 0; k < 34; k++) {
      const c = document.createElement('i'); c.className = 'sl-coin'; const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, d = 140 + Math.random() * 260;
      c.style.cssText = `left:${cx - 9}px;top:${cy - 9}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d + 120}px;animation-delay:${Math.random() * .25}s`;
      document.body.appendChild(c); setTimeout(() => c.remove(), 1700);
    }
    tzSub.textContent = 'Bonus pour la manche suivante';
    showLoot(650);
  }
  chest.addEventListener('click', knock);
  const onMotion = e => { if (!root.isConnected) { window.removeEventListener('devicemotion', onMotion); return; } const a = e.accelerationIncludingGravity; if (!a || !tz.classList.contains('on')) return; const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0); const now = Date.now(); if (m > 28 && now - lastShake > 450) { lastShake = now; knock(); } };
  window.addEventListener('devicemotion', onMotion);
  tzGo.addEventListener('click', () => finish(st.loot || []));

  // Reprise après fermeture de l'appli : on remontre le résultat déjà tiré.
  if (st.res && !st.respin) {
    if (st.res === 'treasure') { openTreasure(true); tzOpen = true; chest.className = 'chest open'; tzSub.textContent = 'Bonus pour la manche suivante'; showLoot(0); }
    else showRes(byCode(st.res), false);
  }
  return { spin, debugForce: c => { opt.force = c; } };
}
