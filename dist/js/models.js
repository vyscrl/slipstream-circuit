'use strict';
// ---------- hard-surface hover vehicles: faceted lofts, bevelled parts, hero car and traffic fleet ----------

// merge geometries to non-indexed position/normal with box-projected uv
function mergeSurf(list, uvScale = 0.5) {
  const gs = list.map(g => (g.index ? g.toNonIndexed() : g)); let n = 0; gs.forEach(g => { n += g.attributes.position.count; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ax = Math.abs(N[i * 3]), ay = Math.abs(N[i * 3 + 1]), az = Math.abs(N[i * 3 + 2]);
    const uv = ax > ay && ax > az ? [z, y] : ay > az ? [x, z] : [x, y];
    U[i * 2] = uv[0] * uvScale; U[i * 2 + 1] = uv[1] * uvScale;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return out;
}

// stations: [z, halfWidth, yBottom, yShoulder, yTop, topFraction] -> closed hull with crisp bevel facets
function loftHull(st, cx = 0) {
  const ring = ([z, w, yb, ys, yt, tf = 0.55]) => {
    const h = [[0, yb], [w * 0.8, yb], [w * 0.97, yb + (ys - yb) * 0.22], [w, ys - (ys - yb) * 0.2], [w * 0.92, ys], [w * tf, yt], [0, yt + 0.012]];
    return h.concat(h.slice(1, -1).reverse().map(p => [-p[0], p[1]])).map(p => [p[0] + cx, p[1], z]);
  };
  const R = st.map(ring), pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c), n = R[0].length;
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < n; k++) { const a = R[i][k], b = R[i][(k + 1) % n], c = R[i + 1][(k + 1) % n], d = R[i + 1][k]; tri(a, b, c); tri(a, c, d); }
  for (let k = 1; k < n - 1; k++) { tri(R[0][0], R[0][k + 1], R[0][k]); const e = R[R.length - 1]; tri(e[0], e[k], e[k + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function rbox(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { // box with rounded, light-catching edges
  const r = Math.min(w, h, d) * 0.22, s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
  s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.quadraticCurveTo(a + r, -b - r, a + r, -b); s.lineTo(a + r, b); s.quadraticCurveTo(a + r, b + r, a, b + r); s.lineTo(-a, b + r); s.quadraticCurveTo(-a - r, b + r, -a - r, b); s.lineTo(-a - r, -b); s.quadraticCurveTo(-a - r, -b - r, -a, -b - r);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelSize: r * 0.5, bevelThickness: r, bevelSegments: 1, curveSegments: 2, bevelOffset: -r * 0.5 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  return g.translate(x, y, z);
}
const cylZ = (r1, r2, len, x, y, z, seg = 20, open = false) => new THREE.CylinderGeometry(r1, r2, len, seg, 1, open).rotateX(Math.PI / 2).translate(x, y, z);
const cylY = (r1, r2, len, x, y, z, seg = 12) => new THREE.CylinderGeometry(r1, r2, len, seg).translate(x, y, z);
const ringZ = (r, t, x, y, z) => new THREE.TorusGeometry(r, t, 8, 28).translate(x, y, z);
const ringY = (r, t, x, y, z) => new THREE.TorusGeometry(r, t, 8, 28).rotateX(Math.PI / 2).translate(x, y, z);
const tube = (pts, r, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], p[2]))), seg, r, 8, false);

// ---------- hero car ----------
function hoverKit(car) {
  const body = car.body;
  car.wheels.forEach(w => { w.root.visible = false; });
  body.children.forEach(o => { if (o !== car.interior.group) o.visible = false; });
  const P = [], D = [], S = [], G = [], C_ = [], RL = [], HL = []; // paint, dark, steel, glass, cyan glow, red lens, head lens

  P.push(loftHull([[-2.22, 0.86, 0.34, 0.76, 0.86, 0.7], [-1.95, 0.9, 0.27, 0.84, 0.95, 0.6], [-1.0, 0.84, 0.25, 0.82, 0.94], [0.3, 0.83, 0.25, 0.8, 0.93], [0.95, 0.85, 0.26, 0.766, 0.87]]));
  const hood = P.pop(); // everything behind this is hidden from the driver's seat
  const nose = loftHull([[0.95, 0.85, 0.26, 0.766, 0.87], [1.2, 0.87, 0.26, 0.74, 0.84], [2.0, 0.76, 0.3, 0.6, 0.67], [2.34, 0.55, 0.36, 0.48, 0.52]]);
  for (const k of [-1, 1]) {
    P.push(loftHull([[-2.3, 0.2, 0.42, 0.78, 0.86], [-2.05, 0.27, 0.26, 0.88, 1.0], [-1.35, 0.3, 0.24, 0.9, 1.04], [-0.75, 0.22, 0.3, 0.74, 0.84], [-0.55, 0.1, 0.36, 0.6, 0.66]], k * 0.88));
    P.push(loftHull([[0.75, 0.1, 0.36, 0.6, 0.66], [1.0, 0.22, 0.28, 0.76, 0.86], [1.55, 0.25, 0.28, 0.74, 0.84], [2.2, 0.13, 0.34, 0.52, 0.58]], k * 0.86));
    D.push(rbox(0.12, 0.2, 2.5, k * 0.93, 0.32, 0.02)); // side skirt
    S.push(tube([[k * 0.97, 0.45, -0.75], [k * 1.01, 0.43, 0.0], [k * 0.97, 0.47, 0.8]], 0.045));
    S.push(tube([[k * 0.93, 0.55, -0.7], [k * 0.98, 0.58, -0.1], [k * 0.9, 0.62, 0.75]], 0.022));
    C_.push(rbox(0.025, 0.028, 1.35, k * 0.992, 0.33, 0.02));
    for (let i = 0; i < 6; i++) D.push(rbox(0.03, 0.2, 0.05, k * 0.865, 0.66, -0.45 + i * 0.1, 0.45)); // intake louvres
    D.push(rbox(0.04, 0.3, 0.7, k * 0.835, 0.66, -0.2));
    for (let i = 0; i < 9; i++) S.push(cylY(0.014, 0.014, 0.02, k * 0.9, 1.045 - (i > 5 ? 0.02 : 0), -2.0 + i * 0.14, 8)); // fastener row
    D.push(rbox(0.34, 0.02, 0.62, k * 0.88, 1.038, -1.5)); for (let i = 0; i < 5; i++) S.push(rbox(0.28, 0.018, 0.035, k * 0.88, 1.056, -1.72 + i * 0.11));
    for (const z of [-1.55, 1.45]) { D.push(cylY(0.3, 0.34, 0.14, k * 0.82, 0.2, z, 24)); S.push(ringY(0.31, 0.03, k * 0.82, 0.14, z)); C_.push(ringY(0.2, 0.025, k * 0.82, 0.105, z)); C_.push(cylY(0.07, 0.07, 0.01, k * 0.82, 0.12, z)); }
    // flank hardware: black cladding, door seams, vents, coolant runs, latches
    D.push(rbox(0.05, 0.19, 1.5, k * 0.845, 0.44, 0.05), rbox(0.018, 0.34, 0.022, k * 0.845, 0.68, 0.55), rbox(0.018, 0.34, 0.022, k * 0.84, 0.68, -0.02), rbox(0.02, 0.022, 0.6, k * 0.842, 0.8, 0.27));
    S.push(rbox(0.035, 0.05, 0.16, k * 0.85, 0.7, 0.08), tube([[k * 0.87, 0.34, -0.7], [k * 0.9, 0.52, -0.35], [k * 0.89, 0.52, 0.3], [k * 0.87, 0.36, 0.72]], 0.018));
    for (const [cx, cz, cw, zs] of [[1.18, -1.65, 0.0, 5], [1.11, 1.45, 0.0, 4]]) { for (let i = 0; i < zs; i++) D.push(rbox(0.03, 0.26, 0.055, k * cx, 0.6, cz - 0.2 + i * 0.11, 0.35)); D.push(rbox(0.03, 0.03, 0.66, k * cx, 0.76, cz), rbox(0.03, 0.03, 0.66, k * cx, 0.44, cz)); }
    for (let i = 0; i < 12; i++) S.push(rbox(0.018, 0.018, 0.018, k * 0.875, 0.56, -0.68 + i * 0.125));
    // rear corner lamp clusters
    D.push(rbox(0.46, 0.22, 0.09, k * 0.76, 0.68, -2.31));
    for (let i = 0; i < 3; i++) RL.push(rbox(0.4, 0.028, 0.03, k * 0.76, 0.625 + i * 0.058, -2.362));
    // jets
    for (const [x, y, r] of [[0.34, 0.42, 0.2], [0.79, 0.4, 0.115]]) {
      S.push(cylZ(r, r * 1.12, 0.36, k * x, y, -2.33, 24, true), ringZ(r, r * 0.1, k * x, y, -2.51), ringZ(r * 1.1, r * 0.07, k * x, y, -2.3));
      D.push(cylZ(r * 0.92, r * 0.92, 0.02, k * x, y, -2.23)); C_.push(ringZ(r * 0.66, r * 0.075, k * x, y, -2.3)); C_.push(cylZ(r * 0.2, r * 0.2, 0.02, k * x, y, -2.29));
      for (let i = 0; i < 9; i++) { const a = TAU * i / 9; D.push(rbox(r * 0.62, 0.014, 0.05, k * x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, -2.34, 0, 0, a + 0.3)); }
      S.push(new THREE.ConeGeometry(r * 0.18, 0.14, 12).rotateX(-Math.PI / 2).translate(k * x, y, -2.34));
    }
    S.push(tube([[k * 0.2, 0.96, -1.95], [k * 0.34, 1.05, -1.5], [k * 0.3, 1.02, -0.95], [k * 0.42, 0.95, -0.6]], 0.035));
    D.push(tube([[k * 0.12, 0.96, -2.0], [k * 0.48, 1.02, -1.75], [k * 0.52, 0.98, -1.0]], 0.022));
    D.push(rbox(0.07, 0.34, 0.24, k * 0.66, 1.12, -1.98, -0.25)); // wing pylons
    D.push(rbox(0.05, 0.2, 0.5, k * 1.04, 1.3, -2.03));           // end plates
    HL.push(rbox(0.3, 0.05, 0.05, k * 0.45, 0.5, 2.34)); HL.push(rbox(0.16, 0.04, 0.05, k * 0.86, 0.5, 2.21));
    D.push(rbox(0.08, 0.07, 0.16, k * 0.93, 0.98, 0.72)); S.push(tube([[k * 0.82, 0.9, 0.7], [k * 0.92, 0.98, 0.72]], 0.015, 4)); // mirrors
  }
  P.push(rbox(2.06, 0.065, 0.4, 0, 1.33, -2.03, -0.1)); D.push(rbox(2.08, 0.022, 0.07, 0, 1.362, -2.22, -0.1));
  // tail: recessed panel, segmented light bar, vents, diffuser
  D.push(rbox(1.14, 0.3, 0.07, 0, 0.65, -2.23)); S.push(rbox(1.2, 0.03, 0.09, 0, 0.815, -2.23), rbox(1.2, 0.03, 0.09, 0, 0.485, -2.23));
  for (let i = 0; i < 22; i++) RL.push(rbox(0.03, 0.075, 0.03, -0.515 + i * 0.049, 0.73, -2.275));
  for (let i = 0; i < 17; i++) S.push(rbox(0.014, 0.11, 0.02, -0.4 + i * 0.05, 0.57, -2.268));
  D.push(rbox(1.5, 0.07, 0.34, 0, 0.23, -2.1, 0.22)); for (let i = 0; i < 7; i++) D.push(rbox(0.022, 0.18, 0.4, -0.6 + i * 0.2, 0.19, -2.12));
  // engine deck
  D.push(rbox(0.86, 0.09, 1.3, 0, 0.985, -1.38)); for (let i = 0; i < 11; i++) S.push(rbox(0.7, 0.028, 0.045, 0, 1.04, -1.92 + i * 0.11, 0.35));
  P.push(rbox(0.16, 0.09, 1.55, 0, 1.075, -1.3)); D.push(rbox(0.07, 0.03, 1.4, 0, 1.13, -1.3));
  for (const k of [-1, 1]) { S.push(cylZ(0.07, 0.07, 0.75, k * 0.2, 1.08, -1.15, 14)); for (let i = 0; i < 4; i++) D.push(ringZ(0.075, 0.012, k * 0.2, 1.08, -1.45 + i * 0.2)); D.push(rbox(0.16, 0.08, 0.2, k * 0.34, 1.05, -1.75)); }
  RL.push(rbox(0.05, 0.035, 0.22, 0, 1.155, -0.72));
  D.push(rbox(0.82, 0.03, 0.55, 0, 0.9, 1.35, 0.13)); for (let i = 0; i < 5; i++) S.push(rbox(0.6, 0.014, 0.03, 0, 0.93 - i * 0.012, 1.17 + i * 0.09, 0.13));
  D.push(cylY(0.007, 0.012, 0.8, -0.62, 1.4, -1.0, 5), cylY(0.005, 0.009, 0.55, -0.52, 1.28, -0.86, 5));
  // canopy and its frame
  G.push(loftHull([[-0.62, 0.5, 0.9, 0.99, 1.03, 0.6], [-0.3, 0.6, 0.9, 1.14, 1.32, 0.5], [0.25, 0.62, 0.9, 1.16, 1.36, 0.5], [0.98, 0.6, 0.86, 0.92, 0.95, 0.6]]));
  const frame = []; for (const k of [-1, 1]) frame.push(tube([[k * 0.31, 1.04, -0.63], [k * 0.31, 1.335, -0.3], [k * 0.32, 1.37, 0.25], [k * 0.37, 0.96, 0.98]], 0.022), tube([[k * 0.57, 0.98, -0.6], [k * 0.56, 1.15, -0.3], [k * 0.58, 1.17, 0.25], [k * 0.56, 0.93, 0.96]], 0.02));
  frame.push(rbox(0.7, 0.04, 0.05, 0, 1.372, 0.02), rbox(0.66, 0.04, 0.05, 0, 1.34, -0.3));

  P.push(nose);
  const std = o => new THREE.MeshStandardMaterial(o);
  const wear = canvasTex(1024, 1024, (x, w, h) => {
    const r = localRand(808); x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) blot(x, w, h, r() * w, r() * h, 12 + r() * 90, '70,48,28', 0.06 + r() * 0.2);
    for (let i = 0; i < 700; i++) { const px = r() * w, py = r() * h; x.strokeStyle = r() < 0.6 ? 'rgba(60,54,46,.55)' : 'rgba(255,255,255,.8)'; x.lineWidth = 0.5 + r() * 1.3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 3 + r() * 40, py + (r() - 0.5) * 8); x.stroke(); }
    for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(35,28,20,${0.2 + r() * 0.55})`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    streaks(x, w, h, r, 260, '45,30,18', 0.4);
    x.fillStyle = 'rgba(28,24,18,.85)'; for (const k of [130, 388, 640, 905]) { x.fillRect(k, 0, 3, h); x.fillRect(0, k + 40, w, 3); for (let j = 12; j < w; j += 46) { x.fillRect(k + 9, j, 5, 5); } }
  });
  const rough = photoTex('rust', 'rough', 1);
  const paint = new THREE.MeshPhysicalMaterial({ color: C(car.spec.paints[0].c), map: wear, roughnessMap: rough, roughness: 0.75, metalness: 0.45, clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 2.2, emissive: C(0x120c00) });
  const dark = std({ color: C(0x0f1113), roughness: 0.48, metalness: 0.75, roughnessMap: rough, envMapIntensity: 1.6 });
  const steel = std({ color: C(0x777b80), roughness: 0.42, metalness: 0.95, roughnessMap: rough, envMapIntensity: 1.8 });
  const glass = new THREE.MeshPhysicalMaterial({ color: C(0x05090c), roughness: 0.03, metalness: 0.3, clearcoat: 1, transparent: true, opacity: 0.8, envMapIntensity: 3.2 });
  const cyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 1.5, 2.1) });
  car.matTail.emissive = C(0xff1808); car.matHead.emissiveIntensity = 3;
  const kit = new THREE.Group(); body.add(kit);
  const add = (list, mat, scale) => { const m = new THREE.Mesh(mergeSurf(list, scale), mat); m.castShadow = m.receiveShadow = true; kit.add(m); return m; };
  add(P, paint, 0.42); add(D, dark, 0.8); add(S, steel, 1); add(C_, cyan); add(RL, car.matTail); add(HL, car.matHead);
  const canopy = new THREE.Group(); kit.add(canopy);
  canopy.add(new THREE.Mesh(mergeSurf([hood], 0.42), paint), new THREE.Mesh(mergeSurf(G), glass), new THREE.Mesh(mergeSurf(frame), dark));
  car.parts.cab = canopy; car.hoverShell = paint;

  const decal = (text, w, h, size, fg, bg, x, y, z, rx, ry, rz) => {
    const tex = canvasTex(256, Math.round(256 * h / w), (c, cw, ch) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, cw, ch); } c.fillStyle = fg; c.font = `bold ${size}px "Arial Narrow", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, cw / 2, ch / 2 + 3); const r = localRand(text.length * 97); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.8})`; c.fillRect(r() * cw, r() * ch, 1 + r() * 4, 1 + r() * 2); } }, { repeat: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: tex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); kit.add(m);
  };
  decal('MZ 1731', 0.36, 0.11, 58, '#111214', '#c9d3cc', 0, 0.55, -2.285, 0, Math.PI, 0);
  decal('07', 0.34, 0.3, 190, '#131210', null, 0.89, 1.047, -1.02, -Math.PI / 2, Math.PI, 0);
  decal('07', 0.3, 0.26, 190, '#131210', null, 0.62, 1.385, -2.03, -Math.PI / 2 - 0.1, Math.PI, 0);
  decal('LIR 2', 0.42, 0.14, 74, '#e9e5d8', '#1a1b1d', -0.88, 1.047, -1.02, -Math.PI / 2, Math.PI, 0);
  decal('NO STEP', 0.34, 0.09, 52, '#7a120c', null, -0.6, 1.385, -2.03, -Math.PI / 2 - 0.1, Math.PI, 0);
  for (const k of [-1, 1]) decal('////////', 0.5, 0.12, 100, '#111111', null, k * 1.152, 0.55, -1.4, 0, k * Math.PI / 2, 0);
}

// ---------- traffic fleet: one detailed hover model per traffic type ----------
// slots: 0 paint, 1 dark, 2 glass, 3 red lens, 4 head lens, 5 cyan, 6 warm light, 7 red strobe, 8 blue strobe, 9 side advert
function fleetModel(t, road) {
  const L = t.len / 2, w = t.wid / 2, P = [], D = [], G = [], RL = [], HL = [], C_ = [], WL = [], SA = [], SB = [], AD = [];
  const n = t.name;
  const lamps = (y, z0 = -L, z1 = L) => { for (const k of [-1, 1]) { RL.push(rbox(Math.min(0.34, w * 0.4), 0.11, 0.05, k * w * 0.68, y, z0 - 0.03)); HL.push(rbox(Math.min(0.3, w * 0.4), 0.07, 0.06, k * w * 0.45, y - 0.2, z1 + 0.01)); } };
  const pods = zs => { if (road) return; for (const k of [-1, 1]) for (const z of zs) { D.push(rbox(0.36, 0.34, Math.min(0.9, t.len * 0.2), k * w * 0.9, 0.42, z)); C_.push(ringY(0.19, 0.035, k * w * 0.9, 0.22, z)); } };
  const advert = (z0, z1, y0, y1, x) => { for (const k of [-1, 1]) AD.push(new THREE.PlaneGeometry(z1 - z0, y1 - y0).rotateY(k * Math.PI / 2).translate(k * x, (y0 + y1) / 2, (z0 + z1) / 2)); };
  const cab = (z0, z1, top) => { // lorry cab between z0 and z1
    P.push(loftHull([[z0, w * 0.96, 0.42, 1.5, top, 0.9], [z1 - 0.7, w * 0.96, 0.42, 1.5, top, 0.86], [z1, w * 0.9, 0.42, 1.35, 1.55, 0.8]]));
    G.push(loftHull([[z1 - 0.75, w * 0.88, 1.5, top - 0.55, top - 0.2, 0.8], [z1 - 0.12, w * 0.84, 1.45, 1.55, 1.62, 0.8]]));
    for (const k of [-1, 1]) { D.push(rbox(0.1, 0.5, 0.14, k * (w + 0.14), 1.9, z1 - 0.5)); WL.push(rbox(0.12, 0.05, 0.08, k * w * 0.7, top + 0.04, z1 - 0.8)); }
    D.push(rbox(t.wid * 0.9, 0.5, 0.16, 0, 0.66, z1 + 0.02));
  };
  const markers = (z0, z1, y) => { for (const k of [-1, 1]) for (let z = z0; z <= z1; z += 1.7) WL.push(rbox(0.04, 0.07, 0.16, k * (w + 0.01), y, z)); };

  if (road && ROAD_SHAPES[n]) {
    ROAD_SHAPES[n](t, { P, D, G, RL, HL, WL, AD, w, L });
  } else if (road && ROAD_BODIES[n]) {
    // Roof equipment is independent of the shared civilian body.
    if (n === 'taxi') {
      D.push(rbox(0.55, 0.045, 0.25, 0, 1.50, -0.12));
      WL.push(rbox(0.48, 0.14, 0.19, 0, 1.58, -0.12));
    } else if (n === 'police') {
      D.push(rbox(1.04, 0.065, 0.24, 0, 1.47, -0.12));
      SA.push(rbox(0.47, 0.088, 0.2, -0.25, 1.54, -0.12));
      SB.push(rbox(0.47, 0.088, 0.2, 0.25, 1.54, -0.12));
    }
  } else if (n === 'bike') {
    P.push(loftHull([[-L, 0.1, 0.55, 0.72, 0.85], [-0.5, 0.22, 0.4, 0.75, 0.9], [0.35, 0.26, 0.38, 0.85, 1.0], [L, 0.1, 0.5, 0.66, 0.72]]));
    D.push(rbox(0.3, 0.2, 1.1, 0, 0.42, 0), rbox(0.42, 0.62, 0.34, 0, 1.3, -0.18, 0.55), rbox(0.2, 0.55, 0.22, -0.2, 0.82, -0.3, -0.5), rbox(0.2, 0.55, 0.22, 0.2, 0.82, -0.3, -0.5), rbox(0.56, 0.12, 0.5, 0, 1.32, 0.18, 0.2), rbox(0.66, 0.05, 0.05, 0, 1.08, 0.5));
    G.push(new THREE.SphereGeometry(0.19, 12, 8).translate(0, 1.72, 0.04));
    for (const side of [-1, 1]) {
      D.push(rbox(0.045, 0.82, 0.055, side * 0.095, 0.68, 0.68, -0.32));
      D.push(rbox(0.045, 0.09, 0.68, side * 0.095, 0.355, -0.55, -0.15));
    }
    RL.push(rbox(0.14, 0.07, 0.05, 0, 0.82, -L - 0.01)); HL.push(rbox(0.12, 0.09, 0.05, 0, 0.66, L));
  } else if (n === 'semi' || n === 'boxtruck' || n === 'tanker') {
    const cabLen = n === 'boxtruck' ? 2.1 : 2.9, front = L - cabLen;
    cab(front + (n === 'boxtruck' ? 0 : 0.25), L, n === 'boxtruck' ? 2.5 : 3.0);
    D.push(rbox(t.wid * 0.7, 0.3, t.len - 0.5, 0, 0.62, -0.1));
    if (n === 'tanker') {
      const len = front + L - 0.2, mid = (front - L) / 2;
      P.push(cylZ(w * 0.95, w * 0.95, len, 0, 2.0, mid, 18));
      for (const k of [-1, 1]) P.push(new THREE.SphereGeometry(w * 0.95, 18, 6, 0, TAU, 0, Math.PI / 2).rotateX(k * Math.PI / 2).scale(1, 1, 0.35).translate(0, 2.0, mid + k * len / 2));
      for (let z = -L + 1.2; z < front - 0.6; z += 2.4) D.push(ringZ(w * 0.96, 0.05, 0, 2.0, z));
      D.push(rbox(0.5, 0.08, len * 0.8, 0, 3.22, mid));
    } else {
      const top = n === 'semi' ? 3.55 : 3.1;
      P.push(rbox(t.wid, top - 0.95, front + L - 0.2, 0, (top + 0.95) / 2, (front - L) / 2));
      advert(-L + 0.5, front - 0.5, 1.3, top - 0.35, w + 0.02);
      for (let z = -L + 0.1; z < front; z += 1.15) D.push(rbox(t.wid + 0.02, 0.04, 0.05, 0, top + 0.01, z));
      D.push(rbox(0.04, top - 1.2, 0.04, 0, (top + 1) / 2, -L - 0.02));
      for (const k of [-1, 1]) WL.push(rbox(0.16, 0.08, 0.05, k * w * 0.9, top - 0.12, -L - 0.02));
    }
    // Rear door latches, underride bar and corner reflectors read from chase view.
    D.push(rbox(t.wid * 0.91, 0.12, 0.13, 0, 0.38, -L));
    for (const side of [-1, 1]) {
      if (n !== 'tanker') {
        const x = w * 0.36 * side;
        D.push(cylY(0.027, 0.027, 1.87, x, 2.01, -L + 0.064, 8));
        D.push(rbox(0.24, 0.065, 0.075, x + side * 0.085, 1.27, -L + 0.035));
        for (let row = 0; row < 3; row++) D.push(rbox(0.21, 0.07, 0.064, w * side * 0.86, 1.24 + row * 0.72, -L + 0.076));
      }
      RL.push(rbox(0.37, 0.055, 0.03, side * w * 0.7, 0.38, -L - 0.07));
    }
    markers(-L + 0.4, front, 0.98);
    pods(n === 'boxtruck' ? [-L + 0.9, L - 1.0] : [-L + 0.8, -L + 2.1, front - 0.6, L - 1.0]);
    D.push(rbox(t.wid * 0.94, 0.3, 0.1, 0, 0.62, -L - 0.02)); lamps(0.92);
  } else if (n === 'bus') {
    P.push(loftHull([[-L, w * 0.94, 0.4, 2.7, 3.0, 0.82], [-L + 0.3, w, 0.34, 2.85, 3.18, 0.84], [L - 0.6, w, 0.34, 2.85, 3.18, 0.84], [L, w * 0.88, 0.42, 2.6, 2.85, 0.8]]));
    for (const k of [-1, 1]) { for (let z = -L + 0.8; z < L - 1.7; z += 1.35) G.push(rbox(0.04, 0.78, 1.12, k * (w - 0.005), 1.98, z + 0.56)); D.push(rbox(0.04, 1.9, 0.9, k * w, 1.45, L - 1.1), rbox(0.05, 0.14, t.len * 0.92, k * w, 1.32, 0)); }
    G.push(rbox(t.wid * 0.82, 1.2, 0.08, 0, 1.85, L - 0.02), rbox(t.wid * 0.7, 0.7, 0.08, 0, 2.05, -L - 0.01));
    WL.push(rbox(t.wid * 0.56, 0.2, 0.05, 0, 2.66, L + 0.01), rbox(t.wid * 0.4, 0.16, 0.05, 0, 2.66, -L - 0.02));
    D.push(rbox(t.wid * 0.6, 0.18, t.len * 0.35, 0, 3.26, -L * 0.3));
    for (let row = 0; row < 6; row++) D.push(rbox(t.wid * 0.54, 0.045, 0.045, 0, 0.64 + row * 0.11, -L - 0.022));
    for (const side of [-1, 1]) RL.push(rbox(0.1, 0.58, 0.055, side * w * 0.83, 1.18, -L - 0.012));
    lamps(1.05);
  } else {
    const box = n === 'van' || n === 'ambulance', bed = n === 'pickup', tall = n === 'suv' || n === 'hatch', low = n === 'sports' || n === 'coupe';
    const roof = n === 'ambulance' ? 2.45 : box ? 2.05 : tall ? 1.7 : n === 'sports' ? 1.18 : low ? 1.28 : 1.42;
    const deck = n === 'sports' ? 0.82 : 0.96;
    P.push(loftHull([[-L, w * 0.88, 0.34, 0.78, deck - 0.04], [-L * 0.8, w, 0.26, 0.9, deck + 0.04], [L * 0.45, w * 0.98, 0.26, deck - 0.1, deck], [L * 0.85, w * 0.86, 0.3, 0.68, n === 'sports' ? 0.68 : 0.76], [L, w * 0.62, 0.38, 0.52, 0.56]]));
    if (box) {
      P.push(loftHull([[-L * 0.98, w * 0.94, 0.9, roof - 0.15, roof, 0.8], [L * 0.2, w * 0.94, 0.9, roof - 0.15, roof, 0.8]]));
      G.push(loftHull([[L * 0.2, w * 0.9, 0.9, 1.55, 1.78, 0.7], [L * 0.62, w * 0.86, 0.9, 1.02, 1.1, 0.7]]));
      for (let k = 0; k < 6; k++) D.push(rbox(t.wid * 0.9, 0.03, 0.05, 0, roof + 0.02, -L * 0.9 + k * L * 0.2));
      D.push(rbox(0.03, 1.2, 0.04, 0, 1.4, -L * 0.99));
    } else {
      const long = n === 'limo', back = bed ? -L * 0.05 : long ? -L * 0.72 : -L * (tall ? 0.78 : 0.55), front = long ? L * 0.56 : L * 0.45;
      G.push(loftHull([[back, w * 0.82, 0.92, 1.0, 1.04], [back + 0.35, w * 0.86, 0.92, roof - 0.2, roof - 0.02, 0.6], [front - 0.75, w * 0.86, 0.92, roof - 0.18, roof, 0.6], [front, w * 0.86, 0.9, 0.95, 0.98]]));
      P.push(rbox(t.wid * 0.55, 0.05, Math.max(0.5, front - back - 1.15), 0, roof + 0.02, (back + front - 0.4) / 2));
      if (long) { for (let z = back + 1.1; z < front - 1; z += 1.05) for (const k of [-1, 1]) D.push(rbox(0.05, 0.42, 0.09, k * w * 0.78, 1.16, z)); for (const k of [-1, 1]) WL.push(rbox(0.03, 0.03, t.len * 0.6, k * w * 0.985, 0.62, 0)); }
      if (bed) { for (const k of [-1, 1]) P.push(rbox(0.12, 0.3, L * 0.85, k * w * 0.86, 1.08, -L * 0.52)); D.push(rbox(0.75, 0.5, 0.8, -0.25, 1.25, -L * 0.5, 0, 0.2), cylY(0.28, 0.28, 0.7, 0.45, 1.34, -L * 0.65)); }
      if (tall) for (const k of [-1, 1]) D.push(rbox(0.05, 0.05, 1.4, k * w * 0.5, roof + 0.1, -0.3));
      if (n === 'taxi') { WL.push(rbox(0.5, 0.2, 0.24, 0, roof + 0.16, -0.15)); for (const k of [-1, 1]) for (let i = 0; i < 14; i++) D.push(rbox(0.03, 0.09, 0.16, k * (w * 0.985), 0.7 + (i % 2) * 0.09, -1.1 + i * 0.16)); }
      if (n === 'sports') { D.push(rbox(t.wid * 0.92, 0.04, 0.32, 0, 1.16, -L + 0.18, -0.08)); for (const k of [-1, 1]) { D.push(rbox(0.05, 0.3, 0.14, k * w * 0.6, 1.0, -L + 0.2)); C_.push(rbox(0.025, 0.035, t.len * 0.6, k * w * 0.99, 0.34, 0)); } }
    }
    if (n === 'police' || n === 'ambulance') {
      const y = roof + 0.11, z = n === 'police' ? -0.2 : L * 0.1;
      SA.push(rbox(0.46, 0.14, 0.26, -0.28, y, z)); SB.push(rbox(0.46, 0.14, 0.26, 0.28, y, z)); D.push(rbox(1.1, 0.06, 0.32, 0, y - 0.09, z));
      if (n === 'police') for (const k of [-1, 1]) WL.push(rbox(0.04, 0.24, 1.5, k * w * 0.985, 0.72, 0));
      else for (const k of [-1, 1]) { SA.push(rbox(0.04, 0.2, t.len * 0.7, k * w * 0.96, 1.3, -0.5)); SB.push(rbox(0.3, 0.12, 0.05, k * 0.6, 2.2, -L * 0.985)); }
    }
    D.push(rbox(t.wid * 0.94, 0.2, 0.14, 0, 0.44, -L + 0.02), rbox(t.wid * 0.6, 0.14, 0.14, 0, 0.42, L - 0.03), rbox(t.wid * 0.7, 0.2, 0.05, 0, 0.66, -L - 0.01));
    for (let k = 0; k < 5; k++) D.push(rbox(0.5, 0.025, 0.06, 0, 0.99, -L * 0.82 + k * 0.1));
    D.push(cylY(0.006, 0.01, 0.6, -w * 0.7, roof - 0.1, -L * 0.45, 5));
    for (const k of [-1, 1]) {
      D.push(rbox(0.12, 0.18, t.len * 0.56, k * w * 0.98, 0.36, 0), rbox(0.07, 0.07, 0.15, k * (w + 0.05), 1.0, L * 0.34));
      if (road) {
        D.push(cylZ(0.06, 0.067, 0.17, k * w * 0.61, 0.31, -L + 0.03, 12));
        if (box) {
          G.push(rbox(w * 0.68, 0.54, 0.04, k * w * 0.413, 1.49, -L * 0.98 - 0.005));
          RL.push(rbox(0.1, 0.65, 0.065, k * w * 0.79, 1.17, -L * 0.98 - 0.02));
        }
      } else {
        D.push(cylZ(0.14, 0.17, 0.2, k * w * 0.45, 0.45, -L - 0.05, 14, true));
        C_.push(ringZ(0.09, 0.02, k * w * 0.45, 0.45, -L - 0.1));
      }
    }
    pods([-L * 0.64, L * 0.64]); lamps(0.74);
    for (let k = 0; k < 9; k++) RL.push(rbox(0.05, 0.035, 0.03, -0.24 + k * 0.06, 0.74, -L - 0.04));
  }
  return [P, D, G, RL, HL, C_, WL, SA, SB].map((l, i) => (l.length ? mergeSurf(l, i ? 0.8 : 0.45) : null)).concat(AD.length ? mergeAds(AD) : null);
}
function mergeAds(list) { // keep each panel's own 0..1 uv
  const gs = list.map(g => g.toNonIndexed()), out = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(gs.reduce((s, g) => s + g.attributes[key].array.length, 0)); let o = 0; for (const g of gs) { a.set(g.attributes[key].array, o); o += g.attributes[key].array.length; } out.setAttribute(key, new THREE.BufferAttribute(a, size)); }
  return out;
}
function advertTexture(k) { // invented brands
  const [name, line, a, b] = [['NOVA COLA', 'ZERO GRAVITY', '#35d6ff', '#1a2aff'], ['KAIJU FREIGHT', 'WE MOVE MOUNTAINS', '#ff5a1f', '#7a0a30']][k];
  return canvasTex(1024, 320, (x, W, H) => { x.scale(2, 2); const w = W / 2, h = H / 2; const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.arc(w * 0.86, h * 0.35, 74, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = 'italic 900 52px sans-serif'; x.fillText(name, 20, 86, w - 40); x.font = '700 22px sans-serif'; x.fillText(line, 24, 126); 
    for (let px = 0; px < w; px += w / 14) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(px, 0, 1.2, h); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(px + 1.2, 0, 0.8, h);
      for (let y = 5; y < h; y += 9) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(px + 3, y, 1.4, 1.4); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(px + 3, y - 0.7, 1.4, 0.7); } }
    const dirt = x.createLinearGradient(0, h * 0.62, 0, h); dirt.addColorStop(0, 'rgba(46,38,28,0)'); dirt.addColorStop(1, 'rgba(46,38,28,.6)'); x.fillStyle = dirt; x.fillRect(0, h * 0.62, w, h * 0.38);
    for (let i = 0; i < 260; i++) { const px = (i * 193) % w; x.fillStyle = 'rgba(40,32,24,.13)'; x.fillRect(px, h - ((i * 71) % 30), 1.5, (i * 37) % 12); }
    for (let px = 6; px < w; px += 24) { x.fillStyle = px / 24 & 1 ? '#c22' : '#ddd'; x.fillRect(px, h - 7, 20, 4); }
   }, { repeat: false });
}
function fleetMaterials() {
  const rough = photoTex('rust', 'rough', 1), lit = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  return [
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, roughnessMap: rough, metalness: 0.55, envMapIntensity: 1.8 }),
    new THREE.MeshStandardMaterial({ color: C(0x101214), roughness: 0.5, metalness: 0.7, envMapIntensity: 1.3 }),
    new THREE.MeshStandardMaterial({ color: C(0x05090c), roughness: 0.04, metalness: 0.6, envMapIntensity: 2.6 }),
    lit(3.6, 0.16, 0.08), lit(3.2, 2.9, 2.2), lit(0.1, 1.5, 2.0), lit(2.2, 1.45, 0.65), lit(5, 0.1, 0.1), lit(0.1, 0.4, 6),
  ];
}
class Fleet {
  constructor(scene, cap, kinds = TRAFFIC_TYPES.length, road = false) {
    const mats = fleetMaterials();
    this.road = road;
    this.strobes = [mats[7], mats[8]];
    this.types = TRAFFIC_TYPES.slice(0, kinds).map(t => {
      const set = [];
      fleetModel(t, road).forEach((g, slot) => {
        if (!g) return;
        const mat = slot === 9 ? new THREE.MeshStandardMaterial({ map: advertTexture(t.name === 'boxtruck' ? 1 : 0), emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.55 }) : mats[slot];
        if (slot === 9) mat.emissiveMap = mat.map;
        const m = new THREE.InstancedMesh(g, mat, cap); m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); set.push(m);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (road && slot < 3) {
          m.receiveShadow = true;
          m.castShadow = slot === 0;
        }
        if (road && (slot === 3 || slot === 4)) {
          m.userData.lens = slot;
          m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        }
        if (slot === 0) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        if (slot === 5) set.cyan = m;
      });
      return set;
    });
    this.extras = [];
  }
  begin() { this.types.forEach(set => set.forEach(m => { m.count = 0; })); }
  add(ti, matrix, color, parked = false, braking = false, night = 1) {
    const set = this.types[ti];
    if (!set.length || (this.road && heavyDrawn.has(TRAFFIC_TYPES[ti].name))) return;
    const i = set[0].count;
    if (i >= set[0].instanceMatrix.count) return;
    for (const m of set) {
      m.setMatrixAt(i, matrix); m.count = i + 1;
      if (m.userData.lens) {
        const power = parked ? 0.025 : m.userData.lens === 3
          ? (braking ? 1.22 : 0.09 + 0.43 * night) : 0.12 + 0.75 * night;
        m.instanceColor.setXYZ(i, power, power, power);
      }
    }
    if (set[0].instanceColor) set[0].setColorAt(i, color);
  }
  strobe(t) { const on = Math.floor(t * 5) % 2; this.strobes[0].color.setRGB(on ? 6 : 0.5, 0.05, 0.05); this.strobes[1].color.setRGB(0.05, on ? 0.1 : 0.4, on ? 0.5 : 7); }
  end() {
    for (const set of this.types) for (const m of set) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      for (const attr of [m.instanceMatrix, m.instanceColor]) {
        if (!attr) continue;
        attr.updateRange.count = m.count * attr.itemSize;
        attr.needsUpdate = true;
      }
    }
  }
}
