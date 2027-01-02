'use strict';
// ---------- street trees: layered leaf-card canopies and feathered palms, instanced per block, swaying in the wind ----------
const TREE_U = { uTime: { value: 0 }, uUp: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Color() }, uNight: { value: 0 } };
const TREES = { blocks: [], park: [], petals: null };

function leafTex(kind) {
  return canvasTex(512, 512, x => {
    const r = localRand(kind.length * 977 + 13), base = { plane: [88, 36, 31], deep: [112, 40, 25], lime: [80, 46, 34], sakura: [340, 66, 81], jacaranda: [262, 44, 64], maple: [26, 64, 41] }[kind];
    const bloom = kind === 'sakura' || kind === 'jacaranda';
    // ragged sprays instead of one disc: several twigs, leaves gathered along them, sky showing between
    const sprays = [];
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + r() * 0.5, d = 96 + r() * (bloom ? 82 : 112); sprays.push([256 + Math.cos(a) * d, 256 + Math.sin(a) * d * 0.92]); }
    x.strokeStyle = bloom ? 'rgba(108,62,65,.70)' : 'rgba(62,44,30,.92)'; x.lineCap = 'round';
    for (const [ex, ey] of sprays) { x.lineWidth = bloom ? 2.8 : 4.5; x.beginPath(); x.moveTo(256, 268); x.quadraticCurveTo((256 + ex) / 2 + (r() - 0.5) * 70, (256 + ey) / 2 - 30, ex, ey); x.stroke(); }
    const leaf = (px, py, shade) => {
      const hue = base[0] + (r() - 0.5) * (bloom ? 16 : 30), sat = base[1] + (r() - 0.5) * 14, lum = base[2] + shade + (r() - 0.5) * (bloom ? 12 : 12) - (py - 256) * 0.028;
      x.save(); x.translate(px, py); x.rotate(r() * TAU);
      if (bloom) {
        const scale = (0.7 + 0.35 * r()) * (1 - 0.24 * sstep(120, 236, Math.hypot(px - 256, py - 256)));
        x.scale(scale, scale);
        x.globalAlpha = 0.77 + 0.23 * r();
      }
      x.fillStyle = `hsl(${hue},${sat}%,${lum}%)`;
      if (bloom) { for (let q = 0; q < 5; q++) { x.rotate(TAU / 5); x.beginPath(); x.ellipse(0, -6.5, 4.2, 7, 0, 0, TAU); x.fill(); } x.fillStyle = `hsl(${hue - 12},66%,${lum - 14}%)`; x.beginPath(); x.arc(0, 0, 2.2, 0, TAU); x.fill(); }
      else {
        const len = 11 + r() * 9, wid = len * (0.42 + r() * 0.14);
        x.beginPath(); x.moveTo(-len, 0); x.quadraticCurveTo(-len * 0.2, -wid * 1.5, len, 0); x.quadraticCurveTo(-len * 0.2, wid * 1.5, -len, 0); x.fill();
        x.strokeStyle = `hsl(${hue},${sat}%,${lum + 11}%)`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-len, 0); x.lineTo(len * 0.75, 0); x.stroke();
      }
      x.restore();
    };
    // back layer in shadow, then the lit front: depth inside a single card
    for (const [count, shade, spread] of [[26, -13, 74], [22, -4, 62], [13, 7, 48]]) for (const [ex, ey] of sprays.concat([[256, 250], [220, 300], [300, 214]])) {
      for (let i = 0; i < count; i++) { const a = r() * TAU, d = Math.sqrt(r()) * spread; const px = ex + Math.cos(a) * d, py = ey + Math.sin(a) * d;
        if (bloom && Math.hypot(px - 256, py - 256) > 244) continue;
        leaf(clamp(px, 16, 496), clamp(py, 16, 496), shade); }
    }
  }, { repeat: false, aniso: 4 });
}
// one side of a coconut/royal frond (or the stiffer date palm): many separate leaflets raked toward the tip
function frondTex(date) {
  return canvasTex(512, 256, (x, w, h) => {
    const r = localRand(date ? 4141 : 4040), mid = h / 2;
    const leaflets = date ? 66 : 88;
    for (let i = 0; i < leaflets; i++) {
      const t = i / leaflets, px = 14 + t * 470, len = 122 * Math.pow(Math.sin(Math.PI * (0.06 + t * 0.9)), 0.6);
      for (const sg of [-1, 1]) {
        const l = len * (0.82 + r() * 0.22), rake = (date ? 46 : 62) * (0.55 + t * 0.7) + r() * 14, wide = 4.2;
        x.fillStyle = date ? `hsl(${80 + r() * 18},${22 + r() * 12}%,${26 + r() * 15}%)` : r() < 0.05 ? `hsl(${32 + r() * 12},36%,${22 + r() * 10}%)` : `hsl(${92 + r() * 22},${30 + r() * 14}%,${23 + r() * 15}%)`;
        x.beginPath(); x.moveTo(px - wide, mid); x.quadraticCurveTo(px + rake * 0.25, mid + sg * l * 0.62, px + rake, mid + sg * l); x.quadraticCurveTo(px + rake * 0.45 + wide, mid + sg * l * 0.55, px + wide, mid); x.fill();
      }
    }
    x.strokeStyle = date ? '#9a8a52' : '#8c8a3c'; x.lineCap = 'round';
    x.lineWidth = 9; x.beginPath(); x.moveTo(0, mid); x.lineTo(260, mid); x.stroke();
    x.lineWidth = 4; x.beginPath(); x.moveTo(260, mid); x.lineTo(500, mid); x.stroke();
  }, { repeat: false, aniso: 8 });
}
function barkTex(kind) { // 'bark' furrowed, 'plane' patchy, 'palm' fine leaf-scar rings, 'date' diamond boots
  return canvasTex(256, 512, (x, w, h) => {
    const r = localRand(kind.length * 7 + 3);
    x.fillStyle = { bark: '#5d4f42', plane: '#6f6857', palm: '#8b8173', date: '#77614a' }[kind]; x.fillRect(0, 0, w, h);
    const blot = (n, col, a, rw, rh) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${col},${a * (0.4 + r() * 0.6)})`; x.beginPath(); x.ellipse(r() * w, r() * h, rw * (0.4 + r()), rh * (0.4 + r()), 0, 0, TAU); x.fill(); } };
    if (kind === 'plane') { // shed in ragged flakes that overlap, drawn twice so the trunk has no seam
      for (const [n, col, a, size] of [[70, '158,150,120', 0.5, 26], [60, '88,80,62', 0.42, 20], [45, '126,132,98', 0.38, 16], [30, '186,176,146', 0.35, 11]]) for (let i = 0; i < n; i++) {
        const cx = r() * w, cy = r() * h, edge = Array.from({ length: 11 }, () => 0.35 + r() * 0.9), alpha = a * (0.5 + r() * 0.5), tall = 1.4 + r() * 1.2;
        x.fillStyle = `rgba(${col},${alpha})`;
        for (const o of [-w, 0, w]) { x.beginPath(); edge.forEach((k, j) => x[j ? 'lineTo' : 'moveTo'](cx + o + Math.cos(j / 11 * TAU) * size * k * 0.6, cy + Math.sin(j / 11 * TAU) * size * k * tall * 0.6)); x.fill(); }
      }
    }
    else blot(60, '30,22,16', 0.16, 12, 40);
    if (kind === 'palm') for (let y = 6; y < h - 6; y += 16 + r() * 14) { // continuous wavy leaf-scar rings
      for (const [dy, lw, style] of [[0, 3, 'rgba(52,42,32,.3)'], [2.5, 1.5, 'rgba(214,202,180,.28)']]) {
        x.strokeStyle = style; x.lineWidth = lw; x.beginPath();
        for (let px = 0; px <= w; px += 16) x[px ? 'lineTo' : 'moveTo'](px, y + dy + Math.sin(px * TAU / w * 2 + y) * 3);
        x.stroke();
      }
    }
    if (kind === 'date') for (let row = 0; row < 14; row++) for (let i = 0; i < 8; i++) { // stubs of old fronds
      const px = i * 32 + (row % 2) * 16, py = row * (h / 14);
      x.fillStyle = 'rgba(32,20,10,.6)'; x.beginPath(); x.moveTo(px - 17, py); x.lineTo(px, py + 30); x.lineTo(px + 17, py); x.lineTo(px, py + 17); x.fill();
      x.fillStyle = 'rgba(206,170,118,.4)'; x.beginPath(); x.moveTo(px - 14, py); x.lineTo(px, py + 16); x.lineTo(px + 14, py); x.lineTo(px, py + 8); x.fill();
    }
    const furrows = kind === 'bark' ? 150 : kind === 'palm' ? 900 : 60;
    for (let i = 0; i < furrows; i++) { // vertical grain
      let px = r() * w, py = r() * h; const len = 30 + r() * (kind === 'bark' ? 110 : 50);
      x.strokeStyle = r() < 0.62 ? `rgba(22,15,10,${kind === 'bark' ? 0.55 : 0.22})` : 'rgba(198,182,160,.24)'; x.lineWidth = kind === 'palm' ? 0.6 + r() * 0.8 : 1 + r() * (kind === 'bark' ? 3.5 : 1.5);
      x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (r() - 0.5) * 9; py += len / 4; x.lineTo(px, py); } x.stroke();
    }
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.55 ? 'rgba(20,14,10,.3)' : 'rgba(210,196,172,.18)'; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 3); }
  });
}

// buffer helpers: everything carries position, normal, uv and colour
function geoFrom(P, N, U, Cc) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  return g;
}
// a tapering tube along a path, with bark running continuously up it
function stemTube(out, pts, radii, sides, vScale = 0.45) {
  const [P, N, U, Cc] = out, rings = [], up = V3(0, 1, 0);
  let v = 0;
  for (let i = 0; i < pts.length; i++) {
    const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    const side = Math.abs(d.x) > 0.9 ? V3(0, 0, 1) : V3(1, 0, 0), a = side.cross(d).normalize(), b = d.clone().cross(a);
    if (i) v += pts[i].distanceTo(pts[i - 1]) * vScale;
    const ring = [];
    for (let k = 0; k <= sides; k++) { const t = k / sides * TAU, n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); ring.push([pts[i].clone().addScaledVector(n, radii[i]), n, k / sides, v]); }
    rings.push(ring);
  }
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) {
    const q = [rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]];
    for (const j of [0, 1, 2, 0, 2, 3]) { const [p, n, uu, vv] = q[j]; P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(uu, vv); Cc.push(1, 1, 1); }
  }
}
const bend = (a, b, lift, t) => a.clone().lerp(b, t).add(V3(0, Math.sin(Math.PI * t) * lift, 0));

const CLEAR_Y = 4.7; // crown height over the carriageway, before instance scale (0.82 and up)
function broadleaf(seed, spec, far) {
  const r = localRand(seed), wood = [[], [], [], []], leaf = [[], [], [], []];
  const lean = V3((r() - 0.5) * 0.45, 0, (r() - 0.5) * 0.45), fork = V3(lean.x, spec.fork, lean.z);
  const trunk = [0, 0.18, 0.5, spec.fork * 0.45, spec.fork * 0.75, spec.fork].map(y => V3(lean.x * (y / spec.fork) ** 2 + Math.sin(y * 1.7 + seed) * 0.035, y, lean.z * (y / spec.fork) ** 2));
  stemTube(wood, trunk, [0.38, 0.26, 0.2, 0.175, 0.16, 0.15], far ? 5 : 10);
  const clumps = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + r() * 0.6, out = (i === 6 ? 0.15 : 0.55 + r() * 0.45) * spec.rx;
    const end = V3(lean.x + Math.cos(a) * out, spec.cy + (r() - 0.4) * spec.ry * 1.1 + (i === 6 ? spec.ry * 0.75 : 0), lean.z + Math.sin(a) * out);
    const pts = [0, 0.33, 0.66, 1].map(t => bend(fork, end, 0.45, t));
    if (out > 1.6) end.y = Math.max(end.y, 4.9);
    stemTube(wood, far ? [fork, end] : pts, far ? [0.11, 0.03] : [0.12, 0.085, 0.055, 0.02], far ? 3 : 5);
    clumps.push({ at: end, k: 1 }, { at: pts[2], k: 0.3 }); // the second mass dresses the bare limb
    // a secondary bough with its own smaller mass, so the crown has layers and gaps
    const a2 = a + (r() - 0.5) * 1.8, tip = pts[2].clone().add(V3(Math.cos(a2) * spec.rx * 0.45, (r() - 0.35) * spec.ry * 0.9, Math.sin(a2) * spec.rx * 0.45));
    if (Math.hypot(tip.x, tip.z) > 1.6) tip.y = Math.max(tip.y, 4.9);
    if (!far) stemTube(wood, [pts[2], tip], [0.05, 0.015], 4);
    clumps.push({ at: tip, k: 0.55 });
  }
  const centre = V3(lean.x, spec.cy, lean.z), q = new THREE.Quaternion(), e = new THREE.Euler(), corner = [V3(-1, -1, 0), V3(1, -1, 0), V3(1, 1, 0), V3(-1, 1, 0)], uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const card = (at, clump, size, dim) => {
    // trees stand 1.85 m off the lane edge: anything reaching further is lifted over truck height
    const floor = CLEAR_Y + size * 0.6;
    if (at.y < floor && Math.hypot(at.x, at.z) + size * 0.5 > 1.8) at.y = floor + (floor - at.y) * 0.12;
    const crown = at.clone().sub(centre); crown.y += spec.ry * 0.4; crown.normalize();
    const n = at.clone().sub(clump).normalize().multiplyScalar(0.75).add(crown); n.y += 0.15; n.normalize(); // shading follows each mass, not one ball
    const warm = (r() - 0.5) * 0.24;
    q.setFromEuler(e.set((r() - 0.5) * 2.4, r() * TAU, (r() - 0.5) * 2.4));
    const depth = clamp(at.clone().sub(centre).length() / spec.rx, 0, 1), up = clamp((at.y - spec.cy) / spec.ry * 0.5 + 0.55, 0, 1), ao = (0.3 + 0.42 * depth + 0.42 * up) * dim;
    const vs = corner.map(v => v.clone().multiplyScalar(size / 2).applyQuaternion(q).add(at));
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = vs[i];
      const normal = spec.leaf === 'sakura' ? n.clone().addScaledVector(p.clone().sub(at), 0.85 / size).normalize() : n;
      leaf[0].push(p.x, p.y, p.z); leaf[1].push(normal.x, normal.y, normal.z);
      leaf[2].push(...uvs[i]); leaf[3].push(ao * (1 + warm), ao, ao * (1 - warm));
    }
  };
  const cards = Math.round(spec.cards * (far ? 0.28 : 0.72)), grow = far ? 1.55 : 1;
  for (const c of clumps) {
    for (let k = 0, n = Math.max(2, Math.round(cards * c.k)); k < n; k++) {
      const dir = V3(r() - 0.5, (r() - 0.5) * 0.7, r() - 0.5).normalize(), at = c.at.clone().addScaledVector(dir, Math.cbrt(r()) * spec.clump);
      card(at, c.at, spec.size * grow * (0.72 + r() * 0.5), 0.86 + r() * 0.3);
    }
    if (!far && c.k === 1) for (let k = 0; k < 3; k++) { // twigs hanging from the underside
      const a = r() * TAU, at = c.at.clone().add(V3(Math.cos(a) * spec.clump * 0.8, -spec.clump * (0.55 + r() * spec.droop), Math.sin(a) * spec.clump * 0.8));
      card(at, c.at, spec.size * 0.62, 0.8);
    }
  }
  return [{ geo: geoFrom(...wood), mat: spec.bark || 'bark' }, { geo: geoFrom(...leaf), mat: spec.leaf }];
}

function palmTree(seed, date, far) {
  const r = localRand(seed), wood = [[], [], [], []], leaf = [[], [], [], []], green = [[], [], [], []];
  const H = (date ? 6.6 : 8.6) + r() * 1.5, lean = date ? 0.15 + r() * 0.3 : 0.7 + r() * 0.9, sway = (r() - 0.5) * 0.5;
  const trunkAt = t => V3(t * t * lean, t * H, Math.sin(t * Math.PI) * sway);
  const seg = far ? 4 : 14, pts = [], rad = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; pts.push(trunkAt(t));
    // swollen at the foot, a long slow taper, then a slight waist under the crown
    rad.push((date ? 0.27 : 0.2) - (date ? 0.05 : 0.07) * t + (date ? 0.07 : 0.16) * Math.pow(1 - t, 7) - (date ? 0 : 0.02) * Math.sin(Math.PI * t));
  }
  stemTube(wood, pts, rad, far ? 5 : 10, date ? 0.55 : 0.62);
  let top = trunkAt(1);
  if (!date) { // smooth green crownshaft
    const up = top.clone().sub(trunkAt(0.94)).normalize(), p = [0, 0.3, 0.75, 1.35].map(d => top.clone().addScaledVector(up, d));
    stemTube(green, p, [0.135, 0.2, 0.15, 0.06], far ? 5 : 9); top = p[2];
  } else stemTube(wood, [top, top.clone().add(V3(0, 0.3, 0)), top.clone().add(V3(0, 0.75, 0))], [0.24, 0.42, 0.14], far ? 5 : 9);
  const count = date ? 30 : 21, fs = far ? 3 : 8;
  for (let f = 0; f < count; f++) {
    const age = f / count, a = f * 2.399 + r() * 0.35; // 0 newest and upright, 1 old and hanging
    const lift = (date ? 1.35 : 1.15) - age * (date ? 1.5 : 1.25) + (r() - 0.5) * 0.2, len = (date ? 2.9 : 3.9) + r() * 0.9, droop = (date ? 0.55 : 0.92) + age * 0.35;
    const dir = V3(Math.cos(a), 0, Math.sin(a)), side = V3(-dir.z, 0, dir.x), spine = [];
    for (let k = 0; k <= fs; k++) {
      const t = k / fs, p = top.clone().add(V3(0, date ? 0.6 : 0.35, 0)).addScaledVector(dir, len * t * (1 - 0.14 * t * age) * (1 - 0.22 * Math.max(0, lift)));
      p.y += len * (lift * t - droop * t * t);
      if (p.y < CLEAR_Y + 0.5 && Math.hypot(p.x, p.z) > 1.6) p.y = CLEAR_Y + 0.5 + (CLEAR_Y + 0.5 - p.y) * 0.06;
      spine.push(p);
    }
    const dead = !date && f >= count - 3, shade = dead ? 0.62 : date ? 1.18 - age * 0.5 : 0.92 - age * 0.45, width = date ? 0.56 : 0.82, twist = (r() - 0.5) * 0.3;
    for (let k = 0; k < fs; k++) for (const sg of [-1, 1]) {
      // two halves hung from the spine: leaflets fall away from it, so the frond has volume from any side
      const edge = i => spine[i].clone().addScaledVector(side, sg * width).add(V3(0, (date ? 0.14 : -0.5) - sg * twist * (i / fs), 0));
      const quad = [[spine[k], k / fs, 0.5], [spine[k + 1], (k + 1) / fs, 0.5], [edge(k + 1), (k + 1) / fs, sg > 0 ? 1 : 0], [edge(k), k / fs, sg > 0 ? 1 : 0]];
      const n = V3(0, 1, 0).addScaledVector(side, sg * 0.6).addScaledVector(dir, 0.35).normalize();
      for (const i of [0, 1, 2, 0, 2, 3]) { const [p, u, v] = quad[i], sh = !date && v === 0.5 ? shade * 0.65 : shade; leaf[0].push(p.x, p.y, p.z); leaf[1].push(n.x, n.y, n.z); leaf[2].push(u, v); if (dead) leaf[3].push(sh * 1.9, sh * 0.95, sh * 0.45); else leaf[3].push(sh, sh, sh * 0.96); }
    }
  }
  const out = [{ geo: geoFrom(...wood), mat: date ? 'datebark' : 'palmbark' }, { geo: geoFrom(...leaf), mat: date ? 'datefrond' : 'frond' }];
  if (!date) out.push({ geo: geoFrom(...green), mat: 'shaftbark' });
  return out;
}

const TREE_KINDS = {
  plane: (s, far) => broadleaf(s, { leaf: 'plane', bark: 'planebark', fork: 3.2, cy: 5.8, rx: 2.3, ry: 1.75, clump: 1.0, cards: 28, size: 1.08, droop: 0.4 }, far),
  lime: (s, far) => broadleaf(s, { leaf: 'lime', fork: 2.6, cy: 5.0, rx: 1.65, ry: 2.0, clump: 0.9, cards: 24, size: 0.95, droop: 0.3 }, far),
  deep: (s, far) => broadleaf(s, { leaf: 'deep', fork: 2.9, cy: 5.2, rx: 2.6, ry: 1.35, clump: 1.0, cards: 26, size: 1.1, droop: 0.7 }, far),
  maple: (s, far) => broadleaf(s, { leaf: 'maple', fork: 2.6, cy: 4.9, rx: 1.9, ry: 1.55, clump: 0.92, cards: 24, size: 0.96, droop: 0.3 }, far),
  sakura: (s, far) => broadleaf(s, { leaf: 'sakura', fork: 2.3, cy: 4.7, rx: 2.55, ry: 1.25, clump: 1.08, cards: 28, size: 0.91, droop: 0.9 }, far),
  jacaranda: (s, far) => broadleaf(s, { leaf: 'jacaranda', fork: 3.0, cy: 5.5, rx: 2.45, ry: 1.4, clump: 0.95, cards: 26, size: 1.02, droop: 0.6 }, far),
  palm: (s, far) => palmTree(s, false, far),
  date: (s, far) => palmTree(s, true, far),
};
// what grows where: [species, share], and the spacing along the kerb
const CITY_TREES = {
  rio: { mix: ['palm', 'palm', 'deep'], gap: 19 }, miami: { mix: ['palm'], gap: 17 }, dubai: { mix: ['date'], gap: 18 },
  tokyo: { mix: ['sakura', 'sakura', 'lime'], gap: 21 }, nyc: { mix: ['plane', 'lime', 'maple'], gap: 24 }, sf: { mix: ['lime', 'plane', 'lime'], gap: 25 },
  london: { mix: ['plane', 'plane', 'maple'], gap: 21 }, paris: { mix: ['plane'], gap: 16 }, hongkong: { mix: ['deep', 'lime'], gap: 30 },
  sydney: { mix: ['jacaranda', 'deep', 'palm'], gap: 22 }, rain: { mix: ['lime', 'deep'], gap: 27 },
};

function foliageMaterials() {
  // only what this street grows gets a texture: each is a canvas upload
  const used = new Set((CITY_TREES[W.map.theme] || CITY_TREES.rain).mix.concat(TREES.park.map(p => p.kind)));
  const bark = (t, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ map: barkTex(t), vertexColors: true, roughness: 0.93, envMapIntensity: 0.2 }, o));
  const M = { bark: bark('bark') };
  if (used.has('plane')) M.planebark = bark('plane', { roughness: 0.82 });
  if (used.has('palm')) { M.palmbark = bark('palm'); M.shaftbark = new THREE.MeshStandardMaterial({ color: C(0x56742e), vertexColors: true, roughness: 0.5, envMapIntensity: 0.3 }); }
  if (used.has('date')) M.datebark = bark('date');
  const leaves = ['plane', 'deep', 'lime', 'sakura', 'jacaranda', 'maple'].filter(k => used.has(k)).concat(used.has('palm') ? ['frond'] : [], used.has('date') ? ['datefrond'] : []);
  for (const k of leaves) {
    const map = k === 'frond' ? frondTex(false) : k === 'datefrond' ? frondTex(true) : leafTex(k);
    M[k] = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.72, envMapIntensity: 0.25 });
    M[k].userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.42, side: THREE.DoubleSide });
  }
  for (const [name, m] of Object.entries(M)) {
    const leafy = !name.endsWith('bark'), palm = name === 'frond', blossom = name === 'sakura';
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, TREE_U);
      sh.vertexShader = 'uniform float uTime; varying float vHigh;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vHigh = position.y;
      float gust = uTime * 1.25 + instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.17;
      float bend = max(position.y - 2.5, 0.0) * 0.018;
      transformed.x += sin(gust) * bend ${leafy ? '+ sin(uTime * 4.1 + position.x * 3.0 + position.z * 2.0) * 0.022' : ''};
      transformed.z += cos(gust * 0.8) * bend * 0.6;`);
      if (leafy) sh.fragmentShader = 'uniform float uUp, uNight; uniform vec3 uSunDir, uSun; varying float vHigh;\n' + sh.fragmentShader
        // mipmaps average the alpha away, so a distant crown would thin to bare twigs
        .replace('#include <alphatest_fragment>', `vec2 texel = vUv * 512.0; float lod = max(0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))) - 0.6, 0.0);\n diffuseColor.a *= 1.0 + lod * ${palm ? '0.07' : '0.2'};\n#include <alphatest_fragment>`)
        // both faces of a leaf card share the crown's outward normal
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
        // street lamps warm the underside of the crown at night
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.46) * uUp * (1.0 - smoothstep(3.0, 7.5, vHigh));\n float through = pow(max(dot(-normalize(vViewPosition), normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz)), 0.0), 3.0);\n totalEmissiveRadiance += diffuseColor.rgb * uSun * (0.12 + 0.75 * through) * (1.0 - uNight);
 ${palm ? `// High fronds still catch cool skylight and diffuse light reflected off the street.
 vec3 fill = mix(vec3(0.27, 0.37, 0.56), vec3(0.67, 0.55, 0.32), abs(normal.y));
 totalEmissiveRadiance += diffuseColor.rgb * fill * uNight * (0.14 + 0.84 * uUp);` : blossom ? `
 float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
 totalEmissiveRadiance += diffuseColor.rgb * vec3(0.62, 0.36, 0.48) * uUp * (0.12 + rim * 0.62);` : ''}`);
    };
    m.extensions = { derivatives: true };
    m.customProgramCacheKey = () => 'tree-' + leafy + !!m.map + palm + blossom;
  }
  return M;
}

// spots: {x, z, a, k, kind, tint}. One instanced draw per species, part, detail level and 130 m block
const BLOCK = 130;
function plantTrees(scene, spots) {
  const M = foliageMaterials(), protos = {}, blocks = new Map(), dm = new THREE.Object3D(), tint = new THREE.Color();
  const sky = W.sky && W.sky.mat.uniforms; if (sky) { TREE_U.uSunDir = sky.uSunDir; TREE_U.uSun = sky.uSun; TREE_U.uNight = sky.uNight; }
  for (const s of spots) {
    const key = `${Math.floor(s.x / BLOCK)},${Math.floor(s.z / BLOCK)}`;
    let b = blocks.get(key); if (!b) blocks.set(key, b = {});
    const variant = s.kind + (s.v || 0);
    (b[variant] || (b[variant] = [])).push(s);
  }
  for (const [key, kinds] of blocks) {
    const [bx, bz] = key.split(',').map(Number), block = { x: (bx + 0.5) * BLOCK, z: (bz + 0.5) * BLOCK, near: [], far: [] };
    for (const [variant, list] of Object.entries(kinds)) for (const lod of ['near', 'far']) {
      const parts = protos[variant + lod] || (protos[variant + lod] = TREE_KINDS[list[0].kind](31 + variant.length * 17 + (list[0].v || 0) * 101, lod === 'far'));
      for (const part of parts) {
        const g = new THREE.BufferGeometry(); // shares the buffers; only the bounds differ per block
        for (const [n, a] of Object.entries(part.geo.attributes)) g.setAttribute(n, a);
        g.boundingSphere = new THREE.Sphere(V3(block.x, 6, block.z), 120);
        const mat = M[part.mat], m = new THREE.InstancedMesh(g, mat, list.length);
        list.forEach((s, i) => {
          dm.position.set(s.x, 0, s.z); dm.rotation.y = s.a; dm.scale.setScalar(s.k); dm.updateMatrix(); m.setMatrixAt(i, dm.matrix);
          m.setColorAt(i, part.mat.endsWith('bark') ? tint.setScalar(1) : tint.setRGB(s.tint, s.tint * (0.97 + (s.a % 0.06)), s.tint * 0.95));
        });
        if (lod === 'near') { m.castShadow = true; if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth; }
        m.receiveShadow = true;
        scene.add(m); block[lod].push(m);
      }
    }
    TREES.blocks.push(block);
  }
  hangFairyLights(scene, spots);
}

// ---------- warm pinpoint lights wound through the avenue trees after dark ----------
// One point batch per block, so a whole street of them costs a handful of draws; the bloom turns each into a soft bead.
const FAIRY_CROWN = { plane: [5.8, 2.3, 1.75], lime: [5.0, 1.65, 2.0], deep: [5.2, 2.6, 1.35], maple: [4.9, 1.9, 1.55], sakura: [4.7, 2.55, 1.25], jacaranda: [5.5, 2.45, 1.4] };
const FAIRY_U = { uTime: TREE_U.uTime, uNight: { value: 0 }, uScale: { value: 700 }, uDen: { value: 0.002 } };
function hangFairyLights(scene, spots) {
  const r = localRand(9137), blocks = new Map(), size = new THREE.Vector2();
  spots.forEach((s, i) => {
    const palm = s.kind === 'palm' || s.kind === 'date';
    if (i % 2 !== 0) return; // some trees are dressed, not all: the dark ones make the lit ones count
    const key = `${Math.floor(s.x / BLOCK)},${Math.floor(s.z / BLOCK)}`;
    let b = blocks.get(key); if (!b) blocks.set(key, b = { pos: [], seed: [] });
    const add = (x, y, z) => { b.pos.push(s.x + x * s.k, y * s.k, s.z + z * s.k); b.seed.push(r()); };
    const top = palm ? 6.6 : 3.1;
    for (let n = 0; n < (palm ? 110 : 46); n++) { const t = n / (palm ? 110 : 46), a = t * TAU * (palm ? 13 : 6) + s.a; add(Math.cos(a) * 0.27, 0.5 + t * (top - 0.5), Math.sin(a) * 0.27); } // wound up the trunk
    const crown = FAIRY_CROWN[s.kind];
    if (crown) for (let n = 0; n < 150; n++) { // strung over the outside of the canopy
      const a = r() * TAU, v = r() * 2 - 1, q = Math.sqrt(1 - v * v) * (1.02 + r() * 0.22);
      add(Math.cos(a) * q * crown[1] * 1.14, crown[0] + v * crown[2] * 1.18, Math.sin(a) * q * crown[1] * 1.14);
    }
  });
  const mat = new THREE.ShaderMaterial({ uniforms: FAIRY_U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute float seed; uniform float uTime, uScale, uDen, uNight; varying float vI;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z;
  float px = 0.2 * uScale / max(d, 0.1); gl_PointSize = clamp(px, 3.0, 20.0);
  vI = (0.75 + 0.25 * sin(uTime * (1.1 + seed * 2.3) + seed * 40.0)) * exp(-d * uDen * 1.6) * clamp(px / 3.0, 0.45, 1.0) * uNight;
  gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vI; void main(){ float q = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, q); gl_FragColor = vec4(vec3(1.0, 0.66, 0.28) * 4.2 * a * vI, a * vI); }` });
  for (const [key, b] of blocks) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(b.seed, 1)); g.computeBoundingSphere();
    const pts = new THREE.Points(g, mat); pts.matrixAutoUpdate = false; pts.renderOrder = 5;
    pts.onBeforeRender = renderer => { // by day they are switched off; the size follows whatever is being drawn into
      const t = W.tod, night = t ? clamp((t.night - 0.2) / 0.35, 0, 1) : 0, target = renderer.getRenderTarget();
      FAIRY_U.uNight.value = night; FAIRY_U.uScale.value = (target ? target.height : renderer.getDrawingBufferSize(size).y) * 0.72; FAIRY_U.uDen.value = scene.fog ? scene.fog.density : 0.002;
      g.setDrawRange(0, night > 0 ? Infinity : 0);
    };
    scene.add(pts);
  }
}

// iron grates in the pavement, littered with whatever the tree above drops
function buildPits(scene, spots) {
  const litter = { sakura: '#f2b8cc', jacaranda: '#a58ad8', maple: '#b8642a', plane: '#8d7a34', lime: '#7d8438', deep: '#55702c', palm: '#8a7a50', date: '#9a7a46' };
  const kinds = [...new Set(spots.map(s => s.kind))], dm = new THREE.Object3D(), quad = new THREE.PlaneGeometry(1.75, 1.75);
  quad.rotateX(-Math.PI / 2);
  for (const kind of kinds) {
    const list = spots.filter(s => s.kind === kind), map = canvasTex(256, 256, x => {
      const r = localRand(kind.length * 31 + 5);
      x.fillStyle = '#2b2119'; x.beginPath(); x.arc(128, 128, 44, 0, TAU); x.fill();
      x.strokeStyle = '#34322f'; x.lineWidth = 7;
      for (const rad of [52, 68, 84]) { x.beginPath(); x.arc(128, 128, rad, 0, TAU); x.stroke(); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; x.beginPath(); x.moveTo(128 + Math.cos(a) * 46, 128 + Math.sin(a) * 46); x.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); x.stroke(); }
      x.lineWidth = 9; x.strokeRect(30, 30, 196, 196);
      x.fillStyle = litter[kind];
      for (let i = 0; i < (kind === 'sakura' || kind === 'jacaranda' ? 520 : 150); i++) {
        const a = r() * TAU, d = Math.pow(r(), 0.7) * 122;
        x.globalAlpha = 0.45 + r() * 0.55; x.beginPath(); x.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2 + r() * 3.4, 1.4 + r() * 2, r() * TAU, 0, TAU); x.fill();
      }
      x.globalAlpha = 1;
    }, { repeat: false, aniso: 8 });
    const m = new THREE.InstancedMesh(quad, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.85, envMapIntensity: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), list.length);
    list.forEach((s, i) => { dm.position.set(s.x, 0.165, s.z); dm.rotation.y = s.yaw; dm.updateMatrix(); m.setMatrixAt(i, dm.matrix); });
    m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
}

// blossom and dry leaves drifting through the street
function buildPetals(scene, hex, size) {
  const n = 260, quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), r = localRand(61), seed = new Float32Array(n * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = r();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: TREE_U.uTime, uUp: TREE_U.uUp, uCol: { value: C(hex) }, uSize: { value: size } },
    vertexShader: `attribute vec4 seed; uniform float uTime, uSize; varying float vL; varying vec2 vLeaf;
    void main(){ vec3 box=vec3(36.0,7.0,36.0);
      vec3 drift=vec3(0.9+sin(uTime*0.7+seed.w*9.0)*0.8, -0.75-seed.w*0.5, cos(uTime*0.9+seed.w*13.0)*0.7);
      vec3 p=seed.xyz*box+vec3(0.9,-0.75-seed.w*0.5,0.0)*uTime+vec3(sin(uTime*1.3+seed.w*20.0),0.0,cos(uTime+seed.w*31.0))*0.8;
      vec3 c=vec3(mod(p.x-cameraPosition.x,box.x)-box.x*0.5+cameraPosition.x, mod(p.y,box.y)+0.05, mod(p.z-cameraPosition.z,box.z)-box.z*0.5+cameraPosition.z);
      float a=uTime*(2.0+seed.w*3.0)+seed.x*30.0, b=a*0.7;
      vec3 q=position*uSize*(0.7+seed.y*0.6)*smoothstep(1.5,7.0,distance(c,cameraPosition)); // none the size of a card across the lens
      vLeaf=position.xy;
      q.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.yz; q.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.xz;
      vL=0.55+0.45*abs(sin(a));
      gl_Position=projectionMatrix*viewMatrix*vec4(c+q,1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uUp; varying float vL; varying vec2 vLeaf; void main(){
      if(abs(vLeaf.x+vLeaf.y*vLeaf.y*0.5)>(0.25-vLeaf.y*vLeaf.y)*1.25) discard; // a pointed, slightly curled leaf
      gl_FragColor=vec4(uCol*vL*(1.0-uUp*2.1),1.0); // only lamplight on them after dark
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); TREES.petals = mesh;
}

// the park keeps its lawn; its trees join the street planting
centralPark = function (scene, M, from, to) {
  const r = localRand(5959), city = W.map.city;
  for (let s = from; s < to; s += 44) {
    const t = landmark(scene, M, s + 22, -34);
    t.box('grass', 45, 0.3, 40, 0, 0.1);
    t.done();
    for (let i = 0; i < 14; i++) {
      const q = posAt(s + r() * 44, -(17 + r() * 34));
      const kind = city === 'tokyo' && r() < 0.6 ? 'sakura' : ['plane', 'lime', 'deep', 'maple'][r() * 4 | 0];
      TREES.park.push({ x: q.x, z: q.z, a: r() * TAU, k: 0.85 + r() * 0.6, kind, tint: 0.8 + r() * 0.35 });
    }
  }
};

// The open pavement beside water and parks had nothing on it but a kerb. Two kinds of furniture, each one instanced
// draw for the whole lap, set against the wall and clear of the lanes and the parked cars.
function buildQuays(scene) {
  if (!W.map.city) return;
  const r = localRand(4243), wood = '#7a5232', iron = '#1c2024', granite = '#8d877c';
  const seat = partList(); // a bench facing the road, a stone planter and a bin
  for (let i = 0; i < 3; i++) seat.box(1.9, 0.05, 0.13, -0.5, 0.48, -0.14 + i * 0.16, wood);
  for (let i = 0; i < 2; i++) seat.box(1.9, 0.13, 0.05, -0.5, 0.74 + i * 0.19, -0.24, wood);
  for (const x of [-1.38, 0.38]) seat.box(0.08, 1.0, 0.46, x, 0.5, -0.06, iron);
  seat.box(1.15, 0.52, 0.62, 1.35, 0.26, 0, granite); seat.box(1.27, 0.08, 0.74, 1.35, 0.55, 0, '#a8a092');
  for (let i = 0; i < 14; i++) seat.ball(0.13 + r() * 0.13, 0.94 + r() * 0.82, 0.66 + r() * 0.22, (r() - 0.5) * 0.3, ['#3c6a34', '#4c7c3a', '#2e5a30', '#8a5a2a', '#b8486a'][r() * 5 | 0]);
  seat.cyl(0.26, 0.21, 0.86, -2.0, 0.43, 0, '#2c4438', 10); seat.cyl(0.29, 0.29, 0.07, -2.0, 0.9, 0, iron, 10);
  const moor = partList(); // mooring posts and chain, a life ring, a viewing scope and a stack of crates
  for (const x of [-2.4, -1.2, 0]) { moor.cyl(0.13, 0.17, 0.62, x, 0.31, 0.18, iron, 10); moor.cyl(0.2, 0.2, 0.09, x, 0.65, 0.18, iron, 10); }
  for (const x of [-1.8, -0.6]) moor.box(1.1, 0.045, 0.045, x, 0.45, 0.18, '#3a3c40');
  moor.box(0.09, 1.5, 0.09, 0.8, 0.75, -0.12, '#d8d4c8'); moor.add(new THREE.TorusGeometry(0.32, 0.085, 6, 16).translate(0.8, 1.22, 0), '#d83c20');
  moor.cyl(0.06, 0.09, 1.15, 1.7, 0.57, 0, '#3a4a52', 8); moor.box(0.28, 0.24, 0.52, 1.7, 1.28, 0, '#5a7a86'); moor.cyl(0.08, 0.08, 0.1, 1.7, 1.3, -0.3, iron, 8);
  for (const [x, y, z, k, c] of [[2.65, 0.27, 0, 0.54, '#8a6438'], [3.2, 0.23, 0.04, 0.46, '#6a4a2c'], [2.86, 0.74, 0, 0.4, '#9a7446']]) { moor.box(k, k, k, x, y, z, c); moor.box(k + 0.02, 0.05, k + 0.02, x, y, z, '#3a2a1a');
    const h = k / 2; for (const dx of [-h, h]) for (const dz of [-h, h]) moor.box(0.06, k + 0.015, 0.06, x + dx, y, z + dz, '#b08a56'); // corner battens
    for (const dy of [-h, h]) { for (const dz of [-h, h]) moor.box(k, 0.055, 0.03, x, y + dy, z + dz, '#b08a56'); for (const dx of [-h, h]) moor.box(0.03, 0.055, k, x + dx, y + dy, z, '#b08a56'); }
    for (const dy of [-h * 0.45, h * 0.45]) moor.box(k + 0.012, 0.014, k + 0.012, x, y + dy, z, '#4a3420'); // gaps between the planks
  }
  const mat = weathered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.15, envMapIntensity: 0.5 }), 'concrete', { scale: 1.4, strength: 0.5 });
  const spots = [[], []], clear = (x, z) => !CY.parked.some(c => Math.hypot(c.x - x, c.z - z) < 4);
  for (const side of [-1, 1]) for (let s = 12 + (side > 0 ? 7 : 0); s < W.L - 8; s += 11 + r() * 9) {
    const kind = r() < 0.55 ? 0 : 1, turn = r(), q = posAt(s, side * (WALK - 0.75));
    if (!placeClear(s, side) || goldenGate(s, 10) || !clear(q.x, q.z)) continue;
    spots[kind].push({ x: q.x, z: q.z, a: Math.atan2(-side * q.tz, side * q.tx) + (turn - 0.5) * 0.08, tone: 0.75 + turn * 0.5 });
  }
  const d = new THREE.Object3D(), tone = new THREE.Color();
  [seat, moor].forEach((list, k) => {
    if (!spots[k].length) return;
    const m = new THREE.InstancedMesh(list.geo(), mat, spots[k].length);
    spots[k].forEach((p, i) => { d.position.set(p.x, 0.15, p.z); d.rotation.y = p.a; d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, tone.setScalar(p.tone)); });
    m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
  });
}

buildDressing = function (scene) {
  buildQuays(scene);
  const plan = CITY_TREES[W.map.theme] || CITY_TREES.rain, r = localRand(808), spots = TREES.park.slice();
  const gantries = W.map.city ? CITY().zones.map(([f]) => f * W.L + (f ? 8 : 90)) : [];
  for (const sg of [-1, 1]) for (let s = 14 + (sg > 0 ? plan.gap / 2 : 0); s < W.L - 8; s += plan.gap * (0.85 + r() * 0.3)) {
    if (r() < 0.16 || goldenGate(s, 10)) continue;
    if (gantries.some(at => { const d = wrapS(s - at); return d > -14 && d < 2; })) continue;
    const q = posAt(s, sg * (ROAD_HALF + 1.85)), kind = plan.mix[r() * plan.mix.length | 0];
    spots.push({ yaw: Math.atan2(posAt(s + 1, sg * (ROAD_HALF + 1.85)).x - q.x, posAt(s + 1, sg * (ROAD_HALF + 1.85)).z - q.z), x: q.x, z: q.z, a: r() * TAU, k: 0.82 + r() * 0.34, kind, v: r() < 0.5 ? 1 : 0, tint: 0.82 + r() * 0.34 });
  }
  plantTrees(scene, spots);
  buildPits(scene, spots.filter(s => s.yaw !== undefined));
  const drift = { tokyo: [0xf6b8cc, 0.09], paris: [0xb47a2c, 0.11], london: [0x8a7a2a, 0.11], nyc: [0xb05c24, 0.075], sydney: [0x9a7ad0, 0.08] }[W.map.theme];
  if (drift) buildPetals(scene, ...drift);
};

cullChunks = (base => function (view, far, detail) {
  base(view, far, detail);
  const reach = (far + 40) ** 2, p = new THREE.Vector3().setFromMatrixPosition(view.matrixWorld);
  // mirrors and reflections (short reach) only ever get the light crowns
  for (const b of TREES.blocks) {
    const d = (b.x - p.x) ** 2 + (b.z - p.z) ** 2, on = d < reach + 90 * 90, close = far > 200 && d < 125 * 125;
    for (const m of b.near) m.visible = on && close;
    for (const m of b.far) m.visible = on && !close;
  }
  TREE_U.uTime.value = performance.now() / 1000 % 3600;
  TREE_U.uUp.value = W.tod.lamp * 0.34;
})(cullChunks);
