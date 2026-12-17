// One maze section, played in first person: flight, echo, feeding and pollination, the scent trail,
// the minimap and markers, and the opening fly-through.
import { buildWorld, EYE } from './world.js';
import { cellAt } from './maze.js';
import { clamp, lerp, damp } from './util.js';
import { iconImage } from './icons.js';
import { UI } from './config.js';
import { makeBat } from './bat3d.js';

const PING = { grow: 0.9, hold: 1.1, fade: 0.9, cooldown: 0.8 };
const RANGE = (ceil) => (ceil ? 20 : 24);
const BAT_R = 0.55, WALL_R = 1.9, PILLAR_R = 2.0;
// Upright phones keep a sensible side-to-side view instead of a narrow slot.
const fovFor = (aspect) => (aspect >= 1.2 ? 72 : Math.min(100, 2 * Math.atan(Math.tan(31 * Math.PI / 180) / aspect * 1.2) * 180 / Math.PI));
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function dotTex(T, rgb) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.35, `rgba(${rgb},.55)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export class Level {
  constructor({ T, renderer, sec, levelIdx, run, photos, hooks, aspect }) {
    this.T = T; this.renderer = renderer; this.sec = sec; this.run = run; this.hooks = hooks; this.levelIdx = levelIdx;
    this.world = buildWorld(T, sec, photos, { fewerLights: run.owned.has('dim_lights'), feeder: run.owned.has('hang_feeder') && (sec.biome === 'desert' || sec.biome === 'grassland') });
    const W = this.world, m = this.m = W.maze;
    this.scene = W.scene;
    this.camera = new T.PerspectiveCamera(fovFor(aspect), aspect, 0.05, 1200);
    const nx = m.path && m.path.length > 1 ? m.cells[m.path[1]] : { x: m.start.x + 5, z: m.start.z };
    this.startH = Math.atan2(nx.z - m.start.z, nx.x - m.start.x);
    this.bat = { x: m.start.x + 1.5, z: m.start.z, h: this.startH, steer: 0, phase: 0, speed: 0 };
    this.t = 0; this.ping = null; this.pingCd = 0; this.autoPinged = false;
    this.revealed = new Set([m.entrance]);
    this.feed = null; this.done = false; this.touching = false; this.inLight = 0;
    this.blockedToastAt = -10;
    // How many to pollinate: never more than this maze can give.
    const blooms = sec.crisis ? 2 : W.agaves.length;   // no flowers at first: help (or luck) brings two
    this.need = sec.need ? Math.min(sec.need, run.pollen ? blooms : Math.max(0, blooms - 1)) : 0;
    this.pollinated = 0;

    // scent trail
    this.nMotes = 140;
    const mg = new T.BufferGeometry();
    this.motePos = new Float32Array(this.nMotes * 3);
    mg.setAttribute('position', new T.BufferAttribute(this.motePos, 3));
    this.moteTex = dotTex(T, '255,205,110');
    this.moteMat = new T.PointsMaterial({ size: 0.22, map: this.moteTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    this.motes = new T.Points(mg, this.moteMat);
    this.scene.add(this.motes);
    // pollen burst
    this.nPollen = 90;
    const pg = new T.BufferGeometry();
    this.pollenPos = new Float32Array(this.nPollen * 3);
    this.pollenVel = new Float32Array(this.nPollen * 3);
    pg.setAttribute('position', new T.BufferAttribute(this.pollenPos, 3));
    this.pollenMat = new T.PointsMaterial({ size: 0.05, map: this.moteTex, color: '#FFE08A', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    this.pollen = new T.Points(pg, this.pollenMat);
    this.scene.add(this.pollen);

    this.distCache = new Map();
    this.cell = cellAt(m, this.bat.x, this.bat.z);
    this.shake = 0; this.wasTouching = false; this.warm = 0;

    // her pup, once born
    if (sec.pup) {
      this.pup = makeBat(T, { scale: 1.45, fur: '#9A8576', membrane: '#7A5A50' });
      this.scene.add(this.pup.group);
      this.pupLight = new T.PointLight('#FFD2A8', 3, 5.5, 1.6);
      this.scene.add(this.pupLight);
      // the nursery: mothers hanging together from the ceiling, wrapped in their wings
      this.colony = [];
      if (sec.birth) {
        const H = W.H || 4.8, fx = Math.cos(this.bat.h), fz = Math.sin(this.bat.h), sx = -fz, sz = fx;
        for (let i = 0; i < 9; i++) {
          const mb = makeBat(T, { scale: 1.9 + (i % 3) * 0.12, fur: i % 2 ? '#7E6B5E' : '#8A7666' });
          const along = 2.6 + (i % 3) * 0.55 + Math.floor(i / 3) * 0.25, side = (Math.floor(i / 3) - 1) * 0.42 + (i % 3 - 1) * 0.12;
          mb.group.position.set(this.bat.x + fx * along + sx * side, H - 0.55 - (i % 2) * 0.12, this.bat.z + fz * along + sz * side);
          mb.group.rotation.set(0, (i * 1.7) % 6.28, -Math.PI / 2);
          mb.pose(0.3, 1);
          this.scene.add(mb.group); this.colony.push(mb);
        }
      }
      this.pupS = { x: this.bat.x + Math.cos(this.bat.h) * 3, z: this.bat.z + Math.sin(this.bat.h) * 3, y: EYE + 0.2, vx: 0, vz: 0, h: this.bat.h, phase: 0, answer: -1, glow: 0, stamina: 1, grow: sec.goal === 'exit' ? 0 : 0.45 };
      this.carry = false;
    }
  }

  // How far she can see along a direction before rock.
  clearRay(x, z, h, max) {
    const dx = Math.cos(h), dz = Math.sin(h);
    let best = max;
    for (const w of this.m.walls) {
      const ex = w.bx - w.ax, ez = w.bz - w.az;
      const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue;
      const t = ((w.ax - x) * ez - (w.az - z) * ex) / den, u = ((w.ax - x) * dz - (w.az - z) * dx) / den;
      if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
    }
    return best;
  }

  // The pup flies a few metres ahead of her, a little unsteady, and answers every echo with her own small call.
  // She grows through the night. Flying tires her; carried, she rests and her mother tires instead.
  updatePup(dt) {
    if (!this.pup) return;
    const P = this.pupS, b = this.bat;
    P.grow = Math.min(1, P.grow + dt / 260);
    const sc = 1.2 + P.grow * 0.55;
    this.pup.group.scale.setScalar(sc);
    if (P.answer >= 0) { P.answer -= dt; if (P.answer < 0) { this.hooks.sfx('pup'); P.glow = 1; } }
    P.glow = Math.max(0, P.glow - dt * 1.2);
    if (this.carry) {
      // clinging to her chest: just in sight at the bottom of the view, wings folded
      P.stamina = Math.min(1, P.stamina + dt / 14);
      P.x = b.x + Math.cos(b.h) * 0.62 + Math.sin(b.h) * 0.24; P.z = b.z + Math.sin(b.h) * 0.62 - Math.cos(b.h) * 0.24; P.vx = P.vz = 0; P.h = b.h;
      P.y = EYE - 0.25 + Math.sin(b.phase) * 0.015;
      P.phase += dt * 0.5;
      this.pup.pose(0.3, 1);
      this.pup.group.position.set(P.x, P.y, P.z);
      this.pup.group.rotation.set(0, -P.h, 0);
      this.pupLight.position.set(b.x, EYE + 0.4, b.z); this.pupLight.intensity = 1.2 + P.glow * 2; this.pupLight.distance = 2.5;
      return;
    }
    P.stamina = Math.max(0, P.stamina - dt / 55);
    const tired = P.stamina < 0.2;
    // a point ahead of her, pulled in so it never sits inside rock
    const want = tired ? 2.3 : 3.2;
    const ahead = Math.max(2.2, Math.min(want, this.clearRay(b.x, b.z, b.h, want + 1.2) - 1.1));
    const ax = b.x + Math.cos(b.h) * ahead, az = b.z + Math.sin(b.h) * ahead;
    const wob = (Math.sin(this.t * 0.9) * 0.5 + Math.sin(this.t * 2.3) * 0.15) * (1 - P.grow * 0.5);
    const sh = b.h + Math.PI / 2 * Math.sign(wob || 1);
    const room = Math.max(0, this.clearRay(ax, az, sh, 2) - 0.9);
    const side = Math.sign(wob) * Math.min(Math.abs(wob), room);
    const tx = ax + Math.cos(sh) * Math.abs(side), tz = az + Math.sin(sh) * Math.abs(side);
    // a damped spring: smooth, no snapping
    const K = tired ? 5 : 9, D = 2 * Math.sqrt(K);
    P.vx += ((tx - P.x) * K - P.vx * D) * dt; P.vz += ((tz - P.z) * K - P.vz * D) * dt;
    P.x += P.vx * dt; P.z += P.vz * dt;
    // never in her face: always at least two metres ahead, and not far to the side
    {
      const fx = Math.cos(b.h), fz = Math.sin(b.h), rx = P.x - b.x, rz = P.z - b.z;
      let f = rx * fx + rz * fz, l = -rx * fz + rz * fx;
      f = Math.max(f, 2.0); l = clamp(l, -0.9, 0.9);
      P.x = b.x + fx * f - fz * l; P.z = b.z + fz * f + fx * l;
    }
    const sp = Math.hypot(P.vx, P.vz);
    const hw = sp > 0.4 ? Math.atan2(P.vz, P.vx) : b.h;
    P.h += Math.atan2(Math.sin(hw - P.h), Math.cos(hw - P.h)) * damp(0.12, dt);
    P.y = lerp(P.y, EYE + (tired ? -0.25 : 0.15) + Math.sin(this.t * 1.7) * 0.15, damp(0.1, dt));
    P.phase += dt * (tired ? 2.6 : 4.2);
    this.pup.pose(P.phase % 1, 0);
    this.pup.group.position.set(P.x, P.y, P.z);
    this.pup.group.rotation.set(0, -P.h, Math.sin(P.phase * Math.PI * 2) * 0.05);
    this.pupLight.position.set(P.x - Math.cos(b.h) * 1.1, P.y + 0.7, P.z - Math.sin(b.h) * 1.1);
    this.pupLight.intensity = 3 + P.glow * 4; this.pupLight.distance = 5.5;
    if (tired && !this.tiredToast) { this.tiredToast = true; this.hooks.sfx('pup'); }
  }

  // ----- help bought with seeds -----
  addBloom() {
    const a = this.world.spawnBloom(this.cell >= 0 ? this.cell : this.m.entrance, this.bat.h, this.bat.x, this.bat.z);
    this.afterSpawn([a]);
  }
  addBlooms(n) { this.afterSpawn(this.world.spawnBlooms(n, this.cell >= 0 ? this.cell : this.m.entrance)); }
  afterSpawn(list) {
    for (const a of list) { a.heard = true; a.glowT = 0; a.glowDelay = 0.2; this.revealed.add(a.cell); }
    this._plumes = null; this.distCache.clear();
    this.heardToastDone = true;
  }
  nearLight() { const b = this.bat; return this.world.hazards.find(hz => Math.hypot(b.x - hz.x, b.z - hz.z) < hz.r); }
  lightOff() { const hz = this.nearLight(); if (hz) this.world.lightOff(hz); this.inLight = 0; }
  treat() { this.run.treated = true; this.fungus = 0; }

  // --- graph helpers ---
  distFrom(cell) {
    if (this.distCache.has(cell)) return this.distCache.get(cell);
    const m = this.m, d = new Array(m.cells.length).fill(1e9);
    d[cell] = 0; const q = [cell];
    for (let h = 0; h < q.length; h++) {
      const i = q[h];
      for (let k = 0; k < 6; k++) {
        if (!m.cells[i].links[k]) continue;
        const j = m.neighbor(i, k);
        if (j >= 0 && d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); }
      }
    }
    this.distCache.set(cell, d);
    return d;
  }
  pathTo(from, to) {
    const d = this.distFrom(to), m = this.m, out = [];
    let i = from, guard = 0;
    while (i !== to && guard++ < 200) {
      let best = -1;
      for (let k = 0; k < 6; k++) {
        if (!m.cells[i].links[k]) continue;
        const j = m.neighbor(i, k);
        if (j >= 0 && d[j] < d[i]) { best = j; break; }
      }
      if (best < 0) break;
      out.push(best); i = best;
    }
    return out;
  }

  goalDone() { return this.need === 0 ? true : this.pollinated >= this.need; }

  // Where the scent leads: nearest flowering agave still to visit, then the way out.
  target(all = false) {
    const W = this.world;
    if (!this.goalDone()) {
      let best = null, bd = 1e9;
      for (const a of W.agaves) {
        if (a.visited || (!all && !a.heard)) continue;
        if (this.run.pollen && this.run.pollen === a.id) continue;
        const d = this.distFrom(a.cell)[this.cell >= 0 ? this.cell : this.m.entrance];
        if (d < bd) { bd = d; best = a; }
      }
      if (best) return { kind: 'agave', cell: best.cell, x: best.x, z: best.z, y: 3.5, ag: best };
    }
    return { kind: 'exit', cell: this.m.exit, x: this.world.exitPos.x, z: this.world.exitPos.z, y: EYE };
  }

  doPing() {
    if (this.pingCd > 0 || this.feed) return false;
    this.pingCd = PING.cooldown + PING.grow;
    this.ping = { age: 0, x: this.bat.x, z: this.bat.z };
    this.hooks.sfx('ping');
    if (this.pup) this.pupS.answer = 0.4;
    // cells the echo reaches join the minimap
    const range = RANGE(this.world.biome.ceiling);
    const d = this.distFrom(this.cell >= 0 ? this.cell : this.m.entrance);
    this.m.cells.forEach((c, i) => {
      if (d[i] <= 3 && Math.hypot(c.x - this.bat.x, c.z - this.bat.z) < range) this.revealed.add(i);
    });
    // a flowering agave within a few turns sends back a sweeter echo
    for (const a of this.world.agaves) {
      if (a.visited || d[a.cell] > 4) continue;
      const dist = Math.hypot(a.x - this.bat.x, a.z - this.bat.z);
      if (dist > range * 1.6) continue;
      const first = !a.heard;
      a.heard = true; this.revealed.add(a.cell);
      a.glowT = 0; a.glowDelay = 0.25 + dist / 30;
      setTimeout(() => this.hooks.sfx('sweet'), a.glowDelay * 1000);
      if (first && !this.heardToastDone) { this.heardToastDone = true; this.hooks.toast('A sweet echo. A flowering agave is close.', 'echo'); }
    }
    return true;
  }

  // ----- update -----
  update(dt, input) {
    if (this.done) return;
    const run = this.run, b = this.bat, m = this.m, W = this.world;
    this.t += dt;
    this.pingCd = Math.max(0, this.pingCd - dt);
    this.animPing(dt);
    this.animPollen(dt);
    if (this.feed) { this.updateFeed(dt); this.updateMotes(dt); return; }
    if (input.ping) this.doPing();
    if (!this.autoPinged && this.t > 0.6) { this.autoPinged = true; this.doPing(); }

    // steering: smooth, never twitchy
    let target = input.steer || 0;
    if (input.pointerX != null) { const s = input.pointerX; target = Math.abs(s) < 0.06 ? 0 : clamp(s * 1.6, -1, 1); }
    b.steer = lerp(b.steer, target, damp(0.12, dt));
    b.h += b.steer * 1.75 * dt;
    const e = run.energy;
    const pupCap = this.pup && !this.carry && this.pupS.stamina < 0.2 ? 0.6 : 1;
    let want = 4.4 * (run.heavy || 1) * (this.carry ? 0.85 : 1) * pupCap * (input.slow ? 0.45 : 1) * (0.7 + 0.3 * clamp(e / 40, 0, 1));
    if (input.back) want = -1.9;   // down arrow: she backs away from the rock
    b.speed = lerp(b.speed, want, damp(input.back ? 0.12 : 0.06, dt));
    b.x += Math.cos(b.h) * b.speed * dt;
    b.z += Math.sin(b.h) * b.speed * dt;

    // collisions: walls, pillars, plants and rocks
    this.touching = false;
    const goal = this.goalDone();
    const push = (px, pz, rad, slideA) => {
      const ox = b.x - px, oz = b.z - pz, d = Math.hypot(ox, oz);
      if (d < rad && d > 1e-5) {
        b.x = px + (ox / d) * rad; b.z = pz + (oz / d) * rad; this.touching = true;
        if (slideA != null) {
          let ta = slideA; if (Math.cos(ta - b.h) < 0) ta += Math.PI;
          b.h += Math.atan2(Math.sin(ta - b.h), Math.cos(ta - b.h)) * damp(0.1, dt);
        }
      }
    };
    for (const w of m.walls) {
      const dx = w.bx - w.ax, dz = w.bz - w.az;
      const t = clamp(((b.x - w.ax) * dx + (b.z - w.az) * dz) / (w.len * w.len), 0, 1);
      push(w.ax + dx * t, w.az + dz * t, WALL_R, Math.atan2(dz, dx));
    }
    for (const p of W.pillars) push(p.x, p.z, PILLAR_R);
    for (const s of W.solids) push(s.x, s.z, s.r + BAT_R);
    // the way out stays closed until tonight's flowers are done
    const xc = m.cells[m.exit];
    if (!goal && b.x > m.exitLine - 1.2 && Math.abs(b.z - xc.z) < m.R) {
      b.x = m.exitLine - 1.2; this.touching = true;
      b.h += Math.PI * dt * 1.5;
      if (this.t - this.blockedToastAt > 4) { this.blockedToastAt = this.t; this.hooks.toast(`Not yet. Pollinate ${this.need - this.pollinated} more agave first.`, 'agave'); }
    }

    // she flinches when she hits rock
    // a fresh hit (not sliding along the rock) costs energy, more each night
    this.freeT = this.touching ? 0 : (this.freeT || 1) + dt;
    if (this.touching && !this.wasTouching && this.lastFree > 0.4 && this.t - (this.lastBump || -9) > 1) {
      this.lastBump = this.t;
      const hit = 1 + 1.1 * Math.min(this.levelIdx, 5) + (this.carry ? 2 : 0);
      run.energy = Math.max(0, run.energy - hit);
      this.shake = 0.35 + hit * 0.02; this.hooks.sfx('bump'); this.hooks.bump(hit);
      if (this.pup && !this.carry) this.pupS.answer = 0.15;
    }
    if (!this.touching) this.lastFree = this.freeT;
    // pinned against rock for a while without backing up: she turns herself free
    if (!this.stuckRef || this.t - this.stuckRef.t > 1) {
      const moved = this.stuckRef ? Math.hypot(b.x - this.stuckRef.x, b.z - this.stuckRef.z) : 9;
      this.stuck = this.touching && moved < 0.6 && !input.back ? (this.stuck || 0) + 1 : 0;
      this.stuckRef = { x: b.x, z: b.z, t: this.t };
    }
    if (this.stuck >= 2) b.h += 2.4 * dt;
    this.wasTouching = this.touching;
    this.shake = Math.max(0, this.shake - dt);

    // energy
    const B = W.biome;
    let drain = (B.ceiling ? 0.3 : 0.4) * (1 + this.levelIdx * 0.1);
    if (this.carry) drain *= 1.8;
    // white-nose fungus in the nursery cave: it spreads over her, and she burns energy to stay warm
    if (this.sec.fungus && !run.treated && this.t > 8) { this.fungus = Math.min(1, (this.fungus || 0) + dt / 6); drain += 1.6 * this.fungus; }
    if (this.sec.biome === 'mine' && run.owned.has('quiet_cave')) drain *= 0.6;
    if (this.touching) drain += 1.5;
    this.inLight = 0;
    for (const hz of W.hazards) if (Math.hypot(b.x - hz.x, b.z - hz.z) < hz.r) this.inLight = 1;
    if (this.inLight) drain += 7;
    run.energy = Math.max(0, run.energy - drain * dt);
    run.nightT += dt / run.dawnSecs;

    // feeders refill
    for (const f of W.feeders) {
      if (!f.used && Math.hypot(b.x - f.x, b.z - f.z) < 2.4) { f.used = true; run.energy = Math.min(100, run.energy + 35); this.hooks.toast('A night feeder. She rests and drinks.', 'feeder'); this.hooks.sfx('chime'); }
    }

    const ci = cellAt(m, b.x, b.z);
    if (ci >= 0) { this.cell = ci; this.revealed.add(ci); }

    // flowering agave: fly close to feed
    for (const a of W.agaves) {
      if (a.visited) continue;
      if (Math.hypot(b.x - a.x, b.z - a.z) < 3.3) { this.startFeed(a); break; }
    }
    // cut stalks: a sad little note, once each
    for (const c of W.cuts) {
      if (!c.noted && Math.hypot(b.x - c.x, b.z - c.z) < 4) { c.noted = true; this.hooks.toast('This stalk was cut before it could bloom.', 'agave'); }
    }

    // wingbeats: slower and deeper as she gets heavier, and when she is tired
    const hz = (e > 60 ? 2.2 : e > 20 ? 1.6 : 1.0) * (0.75 + 0.25 * (run.heavy || 1) ** 4);
    b.phase += dt * Math.PI * 2 * hz;
    this.stress = clamp(this.inLight + (this.touching ? 0.6 : 0) + (e < 30 ? (30 - e) / 30 : 0) + (this.fungus && !run.treated ? 0.4 : 0), 0, 1);
    this.warm = Math.max(0, this.warm - dt * 0.4);
    this.updatePup(dt);
    this.updateMotes(dt);

    if (run.energy <= 0) { this.done = true; return this.hooks.fail('energy'); }
    if (run.nightT >= 1) { this.done = true; return this.hooks.fail('dawn'); }
    if (goal && b.x > m.exitLine + 0.5) { this.done = true; this.hooks.done(); }
  }

  animPing(dt) {
    const U = this.world.U, L = this.world.lights;
    if (!this.ping) { U.uPingA.value = 0; L.echo.intensity = 0; return; }
    const p = this.ping; p.age += dt;
    const range = RANGE(this.world.biome.ceiling);
    const g = clamp(p.age / PING.grow, 0, 1);
    const R = range * (1 - Math.pow(1 - g, 2));
    const fadeT = p.age - PING.grow - PING.hold;
    const env = fadeT < 0 ? Math.min(1, p.age / 0.3) : clamp(1 - fadeT / PING.fade, 0, 1);
    U.uPingO.value.set(p.x, EYE, p.z); U.uPingR.value = R; U.uPingA.value = env * (1 - g * 0.5);
    // the light drifts with her so what she just heard stays around her
    const k = clamp(p.age / 2.2, 0, 0.7), b = this.bat;
    L.echo.position.set(p.x + (b.x - p.x) * k, EYE + 0.3, p.z + (b.z - p.z) * k);
    L.echo.distance = R + 3;
    L.echo.intensity = env * (this.world.biome.ceiling ? 9 : 8);
    if (fadeT > PING.fade) { this.ping = null; U.uPingA.value = 0; L.echo.intensity = 0; }
  }

  // ----- feeding and pollination -----
  startFeed(a) {
    const b = this.bat;
    a.visited = true;
    a.glowT = null; a.flowerMat.emissive.set('#3A2C08'); a.flowerMat.emissiveIntensity = 0.35;
    // lowest flower cluster, from her side
    const cl = a.worldClusters.slice().sort((p, q) => p.y - q.y).slice(0, 4)
      .sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))[0];
    const dir = new this.T.Vector3(b.x - cl.x, 0, b.z - cl.z).normalize();
    const hover = cl.clone().addScaledVector(dir, 0.62); hover.y = cl.y + 0.05;
    const from = this.camera.position.clone();
    const fromLook = new this.T.Vector3(b.x + Math.cos(b.h) * 5, EYE, b.z + Math.sin(b.h) * 5);
    const carrying = this.run.pollen && this.run.pollen !== a.id;
    this.feed = { a, cl, hover, from, fromLook, t: 0, carrying, transferred: false, gotPollen: false };
    this.hooks.sfx('chime');
    this.doPingFree();
  }
  doPingFree() { this.ping = { age: PING.grow * 0.6, x: this.bat.x, z: this.bat.z }; }

  updateFeed(dt) {
    const f = this.feed, run = this.run, b = this.bat;
    f.t += dt;
    // a gentle drink: refill over the hover
    if (f.t > 0.9 && f.t < 2.6) { run.energy = Math.min(100, run.energy + 28 * (1 - 0.04 * Math.min(this.levelIdx, 5)) * dt); this.warm = 1; }
    if (f.t > 1.05 && !f.gotPollen) {
      f.gotPollen = true;
      if (f.carrying) {
        // pollen she brought goes onto these flowers
        f.transferred = true;
        f.a.pollinated = true;
        this.pollinated++;
        run.pollinatedTotal++;
        this.burst(f.cl, -1);
        f.a.pods.visible = true; f.a.pods.scale.setScalar(0.01);
        this.hooks.pollinated(this.pollinated, this.need);
      } else {
        this.hooks.toast('Pollen on her face. Carry it to another flowering agave.', 'pollen');
      }
      this.burst(f.cl, 1);
      run.pollen = f.a.id;
      this.hooks.pollen(true);
      this.hooks.earn('feed');
    }
    if (f.a.pods.visible && f.a.pods.scale.x < 1) f.a.pods.scale.setScalar(Math.min(1, f.a.pods.scale.x + dt * 0.8));
    if (f.t > 3.1) {
      // turn her toward what comes next and fly on
      // turn back out of the alcove the way she came in
      b.h = Math.atan2(f.from.z - f.a.z, f.from.x - f.a.x);
      b.speed = 1.5;
      this.feed = null;
    }
  }

  burst(at, dir) {
    // dir 1: from flowers toward her; -1: from her onto the flowers
    const cam = this.camera.position;
    for (let i = 0; i < this.nPollen; i++) {
      const o = i * 3;
      const s = dir > 0 ? at : cam;
      const e = dir > 0 ? cam : at;
      this.pollenPos[o] = s.x + (Math.random() - 0.5) * 0.2;
      this.pollenPos[o + 1] = s.y + (Math.random() - 0.5) * 0.2;
      this.pollenPos[o + 2] = s.z + (Math.random() - 0.5) * 0.2;
      const sp = 0.6 + Math.random() * 0.9;
      this.pollenVel[o] = (e.x - s.x) * sp + (Math.random() - 0.5) * 0.6;
      this.pollenVel[o + 1] = (e.y - s.y) * sp + (Math.random() - 0.5) * 0.6;
      this.pollenVel[o + 2] = (e.z - s.z) * sp + (Math.random() - 0.5) * 0.6;
    }
    this.pollenMat.opacity = 1; this.pollenLife = 1.4;
    this.pollen.geometry.attributes.position.needsUpdate = true;
  }
  animPollen(dt) {
    if (!(this.pollenLife > 0)) { this.pollenMat.opacity = 0; return; }
    this.pollenLife -= dt;
    for (let i = 0; i < this.nPollen * 3; i++) this.pollenPos[i] += this.pollenVel[i] * dt;
    for (let i = 1; i < this.nPollen * 3; i += 3) this.pollenVel[i] -= 0.4 * dt;
    this.pollenMat.opacity = clamp(this.pollenLife / 0.6, 0, 1);
    this.pollen.geometry.attributes.position.needsUpdate = true;
  }

  // Scent drifts out of the passages around each open flower (a few turns), never along the whole route.
  plumes() {
    if (this._plumes) return this._plumes;
    const m = this.m, out = [];
    for (const a of this.world.agaves) {
      const d = this.distFrom(a.cell);
      const ends = m.cells.map((_, i) => i).filter(i => d[i] === 3 || (d[i] === 2 && m.cells[i].links.filter(Boolean).length === 1));
      for (const e of ends) {
        const pts = [[m.cells[e].x, m.cells[e].z], ...this.pathTo(e, a.cell).map(i => [m.cells[i].x, m.cells[i].z]), [a.x, a.z]];
        let len = 0; const segs = [];
        for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); len += l; }
        out.push({ a, pts, segs, len });
      }
    }
    return (this._plumes = out);
  }
  updateMotes() {
    const live = this.plumes().filter(p => !p.a.visited && !(this.run.pollen && this.run.pollen === p.a.id));
    const show = !this.feed;
    for (let i = 0; i < this.nMotes; i++) {
      const o = i * 3;
      if (!live.length || !show) { this.motePos[o + 1] = -50; continue; }
      const p = live[i % live.length];
      // from the flower outward, thinning as it goes
      const u = ((i * 0.618 + this.t * 0.05) % 1);
      let s = (1 - u) * p.len, k = 0;
      while (k < p.segs.length - 1 && s > p.segs[k]) { s -= p.segs[k]; k++; }
      const f = clamp(s / (p.segs[k] || 1), 0, 1);
      const x = lerp(p.pts[k][0], p.pts[k + 1][0], f), z = lerp(p.pts[k][1], p.pts[k + 1][1], f);
      const fade = u < 0.85 ? 1 : 0;
      this.motePos[o] = x + Math.sin(i * 7.1 + this.t * 0.7) * 0.9;
      this.motePos[o + 1] = fade ? 1.0 + Math.sin(i * 3.3 + this.t * 1.1) * 0.5 + (i % 4) * 0.25 : -50;
      this.motePos[o + 2] = z + Math.cos(i * 5.7 + this.t * 0.6) * 0.9;
    }
    this.motes.geometry.attributes.position.needsUpdate = true;
    // the sweet echo: a warm shimmer on the flowers that answered
    for (const a of this.world.agaves) {
      if (a.glowT == null) continue;
      a.glowT += 1 / 60;
      const t = a.glowT - a.glowDelay;
      const k = t < 0 ? 0 : t < 0.3 ? t / 0.3 : clamp(1 - (t - 0.3) / 1.6, 0, 1);
      a.flowerMat.emissive.set(k > 0 ? '#EE6159' : '#3A2C08');
      a.flowerMat.emissiveIntensity = 0.35 + k * 0.9;
      if (t > 2) { a.glowT = null; a.flowerMat.emissive.set('#3A2C08'); a.flowerMat.emissiveIntensity = 0.35; }
    }
  }

  // ----- camera -----
  render() {
    const b = this.bat, cam = this.camera;
    if (this.feed) {
      const f = this.feed;
      const k = f.t < 0.9 ? ease(f.t / 0.9) : f.t > 2.5 ? 1 - ease((f.t - 2.5) / 0.6) : 1;
      const dip = f.t > 0.9 && f.t < 2.5 ? Math.sin((f.t - 0.9) * 7) * 0.05 : 0;
      const hoverPos = f.hover.clone().lerp(f.cl, dip > 0 ? dip : 0);
      cam.position.copy(f.from).lerp(hoverPos, k);
      const look = f.fromLook.clone().lerp(f.cl, k);
      cam.lookAt(look);
    } else {
      const heavy = 1 + (1 - (this.run.heavy || 1)) * 6;
      const sk = this.shake > 0 ? this.shake * 0.25 : 0;
      cam.position.set(b.x + (Math.random() - 0.5) * sk, EYE + Math.sin(b.phase) * 0.035 * heavy + (Math.random() - 0.5) * sk, b.z + (Math.random() - 0.5) * sk);
      cam.lookAt(b.x + Math.cos(b.h), EYE - 0.04 - Math.max(0, -Math.sin(b.phase)) * 0.02 * heavy, b.z + Math.sin(b.h));
      cam.rotateZ(-b.steer * 0.07 + (Math.random() - 0.5) * sk * 0.6);
    }
    this.world.lights.sense.position.copy(cam.position);
    if (this.world.lights.sky) this.world.lights.sky.position.copy(cam.position);
    this.renderer.render(this.scene, cam);
  }

  // ----- the opening fly-through -----
  // The opening scene: she hangs at the entrance, looking into the dark. Nothing of the maze is shown.
  cinematicPlan() { return { t: 0, dur: 6, pinged: false }; }
  cinematic(dt, plan) {
    plan.t += dt; this.t += dt;
    this.animPing(dt);
    const b = this.bat, cam = this.camera;
    const u = clamp(plan.t / plan.dur, 0, 1);
    // a slow breath forward, a slight turn of the head
    const x = b.x - Math.cos(b.h) * (1.2 - u * 0.8), z = b.z - Math.sin(b.h) * (1.2 - u * 0.8);
    cam.position.set(x, EYE + Math.sin(plan.t * 1.3) * 0.03, z);
    const look = b.h + Math.sin(plan.t * 0.35) * 0.18;
    cam.lookAt(x + Math.cos(look), EYE - 0.05, z + Math.sin(look));
    // one call near the end: only the walls right by the entrance answer
    if (!plan.pinged && plan.t > plan.dur * 0.55) { plan.pinged = true; this.ping = { age: 0, x, z }; this.hooks.sfx('ping'); }
    for (const a of this.world.agaves) a.heard = false;
    this.motesHidden = true; this.motePos.fill(-50); this.motes.geometry.attributes.position.needsUpdate = true;
    this.world.lights.sense.position.copy(cam.position);
    if (this.world.lights.sky) this.world.lights.sky.position.copy(cam.position);
    this.renderer.render(this.scene, cam);
    return plan.t >= plan.dur;
  }
  // The birth, in the nursery cave. Main shows the words and the fades; this moves the camera and the pup.
  // 0-6 the warm cave; 6-9.5 dark; 9.5-17 her newborn, wrapped in its wings; 17-20.5 dark; 20.5-27 it flies.
  birthPlan() { return { t: 0, dur: 27 }; }
  birth(dt, plan) {
    plan.t += dt; this.t += dt;
    const t = plan.t, b = this.bat, cam = this.camera, P = this.pupS;
    const fx = Math.cos(b.h), fz = Math.sin(b.h);
    const sense = this.world.lights.sense;
    if (t < 9.5) {
      // she settles among the other mothers
      const u = clamp(t / 6, 0, 1);
      cam.position.set(b.x + fx * u * 1.2, EYE + 0.4 + u * 0.8, b.z + fz * u * 1.2);
      const a = b.h + Math.sin(t * 0.3) * 0.2;
      cam.lookAt(b.x + Math.cos(a) * 3.2, (this.world.H || 4.8) - 0.9, b.z + Math.sin(a) * 3.2);
      this.pup.group.visible = false;
      this.colony.forEach((mb, i) => mb.group.rotation.x = Math.sin(t * 0.8 + i) * 0.06);
      this.pupLight.position.set(b.x + fx * 2.4, (this.world.H || 4.8) - 1.6, b.z + fz * 2.4); this.pupLight.intensity = 2.2; this.pupLight.distance = 7;
    } else if (t < 17) {
      // close: the newborn clings, wrapped up, breathing
      const k = (t - 9.5);
      cam.position.set(b.x, EYE + 0.6, b.z);
      const px = b.x + fx * 0.9, pz = b.z + fz * 0.9;
      cam.lookAt(px, EYE + 0.55 - k * 0.004, pz);
      const g = this.pup.group; g.visible = true;
      g.position.set(px, EYE + 0.52, pz);
      g.rotation.set(0, -(b.h + Math.PI * 0.62 + Math.sin(t * 0.5) * 0.08), 0.35);
      g.scale.setScalar(1.75 * (1 + Math.sin(t * 2.4) * 0.025));
      this.pup.pose(0.25, 1);
      this.pupLight.position.set(b.x + fx * 0.35 - fz * 0.3, EYE + 1.0, b.z + fz * 0.35 + fx * 0.3); this.pupLight.intensity = 3.2 * clamp(k / 1.5, 0, 1); this.pupLight.distance = 4;
    } else {
      // weeks later: she lets go and flutters out ahead
      const k = clamp((t - 20.5) / 6.5, 0, 1);
      cam.position.set(b.x, EYE, b.z);
      cam.lookAt(b.x + fx, EYE + 0.1 * (1 - k), b.z + fz);
      const g = this.pup.group; g.visible = true;
      g.scale.setScalar(1.45);
      P.x = b.x + fx * (1.2 + k * 2.2); P.z = b.z + fz * (1.2 + k * 2.2); P.y = EYE + 0.35 - k * 0.2; P.h = b.h;
      P.phase += dt * 4.2;
      this.pup.pose(P.phase % 1, 0);
      g.position.set(P.x, P.y, P.z); g.rotation.set(0, -P.h, 0);
      this.pupLight.position.set(P.x - fx * 1.1, P.y + 0.7, P.z - fz * 1.1); this.pupLight.intensity = 3.2; this.pupLight.distance = 5.5;
    }
    sense.position.copy(cam.position);
    this.renderer.render(this.scene, cam);
    return t >= plan.dur;
  }

  resetToStart() {
    const m = this.m;
    Object.assign(this.bat, { x: m.start.x + 1.5, z: m.start.z, h: this.startH, steer: 0, speed: 0 });
    this.cell = cellAt(m, this.bat.x, this.bat.z);
    this.t = 0; this.autoPinged = false; this.ping = null; this.pingCd = 0;
    this.revealed = new Set([m.entrance]);
    for (const a of this.world.agaves) a.heard = false;
    if (this.pup) { this.pupLight.distance = 5.5; this.pup.group.visible = true; Object.assign(this.pupS, { x: this.bat.x + Math.cos(this.bat.h) * 3, z: this.bat.z + Math.sin(this.bat.h) * 3 }); }
  }

  // ----- what the HUD shows -----
  marker(vw, vh) {
    const tg = this.target(), cam = this.camera;
    const v = new this.T.Vector3(tg.x, tg.y, tg.z).project(cam);
    const behind = v.z > 1;
    let x = (v.x * 0.5 + 0.5) * vw, y = (-v.y * 0.5 + 0.5) * vh;
    if (behind) { x = vw - x; y = vh - y; }
    const pad = 70;
    const on = !behind && x > pad && x < vw - pad && y > pad && y < vh - pad;
    let ang = 0;
    if (!on) {
      const cx = vw / 2, cy = vh / 2; let dx = x - cx, dy = y - cy;
      if (behind && Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = 1;
      ang = Math.atan2(dy, dx);
      const sx = (vw / 2 - pad) / Math.abs(Math.cos(ang) || 1e-6), sy = (vh / 2 - pad) / Math.abs(Math.sin(ang) || 1e-6);
      const s = Math.min(sx, sy);
      x = cx + Math.cos(ang) * s; y = cy + Math.sin(ang) * s;
    }
    const dist = Math.hypot(tg.x - this.bat.x, tg.z - this.bat.z);
    return { x, y, on, ang, dist, kind: tg.kind, label: tg.kind === 'agave' ? 'Flowering agave' : (this.sec.exitLabel || 'Way out') + (this.goalDone() ? '' : ' · closed') };
  }

  drawMinimap(g, S) {
    const m = this.m, b = this.bat, sc = S / 70;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = 'rgba(10,14,22,.82)'; g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2);
    g.rotate(-b.h - Math.PI / 2);
    g.scale(sc, sc);
    g.translate(-b.x, -b.z);
    // revealed floor
    for (const i of this.revealed) {
      const c = m.cells[i];
      g.beginPath();
      for (let k = 0; k < 6; k++) { const [x, z] = m.vertex(i, k); k ? g.lineTo(x, z) : g.moveTo(x, z); }
      g.closePath(); g.fillStyle = 'rgba(120,150,190,.16)'; g.fill();
      void c;
    }
    // walls of revealed cells
    g.strokeStyle = 'rgba(205,220,240,.85)'; g.lineWidth = 1.4 / sc * 1.4; g.lineCap = 'round';
    for (const w of m.walls) {
      const mx = (w.ax + w.bx) / 2, mz = (w.az + w.bz) / 2;
      const c1 = cellAt(m, mx + w.nx * 1.5, mz + w.nz * 1.5), c2 = cellAt(m, mx - w.nx * 1.5, mz - w.nz * 1.5);
      if (!this.revealed.has(c1) && !this.revealed.has(c2)) continue;
      g.beginPath(); g.moveTo(w.ax, w.az); g.lineTo(w.bx, w.bz); g.stroke();
    }
    const tg = this.target();
    g.restore();
    // icons are drawn upright: compute screen positions
    const toS = (x, z) => {
      const dx = x - b.x, dz = z - b.z, a = -b.h - Math.PI / 2;
      return [S / 2 + (dx * Math.cos(a) - dz * Math.sin(a)) * sc, S / 2 + (dx * Math.sin(a) + dz * Math.cos(a)) * sc];
    };
    const putIcon = (name, color, x, z, sz = 18) => {
      let [sx, sy] = toS(x, z);
      const dx = sx - S / 2, dy = sy - S / 2, d = Math.hypot(dx, dy), lim = S / 2 - 12;
      if (d > lim) { sx = S / 2 + dx / d * lim; sy = S / 2 + dy / d * lim; }
      g.beginPath(); g.arc(sx, sy, sz * 0.62, 0, Math.PI * 2); g.fillStyle = 'rgba(10,14,22,.9)'; g.fill();
      g.drawImage(iconImage(name, color, 48), sx - sz / 2, sy - sz / 2, sz, sz);
    };
    for (const a of this.world.agaves) {
      if (!a.heard && !a.visited) continue;
      putIcon('agave', a.pollinated ? UI.ok : a.visited ? '#9AA3B5' : UI.pollen, a.x, a.z);
    }
    putIcon(this.sec.roost ? 'roost' : 'exit', '#DDE6F5', this.world.exitPos.x, this.world.exitPos.z);
    for (const hz of this.world.hazards) if (this.revealed.has(hz.cell)) putIcon('lamp', '#FFD38A', hz.x, hz.z, 16);
    for (const f of this.world.feeders) if (this.revealed.has(f.cell)) putIcon('feeder', UI.energy, f.x, f.z, 16);
    // her, always pointing up
    g.save(); g.translate(S / 2, S / 2);
    g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 7); g.lineTo(0, 3); g.lineTo(-7, 7); g.closePath();
    g.fillStyle = '#FFFFFF'; g.fill();
    g.restore();
  }

  hud() {
    return {
      energy: this.run.energy, nightT: this.run.nightT, carrying: !!this.run.pollen,
      need: this.need, pollinated: this.pollinated, goal: this.goalDone(), feeding: !!this.feed,
      pingReady: this.pingCd <= 0, pingCd: this.pingCd / (PING.cooldown + PING.grow), inLight: this.inLight, touching: this.touching,
      stress: this.stress || 0, warm: this.warm, hasPup: !!this.pup,
      pupSec: !!this.pup && !this.sec.birth, carry: !!this.carry, pupTired: !!this.pup && this.pupS.stamina < 0.2,
      fungus: this.fungus || 0, treated: !!this.run.treated,
      target: this.target().kind, heard: this.world.agaves.some(a => a.heard && !a.visited),
    };
  }

  setAspect(a) { this.camera.aspect = a; this.camera.fov = fovFor(a); this.camera.updateProjectionMatrix(); }

  dispose() {
    if (this.pup) this.pup.dispose();
    (this.colony || []).forEach(mb => mb.dispose());
    this.world.dispose();
    this.motes.geometry.dispose(); this.moteMat.dispose(); this.moteTex.dispose();
    this.pollen.geometry.dispose(); this.pollenMat.dispose();
  }
}
