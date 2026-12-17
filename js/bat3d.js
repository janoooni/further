// A small mexican long-nosed bat in 3D: furry body, long snout, finger-boned wings that beat.
// Forward is +x, up is +y, wings span along z. Sizes are in metres of game world before `scale`.

export function makeBat(T, { scale = 1, fur = '#8E7B6C', membrane = '#4A3934' } = {}) {
  const group = new T.Group();
  const body = new T.Group();           // bobs against the wingbeat
  group.add(body);
  const mats = [], geos = [];
  const mat = (o) => { const m = new T.MeshStandardMaterial(o); mats.push(m); return m; };
  const geo = (g) => { geos.push(g); return g; };

  // fur: a soft noise so it is not plastic
  const fc = document.createElement('canvas'); fc.width = fc.height = 64;
  const fg = fc.getContext('2d');
  const base = new T.Color(fur);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const n = 0.8 + Math.random() * 0.35;
    fg.fillStyle = `rgb(${Math.min(255, base.r * 255 * n)},${Math.min(255, base.g * 255 * n)},${Math.min(255, base.b * 255 * n)})`;
    fg.fillRect(x, y, 1, 1);
  }
  const furTex = new T.CanvasTexture(fc); furTex.colorSpace = T.SRGBColorSpace;
  const furMat = mat({ map: furTex, roughness: 1, color: '#FFFFFF', emissive: '#2A1A10', emissiveIntensity: 0.5 });
  const skinMat = mat({ color: '#6E5550', roughness: 0.75 });
  const memMat = mat({ color: membrane, roughness: 0.8, side: T.DoubleSide, transparent: true, opacity: 0.88, emissive: '#3A1C16', emissiveIntensity: 0.45 });
  const boneMat = mat({ color: '#A88C80', roughness: 0.7 });
  const eyeMat = mat({ color: '#050505', roughness: 0.15, metalness: 0.2 });

  const sphere = (sx, sy, sz, x, y, z, m) => {
    const me = new T.Mesh(geo(new T.SphereGeometry(1, 18, 12)), m);
    me.scale.set(sx, sy, sz); me.position.set(x, y, z); body.add(me); return me;
  };
  sphere(0.11, 0.06, 0.065, -0.02, 0, 0, furMat);            // body
  sphere(0.05, 0.046, 0.043, 0.1, 0.018, 0, furMat);          // head
  // the long snout, tapering to a small nose leaf
  const sn = new T.Mesh(geo(new T.CylinderGeometry(0.013, 0.027, 0.066, 12)), furMat);
  sn.rotation.z = -Math.PI / 2 - 0.12; sn.position.set(0.17, 0.004, 0); body.add(sn);
  const tip = new T.Mesh(geo(new T.SphereGeometry(0.014, 10, 8)), skinMat);
  tip.scale.set(0.8, 0.9, 1); tip.position.set(0.203, 0.0, 0); body.add(tip);
  const leaf = new T.Mesh(geo(new T.ConeGeometry(0.008, 0.018, 6)), skinMat);
  leaf.position.set(0.207, 0.017, 0); body.add(leaf);
  for (const s of [-1, 1]) {
    const ear = new T.Mesh(geo(new T.ConeGeometry(0.019, 0.042, 10)), skinMat);
    ear.scale.set(1, 1, 0.45);
    ear.position.set(0.088, 0.066, s * 0.027); ear.rotation.set(s * 0.4, 0, -0.25); body.add(ear);
    const eye = new T.Mesh(geo(new T.SphereGeometry(0.0075, 8, 6)), eyeMat);
    eye.position.set(0.137, 0.03, s * 0.026); body.add(eye);
    // legs and feet trailing behind
    const leg = new T.Mesh(geo(new T.CylinderGeometry(0.005, 0.006, 0.07, 5)), skinMat);
    leg.rotation.z = Math.PI / 2 - 0.25; leg.position.set(-0.14, -0.012, s * 0.035); body.add(leg);
  }

  // wings: a membrane shape stretched over arm and finger bones
  const P = { sh: [0, 0], el: [0.06, 0.12], wr: [0.0, 0.25], th: [0.035, 0.27], d2: [0.03, 0.4], d3: [-0.04, 0.5], d4: [-0.16, 0.39], d5: [-0.21, 0.22], hip: [-0.13, 0.03] };
  const pull = (a, b, to, k) => [(a[0] + b[0]) / 2 * (1 - k) + to[0] * k, (a[1] + b[1]) / 2 * (1 - k) + to[1] * k];
  const outline = [P.sh, P.el, P.wr, P.d2, P.d3, pull(P.d3, P.d4, P.wr, 0.22), P.d4, pull(P.d4, P.d5, P.wr, 0.2), P.d5, pull(P.d5, P.hip, [-0.05, 0.1], 0.3), P.hip];
  const wings = [], bones = [];
  for (const side of [-1, 1]) {
    const pivot = new T.Group();
    pivot.position.set(0.04, 0.02, side * 0.045);
    body.add(pivot);
    const shape = new T.Shape(outline.map(([u, v]) => new T.Vector2(u, v)));
    const sg = geo(new T.ShapeGeometry(shape, 6));
    // shape is in x-y; lay it flat with the span along z
    const pos = sg.attributes.position;
    for (let i = 0; i < pos.count; i++) { const u = pos.getX(i), v = pos.getY(i); pos.setXYZ(i, u, -v * v * 0.08, v * side); }
    sg.computeVertexNormals();
    // outer wing on its own hinge at the wrist, so the tip can lag the stroke
    const mem = new T.Mesh(sg, memMat); pivot.add(mem);
    const bone = (a, b, r) => {
      const ax = new T.Vector3(a[0], -a[1] * a[1] * 0.08 + 0.002, a[1] * side), bx = new T.Vector3(b[0], -b[1] * b[1] * 0.08 + 0.002, b[1] * side);
      const len = ax.distanceTo(bx);
      const c = new T.Mesh(geo(new T.CylinderGeometry(r * 0.7, r, len, 5)), boneMat);
      c.position.copy(ax).add(bx).multiplyScalar(0.5);
      c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), bx.clone().sub(ax).normalize());
      pivot.add(c); bones.push(c);
    };
    bone(P.sh, P.el, 0.007); bone(P.el, P.wr, 0.006);
    bone(P.wr, P.d2, 0.0035); bone(P.wr, P.d3, 0.004); bone(P.wr, P.d4, 0.0035); bone(P.wr, P.d5, 0.0035); bone(P.wr, P.th, 0.003);
    wings.push({ pivot, side });
  }

  group.scale.setScalar(scale);
  let fold = 0;
  return {
    group, mats, geos,
    // beat: 0..1 phase of the wingbeat; folded: 0 flying, 1 wings wrapped around her
    pose(phase, folded = 0) {
      fold = folded;
      const s = Math.sin(phase * Math.PI * 2);
      const up = 0.15 + s * 0.85;
      for (const w of wings) {
        // folded: the span closes up like a fan and the wing wraps down around her like a cloak
        const flap = up * (1 - fold) + -1.45 * fold;
        w.pivot.rotation.set(-w.side * flap, w.side * ((0.15 - s * 0.12) * (1 - fold) + 0.5 * fold), 0);
        w.pivot.scale.set(1 - fold * 0.3, 1, 1 - fold * 0.86);
      }
      body.position.y = -s * 0.02 * (1 - fold);
      for (const b of bones) b.visible = fold < 0.5;
    },
    dispose() { mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); geos.forEach(g => g.dispose()); },
  };
}
