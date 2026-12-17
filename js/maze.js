// Hex-lattice maze in the style of the Figma reference:
// pointy-top hex cells give vertical walls and ±30° diagonals (the 0/60/120° family),
// one entrance on the west side and one exit on the east side.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// dir: 0 NE, 1 E, 2 SE, 3 SW, 4 W, 5 NW (z grows "south", i.e. down on the sky map)
const N_EVEN = [[0, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const N_ODD = [[1, -1], [1, 0], [1, 1], [0, 1], [-1, 0], [0, -1]];

function makeGrid(cols, rows, R) {
  const W = Math.sqrt(3) * R;
  const idx = (c, r) => r * cols + c;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push({ c, r, x: W * (c + 0.5 * (r & 1)), z: 1.5 * R * r, links: [false, false, false, false, false, false] });
    }
  }
  const neighbor = (i, d) => {
    const { c, r } = cells[i];
    const o = (r & 1 ? N_ODD : N_EVEN)[d];
    const nc = c + o[0], nr = r + o[1];
    if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) return -1;
    return idx(nc, nr);
  };
  const vertex = (i, k) => {
    const a = (-90 + 60 * k) * Math.PI / 180;
    return [cells[i].x + R * Math.cos(a), cells[i].z + R * Math.sin(a)];
  };
  const link = (i, d) => {
    const j = neighbor(i, d);
    cells[i].links[d] = true;
    cells[j].links[(d + 3) % 6] = true;
  };
  return { cols, rows, R, W, cells, idx, neighbor, vertex, link };
}

function carve(g, rand) {
  const seen = new Array(g.cells.length).fill(false);
  const stack = [Math.floor(rand() * g.cells.length)];
  seen[stack[0]] = true;
  while (stack.length) {
    const i = stack[stack.length - 1];
    const opts = [];
    for (let d = 0; d < 6; d++) {
      const j = g.neighbor(i, d);
      if (j >= 0 && !seen[j]) opts.push(d);
    }
    if (!opts.length) { stack.pop(); continue; }
    const d = opts[Math.floor(rand() * opts.length)];
    const j = g.neighbor(i, d);
    g.link(i, d);
    seen[j] = true;
    stack.push(j);
  }
}

function braid(g, rand, p) {
  for (let i = 0; i < g.cells.length; i++) {
    const n = g.cells[i].links.filter(Boolean).length;
    if (n !== 1 || rand() > p) continue;
    const opts = [];
    for (let d = 0; d < 6; d++) if (!g.cells[i].links[d] && g.neighbor(i, d) >= 0) opts.push(d);
    if (opts.length) g.link(i, opts[Math.floor(rand() * opts.length)]);
  }
}

function bfs(g, sources) {
  const dist = new Array(g.cells.length).fill(-1);
  const prev = new Array(g.cells.length).fill(-1);
  const origin = new Array(g.cells.length).fill(-1);
  const q = [];
  sources.forEach((s, k) => { dist[s] = 0; origin[s] = k; q.push(s); });
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    for (let d = 0; d < 6; d++) {
      if (!g.cells[i].links[d]) continue;
      const j = g.neighbor(i, d);
      if (dist[j] >= 0) continue;
      dist[j] = dist[i] + 1; prev[j] = i; origin[j] = origin[i]; q.push(j);
    }
  }
  return { dist, prev, origin };
}

export function solve(g, from, to) {
  const { prev } = bfs(g, [from]);
  const path = [];
  for (let i = to; i >= 0; i = prev[i]) { path.push(i); if (i === from) break; }
  return path.reverse();
}

// Locate the cell containing a world point (nearest center is exact for a hex grid).
export function cellAt(g, x, z) {
  const r0 = Math.round(z / (1.5 * g.R));
  let best = -1, bd = Infinity;
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    if (r < 0 || r >= g.rows) continue;
    const c0 = Math.round(x / g.W - 0.5 * (r & 1));
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (c < 0 || c >= g.cols) continue;
      const cell = g.cells[g.idx(c, r)];
      const d = (cell.x - x) ** 2 + (cell.z - z) ** 2;
      if (d < bd) { bd = d; best = g.idx(c, r); }
    }
  }
  return best;
}

export function buildMaze(cfg) {
  let g, entrance, exit, path, rand;
  for (let attempt = 0; attempt < 400; attempt++) {
    rand = mulberry32(cfg.seed * 7919 + attempt * 104729 + 17);
    g = makeGrid(cfg.cols, cfg.rows, cfg.R);
    if (cfg.corridor) {
      for (let c = 0; c < cfg.cols - 1; c++) g.link(g.idx(c, 0), 1);
      entrance = 0; exit = cfg.cols - 1;
      path = solve(g, entrance, exit);
      break;
    }
    carve(g, rand);
    braid(g, rand, cfg.braid);
    const rIn = Math.min(cfg.rows - 1, Math.floor(cfg.rows / 2 + (rand() - 0.5) * 2));
    const rOut = Math.floor(rand() * cfg.rows);
    entrance = g.idx(0, rIn);
    exit = g.idx(cfg.cols - 1, rOut);
    path = solve(g, entrance, exit);
    if (path.length >= cfg.pathRange[0] && path.length <= cfg.pathRange[1]) break;
  }

  // Walls. Each shared edge is emitted once; boundary edges always.
  const walls = [];
  const addWall = (i, d, boundary, invisible = false) => {
    const [ax, az] = g.vertex(i, d);
    const [bx, bz] = g.vertex(i, (d + 1) % 6);
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    // normal points into cell i
    let nx = -dz / len, nz = dx / len;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if ((g.cells[i].x - mx) * nx + (g.cells[i].z - mz) * nz < 0) { nx = -nx; nz = -nz; }
    walls.push({
      ax, az, bx, bz, nx, nz, len, boundary, invisible,
      phase: rand() * Math.PI * 2,
      amp: cfg.shifting && !boundary ? 1.5 : 0,
      texOff: rand() * 40,
    });
  };
  for (let i = 0; i < g.cells.length; i++) {
    for (let d = 0; d < 6; d++) {
      const j = g.neighbor(i, d);
      if (j < 0) {
        if (i === exit && d === 1) continue;           // open exit
        addWall(i, d, true, i === entrance && d === 4); // entrance: blocked but not drawn
      } else if (i < j && !g.cells[i].links[d]) {
        addWall(i, d, false);
      }
    }
  }

  const onPath = new Set(path);
  const { dist: pathDist, origin } = bfs(g, path);
  const pick = (t) => path[Math.max(1, Math.min(path.length - 2, Math.round(t * (path.length - 1))))];
  const used = new Set([entrance, exit]);

  // Restored stopovers: mostly one cell off the route, so reaching one is a choice.
  const stopovers = [];
  for (let k = 0; k < cfg.stopovers; k++) {
    const target = Math.round(((k + 1) / (cfg.stopovers + 1)) * (path.length - 1));
    let best = -1, bs = Infinity;
    for (let i = 0; i < g.cells.length; i++) {
      if (used.has(i)) continue;
      const off = pathDist[i];
      if (off !== 1 && !(off === 0 && k === cfg.stopovers - 1 && cfg.id === 's5')) continue;
      const s = Math.abs(origin[i] - target) + (off === 0 ? 3 : 0);
      if (s < bs) { bs = s; best = i; }
    }
    if (best < 0) best = pick((k + 1) / (cfg.stopovers + 1));
    used.add(best);
    stopovers.push({ x: g.cells[best].x, z: g.cells[best].z, cell: best, line: cfg.lines[k] ?? k, used: false });
  }

  // Sky View encounter points sit on the route.
  const encounters = [];
  const encT = cfg.corridor ? [] : cfg.tutorial ? [0.55] : [0.18, 0.5, 0.78];
  for (const t of encT) {
    const i = pick(t);
    encounters.push({ x: g.cells[i].x, z: g.cells[i].z, cell: i, hit: false });
  }

  const hazards = [];
  if (cfg.hazard === 'leaves') {
    const cand = g.cells.map((_, i) => i).filter(i => !used.has(i) && i !== entrance && pathDist[i] <= 1);
    for (const i of cand) {
      if (rand() > (onPath.has(i) ? 0.55 : 0.3)) continue;
      const a = rand() * Math.PI * 2;
      hazards.push({ type: 'leaves', x: g.cells[i].x + Math.cos(a) * 2.6, z: g.cells[i].z + Math.sin(a) * 2.6, r: 1.7 });
    }
  } else if (cfg.hazard === 'flood') {
    for (const t of [0.3, 0.55, 0.82]) {
      let i = pick(t);
      const a = rand() * Math.PI * 2;
      hazards.push({
        type: 'flood',
        ox: g.cells[i].x + Math.cos(a) * g.R * 0.75, oz: g.cells[i].z + Math.sin(a) * g.R * 0.75,
        base: a + Math.PI, sweep: 1.2, speed: 0.6 + rand() * 0.4, phase: rand() * 6.28,
        range: 15, half: 0.24,
      });
    }
  } else if (cfg.hazard === 'fog') {
    for (const t of [0.25, 0.42, 0.6, 0.72, 0.9]) {
      const i = pick(t);
      if (used.has(i)) continue;
      hazards.push({ type: 'fog', bx: g.cells[i].x, bz: g.cells[i].z, x: g.cells[i].x, z: g.cells[i].z, r: 2.6,
        phase: rand() * 6.28, speed: 0.35 + rand() * 0.25, amp: 3.2 });
    }
  }

  const ec = g.cells[entrance], xc = g.cells[exit];
  return {
    ...g, walls, path, entrance, exit, stopovers, encounters, hazards,
    start: { x: ec.x - g.W * 0.25, z: ec.z, heading: 0 },
    exitLine: xc.x + g.W / 2 - 0.4, exitZ: xc.z,
    bounds: {
      minX: -g.W / 2, maxX: g.W * (cfg.cols + 0.5) - g.W / 2,
      minZ: -g.R, maxZ: 1.5 * g.R * (cfg.rows - 1) + g.R,
    },
  };
}

// Wall position at time t (Spray setting walls drift along their normal).
export function wallOffset(w, t) {
  return w.amp ? w.amp * Math.sin(t * 0.55 + w.phase) : 0;
}
