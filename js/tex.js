// Realistic surface textures, made in code (plus the cave and canyon photos).
// Each surface gives a colour map and a normal map, so the echo light shows real relief.

function lattice(seed) {
  return (x, y, p) => {
    x = ((x % p) + p) % p; y = ((y % p) + p) % p;
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}
const sm = (t) => t * t * (3 - 2 * t);
function vnoise2(L, u, v, px, py) {
  const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y);
  const fx = sm(x - xi), fy = sm(y - yi);
  const q = (a, b) => L(((a % px) + px) % px + 1000 * (((b % py) + py) % py), 7, 1 << 30);
  const A = q(xi, yi), B = q(xi + 1, yi), C = q(xi, yi + 1), D = q(xi + 1, yi + 1);
  return (A + (B - A) * fx) * (1 - fy) + (C + (D - C) * fx) * fy;
}
// Tileable value noise: period p cells across the texture.
function vnoise(L, u, v, p) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y);
  const fx = sm(x - xi), fy = sm(y - yi);
  const a = L(xi, yi, p), b = L(xi + 1, yi, p), c = L(xi, yi + 1, p), d = L(xi + 1, yi + 1, p);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
function fbm(L, u, v, p, oct, ridged = false) {
  let s = 0, a = 0.5, t = 0;
  for (let o = 0; o < oct; o++) {
    let n = vnoise(L, u + o * 0.137, v + o * 0.291, p);
    if (ridged) n = 1 - Math.abs(n * 2 - 1);
    s += n * a; t += a; a *= 0.5; p *= 2;
  }
  return s / t;
}
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// Surface recipes. h(u,v) -> height 0..1, c(h, n2, u, v) -> rgb
const RECIPES = {
  rock: { oct: 7, p: 5, ridged: true, strength: 6 },
  strata: { oct: 6, p: 5, ridged: true, strength: 6, strata: 9 },
  granite: { oct: 7, p: 4, ridged: true, strength: 6, speckle: 0.25 },
  ground: { oct: 5, p: 8, ridged: false, strength: 4, pebbles: 260 },
  sand: { oct: 6, p: 8, ridged: false, strength: 2.2, pebbles: 120 },
  wood: { oct: 4, p: 4, ridged: false, strength: 3, stretch: 12 },
};

export const SURFACES = {
  caveWall: { recipe: 'rock', colors: ['#2C2A27', '#5A564F', '#8A8378'], ao: 0.7, streaks: true },
  caveFloor: { recipe: 'ground', colors: ['#2A2622', '#4A443C', '#6B6358'], ao: 0.5 },
  canyonWall: { recipe: 'strata', colors: ['#6E4434', '#A87258', '#C99A7E'], ao: 0.5 },
  canyonFloor: { recipe: 'sand', colors: ['#7C604C', '#9C7E68', '#B39580'], ao: 0.3 },
  forestWall: { recipe: 'rock', colors: ['#3E3A33', '#6B6153', '#8F8576'], lichen: '#8E9A6A', ao: 0.55 },
  forestFloor: { recipe: 'ground', colors: ['#3B2E22', '#6A5034', '#8C7350'], litter: true, ao: 0.45 },
  scrubWall: { recipe: 'strata', colors: ['#4F4639', '#7A6D59', '#9C8D74'], lichen: '#6E7448', ao: 0.6 },
  scrubFloor: { recipe: 'ground', colors: ['#7B6E5C', '#A89880', '#C9BBA1'], ao: 0.35 },
  mineWall: { recipe: 'rock', colors: ['#3E362D', '#6E5F4C', '#9A8468'], stains: '#8A5A2B', ao: 0.6, streaks: true },
  mineFloor: { recipe: 'ground', colors: ['#2E2822', '#4C4236', '#63574A'], ao: 0.5 },
  wood: { recipe: 'wood', colors: ['#3A2716', '#6B4A2C', '#8E6B45'], ao: 0.3 },
  sierraWall: { recipe: 'granite', colors: ['#4B4D4C', '#7E807C', '#A9A9A2'], lichen: '#56683E', ao: 0.55 },
  sierraFloor: { recipe: 'ground', colors: ['#3B2B1E', '#6B4C30', '#94704A'], needles: true, ao: 0.45 },
  desertWall: { recipe: 'rock', colors: ['#4A2E25', '#7E5040', '#A8735C'], ao: 0.55, streaks: true },
  desertFloor: { recipe: 'sand', colors: ['#7E5A44', '#A8806A', '#C9A389'], pebblesTint: true, ao: 0.3 },
  grassWall: { recipe: 'ground', colors: ['#4A3F2E', '#6E6046', '#8E7F5C'], grass: '#8A8048', ao: 0.5 },
  grassFloor: { recipe: 'sand', colors: ['#6E6440', '#9C9060', '#C0B482'], grass: '#B3A66A', ao: 0.3 },
  agaveLeaf: { recipe: 'wood', colors: ['#4D6A63', '#7FA39A', '#A8C4B8'], ao: 0.2, leaf: true },
  stalk: { recipe: 'wood', colors: ['#4F4A2A', '#7A7040', '#9C9058'], ao: 0.2 },
  bark: { recipe: 'wood', colors: ['#2A2018', '#4C3B2C', '#6E5A45'], ao: 0.4 },
};

const cache = new Map();

export function makeSurface(T, name, photos, size = 512) {
  if (cache.has(name)) return cache.get(name);
  const S = SURFACES[name];
  const R = RECIPES[S.recipe];
  const L = lattice(name.length * 131 + name.charCodeAt(0) * 7);
  const L2 = lattice(name.length * 17 + 99);
  const N = size, H = new Float32Array(N * N), C2 = new Float32Array(N * N), C2s = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let u = x / N, v = y / N;
      if (R.stretch) { u = x / N; v = y / N; }
      let h;
      if (R.stretch) {
        // long grain along x
        h = fbm(L, u, v, R.p, R.oct) * 0.4 + vnoise(L2, u, v * 1, R.p * R.stretch) * 0.6;
      } else {
        h = fbm(L, u, v, R.p, R.oct, R.ridged);
      }
      if (R.strata) {
        // irregular sedimentary layers: uneven thickness, warped, soft
        const warp = fbm(L2, u, v, 3, 3) * 0.18;
        const layer = vnoise2(L2, 0.0, v + warp, 1, R.strata) * 0.6 + vnoise2(L2, 0.3, v + warp * 1.4, 1, R.strata * 3) * 0.4;
        h = h * 0.7 + layer * 0.3;
        C2s[y * N + x] = layer;
      }
      if (R.ripples) {
        const warp = fbm(L2, u, v, 4, 3) * 0.25;
        h = h * 0.85 + (0.5 + 0.5 * Math.sin((v + warp) * Math.PI * 2 * R.ripples)) * 0.15;
      }
      if (S.streaks) {
        // mineral streaks and drip stains run down the rock
        const st = vnoise2(L2, u, v, 48, 3) * 0.6 + vnoise2(L2, u + 0.5, v, 110, 5) * 0.4;
        C2s[y * N + x] = st;
      }
      H[y * N + x] = h;
      C2[y * N + x] = fbm(L2, u, v, 5, 4);
    }
  }
  // pebbles / speckles are small bumps
  if (R.pebbles || R.speckle) {
    const rnd = lattice(7);
    const n = R.pebbles ? R.pebbles * 6 : 2500;
    for (let i = 0; i < n; i++) {
      const cx = rnd(i, 1, 1 << 20) * N, cy = rnd(i, 2, 1 << 20) * N, r = 1 + rnd(i, 3, 1 << 20) * (R.pebbles ? 2.6 : 1.4);
      for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) {
        const d = Math.hypot(xx, yy) / r; if (d > 1) continue;
        const px = ((Math.round(cx + xx) % N) + N) % N, py = ((Math.round(cy + yy) % N) + N) % N;
        H[py * N + px] += (R.pebbles ? 0.08 : 0.012) * Math.sqrt(1 - d * d);
      }
    }
  }
  let mn = 1, mx = 0;
  for (let i = 0; i < H.length; i++) { mn = Math.min(mn, H[i]); mx = Math.max(mx, H[i]); }
  for (let i = 0; i < H.length; i++) H[i] = (H[i] - mn) / Math.max(1e-4, mx - mn);

  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const img = g.createImageData(N, N), d = img.data;
  const cols = S.colors.map(hex);
  const lich = S.lichen && hex(S.lichen), stain = S.stains && hex(S.stains), grass = S.grass && hex(S.grass);
  for (let i = 0; i < N * N; i++) {
    const h = H[i], n2 = C2[i];
    let c = h < 0.5 ? mix3(cols[0], cols[1], h * 2) : mix3(cols[1], cols[2], (h - 0.5) * 2);
    c = mix3(c, mix3(cols[0], cols[2], n2), 0.25);
    if (lich && n2 > 0.6) c = mix3(c, lich, Math.min(1, (n2 - 0.6) * 3) * 0.7 * (h > 0.45 ? 1 : 0.4));
    if (stain && n2 < 0.32) c = mix3(c, stain, (0.32 - n2) * 2.4);
    if (S.streaks || R.strata) { const st = C2s[i]; c = mix3(c, st > 0.5 ? cols[2] : cols[0], Math.abs(st - 0.5) * (R.strata ? 1.1 : 0.9)); }
    if (grass && n2 > 0.55) c = mix3(c, grass, Math.min(1, (n2 - 0.55) * 2.5) * 0.6);
    const ao = 1 - S.ao * Math.pow(1 - h, 2);
    d[i * 4] = c[0] * ao; d[i * 4 + 1] = c[1] * ao; d[i * 4 + 2] = c[2] * ao; d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);

  // Strokes: leaf litter, pine needles, grass blades.
  const rnd = lattice(31);
  const strokes = (n, len, w, colsS, alpha) => {
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = rnd(i, 1, 1 << 20) * N, y = rnd(i, 2, 1 << 20) * N, a = rnd(i, 3, 1 << 20) * Math.PI * 2;
      const l = len * (0.5 + rnd(i, 4, 1 << 20));
      g.strokeStyle = colsS[i % colsS.length]; g.globalAlpha = alpha * (0.5 + rnd(i, 5, 1 << 20) * 0.5); g.lineWidth = w;
      for (const ox of [0, -N, N]) for (const oy of [0, -N, N]) {
        if (x + ox < -l || x + ox > N + l || y + oy < -l || y + oy > N + l) continue;
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
      }
    }
    g.globalAlpha = 1;
  };
  if (S.needles) strokes(5000, 10, 1.1, ['#8A6A44', '#6A4E30', '#A8865A', '#4E3A26'], 0.8);
  if (S.litter) strokes(1600, 7, 3, ['#7A5A34', '#5A4028', '#8E7044', '#6E6A40'], 0.7);
  if (S.name === 'grassFloor' || name === 'grassFloor') strokes(7000, 9, 1, ['#C8BB80', '#8E8450', '#A69A62', '#6E6840'], 0.7);
  if (S.leaf) {
    // fine parallel fibres and pale bloom on agave leaves
    for (let y = 0; y < N; y += 3) { g.fillStyle = `rgba(255,255,255,${0.03 + 0.03 * Math.sin(y * 0.7)})`; g.fillRect(0, y, N, 1); }
  }

  // Photo blend: the cave and canyon use the real rock photos for colour.
  const ph = S.photo && photos && photos[S.photo];
  if (ph && ph.width) {
    const [cx, cy, cw, ch] = S.crop;
    // mirrored tiling hides seams: draw 2x2 mirrored quarters
    const q = document.createElement('canvas'); q.width = q.height = N;
    const qg = q.getContext('2d');
    const half = N / 2;
    for (let iy = 0; iy < 2; iy++) for (let ix = 0; ix < 2; ix++) {
      qg.save(); qg.translate(ix * half + (ix ? half : 0), iy * half + (iy ? half : 0)); qg.scale(ix ? -1 : 1, iy ? -1 : 1);
      qg.drawImage(ph, cx * ph.width, cy * ph.height, cw * ph.width, ch * ph.height, 0, 0, half, half);
      qg.restore();
    }
    g.globalAlpha = 0.72; g.drawImage(q, 0, 0); g.globalAlpha = 1;
    // fold photo luminance into the height for relief
    const pd = qg.getImageData(0, 0, N, N).data;
    for (let i = 0; i < N * N; i++) {
      const l = (pd[i * 4] * 0.3 + pd[i * 4 + 1] * 0.59 + pd[i * 4 + 2] * 0.11) / 255;
      H[i] = H[i] * 0.45 + l * 0.55;
    }
  }

  // Normal map from height
  const nc = document.createElement('canvas'); nc.width = nc.height = N;
  const ng = nc.getContext('2d');
  const nimg = ng.createImageData(N, N), nd = nimg.data;
  const st = R.strength;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const l = H[y * N + ((x - 1 + N) % N)], r = H[y * N + ((x + 1) % N)];
    const u = H[((y - 1 + N) % N) * N + x], dn = H[((y + 1) % N) * N + x];
    let nx = (l - r) * st, ny = (u - dn) * st, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * N + x) * 4;
    nd[i] = (nx * 0.5 + 0.5) * 255; nd[i + 1] = (ny * 0.5 + 0.5) * 255; nd[i + 2] = (nz * 0.5 + 0.5) * 255; nd[i + 3] = 255;
  }
  ng.putImageData(nimg, 0, 0);

  const map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  const normalMap = new T.CanvasTexture(nc);
  for (const t of [map, normalMap]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; }
  const out = { map, normalMap };
  cache.set(name, out);
  return out;
}

export function clearSurfaces() {
  for (const v of cache.values()) { v.map.dispose(); v.normalMap.dispose(); }
  cache.clear();
}
