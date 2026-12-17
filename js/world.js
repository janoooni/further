// Builds one first-person maze world: rock walls, floor, sky or ceiling, plants, agave and lights.
// It is dark. Her echo is a real light that rolls out from her, so the ping reveals true relief.
import { buildMaze } from './maze.js';
import { makeSurface } from './tex.js';
import { buildAgave, mergeGeos } from './agave.js';
import { rng } from './util.js';

export const EYE = 2.0;
export const BIOMES = {
  cave: { wall: 'caveWall', floor: 'caveFloor', h: 4.8, ceiling: true, tile: 5, fog: '#030405', fogD: 0.05, moon: 0, props: ['stalactites', 'boulders'] },
  mine: { wall: 'mineWall', floor: 'mineFloor', h: 4.2, ceiling: true, tile: 4, fog: '#040302', fogD: 0.055, moon: 0, props: ['timbers', 'boulders'] },
  dryforest: { wall: 'forestWall', floor: 'forestFloor', h: 6, tile: 6, fog: '#0B1020', fogD: 0.022, moon: 0.5, sky: 'night', props: ['drytrees', 'boulders', 'shrubs'] },
  canyon: { wall: 'canyonWall', floor: 'canyonFloor', h: 13, tile: 8, fog: '#0B0E1A', fogD: 0.02, moon: 0.42, sky: 'night', props: ['boulders', 'shrubs'] },
  scrub: { wall: 'scrubWall', floor: 'scrubFloor', h: 5, tile: 6, fog: '#0C1120', fogD: 0.022, moon: 0.45, sky: 'night', props: ['shrubs', 'cactus', 'boulders'] },
  sierra: { wall: 'sierraWall', floor: 'sierraFloor', h: 7, tile: 6, fog: '#0A0F1A', fogD: 0.024, moon: 0.45, sky: 'night', props: ['pines', 'boulders'] },
  desert: { wall: 'desertWall', floor: 'desertFloor', h: 6.5, tile: 6, fog: '#100E18', fogD: 0.02, moon: 0.5, sky: 'town', props: ['cactus', 'ocotillo', 'boulders'] },
  grassland: { wall: 'grassWall', floor: 'grassFloor', h: 4.4, tile: 6, fog: '#1A1A2A', fogD: 0.018, moon: 0.6, sky: 'predawn', props: ['yucca', 'grass', 'shrubs'] },
};

// --- small 3D value noise for wall relief ---
function h3(x, y, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function n3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w);
}
export function rockN(x, y, z) {
  return n3(x * 0.35, y * 0.35, z * 0.35) * 0.55 + n3(x * 0.9, y * 0.9, z * 0.9) * 0.3 + n3(x * 2.2, y * 2.2, z * 2.2) * 0.15;
}

// The echo: inject a soft travelling wavefront into standard materials.
export function pingify(mat, U) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPingO = U.uPingO; sh.uniforms.uPingR = U.uPingR; sh.uniforms.uPingA = U.uPingA; sh.uniforms.uEchoCol = U.uEchoCol;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nuniform vec3 uPingO; uniform float uPingR; uniform float uPingA; uniform vec3 uEchoCol;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float dd = distance(vWp, uPingO);
          float ring = exp(-pow((dd - uPingR) / 1.3, 2.0)) * uPingA;
          totalEmissiveRadiance += uEchoCol * ring * (0.35 + 0.65 * diffuseColor.rgb); }`);
  };
  mat.customProgramCacheKey = () => 'ping';
  return mat;
}

function radialTex(T, inner, outer = 'rgba(0,0,0,0)', size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return t;
}

function moonTex(T) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S * 0.45, S * 0.42, S * 0.05, S / 2, S / 2, S * 0.48);
  gr.addColorStop(0, '#F4F1E8'); gr.addColorStop(0.8, '#D8D4C8'); gr.addColorStop(1, '#B9B5AA');
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  const r = rng(4);
  for (let i = 0; i < 14; i++) {
    g.beginPath(); g.ellipse(S * (0.2 + r() * 0.6), S * (0.2 + r() * 0.6), S * (0.04 + r() * 0.12), S * (0.03 + r() * 0.09), r() * 3, 0, Math.PI * 2);
    g.fillStyle = `rgba(120,118,112,${0.15 + r() * 0.25})`; g.fill();
  }
  for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(S * r(), S * r(), 1 + r() * 4, 0, Math.PI * 2); g.strokeStyle = 'rgba(90,88,84,.25)'; g.stroke(); }
  g.restore();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

const SKY_FRAG = `
uniform vec3 uTop, uHor, uGlow; uniform float uGlowAz, uGlowAmt, uStars;
varying vec3 vDir;
float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.2, 1.0);
  vec3 c = mix(uHor, uTop, smoothstep(-0.02, 0.55, h));
  float az = atan(d.z, d.x);
  float g = exp(-pow((az - uGlowAz) / 0.6, 2.0)) * exp(-max(h, 0.0) * 9.0) * uGlowAmt;
  c += uGlow * g;
  // stars
  vec3 q = d * 260.0; vec3 cell = floor(q);
  float s = hh(cell);
  float star = step(0.9965, s) * smoothstep(0.5, 0.0, length(fract(q) - 0.5)) * smoothstep(0.02, 0.25, h);
  c += vec3(0.9, 0.92, 1.0) * star * uStars * (0.5 + 0.5 * hh(cell + 3.1));
  // milky band
  float band = exp(-pow(dot(d, normalize(vec3(0.3, 0.6, -0.74))) / 0.18, 2.0));
  c += vec3(0.05, 0.055, 0.075) * band * smoothstep(0.05, 0.4, h) * uStars;
  gl_FragColor = vec4(c, 1.0);
}`;

export function buildWorld(T, sec, photos, opts = {}) {
  const B = BIOMES[sec.biome];
  const m = buildMaze({ ...sec.maze, R: 6, stopovers: 0, lines: [], id: sec.biome, corridor: false, shifting: false });
  const scene = new T.Scene();
  const disposables = [];
  const keep = (x) => (disposables.push(x), x);
  const r = rng(sec.maze.seed * 13 + 5);
  const fogC = new T.Color(B.fog);
  scene.background = fogC.clone();
  scene.fog = new T.FogExp2(fogC, B.fogD);

  // Echo uniforms (shared by every material)
  const U = {
    uPingO: { value: new T.Vector3() }, uPingR: { value: 0 }, uPingA: { value: 0 },
    uEchoCol: { value: new T.Color('#5E8FBF') },
  };
  const surf = (name, rep = 1) => {
    const s = makeSurface(T, name, photos);
    const mat = new T.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, normalScale: new T.Vector2(1.4, 1.4), roughness: 0.92, metalness: 0 });
    return keep(pingify(mat, U));
  };
  const wallMat = surf(B.wall);
  const floorMat = surf(B.floor);

  // ---- walls: thick, irregular rock slabs with rounded tops ----
  const H = B.h, TH = 1.1, AMP = 1.25, STEP = 0.4;
  const wallGeos = [];
  const usedVerts = new Map();
  const seedOff = sec.maze.seed * 3.7;
  const wallTop = (x, z) => H * (0.82 + 0.36 * rockN(x * 0.6 + seedOff, 0, z * 0.6));
  for (const w of m.walls) {
    const dx = (w.bx - w.ax) / w.len, dz = (w.bz - w.az) / w.len;
    const nx = -dz, nz = dx;
    const nu = Math.max(2, Math.ceil(w.len / STEP)), nv = Math.max(4, Math.ceil(H / STEP));
    for (const side of [1, -1]) {
      const pos = [], uv = [], idx = [];
      for (let j = 0; j <= nv; j++) {
        for (let i = 0; i <= nu; i++) {
          const u = i / nu, s = u * w.len;
          let x = w.ax + dx * s, z = w.az + dz * s;
          const top = B.ceiling ? H + 1.4 : wallTop(x, z);
          const v = j / nv, y = v * top;
          // thickness narrows to a ridge at the top (outdoor) and swells at the base
          const taper = B.ceiling ? 1 : Math.pow(1 - v, 0.55) * 0.85 + 0.15;
          const rel = rockN(x + seedOff, y, z) - 0.45;
          // big slow bulges break the straight line; small noise gives the grain of the rock
          const bulge = (rockN(x * 0.25 + seedOff, y * 0.35 + side * 7, z * 0.25) - 0.4) * 1.6;
          const edgeFade = Math.min(1, Math.min(s, w.len - s) / 1.2);
          const off = (TH / 2) * taper + (Math.max(-0.25, rel) * AMP + Math.max(0, bulge) * edgeFade) * (B.ceiling ? 1 : taper);
          x += nx * side * off; z += nz * side * off;
          pos.push(x, y, z);
          uv.push((s + (w.ax + w.az) * 0.37) / B.tile, y / B.tile);
        }
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i, b = a + nu + 1;
        if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      wallGeos.push(g);
    }
    for (const [x, z] of [[w.ax, w.az], [w.bx, w.bz]]) usedVerts.set(Math.round(x * 10) + ':' + Math.round(z * 10), [x, z]);
  }
  // rock pillars at every junction hide the joins
  const pillars = [];
  for (const [x, z] of usedVerts.values()) {
    const top = B.ceiling ? H + 1.4 : wallTop(x, z) * 1.04;
    const g = new T.CylinderGeometry(0.95, 1.3, top, 16, Math.ceil(top / STEP), false);
    g.translate(x, top / 2, z);
    const p = g.attributes.position, uvA = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
      const ox = px - x, oz = pz - z, l = Math.hypot(ox, oz) || 1;
      const rel = (rockN(px + seedOff, py, pz) - 0.45) * AMP;
      p.setXYZ(i, px + ox / l * rel, py, pz + oz / l * rel);
      uvA.setXY(i, uvA.getX(i) * 6 / B.tile + x * 0.1, py / B.tile);
    }
    pillars.push({ x, z, r: 0.95 });
    wallGeos.push(g.index ? g.toNonIndexed() : g);
  }
  const wallsGeo = mergeGeos(T, wallGeos.map(g => {
    const ng = new T.BufferGeometry();
    const gg = g.index ? g : g;
    ng.setAttribute('position', gg.attributes.position);
    ng.setAttribute('uv', gg.attributes.uv);
    if (gg.index) ng.setIndex(gg.index);
    return ng;
  }));
  wallsGeo.computeVertexNormals();
  keep(wallsGeo);
  const wallsMesh = new T.Mesh(wallsGeo, wallMat);
  scene.add(wallsMesh);

  // ---- floor / ceiling ----
  const b = m.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 60;
  const fg = keep(new T.PlaneGeometry(span, span, 80, 80));
  fg.rotateX(-Math.PI / 2); fg.translate(cx, 0, cz);
  {
    const p = fg.attributes.position, uvA = fg.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, (rockN(x * 0.5 + 9, 0, z * 0.5) - 0.5) * 0.35);
      uvA.setXY(i, x / B.tile, z / B.tile);
    }
    fg.computeVertexNormals();
  }
  scene.add(new T.Mesh(fg, floorMat));
  if (B.ceiling) {
    const cg = keep(new T.PlaneGeometry(span, span, 140, 140));
    cg.rotateX(Math.PI / 2); cg.translate(cx, H, cz);
    const p = cg.attributes.position, uvA = cg.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, H + 0.3 - Math.pow(rockN(x * 0.35, 5, z * 0.35), 2) * 1.6 + (rockN(x * 1.3, 2, z * 1.3) - 0.5) * 0.4);
      uvA.setXY(i, x / B.tile, z / B.tile);
    }
    cg.computeVertexNormals();
    scene.add(new T.Mesh(cg, wallMat));
  }

  // ---- sky, moon, far ridges ----
  const lights = {};
  if (B.sky) {
    const night = B.sky !== 'predawn';
    const skyMat = keep(new T.ShaderMaterial({
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: SKY_FRAG, side: T.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new T.Color(night ? '#03050C' : '#0E1530') },
        uHor: { value: new T.Color(night ? '#141B30' : '#3A3550') },
        uGlow: { value: new T.Color(B.sky === 'town' ? '#B0612A' : B.sky === 'predawn' ? '#C77B5A' : '#000000') },
        uGlowAz: { value: B.sky === 'town' ? 0.9 : -0.2 }, uGlowAmt: { value: B.sky === 'night' ? 0 : B.sky === 'town' ? 0.55 : 0.7 },
        uStars: { value: B.sky === 'predawn' ? 0.45 : 1 },
      },
    }));
    const sky = new T.Mesh(keep(new T.SphereGeometry(500, 32, 16)), skyMat);
    sky.renderOrder = -1;
    scene.add(sky);
    scene.background = null;
    lights.sky = sky;
    // moon
    const mt = keep(moonTex(T));
    const moon = new T.Sprite(keep(new T.SpriteMaterial({ map: mt, fog: false, depthWrite: false })));
    moon.scale.set(26, 26, 1); moon.position.set(cx + 260, 190, cz - 300);
    scene.add(moon);
    const halo = new T.Sprite(keep(new T.SpriteMaterial({ map: keep(radialTex(T, 'rgba(170,190,230,0.35)')), fog: false, depthWrite: false, blending: T.AdditiveBlending })));
    halo.scale.set(150, 150, 1); halo.position.copy(moon.position);
    scene.add(halo);
    lights.moonSprite = moon; lights.halo = halo;
    // distant ridge line all around
    const ring = [], N = 160, R0 = 300;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const hgt = (B.sky === 'predawn' ? 10 : 25) + 55 * Math.pow(rockN(Math.cos(a) * 9 + 50, 0, Math.sin(a) * 9), 2) * (sec.biome === 'canyon' ? 0.5 : 1);
      ring.push([cx + Math.cos(a) * R0, cz + Math.sin(a) * R0, hgt]);
    }
    const rp = [], ri = [];
    ring.forEach(([x, z, hh], i) => { rp.push(x, -5, z, x, hh, z); if (i) { const k = i * 2; ri.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
    const rg = keep(new T.BufferGeometry()); rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3)); rg.setIndex(ri);
    scene.add(new T.Mesh(rg, keep(new T.MeshBasicMaterial({ color: B.sky === 'predawn' ? '#1E1C2A' : '#070A12', fog: false, side: T.DoubleSide }))));
    // moonlight
    const ml = new T.DirectionalLight('#A9BCE6', B.moon);
    ml.position.set(260, 190, -300); scene.add(ml);
    scene.add(new T.HemisphereLight('#2A3557', '#0C0A08', B.moon * 0.9));
    if (B.sky === 'predawn') { const dl = new T.DirectionalLight('#E9A27A', 0.35); dl.position.set(300, 20, -60); scene.add(dl); }
  } else {
    scene.add(new T.AmbientLight('#20242C', 0.12));
  }

  // ---- her echo: a light that travels out with the ping, plus a faint near sense ----
  const echo = new T.PointLight('#CFE2FF', 0, 0, 1.0);
  scene.add(echo);
  const sense = new T.PointLight('#AFC4E6', B.ceiling ? 0.5 : 0.3, 8, 1.6);
  scene.add(sense);
  lights.echo = echo; lights.sense = sense;

  // ---- props ----
  const propGeos = { rock: [], bark: [], green: [], cactus: [], dry: [], wood: [] };
  // Props sit against a closed side of the cell, never in a doorway.
  const sideAngle = (cell) => {
    const c = m.cells[cell], closed = [];
    for (let k = 0; k < 6; k++) {
      if (c.links[k]) continue;
      const j = m.neighbor(cell, k);
      const [ax, az] = m.vertex(cell, k), [bx, bz] = m.vertex(cell, (k + 1) % 6);
      closed.push(Math.atan2((az + bz) / 2 - c.z, (ax + bx) / 2 - c.x));
      void j;
    }
    if (!closed.length) return null;
    return closed[Math.floor(r() * closed.length)] + (r() - 0.5) * 0.7;
  };
  const P = (cell, rad) => {
    const c = m.cells[cell], sa = sideAngle(cell);
    const a = sa ?? r() * Math.PI * 2, d = sa == null ? Math.min(2.2, rad ?? 2.2) : (rad ?? 2.2) + r() * 1.6;
    return [c.x + Math.cos(a) * d, c.z + Math.sin(a) * d];
  };
  const solids = [];
  const boulder = (x, z, s) => {
    const g = new T.IcosahedronGeometry(s, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new T.Vector3(p.getX(i), p.getY(i), p.getZ(i));
      v.multiplyScalar(0.75 + rockN(v.x * 3 + x, v.y * 3, v.z * 3 + z) * 0.6);
      v.y *= 0.7;
      p.setXYZ(i, v.x + x, v.y + s * 0.25, v.z + z);
    }
    g.computeVertexNormals();
    propGeos.rock.push(g);
    if (s > 0.6) solids.push({ x, z, r: s * 0.9 });
  };
  const nearWall = (cell) => { const [x, z] = P(cell, 3.4); return [x, z]; };
  const cells = m.cells.map((_, i) => i);
  for (const kind of B.props) {
    if (kind === 'boulders') for (const i of cells) { if (r() < 0.45) { const [x, z] = nearWall(i); boulder(x, z, 0.3 + r() * 0.8); } }
    if (kind === 'stalactites') {
      for (const i of cells) for (let k = 0; k < 4; k++) {
        if (r() < 0.4) continue;
        const [x, z] = P(i, 1);
        const len = 0.5 + r() * 1.6;
        const g = new T.ConeGeometry(0.12 + r() * 0.3, len, 9, 6);
        g.rotateX(Math.PI);
        lumpy(g, x * 3, 0.25);
        g.translate(x, H - len / 2 - 0.2, z);
        propGeos.rock.push(g);
        if (r() < 0.35) { const g2 = new T.ConeGeometry(0.2 + r() * 0.3, len * 0.7, 7, 2); g2.translate(x, len * 0.35, z); propGeos.rock.push(g2); solids.push({ x, z, r: 0.4 }); }
      }
    }
    if (kind === 'timbers') {
      // timber frames: posts by every junction and beams across the ceiling
      for (const [x, z] of usedVerts.values()) {
        const g = new T.BoxGeometry(0.32, H, 0.32); g.translate(x, H / 2, z); propGeos.wood.push(g);
      }
      for (const w of m.walls) {
        if (r() < 0.5) continue;
        const mx = (w.ax + w.bx) / 2, mz = (w.az + w.bz) / 2;
        const g = new T.BoxGeometry(w.len, 0.3, 0.3);
        g.rotateY(-Math.atan2(w.bz - w.az, w.bx - w.ax)); g.translate(mx + w.nx * 0.5, H - 0.35, mz + w.nz * 0.5);
        propGeos.wood.push(g);
      }
    }
    if (kind === 'drytrees' || kind === 'pines') {
      for (const i of cells) {
        const n = kind === 'pines' ? 3 : 2;
        for (let k = 0; k < n; k++) {
          if (r() < 0.35) continue;
          const [x, z] = P(i, 3.6);
          tree(T, propGeos, x, z, kind === 'pines', r);
          solids.push({ x, z, r: 0.5 });
        }
      }
    }
    if (kind === 'shrubs') for (const i of cells) for (let k = 0; k < 2; k++) {
      if (r() < 0.4) continue;
      const [x, z] = P(i, 3.2); const s = 0.5 + r() * 0.6;
      for (let q = 0; q < 9; q++) {
        const g = new T.IcosahedronGeometry(s * (0.25 + r() * 0.2), 2);
        lumpy(g, q + x, 0.35);
        g.translate(x + (r() - 0.5) * s * 1.4, s * (0.2 + r() * 0.7), z + (r() - 0.5) * s * 1.4);
        propGeos.green.push(g);
      }
      // twiggy stems
      for (let q = 0; q < 5; q++) { const g = new T.CylinderGeometry(0.01, 0.025, s * 1.1, 4); g.translate(0, s * 0.55, 0); g.rotateZ((r() - 0.5) * 1.1); g.rotateY(r() * 6.3); g.translate(x, 0, z); propGeos.bark.push(g); }
    }
    if (kind === 'cactus') for (const i of cells) { if (r() < 0.55) { const [x, z] = P(i, 3); cactus(T, propGeos, x, z, r); solids.push({ x, z, r: 0.45 }); } }
    if (kind === 'ocotillo') for (const i of cells) { if (r() < 0.4) { const [x, z] = P(i, 3.3); ocotillo(T, propGeos, x, z, r); } }
    if (kind === 'yucca') for (const i of cells) { if (r() < 0.5) { const [x, z] = P(i, 3.2); yucca(T, propGeos, x, z, r); solids.push({ x, z, r: 0.4 }); } }
    if (kind === 'grass') {
      // bunchgrass: clumps of thin bent blades
      for (const i of cells) for (let k = 0; k < 10; k++) {
        const [x, z] = P(i, 0.5);
        const hgt = 0.45 + r() * 0.5;
        for (let b = 0; b < 14; b++) {
          const g = new T.PlaneGeometry(0.05, hgt, 1, 3);
          const pos = g.attributes.position;
          for (let v = 0; v < pos.count; v++) { const t = (pos.getY(v) + hgt / 2) / hgt; pos.setX(v, pos.getX(v) * (1 - t * 0.9)); pos.setZ(v, t * t * hgt * 0.35); }
          g.translate(0, hgt / 2, 0);
          g.rotateX(-(0.1 + r() * 0.35)); g.rotateY(r() * 6.3);
          g.translate(x + (r() - 0.5) * 0.12, 0, z + (r() - 0.5) * 0.12);
          propGeos.dry.push(g);
        }
      }
    }
  }
  const addMerged = (list, mat) => { if (!list.length) return; const g = keep(mergeGeos(T, list.map(stripToPosUv(T)))); g.computeVertexNormals(); scene.add(new T.Mesh(g, mat)); };
  addMerged(propGeos.rock, wallMat);
  addMerged(propGeos.wood, surf('wood'));
  addMerged(propGeos.bark, surf('bark'));
  addMerged(propGeos.green, keep(pingify(new T.MeshStandardMaterial({ color: '#3B4630', roughness: 0.95, flatShading: false }), U)));
  addMerged(propGeos.cactus, keep(pingify(new T.MeshStandardMaterial({ color: '#4E6A44', roughness: 0.7 }), U)));
  addMerged(propGeos.dry, keep(pingify(new T.MeshStandardMaterial({ color: '#8C7F50', roughness: 1, side: T.DoubleSide }), U)));

  // ---- agave: many plain rosettes, a rare few in flower, some stalks cut ----
  const onPath = new Set(m.path);
  const farFromStart = (i) => !onPath.has(i) || m.path.indexOf(i) > 1;
  const pool = cells.filter(i => i !== m.entrance && i !== m.exit && farFromStart(i));
  // flowering agave: spread along the route, preferring side pockets so finding them is a choice
  const agaves = [];
  const nBloom = sec.bloom || 0;
  // Flowering agave hide in side alcoves: dead ends off the main route, spread along it.
  // Each cell's distance from the route, and which part of the route it branches from.
  const offD = new Array(m.cells.length).fill(1e9), offAt = new Array(m.cells.length).fill(0);
  const q = [];
  m.path.forEach((i, k) => { offD[i] = 0; offAt[i] = k; q.push(i); });
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    for (let k = 0; k < 6; k++) {
      if (!m.cells[i].links[k]) continue;
      const j = m.neighbor(i, k);
      if (j >= 0 && offD[j] > offD[i] + 1) { offD[j] = offD[i] + 1; offAt[j] = offAt[i]; q.push(j); }
    }
  }
  const links = (i) => m.cells[i].links.filter(Boolean).length;
  const pickSpread = (n, avoid, alcove = true) => {
    const out = [];
    for (let k = 0; k < n; k++) {
      const t = (k + 0.7) / (n + 0.2);
      const want = Math.round(t * (m.path.length - 1));
      let best = -1, bs = 1e9;
      for (const i of pool) {
        if (avoid.has(i) || out.includes(i)) continue;
        let sc = Math.abs(offAt[i] - want) * 1.4 + r() * 2;
        if (alcove) {
          if (onPath.has(i)) sc += 40;
          if (links(i) !== 1) sc += 6;                 // a dead end, if there is one
          sc += Math.abs(offD[i] - 3) * 1.5;           // two to four turns off the route
        } else if (onPath.has(i)) sc += 3;
        for (const o of out) if (Math.hypot(m.cells[o].x - m.cells[i].x, m.cells[o].z - m.cells[i].z) < 14) sc += 12;
        if (sc < bs) { bs = sc; best = i; }
      }
      if (best >= 0) out.push(best);
    }
    return out;
  };
  const avoid = new Set();
  const bloomCells = pickSpread(nBloom, avoid); bloomCells.forEach(i => avoid.add(i));
  const cutCells = sec.cut ? pickSpread(sec.cut, avoid, false) : []; cutCells.forEach(i => avoid.add(i));
  const place = (kind, cell, idx, scale = 1) => {
    const c = m.cells[cell];
    const sa = sideAngle(cell);
    const a = sa ?? r() * Math.PI * 2, d = kind === 'bloom' ? 1.2 : sa == null ? 1.8 : 2.5 + r() * 1.2;
    const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
    const ag = buildAgave(T, photos, { kind, seed: sec.maze.seed * 100 + idx, scale });
    ag.group.position.set(x, 0, z);
    ag.group.rotation.y = r() * 6.28;
    ag.mats.forEach(mm => pingify(mm, U));
    ag.mats.forEach(keep); ag.geos.forEach(keep);
    scene.add(ag.group);
    ag.cell = cell; ag.x = x; ag.z = z; ag.id = sec.maze.seed * 100 + idx;
    ag.group.updateMatrixWorld(true);
    ag.worldClusters = ag.clusters.map(v => v.clone().applyMatrix4(ag.group.matrixWorld));
    if (kind !== 'young') solids.push({ x, z, r: kind === 'bloom' ? 0.9 : 0.8 });
    return ag;
  };
  bloomCells.forEach((cell, k) => agaves.push(place('bloom', cell, k, 1.5)));
  const cuts = cutCells.map((cell, k) => place('cut', cell, 50 + k, 1.4));
  const rosetteCells = pool.filter(i => !avoid.has(i)).sort(() => r() - 0.5).slice(0, sec.rosettes || 0);
  rosetteCells.forEach((cell, k) => place(r() < 0.4 ? 'young' : 'rosette', cell, 100 + k, 0.8 + r() * 0.4));

  // ---- the way out ----
  const xc = m.cells[m.exit];
  const exitPos = new T.Vector3(m.exitLine + 3, EYE, m.exitZ);
  const exitGlow = new T.Sprite(keep(new T.SpriteMaterial({
    map: keep(radialTex(T, B.ceiling ? (sec.roost ? 'rgba(210,140,80,0.55)' : 'rgba(150,175,230,0.55)') : 'rgba(160,185,235,0.35)')),
    depthWrite: false, blending: T.AdditiveBlending, fog: false,
  })));
  exitGlow.scale.set(14, 14, 1); exitGlow.position.copy(exitPos);
  scene.add(exitGlow);
  // a clear opening: remove nothing (maze leaves it open); add an outer pocket so the view is not void
  if (B.ceiling) {
    const lg = new T.PointLight(sec.roost ? '#E09A5A' : '#9AB2E6', 3, 16, 1.5);
    lg.position.set(m.exitLine + 4, EYE + 1, m.exitZ); scene.add(lg);
  }

  // ---- desert lights (hazard) ----
  const hazards = [];
  if (sec.lights) {
    const n = opts.fewerLights ? Math.max(1, Math.ceil(sec.lights / 2)) : sec.lights;
    const poleMat = keep(pingify(new T.MeshStandardMaterial({ color: '#555B60', roughness: 0.5, metalness: 0.6 }), U));
    const coneTex = keep(radialTex(T, 'rgba(255,235,190,0.5)'));
    for (let k = 0; k < n; k++) {
      const t = (k + 1) / (n + 1);
      const cell = m.path[Math.round(t * (m.path.length - 1))];
      const c = m.cells[cell];
      const a = r() * Math.PI * 2;
      const x = c.x + Math.cos(a) * 3.2, z = c.z + Math.sin(a) * 3.2;
      const pole = keep(new T.CylinderGeometry(0.08, 0.12, 7.5, 8)); pole.translate(0, 3.75, 0);
      const pm = new T.Mesh(pole, poleMat); pm.position.set(x, 0, z); scene.add(pm);
      const head = new T.Mesh(keep(new T.BoxGeometry(0.7, 0.25, 0.4)), keep(new T.MeshBasicMaterial({ color: '#FFF3D6' })));
      head.position.set(x - Math.cos(a) * 0.6, 7.4, z - Math.sin(a) * 0.6); scene.add(head);
      const sl = new T.SpotLight('#FFE6B8', 900, 22, 0.7, 0.5, 1.6);
      sl.position.copy(head.position);
      sl.target.position.set(c.x, 0, c.z);
      scene.add(sl); scene.add(sl.target);
      // visible beam
      const bg = keep(new T.ConeGeometry(4.6, 7.4, 24, 1, true)); bg.translate(0, -3.7, 0);
      const bm = keep(new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
        vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
        fragmentShader: 'varying float vY; void main(){ float a = smoothstep(-7.4, 0.0, vY) * 0.13; gl_FragColor = vec4(1.0, 0.9, 0.7, a);} ',
      }));
      const beam = new T.Mesh(bg, bm);
      beam.position.copy(head.position);
      beam.lookAt(c.x, 0, c.z); beam.rotateX(-Math.PI / 2);
      scene.add(beam);
      hazards.push({ type: 'light', x: c.x, z: c.z, r: 4.8, cell, parts: { sl, beam, head } });
    }
    void coneTex;
  }

  // ---- night feeders (shop) ----
  const feeders = [];
  if (opts.feeder && !B.ceiling) {
    const cell = m.path[Math.round(m.path.length * 0.55)];
    const c = m.cells[cell];
    const x = c.x + 2.5, z = c.z + 1.5;
    const post = keep(new T.CylinderGeometry(0.06, 0.08, 3.4, 6)); post.translate(x, 1.7, z);
    scene.add(new T.Mesh(post, surf('wood')));
    const jar = keep(new T.CylinderGeometry(0.16, 0.16, 0.5, 14)); jar.translate(x, 2.6, z);
    scene.add(new T.Mesh(jar, keep(pingify(new T.MeshStandardMaterial({ color: '#C2463C', roughness: 0.25, transparent: true, opacity: 0.85 }), U))));
    const base = keep(new T.CylinderGeometry(0.3, 0.26, 0.1, 16)); base.translate(x, 2.3, z);
    scene.add(new T.Mesh(base, keep(pingify(new T.MeshStandardMaterial({ color: '#B83228', roughness: 0.4 }), U))));
    feeders.push({ x, z, y: 2.4, cell, used: false });
  }

  return {
    scene, maze: m, U, lights, agaves, cuts, hazards, feeders, solids, pillars, exitPos, exitGlow, biome: B, H,
    // A flowering agave the player paid for: in a cell beside where she is now, against the rock.
    spawnBloom(fromCell, heading, bx, bz) {
      const taken = new Set([...agaves.map(a => a.cell), ...cuts.map(a => a.cell), m.entrance, m.exit]);
      const opts = [];
      for (let k = 0; k < 6; k++) {
        if (!m.cells[fromCell].links[k]) continue;
        const j = m.neighbor(fromCell, k);
        if (j < 0 || taken.has(j)) continue;
        const c = m.cells[j], a = Math.atan2(c.z - bz, c.x - bx);
        opts.push([j, Math.abs(Math.atan2(Math.sin(a - heading), Math.cos(a - heading)))]);
      }
      opts.sort((p, q) => p[1] - q[1]);
      const cell = opts.length ? opts[0][0] : fromCell;
      const ag = place('bloom', cell, 200 + agaves.length, 1.5);
      agaves.push(ag);
      return ag;
    },
    // Several more, spread through the passages she has not reached yet.
    spawnBlooms(n, fromCell) {
      const out = [];
      const ahead = new Set(pool.filter(i => offAt[i] > (offAt[fromCell] || 0)));
      const av = new Set([...agaves.map(a => a.cell), ...cuts.map(a => a.cell)]);
      pool.forEach(i => { if (!ahead.has(i)) av.add(i); });
      for (const cell of pickSpread(n, av)) { const ag = place('bloom', cell, 300 + agaves.length, 1.5); agaves.push(ag); out.push(ag); }
      return out;
    },
    lightOff(hz) {
      const P = hz.parts; if (!P) return;
      P.sl.intensity = 0; P.beam.visible = false; P.head.material.color.set('#2A2A2A');
      hazards.splice(hazards.indexOf(hz), 1);
    },
    dispose() { disposables.forEach(d => d.dispose && d.dispose()); },
  };
}

function stripToPosUv(T) {
  return (g) => {
    const src = g.index ? g.toNonIndexed() : g;
    const ng = new T.BufferGeometry();
    ng.setAttribute('position', src.attributes.position);
    const n = src.attributes.position.count;
    ng.setAttribute('uv', src.attributes.uv || new T.Float32BufferAttribute(new Float32Array(n * 2), 2));
    return ng;
  };
}

function lumpy(g, seed, amt) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = 1 + (rockN(x * 4 + seed, y * 4, z * 4) - 0.5) * amt * 2;
    p.setXYZ(i, x * f, y, z * f);
  }
}

function tree(T, G, x, z, pine, r) {
  const h = pine ? 9 + r() * 6 : 5 + r() * 3;
  const trunk = new T.CylinderGeometry(pine ? 0.14 : 0.1, pine ? 0.32 : 0.22, h, 8, 4);
  trunk.translate(x, h / 2, z);
  G.bark.push(trunk);
  if (pine) {
    const layers = 6;
    for (let i = 0; i < layers; i++) {
      const t = i / layers;
      const rad = (1 - t) * 2.2 + 0.4, ch = 2.2;
      const g = new T.ConeGeometry(rad, ch, 9, 2);
      const p = g.attributes.position;
      for (let q = 0; q < p.count; q++) { const f = 0.8 + r() * 0.4; p.setX(q, p.getX(q) * f); p.setZ(q, p.getZ(q) * f); }
      g.translate(x, h * 0.35 + t * h * 0.62 + ch / 2, z);
      G.green.push(g);
    }
  } else {
    // bare, twisting branches of a dry-season forest
    const branch = (x0, y0, z0, len, ang, tilt, depth) => {
      const g = new T.CylinderGeometry(0.02 + depth * 0.025, 0.04 + depth * 0.03, len, 5);
      g.translate(0, len / 2, 0); g.rotateZ(tilt); g.rotateY(ang); g.translate(x0, y0, z0);
      G.bark.push(g);
      const ex = x0 + Math.sin(tilt) * -Math.cos(ang) * len, ey = y0 + Math.cos(tilt) * len, ez = z0 + Math.sin(tilt) * Math.sin(ang) * len;
      if (depth > 0) for (let k = 0; k < 2; k++) branch(ex, ey, ez, len * 0.7, ang + (r() - 0.5) * 2, tilt + (r() - 0.5) * 0.9, depth - 1);
    };
    for (let k = 0; k < 3; k++) branch(x, h * (0.55 + k * 0.12), z, 1.6 + r(), r() * 6.28, 0.5 + r() * 0.6, 2);
  }
}

function cactus(T, G, x, z, r) {
  if (r() < 0.5) {
    const h = 2.2 + r() * 2.5;
    const g = new T.CylinderGeometry(0.22, 0.26, h, 14, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const f = 1 + 0.12 * Math.cos(a * 7); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
    g.translate(x, h / 2, z); G.cactus.push(g);
    const top = new T.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); top.translate(x, h, z); G.cactus.push(top);
    if (r() < 0.6) { const a = new T.CylinderGeometry(0.15, 0.17, h * 0.4, 10); a.translate(x + 0.5, h * 0.55, z); G.cactus.push(a); const j = new T.CylinderGeometry(0.15, 0.15, 0.5, 8); j.rotateZ(Math.PI / 2); j.translate(x + 0.25, h * 0.36, z); G.cactus.push(j); }
  } else {
    // prickly pear pads
    for (let i = 0; i < 7; i++) {
      const g = new T.SphereGeometry(0.28, 10, 8); g.scale(1, 1.2, 0.25);
      g.rotateY(r() * 3); g.rotateZ((r() - 0.5) * 0.8);
      g.translate(x + (r() - 0.5) * 0.7, 0.3 + (i % 3) * 0.42 + r() * 0.1, z + (r() - 0.5) * 0.7);
      G.cactus.push(g);
    }
  }
}

function ocotillo(T, G, x, z, r) {
  for (let i = 0; i < 9; i++) {
    const len = 2.5 + r() * 2.2;
    const g = new T.CylinderGeometry(0.02, 0.04, len, 5);
    g.translate(0, len / 2, 0); g.rotateZ((r() - 0.5) * 0.6); g.rotateY(r() * 6.28); g.translate(x, 0, z);
    G.bark.push(g);
  }
}

function yucca(T, G, x, z, r) {
  const h = 0.6 + r() * 1.4;
  const trunk = new T.CylinderGeometry(0.1, 0.14, h, 6); trunk.translate(x, h / 2, z); G.bark.push(trunk);
  for (let i = 0; i < 26; i++) {
    const g = new T.ConeGeometry(0.03, 0.8, 3); g.translate(0, 0.4, 0);
    g.rotateZ((r() - 0.5) * 2.4); g.rotateY(r() * 6.28); g.translate(x, h, z);
    G.green.push(g);
  }
}
