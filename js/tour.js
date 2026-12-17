// A guided tour: the screen dims, one thing at a time is highlighted, Next, Next.
import { icon } from './icons.js';

const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export const TOURS = {
  map: [
    { sel: null, icon: 'map', title: 'Her route north', text: 'This map follows one mother bat on her journey. It starts as a sketch.' },
    { sel: '#stopCard', icon: 'cave', title: 'Tonight’s stop', text: 'Where she roosts tonight, and what she needs to do.' },
    { sel: '.legend', icon: 'heal', title: 'The map heals', text: 'Where she flies and pollinates agave, the land fills with colour.' },
    { sel: '#shopBtn', icon: 'seed', title: 'Help the route', text: 'Seeds you earn can plant agave, dim lights and more.' },
    { sel: '#corner', icon: 'feedback', title: 'Any time', text: 'Open this guide, send feedback, or end the game whenever you like.' },
  ],
  play: [
    { sel: '#ctrlHint', icon: 'bat', title: 'You are her', text: TOUCH ? 'She flies forward on her own. Drag your finger left or right to steer. Stuck? Hold Back up.' : 'She flies forward on her own. Steer with the mouse or arrow keys. Stuck? Hold the down arrow to back up.' },
    { sel: '#echoBtn', icon: 'echo', title: 'Echo', text: (TOUCH ? 'Tap this button, or tap the screen.' : 'Click, tap or press Space.') + ' For a moment, her call lights up the rock around her. Then it is dark again.' },
    { sel: '#quest', icon: 'agave', title: 'Tonight\u2019s goal', text: 'Only a few agave are in flower, hidden in side passages. A sweet, warm echo means one is close. Gold scent drifts out near it.' },
    { sel: '#mPup', icon: 'pup', title: 'Her pup', text: 'Her pup, growing inside her. Listen: when she drinks, you can hear its heart.' },
    { sel: '#mPollen', icon: 'pollen', title: 'Pollen', text: 'Drinking puts pollen on her face. Carry it to a different flowering agave to pollinate it.' },
    { sel: '#mEnergy', icon: 'energy', title: 'Energy', text: 'Flying and bumping walls use energy. Nectar fills it up.' },
    { sel: '#miniWrap', icon: 'compass', title: 'Echo map and dawn', text: 'Passages you echo are drawn here. The ring fills as dawn comes.' },
    { sel: '#marker', icon: 'route', title: 'Compass', text: 'Points straight at the way out, or a flower you heard. Not the path: mazes have dead ends.' },
  ],
};

export function runTour(steps, onDone) {
  const root = document.getElementById('tour');
  let i = 0;
  root.classList.remove('hidden');
  const close = () => { root.classList.add('hidden'); root.innerHTML = ''; window.removeEventListener('resize', show); window.removeEventListener('keydown', key, true); onDone && onDone(); };
  const key = (e) => { if (e.key === 'ArrowRight' || e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); next(); } else if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowLeft') { e.stopPropagation(); if (i > 0) { i--; show(); } } else if (e.key === ' ') { e.stopPropagation(); e.preventDefault(); } };
  const next = () => { if (i < steps.length - 1) { i++; show(); } else close(); };
  function show() {
    const s = steps[i];
    const W = innerWidth, H = innerHeight;
    let r = null;
    const el = s.sel ? document.querySelector(s.sel) : null;
    if (el && !el.classList.contains('hidden') && el.offsetParent !== null) {
      const b = el.getBoundingClientRect();
      if (b.width > 0) r = { x: b.left - 10, y: b.top - 10, w: b.width + 20, h: b.height + 20 };
    }
    const hole = r ? `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="18" fill="black"/>` : '';
    // card position: beside the highlight, kept on screen
    const cw = Math.min(380, W - 28), ch = 210;
    let cx = (W - cw) / 2, cy = (H - ch) / 2;
    if (r) {
      if (r.y + r.h + ch + 16 < H) cy = r.y + r.h + 14; else cy = Math.max(14, r.y - ch - 14);
      cx = Math.min(W - cw - 14, Math.max(14, r.x + r.w / 2 - cw / 2));
      if (r.h > H * 0.5) { cy = (H - ch) / 2; cx = r.x + r.w + 14 + cw < W ? r.x + r.w + 14 : Math.max(14, r.x - cw - 14); }
    }
    const last = i === steps.length - 1;
    root.innerHTML = `
      <svg width="${W}" height="${H}"><defs><mask id="tm"><rect width="100%" height="100%" fill="white"/>${hole}</mask></defs>
        <rect width="100%" height="100%" fill="rgba(4,6,10,.72)" mask="url(#tm)"/></svg>
      ${r ? `<div class="ringHi" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px"></div>` : ''}
      <div class="tcard" role="dialog" aria-live="polite" style="left:${cx}px;top:${cy}px">
        <div class="thead"><div class="ticon">${icon(s.icon, 26)}</div><h4>${s.title}</h4></div>
        <p>${s.text}</p>
        <div class="tfoot">
          <div class="tsteps">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
          <div class="tbtns">
            ${i > 0 ? '<button class="tbtn" id="tBack" type="button">Back</button>' : '<button class="tskip" id="tSkip" type="button">Skip guide</button>'}
            <button class="tbtn primary" id="tNext" type="button">${last ? 'Got it' : 'Next'}</button>
          </div>
        </div>
      </div>`;
    root.querySelector('#tNext').onclick = next;
    const back = root.querySelector('#tBack'); if (back) back.onclick = () => { i--; show(); };
    const skip = root.querySelector('#tSkip'); if (skip) skip.onclick = close;
    root.querySelector('#tNext').focus();
  }
  window.addEventListener('resize', show);
  window.addEventListener('keydown', key, true);
  show();
  return { close };
}
