// The route map. It starts as a pencil sketch on paper. Wherever she has flown and fed,
// the land "heals" into colour: real terrain shading, forests, desert and sea.
import { STOPS, UI } from './config.js';
import { clamp, rng, hash } from './util.js';
import { iconImage } from './icons.js';

export const MW = 1600, MH = 900;
const LON0 = -103.4, LAT_MIN = 16.0, LAT_MAX = 35.0;
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI / 180) / 2));
const Y0 = merc(LAT_MAX), Y1 = merc(LAT_MIN);
const SCALE = (MH - 40) / (Y0 - Y1);
export function project(lon, lat) {
  return [MW / 2 + ((lon - LON0) * Math.PI / 180) * SCALE + 150, 20 + (Y0 - merc(lat)) * SCALE];
}
function unproject(x, y) {
  const lon = (x - MW / 2 - 150) / SCALE * 180 / Math.PI + LON0;
  const my = Y0 - (y - 20) / SCALE;
  const lat = (2 * Math.atan(Math.exp(my)) - Math.PI / 2) * 180 / Math.PI;
  return [lon, lat];
}

function catmull(pts, segs = 28) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < segs; k++) {
      const t = k / segs, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// Rough land cover by place, for the healed colour map.
function landColor(lon, lat, n) {
  let c;
  const smo = lon > -101.3 && lon < -98.6 && lat > 21 && lat < 27.5;             // Sierra Madre Oriental
  const smoc = lon > -108.5 && lon < -104.2 && lat > 20.5 && lat < 30.5;          // Sierra Madre Occidental
  const volc = lat > 18.6 && lat < 20.4 && lon > -104.5 && lon < -96.5;           // volcanic belt
  const desert = lat > 23.5 && lon < -100.8 && lon > -112 && !smoc;               // Chihuahuan and Sonoran
  if (lat < 21.5 && !volc) c = [104, 122, 70];                                    // tropical dry forest
  else if (volc) c = [78, 104, 62];
  else if (smo) c = [76, 98, 58];
  else if (smoc) c = [88, 102, 64];
  else if (desert) c = lat > 31 && lon < -110 ? [176, 152, 112] : [172, 150, 110];
  else if (lon > -99) c = [112, 128, 80];                                          // Gulf plain
  else c = [150, 138, 98];                                                         // high plateau scrub
  if (lat > 31.3 && lon > -110) c = [160, 152, 104];                              // US grassland
  const k = 0.88 + n * 0.24;
  return [c[0] * k, c[1] * k, c[2] * k];
}

// Small drawn symbols, like a hand-drawn atlas. In the healed map they take colour.
function glyph(g, kind, x, y, s, color) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.lineWidth = 1.3 / s; g.lineJoin = 'round'; g.lineCap = 'round';
  const ink = color ? color.ink : '#2F2C28', fill = color ? color.fill : '#F4F0E6';
  g.strokeStyle = ink; g.fillStyle = fill;
  if (kind === 'pine') {
    g.beginPath(); g.moveTo(0, -12); g.lineTo(5, -4); g.lineTo(3, -4); g.lineTo(7, 3); g.lineTo(-7, 3); g.lineTo(-3, -4); g.lineTo(-5, -4); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, 3); g.lineTo(0, 6); g.stroke();
  } else if (kind === 'mount') {
    g.beginPath(); g.moveTo(-11, 5); g.lineTo(-2, -9); g.lineTo(3, -2); g.lineTo(6, -6); g.lineTo(12, 5); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-2, -9); g.lineTo(-4, -2); g.moveTo(-2, -9); g.lineTo(1, -4); g.stroke();
  } else if (kind === 'cactus') {
    g.beginPath(); g.moveTo(-1.5, 5); g.lineTo(-1.5, -8); g.quadraticCurveTo(0, -10, 1.5, -8); g.lineTo(1.5, 5);
    g.moveTo(-1.5, 0); g.lineTo(-4, 0); g.lineTo(-4, -4); g.moveTo(1.5, -2); g.lineTo(4, -2); g.lineTo(4, -6); g.stroke();
  } else if (kind === 'tree') {
    g.beginPath(); g.arc(0, -5, 5, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 5); g.stroke();
  } else if (kind === 'grass') {
    g.beginPath(); for (const dx of [-4, -1, 2, 5]) { g.moveTo(dx, 4); g.quadraticCurveTo(dx + 1, -2, dx + 2.5, -5); } g.stroke();
  } else if (kind === 'agave') {
    g.beginPath(); for (let i = -3; i <= 3; i++) { g.moveTo(0, 4); g.quadraticCurveTo(i * 2, 0, i * 3.2, -3 + Math.abs(i) * 1.6); } g.stroke();
    g.beginPath(); g.moveTo(0, 4); g.lineTo(0, -16); g.stroke();
    if (color && color.bloom) { g.fillStyle = color.bloom; for (const [bx, by] of [[-3, -10], [3, -12], [-2.5, -14], [2.5, -15], [0, -17]]) { g.beginPath(); g.arc(bx, by, 1.8, 0, Math.PI * 2); g.fill(); } }
  }
  g.restore();
}

const GLYPH_COLORS = {
  pine: { ink: '#1F3320', fill: '#3F6A3A' }, mount: { ink: '#4A3C2E', fill: '#9C8566' }, cactus: { ink: '#2F5A33', fill: '#2F5A33' },
  tree: { ink: '#3A4E2A', fill: '#6F8C48' }, grass: { ink: '#7A7040', fill: '#7A7040' }, agave: { ink: '#4E7A6E', fill: '#4E7A6E', bloom: '#F2B544' },
};

export class MapView {
  constructor(owned) {
    this.owned = owned;
    this.stopPts = STOPS.map(s => project(s.lon, s.lat));
    this.route = catmull(this.stopPts);
    this.routeBack = catmull(this.stopPts.slice().reverse().map(([x, y]) => [x + 12, y + 8]));
    this.heal = STOPS.map(() => 0);          // 0..1 per stop
    this.healTarget = STOPS.map(() => 0);
    this.routeHeal = 0; this.routeHealTarget = 0; // along the outbound line, 0..1
    this.backHeal = 0;
    this.bat = { line: this.route, u: 0 };
    this.anim = null; this.t = 0;
    this.cur = 0;
    this.rs = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    this.sketch = this.layer(); this.color = this.layer(); this.mask = this.layer(); this.comp = this.layer();
    this.glyphs = this.makeGlyphs();
    this.ready = false;
    const R = window.RELIEF;
    const img = new Image();
    img.onload = () => { this.relief = img; this.build(); };
    img.onerror = () => this.build();
    if (R && R.url) img.src = R.url; else this.build();
    this.dirty = true;
  }
  layer() { const c = document.createElement('canvas'); c.width = MW * this.rs; c.height = MH * this.rs; const g = c.getContext('2d'); g.setTransform(this.rs, 0, 0, this.rs, 0, 0); return { c, g }; }

  uOf(i) { return i / (STOPS.length - 1); }

  makeGlyphs() {
    const r = rng(77), out = [];
    for (let i = 0; i < 520; i++) {
      const x = 40 + r() * (MW - 80), y = 30 + r() * (MH - 60);
      const [lon, lat] = unproject(x, y);
      if (!this.isLand(lon, lat)) continue;
      const smo = lon > -101.3 && lon < -98.6 && lat > 21 && lat < 27.5;
      const smoc = lon > -108.5 && lon < -104.2 && lat > 20.5 && lat < 30.5;
      const desert = lat > 23.5 && lon < -100.8 && lon > -112 && !smoc;
      let kind;
      if (smo || smoc) kind = r() < 0.55 ? 'pine' : 'mount';
      else if (desert) kind = r() < 0.6 ? 'cactus' : (r() < 0.5 ? 'agave' : 'mount');
      else if (lat > 31) kind = 'grass';
      else if (lat < 21.5) kind = r() < 0.7 ? 'tree' : 'agave';
      else kind = r() < 0.5 ? 'agave' : 'grass';
      // keep clear of the stop labels
      if (this.stopPts.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 46)) continue;
      out.push({ x, y, kind, s: 0.9 + r() * 0.5 });
    }
    return out;
  }

  isLand(lon, lat) {
    if (!this.landPath) return true;
    const [x, y] = project(lon, lat);
    return this.landCtx.isPointInPath(this.landPath, x, y, 'evenodd');
  }

  build() {
    const G = window.GEO;
    const land = new Path2D();
    const addPoly = (p2, geom) => {
      const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
      for (const poly of polys) for (const ring of poly) ring.forEach(([lo, la], i) => { const [x, y] = project(lo, la); i ? p2.lineTo(x, y) : p2.moveTo(x, y); });
    };
    const lines = (p2, geom) => {
      const ls = geom.type === 'LineString' ? [geom.coordinates] : geom.type === 'MultiLineString' ? geom.coordinates : [];
      for (const l of ls) l.forEach(([lo, la], i) => { const [x, y] = project(lo, la); i ? p2.lineTo(x, y) : p2.moveTo(x, y); });
    };
    if (G) for (const f of G.admin0.features) addPoly(land, f.geometry);
    this.landPath = land;
    this.landCtx = document.createElement('canvas').getContext('2d');
    this.glyphs = this.makeGlyphs();
    const borders = new Path2D(), states = new Path2D(), rivers = new Path2D();
    if (G) {
      for (const f of G.admin0.features) addPoly(borders, f.geometry);
      for (const f of G.admin1.features) addPoly(states, f.geometry);
      for (const f of G.rivers.features) lines(rivers, f.geometry);
    }

    // relief shading masks from the shaded-relief image
    let shade = null, lit = null, rx = 0, ry = 0, rw = 0, rh = 0;
    if (this.relief) {
      const [[lo0, la0], , [lo1, la1]] = window.RELIEF.coordinates;
      [rx, ry] = project(lo0, la0); const [x1, y1] = project(lo1, la1); rw = x1 - rx; rh = y1 - ry;
      const w = this.relief.width, h = this.relief.height;
      const src = document.createElement('canvas'); src.width = w; src.height = h;
      const sg = src.getContext('2d'); sg.drawImage(this.relief, 0, 0);
      const d = sg.getImageData(0, 0, w, h).data;
      shade = document.createElement('canvas'); shade.width = w; shade.height = h;
      lit = document.createElement('canvas'); lit.width = w; lit.height = h;
      const sd = shade.getContext('2d').createImageData(w, h), ld = lit.getContext('2d').createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        const l = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765, a = d[i * 4 + 3] / 255;
        sd.data[i * 4 + 3] = 255 * a * clamp((0.55 - l) * 2.2, 0, 1);
        ld.data[i * 4] = ld.data[i * 4 + 1] = ld.data[i * 4 + 2] = 255; ld.data[i * 4 + 3] = 255 * a * clamp((l - 0.5) * 2, 0, 1);
      }
      shade.getContext('2d').putImageData(sd, 0, 0); lit.getContext('2d').putImageData(ld, 0, 0);
    }

    // ---------- sketch ----------
    {
      const g = this.sketch.g;
      g.fillStyle = '#EEE8DB'; g.fillRect(0, 0, MW, MH);
      this.paperGrain(g, 0.07);
      // sea: pencil wave lines
      g.save();
      const sea = new Path2D(); sea.rect(0, 0, MW, MH); sea.addPath(land);
      g.clip(sea, 'evenodd');
      g.strokeStyle = 'rgba(70,80,95,.2)'; g.lineWidth = 0.9;
      for (let y = 14; y < MH; y += 19) {
        g.beginPath();
        for (let x = 0; x <= MW; x += 6) { const yy = y + Math.sin(x * 0.05 + y) * 1.6; x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
        g.stroke();
      }
      g.restore();
      // relief: graphite hatching in the shadows
      if (shade) {
        const hc = document.createElement('canvas'); hc.width = MW; hc.height = MH;
        const hg = hc.getContext('2d');
        hg.strokeStyle = 'rgba(40,38,34,.9)'; hg.lineWidth = 0.8;
        for (let k = -MH; k < MW; k += 4) { hg.beginPath(); hg.moveTo(k, MH); hg.lineTo(k + MH * 0.7, 0); hg.stroke(); }
        hg.globalCompositeOperation = 'destination-in';
        hg.drawImage(shade, rx, ry, rw, rh);
        g.save(); g.clip(land, 'evenodd'); g.globalAlpha = 0.55; g.drawImage(hc, 0, 0); g.restore();
      }
      // coast and borders, drawn twice with a slight wobble like pencil
      for (const [p2, w, a] of [[states, 0.6, 0.25], [borders, 1.2, 0.75]]) {
        for (const o of [[0, 0], [0.6, -0.4]]) { g.save(); g.translate(o[0], o[1]); g.strokeStyle = `rgba(45,42,38,${a})`; g.lineWidth = w; g.stroke(p2); g.restore(); }
      }
      g.strokeStyle = 'rgba(60,70,85,.45)'; g.lineWidth = 0.8; g.stroke(rivers);
      for (const gl of this.glyphs) glyph(g, gl.kind, gl.x, gl.y, gl.s, null);
      this.labels(g, '#3A3631');
    }

    // ---------- colour ----------
    {
      const g = this.color.g;
      const sea = g.createLinearGradient(0, 0, 0, MH);
      sea.addColorStop(0, '#1B3F5C'); sea.addColorStop(1, '#174A6A');
      g.fillStyle = sea; g.fillRect(0, 0, MW, MH);
      // shallow water near the coast
      g.save(); g.shadowColor = 'rgba(70,140,160,.9)'; g.shadowBlur = 30; g.fillStyle = '#2E6A82'; g.fill(land, 'evenodd'); g.restore();
      // land cover
      const lw = 400, lh = 225, lc = document.createElement('canvas'); lc.width = lw; lc.height = lh;
      const lg = lc.getContext('2d'), id = lg.createImageData(lw, lh);
      for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
        const [lon, lat] = unproject(x / lw * MW, y / lh * MH);
        const n = (hash(x * 7 + Math.floor(y / 3) * 3, 2) + hash(Math.floor(x / 5), Math.floor(y / 5)) ) / 2;
        const c = landColor(lon, lat, n);
        const i = (y * lw + x) * 4; id.data[i] = c[0]; id.data[i + 1] = c[1]; id.data[i + 2] = c[2]; id.data[i + 3] = 255;
      }
      lg.putImageData(id, 0, 0);
      g.save(); g.clip(land, 'evenodd');
      g.imageSmoothingEnabled = true; g.filter = 'blur(6px)'; g.drawImage(lc, -10, -10, MW + 20, MH + 20); g.filter = 'none';
      if (shade) {
        g.globalAlpha = 0.75; g.globalCompositeOperation = 'multiply';
        const sc = document.createElement('canvas'); sc.width = shade.width; sc.height = shade.height;
        const scg = sc.getContext('2d'); scg.fillStyle = '#2A2A30'; scg.fillRect(0, 0, sc.width, sc.height); scg.globalCompositeOperation = 'destination-in'; scg.drawImage(shade, 0, 0);
        g.drawImage(sc, rx, ry, rw, rh);
        g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.35; g.drawImage(lit, rx, ry, rw, rh);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      g.restore();
      g.strokeStyle = 'rgba(120,190,230,.7)'; g.lineWidth = 1.2; g.stroke(rivers);
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 0.7; g.stroke(states);
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; g.stroke(borders);
      for (const gl of this.glyphs) glyph(g, gl.kind, gl.x, gl.y, gl.s, GLYPH_COLORS[gl.kind]);
      this.labels(g, 'rgba(255,255,255,.8)');
    }
    this.ready = true; this.dirty = true;
  }

  paperGrain(g, a) {
    const r = rng(3);
    g.save(); g.globalAlpha = a;
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? '#8A8070' : '#FFFFFF'; g.fillRect(r() * MW, r() * MH, 1.2, 1.2); }
    g.restore();
  }

  labels(g, col) {
    g.fillStyle = col; g.font = 'italic 17px "Helvetica Neue", Helvetica, Arial, sans-serif';
    const lab = (t, lo, la) => { const [x, y] = project(lo, la); g.fillText(t, x, y); };
    lab('Pacific Ocean', -113, 19.5); lab('Gulf of Mexico', -95.8, 25.2);
    g.font = '15px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.globalAlpha = 0.85; lab('MEXICO', -106, 24.2); lab('UNITED STATES', -105.6, 34.2); g.globalAlpha = 1;
  }

  // ---------- state ----------
  setReached(n, returning) {
    this.cur = n;
    for (let i = 0; i < STOPS.length; i++) { this.healTarget[i] = i < n ? 1 : 0; }
    this.routeHealTarget = n > 0 ? this.uOf(Math.min(n, STOPS.length - 1)) : 0;
    this.returning = !!returning;
    if (returning) { this.healTarget.fill(1); this.routeHealTarget = 1; } else this.backHeal = 0;
    this.dirty = true;
  }
  snap() { this.heal = this.healTarget.slice(); this.routeHeal = this.routeHealTarget; this.dirty = true; }

  travel(line, u0, u1, done) {
    this.anim = { line, u0, u1, t: 0, dur: 2.2 + Math.abs(u1 - u0) * 3, done };
    this.bat = { line, u: u0 };
  }
  place(line, u) { this.anim = null; this.bat = { line, u }; }

  pointOn(line, u) {
    const n = line.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    return [line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k, Math.atan2(line[i + 1][1] - line[i][1], line[i + 1][0] - line[i][0])];
  }

  update(dt) {
    this.t += dt;
    if (this.anim) {
      const a = this.anim; a.t += dt;
      const k = clamp(a.t / a.dur, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.bat.u = a.u0 + (a.u1 - a.u0) * e;
      if (a.line === this.route) this.routeHeal = Math.max(this.routeHeal, this.bat.u);
      else this.backHeal = Math.max(this.backHeal, this.bat.u);
      this.dirty = true;
      if (k >= 1) { this.anim = null; a.done && a.done(); }
    }
    for (let i = 0; i < this.heal.length; i++) {
      if (Math.abs(this.heal[i] - this.healTarget[i]) > 0.001) { this.heal[i] += Math.sign(this.healTarget[i] - this.heal[i]) * Math.min(Math.abs(this.healTarget[i] - this.heal[i]), dt * 0.45); this.dirty = true; }
    }
    if (!this.anim && Math.abs(this.routeHeal - this.routeHealTarget) > 0.001) { this.routeHeal += (this.routeHealTarget - this.routeHeal) * Math.min(1, dt * 2); this.dirty = true; }
  }

  // Healed areas: soft, organic blobs around stops and along the flown route.
  drawMask() {
    const g = this.mask.g;
    g.clearRect(0, 0, MW, MH);
    const blob = (x, y, R, seed) => {
      if (R < 2) return;
      for (let k = 0; k < 7; k++) {
        const a = hash(seed, k) * Math.PI * 2, d = hash(seed + 9, k) * R * 0.45;
        const rr = R * (0.55 + hash(seed + 3, k) * 0.5);
        const cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
        const gr = g.createRadialGradient(cx, cy, rr * 0.35, cx, cy, rr);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill();
      }
    };
    const bonus = this.owned && this.owned.has('plant_agave') ? 1.35 : 1;
    this.stopPts.forEach(([x, y], i) => blob(x, y, 150 * bonus * Math.pow(this.heal[i], 0.7), i * 31));
    const along = (line, u, seedBase, R) => {
      if (u <= 0.002) return;
      const n = Math.floor(clamp(u, 0, 1) * (line.length - 1));
      for (let i = 0; i <= n; i += 3) blob(line[i][0], line[i][1], R, seedBase + i);
    };
    along(this.route, this.routeHeal, 500, 70 * bonus);
    along(this.routeBack, this.backHeal, 900, 80 * bonus);
  }

  draw(ctx, W, H) {
    if (!this.ready) { ctx.fillStyle = '#EEE8DB'; ctx.fillRect(0, 0, W, H); return; }
    if (this.dirty) {
      this.drawMask();
      const c = this.comp.g;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, this.comp.c.width, this.comp.c.height);
      c.drawImage(this.color.c, 0, 0);
      c.globalCompositeOperation = 'destination-in'; c.drawImage(this.mask.c, 0, 0); c.globalCompositeOperation = 'source-over';
      c.setTransform(this.rs, 0, 0, this.rs, 0, 0);
      this.dirty = false;
    }
    // cover the screen; keep the route in view
    let s = Math.max(W / MW, H / MH), ox = (W - MW * s) / 2, oy = (H - MH * s) / 2;
    // phones: fit the whole route (and its labels) into the free part of the screen
    const vb = this.viewBox;
    if (vb && vb.w > 40 && vb.h > 40) {
      const bx = 690, by = 120, bw = 680, bh = 690;     // the route and its labels, in map units
      s = Math.min(vb.w / bw, vb.h / bh);
      if (!vb.card) s = Math.max(s, (H / MH) * 0.78);
      ox = vb.x + vb.w / 2 - (bx + bw / 2) * s; oy = vb.y + vb.h / 2 - (by + bh / 2) * s;
      // never show past the map's own edges when it can cover them
      if (MW * s >= W) ox = clamp(ox, W - MW * s, 0);
      if (MH * s >= H) oy = clamp(oy, H - MH * s, 0);
    }
    ctx.save();
    ctx.fillStyle = '#EEE8DB'; ctx.fillRect(0, 0, W, H);
    ctx.translate(ox, oy); ctx.scale(s, s);
    ctx.drawImage(this.sketch.c, 0, 0, MW, MH);
    ctx.drawImage(this.comp.c, 0, 0, MW, MH);
    this.drawOverlay(ctx);
    ctx.restore();
    // where the map is smaller than the screen, its edges fade into the paper
    const fadeEdge = (x0, y0, x1, y1) => {
      const gr = ctx.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, 'rgba(238,232,219,1)'); gr.addColorStop(1, 'rgba(238,232,219,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) || W, Math.abs(y1 - y0) || H);
    };
    const F = 70;
    if (oy > 0) { ctx.fillStyle = '#EEE8DB'; ctx.fillRect(0, 0, W, oy); fadeEdge(0, oy, 0, oy + F); }
    const bot = oy + MH * s;
    if (bot < H) { ctx.fillStyle = '#EEE8DB'; ctx.fillRect(0, bot, W, H - bot); fadeEdge(0, bot, 0, bot - F); }
    if (ox > 0) { ctx.fillStyle = '#EEE8DB'; ctx.fillRect(0, 0, ox, H); fadeEdge(ox, 0, ox + F, 0); }
    const rt = ox + MW * s;
    if (rt < W) { ctx.fillStyle = '#EEE8DB'; ctx.fillRect(rt, 0, W - rt, H); fadeEdge(rt, 0, rt - F, 0); }
    this.view = { s, ox, oy };
  }

  // Screen position of a map point (for the tour and labels).
  toScreen(x, y) { const v = this.view || { s: 1, ox: 0, oy: 0 }; return [v.ox + x * v.s, v.oy + y * v.s]; }

  drawOverlay(g) {
    // the whole route, pencilled ahead
    g.save();
    g.setLineDash([6, 7]); g.lineWidth = 2; g.strokeStyle = 'rgba(40,36,32,.55)';
    g.beginPath(); this.route.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    g.setLineDash([]);
    // flown: a warm line
    const drawFlown = (line, u, col) => {
      const n = Math.floor(clamp(u, 0, 1) * (line.length - 1));
      if (n < 1) return;
      g.lineWidth = 4; g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 10;
      g.beginPath(); for (let i = 0; i <= n; i++) i ? g.lineTo(line[i][0], line[i][1]) : g.moveTo(line[i][0], line[i][1]);
      const [px, py] = this.pointOn(line, u); g.lineTo(px, py); g.stroke(); g.shadowBlur = 0;
    };
    drawFlown(this.route, this.routeHeal, UI.pollen);
    drawFlown(this.routeBack, this.backHeal, '#FFE3A6');
    g.restore();

    // stops: soft halos (never pins) with a number and a name
    this.stopPts.forEach(([x, y], i) => {
      const done = this.heal[i] > 0.5, cur = i === this.cur;
      const pulse = cur ? 0.5 + 0.5 * Math.sin(this.t * 2.4) : 0;
      const R = 18 + pulse * 8;
      const gr = g.createRadialGradient(x, y, 2, x, y, R * 2);
      gr.addColorStop(0, done ? 'rgba(242,181,68,.85)' : cur ? 'rgba(255,255,255,.9)' : 'rgba(40,36,32,.45)');
      gr.addColorStop(1, 'rgba(242,181,68,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, R * 2, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2);
      g.fillStyle = done ? '#F2B544' : cur ? '#FFFFFF' : '#EEE8DB'; g.fill();
      g.lineWidth = 2; g.strokeStyle = '#2A2622'; g.stroke();
      g.fillStyle = '#1A1714'; g.font = 'bold 14px "Helvetica Neue", Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), x, y + 0.5);
      // label card
      const name = STOPS[i].name;
      g.font = '600 15px "Helvetica Neue", Helvetica, Arial, sans-serif';
      const w = g.measureText(name).width + 34;
      const lx = x + 22, ly = y - 14;
      g.fillStyle = 'rgba(18,20,26,.86)'; roundRect(g, lx, ly, w, 28, 7); g.fill();
      g.drawImage(iconImage(STOPS[i].icon, done ? '#F2B544' : '#FFFFFF', 48), lx + 6, ly + 5, 18, 18);
      g.fillStyle = '#FFFFFF'; g.textAlign = 'left'; g.fillText(name, lx + 28, ly + 14.5);
    });
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';

    // her, along the route: the real bat, cut out of the photo, wings beating
    const [bx, by, ang] = this.pointOn(this.bat.line, this.bat.u);
    const B = this.batSprite;
    g.save(); g.translate(bx, by);
    const gl = g.createRadialGradient(0, 0, 0, 0, 0, 46); gl.addColorStop(0, 'rgba(20,16,10,.38)'); gl.addColorStop(1, 'rgba(20,16,10,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.fill();
    if (B) {
      const dx = Math.cos(ang);
      const face = dx < -0.15 ? -1 : 1;
      const tilt = clamp(face > 0 ? Math.atan2(Math.sin(ang), Math.max(0.3, Math.cos(ang))) : Math.atan2(Math.sin(ang), Math.min(-0.3, Math.cos(ang))) + Math.PI, -0.45, 0.45) * 0.6;
      const one = (k, ph, ox, oy) => {
        g.save(); g.translate(ox, oy); g.rotate(tilt);
        g.scale(face * k, k);
        g.translate(-B.cx, -B.pivot);
        g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
        g.drawImage(B.c, 0, B.pivot, B.w, B.h - B.pivot, 0, B.pivot, B.w, B.h - B.pivot);
        const f = 0.2 + 0.8 * Math.cos(this.t * 9 + ph);
        g.translate(0, B.pivot); g.scale(1, f); g.translate(0, -B.pivot);
        g.drawImage(B.c, 0, 0, B.w, B.pivot, 0, 0, B.w, B.pivot);
        g.restore();
      };
      // her pup, once born, flies just ahead of her, beating its wings faster
      if (this.withPup) one(B.k * 0.55, 1.7 + this.t * 3, Math.cos(ang) * 46 + Math.sin(this.t * 1.3) * 6, Math.sin(ang) * 46 - 10 + Math.cos(this.t * 1.7) * 5);
      one(B.k, 0, 0, 0);
    } else {
      g.drawImage(iconImage('bat', '#111111', 96), -22, -22, 44, 44);
    }
    g.restore();
  }
}

// Cut her out of the flight photo (she is lit against black): brightness becomes opacity.
export function makeBatSprite(img) {
  const sx = 225, sy = 48, w = 255, h = 345;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, sx, sy, w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const l = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2];
    const al = clamp((l - 22) / 38, 0, 1);
    a[i + 3] = Math.round(al * 255);
    // a touch darker and warmer so she reads on paper
    a[i] = Math.min(255, a[i] * 0.92); a[i + 1] = a[i + 1] * 0.86; a[i + 2] = a[i + 2] * 0.84;
  }
  g.putImageData(d, 0, 0);
  return { c, w, h, cx: 150, pivot: 300 - sy, k: 0.46 };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
