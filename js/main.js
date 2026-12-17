// Further: the whole flow. Title, questions, meet her (scan), the healing map,
// opening scenes in her voice, first-person maze nights, the guided tour, shop, feedback.
import { SPECIES, PHOTOS, STOPS, LEVELS, ENDING, EARN, SHOP, HELP, SURVEY, UI } from './config.js';
import { clamp } from './util.js';
import { icon } from './icons.js';
import { MapView, makeBatSprite } from './map.js';
import { ScanView, HOTSPOTS } from './scan.js';
import { TOURS, runTour } from './tour.js';
import * as store from './store.js';

const $ = (id) => document.getElementById(id);
const body = document.body;
const c2 = $('c2'), g2 = c2.getContext('2d');

// fill every [data-icon]
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon, 18); });
$('energyIcon').innerHTML = icon('energy', 18);
$('pollenIcon').innerHTML = icon('pollen', 20);
$('seedIcon').innerHTML = icon('seed', 20);
$('echoIcon').innerHTML = icon('echo', 30);
$('carryIcon').innerHTML = icon('pup', 20);
$('dawnIcon').innerHTML = icon('moon', 18);
$('ctrlHint').innerHTML = `<div class="row"><span class="ico">${icon('mouse', 18)}</span><span class="ico">${icon('keys', 18)}</span> Steer</div><div class="row"><span class="ico">${icon('back', 18)}</span> Down arrow: back up</div><div class="row"><span class="ico">${icon('space', 18)}</span> Echo</div>`;

const G = window.G = {
  screen: 'boot', paused: false, T: null, renderer: null, photos: {},
  levelIdx: 0, secIdx: 0, level: null, run: null, mode: null,
  seeds: 0, earned: 0, spent: 0, owned: new Set(), pollen: null, pollinatedTotal: 0,
  tourDone: { map: false, play: false }, foundPup: false, born: false, gifts: [], offer: null, offerCd: {},
  session: store.newSession(), levelStart: 0,
};

// ---------- small UI helpers ----------
function show(el, on = true) { (typeof el === 'string' ? $(el) : el).classList.toggle('hidden', !on); }
function panel(html, cls = '') { const p = $('panel'); p.className = cls; p.innerHTML = html; show(p); return p; }
function hidePanel() { show('panel', false); $('panel').innerHTML = ''; }
let toastT = 0;
function toast(text, ic = 'agave', secs = 3.4) {
  const t = $('toast'); t.innerHTML = `<span class="ico">${icon(ic, 24)}</span><span>${text}</span>`;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); show(t); toastT = secs;
}
function setScreen(name) {
  G.screen = name; G.session.last_screen = name; logSession();
  body.classList.toggle('meet', name === 'meet');
  show('toast', false); toastT = 0;
  if (name !== 'meet' && name !== 'intro' && name !== 'ending') show('subs', false);
  body.classList.toggle('three', ['intro', 'play', 'transition', 'nightDone', 'rest', 'born'].includes(name));
}
function logSession() {
  const s = G.session;
  s.seeds_earned = G.earned; s.seeds_spent = G.spent; s.shop_items = [...G.owned];
  s.pollinated_total = G.pollinatedTotal; s.found_pup_on_scan = G.foundPup; s.tour_finished = G.tourDone.play;
  s.help_in_flight = G.gifts.map(g => g.kind);
  s.help_bought = [...G.gifts.map(g => HELP[g.kind].done), ...SHOP.filter(it => G.owned.has(it.id)).map(it => it.name)].join(', '); s.seeds_given_in_flight = G.gifts.reduce((a, g) => a + g.cost, 0);
  // how far they got, in words, for the sheet
  const n = s.levels_reached || 0, done = s.levels_finished >= LEVELS.length;
  s.played_till = done ? `Finished all ${LEVELS.length} levels` : n ? `Level ${n} of ${LEVELS.length}: ${LEVELS[n - 1].title}` : 'Did not start a level';
  store.enqueue('session', store.sessionRow(s));
}
function persist() {
  store.save({
    levelIdx: G.levelIdx, seeds: G.seeds, earned: G.earned, spent: G.spent, owned: [...G.owned], pollen: G.pollen,
    pollinatedTotal: G.pollinatedTotal, tourDone: G.tourDone, foundPup: G.foundPup, born: G.born, gifts: G.gifts, session: G.session,
  });
}
function fade(on) { $('fade').style.opacity = on ? 1 : 0; }
const wait = (s) => new Promise(r => setTimeout(r, s * 1000));

// ---------- sound (soft, short) ----------
let AC = null;
function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } } return AC; }
function sfx(name) {
  const a = ac(); if (!a) return;
  const now = a.currentTime;
  const tone = (f0, f1, t0, dur, vol, type = 'sine') => {
    const o = a.createOscillator(), gn = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, now + t0); o.frequency.exponentialRampToValueAtTime(f1, now + t0 + dur);
    gn.gain.setValueAtTime(0.0001, now + t0); gn.gain.exponentialRampToValueAtTime(vol, now + t0 + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, now + t0 + dur);
    o.connect(gn).connect(a.destination); o.start(now + t0); o.stop(now + t0 + dur + 0.02);
  };
  if (name === 'ping') { tone(3400, 1500, 0, 0.09, 0.05); tone(3000, 1400, 0.22, 0.08, 0.018); tone(2800, 1300, 0.42, 0.07, 0.008); }
  if (name === 'chime') { tone(880, 880, 0, 0.5, 0.05); tone(1320, 1320, 0.08, 0.6, 0.04); }
  if (name === 'heart') { tone(62, 48, 0, 0.13, 0.11); tone(58, 44, 0.16, 0.11, 0.07); }
  if (name === 'heartPup') { tone(110, 90, 0, 0.06, 0.05); }
  if (name === 'bump') { tone(180, 90, 0, 0.12, 0.05, 'triangle'); tone(4200, 2600, 0.02, 0.05, 0.012); }
  if (name === 'pup') { tone(5200, 3800, 0, 0.05, 0.018); tone(5600, 4200, 0.09, 0.045, 0.014); }
  if (name === 'sweet') { tone(1046, 1046, 0, 0.35, 0.035, 'triangle'); tone(1318, 1318, 0.09, 0.45, 0.03, 'triangle'); }
  if (name === 'surprise') { tone(523, 523, 0, 0.9, 0.04); tone(784, 784, 0.12, 1.0, 0.035); tone(1046, 1046, 0.26, 1.2, 0.03); }
  if (name === 'pollinate') { tone(660, 660, 0, 0.6, 0.05); tone(990, 990, 0.1, 0.7, 0.045); tone(1320, 1320, 0.2, 0.9, 0.04); }
}

// ---------- input ----------
const input = { steer: 0, pointerX: null, ping: false, slow: false, back: false, touchBack: false };
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) return;
  if (!$('tour').classList.contains('hidden') || !$('modal').classList.contains('hidden')) return;
  keys.add(e.code);
  if (e.code === 'Space') { e.preventDefault(); input.ping = true; input.pointerX = null; }
  if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) input.pointerX = null;
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
const stage = $('stage');
let touch = null;
// the scanner listens on the whole window, so cards and buttons never block a stroke
window.addEventListener('pointermove', (e) => {
  if (G.screen !== 'meet' || !G.scan) return;
  if (e.pointerType !== 'mouse' && !(e.buttons & 1)) return;
  if (e.target.closest && e.target.closest('.card, button')) { G.scan.lift(); G.scan.lens.x = -999; return; }
  G.scan.pointer(e.clientX, e.clientY);
});
window.addEventListener('pointerup', () => { if (G.scan) G.scan.lift(); });
stage.addEventListener('pointermove', (e) => {
  if (G.screen === 'meet') return;
  if (e.pointerType === 'mouse') input.pointerX = (e.clientX - innerWidth / 2) / (innerWidth / 2);
  else if (touch) {
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (Math.abs(dx) > 14 || Math.abs(dy) > 14) touch.moved = true;
    input.pointerX = clamp(dx / (innerWidth * 0.25), -1, 1);
    input.touchBack = dy > 50 && dy > Math.abs(dx);   // drag down to back up
  }
});
stage.addEventListener('pointerdown', (e) => {
  ac();
  if (G.screen === 'meet') return;
  if (e.pointerType !== 'mouse') touch = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
  else if (G.screen === 'play') input.ping = true;
});
stage.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'mouse' && touch) {
    if (!touch.moved && performance.now() - touch.t < 350 && G.screen === 'play') input.ping = true;
    touch = null; input.pointerX = 0; input.touchBack = false;
  }
});
$('echoBtn').addEventListener('click', (e) => { e.stopPropagation(); ac(); input.ping = true; });
$('carryBtn').addEventListener('click', (e) => { e.stopPropagation(); toggleCarry(); });
// hold to back up (phones)
const backBtn = $('backBtn');
const backOn = (v) => (e) => { e.stopPropagation(); e.preventDefault(); input.btnBack = v; backBtn.classList.toggle('on', v); };
backBtn.addEventListener('pointerdown', backOn(true));
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) backBtn.addEventListener(ev, backOn(false));
$('backIcon').innerHTML = icon('back', 20);
window.addEventListener('keydown', (e) => {
  if (G.offer && (e.code === 'Enter' || e.code === 'Escape')) { e.preventDefault(); return resolveOffer(e.code === 'Enter'); }
  if (e.code === 'KeyC' && G.screen === 'play' && !G.paused) toggleCarry();
});
function toggleCarry() {
  const L = G.level; if (!L || !L.pup || L.sec.birth) return;
  L.carry = !L.carry; sfx('pup');
}

// ---------- help during the night, paid with seeds ----------
function checkOffers(L, h) {
  if (G.offer || L.done || L.feed || G.screen !== 'play') return;
  const ready = (k) => !(G.offerCd[k] > L.t);
  if (h.fungus > 0.6 && !h.treated && ready('treat')) return offer('treat', () => { L.treat(); toast('The fuzz is gone. She is warm again.', 'heal', 4); });
  if (L.sec.crisis && !L.crisisShown && L.pollinated < L.need && !L.world.agaves.some(a => a.heard && !a.visited) && (L.world.cuts.filter(c => c.noted).length >= 2 || L.t > 30)) {
    L.crisisShown = true; L.crisisFallbackAt = L.t + 15;
    return offer('farm', () => { L.crisisFallbackAt = null; L.addBlooms(2); toast('Two stalks were left to bloom. Echo to find them.', 'agave', 4.5); });
  }
  // nobody paid: the cutters missed one stalk, and that is all she gets tonight
  if (L.crisisFallbackAt && L.t > L.crisisFallbackAt) {
    L.crisisFallbackAt = null; L.addBlooms(1);
    L.need = Math.min(L.need, L.run.pollen ? 1 : 0);
    toast('The cutters missed one stalk. Echo to find it.', 'agave', 4.5);
  }
  if (h.inLight && L.nearLight() && ready('light')) return offer('light', () => { L.lightOff(); toast('Dark again. She can see the flowers.', 'lamp'); });
  if (h.energy < 30 && !L.world.biome.ceiling && ready('bloom')) return offer('bloom', () => { L.addBloom(); toast('An agave in flower, just ahead.', 'agave'); });
}
function offer(kind, onBuy) {
  const H = HELP[kind], can = G.seeds >= H.cost;
  G.offer = { kind, onBuy, can }; G.paused = true;
  const o = $('offer');
  o.innerHTML = `<div class="kicker">${icon(H.icon, 18)} Help her now</div>
    <h2>${H.title}</h2>${H.voice ? `<p class="voice">${H.voice}</p>` : ''}
    <p><b>${H.name}.</b> ${H.effect}</p>
    <div class="row"><button class="btn primary" id="offerYes" ${can ? '' : 'disabled'}>${icon('seed', 18)} ${can ? `Give ${H.cost} seeds` : `Needs ${H.cost} seeds`}</button>
    <button class="btn" id="offerNo">${can ? 'Not now' : 'Keep flying'}</button>
    <span class="seedsLine">${icon('seed', 18)} ${G.seeds}</span></div>`;
  show(o); sfx('chime');
  $('offerYes').onclick = () => resolveOffer(true);
  $('offerNo').onclick = () => resolveOffer(false);
  if (window.__auto) resolveOffer(true);
}
function resolveOffer(buy) {
  const O = G.offer; if (!O) return;
  const H = HELP[O.kind], L = G.level;
  G.offer = null; G.paused = false; show('offer', false);
  if (buy && O.can) {
    G.seeds -= H.cost; G.spent += H.cost;
    G.gifts.push({ li: G.levelIdx, kind: O.kind, cost: H.cost });
    sfx('pollinate'); O.onBuy(); logSession(); persist();
    G.offerCd[O.kind] = L.t + 12;
  } else G.offerCd[O.kind] = L.t + (O.kind === 'treat' ? 20 : 30);
}

function readInput() {
  let st = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) st -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) st += 1;
  input.steer = st;
  input.slow = false;
  input.back = keys.has('ArrowDown') || keys.has('KeyS') || !!input.btnBack || !!input.touchBack;
  const out = { ...input };
  input.ping = false;
  if (window.__auto && G.level) Object.assign(out, autopilot());
  return out;
}
// test helper: steers along the scent trail
function autopilot() {
  const L = G.level, b = L.bat, m = L.m, tg = L.target(true);
  const here = L.cell >= 0 ? L.cell : m.entrance;
  const cells = L.pathTo(here, tg.cell);
  let goal;
  if (cells.length) {
    // aim through the doorway between this cell and the next (the midpoint of the two centres)
    const a = m.cells[here], n = m.cells[cells[0]];
    const door = { x: (a.x + n.x) / 2, z: (a.z + n.z) / 2 };
    goal = Math.hypot(door.x - b.x, door.z - b.z) > 1.6 ? door : n;
  } else goal = tg.kind === 'exit' ? { x: tg.x + 5, z: tg.z } : { x: tg.x, z: tg.z };
  let ang = Math.atan2(goal.z - b.z, goal.x - b.x);
  // something in the way (a rock, a plant): slide around it
  if (G.apLevel !== L) { G.apLevel = L; G.apStuck = 0; }
  G.apStuck = L.touching ? Math.min(3.9, G.apStuck + 1 / 30) : Math.max(0, G.apStuck - 1 / 30);
  if (G.apStuck > 0.4) ang += (Math.floor(G.apStuck / 2) % 2 ? -1 : 1) * 1.3;
  const d = Math.atan2(Math.sin(ang - b.h), Math.cos(ang - b.h));
  return { steer: clamp(d * 2.5, -1, 1), pointerX: null, ping: Math.random() < 0.02, slow: Math.abs(d) > 0.6 };
}

// ---------- three.js ----------
async function setupThree() {
  try {
    const T = await import('three');
    G.T = T;
    const r = new T.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.5;
    r.outputColorSpace = T.SRGBColorSpace;
    G.renderer = r;
    return true;
  } catch (e) { console.warn(e); return false; }
}
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c2.width = innerWidth * dpr; c2.height = innerHeight * dpr;
  if (G.renderer) G.renderer.setSize(innerWidth, innerHeight, false);
  if (G.scan) { G.scan.layout(innerWidth, innerHeight, null); G.scanKey = null; }
  if (G.level) G.level.setAspect(innerWidth / innerHeight);
}
window.addEventListener('resize', resize);
// phones: rotating can report the new size late, so measure again once it settles
window.addEventListener('orientationchange', () => { resize(); setTimeout(resize, 250); setTimeout(resize, 700); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
// On a phone the route is fitted into the part of the screen the cards leave free.
function phone() { return innerWidth < 760 || innerHeight < 520; }
function updateMapView() {
  const M = G.map; if (!M) return;
  if (!phone()) { M.viewBox = null; return; }
  const W = innerWidth, H = innerHeight, card = $('stopCard');
  const r = card && !card.closest('.hidden') ? card.getBoundingClientRect() : null;
  if (r && W >= H) M.viewBox = { x: r.right, y: 0, w: W - r.right, h: H, card: true };
  else if (r) M.viewBox = { x: 0, y: 56, w: W, h: Math.max(160, r.top - 56), card: true };
  else M.viewBox = { x: 0, y: 56, w: W, h: H - 56 - (W < H ? H * 0.2 : 0) };
}

function loadPhotos() {
  return Promise.all(Object.entries(PHOTOS).map(([k, src]) => new Promise(res => {
    const i = new Image(); i.onload = () => { G.photos[k] = i; res(); }; i.onerror = () => res(); i.src = src;
  })));
}

// ---------- seeds ----------
function earn(kind) {
  const n = EARN[kind] || 0; if (!n) return;
  G.seeds += n; G.earned += n;
  G.nightSeeds = (G.nightSeeds || 0) + n;
}

// ---------- levels ----------
function newRun(li) {
  // the stakes rise: each night she starts more tired (after the birth, nursing wears on her too)
  const start = LEVELS[li].sections[0].pup ? 80 : 100 - 5 * li;
  return { energy: start, nightT: 0, dawnSecs: LEVELS[li].dawn, pollen: G.pollen, pollinatedTotal: 0, owned: G.owned };
}
function buildSection(li, si, override) {
  if (G.level) { G.level.dispose(); G.level = null; }
  const sec = override || LEVELS[li].sections[si];
  G.secIdx = si;
  G.offer = null; G.offerCd = {};
  // she grows heavier night by night; after the birth she is light again
  G.run.heavy = sec.pup ? 1 : 1 - 0.045 * li;
  G.level = new (G.LevelClass)({
    T: G.T, renderer: G.renderer, sec, levelIdx: li, run: G.run, photos: G.photos, aspect: innerWidth / innerHeight,
    hooks: {
      toast, sfx,
      earn: (k) => earn(k),
      pollen: () => {},
      pollinated: (n, need) => {
        earn('pollinate'); sfx('pollinate');
        toast(n >= need ? 'Pollinated! Seeds will grow here. Now find the way on.' : `Pollinated! ${need - n} more to go.`, 'agave', 3.8);
      },
      fail: (why) => onFail(why),
      bump: (n) => { const f = $('hurtFx'); f.style.transition = 'none'; f.style.opacity = clamp(n / 10, 0.25, 0.9); void f.offsetWidth; f.style.transition = 'opacity .6s'; f.style.opacity = 0; },
      done: () => onSectionDone(),
    },
  });
}

async function startLevel(li) {
  G.session.levels_reached = Math.max(G.session.levels_reached || 0, li + 1);
  G.levelIdx = li; G.secIdx = 0; G.nightSeeds = 0;
  G.run = newRun(li);
  G.levelStart = performance.now();
  hidePanel(); show('hud', false);
  fade(true); await wait(0.6);
  buildSection(li, 0);
  setScreen('intro');
  fade(false);
  runIntro(LEVELS[li].intro, () => beginPlay(li === 0 && !G.tourDone.play));
}

// The opening scene: the camera glides through tonight's maze while she tells you the goal.
function runIntro(lines, done) {
  const L = G.level;
  const plan = L.cinematicPlan();
  const durs = lines.map(l => Math.max(3.2, l.split(' ').length * 0.42));
  const total = durs.reduce((a, b) => a + b, 0);
  plan.dur = Math.max(plan.dur, total - 1.2);
  G.cine = { plan, lines, durs, t: 0, idx: -1, done };
  show('skipBtn'); show('subs');
}
function updateIntro(dt) {
  const C = G.cine; if (!C) return;
  C.t += dt;
  let acc = 0, idx = -1;
  for (let i = 0; i < C.durs.length; i++) { if (C.t >= acc) idx = i; acc += C.durs[i]; }
  if (idx !== C.idx && idx < C.lines.length) {
    C.idx = idx; $('subText').textContent = C.lines[idx];
    const s = $('subs'); s.classList.remove('show'); void s.offsetWidth; s.classList.add('show');
  }
  const camDone = G.level.cinematic(dt, C.plan);
  if (camDone && C.t >= acc) endIntro();
}
async function endIntro() {
  const C = G.cine; if (!C) return;
  G.cine = null;
  show('skipBtn', false); show('subs', false);
  fade(true); await wait(0.6);
  G.level.resetToStart();
  C.done();
}
$('skipBtn').onclick = () => (G.cine && G.cine.custom ? endBirth() : endIntro());

function beginPlay(withTour) {
  setScreen('play');
  show('hud');
  fade(false);
  updateHud(0);
  if (withTour) {
    G.paused = true;
    runTour(TOURS.play, () => { G.paused = false; G.tourDone.play = true; logSession(); persist(); });
  }
}

async function onSectionDone() {
  const li = G.levelIdx, lv = LEVELS[li];
  if (G.secIdx < lv.sections.length - 1) {
    setScreen('transition');
    fade(true); await wait(0.7);
    buildSection(li, G.secIdx + 1);
    const sec = lv.sections[G.secIdx];
    if (sec.birth) return runBirth();
    G.level.update(0, {}); G.level.render();
    setScreen('play'); fade(false);
    toast(sec.biome === 'mine' ? 'The old mine. Find a quiet place to rest.' : 'Out of the cave. Listen for flowers.', sec.biome === 'mine' ? 'mine' : 'agave', 4);
    return;
  }
  // the night is done (at the nursery cave, the birth comes first)
  if (lv.birth && !G.born) {
    setScreen('transition'); fade(true); await wait(0.7);
    buildSection(li, G.secIdx, lv.birth);
    return runBirth();
  }
  finishNight();
}
function giftLines(list) {
  const by = {};
  for (const g of list) { by[g.kind] = by[g.kind] || { n: 0, cost: 0 }; by[g.kind].n++; by[g.kind].cost += g.cost; }
  return Object.entries(by).map(([k, v]) => `<div class="fact"><span class="ico">${icon(HELP[k].icon, 24)}</span>${HELP[k].done}${v.n > 1 ? ` ×${v.n}` : ''} · ${v.cost} seeds</div>`).join('');
}
function finishNight() {
  const li = G.levelIdx, lv = LEVELS[li];
  G.pollen = G.run.pollen;
  G.pollinatedTotal += G.run.pollinatedTotal;
  earn('night'); if (G.run.energy > 60) earn('rested');
  const secs = Math.round((performance.now() - G.levelStart) / 1000);
  G.session.time_per_level[lv.id] = secs;
  G.session.levels_finished = Math.max(G.session.levels_finished, li + 1);
  logSession();
  show('hud', false);
  setScreen('nightDone');
  G.levelIdx = li + 1;
  persist();
  const pol = G.run.pollinatedTotal;
  const tonight = G.gifts.filter(g => g.li === li), given = G.spent;
  panel(`<div class="card">
    <div class="kicker">${icon('sun', 18)} Dawn · Stop ${lv.stop + 1} of ${STOPS.length}</div>
    <h2>${lv.birth ? 'Her pup is born.' : 'She made it through the night.'}</h2>
    <div class="facts">
      <div class="fact"><span class="ico">${icon('agave', 24)}</span>${pol} agave pollinated tonight</div>
      <div class="fact"><span class="ico">${icon('seed', 24)}</span>${G.nightSeeds} seeds earned</div>
      <div class="fact"><span class="ico">${icon('energy', 24)}</span>${Math.round(G.run.energy)}% energy left</div>
    </div>
    <h3>What you gave tonight</h3>
    <div class="facts gave">${tonight.length ? giftLines(tonight) : '<div class="fact muted">Nothing tonight.</div>'}</div>
    <p class="gaveTotal">${icon('heal', 18)} ${given} seeds given to her route so far.</p>
    <div class="row"><button class="btn primary" id="nextBtn">${icon('map', 20)} ${li === LEVELS.length - 1 ? 'Fly home' : 'Continue the route'}</button></div>
  </div>`);
  $('nextBtn').onclick = () => {
    hidePanel();
    if (li === LEVELS.length - 1) return startEnding();
    showMap(li + 1, true);
  };
  $('nextBtn').focus();
}

// The birth: the warm nursery cave, the dark, her heartbeat and a faster, smaller one, then her pup.
function runBirth() {
  setScreen('intro');
  show('hud', false);
  const L = G.level, plan = L.birthPlan();
  const lines = [[0.6, 'The cave is warm. Many mothers hang here together.'], [4.2, 'It is time.'], [10.5, ''], [17.6, 'She is safe. She is mine.', 'big'], [21, '']];
  const darks = [[6, 9.5], [17, 20.5]];
  const beats = [];
  for (let t = 6.2; t < 9.4; t += 0.55 - (t - 6.2) * 0.06) beats.push([t, 'heart']);
  for (let t = 9.8; t < 12; t += 0.24) beats.push([t, 'heartPup']);
  beats.push([10.2, 'pup'], [13.5, 'pup'], [22.5, 'pup'], [23.2, 'pup']);
  G.cine = { custom: true, plan, lines, darks, beats, t: 0, li: -1, done: () => { G.born = true; persist(); finishNight(); } };
  fade(false);
  show('skipBtn'); show('subs', false);
}
function updateBirth(dt) {
  const C = G.cine;
  C.t += dt;
  let idx = -1; C.lines.forEach((l, i) => { if (C.t >= l[0]) idx = i; });
  if (idx !== C.li) {
    C.li = idx; const l = C.lines[idx];
    if (l && l[1]) {
      $('subText').textContent = l[1]; $('subs').classList.toggle('big', l[2] === 'big');
      const sb = $('subs'); show(sb); sb.classList.remove('show'); void sb.offsetWidth; sb.classList.add('show');
    } else show('subs', false);
  }
  fade(C.darks.some(([a, b]) => C.t >= a && C.t < b));
  while (C.beats.length && C.t >= C.beats[0][0]) sfx(C.beats.shift()[1]);
  if (G.level.birth(dt, C.plan)) endBirth();
}
function endBirth() {
  const C = G.cine; if (!C) return;
  G.cine = null; show('subs', false); $('subs').classList.remove('big'); show('skipBtn', false);
  C.done();
}

function onFail(why) {
  G.session.retries_total++; logSession();
  show('hud', false);
  setScreen('rest');
  panel(`<div class="card">
    <div class="kicker">${icon(why === 'dawn' ? 'sun' : 'energy', 18)} ${why === 'dawn' ? 'Dawn came first' : 'Out of energy'}</div>
    <h2>She rests for the night.</h2>
    <p>${why === 'dawn' ? 'Bats roost by day. Tonight she will be quicker.' : 'Nectar refills her energy. Follow the gold scent to flowering agave.'}</p>
    <div class="row"><button class="btn primary" id="retry">${icon('play', 18)} Try this night again</button></div>
  </div>`);
  $('retry').onclick = async () => {
    hidePanel();
    G.run = newRun(G.levelIdx);
    G.nightSeeds = 0;
    fade(true); await wait(0.5);
    buildSection(G.levelIdx, 0);
    beginPlay(false);
  };
  $('retry').focus();
}

// ---------- map ----------
function stopGoal(li) {
  const lv = LEVELS[li], out = [];
  for (const s of lv.sections) {
    if (s.fungus) out.push(['cave', 'Reach the mothers']);
    else if (s.pup && s.goal === 'exit') out.push(['pup', 'Fly out with her pup']);
    else if (s.goal === 'exit') out.push([s.biome === 'mine' ? 'roost' : 'exit', s.biome === 'mine' ? 'Find a place to rest' : 'Find the way out']);
    if (s.need) out.push(['agave', `Pollinate ${s.need} agave`]);
  }
  if (lv.birth) out.push(['pup', 'A birth']);
  out.push(['moon', 'Before dawn']);
  return out;
}
function showMap(li, arrive) {
  setScreen('map');
  show('hud', false);
  const M = G.map, i = LEVELS[li].stop, prev = li > 0 ? LEVELS[li - 1].stop : i;
  G.mapStop = i;
  M.withPup = G.born;
  if (arrive && i > prev) {
    M.setReached(prev); M.snap();
    M.place(M.route, M.uOf(prev));
    M.setReached(i);
    M.travel(M.route, M.uOf(prev), M.uOf(i), () => mapCard(li));
    M.routeHealTarget = M.uOf(i);
    mapChrome(li);
    return;
  }
  M.setReached(i); M.snap(); M.place(M.route, M.uOf(i));
  mapChrome(li); mapCard(li);
}
function mapChrome(i) {
  panel(`<div class="mapTitle"><h2>${icon('route', 22)} Her route north</h2><p>She flies more than 750 miles north, cave to cave, following flowering agave.</p></div>
    <div class="legend">
      <div><i class="sw-sketch"></i>Not yet reached</div>
      <div><i class="sw-heal"></i>Healed by her journey</div>
      <div><i class="sw-route"></i>Her route so far</div>
      <div><i class="sw-next"></i>The way ahead</div>
      <div><i class="sw-stop"></i>A roost</div>
    </div><div id="stopSlot"></div>`, 'left');
}
function mapCard(li) {
  const i = LEVELS[li].stop, s = STOPS[i], slot = $('stopSlot');
  if (!slot) return;
  slot.outerHTML = `<div class="card" id="stopCard" style="position:absolute;left:14px;bottom:14px;width:min(460px, calc(100vw - 28px))">
    <div class="kicker">${icon(s.icon, 18)} Stop ${i + 1} of ${STOPS.length} · ${s.region}</div>
    <h2>${s.name}</h2>
    <p>${s.land}. ${LEVELS[li].title}.</p>
    <h3>Tonight</h3>
    <div class="goal">${stopGoal(li).map(([ic, t]) => `<span class="chip"><span class="ico">${icon(ic, 18)}</span>${t}</span>`).join('')}</div>
    <div class="row">
      <span class="seedsLine">${icon('seed', 20)} ${G.seeds} seeds</span>
    </div>
    <div class="row">
      ${!G.born ? `<button class="btn" id="scanBtn">${icon('scan', 20)} Scan her</button>` : ''}
      <button class="btn" id="shopBtn">${icon('heal', 20)} Help the route</button>
      <button class="btn primary" id="goBtn">${icon('play', 18)} Begin night</button>
    </div>
  </div>`;
  $('goBtn').onclick = () => { hidePanel(); startLevel(li); };
  $('shopBtn').onclick = () => openShop(li);
  if ($('scanBtn')) $('scanBtn').onclick = () => showMeet(false, li);
  $('goBtn').focus();
  if (!G.tourDone.map) { G.tourDone.map = true; persist(); setTimeout(() => runTour(TOURS.map), 300); }
}

function openShop(i) {
  const m = $('modal'); show(m); G.paused = true;
  const render = () => {
    m.innerHTML = `<div class="card wide" style="max-height:90vh;overflow:auto">
      <div class="kicker">${icon('heal', 18)} Help the route</div>
      <h2>Spend seeds to help her</h2>
      <p class="seedsLine">${icon('seed', 20)} ${G.seeds} seeds</p>
      <div class="shop">${SHOP.map(it => {
        const own = G.owned.has(it.id);
        return `<div class="item ${own ? 'owned' : ''}"><span class="ico">${icon(own ? 'check' : it.icon, 26)}</span>
          <div class="it"><b>${it.name}</b><span>${it.effect}</span></div>
          ${own ? '<span class="chip">Done</span>' : `<button class="btn" data-buy="${it.id}" ${G.seeds < it.cost ? 'disabled' : ''}>${icon('seed', 16)} ${it.cost}</button>`}</div>`;
      }).join('')}</div>
      <div class="row"><button class="btn primary" id="shopClose">Done</button></div></div>`;
    m.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const it = SHOP.find(x => x.id === b.dataset.buy);
      if (G.seeds < it.cost) return;
      G.seeds -= it.cost; G.spent += it.cost; G.owned.add(it.id);
      if (it.id === 'plant_agave') G.map.dirty = true;
      if (it.id === 'leave_field') LEVELS[3].sections[0].bloom = 3, LEVELS[3].sections[0].cut = 3, LEVELS[3].sections[0].crisis = false;
      sfx('chime'); logSession(); persist(); render();
    });
    $('shopClose').onclick = () => { show(m, false); m.innerHTML = ''; G.paused = false; mapChrome(i); mapCard(i); };
  };
  render();
}

// ---------- meet her (scan) ----------
function showMeet(first, stopIdx) {
  setScreen('meet');
  const S = G.scan;
  S.on = false; S.setStage(clamp(0.2 + (stopIdx || 0) * 0.16, 0, 1));
  const finds = () => HOTSPOTS.map(h => `<div class="${S.found.has(h.id) ? 'got' : ''}"><span class="box">${S.found.has(h.id) ? icon('check', 16) : ''}</span>${S.found.has(h.id) ? h.found : h.short}</div>`).join('');
  panel(`<div class="meet"><div class="card">
      <div class="kicker">${icon('bat', 18)} Meet her</div>
      <h2>A ${SPECIES}</h2>
      <div class="facts">
        <div class="fact"><span class="ico">${icon('battery', 24)}</span>She weighs about as much as a AA battery.</div>
        <div class="fact"><span class="ico">${icon('agave', 24)}</span>She drinks nectar from agave flowers at night.</div>
      </div>
      <h3>Press Scan, then rub the scanner over her body</h3>
      <div class="finds" id="finds">${finds()}</div>
      <div class="row"><button class="btn ${S.found.has('pup') ? 'primary' : ''}" id="meetGo">${icon(first ? 'map' : 'next', 20)} ${first ? 'Begin her journey' : 'Back to the map'}</button></div>
    </div></div>
    <button id="scanToggle" type="button" aria-pressed="false">${icon('scan', 38)}<span>Scan</span></button>
    <div id="scanLabel" class="scanLabel hidden"></div>`, 'pass');
  const tog = $('scanToggle');
  tog.onclick = () => {
    S.on = !S.on; tog.classList.toggle('on', S.on); tog.setAttribute('aria-pressed', S.on);
    tog.querySelector('span').textContent = S.on ? 'Scanning' : 'Scan';
    body.classList.toggle('scanning', S.on);
    if (S.on) toast('Move the scanner over her. What is under the fur?', 'scan', 4);
  };
  S.onFind = (h) => {
    $('finds').innerHTML = finds();
    if (h.id === 'pup') {
      G.foundPup = true; sfx('surprise'); logSession(); show('toast', false); toastT = 0;
      $('subText').innerHTML = `<b>${h.title}</b><br>${h.text}`;
      const sb = $('subs'); show(sb); sb.classList.remove('show'); void sb.offsetWidth; sb.classList.add('show');
      clearTimeout(G.subsT); G.subsT = setTimeout(() => show('subs', false), 6000);
      const go = $('meetGo'); go.classList.add('primary', 'glow');
    } else {
      sfx('chime');
      G.scanLabel = { h, t: 4 };
    }
  };
  $('meetGo').onclick = () => { S.on = false; body.classList.remove('scanning'); show('subs', false); hidePanel(); showMap(stopIdx || 0, false); };
}

// ---------- title, questions, ending ----------
function showTitle() {
  setScreen('title');
  G.map.setReached(0); G.map.snap(); G.map.place(G.map.route, 0);
  panel(`<div class="card">
    <div class="kicker">${icon('bat', 18)} A game about a ${SPECIES}</div>
    <h1>Further</h1>
    <p>You are helping this mother bat get further.</p>
    <div class="facts">
      <div class="fact"><span class="ico">${icon('echo', 24)}</span>Fly in the dark. Your echo lights the way.</div>
      <div class="fact"><span class="ico">${icon('agave', 24)}</span>Find rare flowering agave and carry their pollen.</div>
      <div class="fact"><span class="ico">${icon('map', 24)}</span>Heal the map as she flies north.</div>
    </div>
    <div class="row"><button class="btn primary" id="startBtn">${icon('play', 18)} Start</button><span style="color:var(--text-2);font-size:15px">About 15 minutes · sound on</span></div>
  </div>`);
  $('startBtn').onclick = () => { ac(); goSideways(); showQuestions('pre'); };
  $('startBtn').focus();
}

function showQuestions(which) {
  setScreen(which);
  const qs = SURVEY[which], ans = {};
  const s = G.session;
  panel(`<div class="card wide">
    <div class="kicker">${icon('feedback', 18)} ${which === 'pre' ? 'Before you start' : 'Before you go'}</div>
    <h2>${which === 'pre' ? 'Two quick questions' : 'A few last questions'}</h2>
    ${qs.map(q => `<div class="q" data-q="${q.id}"><div class="label">${q.text}</div>${
      q.type === 'words' || q.type === 'choice' ? `<div class="chips">${q.options.map(o => `<button class="chipbtn" type="button" data-v="${o}">${o}</button>`).join('')}</div>`
      : q.type === 'slider' ? `<input class="slider" type="range" min="1" max="5" step="1" value="3" aria-label="${q.text}"><div class="sliderLabels"><span>${q.lo}</span><span>${q.hi}</span></div>`
      : `<textarea placeholder="Optional"></textarea>`}</div>`).join('')}
    <div class="row"><button class="btn primary" id="qGo">${which === 'pre' ? 'Meet her' : 'Finish'}</button>${which === 'pre' ? '<button class="btn ghost" id="qSkip">Skip</button>' : ''}</div>
  </div>`);
  for (const q of qs) {
    const el = document.querySelector(`[data-q="${q.id}"]`);
    if (q.type === 'words' || q.type === 'choice') {
      ans[q.id] = [];
      el.querySelectorAll('.chipbtn').forEach(b => b.onclick = () => {
        const v = b.dataset.v, arr = ans[q.id];
        if (q.type === 'choice') { el.querySelectorAll('.chipbtn').forEach(x => x.classList.remove('on')); ans[q.id] = [v]; b.classList.add('on'); return; }
        if (arr.includes(v)) { arr.splice(arr.indexOf(v), 1); b.classList.remove('on'); }
        else if (arr.length < (q.max || 3)) { arr.push(v); b.classList.add('on'); }
      });
    } else if (q.type === 'slider') { const r = el.querySelector('input'); ans[q.id] = 3; r.oninput = () => ans[q.id] = +r.value; }
  }
  const save = () => {
    for (const q of qs) {
      const k = `${which}_${q.id}`;
      if (q.type === 'words') s[k] = ans[q.id];
      else if (q.type === 'choice') s[k] = ans[q.id][0] || '';
      else if (q.type === 'slider') s[k] = ans[q.id];
      else s[k] = document.querySelector(`[data-q="${q.id}"] textarea`).value.trim().slice(0, 1000);
    }
  };
  $('qGo').onclick = () => { save(); logSession(); hidePanel(); which === 'pre' ? showMeet(true, 0) : showThanks(); };
  if ($('qSkip')) $('qSkip').onclick = () => { s.pre_skipped = true; logSession(); hidePanel(); showMeet(true, 0); };
}

async function startEnding() {
  setScreen('ending');
  show('hud', false);
  const M = G.map;
  M.setReached(STOPS.length, true);
  M.withPup = true;
  M.place(M.routeBack, 0);
  M.travel(M.routeBack, 0, 1, null);
  M.anim.dur = 11;
  panel(`<div class="mapTitle"><h2>The way home</h2><p>Late summer. South again, with her pup.</p></div>`, 'left');
  show('subs');
  for (const line of ENDING) {
    $('subText').textContent = line;
    const s = $('subs'); s.classList.remove('show'); void s.offsetWidth; s.classList.add('show');
    await wait(3.8);
  }
  show('subs', false);
  showSummary();
}

function showSummary() {
  setScreen('summary');
  const gave = SHOP.filter(it => G.owned.has(it.id));
  panel(`<div class="card">
    <div class="kicker">${icon('heal', 18)} Her journey</div>
    <h2>You helped her get further.</h2>
    <div class="facts">
      <div class="fact"><span class="ico">${icon('agave', 24)}</span>${G.pollinatedTotal} agave pollinated along the way</div>
      <div class="fact"><span class="ico">${icon('route', 24)}</span>${STOPS.length} stops north, and home again</div>
      <div class="fact"><span class="ico">${icon('pup', 24)}</span>Her pup was born in the nursery cave, and flew home with her</div>
      ${gave.map(it => `<div class="fact"><span class="ico">${icon(it.icon, 24)}</span>${it.name}</div>`).join('')}
      ${giftLines(G.gifts)}
    </div>
    <p class="gaveTotal">${icon('heal', 18)} You gave ${G.spent} seeds to help her route.</p>
    <div class="row"><button class="btn primary" id="sumNext">Continue</button></div>
  </div>`);
  $('sumNext').onclick = () => { hidePanel(); showQuestions('post'); };
}

function showThanks() {
  setScreen('thanks');
  store.clearSave();
  panel(`<div class="card">
    <h2>Thank you for flying with her.</h2>
    <p>Agave gives life to bats. Bats give life to agave landscapes.</p>
    <div class="row"><button class="btn primary" id="againBtn">${icon('play', 18)} Play again</button><button class="btn" id="fb2">${icon('feedback', 18)} Leave feedback</button></div>
  </div>`);
  $('againBtn').onclick = () => location.reload();
  $('fb2').onclick = () => openFeedback();
}

// ---------- feedback and end, from any screen ----------
function openFeedback() {
  const m = $('modal'); show(m); const was = G.paused; G.paused = true;
  let rating = '';
  m.innerHTML = `<div class="card">
    <div class="kicker">${icon('feedback', 18)} Feedback</div>
    <h2>What do you think so far?</h2>
    <div class="rating">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-r="${n}">${n}</button>`).join('')}</div>
    <div class="sliderLabels" style="margin:6px 0 12px;max-width:272px"><span>Not great</span><span>Loved it</span></div>
    <textarea id="fbText" placeholder="Anything at all: what worked, what was confusing…"></textarea>
    <div class="row"><button class="btn primary" id="fbSend">Send</button><button class="btn ghost" id="fbCancel">Cancel</button></div>
  </div>`;
  m.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { rating = b.dataset.r; m.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); });
  const close = () => { show(m, false); m.innerHTML = ''; G.paused = was && G.screen !== 'play' ? was : false; if (!$('tour').classList.contains('hidden')) G.paused = true; };
  $('fbCancel').onclick = close;
  $('fbSend').onclick = () => {
    const text = $('fbText').value.trim().slice(0, 2000);
    if (!text && !rating) return close();
    store.enqueue('feedback', { session_id: G.session.session_id, timestamp: new Date().toISOString(), screen: G.screen, level: LEVELS[G.levelIdx] ? LEVELS[G.levelIdx].id : '', levels_finished: G.session.levels_finished, rating, text });
    close(); toast('Thank you. Your feedback was saved.', 'check');
  };
  $('fbText').focus();
}
function openEnd() {
  const m = $('modal'); show(m); G.paused = true;
  m.innerHTML = `<div class="card">
    <div class="kicker">${icon('end', 18)} End game</div>
    <h2>End the game now?</h2>
    <p>You can answer a few last questions before you go.</p>
    <div class="row"><button class="btn primary" id="endGo">End game</button><button class="btn ghost" id="endCancel">Keep playing</button></div>
  </div>`;
  $('endCancel').onclick = () => { show(m, false); m.innerHTML = ''; G.paused = false; };
  $('endGo').onclick = () => {
    show(m, false); m.innerHTML = ''; G.paused = false;
    G.session.ended_early = true; logSession();
    G.cine = null; show('subs', false); show('skipBtn', false); show('hud', false);
    if (G.level) { G.level.dispose(); G.level = null; }
    body.classList.remove('scanning');
    setScreen('post'); showQuestions('post');
  };
}
function openGuide() {
  if (G.screen === 'play') { G.paused = true; runTour(TOURS.play, () => { G.paused = false; }); }
  else if (G.screen === 'map') runTour(TOURS.map);
  else runTour([{ sel: null, icon: 'bat', title: 'How it works', text: 'Fly each night in the dark. Echo to see. Follow the gold scent to flowering agave, carry pollen from one to the next, and heal the map as she flies north.' }]);
}
$('fbBtn').onclick = openFeedback;
$('endBtn').onclick = openEnd;
$('helpBtn').onclick = openGuide;

// ---------- HUD ----------
const CIRC_E = 2 * Math.PI * 27, CIRC_D = 2 * Math.PI * 94, CIRC_P = 2 * Math.PI * 45;
$('dawnBar').style.strokeDasharray = CIRC_D; $('echoBar').style.strokeDasharray = CIRC_P;
const miniG = $('mini').getContext('2d');
let lastQuest = '';
function pupStage() { return clamp(0.2 + G.levelIdx * 0.16, 0, 1); }
function updateHud() {
  const L = G.level; if (!L) return;
  const h = L.hud();
  $('energyBar').style.width = clamp(h.energy, 0, 100) + '%';
  $('mEnergy').classList.toggle('low', h.energy < 30);
  $('energyVal').textContent = Math.round(h.energy) + '%';
  $('mPollen').classList.toggle('on', h.carrying);
  $('pollenText').textContent = h.carrying ? 'Carrying pollen' : 'No pollen yet';
  $("seedText").textContent = `${G.seeds} ${G.seeds === 1 ? "seed" : "seeds"}`;
  // quest
  const sec = L.sec;
  let qKey, title, sub, ic;
  if (!h.goal) { title = 'Pollinate agave'; sub = h.carrying && h.heard ? 'Take her pollen to the flower you heard' : h.heard ? 'You heard a flower. Find it.' : h.carrying ? 'Echo to find another flowering agave' : 'Echo and listen for a sweet echo'; ic = 'agave'; }
  else if (sec.pup) { title = sec.goal === 'exit' ? 'Fly out together' : `Fly on: ${sec.exitLabel}`; sub = h.carry ? 'You are carrying her. Press C to let her fly.' : h.pupTired ? 'Her pup is tired. Press C to carry her.' : 'Her pup flies ahead. Press C to carry her.'; ic = 'pup'; }
  else if (sec.fungus) { title = 'Reach the mothers'; sub = h.fungus && !h.treated ? 'She is sick and cold. Hurry.' : 'The nursery cave. The marker points the way.'; ic = 'cave'; }
  else { title = sec.biome === 'mine' ? 'Find the roost' : sec.goal === 'exit' ? 'Find the way out' : `Fly on: ${sec.exitLabel || 'the way out'}`; sub = 'The marker points the way. Watch for dead ends.'; ic = sec.biome === 'mine' ? 'roost' : 'exit'; }
  qKey = title + sub + h.pollinated + h.need;
  if (qKey !== lastQuest) {
    lastQuest = qKey;
    $('questIcon').innerHTML = icon(ic, 24); $('questTitle').textContent = title; $('questSub').textContent = sub;
    $('questDots').innerHTML = h.need ? Array.from({ length: h.need }, (_, k) => `<i class="${k < h.pollinated ? 'on' : ''}"></i>`).join('') : '';
    $('quest').classList.toggle('done', h.goal && h.need > 0);
  }
  // dawn ring
  const n = clamp(h.nightT, 0, 1);
  $('dawnBar').style.strokeDashoffset = CIRC_D * (1 - n);
  $('dawnBar').style.stroke = n > 0.75 ? '#F2A65A' : '#8EA8E0';
  const a = -Math.PI / 2 + n * Math.PI * 2, R = 94 * 176 / 200;
  const di = $('dawnIcon'); di.style.left = (88 + Math.cos(a) * R) + 'px'; di.style.top = (88 + Math.sin(a) * R) + 'px';
  if ((n > 0.75) !== di.dataset.sun) { di.innerHTML = icon(n > 0.75 ? 'sun' : 'moon', 18); di.dataset.sun = n > 0.75; }
  // echo
  $('echoBar').style.strokeDashoffset = CIRC_P * (h.pingReady ? 0 : h.pingCd);
  $('echoBtn').classList.toggle('ready', h.pingReady);
  // minimap
  L.drawMinimap(miniG, 320);
  // marker
  const mk = $('marker');
  if (h.feeding || G.screen !== 'play') show(mk, false);
  else {
    const m = L.marker(innerWidth, innerHeight);
    show(mk);
    if (!m.on) {
      // keep the edge marker clear of the corner panels
      const hr = $('hudTL').getBoundingClientRect();
      if (m.y < hr.bottom + 30) m.x = Math.max(m.x, hr.right + 34);
      m.x = Math.min(m.x, innerWidth - 110); m.y = clamp(m.y, 76, innerHeight - 96);
    }
    mk.style.left = m.x + 'px'; mk.style.top = m.y + 'px';
    mk.classList.toggle('off', !m.on); mk.classList.toggle('exit', m.kind !== 'agave');
    mk.querySelector('.mArrow').style.transform = `rotate(${m.ang + Math.PI / 2}rad)`;
    const key = m.kind + m.label;
    if (mk.dataset.k !== key) { mk.dataset.k = key; $('markerIcon').innerHTML = icon(m.kind === 'agave' ? 'agave' : (L.sec.roost ? 'roost' : 'exit'), 22); $('markerLabel').textContent = m.label; }
    $('markerDist').textContent = Math.round(m.dist) + ' m';
  }
  // her pup: inside her, growing night by night, or flying ahead once born
  const pb = $('pupBadge'), pg = pb.getContext('2d');
  if (h.hasPup && G.map.batSprite) {
    const B = G.map.batSprite;
    pg.clearRect(0, 0, 128, 128);
    pg.fillStyle = '#10141C'; pg.beginPath(); pg.arc(64, 64, 64, 0, Math.PI * 2); pg.fill();
    pg.save(); pg.translate(64, 70); pg.scale(0.3, 0.3); pg.translate(-B.cx, -B.pivot);
    pg.drawImage(B.c, 0, B.pivot, B.w, B.h - B.pivot, 0, B.pivot, B.w, B.h - B.pivot);
    const f = 0.2 + 0.8 * Math.cos(L.t * 9);
    pg.translate(0, B.pivot); pg.scale(1, f); pg.translate(0, -B.pivot);
    pg.drawImage(B.c, 0, 0, B.w, B.pivot, 0, 0, B.w, B.pivot);
    pg.restore();
  } else if (G.scan) G.scan.drawBadge(pg, 128, pupStage(), L.t, h.warm);
  $('mPup').style.boxShadow = h.warm > 0.05 ? `0 0 ${24 * h.warm}px rgba(255,180,100,${0.6 * h.warm})` : '';
  // two hearts: hers races when she is in danger; the pup's is heard while she drinks
  G.hbT = (G.hbT || 0) - G.lastDt;
  if (h.stress > 0.15 && G.hbT <= 0) { G.hbT = 1 / (1.1 + h.stress * 1.8); sfx('heart'); }
  G.hpT = (G.hpT || 0) - G.lastDt;
  if (h.warm > 0.4 && !h.hasPup && G.hpT <= 0) { G.hpT = 0.3; sfx('heartPup'); }
  // effects
  $('warmFx').style.opacity = h.warm;
  const tired = clamp((35 - h.energy) / 35, 0, 1);
  $('gl').style.filter = tired > 0 ? `saturate(${1 - tired * 0.75}) brightness(${1 - tired * 0.2})` : '';
  $('glare').style.opacity = h.inLight ? 0.85 : 0;
  $('vignette').style.opacity = h.energy < 25 ? 1 : h.energy < 45 ? 0.5 : 0;
  $('frostFx').style.opacity = h.fungus && !h.treated ? 0.35 + h.fungus * 0.5 : 0;
  show('carryBtn', !!h.pupSec); $('carryBtn').classList.toggle('on', !!h.carry);
  checkOffers(L, h);
  $('pollenFx').style.opacity = h.carrying ? 0.35 : 0;
}

// ---------- the loop ----------
let last = performance.now();
const rotateMQ = matchMedia('(orientation: portrait) and (max-width: 600px) and (pointer: coarse)');
const mustRotate = () => rotateMQ.matches;
// on phones, Start also asks for full screen held sideways (Android allows this; iPhone ignores it)
async function goSideways() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); } catch (e) {}
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) {}
}
function step(dt) {
  if (mustRotate()) return;   // upright phone: hold everything until it is turned
  G.lastDt = dt;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) show('toast', false); }
  if (G.paused) { if (G.offer && G.level) G.level.render(); return; }
  const sc = G.screen;
  if (sc === 'intro' && G.level && G.cine) (G.cine.custom ? updateBirth(dt) : updateIntro(dt));
  else if (sc === 'play' && G.level) { G.level.update(dt, readInput()); G.level.render(); updateHud(); }
  else if ((sc === 'transition') && G.level) G.level.render();
  if (['title', 'map', 'pre', 'post', 'ending', 'summary', 'thanks', 'resume'].includes(sc)) {
    updateMapView();
    G.map.update(dt);
    const dpr = c2.width / innerWidth;
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.map.draw(g2, innerWidth, innerHeight);
    if (sc !== 'map' && sc !== 'ending') { g2.fillStyle = 'rgba(8,10,14,.35)'; g2.fillRect(0, 0, innerWidth, innerHeight); }
  } else if (sc === 'meet') {
    const mc = document.querySelector('#panel .meet .card');
    const rc = mc ? mc.getBoundingClientRect() : null;
    const top = rc && innerHeight > innerWidth ? Math.round(rc.top) : 0;
    const left = rc && innerWidth > innerHeight && innerHeight < 520 ? Math.round(rc.right) : 0;
    const key = innerWidth + 'x' + innerHeight + 'x' + top + 'x' + left;
    if (G.scanKey !== key) { G.scanKey = key; G.scan.layout(innerWidth, innerHeight, top ? { bottom: top } : left ? { left } : null); }
    G.scan.update(dt);
    const dpr = c2.width / innerWidth;
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.scan.draw(g2, innerWidth, innerHeight);
    const lab = $('scanLabel');
    if (lab && G.scanLabel && G.scanLabel.t > 0 && G.scan.on) {
      G.scanLabel.t -= dt;
      const [x, y] = G.scan.hotspotScreen(G.scanLabel.h.id);
      lab.style.left = x + 'px'; lab.style.top = (y - G.scan.lens.r * 0.2) + 'px';
      lab.innerHTML = `<b>${G.scanLabel.h.title}</b><span>${G.scanLabel.h.text}</span>`;
      show(lab);
    } else if (lab) show(lab, false);
  } else if (sc === 'nightDone' || sc === 'rest' || sc === 'born' || sc === 'boot') {
    if (G.level && sc !== 'boot') G.level.render();
  }
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  requestAnimationFrame(frame);
  try { step(dt); } catch (e) { if (!G._errLogged) { G._errLogged = true; console.error(e); } }
}

// ---------- start ----------
async function boot() {
  resize();
  setScreen('boot');
  G.map = new MapView(G.owned);
  requestAnimationFrame(frame);
  const [ok] = await Promise.all([setupThree(), loadPhotos()]);
  if (!ok) {
    panel(`<div class="card"><h2>3D could not load</h2><p>This game loads its 3D engine from the internet. Please check the connection and reload.</p><div class="row"><button class="btn primary" onclick="location.reload()">Reload</button></div></div>`);
    return;
  }
  G.LevelClass = (await import('./play.js')).Level;
  G.scan = new ScanView(G.photos.bat);
  if (G.photos.bat) G.map.batSprite = makeBatSprite(G.photos.bat);
  resize();
  const s = store.load();
  if (s && s.levelIdx > 0) {
    setScreen('resume');
    panel(`<div class="card"><div class="kicker">${icon('bat', 18)} Welcome back</div><h2>Continue her journey?</h2>
      <p>She is at stop ${LEVELS[s.levelIdx] ? LEVELS[s.levelIdx].stop + 1 : STOPS.length} of ${STOPS.length}.</p>
      <div class="row"><button class="btn primary" id="contBtn">${icon('play', 18)} Continue</button><button class="btn" id="freshBtn">Start again</button></div></div>`);
    $('contBtn').onclick = () => {
      Object.assign(G, { levelIdx: s.levelIdx, seeds: s.seeds, earned: s.earned, spent: s.spent, owned: new Set(s.owned), pollen: s.pollen, pollinatedTotal: s.pollinatedTotal, tourDone: s.tourDone, foundPup: s.foundPup, born: s.born, gifts: s.gifts || [] });
      G.map.owned = G.owned;
      if (s.session) G.session = s.session;
      if (G.owned.has('leave_field')) { LEVELS[3].sections[0].bloom = 3; LEVELS[3].sections[0].cut = 3; LEVELS[3].sections[0].crisis = false; }
      hidePanel();
      if (s.levelIdx >= LEVELS.length) startEnding(); else showMap(s.levelIdx, false);
    };
    $('freshBtn').onclick = () => { store.clearSave(); hidePanel(); showTitle(); };
  } else showTitle();
}
window.addEventListener('pagehide', () => { logSession(); store.flush(); });

// test hooks
window.__game = {
  G, startLevel, showMap, showMeet, startEnding, buildSection, showQuestions, finishNight,
  tick(dt = 1 / 30, n = 1) { for (let i = 0; i < n; i++) step(dt); },
  get screen() { return G.screen; },
};
boot();
