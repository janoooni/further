// Agave models: rosettes of thick, channelled leaves; a rare flowering stalk with
// branched clusters of yellow flowers (the stalk grows once, after many years).
import { makeSurface } from './tex.js';
import { rng } from './util.js';

function leafGeometry(T, len, wid, lift, droop, twist) {
  // segments along the leaf; 5 points across a V-shaped channel
  const SL = 12, SW = 4;
  const pos = [], uv = [], col = [], idx = [];
  let cx = 0, cy = 0;
  for (let i = 0; i <= SL; i++) {
    const t = i / SL;
    // curve: rises at 'lift', bending down by 'droop' toward the tip
    if (i > 0) { const ang = lift - droop * t * t; cx += Math.cos(ang) * len / SL; cy += Math.sin(ang) * len / SL; }
    const x = cx, y = cy;
    const w = wid * Math.pow(1 - t, 0.75) * (t < 0.08 ? 0.7 + t * 3.7 : 1);
    for (let j = 0; j <= SW; j++) {
      const a = j / SW - 0.5;
      const groove = -Math.abs(a) * 0 + (0.25 - a * a) * wid * 0.55 * (1 - t); // channel: center sits lower
      const z = a * w * 2;
      pos.push(x, y - groove + Math.abs(a) * w * 0.35 * Math.sin(twist), z);
      uv.push(t * 2, j / SW);
      // pale base, blue-green body, dark brown terminal spine
      const tip = Math.max(0, (t - 0.88) / 0.12);
      const edge = Math.abs(a) * 2;
      col.push(
        (1 - tip) * (0.95 + edge * 0.08) + tip * 0.32,
        (1 - tip) * (0.98 + edge * 0.06) + tip * 0.22,
        (1 - tip) * (0.95 - edge * 0.05) + tip * 0.14,
      );
    }
  }
  for (let i = 0; i < SL; i++) for (let j = 0; j < SW; j++) {
    const a = i * (SW + 1) + j, b = a + SW + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildAgave(T, photos, { kind = 'rosette', seed = 1, scale = 1 } = {}) {
  const r = rng(seed);
  const group = new T.Group();
  const leafS = makeSurface(T, 'agaveLeaf', photos, 256);
  const leafMat = new T.MeshStandardMaterial({ map: leafS.map, normalMap: leafS.normalMap, normalScale: new T.Vector2(0.4, 0.4), vertexColors: true, roughness: 0.55, side: T.DoubleSide });
  const dry = kind === 'cut';
  if (dry) leafMat.color.set('#B8B08E');

  // rosette
  const n = kind === 'young' ? 14 : 26;
  const size = (kind === 'young' ? 0.55 : 1) * scale;
  const geos = [];
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const len = (0.7 + 0.9 * (1 - k * 0.6)) * size * (0.9 + r() * 0.2);
    const lift = 0.35 + k * 0.95 + (r() - 0.5) * 0.12;        // outer leaves lie low, inner stand up
    const droop = (1 - k) * 0.5 + (dry ? 0.5 : 0);
    const g = leafGeometry(T, len, 0.11 * size * (1.1 - k * 0.3), lift, droop, r());
    g.rotateY(i * 2.39996 + r() * 0.1);
    g.translate(0, 0.05 + k * 0.12 * size, 0);
    geos.push(g);
  }
  const merged = mergeGeos(T, geos);
  const rosette = new T.Mesh(merged, leafMat);
  group.add(rosette);

  const out = { group, clusters: [], kind, pollinated: false, visited: false, mats: [leafMat], geos: [merged] };

  if (kind === 'bloom' || kind === 'cut') {
    const stalkS = makeSurface(T, 'stalk', photos, 256);
    const stalkMat = new T.MeshStandardMaterial({ map: stalkS.map, normalMap: stalkS.normalMap, roughness: 0.8, color: dry ? '#9A8C6A' : '#C9C8A0' });
    out.mats.push(stalkMat);
    const H = kind === 'cut' ? 0.5 : (6.2 + r() * 1.4) * Math.min(1.15, scale);
    const lean = (r() - 0.5) * 0.12;
    const sg = new T.CylinderGeometry(0.045, 0.14, H, 10, 8);
    sg.translate(0, H / 2, 0);
    const p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + lean * y * y / H); }
    sg.computeVertexNormals();
    group.add(new T.Mesh(sg, stalkMat)); out.geos.push(sg);
    if (kind === 'cut') {
      const cap = new T.CircleGeometry(0.13, 12); cap.rotateX(-Math.PI / 2); cap.translate(lean * H, H + 0.005, 0);
      const capMat = new T.MeshStandardMaterial({ color: '#D8CBA0', roughness: 0.9 });
      group.add(new T.Mesh(cap, capMat)); out.geos.push(cap); out.mats.push(capMat);
      out.height = H;
      return out;
    }
    // branches with flower clusters
    const branchGeos = [];
    const flowerCenters = [];
    const nb = 11;
    for (let b = 0; b < nb; b++) {
      const t = 0.42 + (b / (nb - 1)) * 0.56;
      const y = H * t;
      const bl = (0.95 - t * 0.7) * scale * (0.85 + r() * 0.3);
      const a = b * 2.2 + r() * 0.5;
      const up = 0.45 + r() * 0.2;
      const bx = lean * y * y / H;
      const g = new T.CylinderGeometry(0.012, 0.025, bl, 5);
      g.translate(0, bl / 2, 0);
      g.rotateZ(-(Math.PI / 2 - up));
      g.rotateY(a);
      g.translate(bx, y, 0);
      branchGeos.push(g);
      const ex = bx + Math.cos(a) * Math.cos(up) * bl, ez = -Math.sin(a) * Math.cos(up) * bl, ey = y + Math.sin(up) * bl;
      flowerCenters.push(new T.Vector3(ex, ey + 0.08, ez));
    }
    const bm = mergeGeos(T, branchGeos);
    group.add(new T.Mesh(bm, stalkMat)); out.geos.push(bm);

    // each cluster: many upright tubular flowers with long yellow stamens (a pom-pom)
    const per = 120;
    // one flower: a short green-yellow tube, then fine filaments tipped with pollen-heavy anthers
    const parts = [];
    const paint = (geo, hex) => { const c = new T.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new T.BufferAttribute(a, 3)); return geo; };
    const tube = new T.CylinderGeometry(0.009, 0.006, 0.05, 5); tube.translate(0, 0.025, 0); parts.push(paint(tube, '#9FA04A'));
    for (let f = 0; f < 4; f++) {
      const a = f / 4 * Math.PI * 2, lean = 0.22;
      const fil = new T.CylinderGeometry(0.0016, 0.0022, 0.085, 3); fil.translate(0, 0.0425, 0);
      fil.rotateZ(Math.cos(a) * lean); fil.rotateX(Math.sin(a) * lean); fil.translate(0, 0.045, 0); parts.push(paint(fil, '#E8D9A0'));
      const an = new T.BoxGeometry(0.008, 0.0045, 0.0045);
      an.translate(-Math.sin(Math.cos(a) * lean) * 0.085, 0.045 + 0.085 * Math.cos(lean), Math.sin(Math.sin(a) * lean) * 0.085); parts.push(paint(an, '#F0B42E'));
    }
    const fg = mergeGeos(T, parts);
    const fm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, emissive: '#3A2C08', emissiveIntensity: 0.35 });
    const inst = new T.InstancedMesh(fg, fm, flowerCenters.length * per);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(1, 1, 1), up = new T.Vector3(0, 1, 0);
    let k = 0;
    for (const c of flowerCenters) {
      for (let i = 0; i < per; i++) {
        // directions over most of a sphere, biased upward
        const th = r() * Math.PI * 2, ph = Math.acos(1 - r() * 1.5);
        v.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
        q.setFromUnitVectors(up, v);
        const s = 1.0 + r() * 0.6; sc.set(s, s, s);
        m4.compose(c.clone().addScaledVector(v, 0.04), q, sc);
        inst.setMatrixAt(k++, m4);
      }
    }
    group.add(inst); out.geos.push(fg); out.mats.push(fm);
    out.flowerMat = fm;

    // seed capsules, hidden until pollinated
    const pg = new T.SphereGeometry(0.035, 8, 6); pg.scale(1, 1.6, 1);
    const pm = new T.MeshStandardMaterial({ color: '#6E8A3A', roughness: 0.5 });
    const pods = new T.InstancedMesh(pg, pm, flowerCenters.length * 9);
    k = 0;
    for (const c of flowerCenters) for (let i = 0; i < 9; i++) {
      const th = r() * Math.PI * 2;
      v.set(Math.cos(th) * 0.07, 0.02 + r() * 0.05, Math.sin(th) * 0.07);
      m4.compose(c.clone().add(v), q.identity(), sc.set(1, 1, 1));
      pods.setMatrixAt(k++, m4);
    }
    pods.visible = false;
    group.add(pods); out.geos.push(pg); out.mats.push(pm);
    out.pods = pods;
    out.clusters = flowerCenters;
    out.height = H;
  }
  return out;
}

// Plain merge of non-indexed/indexed geometries that share the same attributes.
export function mergeGeos(T, geos) {
  const names = Object.keys(geos[0].attributes);
  const attrs = {}; names.forEach(nm => attrs[nm] = []);
  const idx = []; let off = 0;
  for (const g of geos) {
    for (const nm of names) { const a = g.attributes[nm]; for (let i = 0; i < a.array.length; i++) attrs[nm].push(a.array[i]); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.array[i] + off);
    else for (let i = 0; i < g.attributes.position.count; i++) idx.push(i + off);
    off += g.attributes.position.count;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  for (const nm of names) out.setAttribute(nm, new T.Float32BufferAttribute(attrs[nm], geos[0].attributes[nm] ? geos[0].attributes[nm].itemSize || 3 : 3));
  out.setIndex(idx);
  return out;
}
