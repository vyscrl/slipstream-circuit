'use strict';
// ---------- road cars: surface-hugging details, per-marque faces and tails, cockpit furnishing ----------

const DS = o => new THREE.MeshStandardMaterial(Object.assign({ side: THREE.DoubleSide }, o));
let GM = null;
function garageMats() {
  if (GM) return GM;
  GM = {
    gloss: DS({ color: C(0x050506), roughness: 0.18, metalness: 0.4, envMapIntensity: 1.3 }),
    matte: DS({ color: C(0x0a0a0c), roughness: 0.75 }),
    mesh: DS({ color: C(0x26282c), roughness: 0.35, metalness: 0.85 }),
    chrome: DS({ color: C(0xd8dce0), roughness: 0.1, metalness: 1, envMapIntensity: 1.7 }),
    carbon: M.carbon,
    lens: new THREE.MeshPhysicalMaterial({ color: C(0x9fb4c8), roughness: 0.02, metalness: 0.6, clearcoat: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, envMapIntensity: 2.5 }),
    amber: DS({ color: C(0x7a3500), emissive: C(0xff7a10), emissiveIntensity: 0.5, roughness: 0.2 }),
  };
  ENV_MATS.push(GM.chrome, GM.gloss, GM.mesh, GM.lens);
  return GM;
}

// project 2D coordinates onto the body: f/r = [x, y], s = [z, y], t = [x, z]
function project(sf, face, u, v, sg) { return face === 'f' ? sf.front(u, v) : face === 'r' ? sf.rear(u, v) : face === 's' ? sf.side(u, v, sg) : sf.top(u, v); }
const FACE_AXIS = { f: () => V3(0, 0, 1), r: () => V3(0, 0, -1), s: sg => V3(sg, 0, 0), t: () => V3(0, 1, 0) };
function surfPoint(sf, face, u, v, sg, off) {
  const p = project(sf, face, u, v, sg); if (!p) return null;
  return p.addScaledVector(FACE_AXIS[face](sg), off);
}
// filled polygon wrapped onto the body
function patch(car, face, outline, mat, off = 0.008, sg = 1) {
  const sf = car.sf, pts = outline.map(p => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(pts, []), pos = [], cache = new Map();
  const at = p => { const k = p[0].toFixed(3) + ',' + p[1].toFixed(3); if (!cache.has(k)) cache.set(k, surfPoint(sf, face, p[0], p[1], sg, off)); return cache.get(k); };
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const split = (a, b, c, depth) => {
    if (depth < 5 && Math.max(len(a, b), len(b, c), len(c, a)) > 0.09) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); split(a, ab, ca, depth + 1); split(ab, b, bc, depth + 1); split(ca, bc, c, depth + 1); split(ab, bc, ca, depth + 1); return; }
    const A = at(a), B = at(b), Cc = at(c); if (A && B && Cc) pos.push(A.x, A.y, A.z, B.x, B.y, B.z, Cc.x, Cc.y, Cc.z);
  };
  for (const t of tris) split(outline[t[0]], outline[t[1]], outline[t[2]], 0);
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 3, pos[i + 1] * 3); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); car.body.add(m); return m;
}
// tube following the body along a 2D polyline
function stroke(car, face, line, radius, mat, off = 0.006, sg = 1, parent) {
  const pts = [];
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06));
    for (let k = i ? 1 : 0; k <= n; k++) { const p = surfPoint(car.sf, face, lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), sg, off); if (p) pts.push(p); }
  }
  if (pts.length < 2) return;
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), pts.length * 2, radius, 6, false), mat); (parent || car.body).add(m); return m;
}
const mirrorX = pts => pts.map(p => [-p[0], p[1]]).reverse();
const both = fn => [-1, 1].forEach(sg => fn(sg, pts => (sg > 0 ? pts : mirrorX(pts))));
const hexPts = (x, y, w, h, c = 0.3) => [[x - w / 2, y], [x - w / 2 + w * c, y - h / 2], [x + w / 2 - w * c, y - h / 2], [x + w / 2, y], [x + w / 2 - w * c, y + h / 2], [x - w / 2 + w * c, y + h / 2]];
function slats(car, face, x, y, w, h, n, vertical, mat) {
  for (let i = 1; i < n; i++) {
    const t = i / n - 0.5;
    stroke(car, face, vertical ? [[x + t * w, y - h * 0.46], [x + t * w, y + h * 0.46]] : [[x - w * 0.46, y + t * h], [x + w * 0.46, y + t * h]], 0.006, mat, 0.016);
  }
}
function badge(car, face, text, x, y, w, color = '#d9dde2') {
  const p = surfPoint(car.sf, face, x, y, 1, 0.02); if (!p) return;
  const tex = canvasTex(256, 64, (c, cw, ch) => { c.fillStyle = color; c.font = 'italic bold 46px "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, cw / 2, ch / 2 + 2); }, { repeat: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.25, metalness: 0.7, depthWrite: false })); m.position.copy(p);
  if (face === 'r') m.rotation.y = Math.PI; car.body.add(m);
}
function exhaust(car, x, y, rx, ry) { // oval tip with inner tube
  const G = garageMats(), p = car.sf.rear(x, y) || car.sf.rear(x * 0.9, y + 0.08); if (!p) return;
  const tip = new THREE.Mesh(new THREE.TorusGeometry(1, 0.13, 8, 28), G.chrome); tip.scale.set(rx, ry, rx); tip.position.set(x, y, p.z - 0.06); car.body.add(tip);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).rotateX(Math.PI / 2), G.mesh); barrel.scale.set(rx, ry, 0.12); barrel.position.set(x, y, p.z - 0.005); car.body.add(barrel);
  const end = new THREE.Mesh(new THREE.CircleGeometry(1, 28), G.matte); end.scale.set(rx, ry, 1); end.position.set(x, y, p.z - 0.01); end.rotation.y = Math.PI; car.body.add(end);
}
function addWing(car, S, o) {
  const G = garageMats(), zr = S.zMin + (o.back || 0.22), base = S.y1(zr), y = base + o.h;
  const blade = new THREE.Mesh(rbox(o.w, 0.035, o.chord || 0.3, 0, 0, 0), o.paint ? car.matSolid : G.carbon); blade.position.set(0, y, zr - 0.04); blade.rotation.x = -0.09; car.body.add(blade);
  for (const sg of [-1, 1]) {
    const py = new THREE.Mesh(rbox(0.035, o.h + 0.03, 0.16), G.carbon); py.position.set(sg * o.w * 0.3, base + o.h / 2 - 0.02, zr); py.rotation.x = -0.15; car.body.add(py);
    const plate = new THREE.Mesh(rbox(0.018, 0.12, (o.chord || 0.3) + 0.06), G.carbon); plate.position.set(sg * o.w / 2, y - 0.02, zr - 0.04); car.body.add(plate);
  }
}

// ---------- faces and tails ----------
const NOSE = (S, d) => S.y1(S.zMax - d);
function lampUnit(car, outline, drl, side) {
  const G = garageMats(), S = car.spec;
  side((sg, m) => { patch(car, 'f', m(outline), G.gloss, 0.006); patch(car, 'f', m(outline), G.lens, 0.014); for (const l of drl) stroke(car, 'f', l.map(p => [p[0] * sg, p[1]]), 0.011, car.matHead, 0.02); });
}
function tailUnit(car, outline, lines, r = 0.013) {
  const G = garageMats();
  both((sg, m) => { if (outline) patch(car, 'r', m(outline), G.gloss, 0.007); for (const l of lines) stroke(car, 'r', l.map(p => [p[0] * sg, p[1]]), r, car.matTail, 0.018); });
}
const FACES = {
  kidney(car, S, o) { // twin grilles: o.tall for the M3/M4 style, wide for the rest
    const G = garageMats(), n = NOSE(S, 0.22), hw = S.w(S.zMax - 0.3);
    const [w, h, cy] = o.tall ? [0.25, 0.42, n - 0.24] : o.squat ? [0.34, 0.2, n - 0.2] : [0.36, 0.17, n - 0.14];
    both(sg => {
      const x = sg * (w / 2 + 0.012), pts = o.squat ? [[x - w / 2, cy - h / 2], [x + w / 2, cy - h / 2], [x + w / 2, cy + h / 2], [x - w / 2, cy + h / 2]] : hexPts(x, cy, w, h, o.tall ? 0.22 : 0.14);
      patch(car, 'f', pts, G.matte, 0.012); slats(car, 'f', x, cy, w, h, o.tall || o.squat ? 6 : 7, !(o.tall || o.squat), G.mesh);
      stroke(car, 'f', pts.concat([pts[0]]), 0.012, o.black ? G.gloss : G.chrome, 0.02);
    });
    lampUnit(car, [[0.42, n - 0.1], [hw * 0.9, n - 0.04], [hw * 0.88, n - 0.13], [0.5, n - 0.18]], [[[0.48, n - 0.11], [0.51, n - 0.155], [0.62, n - 0.14]], [[0.65, n - 0.085], [0.68, n - 0.135], [0.8, n - 0.115]]], both);
    both((sg, m) => { const duct = [[0.5, 0.26], [hw * 0.86, 0.24], [hw * 0.9, 0.46], [0.66, 0.42]]; patch(car, 'f', m(duct), G.matte); slats(car, 'f', sg * hw * 0.72, 0.34, hw * 0.3, 0.16, 4, false, G.gloss); });
    patch(car, 'f', [[-0.36, 0.25], [0.36, 0.25], [0.42, 0.4], [-0.42, 0.4]], G.matte);
    for (let y = 0.29; y < 0.39; y += 0.045) stroke(car, 'f', [[-0.37, y], [0.37, y]], 0.005, G.mesh, 0.016);
  },
  amg(car, S) { // tall vertical slats, swept lamps, three intakes
    const G = garageMats(), n = NOSE(S, 0.22), hw = S.w(S.zMax - 0.3), cy = n - 0.2;
    const grille = [[-0.3, n - 0.09], [0.3, n - 0.09], [0.44, cy - 0.04], [0.3, cy - 0.15], [-0.3, cy - 0.15], [-0.44, cy - 0.04]];
    patch(car, 'f', grille, G.matte, 0.012);
    for (let i = -7; i <= 7; i++) stroke(car, 'f', [[i * 0.046, n - 0.11], [i * 0.052, cy - 0.13]], 0.007, G.chrome, 0.018);
    stroke(car, 'f', grille.concat([grille[0]]), 0.014, G.chrome, 0.022);
    const ring = []; for (let i = 0; i <= 28; i++) ring.push([Math.cos(i / 28 * TAU) * 0.085, cy + Math.sin(i / 28 * TAU) * 0.085]);
    patch(car, 'f', ring.slice(0, -1), G.gloss, 0.024); stroke(car, 'f', ring, 0.009, G.chrome, 0.03); badge(car, 'f', 'AMG', 0, cy, 0.14);
    lampUnit(car, [[0.48, n - 0.09], [hw * 0.9, n + 0.0], [hw * 0.87, n - 0.1], [0.55, n - 0.15]], [[[0.55, n - 0.1], [hw * 0.86, n - 0.03]], [[0.57, n - 0.13], [0.68, n - 0.12]]], both);
    both(sg => { const x = sg * hw * 0.68; patch(car, 'f', hexPts(x, 0.34, hw * 0.4, 0.2, 0.18), G.matte); slats(car, 'f', x, 0.34, hw * 0.36, 0.18, 4, false, G.mesh); });
    patch(car, 'f', hexPts(0, 0.3, 0.6, 0.13, 0.15), G.matte);
  },
  gr86(car, S) {
    const G = garageMats(), n = NOSE(S, 0.22), hw = S.w(S.zMax - 0.3);
    const mouth = [[-0.3, n - 0.14], [0.3, n - 0.14], [0.5, 0.3], [0.36, 0.22], [-0.36, 0.22], [-0.5, 0.3]];
    patch(car, 'f', mouth, G.matte, 0.012); for (let y = 0.27; y < n - 0.17; y += 0.05) stroke(car, 'f', [[-0.4, y], [0.4, y]], 0.005, G.mesh, 0.017);
    stroke(car, 'f', mouth.concat([mouth[0]]), 0.01, G.gloss, 0.02); badge(car, 'f', 'GR', 0, n - 0.1, 0.16, '#ff3030');
    lampUnit(car, [[0.4, n - 0.11], [hw * 0.92, n + 0.01], [hw * 0.9, n - 0.09], [0.52, n - 0.17]], [[[0.45, n - 0.125], [0.62, n - 0.11], [hw * 0.88, n - 0.02]]], both);
    both((sg, m) => { patch(car, 'f', m([[0.55, 0.24], [hw * 0.86, 0.26], [hw * 0.9, 0.44], [0.68, 0.4]]), G.matte); });
  },
  vette(car, S) {
    const G = garageMats(), n = NOSE(S, 0.25), hw = S.w(S.zMax - 0.35);
    patch(car, 'f', [[-0.3, 0.2], [0.3, 0.2], [0.36, 0.3], [0, 0.36], [-0.36, 0.3]], G.matte);
    both((sg, m) => { patch(car, 'f', m([[0.34, 0.2], [hw * 0.9, 0.22], [hw * 0.86, 0.38], [0.46, 0.34]]), G.matte); slats(car, 'f', sg * hw * 0.66, 0.29, hw * 0.34, 0.12, 4, false, G.mesh); });
    lampUnit(car, [[0.36, n - 0.08], [hw * 0.9, n + 0.01], [hw * 0.88, n - 0.06], [0.5, n - 0.13]], [[[0.4, n - 0.09], [0.54, n - 0.115], [hw * 0.86, n - 0.025]], [[0.56, n - 0.085], [0.66, n - 0.065]]], both);
  },
  mclaren(car, S) {
    const G = garageMats(), n = NOSE(S, 0.25), hw = S.w(S.zMax - 0.35);
    both((sg, m) => { // the comma-shaped lamp socket
      const socket = [[0.46, n - 0.02], [0.68, n + 0.02], [hw * 0.9, n - 0.06], [hw * 0.82, n - 0.2], [0.6, n - 0.26], [0.66, n - 0.14]];
      patch(car, 'f', m(socket), G.matte, 0.01); patch(car, 'f', m([[0.5, n - 0.03], [0.7, n], [hw * 0.82, n - 0.06], [0.62, n - 0.09]]), G.lens, 0.018);
      stroke(car, 'f', [[sg * 0.5, n - 0.03], [sg * 0.7, n - 0.005], [sg * hw * 0.84, n - 0.08], [sg * hw * 0.76, n - 0.18]], 0.012, car.matHead, 0.024);
      patch(car, 'f', m([[0.52, 0.18], [hw * 0.88, 0.22], [hw * 0.84, 0.32], [0.6, 0.28]]), G.matte);
    });
    patch(car, 'f', [[-0.42, 0.17], [0.42, 0.17], [0.3, 0.3], [-0.3, 0.3]], G.matte);
    stroke(car, 'f', [[-0.45, 0.16], [0.45, 0.16]], 0.012, G.carbon, 0.03);
  },
  huracan(car, S) {
    const G = garageMats(), n = NOSE(S, 0.25), hw = S.w(S.zMax - 0.35);
    both(sg => {
      const x = sg * hw * 0.62; patch(car, 'f', hexPts(x, 0.27, hw * 0.55, 0.18, 0.24), G.matte, 0.01); slats(car, 'f', x, 0.27, hw * 0.46, 0.16, 3, false, G.carbon);
      stroke(car, 'f', [[sg * 0.34, 0.2], [x, 0.29], [sg * hw * 0.88, 0.33]], 0.012, G.carbon, 0.022);
    });
    patch(car, 'f', hexPts(0, 0.25, 0.44, 0.14, 0.24), G.matte);
    lampUnit(car, [[0.38, n - 0.09], [hw * 0.9, n - 0.0], [hw * 0.86, n - 0.08], [0.48, n - 0.14]],
      [[[0.45, n - 0.11], [0.58, n - 0.09], [0.66, n - 0.04]], [[0.58, n - 0.09], [0.66, n - 0.11]], [[0.66, n - 0.06], [0.78, n - 0.045], [0.84, n - 0.015]]], both);
  },
};
FACES.bugatti = (car, S) => { // horseshoe grille, four-eye lamps
  const G = garageMats(), n = NOSE(S, 0.22), hw = S.w(S.zMax - 0.3), shoe = [];
  for (let i = 0; i <= 16; i++) { const a = Math.PI + i / 16 * Math.PI; shoe.push([Math.cos(a) * 0.19, 0.4 + Math.sin(a) * 0.17]); }
  shoe.push([0.15, n - 0.05], [-0.15, n - 0.05]);
  patch(car, 'f', shoe, G.matte, 0.012); for (let x = -0.14; x <= 0.141; x += 0.035) stroke(car, 'f', [[x, 0.27], [x, n - 0.07]], 0.0045, G.mesh, 0.018);
  stroke(car, 'f', shoe.concat([shoe[0]]), 0.018, G.chrome, 0.024);
  both((sg, m) => {
    patch(car, 'f', m([[0.34, n - 0.08], [hw * 0.9, n - 0.02], [hw * 0.88, n - 0.11], [0.38, n - 0.14]]), G.gloss, 0.008);
    for (let k = 0; k < 4; k++) { const x = sg * (0.42 + k * hw * 0.115); patch(car, 'f', hexPts(x, n - 0.095 + k * 0.012, 0.075, 0.05, 0.2), car.matHead, 0.018); }
    patch(car, 'f', m([[0.3, 0.22], [hw * 0.86, 0.24], [hw * 0.9, 0.48], [0.5, 0.36]]), G.matte); slats(car, 'f', sg * hw * 0.62, 0.32, hw * 0.34, 0.13, 3, false, G.mesh);
  });
};
FACES.muscle = (car, S) => { // full-width slot, ring lamps, hood scoop
  const G = garageMats(), n = NOSE(S, 0.22), hw = S.w(S.zMax - 0.3), cy = n - 0.13;
  const slot = [[-hw * 0.88, cy + 0.07], [hw * 0.88, cy + 0.07], [hw * 0.82, cy - 0.09], [-hw * 0.82, cy - 0.09]];
  patch(car, 'f', slot, G.matte, 0.012); for (let k = -1; k <= 1; k++) stroke(car, 'f', [[-hw * 0.5, cy + k * 0.038], [hw * 0.5, cy + k * 0.038]], 0.006, G.mesh, 0.018);
  stroke(car, 'f', slot.concat([slot[0]]), 0.013, G.chrome, 0.022);
  both(sg => { for (const [x, r] of [[hw * 0.68, 0.062], [hw * 0.5, 0.045]]) { const ring = []; for (let i = 0; i <= 20; i++) ring.push([sg * x + Math.cos(i / 20 * TAU) * r, cy - 0.01 + Math.sin(i / 20 * TAU) * r]); stroke(car, 'f', ring, 0.009, car.matHead, 0.024); } });
  patch(car, 'f', [[-hw * 0.7, 0.22], [hw * 0.7, 0.22], [hw * 0.6, 0.36], [-hw * 0.6, 0.36]], G.matte);
  const z = S.zMax - 1.1, scoop = new THREE.Mesh(rbox(0.62, 0.09, 0.66), car.matSolid); scoop.position.set(0, S.y1(z) + 0.03, z); car.body.add(scoop);
  const mouth = new THREE.Mesh(rbox(0.54, 0.05, 0.03), G.matte); mouth.position.set(0, S.y1(z) + 0.035, z + 0.34); car.body.add(mouth);
};
const TAILS = {
  bar(car, S, y) { const G = garageMats(), w = S.w(S.zMin + 0.3) * 0.92; patch(car, 'r', [[-w, y - 0.035], [w, y - 0.035], [w, y + 0.035], [-w, y + 0.035]], G.gloss, 0.008); stroke(car, 'r', [[-w * 0.96, y + 0.005], [w * 0.96, y + 0.005]], 0.012, car.matTail, 0.02); },
  triple(car, S, y) { tailUnit(car, [[0.3, y - 0.07], [0.82, y - 0.07], [0.82, y + 0.06], [0.3, y + 0.06]], [[[0.38, y - 0.045], [0.38, y + 0.035]], [[0.53, y - 0.045], [0.53, y + 0.035]], [[0.68, y - 0.045], [0.68, y + 0.035]]], 0.026); },
  bmw(car, S, y) { tailUnit(car, [[0.34, y - 0.07], [0.86, y - 0.05], [0.9, y + 0.07], [0.36, y + 0.04]], [[[0.4, y + 0.015], [0.83, y + 0.04], [0.85, y - 0.035]], [[0.42, y - 0.03], [0.74, y - 0.02]]]); },
  amg(car, S, y) { tailUnit(car, [[0.36, y - 0.04], [0.86, y - 0.05], [0.88, y + 0.055], [0.38, y + 0.03]], [[[0.4, y + 0.015], [0.84, y + 0.035]], [[0.42, y - 0.02], [0.82, y - 0.028]]]); stroke(car, 'r', [[-0.36, y + 0.01], [0.36, y + 0.01]], 0.007, garageMats().chrome); },
  gr86(car, S, y) { tailUnit(car, [[0.32, y - 0.075], [0.82, y - 0.06], [0.84, y + 0.06], [0.34, y + 0.05]], [[[0.36, y + 0.02], [0.78, y + 0.035], [0.79, y - 0.035], [0.44, y - 0.045]]]); patch(car, 'r', [[-0.32, y - 0.035], [0.32, y - 0.035], [0.32, y + 0.035], [-0.32, y + 0.035]], garageMats().gloss, 0.008); },
  vette(car, S, y) { tailUnit(car, [[0.3, y - 0.07], [0.84, y - 0.02], [0.8, y + 0.07], [0.34, y + 0.04]], [[[0.36, y - 0.04], [0.52, y - 0.015], [0.5, y + 0.035]], [[0.58, y - 0.025], [0.76, y + 0.005], [0.72, y + 0.05]]]); },
  mclaren(car, S, y) { tailUnit(car, null, [[[0.14, y + 0.04], [0.62, y + 0.04], [0.84, y - 0.02]]], 0.011); patch(car, 'r', [[-0.7, y - 0.24], [0.7, y - 0.24], [0.62, y - 0.03], [-0.62, y - 0.03]], garageMats().mesh, 0.006); for (let k = 0; k < 4; k++) stroke(car, 'r', [[-0.66, y - 0.21 + k * 0.05], [0.66, y - 0.21 + k * 0.05]], 0.007, garageMats().matte, 0.014); },
  huracan(car, S, y) { both((sg, m) => { patch(car, 'r', m([[0.34, y - 0.06], [0.82, y - 0.07], [0.9, y + 0.02], [0.8, y + 0.07], [0.4, y + 0.05]]), garageMats().gloss, 0.007); for (const x of [0.46, 0.66]) { const h = hexPts(sg * x, y, 0.19, 0.09, 0.26); stroke(car, 'r', h.concat([h[0]]), 0.009, car.matTail, 0.018); } }); },
};

// ---------- spec generator ----------
const paint = (n, c) => ({ n, c });
function roadCar(o) {
  const len = o.len, zMin = -len / 2, zMax = len / 2, hw = o.width / 2, wb = o.wb / 2, mid = !!o.mid;
  const zB = o.zB, zA = o.zA, peak = o.peak, belt = o.belt, roof = o.h - belt;
  const baseY = prof([[zMin, o.tail - 0.06], [zMin + 0.28, o.tail + 0.04], [zA, belt], [(zA + zB) / 2, belt - 0.015], [zB, o.cowl], [zB + (zMax - zB) * 0.55, o.hoodY], [zMax - 0.24, o.nose], [zMax, o.nose - 0.17]]);
  const fender = mid ? 0.085 : 0.02, y1 = z => baseY(z) + fender * Math.exp(-(((z - wb) / 0.33) ** 2)); // raised front fenders
  const wProf = prof([[zMin, hw * 0.87], [zMin + 0.4, hw * 0.975], [-wb, hw], [0, hw * (mid ? 0.95 : 0.965)], [wb, hw * (mid ? 0.975 : 0.99)], [zMax - 0.35, hw * 0.93], [zMax, hw * (mid ? 0.7 : 0.8)]]);
  const hr = prof([[zA, 0], [zA + (peak - zA) * 0.45, roof * (o.back || 0.66)], [peak - 0.28, roof * 0.97], [peak, roof], [peak + 0.3, roof * 0.93], [zB - 0.25, roof * 0.42], [zB, 0]]);
  const wc = prof([[zA, hw * 0.6], [zA + 0.45, hw * 0.73], [peak, hw * 0.79], [zB - 0.3, hw * 0.8], [zB, hw * 0.84]]);
  const eyeY = Math.min(o.h - 0.07, o.cowl + 0.34), dashY = Math.min(o.cowl - 0.04, eyeY - 0.39), eyeZ = zB - 1.22;
  return {
    id: o.id, name: o.name, tag: o.tag, cluster: o.cluster || 'tft', brand: o.brand, zMin, zMax, planF: mid ? 3.0 : 4.6, planR: 4.4, nTop: mid ? 2.8 : 3.5, nBot: 5.2, wbHalf: wb,
    fR: o.r || 0.345, rR: (o.r || 0.345) + (mid ? 0.015 : 0.005), fRim: (o.r || 0.345) * 0.72, rRim: (o.r || 0.345) * 0.73, fTw: o.tw ? o.tw[0] : 0.255, rTw: o.tw ? o.tw[1] : 0.285,
    y0: prof([[zMin, 0.32], [zMin + 0.45, 0.19], [-wb, 0.14], [wb, 0.14], [zMax - 0.4, 0.145], [zMax, 0.2]]), y1, w: wProf,
    cab: { zA, zB, n: 2.7, hr, wc, roofS: 0.76, roofH: 0.72 }, tint: true,
    trim: (z, sn) => (sn < -0.62 ? 1 : 0), trimC: 0x0a0a0c, paints: o.paints,
    spokes: o.spokes || { n: 10, sw: 0.032, fork: true }, caliper: o.caliper || 0xd0141c, rimDark: o.rimDark !== false,
    interior: { dashR: 0.92, dash: 0x0d0e10, seat: o.seat || 0x1e1f23, accent: o.accent || 0x2a6bd8, door: 0x141418, mark: o.accent || 0x2a6bd8, dashY, rearZ: Math.max(zA + 0.2, eyeZ - 0.5), wheel: [0.36, eyeY - 0.37, zB - 0.7], seatX: 0.36, seatZ: eyeZ, shifterZ: eyeZ + 0.28, mirror: [-0.04, eyeY + 0.13, zB - 0.34] },
    eye: [0.36, eyeY, eyeZ], hood: [0, o.cowl + 0.12, zB + 0.05],
    phys: Object.assign({ redline: 7200, idle: 850, awd: false, wf: mid ? 0.42 : 0.52, cd: 0.34, area: 2.2, down: 0.5, mu: 1.45, B: 11, brake: 1.4, g1: 68, gears: 8, cyl: 3, turbo: 1, h: 0.5, b2: 0.95 }, o.phys),
    details(car, S) {
      const G = garageMats();
      FACES[o.face](car, S, o.faceOpt || {});
      const ty = o.tail - 0.14;
      TAILS[o.tailStyle](car, S, ty);
      for (const e of o.exhaust) exhaust(car, e[0], e[1], e[2], e[3] || e[2]);
      // splitter, sills, diffuser
      patch(car, 'f', [[-hw * 0.62, 0.17], [hw * 0.62, 0.17], [hw * 0.66, 0.215], [-hw * 0.66, 0.215]], G.carbon, 0.03);
      for (const sg of [-1, 1]) { const sk = new THREE.Mesh(rbox(0.07, 0.09, o.wb - 0.86), G.carbon); sk.position.set(sg * (hw - 0.055), 0.19, 0); car.body.add(sk); }
      patch(car, 'r', [[-0.66, 0.25], [0.66, 0.25], [0.56, 0.44], [-0.56, 0.44]], G.carbon, 0.012);
      for (let i = -2; i <= 2; i++) { const fin = new THREE.Mesh(rbox(0.018, 0.14, 0.3), G.matte); fin.position.set(i * 0.17, 0.27, zMin + 0.2); car.body.add(fin); }
      const plate = new THREE.Mesh(rbox(0.44, 0.11, 0.012), M.plate), pp = car.sf.rear(0, o.plateY || (o.face === 'mclaren' ? 0.47 : 0.56)); if (pp) car.onSurf(plate, pp, 0.012);
      badge(car, 'r', o.badge, 0.42, ty - 0.14, 0.24);
      if (o.wing) addWing(car, S, o.wing);
      if (o.lip) { const l = new THREE.Mesh(rbox(o.width * 0.72, 0.035, 0.1), o.lip === 'paint' ? car.matSolid : G.carbon); l.position.set(0, y1(zMin + 0.16) + 0.025, zMin + 0.16); l.rotation.x = -0.25; car.body.add(l); }
      if (mid) { // flank intakes and engine-bay louvres
        both((sg) => { patch(car, 's', [[-wb + 0.42, 0.42], [-wb + 0.98, 0.36], [-wb + 0.9, belt - 0.08], [-wb + 0.5, belt - 0.02]], G.matte, 0.012, sg); stroke(car, 's', [[-wb + 1.08, 0.34], [-wb + 0.96, belt - 0.1], [-wb + 0.46, belt + 0.01]], 0.016, o.faceOpt && o.faceOpt.blade ? car.matSolid : G.carbon, 0.016, sg); });
        for (let i = 0; i < 6; i++) { const z = zA - 0.08 - i * 0.12, v = new THREE.Mesh(rbox(hw * (1.0 - i * 0.04), 0.015, 0.055), G.matte); v.position.set(0, y1(z) + 0.012, z); v.rotation.x = 0.08; car.body.add(v); }
      } else {
        both((sg) => { patch(car, 's', [[wb - 0.62, 0.55], [wb - 0.44, 0.55], [wb - 0.47, 0.66], [wb - 0.66, 0.66]], G.matte, 0.012, sg); stroke(car, 's', [[wb - 0.66, 0.66], [wb - 0.44, 0.55]], 0.008, G.chrome, 0.018, sg); });
        both(sg => { stroke(car, 't', [[sg * 0.26, zB + 0.12], [sg * 0.2, zMax - 0.42]], 0.009, car.matSolid, 0.006); if (o.vents) patch(car, 't', sg > 0 ? [[0.3, zB + 0.45], [0.5, zB + 0.45], [0.46, zB + 0.75], [0.32, zB + 0.75]] : [[-0.5, zB + 0.45], [-0.3, zB + 0.45], [-0.32, zB + 0.75], [-0.46, zB + 0.75]], G.matte, 0.01); });
      }
      // mirrors on stalks
      for (const sg of [-1, 1]) {
        const z = zB - 0.16, x = sg * (S.w(z) + 0.02), y = y1(z) + 0.11;
        const stalk = new THREE.Mesh(tube([[sg * (wc(z) + 0.02), y - 0.09, z], [x, y - 0.02, z - 0.03]], 0.018, 8), G.gloss); car.body.add(stalk);
        const shell = new THREE.Mesh(rbox(0.2, 0.11, 0.1), o.wing ? G.carbon : car.matSolid); shell.position.set(x + sg * 0.06, y, z - 0.04); shell.rotation.y = sg * 0.15; car.body.add(shell);
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.08), G.chrome); glass.position.set(x + sg * 0.06, y, z - 0.097); glass.rotation.y = Math.PI + sg * 0.15; car.body.add(glass);
      }
      car.headMats = [car.matHead];
    },
  };
}

// ---------- detail every road car shares ----------
function bodyDetail(car, S) {
  const G = garageMats(), cb = S.cab, two = S.id !== 'm340i' && S.id !== 'm3' && S.id !== 'm5';
  const doorF = cb.zB - 0.12, doorR = two ? doorF - 1.22 : doorF - 1.0, belt = z => S.y1(z) - 0.07;
  both(sg => {
    const seam = z => stroke(car, 's', [[z + 0.03, 0.3], [z - 0.02, 0.55], [z, belt(z)]], 0.0035, G.matte, 0.001, sg);
    seam(doorF); seam(doorR); stroke(car, 's', [[doorR, 0.3], [doorF, 0.3]], 0.0035, G.matte, 0.001, sg);
    const handle = z => { stroke(car, 's', [[z, belt(z) - 0.1], [z + 0.16, belt(z) - 0.095]], 0.013, G.chrome, 0.012, sg); };
    handle(doorR + 0.1);
    if (!two) { seam(doorR - 0.82); handle(doorR - 0.72); stroke(car, 's', [[doorR - 0.82, 0.3], [doorR, 0.3]], 0.0035, G.matte, 0.001, sg); }
    stroke(car, 's', [[doorR - (two ? 0 : 0.8), 0.4], [doorF, 0.43]], 0.007, G.gloss, 0.004, sg); // rocker crease
    for (const zc of [S.wbHalf, -S.wbHalf]) { // arch lips
      const R = (zc > 0 ? S.fR : S.rR) + 0.065, arc = []; for (let i = 0; i <= 14; i++) { const a = 0.12 + (Math.PI - 0.24) * i / 14; const z = zc + Math.cos(a) * R, y = (zc > 0 ? S.fR : S.rR) + Math.sin(a) * R; if (y < S.y1(z) - 0.09) arc.push([z, y]); }
      stroke(car, 's', arc, 0.012, G.gloss, 0.004, sg);
    }
  });
  stroke(car, 's', [[-S.wbHalf - 0.3, belt(-S.wbHalf) - 0.04], [-S.wbHalf - 0.16, belt(-S.wbHalf) - 0.04]], 0.04, G.gloss, 0.004, -1); // fuel door
  // glazing frames live on the canopy so the driver's view stays clear
  const onCab = (z, th, sg) => V3(sg * cb.wc(z) * sgnpow(Math.cos(th), 2 / cb.n) * 1.006, S.y1(z) - 0.02 + cb.hr(z) * Math.pow(Math.sin(th), 2 / cb.n) + 0.004, z);
  const rail = (pts, r, mat) => car.parts.cab.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 6, false), mat));
  const zs = []; for (let i = 0; i <= 16; i++) zs.push(lerp(cb.zA + 0.06, cb.zB - 0.04, i / 16));
  for (const sg of [-1, 1]) {
    rail(zs.map(z => onCab(z, 0.06, sg)), 0.012, G.gloss);
    rail(zs.map(z => onCab(z, 0.9, sg)), 0.024, car.matSolid);
    rail([0.05, 0.3, 0.55, 0.8, 0.9].map((th, i) => onCab(lerp(cb.zB - 0.04, cb.zB - 0.52, i / 4), th, sg)), 0.026, car.matSolid); // A pillar
    rail([0.05, 0.3, 0.55, 0.8, 0.9].map((th, i) => onCab(lerp(cb.zA + 0.12, cb.zA + 0.55, i / 4), th, sg)), 0.045, car.matSolid); // C pillar
    const pillar = z => rail([0.05, 0.25, 0.5, 0.75, 0.95].map(th => onCab(z, th, sg)), two ? 0.026 : 0.022, G.gloss);
    pillar(doorR + 0.12); if (!two) pillar(doorR - 0.55);
  }
  rail([0.2, 0.7, 1.2, 1.57, 1.94, 2.44, 2.94].map(th => onCab(cb.zB - 0.2, th, 1)), 0.008, G.gloss);
  for (const x of [-0.55, 0.08]) { const z = cb.zB + 0.02; const w = new THREE.Mesh(tube([[x, S.y1(z) + 0.02, z], [x + 0.28, S.y1(z - 0.1) + 0.07, z - 0.1], [x + 0.56, S.y1(z - 0.14) + 0.09, z - 0.14]], 0.009, 10), G.matte); car.body.add(w); }
  const fin = new THREE.Mesh(loftHull([[cb.zA - 0.05, 0.015, 0, 0.02, 0.03], [cb.zA + 0.04, 0.028, 0, 0.05, 0.1], [cb.zA + 0.22, 0.02, 0, 0.02, 0.025]]), G.gloss);
  fin.position.y = S.y1(cb.zA + 0.1) + cb.hr(cb.zA + 0.2) * 0.7; car.body.add(fin);
}

// ---------- cockpit furnishing ----------
function cockpitDetail(car, S) {
  const G = garageMats(), I = S.interior, cb = S.cab, g = car.interior.group, fz = cb.zB, dy = I.dashY, brand = S.brand || (S.id === 'lambo' ? 'lambo' : S.id === 'm4' ? 'm' : '');
  const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); (parent || g).add(m); return m; };
  const std = (c, r, m) => new THREE.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m || 0, envMapIntensity: 0.8 });
  const leather = std(0x15151a, 0.5), soft = std(0x0c0c0f, 0.85), alu = std(0x9a9da2, 0.28, 1), carbon = G.carbon;
  const glow = new THREE.MeshBasicMaterial({ color: C(I.accent) });
  const wcm = cb.wc(0) * 0.95;
  leather.envMapIntensity = soft.envMapIntensity = 0.7;
  // dash top: defroster slots, centre speaker, stitched seams, head-up readout plate
  for (const x of [-0.46, -0.23, 0.23, 0.46]) put(rbox(0.19, 0.008, 0.026), soft, x, dy + 0.052, fz - 0.14, -0.2);
  put(new THREE.CylinderGeometry(0.085, 0.095, 0.016, 28), soft, 0, dy + 0.042, fz - 0.27); for (const rr of [0.03, 0.055, 0.078]) put(new THREE.TorusGeometry(rr, 0.0035, 6, 32), alu, 0, dy + 0.052, fz - 0.27, Math.PI / 2);
  for (const x of [-0.17, 0.17, -wcm + 0.12, wcm - 0.12]) put(new THREE.BoxGeometry(0.004, 0.004, 0.46), glow, x, dy + 0.024, fz - 0.32, -0.08);
  put(rbox(wcm * 2, 0.07, 0.16), leather, 0, dy - 0.02, fz - 0.55);                        // padded dash edge
  put(rbox(wcm * 2 - 0.06, 0.022, 0.035), carbon, 0, dy - 0.075, fz - 0.63);              // trim blade
  put(new THREE.BoxGeometry(wcm * 2 - 0.16, 0.004, 0.004), glow, 0, dy - 0.094, fz - 0.65); // ambient strip
  const vent = x => {
    if (brand === 'amg') { put(new THREE.TorusGeometry(0.052, 0.011, 10, 28), alu, x, dy - 0.14, fz - 0.63); put(new THREE.CircleGeometry(0.047, 24), soft, x, dy - 0.14, fz - 0.62, 0, Math.PI); for (let i = 0; i < 6; i++) put(new THREE.BoxGeometry(0.084, 0.007, 0.006), alu, x, dy - 0.14, fz - 0.632, 0, 0, i * Math.PI / 6); }
    else { put(rbox(0.15, 0.052, 0.03), soft, x, dy - 0.135, fz - 0.62); for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(0.13, 0.004, 0.012), alu, x, dy - 0.152 + i * 0.017, fz - 0.638); }
  };
  [-wcm + 0.11, -0.095, 0.095, wcm - 0.11].forEach(vent);
  // central and instrument displays
  const map = canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = '#060b12'; x.fillRect(0, 0, w, h); const r = localRand(31);
    x.strokeStyle = '#1d3348'; x.lineWidth = 3; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(r() * w, 0); x.lineTo(r() * w, h); x.stroke(); x.beginPath(); x.moveTo(0, r() * h); x.lineTo(w, r() * h); x.stroke(); }
    x.strokeStyle = '#38c8ff'; x.lineWidth = 7; x.beginPath(); x.moveTo(250, h); x.bezierCurveTo(250, 150, 320, 130, 330, 40); x.stroke();
    x.fillStyle = '#ffffff'; x.font = 'bold 26px sans-serif'; x.fillText(S.name.toUpperCase(), 16, 34); x.font = '20px sans-serif'; x.fillStyle = '#9fb4c8'; x.fillText('COMFORT  ·  SPORT  ·  TRACK', 16, h - 16);
  }, { repeat: false });
  const portrait = brand === 'amg' || brand === 'mclaren', sw = portrait ? 0.17 : brand === 'm' ? 0.34 : 0.25, sh = portrait ? 0.23 : 0.125;
  const sy = portrait ? dy - 0.19 : dy + 0.01, sz = fz - 0.66;
  put(rbox(sw + 0.018, sh + 0.018, 0.02), G.gloss, -0.05, sy, sz + 0.012, -0.1, 0.14);
  put(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map }), -0.05, sy, sz - 0.001, 0.1, Math.PI - 0.14);
  for (let i = -3; i <= 3; i++) put(rbox(0.026, 0.014, 0.016), i ? alu : std(0x8a1010, 0.4), i * 0.038, dy - 0.215 - (portrait ? 0.12 : 0), fz - 0.64);
  for (const x of [-0.17, 0.17]) { put(new THREE.CylinderGeometry(0.022, 0.024, 0.025, 20), alu, x, dy - 0.215 - (portrait ? 0.12 : 0), fz - 0.645, Math.PI / 2); }
  // tunnel: selector, start button, cup holders
  const tz = I.shifterZ;
  put(rbox(0.3, 0.03, 0.62), carbon, 0, 0.5, tz + 0.06);
  put(rbox(0.05, 0.09, 0.07), leather, 0.03, 0.56, tz + 0.1, -0.2); put(rbox(0.052, 0.012, 0.072), alu, 0.03, 0.606, tz + 0.092, -0.2);
  put(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 20), std(0xb0141a, 0.35), -0.07, 0.522, tz + 0.16);
  for (const x of [-0.06, 0.06]) put(new THREE.TorusGeometry(0.038, 0.007, 8, 24), alu, x, 0.517, tz - 0.14, Math.PI / 2);
  // doors, speakers, seat stitching
  for (const sg of [-1, 1]) {
    put(rbox(0.05, 0.06, 0.62), leather, sg * (wcm - 0.06), dy - 0.22, fz - 0.85);
    put(rbox(0.012, 0.014, 0.16), alu, sg * (wcm - 0.09), dy - 0.16, fz - 0.8);
    put(new THREE.TorusGeometry(0.085, 0.008, 8, 28), alu, sg * (wcm - 0.045), dy - 0.36, fz - 0.55, 0, Math.PI / 2);
    for (let i = 0; i < 7; i++) put(new THREE.BoxGeometry(0.3, 0.004, 0.004), glow, sg * I.seatX, 0.45 + i * 0.05, I.seatZ - 0.31 - i * 0.011);
  }
  // wheel: thumb controls, paddles, centre badge
  const w = car.interior.wheelRim;
  for (const sg of [-1, 1]) {
    put(rbox(0.06, 0.05, 0.02), G.gloss, sg * 0.098, 0.004, -0.012, 0, 0, 0, w);
    for (let i = 0; i < 4; i++) put(rbox(0.012, 0.012, 0.008), alu, sg * (0.084 + (i % 2) * 0.026), -0.01 + (i > 1) * 0.026, -0.024, 0, 0, 0, w);
    put(rbox(0.028, 0.085, 0.012), brand === 'mclaren' || brand === 'lambo' ? carbon : alu, sg * 0.135, 0.02, 0.04, 0, 0, sg * -0.15, w);
    put(new THREE.TorusGeometry(0.17, 0.0235, 10, 14, 0.7), leather, 0, 0, 0, 0, 0, sg > 0 ? -0.35 : Math.PI - 0.35, w);
  }
  const emblem = canvasTex(128, 64, x => { x.clearRect(0, 0, 128, 64); x.fillStyle = '#d7dbe0'; x.font = 'italic bold 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText({ m: 'M', amg: 'AMG', gr: 'GR', vette: 'C8', mclaren: 'MCL', lambo: 'LP' }[brand] || S.hub || '', 64, 34); }, { repeat: false });
  put(new THREE.PlaneGeometry(0.08, 0.04), new THREE.MeshBasicMaterial({ map: emblem, transparent: true }), 0, 0, -0.028, 0, Math.PI, 0, w);
  // leather grain over the padded surfaces, a rounded hood over the instruments
  const grainTex = canvasTex(256, 256, (x, tw, th) => { x.fillStyle = '#808080'; x.fillRect(0, 0, tw, th); const r = localRand(77); for (let i = 0; i < 9000; i++) { const v = 70 + r() * 120 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(r() * tw, r() * th, 0.6 + r() * 1.4, 0, TAU); x.fill(); } });
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping; grainTex.repeat.set(5, 3); grainTex.encoding = THREE.LinearEncoding;
  for (const m of [leather, soft]) { m.bumpMap = grainTex; m.bumpScale = 0.0025; m.roughnessMap = null; }
  put(new THREE.CylinderGeometry(0.115, 0.115, 0.4, 28, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.55, 1), new THREE.MeshStandardMaterial({ color: C(0x141418), roughness: 0.55, bumpMap: grainTex, bumpScale: 0.002, side: THREE.DoubleSide }), I.wheel[0], I.wheel[1] + 0.12, I.wheel[2] + 0.17);
  // driver: gloved hands at nine and three, jacket sleeves down to the lap
  const glove = new THREE.MeshStandardMaterial({ color: C(0x14141a), roughness: 0.42, bumpMap: grainTex, bumpScale: 0.0015 }), cloth = new THREE.MeshStandardMaterial({ color: C(0x26344a), roughness: 0.9, bumpMap: grainTex, bumpScale: 0.004 });
  const limb = (pts, r, mat, parent) => { const m = new THREE.Mesh(tube(pts, r, 14), mat); parent.add(m); for (const p of [pts[0], pts[pts.length - 1]]) put(new THREE.SphereGeometry(r, 12, 10), mat, p[0], p[1], p[2], 0, 0, 0, parent); };
  for (const sg of [-1, 1]) {
    const hand = car.interior.wheelRim, hx = sg * 0.168;
    put(new THREE.SphereGeometry(0.034, 16, 12).scale(0.85, 1.25, 0.8), glove, hx + sg * 0.012, 0.025, -0.022, 0, 0, sg * 0.25, hand);
    for (let f = 0; f < 4; f++) { const y = 0.052 - f * 0.019; limb([[hx + sg * 0.022, y, -0.026], [hx + sg * 0.006, y, 0.028], [hx - sg * 0.022, y - 0.004, 0.022]], 0.0092, glove, hand); }
    limb([[hx + sg * 0.004, 0.045, -0.036], [hx - sg * 0.024, 0.062, -0.026], [hx - sg * 0.036, 0.07, -0.002]], 0.0105, glove, hand);
    limb([[hx + sg * 0.014, 0, -0.035], [hx + sg * 0.028, -0.035, -0.075]], 0.028, glove, hand);
    const wx = I.wheel[0] + hx + sg * 0.03, wy = I.wheel[1] - 0.012, wz = I.wheel[2] - 0.045;
    limb([[wx, wy, wz], [wx + sg * 0.07, wy - 0.13, wz - 0.14], [wx + sg * 0.09, wy - 0.24, wz - 0.3]], 0.044, cloth, g);
  }
  // first person only: header, visors and A pillars framing the windscreen
  const top = car.interior.mirrorAssembly, ry = S.eye[1] + 0.34, hz = S.eye[2] + 0.5, pw = cb.wc(fz) * 0.99;
  put(rbox(wcm * 2.1, 0.09, 0.1), soft, 0, ry, hz, 0, 0, 0, top);
  for (const x of [-0.36, 0.36]) put(rbox(0.36, 0.014, 0.12), soft, x, ry - 0.055, hz - 0.03, 0.2, 0, 0, top);
  for (const sg of [-1, 1]) top.add(new THREE.Mesh(tube([[sg * pw, S.y1(fz) - 0.03, fz], [sg * (pw * 0.93), (S.y1(fz) + ry) / 2 + 0.04, (fz + hz) / 2], [sg * wcm * 1.02, ry, hz]], 0.035, 12), soft));
}

// ---------- the line-up ----------
CAR_SPECS.splice(CAR_SPECS.findIndex(s => s.id === 'm4'), 1); // replaced by the detailed M4 below
(() => {
  const bmwPaint = [paint('Isle of Man Green', 0x1a5d3e), paint('Sao Paulo Yellow', 0xf1d200), paint('Portimao Blue', 0x1c4f9c), paint('Frozen Black', 0x141518)];
  const amgPaint = [paint('Selenite Grey', 0x54585e), paint('Spectral Blue', 0x14336b), paint('Jupiter Red', 0x8e0f18), paint('Polar White', 0xe8e9ea)];
  const quad = (y, x) => [[-x - 0.07, y, 0.05], [-x + 0.06, y, 0.05], [x - 0.06, y, 0.05], [x + 0.07, y, 0.05]];
  const L = [
    { id: 'gr86', name: 'Toyota GR86', brand: 'gr', tag: '2.4L flat-four  |  RWD  |  228 hp', len: 4.265, wb: 2.575, width: 1.775, h: 1.31, zB: 0.68, zA: -1.42, peak: -0.35, belt: 0.9, cowl: 0.91, hoodY: 0.82, nose: 0.69, tail: 0.98, face: 'gr86', tailStyle: 'gr86', lip: 'paint', badge: 'GR86', r: 0.33, tw: [0.22, 0.22], accent: 0xd01820,
      exhaust: [[-0.55, 0.34, 0.058], [0.55, 0.34, 0.058]], paints: [paint('Track Red', 0xb80f1a), paint('Halo White', 0xecedee), paint('Trueno Blue', 0x1f56b0), paint('Raven Black', 0x0d0e10)], phys: { mass: 1280, kw: 170, tq: 250, redline: 7500, mu: 1.36, topKmh: 226, g1: 58, gears: 6, cyl: 2, turbo: 0, wf: 0.53 }, cluster: 'rpm' },
    { id: 'm2', name: 'BMW M2', brand: 'm', tag: '3.0L I6 twin-turbo  |  RWD  |  453 hp', len: 4.575, wb: 2.747, width: 1.887, h: 1.40, zB: 0.74, zA: -1.45, peak: -0.35, belt: 0.99, cowl: 1.0, hoodY: 0.93, nose: 0.82, tail: 1.06, face: 'kidney', faceOpt: { squat: true, black: true }, tailStyle: 'bmw', lip: 'carbon', badge: 'M2', vents: true,
      exhaust: quad(0.36, 0.55), paints: [paint('Zandvoort Blue', 0x6fa8d0), paint('Toronto Red', 0xb40d1f), paint('Black Sapphire', 0x101216), paint('Alpine White', 0xe9eaec)], phys: { mass: 1725, kw: 338, tq: 550, mu: 1.45, topKmh: 285, g1: 64 }, cluster: 'rpm' },
    { id: 'm340i', name: 'BMW M340i', brand: 'm', tag: '3.0L I6 turbo  |  AWD  |  382 hp', len: 4.71, wb: 2.851, width: 1.827, h: 1.44, zB: 0.82, zA: -1.62, peak: -0.4, belt: 0.99, cowl: 1.0, hoodY: 0.9, nose: 0.76, tail: 1.08, face: 'kidney', faceOpt: {}, tailStyle: 'bmw', lip: 'paint', badge: 'M340i', rimDark: false, spokes: { n: 5, sw: 0.05, fork: true }, caliper: 0x1c4fb0,
      exhaust: [[-0.6, 0.35, 0.09, 0.052], [0.6, 0.35, 0.09, 0.052]], paints: [paint('Portimao Blue', 0x1c4f9c), paint('Mineral White', 0xdfe0dc), paint('Dravit Grey', 0x4a4845), paint('Sunset Orange', 0xc8501a)], phys: { mass: 1745, kw: 285, tq: 500, awd: true, mu: 1.4, topKmh: 250, g1: 63 }, cluster: 'rpm' },
    { id: 'm3', name: 'BMW M3 Competition', brand: 'm', tag: '3.0L I6 twin-turbo  |  AWD  |  503 hp', len: 4.79, wb: 2.857, width: 1.903, h: 1.43, zB: 0.82, zA: -1.62, peak: -0.4, belt: 0.99, cowl: 1.0, hoodY: 0.93, nose: 0.82, tail: 1.09, face: 'kidney', faceOpt: { tall: true, black: true }, tailStyle: 'bmw', lip: 'carbon', badge: 'M3', vents: true,
      exhaust: quad(0.36, 0.56), paints: bmwPaint, phys: { mass: 1780, kw: 375, tq: 650, awd: true, mu: 1.47, topKmh: 290, g1: 65 }, cluster: 'rpm' },
    { id: 'm4', name: 'BMW M4 Competition', brand: 'm', tag: '3.0L I6 twin-turbo  |  RWD  |  503 hp', len: 4.79, wb: 2.857, width: 1.887, h: 1.39, zB: 0.76, zA: -1.62, peak: -0.4, belt: 0.98, cowl: 0.99, hoodY: 0.92, nose: 0.81, tail: 1.06, face: 'kidney', faceOpt: { tall: true, black: true }, tailStyle: 'bmw', lip: 'carbon', badge: 'M4', vents: true,
      exhaust: quad(0.36, 0.56), paints: bmwPaint, phys: { mass: 1725, kw: 375, tq: 650, mu: 1.45, topKmh: 290, g1: 66 }, cluster: 'rpm' },
    { id: 'm5', name: 'BMW M5', brand: 'm', tag: '4.4L V8 hybrid  |  AWD  |  717 hp', len: 5.096, wb: 3.006, width: 1.97, h: 1.51, zB: 0.92, zA: -1.75, peak: -0.4, belt: 1.03, cowl: 1.04, hoodY: 0.96, nose: 0.84, tail: 1.12, face: 'kidney', faceOpt: { black: true }, tailStyle: 'bmw', lip: 'carbon', badge: 'M5', vents: true, r: 0.36, tw: [0.285, 0.295],
      exhaust: quad(0.38, 0.6), paints: bmwPaint, phys: { mass: 2435, kw: 535, tq: 1000, awd: true, mu: 1.5, topKmh: 305, g1: 70, cyl: 4 }, cluster: 'rpm' },
    { id: 'm8', name: 'BMW M8 Competition', brand: 'm', tag: '4.4L V8 twin-turbo  |  AWD  |  617 hp', len: 4.867, wb: 2.827, width: 1.907, h: 1.36, zB: 0.72, zA: -1.6, peak: -0.45, belt: 0.95, cowl: 0.95, hoodY: 0.87, nose: 0.73, tail: 1.03, face: 'kidney', faceOpt: { black: true }, tailStyle: 'bmw', lip: 'carbon', badge: 'M8', tw: [0.275, 0.285], r: 0.355,
      exhaust: quad(0.36, 0.56), paints: bmwPaint, phys: { mass: 1885, kw: 460, tq: 750, awd: true, mu: 1.5, topKmh: 305, g1: 70, cyl: 4 }, cluster: 'rpm' },
    { id: 'c43', name: 'Mercedes-AMG C43 Coupe', brand: 'amg', tag: '3.0L V6 biturbo  |  AWD  |  385 hp', len: 4.69, wb: 2.84, width: 1.81, h: 1.40, zB: 0.8, zA: -1.6, peak: -0.4, belt: 0.95, cowl: 0.96, hoodY: 0.87, nose: 0.73, tail: 1.03, face: 'amg', tailStyle: 'amg', lip: 'paint', badge: 'C43', rimDark: false, spokes: { n: 5, sw: 0.045, fork: true }, caliper: 0xc0c4c8,
      exhaust: [[-0.56, 0.34, 0.085, 0.048], [0.56, 0.34, 0.085, 0.048]], paints: amgPaint, phys: { mass: 1735, kw: 287, tq: 520, awd: true, mu: 1.42, topKmh: 250, g1: 63, gears: 9 }, accent: 0xd01820 },
    { id: 'c63', name: 'Mercedes-AMG C63 S Coupe', brand: 'amg', tag: '4.0L V8 biturbo  |  RWD  |  503 hp', len: 4.75, wb: 2.84, width: 1.877, h: 1.40, zB: 0.76, zA: -1.62, peak: -0.42, belt: 0.95, cowl: 0.96, hoodY: 0.89, nose: 0.76, tail: 1.04, face: 'amg', tailStyle: 'amg', lip: 'carbon', badge: 'C63 S', vents: true, tw: [0.265, 0.29],
      exhaust: quad(0.35, 0.55), paints: amgPaint, phys: { mass: 1840, kw: 375, tq: 700, mu: 1.45, topKmh: 290, g1: 66, gears: 9, cyl: 4 }, accent: 0xd01820 },
    { id: 'e53', name: 'Mercedes-AMG E53 Coupe', brand: 'amg', tag: '3.0L I6 hybrid  |  AWD  |  429 hp', len: 4.83, wb: 2.873, width: 1.86, h: 1.43, zB: 0.82, zA: -1.68, peak: -0.4, belt: 0.97, cowl: 0.98, hoodY: 0.88, nose: 0.73, tail: 1.04, face: 'amg', tailStyle: 'amg', badge: 'E53', rimDark: false, spokes: { n: 10, sw: 0.026 },
      exhaust: [[-0.58, 0.34, 0.085, 0.048], [0.58, 0.34, 0.085, 0.048]], paints: amgPaint, phys: { mass: 1970, kw: 320, tq: 520, awd: true, mu: 1.38, topKmh: 270, g1: 64, gears: 9 }, accent: 0xd01820 },
    { id: 'amggt', name: 'Mercedes-AMG GT R', brand: 'amg', tag: '4.0L V8 biturbo  |  RWD  |  577 hp', len: 4.55, wb: 2.63, width: 1.99, h: 1.28, zB: 0.34, zA: -1.52, peak: -0.68, belt: 0.91, cowl: 0.92, hoodY: 0.87, nose: 0.69, tail: 0.98, face: 'amg', tailStyle: 'amg', badge: 'GT R', vents: true, tw: [0.275, 0.325], wing: { w: 1.6, h: 0.22, chord: 0.3 },
      exhaust: [[-0.62, 0.36, 0.06], [-0.1, 0.34, 0.075, 0.05], [0.1, 0.34, 0.075, 0.05], [0.62, 0.36, 0.06]], paints: [paint('Green Hell Magno', 0x3f8a1e), paint('Selenite Grey', 0x54585e), paint('Solarbeam Yellow', 0xf0c000), paint('Obsidian Black', 0x0b0c0e)], phys: { mass: 1630, kw: 430, tq: 700, mu: 1.62, topKmh: 318, g1: 76, gears: 7, cyl: 4, down: 1.4 }, accent: 0xe0b000 },
    { id: 'c8', name: 'Chevrolet Corvette C8', brand: 'vette', mid: true, tag: '6.2L V8  |  mid-engine RWD  |  495 hp', len: 4.63, wb: 2.723, width: 1.933, h: 1.235, zB: 0.86, zA: -0.98, peak: -0.12, belt: 0.86, cowl: 0.85, hoodY: 0.73, nose: 0.55, tail: 0.99, face: 'vette', tailStyle: 'vette', lip: 'paint', badge: 'STINGRAY', tw: [0.245, 0.305],
      exhaust: [[-0.62, 0.36, 0.085, 0.052], [-0.43, 0.36, 0.085, 0.052], [0.43, 0.36, 0.085, 0.052], [0.62, 0.36, 0.085, 0.052]], paints: [paint('Torch Red', 0xc00a14), paint('Accelerate Yellow', 0xf2c400), paint('Rapid Blue', 0x0a78c8), paint('Arctic White', 0xe9eaec)], phys: { mass: 1655, kw: 369, tq: 637, redline: 6600, mu: 1.55, topKmh: 312, g1: 74, cyl: 4, turbo: 0 }, accent: 0xd01820 },
    { id: '720s', name: 'McLaren 720S', brand: 'mclaren', mid: true, tag: '4.0L V8 twin-turbo  |  RWD  |  710 hp', len: 4.543, wb: 2.67, width: 1.93, h: 1.196, zB: 0.96, zA: -0.98, peak: -0.02, belt: 0.82, cowl: 0.81, hoodY: 0.69, nose: 0.51, tail: 0.95, face: 'mclaren', tailStyle: 'mclaren', lip: 'paint', badge: '720S', tw: [0.245, 0.305], rimDark: true, caliper: 0xff7a00, accent: 0xff7a00,
      exhaust: [[-0.2, 0.68, 0.075], [0.2, 0.68, 0.075]], paints: [paint('Papaya Spark', 0xff7a00), paint('Burton Blue', 0x0c6fb0), paint('Silica White', 0xe6e7e8), paint('Onyx Black', 0x0c0d0f)], phys: { mass: 1420, kw: 530, tq: 770, redline: 8500, mu: 1.68, topKmh: 341, g1: 82, gears: 7, cyl: 4, down: 1.6, brake: 1.6 } },
    { id: '765lt', name: 'McLaren 765LT', brand: 'mclaren', mid: true, tag: '4.0L V8 twin-turbo  |  RWD  |  755 hp  |  long tail', len: 4.6, wb: 2.67, width: 1.93, h: 1.19, zB: 0.96, zA: -0.98, peak: -0.02, belt: 0.82, cowl: 0.81, hoodY: 0.69, nose: 0.5, tail: 0.97, face: 'mclaren', tailStyle: 'mclaren', badge: '765LT', tw: [0.245, 0.305], wing: { w: 1.56, h: 0.13, chord: 0.34, paint: true }, caliper: 0xffd000, accent: 0xff7a00,
      exhaust: [[-0.3, 0.68, 0.056], [-0.1, 0.68, 0.056], [0.1, 0.68, 0.056], [0.3, 0.68, 0.056]], paints: [paint('Ambit Blue', 0x14285a), paint('Volcano Red', 0x9a1016), paint('Smoked White', 0xd8d9da), paint('Volcano Yellow', 0xf0b800)], phys: { mass: 1339, kw: 563, tq: 800, redline: 8500, mu: 1.75, topKmh: 330, g1: 86, gears: 7, cyl: 4, down: 2.2, brake: 1.7 } },
    { id: 'artura', name: 'McLaren Artura', brand: 'mclaren', mid: true, tag: '3.0L V6 hybrid  |  RWD  |  671 hp', len: 4.539, wb: 2.64, width: 1.913, h: 1.193, zB: 0.94, zA: -0.98, peak: -0.02, belt: 0.82, cowl: 0.81, hoodY: 0.69, nose: 0.52, tail: 0.96, face: 'mclaren', tailStyle: 'mclaren', lip: 'carbon', badge: 'ARTURA', tw: [0.235, 0.295], accent: 0xff7a00,
      exhaust: [[-0.17, 0.7, 0.07], [0.17, 0.7, 0.07]], paints: [paint('Flux Green', 0x8fd01a), paint('Aurora Blue', 0x10408a), paint('Ember Orange', 0xe85a0a), paint('Ice Silver', 0xb8bcc2)], phys: { mass: 1498, kw: 500, tq: 720, redline: 8500, mu: 1.66, topKmh: 330, g1: 82, cyl: 3, down: 1.4, brake: 1.6 } },
    { id: 'huracan', name: 'Lamborghini Huracán EVO', brand: 'lambo', mid: true, tag: '5.2L V10  |  AWD  |  630 hp', len: 4.52, wb: 2.62, width: 1.933, h: 1.165, zB: 1.0, zA: -1.08, peak: -0.05, belt: 0.83, cowl: 0.82, hoodY: 0.68, nose: 0.5, tail: 0.96, face: 'huracan', tailStyle: 'huracan', lip: 'carbon', badge: 'HURACÁN', tw: [0.245, 0.305], caliper: 0xffd000, accent: 0xff6a00, spokes: { n: 5, sw: 0.07 },
      exhaust: [[-0.19, 0.55, 0.078], [0.19, 0.55, 0.078]], paints: [paint('Arancio Xanto', 0xff6a00), paint('Verde Selvans', 0x2f9a1a), paint('Giallo Inti', 0xf4c400), paint('Blu Astraeus', 0x14307a)], phys: { mass: 1542, kw: 470, tq: 600, redline: 8500, awd: true, mu: 1.68, topKmh: 325, g1: 84, gears: 7, cyl: 5, turbo: 0, down: 1.3, brake: 1.6 } },
    { id: 'sto', name: 'Lamborghini Huracán STO', brand: 'lambo', mid: true, tag: '5.2L V10  |  RWD  |  630 hp  |  track special', len: 4.55, wb: 2.62, width: 1.945, h: 1.17, zB: 1.0, zA: -1.08, peak: -0.05, belt: 0.83, cowl: 0.82, hoodY: 0.68, nose: 0.5, tail: 0.98, face: 'huracan', faceOpt: { blade: true }, tailStyle: 'huracan', badge: 'STO', tw: [0.245, 0.305], caliper: 0xd0141c, accent: 0xff6a00, spokes: { n: 5, sw: 0.035, fork: true }, wing: { w: 1.66, h: 0.27, chord: 0.34 },
      exhaust: [[-0.19, 0.55, 0.078], [0.19, 0.55, 0.078]], paints: [paint('Blu Laufey', 0x2a8ae0), paint('Arancio California', 0xff5a00), paint('Nero Noctis', 0x0b0c0e), paint('Bianco Asopo', 0xe8e9e6)], phys: { mass: 1340, kw: 470, tq: 565, redline: 8500, mu: 1.78, topKmh: 310, g1: 86, gears: 7, cyl: 5, turbo: 0, down: 2.4, brake: 1.75 } },
  ];
  const tips = (y, x, r) => [[-x, y, r], [x, y, r]];
  L.push(
    { id: 'chiron', name: 'Bugatti Chiron', brand: 'm', cluster: 'bugatti', mid: true, tag: '8.0L W16 quad-turbo  |  AWD  |  1,500 hp', len: 4.544, wb: 2.711, width: 2.038, h: 1.212, zB: 0.86, zA: -1.3, peak: -0.1, belt: 0.87, cowl: 0.86, hoodY: 0.75, nose: 0.6, tail: 0.97, face: 'bugatti', tailStyle: 'bar', lip: 'paint', badge: 'CHIRON', tw: [0.285, 0.355], r: 0.36, rimDark: false, spokes: { n: 10, sw: 0.034 }, caliper: 0x1c4fb0,
      exhaust: [[-0.16, 0.42, 0.09, 0.055], [0.16, 0.42, 0.09, 0.055]], paints: [paint('Bugatti Blue', 0x0a2c8c), paint('Italian Red', 0xa10c10), paint('Pearl White', 0xe6e8ea), paint('Nocturne Black', 0x101114)], phys: { mass: 1996, kw: 1177, tq: 1600, redline: 6700, idle: 900, awd: true, wf: 0.43, down: 1.5, mu: 1.62, brake: 1.5, topKmh: 420, g1: 78, gears: 7, cyl: 8 } },
    { id: 'lambo', name: 'Lamborghini Aventador SVJ', brand: 'lambo', mid: true, tag: '6.5L V12  |  AWD  |  759 hp', len: 4.94, wb: 2.7, width: 2.098, h: 1.14, zB: 1.02, zA: -1.3, peak: -0.1, belt: 0.82, cowl: 0.8, hoodY: 0.66, nose: 0.48, tail: 0.97, face: 'huracan', faceOpt: { blade: true }, tailStyle: 'huracan', badge: 'SVJ', tw: [0.255, 0.355], r: 0.36, caliper: 0xffd000, accent: 0xff6a00, spokes: { n: 5, sw: 0.075 }, wing: { w: 1.72, h: 0.25, chord: 0.4 },
      exhaust: [[-0.16, 0.68, 0.085], [0.16, 0.68, 0.085]], paints: [paint('Arancio Argos', 0xff6a00), paint('Verde Mantis', 0x58b000), paint('Giallo Orion', 0xf2c200), paint('Grigio Titans', 0x55575c)], phys: { mass: 1770, kw: 566, tq: 720, redline: 8700, idle: 1000, awd: true, wf: 0.43, down: 1.8, mu: 1.66, brake: 1.55, topKmh: 352, g1: 80, gears: 7, cyl: 6, turbo: 0 } },
    { id: 'drift', name: 'Kaze Drift S', brand: 'gr', tag: '2.0L I4 turbo  |  RWD  |  310 hp  |  light and tail-happy', len: 4.3, wb: 2.52, width: 1.8, h: 1.29, zB: 0.7, zA: -1.4, peak: -0.35, belt: 0.89, cowl: 0.9, hoodY: 0.8, nose: 0.66, tail: 0.97, face: 'gr86', tailStyle: 'triple', badge: 'KAZE', r: 0.33, vents: true, wing: { w: 1.6, h: 0.24, chord: 0.3 },
      exhaust: [[0.5, 0.36, 0.08]], paints: [paint('Pearl White', 0xe8eaee), paint('Midnight Purple', 0x3a1566), paint('Acid Green', 0x7dd321), paint('Sunrise Orange', 0xff7a1a)], phys: { mass: 1240, kw: 230, tq: 420, redline: 7600, mu: 1.32, topKmh: 255, g1: 60, gears: 6, cyl: 2, wf: 0.54, down: 0.2 }, caliper: 0xffd000 },
    { id: 'muscle', name: 'Stallion GT V8', brand: 'gr', tag: '6.2L V8  |  RWD  |  650 hp  |  raw muscle', len: 5.02, wb: 2.95, width: 1.96, h: 1.38, zB: 0.55, zA: -1.6, peak: -0.55, belt: 0.99, cowl: 1.0, hoodY: 0.95, nose: 0.83, tail: 1.07, face: 'muscle', tailStyle: 'triple', badge: 'GT V8', lip: 'paint', tw: [0.275, 0.315], r: 0.36, spokes: { n: 5, sw: 0.07 }, rimDark: false,
      exhaust: tips(0.36, 0.56, 0.085), paints: [paint('Highway Blue', 0x1b4fd0), paint('Race Red', 0xd0161a), paint('Daytona Black', 0x0c0c0e), paint('Bumblebee', 0xffc400)], phys: { mass: 1830, kw: 480, tq: 880, redline: 6600, turbo: 0, cyl: 4, mu: 1.36, topKmh: 320, g1: 74, gears: 6, down: 0.4, brake: 1.3 } },
    { id: 'vortex', name: 'Vortex Zero', brand: 'mclaren', mid: true, tag: 'Twin-motor hybrid  |  AWD  |  920 hp  |  ferocious launch', len: 4.55, wb: 2.68, width: 1.96, h: 1.13, zB: 1.0, zA: -1.05, peak: 0, belt: 0.8, cowl: 0.79, hoodY: 0.66, nose: 0.48, tail: 0.94, face: 'mclaren', tailStyle: 'bar', badge: 'VORTEX', tw: [0.255, 0.335], wing: { w: 1.5, h: 0.17, chord: 0.3 }, accent: 0x00bcd4,
      exhaust: [[0, 0.68, 0.1, 0.06]], paints: [paint('Plasma Cyan', 0x00bcd4), paint('Magma', 0xe0341a), paint('Titanium', 0x8a8f98), paint('Violet Flux', 0x7a30e0)], phys: { mass: 1650, kw: 686, tq: 1100, redline: 9000, awd: true, cyl: 4, mu: 1.72, topKmh: 360, g1: 90, gears: 8, down: 2.0, brake: 1.65 }, caliper: 0x00e5ff },
    { id: 'phantom', name: 'Phantom Hyper GT', brand: 'm', cluster: 'bugatti', mid: true, tag: '8.0L W16  |  AWD  |  1,600 hp  |  long-legged top speed', len: 4.9, wb: 2.78, width: 2.02, h: 1.2, zB: 0.88, zA: -1.42, peak: -0.15, belt: 0.86, cowl: 0.85, hoodY: 0.72, nose: 0.55, tail: 0.95, face: 'vette', tailStyle: 'bar', badge: 'PHANTOM', lip: 'carbon', tw: [0.285, 0.355], r: 0.36,
      exhaust: [[-0.45, 0.36, 0.1, 0.055], [-0.2, 0.36, 0.1, 0.055], [0.2, 0.36, 0.1, 0.055], [0.45, 0.36, 0.1, 0.055]], paints: [paint('Stealth Black', 0x0a0a0c), paint('Gold Dust', 0xc9a34a), paint('Ghost Silver', 0xb5b9c2), paint('Crimson', 0x8a0c1e)], phys: { mass: 2020, kw: 1230, tq: 1650, redline: 6700, awd: true, mu: 1.62, topKmh: 440, g1: 80, gears: 7, cyl: 8, down: 1.6, brake: 1.5 }, caliper: 0xffb000 },
  );
  for (const o of L) { const spec = roadCar(o), i = CAR_SPECS.findIndex(s => s.id === o.id); if (i < 0) CAR_SPECS.push(spec); else CAR_SPECS[i] = spec; }
})();
