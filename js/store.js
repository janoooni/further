// Session record, save/resume, and sending answers to the private sheet.
import { SHEET_URL, LOG_COLUMNS } from './config.js';
import { reducedMotion } from './util.js';

const SAVE_KEY = 'further_save_v3';
const QUEUE_KEY = 'further_queue_v3';

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
}));

function deviceType() {
  const w = Math.min(screen.width, screen.height);
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return touch ? (w < 600 ? 'phone' : 'tablet') : 'desktop';
}

export function newSession() {
  return {
    session_id: uid(), started_at: new Date().toISOString(), updated_at: '',
    levels_reached: 0, levels_finished: 0, time_per_level: {}, retries_total: 0, pollinated_total: 0,
    found_pup_on_scan: false, tour_finished: false,
    seeds_earned: 0, seeds_spent: 0, shop_items: [],
    pre_feelings: [], pre_help: '', pre_skipped: false,
    post_feelings: [], post_help: '', post_give: '', post_takeaway: '',
    ended_early: false, last_screen: 'title',
    device_type: deviceType(), reduced_motion: reducedMotion(),
    app_mode: location.protocol === 'file:' ? 'local' : 'hosted',
  };
}

export function sessionRow(s) {
  const row = {
    ...s,
    updated_at: new Date().toISOString(),
    time_per_level_json: JSON.stringify(s.time_per_level),
    shop_items_json: JSON.stringify(s.shop_items),
    seeds_kept: s.seeds_earned - s.seeds_spent,
    pre_feelings: s.pre_feelings.join(', '), post_feelings: s.post_feelings.join(', '),
    seeds_given: s.seeds_spent,
  };
  const out = {};
  for (const c of LOG_COLUMNS) out[c] = row[c] ?? '';
  return out;
}

// ---------- save / resume ----------
export function save(data) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } }
export function load() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; } }
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

// ---------- queue and send ----------
function readQ() { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch (e) { return []; } }
function writeQ(q) { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-200))); } catch (e) { /* ignore */ } }

export function enqueue(kind, payload) {
  const q = readQ();
  // keep only the newest snapshot of each session; every feedback entry is kept
  const item = { kind, payload, at: Date.now() };
  const filtered = kind === 'session' ? q.filter(x => !(x.kind === 'session' && x.payload.session_id === payload.session_id)) : q;
  filtered.push(item);
  writeQ(filtered);
  flush();
}

let flushing = false;
export async function flush() {
  // ?nosend: for testing, nothing leaves this device
  if (typeof location !== 'undefined' && /[?&]nosend/.test(location.search)) return;
  if (flushing || !SHEET_URL || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  flushing = true;
  try {
    let q = readQ();
    while (q.length) {
      const item = q[0];
      // text/plain + no-cors: a "simple" request Apps Script accepts from any page, even a local file
      await fetch(SHEET_URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(item) });
      q = readQ();
      const i = q.findIndex(x => x.at === item.at && x.kind === item.kind);
      if (i >= 0) q.splice(i, 1);
      writeQ(q);
    }
  } catch (e) { /* offline: try again later */ }
  flushing = false;
}

export function pendingCount() { return readQ().length; }

if (typeof window !== 'undefined') {
  window.addEventListener('online', flush);
  setInterval(flush, 20000);
}
