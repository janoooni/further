// "Meet her": a real photo of a mexican long-nosed bat. Switch on the scanner and an x-ray lens
// follows the pointer, showing her skeleton, and the pup curled inside her.
// Anatomy is laid over the photo in its own pixel coordinates (670 x 457).
import { clamp } from './util.js';

const PW = 670, PH = 457;
// key points (photo pixels)
const A = {
  snout: [437, 313], skullBack: [394, 300], eye: [414, 309],
  neck: [386, 306], shoulder: [362, 298], hip: [283, 338],
  elbow: [326, 272], wrist: [362, 203],
  d3: [[338, 160], [300, 118], [262, 86]], d4: [[328, 172], [303, 166], [281, 163]], d5: [[333, 198], [306, 222], [276, 244]],
  thumb: [370, 194],
  farElbow: [352, 268], farWrist: [381, 196], farTip: [[364, 150], [338, 99]],
  knee: [264, 352], foot: [247, 362],
  belly: [309, 332],
};
export const HOTSPOTS = [
  { id: 'pup', at: A.belly, r: 26, title: 'Oh! She\u2019s pregnant.', short: 'Something inside her', found: 'Her pup', text: 'One pup, curled up and growing. She is carrying it north.' },
  { id: 'skull', at: [416, 309], r: 18, title: 'A long nose', short: 'Her head', found: 'A long nose', text: 'A long snout and a very long tongue reach deep into agave flowers.' },
  { id: 'wing', at: [322, 170], r: 34, title: 'Wings are hands', short: 'Her wing', found: 'Wings are hands', text: 'Long finger bones hold up her wings.' },
];

// Scratch-to-reveal: where the scanner has passed stays revealed, like rubbing a coin over paper.
const MS = 2;                       // mask resolution, per photo pixel
const BRUSH = 24;                   // brush radius in photo pixels

export class ScanView {
  constructor(img) {
    this.img = img;
    this.on = false;
    this.lens = { x: -999, y: -999, r: 48 };
    this.t = 0;
    this.stage = 0.6;
    this.found = new Set();
    this.onFind = null;
    this.last = null;
    this.checkT = 0;
    this.surprise = -1;
    this.mask = document.createElement('canvas'); this.mask.width = PW * MS; this.mask.height = PH * MS;
    this.mg = this.mask.getContext('2d', { willReadFrequently: true });
    this.layer = document.createElement('canvas'); this.layer.width = PW * MS; this.layer.height = PH * MS;
    this.lg = this.layer.getContext('2d');
    this.base = null;               // the photo as an x-ray: grey, cold, with bones
    this.layout(innerWidth, innerHeight);
  }

  layout(W, H, free) {
    if (free !== undefined) this.free = free; else free = this.free;
    // upright phone: fit her into the space above the card
    if (free && free.bottom > 160 && H > W) {
      const top = 56, h = free.bottom - top - 8;
      const s = Math.min((h * 0.98) / 330, (W * 0.98) / 230);
      this.box = { s, ox: W * 0.5 - 335 * s, oy: top + h * 0.5 - 232 * s };
      this.lens.r = BRUSH * s;
      return this.box;
    }
    // sideways phone: fit her into the space right of the card
    if (free && free.left && W > H && H < 520) {
      const x0 = free.left + 8, w = W - x0 - 8, h = H - 16;
      const s = Math.min((h * 0.98) / 330, (w * 0.95) / 230);
      this.box = { s, ox: x0 + w * 0.5 - 335 * s, oy: H * 0.5 - 232 * s };
      this.lens.r = BRUSH * s;
      return this.box;
    }
    const narrow = W < 760;
    const s = narrow ? Math.min((H * 0.5) / 330, (W * 0.9) / 230) : Math.min((H * 0.82) / 330, (W * 0.42) / 230);
    const cx = 335, cy = 232;
    this.box = { s, ox: (narrow ? W * 0.5 : W * 0.6) - cx * s, oy: (narrow ? H * 0.33 : H * 0.52) - cy * s };
    this.lens.r = BRUSH * s;
    return this.box;
  }
  toPhoto(x, y) { const b = this.box; return [(x - b.ox) / b.s, (y - b.oy) / b.s]; }
  toScreen(px, py) { const b = this.box; return [b.ox + px * b.s, b.oy + py * b.s]; }

  // every pointer move paints the mask along the stroke
  pointer(x, y) {
    this.lens.x = x; this.lens.y = y;
    if (!this.on) { this.last = null; return; }
    const [px, py] = this.toPhoto(x, y);
    const from = this.last || [px, py];
    const d = Math.hypot(px - from[0], py - from[1]), n = Math.max(1, Math.ceil(d / (BRUSH * 0.3)));
    for (let i = 1; i <= n; i++) this.stamp(from[0] + (px - from[0]) * i / n, from[1] + (py - from[1]) * i / n);
    this.last = [px, py];
  }
  lift() { this.last = null; }
  stamp(px, py) {
    const g = this.mg, r = BRUSH * MS, x = px * MS, y = py * MS;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  revealedAt(h) {
    const r = h.r * MS, x0 = Math.round(h.at[0] * MS - r), y0 = Math.round(h.at[1] * MS - r), n = Math.round(r * 2);
    const d = this.mg.getImageData(x0, y0, n, n).data;
    let tot = 0, on = 0;
    for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) {
      if ((x - r) ** 2 + (y - r) ** 2 > r * r) continue;
      tot++; if (d[(y * n + x) * 4 + 3] > 150) on++;
    }
    return tot ? on / tot : 0;
  }
  revealedTotal() {
    const d = this.mg.getImageData(0, 0, this.mask.width, this.mask.height).data;
    let on = 0, tot = 0;
    for (let i = 3; i < d.length; i += 64) { tot++; if (d[i] > 150) on++; }
    return on / tot;
  }

  update(dt) {
    this.t += dt;
    if (this.surprise >= 0) this.surprise += dt;
    this.checkT -= dt;
    if (!this.on || this.checkT > 0) return;
    this.checkT = 0.2;
    for (const h of HOTSPOTS) {
      if (this.found.has(h.id)) continue;
      if (this.revealedAt(h) >= 0.35) {
        this.found.add(h.id);
        if (h.id === 'pup') this.surprise = 0;
        this.onFind && this.onFind(h);
      }
    }
  }

  buildBase() {
    const c = document.createElement('canvas'); c.width = PW * MS; c.height = PH * MS;
    const g = c.getContext('2d');
    g.fillStyle = '#01050A'; g.fillRect(0, 0, c.width, c.height);
    g.globalAlpha = 0.8;
    g.filter = 'grayscale(1) contrast(1.6) brightness(0.7) blur(0.6px)';
    g.drawImage(this.img, 0, 0, c.width, c.height);
    g.filter = 'none'; g.globalAlpha = 1;
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#5FA8D8'; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    g.save(); g.scale(MS, MS); this.drawBones(g); g.restore();
    this.base = c;
  }

  draw(g, W, H) {
    const b = this.layout(W, H);
    const bg = g.createRadialGradient(W * 0.55, H * 0.5, 50, W * 0.55, H * 0.5, Math.max(W, H) * 0.8);
    bg.addColorStop(0, '#0B0D12'); bg.addColorStop(1, '#020203');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter';
    g.drawImage(this.img, b.ox, b.oy, PW * b.s, PH * b.s);
    g.restore();
    // the x-ray, only where the scanner has been
    if (!this.base) this.buildBase();
    const L = this.lg;
    L.globalCompositeOperation = 'source-over';
    L.clearRect(0, 0, this.layer.width, this.layer.height);
    L.drawImage(this.base, 0, 0);
    L.save(); L.scale(MS, MS); this.drawPupOn(L); L.restore();
    L.globalCompositeOperation = 'destination-in';
    L.drawImage(this.mask, 0, 0);
    g.drawImage(this.layer, b.ox, b.oy, PW * b.s, PH * b.s);
    // the surprise: a soft coral outline breathing around the pup
    if (this.surprise >= 0) {
      const [cx, cy] = this.toScreen(A.belly[0], A.belly[1]);
      const k = Math.min(1, this.surprise / 0.6), pulse = 1 + Math.sin(this.surprise * 3) * 0.06;
      g.save();
      g.strokeStyle = `rgba(238,97,89,${0.9 * k})`; g.lineWidth = 2.5; g.shadowColor = '#EE6159'; g.shadowBlur = 16;
      g.beginPath(); g.ellipse(cx, cy, 30 * b.s * pulse, 24 * b.s * pulse, -0.35, 0, Math.PI * 2); g.stroke();
      g.restore();
    }
    if (!this.on || this.lens.x < -500) return;
    // the scanner head
    const { x, y, r } = this.lens;
    g.save();
    g.lineWidth = 2; g.strokeStyle = 'rgba(160,220,255,.9)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1; g.strokeStyle = 'rgba(160,220,255,.35)';
    g.beginPath(); g.arc(x, y, r + 6, 0, Math.PI * 2); g.stroke();
    const sweep = (this.t * 1.4) % 1;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
    const sy = y - r + sweep * r * 2;
    const sl = g.createLinearGradient(0, sy - 14, 0, sy + 1);
    sl.addColorStop(0, 'rgba(140,220,255,0)'); sl.addColorStop(1, 'rgba(140,220,255,.35)');
    g.fillStyle = sl; g.fillRect(x - r, sy - 14, r * 2, 15);
    g.restore();
  }

  drawBones(g) {
    const bone = (pts, w) => {
      g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
      g.lineWidth = w; g.stroke();
    };
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(235,248,255,.92)'; g.shadowColor = 'rgba(150,215,255,.9)'; g.shadowBlur = 6;
    // skull: rounded braincase and a long, slender snout
    g.beginPath(); g.ellipse(399, 302, 10, 8.5, 0.15, 0, Math.PI * 2); g.lineWidth = 1.8; g.stroke();
    g.beginPath(); g.moveTo(407, 297); g.quadraticCurveTo(424, 303, 438, 310); g.moveTo(406, 308); g.quadraticCurveTo(422, 312, 436, 315); g.stroke();
    g.beginPath(); g.moveTo(398, 311); g.quadraticCurveTo(418, 318, 434, 318); g.lineWidth = 1.3; g.stroke();   // jaw
    g.beginPath(); g.arc(412, 305, 3.2, 0, Math.PI * 2); g.lineWidth = 1.1; g.stroke();                           // eye socket
    // spine: vertebrae as small beads
    const spine = [[390, 307], [376, 301], [360, 300], [343, 304], [326, 310], [309, 318], [295, 327], [283, 336], [272, 344]];
    g.fillStyle = 'rgba(235,248,255,.9)';
    for (let i = 0; i < spine.length - 1; i++) {
      const [x0, y0] = spine[i], [x1, y1] = spine[i + 1];
      for (let k = 0; k < 3; k++) { const t = k / 3; g.beginPath(); g.ellipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 2.2, 1.6, Math.atan2(y1 - y0, x1 - x0), 0, Math.PI * 2); g.fill(); }
    }
    // ribs
    for (let k = 0; k < 9; k++) {
      const t = k / 8, sx = 372 - t * 36, sy = 301 + t * 6;
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx - 4, sy + 16, sx - 12 + t * 3, sy + 22 - t * 2); g.lineWidth = 1; g.stroke();
    }
    g.beginPath(); g.moveTo(372, 323); g.lineTo(334, 330); g.lineWidth = 1.3; g.stroke(); // sternum
    // pelvis and legs
    g.beginPath(); g.ellipse(283, 339, 9, 5, -0.4, 0, Math.PI * 2); g.lineWidth = 1.4; g.stroke();
    bone([A.hip, A.knee, A.foot], 1.6);
    bone([A.foot, [240, 366]], 0.9); bone([A.foot, [241, 360]], 0.9); bone([A.foot, [242, 370]], 0.9);
    // near wing
    bone([A.shoulder, A.elbow], 2.4);
    bone([A.elbow, A.wrist], 2.0);
    bone([A.wrist, ...A.d3], 1.4); bone([A.wrist, ...A.d4], 1.3); bone([A.wrist, ...A.d5], 1.3);
    bone([A.wrist, A.thumb], 1.2);
    for (const d of [A.d3, A.d4, A.d5]) for (const j of d.slice(0, 2)) { g.beginPath(); g.arc(j[0], j[1], 1.6, 0, Math.PI * 2); g.fill(); }
    // far wing, fainter
    g.globalAlpha = 0.5;
    bone([[355, 296], A.farElbow, A.farWrist], 1.6); bone([A.farWrist, ...A.farTip], 1.1);
    g.restore();
  }

  drawPupOn(g) {
    const [cx, cy] = A.belly;
    const s = 0.55 + this.stage * 0.5;
    const beat = 1 + 0.06 * Math.max(0, Math.sin(this.t * 9)) * (Math.sin(this.t * 4.5) > 0 ? 1 : 0.3);
    g.save();
    g.translate(cx, cy); g.scale(s * beat, s * beat); g.rotate(-0.35);
    // womb
    const wg = g.createRadialGradient(0, 0, 4, 0, 0, 26);
    wg.addColorStop(0, 'rgba(255,200,150,.30)'); wg.addColorStop(1, 'rgba(255,200,150,0)');
    g.fillStyle = wg; g.beginPath(); g.ellipse(0, 0, 26, 21, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,225,195,.65)'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, 22, 17, 0, 0, Math.PI * 2); g.stroke();
    // the pup: curled, head tucked, wings folded
    g.strokeStyle = 'rgba(255,240,225,.95)'; g.fillStyle = 'rgba(255,236,220,.85)'; g.lineCap = 'round';
    g.shadowColor = 'rgba(255,200,160,.9)'; g.shadowBlur = 5;
    g.beginPath(); g.ellipse(7, -4, 6.5, 5.2, 0.4, 0, Math.PI * 2); g.lineWidth = 1.3; g.stroke();   // head
    g.beginPath(); g.moveTo(12, -1); g.quadraticCurveTo(15, 2, 13, 5); g.stroke();                    // little snout
    g.beginPath(); g.arc(8.5, -5, 1.3, 0, Math.PI * 2); g.fill();                                        // eye
    // curled spine
    g.beginPath(); g.moveTo(2, -6); g.bezierCurveTo(-10, -10, -16, 2, -8, 9); g.bezierCurveTo(-2, 13, 6, 10, 7, 6); g.lineWidth = 1.5; g.stroke();
    for (let k = 0; k < 9; k++) {
      const t = k / 8;
      const x = (1 - t) ** 3 * 2 + 3 * (1 - t) ** 2 * t * -10 + 3 * (1 - t) * t * t * -16 + t ** 3 * -8;
      const y = (1 - t) ** 3 * -6 + 3 * (1 - t) ** 2 * t * -10 + 3 * (1 - t) * t * t * 2 + t ** 3 * 9;
      g.beginPath(); g.arc(x, y, 0.9, 0, Math.PI * 2); g.fill();
    }
    // folded wing bones
    g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(-2, -2); g.lineTo(-9, 2); g.lineTo(-4, 6); g.moveTo(-9, 2); g.lineTo(-11, -3); g.moveTo(-9, 2); g.lineTo(-12, 5); g.stroke();
    // heart
    g.shadowColor = 'rgba(255,120,110,1)'; g.shadowBlur = 8;
    g.fillStyle = `rgba(255,110,100,${0.6 + 0.4 * (beat - 1) / 0.06})`;
    g.beginPath(); g.arc(-1, 3, 1.8, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  // where to point the "Her pup" label on screen
  // a small round x-ray of the pup, for the HUD: it grows night by night, and its heart beats
  drawBadge(g, S, stage, t, warm = 0) {
    const os = this.stage, ot = this.t;
    this.stage = stage; this.t = t;
    g.save();
    g.clearRect(0, 0, S, S);
    const bg = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
    bg.addColorStop(0, warm > 0.05 ? `rgba(90,52,24,${0.6 + warm * 0.4})` : 'rgba(18,36,52,1)'); bg.addColorStop(1, 'rgba(4,8,14,1)');
    g.fillStyle = bg; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); g.clip();
    g.translate(S / 2, S / 2); g.scale(S / 62, S / 62); g.translate(-A.belly[0], -A.belly[1]);
    this.drawPupOn(g);
    g.restore();
    this.stage = os; this.t = ot;
  }
  hotspotScreen(id) { const h = HOTSPOTS.find(x => x.id === id); return this.toScreen(h.at[0], h.at[1]); }
  setStage(k) { this.stage = clamp(k, 0, 1); }
}
