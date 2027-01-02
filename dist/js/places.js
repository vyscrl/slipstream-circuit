'use strict';
// ---------- landmark builders shared by the city maps; layout and streets live in cities.js ----------
const PLACES = { groups: [] };

// ----- building blocks -----
function placeMaterials() {
  const std = o => new THREE.MeshStandardMaterial(o), glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  const flat = (hex, o = {}) => std(Object.assign({ color: C(hex), roughness: 0.65 }, o));
  const floodlit = (hex, k, o = {}) => flat(hex, Object.assign({ emissive: C(hex).multiplyScalar(k) }, o));
  const skin = (set, m, o) => weathered(m, set, o);
  return {
    limestone: facadeMaterial('limestone'), brick: facadeMaterial('brick'), glass: facadeMaterial('glassBlue'), office: facadeMaterial('office'),
    stone: skin('stone', floodlit(0xb3a58a, 0.12), { strength: 0.42, scale: 6.5, bump: 1.1 }), dark: skin('metal', flat(0x2b2f34, { metalness: 0.5 })), steel: skin('metal', floodlit(0xc3c9cf, 0.16, { metalness: 0.95, roughness: 0.3, envMapIntensity: 1.6 }), { scale: 3 }),
    gate: skin('metal', floodlit(0xc0442c, 0.28, { metalness: 0.25, roughness: 0.5 }), { scale: 3, strength: 0.6 }), vermilion: skin('plaster', floodlit(0xc8321e, 0.55)), white: skin('plaster', floodlit(0xd8d2c4, 0.2), { strength: 1.5, scale: 5, bump: 1.4 }), copper: skin('concrete', floodlit(0x5f8a78, 0.3, { metalness: 0.35 })),
    grass: flat(0x2c4a26, { roughness: 1 }), leaf: Object.assign(forest(), { color: C(0x2c4e26) }), // the hillside's canopy shader, so shrubs read as leaves trunk: flat(0x3a2b20),
    hill: forest(), rock: skin('stone', flat(0x6a6258, { roughness: 1 }), { scale: 3.5, bump: 1.4 }),
    ...Object.fromEntries(Object.entries({ pink: 0xd8a2a0, mint: 0x9cc4ae, butter: 0xe0cb8e, sky: 0x94b6cc, lilac: 0xb6a2c4 }).map(([k, hex]) => [k, skin('plaster', floodlit(hex, 0.2))])), paving: skin('stone', flat(0x5c584f, { roughness: 0.75 }), { scale: 4.2, strength: 0.8, bump: 1.3 }),
    pane: skyGlass(), slate: skin('stone', flat(0x3a414c, { roughness: 0.5, metalness: 0.4 }), { scale: 2.2, strength: 0.7 }),
    lit: glow(2.6, 1.9, 1.1), coolLit: glow(1.3, 2.1, 2.6), red: glow(4, 0.2, 0.12), amber: glow(3.6, 1.7, 0.35),
  };
}

// a group at a point beside the road; local x runs along the street, +z faces the road
function landmark(scene, M, s, lat) {
  const q = posAt(s, lat), side = Math.sign(lat) || 1, group = new THREE.Group(), parts = new Map();
  group.position.set(q.x, 0, q.z); group.rotation.y = lat ? Math.atan2(-side * q.tz, side * q.tx) : Math.atan2(q.tx, q.tz);
  const add = (mat, geo) => { let a = parts.get(mat); if (!a) parts.set(mat, a = []); a.push(geo); return geo; };
  const box = (mat, w, h, d, x = 0, y = h / 2, z = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); return add(mat, g.translate(x, y, z)); };
  const cyl = (mat, top, bottom, h, x = 0, y = h / 2, z = 0, seg = 16, ry = 0) => { const g = new THREE.CylinderGeometry(top, bottom, h, seg); if (ry) g.rotateY(ry); return add(mat, g.translate(x, y, z)); };
  const strut = (mat, a, b, radius) => {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(radius, radius, d.length(), 5);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())));
    const m = a.clone().add(b).multiplyScalar(0.5); return add(mat, g.translate(m.x, m.y, m.z));
  };
  const panel = (map, w, h, x, y, z, ry = 0, glow = 1.4) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(glow, glow, glow) }));
    m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m;
  };
  const done = () => {
    for (const [name, list] of parts) { const m = new THREE.Mesh(mergeSurf(list, 1 / 26), M[name]); m.receiveShadow = true; m.castShadow = m.material.isMeshStandardMaterial; group.add(m); }
    scene.add(group); PLACES.groups.push({ g: group, x: q.x, z: q.z });
  };
  return { group, add, box, cyl, strut, panel, done, q, M };
}

function textPanel(w, h, bg, fg, lines, font = 'bold') {
  return canvasTex(w, h, x => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach(([text, size, y]) => { x.font = `${font} ${size}px sans-serif`; x.fillText(text, w / 2, y * h, w - 16); });
  }, { repeat: false, aniso: 16 });
}

// ----- masonry: arched openings cut through walls, and windows set into them -----
// Traces an arched opening, half-width a, vertical to \u2018spring\u2019: k = 0 is a round arch, larger is more pointed.
function archPath(path, cx, y0, a, spring, k) {
  const r = a * (1 + k), th = Math.acos(k / (1 + k));
  path.lineTo(cx + a, y0 + spring);
  path.absarc(cx - a * k, y0 + spring, r, 0, th, false);
  path.absarc(cx + a * k, y0 + spring, r, Math.PI - th, Math.PI, false);
  path.lineTo(cx - a, y0);
}
const archTop = (a, spring, k) => spring + a * Math.sqrt(1 + 2 * k);
const extrude = (shape, depth, bevel = 0) => new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, curveSegments: 14, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1 }).translate(0, 0, bevel - depth / 2);
// a wall w x h with one archway from the ground: { a, spring, k }
function archWall(t, mat, w, h, depth, o, x = 0, y = 0, z = 0) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h); s.lineTo(w / 2, h); s.lineTo(w / 2, 0); s.lineTo(o.a, 0);
  archPath(s, 0, 0, o.a, o.spring, o.k || 0); s.lineTo(-w / 2, 0);
  t.add(mat, extrude(s, depth, 0.18).translate(x, y, z));
}
// the moulded band of stones round an archway, standing proud of the wall
function archRing(t, mat, band, depth, o, x, y, z) {
  const s = new THREE.Shape();
  s.moveTo(o.a + band, 0); archPath(s, 0, 0, o.a + band, o.spring, o.k || 0); s.lineTo(-o.a, 0);
  const back = []; const inner = new THREE.Path(); inner.moveTo(o.a, 0); archPath(inner, 0, 0, o.a, o.spring, o.k || 0);
  for (const p of inner.getPoints(14).reverse()) back.push(p);
  for (const p of back) s.lineTo(p.x, p.y);
  t.add(mat, extrude(s, depth, 0.06).translate(x, y, z));
}
// an arched window on a wall facing ry: stone surround, glass, mullion and transom
function archWindow(t, mat, x, y, z, ry, w, h, k = 0.8) {
  const a = w / 2, spring = Math.max(0.4, h - a * Math.sqrt(1 + 2 * k)), place = g => g.rotateY(ry).translate(x, y, z);
  const glass = new THREE.Shape(); glass.moveTo(-a, 0); glass.lineTo(a, 0); archPath(glass, 0, 0, a, spring, k);
  t.add('pane', place(new THREE.ShapeGeometry(glass, 8).translate(0, 0, 0.04)));
  const rim = new THREE.Shape(), b = a + Math.min(0.45, w * 0.2), hole = new THREE.Path();
  rim.moveTo(-b, -0.15); rim.lineTo(b, -0.15); archPath(rim, 0, -0.15, b, spring + 0.15, k);
  hole.moveTo(-a, 0); hole.lineTo(a, 0); archPath(hole, 0, 0, a, spring, k); rim.holes.push(hole);
  t.add(mat, place(extrude(rim, 0.44, 0.07).translate(0, 0, 0.14)));
  t.add(mat, place(new THREE.BoxGeometry(0.16, spring + a * 0.7, 0.18).translate(0, (spring + a * 0.7) / 2, 0.1)));
  t.add(mat, place(new THREE.BoxGeometry(w, 0.16, 0.18).translate(0, spring * 0.62, 0.1)));
  t.add(mat, place(new THREE.BoxGeometry(b * 2 + 0.3, 0.24, 0.62).translate(0, -0.22, 0.2))); // sill
}
// a string course or cornice: two stepped mouldings round a block
function course(t, mat, w, d, x, y, z, out = 0.45) {
  t.box(mat, w + out, 0.3, d + out, x, y, z); t.box(mat, w + out * 2, 0.35, d + out * 2, x, y + 0.32, z);
}

// a ragged shrub: a finer ball with every corner pushed in or out, so its outline is not a hexagon
function shrubClump(size, seed) {
  const g = new THREE.IcosahedronGeometry(size, 2), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.24 * Math.sin(x * 4.1 + seed) * Math.sin(y * 5.3 + z * 3.7) + 0.14 * Math.sin(z * 9.1 - x * 7.3 + seed * 2);
    P.setXYZ(i, x * k, y * k * 0.85, z * k);
  }
  g.computeVertexNormals();
  return g;
}

// a forested hillside with gullies and spurs (the canopy is drawn by its shader)
function crag(t, rx, ry, rz, x, y, z, seed) {
  const r = localRand(seed), ph = [r() * TAU, r() * TAU, r() * TAU];
  const lump = (u, v, w) => 1 + 0.17 * Math.sin(u * 3.1 + ph[0] + v * 2.3) * Math.sin(w * 2.7 + ph[1]) + 0.09 * Math.sin(u * 7.3 + w * 5.1 + ph[2]) + 0.05 * Math.sin(v * 13 + u * 11) * Math.sin(w * 12 + ph[0]) + 0.025 * Math.sin(u * 29 + v * 23 + w * 31);
  const g = new THREE.IcosahedronGeometry(1, 5), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const u = P.getX(i), v = P.getY(i), w = P.getZ(i), k = lump(u, v, w); P.setXYZ(i, u * k * rx, v * k * ry, w * k * rz); }
  g.computeVertexNormals();
  // the icosahedron is not indexed: average the normals of coincident corners, or every face shows as a flat facet
  const N = g.attributes.normal, sum = new Map(), key = i => `${P.getX(i).toFixed(2)},${P.getY(i).toFixed(2)},${P.getZ(i).toFixed(2)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), a = sum.get(k) || sum.set(k, new THREE.Vector3()).get(k); a.x += N.getX(i); a.y += N.getY(i); a.z += N.getZ(i); }
  for (let i = 0; i < P.count; i++) { const a = sum.get(key(i)), l = a.length() || 1; N.setXYZ(i, a.x / l, a.y / l, a.z / l); }
  t.add('hill', g.translate(x, y, z));
}

// ----- New York -----
function empireState(t) { // 5th & 34th: five-storey base, stepped Art Deco shaft, floodlit crown tiers, mooring mast, antenna
  t.box('limestone', 52, 24, 34);
  let y = 24;
  for (const [w, d, h] of [[40, 28, 16], [32, 24, 92], [26, 20, 22], [20, 16, 14], [14, 12, 8]]) { t.box('limestone', w, h, d, 0, y + h / 2); t.box('stone', w + 1, 0.9, d + 1, 0, y + h); y += h; }
  for (const x of [-9, -3, 3, 9]) t.box('steel', 0.7, 92, 0.5, x, 86, 12.2); // vertical steel mullions
  for (const x of [-9, -3, 3, 9]) t.box('steel', 0.7, 92, 0.5, x, 86, -12.2);
  // Iconic floodlit Art Deco crown bands & observation deck ring
  t.box('lit', 20.6, 1.4, 16.6, 0, y - 16);
  t.box('lit', 14.8, 2.4, 12.8, 0, y - 5.5);
  t.cyl('steel', 4.2, 5.4, 12, 0, y + 6, 0, 16);
  t.cyl('lit', 4.35, 4.75, 1.6, 0, y + 9.5, 0, 16);
  t.cyl('steel', 1.6, 4.2, 6, 0, y + 15, 0, 16);
  t.cyl('dark', 0.25, 0.8, 30, 0, y + 33, 0, 8);
  t.cyl('coolLit', 0.36, 0.55, 8, 0, y + 26, 0, 8);
  t.box('red', 0.95, 0.95, 0.95, 0, y + 48.5);
}
function chrysler(t) { // white brick shaft, stacked stainless sunburst arches, needle spire
  t.box('limestone', 30, 30, 26);
  t.box('office', 20, 96, 20, 0, 78); t.box('dark', 20.6, 3, 20.6, 0, 112);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.box('steel', 3.6, 1.4, 1.4, sx * 11, 117, sz * 9.6); // eagle gargoyles
  let y = 126;
  [10, 8.4, 6.8, 5.3, 3.9, 2.7].forEach((r, k) => {
    for (const ry of [0, Math.PI / 2]) t.add('steel', new THREE.CylinderGeometry(r, r, r * 1.9, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(ry).translate(0, y, 0));
    for (let i = -2; i <= 2; i++) { const a = i * 0.42, x = Math.sin(a) * r * 0.68, h = y + Math.cos(a) * r * 0.68;
      for (const f of [-1, 1]) { const g = new THREE.ConeGeometry(r * 0.09, r * 0.34, 3).rotateZ(-a); t.add('lit', g.clone().translate(x, h, f * (r * 0.95 + 0.06))); t.add('lit', g.rotateY(Math.PI / 2).translate(f * (r * 0.95 + 0.06), h, -x)); } }
    y += r * 0.55;
  });
  t.cyl('steel', 0.08, 1.6, 30, 0, y + 14, 0, 8);
}
function timesSquare(t) { // One Times Square: narrow tower wrapped in live animated LED video walls and ball mast
  t.box('dark', 16.4, 72, 16.4);
  const mats = typeof holoMaterials === 'function' ? holoMaterials().mats : null;
  const blank = mats ? null : textPanel(4, 4, '#080b12', '#fff', []);
  const screens = new Map();
  const panel = (campaign, w, h, x, y, z, rotation = 0) => {
    if (!mats) return t.panel(blank, w, h, x, y, z, rotation);
    const mat = mats[campaign % mats.length].screen;
    if (!screens.has(mat)) screens.set(mat, []);
    screens.get(mat).push(new THREE.PlaneGeometry(w, h).rotateY(rotation).translate(x, y, z));
  };
  // Five stacked architectural LED cabinets on the front and both flanks
  for (let k = 0; k < 5; k++) {
    const y = 9.5 + k * 11.2, h = 9.4, w = 15.2;
    t.box('dark', w + 0.6, h + 0.6, 17.0, 0, y, 0);
    t.box('steel', w + 0.9, 0.32, 17.4, 0, y - h / 2 - 0.36, 0); // catwalk divider rail
    panel(k * 2, w, h, 0, y, 8.58);
    for (const f of [-1, 1]) panel(k * 2 + (f > 0 ? 3 : 6), w, h, f * 8.58, y, 0, f * Math.PI / 2);
  }
  // Dark anodized ticker fascia + live glowing scrolling Broadway ticker band
  t.box('dark', 17.2, 0.95, 17.2, 0, 4.0);
  if (typeof tickerMaterial === 'function' && typeof tickerGeo === 'function') {
    const tkMat = tickerMaterial(), tkBand = tickerGeo(new THREE.PlaneGeometry(17.1, 0.72), 17.1 / 0.72);
    t.group.add(new THREE.Mesh(mergeSurfUV([
      tkBand.clone().translate(0, 4.0, 8.72),
      tkBand.clone().rotateY(Math.PI / 2).translate(8.72, 4.0, 0),
      tkBand.clone().rotateY(-Math.PI / 2).translate(-8.72, 4.0, 0),
    ]), tkMat));
  } else {
    t.box('lit', 17.1, 0.55, 17.1, 0, 4.0);
  }
  // Rooftop mast and New Year's Ball geodesic crystal globe
  t.cyl('steel', 0.22, 0.48, 16, 0, 79, 0, 8);
  t.add('coolLit', new THREE.IcosahedronGeometry(2.3, 2).translate(0, 86.5, 0));
  t.add('lit', new THREE.TorusGeometry(2.45, 0.14, 6, 24).rotateX(Math.PI / 2).translate(0, 86.5, 0));
  // Flanking Midtown media buildings with stacked dark-bezel animated LED walls
  for (const [x, w, h, shift] of [[-23, 14, 24, 1], [23, 14, 30, 4]]) {
    t.box('brick', w + 1.4, h + 15, 11, x, (h + 15) / 2, -3.4);
    t.box('dark', w + 0.8, h + 6, 1.2, x, 9 + (h + 4) / 2, 1.9);
    for (let i = 0; i < 3; i++) {
      const py = 10.5 + i * (w / 2 + 1.6);
      t.box('steel', w + 0.5, 0.24, 1.5, x, py - w / 4 - 0.2, 2.0);
      panel(i * 3 + shift, w, w / 2, x, py, 2.62);
    }
  }
  for (const [mat, faces] of screens) t.group.add(new THREE.Mesh(mergeSurfUV(faces), mat));
}
function grandCentral(t) { // Beaux-Arts terminal: three arched windows between paired columns, clock group above
  t.box('stone', 74, 26, 22, 0, 13, -4); t.box('stone', 77, 2.4, 24, 0, 27.2, -4);
  for (const x of [-21, 0, 21]) {
    const arch = { a: 6.4, spring: 13, k: 0 };
    archWindow(t, 'stone', x, 2.6, 7, 0, 11.6, 19, 0);
    archRing(t, 'stone', 0.9, 0.8, arch, x, 2.6, 7.3);
    for (const m of [-2.9, 2.9]) t.box('dark', 0.22, 15, 0.22, x + m, 10, 7.12);
    for (const y of [6.4, 12.4]) t.box('dark', 11.6, 0.22, 0.22, x, y, 7.12);
  }
  for (const x of [-34, -31, -12, -9, 9, 12, 31, 34]) { t.cyl('stone', 0.8, 1.0, 21, x, 13, 8.2, 16); t.box('stone', 2.4, 2.4, 2.4, x, 1.4, 8.2); t.box('stone', 2.3, 0.7, 2.3, x, 24, 8.2); t.cyl('stone', 1.15, 0.8, 1.1, x, 23.2, 8.2, 16); }
  course(t, 'stone', 74, 22, 0, 24.6, -4, 0.5); course(t, 'stone', 77, 24, 0, 28.4, -4, 0.4); course(t, 'stone', 74, 22, 0, 0.6, -4, 0.3);
  const r = localRand(1913);
  for (let i = 0; i < 60; i++) t.add('stone', new THREE.IcosahedronGeometry(0.5 + r() * 0.7, 1).scale(0.8, 1.5, 0.6).rotateZ((r() - 0.5) * 1.2).translate((r() - 0.5) * 15 * (1 - (i % 3) * 0.25), 29.6 + (i % 3) * 1.5, 6.4));
  const clock = canvasTex(512, 512, c => {
    c.scale(4, 4);
    const g = c.createRadialGradient(64, 64, 8, 64, 64, 62); g.addColorStop(0, '#fff9e4'); g.addColorStop(0.85, '#ece0be'); g.addColorStop(1, '#c8b48a');
    c.fillStyle = g; c.beginPath(); c.arc(64, 64, 62, 0, TAU); c.fill();
    c.strokeStyle = '#1c1a14'; c.lineWidth = 6; c.stroke();
    c.strokeStyle = '#6c5a34'; c.lineWidth = 2; c.beginPath(); c.arc(64, 64, 52, 0, TAU); c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU - Math.PI / 2;
      c.strokeStyle = '#1c1a14'; c.lineWidth = i % 3 === 0 ? 4 : 2;
      c.beginPath(); c.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40); c.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); c.stroke();
    }
    c.strokeStyle = '#1c1a14'; c.lineCap = 'round';
    c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 28); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(64, 64); c.lineTo(92, 76); c.stroke();
    c.fillStyle = '#1c1a14'; c.beginPath(); c.arc(64, 64, 4, 0, TAU); c.fill();
  }, { repeat: false, aniso: 8 });
  t.add('stone', new THREE.CylinderGeometry(5.2, 5.2, 1.4, 24).rotateX(Math.PI / 2).translate(0, 33, 6.2));
  t.panel(clock, 7.6, 7.6, 0, 33, 7.05, 0, 1.25).material.transparent = true;
  t.panel(textPanel(512, 64, '#cfc6b2', '#2b261c', [['GRAND CENTRAL TERMINAL', 40, 0.5]]), 34, 3, 0, 24.5, 7.1, 0, 1);
}
function flatiron(t) { // triangular wedge with its rounded prow toward the road
  const shape = new THREE.Shape([new THREE.Vector2(-2.4, -15), new THREE.Vector2(2.4, -15), new THREE.Vector2(15, 17), new THREE.Vector2(-15, 17)]);
  const prism = (h, y, k) => new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2).scale(k, 1, k).translate(0, y + h, 0);
  t.add('limestone', prism(70, 0, 1)); t.add('stone', prism(1.4, 8, 1.05)); t.add('stone', prism(1.0, 54, 1.04)); t.add('stone', prism(2.6, 70, 1.1));
  t.cyl('limestone', 2.5, 2.5, 70, 0, 35, 15, 14);
}
function centralPark(scene, M, from, to) { // stone wall, lawn, deep tree line and warm fairy-light bokeh on 59th Street
  const r = localRand(5959);
  const bulbs = [];
  for (let s = from; s < to; s += 44) {
    const t = landmark(scene, M, s + 22, -34);
    t.box('grass', 45, 0.3, 40, 0, 0.1);
    // Classic Central Park low granite perimeter wall with coping stone and square piers along 59th St
    t.box('stone', 44.2, 1.15, 0.75, 0, 0.575, 19.6);
    t.box('limestone', 44.5, 0.18, 0.96, 0, 1.24, 19.6);
    for (const px of [-21.6, -7.2, 7.2, 21.6]) {
      t.box('stone', 1.2, 1.65, 1.2, px, 0.825, 19.6);
      t.box('limestone', 1.4, 0.22, 1.4, px, 1.76, 19.6);
    }
    t.group.updateMatrixWorld(true);
    const mw = t.group.matrixWorld, tmp = new THREE.Vector3();
    for (let i = 0; i < 16; i++) {
      const x = r() * 42 - 21, z = r() * 36 - 18, k = 0.8 + r() * 0.8;
      t.cyl('trunk', 0.25 * k, 0.4 * k, 4 * k, x, 2 * k, z, 6);
      t.add('leaf', new THREE.IcosahedronGeometry(3.1 * k, 1).scale(1, 0.85, 1).translate(x, 5.6 * k, z));
      t.add('leaf', new THREE.IcosahedronGeometry(2.0 * k, 1).translate(x + r() * 2.4 - 1.2, 7.6 * k, z));
      // Warm pinpoint fairy-lights strung through front-row park trees (1 batched Points draw call total)
      if (z > 4) {
        const count = 8;
        for (let b = 0; b < count; b++) {
          const ang = r() * TAU, rad = (1.6 + r() * 1.45) * k, py = (4.2 + r() * 3.8) * k;
          tmp.set(x + Math.cos(ang) * rad, py, z + Math.sin(ang) * rad).applyMatrix4(mw);
          bulbs.push(tmp.x, tmp.y, tmp.z);
        }
      }
    }
    t.done();
  }
  if (bulbs.length) {
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3));
    const dotTex = canvasTex(32, 32, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,244,210,1)');
      g.addColorStop(0.32, 'rgba(255,198,118,0.85)');
      g.addColorStop(1, 'rgba(255,150,55,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }, { repeat: false });
    const pm = new THREE.PointsMaterial({
      map: dotTex, color: new THREE.Color(1.25, 0.92, 0.52),
      size: 0.92, sizeAttenuation: true, transparent: true, opacity: 0.82,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(pg, pm);
    pts.frustumCulled = false;
    scene.add(pts);
  }
}

// ----- Tokyo -----
function tocho(t) { // Metropolitan Government Building: one base, twin granite towers with notched crowns
  t.box('office', 54, 40, 24);
  t.box('office', 26, 56, 18, 0, 68);
  for (const x of [-18, 18]) {
    t.box('office', 17, 96, 20, x, 88); t.box('office', 13, 20, 16, x, 146); t.box('dark', 17.6, 1.6, 20.6, x, 136);
    for (const u of [-3.6, 3.6]) t.box('office', 5, 9, 14, x + u, 160.5);
    t.cyl('dark', 3.4, 3.4, 1.6, x, 166, 0, 12); t.box('red', 0.8, 0.8, 0.8, x, 167.5);
    for (const u of [-8.8, 8.8]) t.box('dark', 0.6, 96, 20.4, x + u, 88);
  }
}
function shibuya109(t) { // silver cylinder on the corner with the vertical 109 sign
  t.box('office', 36, 28, 14, 0, 14, -10);
  t.cyl('steel', 8.6, 8.6, 46, 0, 23, 0, 32);
  for (let y = 6; y < 30; y += 4.2) {
    t.cyl('dark', 8.68, 8.68, 0.9, 0, y + 0.55, 0, 32);
    t.cyl('coolLit', 8.72, 8.72, 0.28, 0, y, 0, 32);
  }
  t.cyl('dark', 9.05, 9.05, 1.4, 0, 46.6, 0, 32);
  t.cyl('coolLit', 9.1, 9.1, 0.28, 0, 46.1, 0, 32);
  const logo109 = canvasTex(512, 1024, c => {
    const g = c.createLinearGradient(0, 0, 512, 1024);
    g.addColorStop(0, '#e3195a'); g.addColorStop(0.55, '#c4124a'); g.addColorStop(1, '#8f0c36');
    c.fillStyle = g; c.fillRect(0, 0, 512, 1024);
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 14; c.strokeRect(14, 14, 484, 996);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = 'rgba(255,220,235,0.55)'; c.shadowBlur = 18;
    c.fillStyle = '#fff'; c.font = '900 320px sans-serif';
    c.fillText('1', 256, 215); c.fillText('0', 256, 515); c.fillText('9', 256, 815);
  }, { repeat: false, aniso: 8 });
  t.panel(logo109, 6.8, 13.6, 0, 36.2, 8.82, 0, 1.35);
}
function qfront(t) { // the big animated video wall facing the Shibuya scramble
  t.box('glass', 40, 38, 16, 0, 19, -4);
  t.box('dark', 25.4, 15.2, 0.9, 0, 22, 3.85);
  const mats = typeof holoMaterials === 'function' ? holoMaterials().mats : null;
  const screen = t.panel(textPanel(512, 512, '#0a2a4a', '#eaf6ff', [['SHIBUYA', 92, 0.3], ['渋谷スクランブル', 50, 0.52], ['Q FRONT', 60, 0.74]], '900'), 24.4, 14.2, 0, 22, 4.35);
  if (mats) screen.material = mats[2 % mats.length].screen;
  t.box('steel', 25.8, 0.35, 1.2, 0, 14.6, 4.0);
  t.panel(textPanel(512, 96, '#0c101a', '#ffd26e', [['SHIBUYA SCRAMBLE  ·  渋谷', 52, 0.52]], '900'), 24, 3.6, 0, 12.2, 4.25);
  for (const x of [-16, 16]) t.panel(textPanel(128, 512, '#f4d521', '#14100a', [['カ', 90, 0.16], ['ラ', 90, 0.38], ['オ', 90, 0.6], ['ケ', 90, 0.82]], '900'), 4.5, 18, x, 19, 4.2);
}
function scramble(scene, s) { // zebra crossings on all sides plus the diagonal
  const stripes = canvasTex(512, 64, x => { x.clearRect(0, 0, 512, 64); x.fillStyle = 'rgba(226,226,218,.85)'; for (let i = 6; i < 512; i += 36) x.fillRect(i, 0, 18, 64); }, { repeat: false });
  const mat = new THREE.MeshStandardMaterial({ map: stripes, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.6 });
  const stripe = (ds, lat, length, turn) => {
    const q = posAt(s + ds, lat), m = new THREE.Mesh(new THREE.PlaneGeometry(length, 4).rotateX(-Math.PI / 2), mat);
    m.position.set(q.x, 0.05, q.z); m.rotation.y = Math.atan2(q.tx, q.tz) + turn; scene.add(m); PLACES.groups.push({ g: m, x: q.x, z: q.z });
  };
  const half = ROAD_HALF * 2 - 0.4;
  stripe(-12, 0, half, 0); stripe(12, 0, half, 0); stripe(0, 0, 26, Math.atan2(20, half));
}
function kabukichoGate(t) { // red neon arch spanning Yasukuni-dori
  for (const x of [-11, 11]) {
    t.box('vermilion', 0.95, 8.6, 0.95, x, 4.3);
    t.box('dark', 1.25, 0.7, 1.25, x, 0.35);
    t.box('lit', 0.22, 7.2, 1.0, x, 4.3);
    t.box('red', 0.18, 7.2, 0.98, x + (x < 0 ? 0.48 : -0.48), 4.3);
  }
  t.add('vermilion', new THREE.TorusGeometry(11, 0.48, 8, 40, Math.PI).scale(1, 0.24, 1).translate(0, 8.4, 0));
  t.box('vermilion', 23.2, 0.65, 0.85, 0, 8.4);
  t.box('dark', 13.0, 2.55, 0.72, 0, 9.75, 0);
  const map = canvasTex(1024, 192, c => {
    const g = c.createLinearGradient(0, 0, 0, 192);
    g.addColorStop(0, '#c81420'); g.addColorStop(0.5, '#a80f18'); g.addColorStop(1, '#780810');
    c.fillStyle = g; c.fillRect(0, 0, 1024, 192);
    c.strokeStyle = '#ffdf8c'; c.lineWidth = 10; c.strokeRect(10, 10, 1004, 172);
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 3; c.strokeRect(24, 24, 976, 144);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = 'rgba(255,210,130,0.8)'; c.shadowBlur = 14;
    c.fillStyle = '#fff6dc'; c.font = '900 122px sans-serif';
    c.fillText('歌舞伎町一番街', 512, 98);
  }, { repeat: false, aniso: 8 });
  for (const f of [0, Math.PI]) t.panel(map, 12.6, 2.36, 0, 9.75, f ? -0.44 : 0.44, f, 1.45);
  for (let x = -10; x <= 10; x += 1.25) t.box('red', 0.3, 0.3, 0.3, x, 7.95, 0);
}
function tokyoTower(t) { // 333 m lattice in international orange and white, two observation decks
  const half = y => 2 + 22 * Math.pow(1 - y / 130, 2.1), corners = [[-1, -1], [-1, 1], [1, 1], [1, -1]];
  const at = (i, y) => V3(corners[i % 4][0] * half(y), y, corners[i % 4][1] * half(y));
  for (let k = 0; k < 13; k++) {
    const a = k * 10, b = a + 10, mat = (k / 2 | 0) % 2 ? 'white' : 'vermilion';
    for (let i = 0; i < 4; i++) { t.strut(mat, at(i, a), at(i, b), k < 4 ? 0.9 : 0.5); t.strut(mat, at(i, a), at(i + 1, b), 0.24); t.strut(mat, at(i + 1, a), at(i, b), 0.24); t.strut(mat, at(i, b), at(i + 1, b), 0.34); }
  }
  t.box('white', half(52) * 2.5, 7, half(52) * 2.5, 0, 52); t.box('amber', half(52) * 2.52, 2.4, half(52) * 2.52, 0, 52);
  t.box('coolLit', half(52) * 2.54, 0.65, half(52) * 2.54, 0, 54.4);
  t.box('white', 11, 5, 11, 0, 96); t.box('amber', 11.1, 1.8, 11.1, 0, 96);
  t.box('coolLit', 11.2, 0.45, 11.2, 0, 97.6);
  t.cyl('vermilion', 0.6, 1.8, 16, 0, 138, 0, 8); t.cyl('white', 0.35, 0.6, 14, 0, 153, 0, 8);
  t.cyl('amber', 1.4, 1.4, 0.5, 0, 146, 0, 12);
  t.box('red', 0.9, 0.9, 0.9, 0, 161);
  t.box('office', 46, 9, 30);
}

// ----- San Francisco -----
function transamerica(t) { // quartz-clad four-sided pyramid with its two side wings and aluminium spire
  const k = Math.SQRT1_2 * 2; // 4-sided cylinder radius to face width
  t.cyl('office', 2.6 / k, 34 / k, 150, 0, 75, 0, 4, Math.PI / 4);
  t.cyl('steel', 0.2, 2.6 / k, 30, 0, 165, 0, 4, Math.PI / 4);
  for (const x of [-9.5, 9.5]) t.box('stone', 3.4, 46, 5, x, 91);
  for (let i = -3; i <= 3; i++) for (const f of [-1, 1]) t.strut('stone', V3(i * 5, 0, f * 17.5), V3(i * 5 + 2.5, 9, f * 16.4), 0.5);
  t.box('red', 0.8, 0.8, 0.8, 0, 181);
}
function ferryBuilding(t) { // long arcaded hall with the 1898 clock tower
  t.box('stone', 100, 14, 16, 0, 7, -3); t.box('slate', 102, 1.4, 18, 0, 14.7, -3); t.box('stone', 40, 5, 12, 0, 17.5, -3);
  for (let x = -46; x <= 46; x += 7.66) { archWindow(t, 'stone', x, 1, 5, 0, 4.4, 8.4, 0); archRing(t, 'stone', 0.7, 0.8, { a: 2.5, spring: 6.2 }, x, 1, 5.2); }
  for (let x = -49.8; x <= 50; x += 7.66) { t.box('stone', 1.1, 13, 0.7, x, 7.2, 5.2); t.box('stone', 1.7, 0.6, 1.1, x, 13.5, 5.2); }
  course(t, 'stone', 100, 16, 0, 10.9, -3, 0.35); course(t, 'stone', 100, 16, 0, 13.7, -3, 0.8);
  for (const y of [30, 40, 49.6, 60]) course(t, 'stone', y > 50 ? 8 : 11, y > 50 ? 8 : 11, 0, y, -3, 0.35);
  for (const ry of [0, Math.PI / 2, -Math.PI / 2]) for (const u of [-3, 0, 3]) archWindow(t, 'stone', u * Math.cos(ry) + 5.55 * Math.sin(ry), 31, -3 - u * Math.sin(ry) + 5.55 * Math.cos(ry), ry, 1.6, 7, 0);
  t.box('stone', 11, 30, 11, 0, 35, -3); t.box('stone', 12.4, 1.6, 12.4, 0, 50.5, -3); t.box('stone', 8, 10, 8, 0, 56, -3); t.box('stone', 6, 6, 6, 0, 64, -3);
  t.cyl('copper', 0.4, 4.4, 8, 0, 71, -3, 8); t.cyl('steel', 0.15, 0.3, 8, 0, 79, -3, 6);
  const face = canvasTex(512, 512, c => {
    c.scale(4, 4);
    const g = c.createRadialGradient(64, 64, 8, 64, 64, 62); g.addColorStop(0, '#fff9e4'); g.addColorStop(0.82, '#f0e0b2'); g.addColorStop(1, '#c4a976');
    c.fillStyle = g; c.beginPath(); c.arc(64, 64, 62, 0, TAU); c.fill();
    c.strokeStyle = '#241f14'; c.lineWidth = 6; c.stroke();
    c.strokeStyle = '#6c5a34'; c.lineWidth = 2; c.beginPath(); c.arc(64, 64, 52, 0, TAU); c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12 - Math.PI / 2;
      c.strokeStyle = '#241f14'; c.lineWidth = i % 3 === 0 ? 4.2 : 2.2;
      c.beginPath(); c.moveTo(64 + Math.cos(a) * 41, 64 + Math.sin(a) * 41); c.lineTo(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51); c.stroke();
    }
    c.strokeStyle = '#241f14'; c.lineCap = 'round';
    c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(38, 49); c.stroke();
    c.lineWidth = 3.8; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 18); c.stroke();
    c.fillStyle = '#241f14'; c.beginPath(); c.arc(64, 64, 4.2, 0, TAU); c.fill();
  }, { repeat: false, aniso: 8 });
  for (const [x, z, ry] of [[0, 2.6, 0], [5.6, -3, Math.PI / 2], [-5.6, -3, -Math.PI / 2]]) t.panel(face, 7, 7, x, 44, z, ry, 1.7).material.transparent = true;
  t.panel(textPanel(512, 64, '#2b2f34', '#ffe9b8', [['PORT OF SAN FRANCISCO', 38, 0.5]]), 30, 2.2, 0, 12.6, 6.1);
}
// a sash window on a wall facing ry: dark glass, painted surround, hood and sill
function sashWindow(t, x, y, z, ry, w, h, trim = 'white') {
  const put = (mat, bw, bh, bd, u, v, out) => t.add(mat, new THREE.BoxGeometry(bw, bh, bd).translate(u, v, out).rotateY(ry).translate(x, y, z));
  t.add('pane', new THREE.PlaneGeometry(w, h).translate(0, 0, 0.03).rotateY(ry).translate(x, y, z));
  for (const s of [-1, 1]) put(trim, 0.16, h + 0.2, 0.18, s * (w / 2 + 0.06), 0, 0.06);
  put(trim, w + 0.5, 0.2, 0.34, 0, h / 2 + 0.16, 0.14); put(trim, w + 0.66, 0.1, 0.44, 0, h / 2 + 0.3, 0.18);
  put(trim, w + 0.4, 0.14, 0.34, 0, -h / 2 - 0.08, 0.14); put(trim, w, 0.08, 0.1, 0, 0.05, 0.06); put(trim, 0.06, h, 0.08, 0, 0, 0.05);
}
function paintedLadies(t) { // Victorian row: clapboard, angled bay windows, porches, gabled roofs, one colour per house
  ['pink', 'mint', 'butter', 'sky', 'lilac', 'pink', 'butter'].forEach((c, i) => {
    const x = (i - 3) * 10.4, h = 12 + (i % 3) * 0.8, front = 3, bx = x - 2, door = x + 2.5;
    t.box(c, 9.6, h, 10, x, h / 2, -2);
    for (let y = 0.5; y < h - 0.3; y += 0.36) t.box(c, 9.68, 0.09, 10.08, x, y, -2); // lapped boards
    for (const s of [-1, 1]) t.box('white', 0.28, h, 0.28, x + s * 4.75, h / 2, front);
    for (const y of [3.5, 7.9]) { t.box('white', 9.8, 0.22, 0.3, x, y, front + 0.06); t.box('white', 10, 0.12, 0.46, x, y + 0.17, front + 0.12); }
    t.box('stone', 9.7, 1.1, 0.4, x, 0.55, front + 0.05);
    // two storeys of three-sided bay
    for (const [y0, hh] of [[3.7, 4.1], [8.1, h - 8.3]]) {
      t.add(c, new THREE.CylinderGeometry(2.4, 2.4, hh, 6, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 0.62).translate(bx, y0 + hh / 2, front));
      for (const [dy, r] of [[0.14, 2.6], [hh, 2.68]]) t.add('white', new THREE.CylinderGeometry(r, r, 0.24, 6, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 0.64).translate(bx, y0 + dy, front));
      // CylinderGeometry facets start at -90 degrees: their centres sit at -60, 0 and 60
      for (const a of [-Math.PI / 3, 0, Math.PI / 3]) {
        const q = new THREE.Vector2(Math.sin(a) * 2.08, Math.cos(a) * 2.08 * 0.62), turn = Math.atan2(Math.sin(a) * 0.62, Math.cos(a));
        sashWindow(t, bx + q.x, y0 + hh * 0.52, front + q.y, turn, a ? 1.15 : 1.5, Math.min(2.5, hh * 0.62));
      }
    }
    sashWindow(t, door, 5.6, front, 0, 1.5, 2.4); sashWindow(t, door, 9.9, front, 0, 1.5, 2.1);
    // panelled garage door under the bay, and a stoop up to the porch
    t.box('white', 3.6, 2.8, 0.14, bx, 1.4, front + 0.06); for (let k = 0; k < 5; k++) t.box('dark', 3.4, 0.05, 0.05, bx, 0.45 + k * 0.52, front + 0.15);
    for (let k = 0; k < 6; k++) t.box('stone', 2.2, 0.2, 0.34, door, 0.1 + k * 0.2, front + 2.2 - k * 0.32);
    t.box('stone', 2.4, 0.2, 1.1, door, 1.25, front + 0.5); t.box('dark', 1.3, 2.3, 0.12, door, 2.5, front + 0.07); t.box('white', 1.6, 0.18, 0.2, door, 3.75, front + 0.1);
    for (const s of [-1, 1]) { t.cyl('white', 0.1, 0.13, 2.6, door + s * 1.05, 2.65, front + 0.9, 10); t.box('white', 0.06, 0.06, 2, door + s * 1.1, 2.0, front + 1.3); }
    const hood = new THREE.Shape(); hood.moveTo(-1.5, 0); hood.lineTo(1.5, 0); hood.lineTo(0, 0.9); t.add('white', extrude(hood, 1.4).translate(door, 3.95, front + 0.6));
    // cornice on brackets, gable, roof
    t.box('white', 10, 0.35, 10.4, x, h + 0.1, -2); t.box('white', 10.3, 0.15, 10.7, x, h + 0.34, -2);
    for (let u = -4.5; u <= 4.6; u += 0.75) t.box('white', 0.18, 0.45, 0.3, x + u, h - 0.25, front + 0.14);
    const gable = new THREE.Shape(); gable.moveTo(-4.8, 0); gable.lineTo(4.8, 0); gable.lineTo(0, 5.4); t.add(c, extrude(gable, 10).translate(x, h + 0.4, -2));
    const len = Math.hypot(4.8, 5.4), tilt = Math.atan2(5.4, 4.8);
    for (const s of [-1, 1]) {
      t.add('slate', new THREE.BoxGeometry(len + 0.5, 0.18, 10.5).rotateZ(-s * tilt).translate(x + s * 2.48, h + 3.22, -2));
      t.add('white', new THREE.BoxGeometry(len + 0.5, 0.34, 0.24).rotateZ(-s * tilt).translate(x + s * 2.4, h + 3.1, front + 0.28));
    }
    sashWindow(t, x, h + 2.2, front, 0, 1.4, 1.7); t.cyl('white', 0.05, 0.12, 1.6, x, h + 6.6, front, 8);
  });
}
function palaceOfFineArts(t) { // terracotta dome on an open colonnade
  const arch = { a: 4.2, spring: 14.5, k: 0 };
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + TAU / 16, x = Math.cos(a) * 14, z = Math.sin(a) * 14;
    for (const u of [-1.2, 1.2]) { const px = x - Math.sin(a) * u, pz = z + Math.cos(a) * u; t.cyl('stone', 0.72, 0.86, 19, px, 11.6, pz, 16); t.cyl('stone', 1.15, 0.72, 1.3, px, 21.7, pz, 16); t.cyl('stone', 1.0, 1.05, 0.5, px, 2.3, pz, 16); }
    t.box('stone', 4.4, 2, 4.4, x, 1, z, -a); t.box('stone', 4.6, 1, 4.6, x, 22.8, z, -a);
    const mid = i * TAU / 8 + TAU / 8, r = 14 * Math.cos(TAU / 16);
    archWall({ add: (m, g) => t.add(m, g.rotateY(Math.PI / 2 - mid).translate(Math.cos(mid) * r, 0, Math.sin(mid) * r)) }, 'stone', 10.8, 8, 1.4, { a: 4.4, spring: 0.01, k: 0 }, 0, 15.6, 0);
    t.add('stone', new THREE.BoxGeometry(0.55, 11, 0.9).rotateZ(0).translate(0, 0, 0).rotateY(-a).translate(Math.cos(a) * 12.6, 31, Math.sin(a) * 12.6));
  }
  for (const [y, rad] of [[23.6, 16.4], [27.4, 16.7], [31, 13.4]]) t.cyl('stone', rad, rad, 0.5, 0, y, 0, 32);
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16; t.add('stone', new THREE.TorusGeometry(12.45, 0.18, 5, 20, Math.PI / 2).scale(1, 0.85, 1).rotateY(a).translate(0, 31, 0)); }
  t.cyl('stone', 16, 16, 4, 0, 25.2, 0, 8, Math.PI / 8); t.cyl('stone', 13, 13, 4, 0, 29, 0, 24);
  t.add('vermilion', new THREE.SphereGeometry(12.4, 28, 12, 0, TAU, 0, Math.PI / 2).scale(1, 0.85, 1).translate(0, 31, 0));
  t.cyl('lit', 2, 2, 1.6, 0, 42, 0, 12);
  for (const x of [-32, -26, -20, 20, 26, 32]) t.cyl('stone', 0.9, 1.0, 15, x, 7.5, -6, 10);
  for (const x of [-26, 26]) t.box('stone', 17, 2.2, 3.4, x, 16, -6);
}
function goldenGateBridge(scene, M, centre) { // stepped Art Deco towers, four portal struts, sagging cables, deck truss, open water
  for (const offset of [-105, 105]) {
    const t = landmark(scene, M, centre + offset, 0);
    for (const x of [-12, 12]) {
      let y = 0; for (const [w, d, h] of [[4.6, 7, 14], [3.6, 5.6, 26], [3, 4.6, 22], [2.4, 3.8, 18]]) { t.box('gate', w, h, d, x, y + h / 2); for (const u of [-1, 1]) t.box('gate', 0.35, h, d + 0.5, x + u * w * 0.24, y + h / 2); y += h; }
      t.box('gate', 3.2, 1.2, 4.6, x, 80.5); t.box('red', 0.6, 0.6, 0.6, x, 81.6);
    }
    for (const [y, h] of [[12, 3.6], [39, 3.4], [59, 3], [77, 2.8]]) { t.box('gate', 24, h, 3.2, 0, y); t.box('gate', 22, 0.4, 3.6, 0, y - h / 2 - 0.5); }
    t.done();
  }
  // cable height above the deck: parabola between towers, side spans run down to the anchorages
  const cableY = u => Math.abs(u) <= 105 ? 7 + 74 * (u / 105) ** 2 : 81 - 0.74 * (Math.abs(u) - 105);
  for (let from = -210; from < 210; from += 70) {
    const t = landmark(scene, M, centre + from + 35, 0);
    t.group.position.set(0, 0, 0); t.group.rotation.y = 0;
    const at = (u, lat, y) => { const q = posAt(centre + u, lat); return V3(q.x, y, q.z); };
    for (const lat of [-12, 12]) for (let u = from; u < from + 70; u += 7) {
      t.strut('gate', at(u, lat, cableY(u)), at(u + 7, lat, cableY(u + 7)), 0.42);
      t.strut('gate', at(u, lat, 1.2), at(u, lat, cableY(u)), 0.07);
      for (const y of [0.55, 1.25]) t.strut('gate', at(u, lat * 0.875, y), at(u + 7, lat * 0.875, y), 0.09);
      t.strut('gate', at(u, lat * 0.875, 0), at(u, lat * 0.875, 1.25), 0.1);
    }
    t.done();
  }
  for (let u = -210; u < 210; u += 7) for (const side of [-1, 1]) { const q = posAt(centre + u + 3.5, side * 10.5); colliderAdd({ kind: 'box', x: q.x, z: q.z, hw: 0.14, hd: 3.65, c: q.tz, s: q.tx }); }
}
function marinHeadlands(scene, M, from, to) { // bare coastal hills either side of US 101
  const r = localRand(101);
  for (const side of [-1, 1]) for (let s = from; s < to; s += 60) {
    const h = 14 + r() * 30, t = landmark(scene, M, s, side * (62 + r() * 25));
    crag(t, 44, h, 30 + r() * 12, 0, -2, -8, 100 + s + side);
    for (let i = 0; i < 7; i++) t.add('leaf', shrubClump(1.4 + r() * 1.8, i + s).translate(r() * 60 - 30, 1.2, 20 + r() * 26));
    for (let i = 0; i < 3; i++) t.add('rock', new THREE.IcosahedronGeometry(1 + r() * 1.6, 0).translate(r() * 60 - 30, 0.4, 36 + r() * 10));
    t.done();
  }
}

// Each waterfront uses the same continuous, bevelled profile. The cap, face and
// wet toe share a single material and can be culled in short sections.
const QUAY_PROFILE = {
  nyc: { name: 'East River quay', height: 0.86, colors: [0x958674, 0x8a8275, 0x968d7e, 0xc2b4a0, 0xa89c8a, 0x867b6e, 0x514b43] },
  miami: { name: 'Biscayne seawall', cap: 0xd5c6ac, face: 0xb9aa90, wet: 0x645c48, height: 0.72 },
  london: { name: 'Thames embankment', cap: 0xa9a59a, face: 0x817c73, wet: 0x494640, height: 0.86 },
  hongkong: { name: 'Harbour seawall', cap: 0xa7ada7, face: 0x898e87, wet: 0x494c43, height: 0.78 },
  tokyo: { name: 'Sumida embankment', cap: 0xb5b8b4, face: 0x91958e, wet: 0x535951, height: 0.78 },
  sf: { name: 'Bay seawall', cap: 0xb1a696, face: 0x928778, wet: 0x504b44, height: 0.76 },
  sydney: { name: 'Harbour seawall', cap: 0xc6ac8e, face: 0x988673, wet: 0x565048, height: 0.78 },
};
function shoreQuay(scene, first, last, side, mat, profile) {
  const step = Math.ceil(90 / W.ds), edge = WALK + 0.6;
  const { cap, face, wet, height } = profile;
  const colors = profile.colors || [face, face, face, cap, cap, face, wet];
  const courses = [
    [-0.68, -0.53, 0.06, 0.06],
    [-0.53, -0.47, 0.06, height - 0.04],
    [-0.47, -0.43, height - 0.04, height],
    [-0.43, 0.058, height, height],
    [0.058, 0.091, height, height - 0.05],
    [0.091, 0.15, height - 0.05, 0.025],
    [0.15, 0.22, 0.025, -0.41],
  ];
  for (let start = first; start < last; start += step) {
    const end = Math.min(start + step, last), pieces = [];
    for (const [i, [a, b, ya, yb]] of courses.entries()) {
      const g = side > 0 ? ribbon(edge + a, edge + b, ya, yb, 0, 1, 4, false, start, end)
        : ribbon(-edge - b, -edge - a, yb, ya, 0, 1, 4, false, start, end);
      const tint = new Float32Array(g.attributes.position.count * 3), color = C(colors[i]);
      for (let j = 0; j < tint.length; j += 3) color.toArray(tint, j);
      g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
      pieces.push(new THREE.Mesh(g, mat));
    }
    const m = weld(pieces);
    m.name = profile.name;
    m.receiveShadow = true;
    scene.add(m);
    for (const { geometry } of pieces) geometry.dispose();
  }
}

// low wall along every cleared stretch so a gap in the buildings is never a way off the road
function placeWalls(scene, M) {
  const city = CITY(), sea = city.water;
  if (sea.length) {
    const profile = QUAY_PROFILE[W.map.city] || QUAY_PROFILE.sf;
    const mat = weathered(new THREE.MeshStandardMaterial({ roughness: 0.86, vertexColors: true }), 'stone',
      { scale: 4.2, strength: 0.55, bump: 0.75 });
    mat.name = profile.name;
    for (const [a, b, side] of sea) {
      const first = Math.floor(a * W.L / W.ds), last = Math.ceil(b * W.L / W.ds);
      if (city.bridge) {
        const centre = city.bridge.at * W.L;
        const start = Math.floor((centre - 210) / W.ds), end = Math.ceil((centre + 210) / W.ds);
        shoreQuay(scene, first, Math.min(last, start), side, mat, profile);
        shoreQuay(scene, Math.max(first, end), last, side, mat, profile);
      } else {
        shoreQuay(scene, first, last, side, mat, profile);
      }
    }
  }
  const rockMats = [], stoneMats = [], pavingMats = [];
  const o = new THREE.Object3D(), parent = new THREE.Matrix4(), local = new THREE.Matrix4();
  const pushBox = (arr, x, y, z) => { local.makeTranslation(x, y, z); arr.push(new THREE.Matrix4().multiplyMatrices(parent, local)); };
  for (const side of [-1, 1]) for (let s = 0; s < W.L; s += 6) {
    if (!placeClear(s + 3, side) || goldenGate(s + 3)) continue;
    const q = posAt(s + 3, side * (WALK + 0.3));
    colliderAdd({ kind: 'box', x: q.x, z: q.z, hw: 0.25, hd: 3.1, c: q.tz, s: q.tx });
    const waterfront = sea.some(([a, b, k]) => k === side && inSpan(lapF(s + 3), a, b));
    if (waterfront) continue;
    o.position.set(q.x, 0, q.z); o.rotation.set(0, Math.atan2(-side * q.tz, side * q.tx), 0); o.scale.set(1, 1, 1);
    o.updateMatrix(); parent.copy(o.matrix);
    pushBox(rockMats, 0, 0.425, 0);
    pushBox(stoneMats, 0, 0.92, 0);
    const beachfront = W.beachSpans?.some(([a, b, k]) => k === side && s + 3 > a && s + 3 < b);
    if (!beachfront && !placeHeadlands(s)) pushBox(pavingMats, 0, 0.05, -11.2);
  }
  const addWallInst = (arr, geo, mat, cast) => {
    if (!arr.length) return;
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    for (let i = 0; i < arr.length; i++) im.setMatrixAt(i, arr[i]);
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = true; im.castShadow = cast; im.frustumCulled = false;
    scene.add(im);
  };
  addWallInst(rockMats, new THREE.BoxGeometry(6.1, 0.85, 0.45), M.rock, true);
  addWallInst(stoneMats, new THREE.BoxGeometry(6.2, 0.14, 0.6), M.stone, true);
  addWallInst(pavingMats, new THREE.BoxGeometry(6.3, 0.12, 22), M.paving, false);
}

function cullPlaces(x, z) {
  for (const p of PLACES.groups) {
    p.g.visible = (p.x - x) ** 2 + (p.z - z) ** 2 < 620 * 620 && !CM.chunks.get(p.modelChunk)?.live;
  }
}

// Shared window bays keep the street-facing detail to one draw per material.
function buildNycKit(scene, M) {
  const importBlock = cityModelsEnabled();
  if (importBlock) claimBlock(8, 109, 1, 1.6);
  const sites = [[16, 4], [33, 5], [50, 4], [67, 6], [84, 5], [101, 4]];
  const shell = new THREE.Group();
  shell.name = 'Central Park South storefronts';
  scene.add(shell);
  const center = posAt(56, 15.1);
  PLACES.groups.push({ g: shell, x: center.x, z: center.z, modelChunk: importBlock ? 0 : undefined });
  const front = [], signs = [], apartments = [[], []];
  for (const [s, floors] of sites) {
    const q = posAt(s, 15.1), angle = Math.atan2(-q.tz, q.tx);
    const building = new THREE.Object3D();
    building.position.set(q.x, 0, q.z);
    building.rotation.y = angle;
    shell.add(building);
    building.updateMatrix();
    const style = s === 33 ? 0 : s === 67 ? 1 : -1;
    const core = landmark(building, M, s, 15.1);
    // Construct in building-local coordinates and keep the fallback facade behind the kit.
    core.group.position.set(0, 0, 0);
    core.group.rotation.y = 0;
    core.box('brick', 15.9, floors * 3 + 0.08, 12, 0, floors * 1.5, -6.23);
    core.box('stone', 16.15, 0.28, 12.2, 0, floors * 3 + 0.02, -6.09);
    core.box('dark', 7.2, 1.25, 4.4, 1, floors * 3 + 0.75, -7.2);
    core.done();
    for (let floor = 0; floor < floors; floor++) {
      if (floor > 0 && style >= 0) {
        for (let bay = 0; bay < 5; bay++) {
          const module = new THREE.Matrix4().makeScale(1.06, 1, 1).setPosition((bay - 1.5) * 3.18, floor * 3, 0.045);
          apartments[style].push(building.matrix.clone().multiply(module));
        }
      }
      for (let x = -7; x <= 7; x += 2) {
        const kind = floor === 0 ? 'shop' : 'square';
        front.push({ kind, style, matrix: building.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(x, floor * 3, 0)) });
      }
    }
    const stop = posAt(s + 4, ROAD_HALF + 1.15);
    signs.push(new THREE.Matrix4().makeRotationY(angle).setPosition(stop.x, 0, stop.z));
    const back = posAt(s, 21.35);
    colliderAdd({ kind: 'box', x: back.x, z: back.z, hw: 7.95, hd: 6,
      c: Math.cos(angle), s: Math.sin(angle) });
  }

  const script = document.createElement('script');
  script.src = 'models/nyc-kit.js';
  script.onload = async () => {
    const data = window.NYC_KIT_ASSET;
    delete window.NYC_KIT_ASSET;
    script.remove();
    if (!data) return;
    const imported = await loadUrbanApartments();
    const decode = (value, ArrayType) => new ArrayType(Uint8Array.from(atob(value), char => char.charCodeAt(0)).buffer);
    const loadMap = url => {
      const map = new THREE.TextureLoader().load(url);
      map.flipY = false;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.encoding = THREE.sRGBEncoding;
      map.anisotropy = 4;
      return map;
    };
    const maps = { brick: loadMap(data.textures.brick), trim: loadMap(data.textures.trim) };
    const materials = {
      brick: new THREE.MeshStandardMaterial({ map: maps.brick, roughness: 0.92 }),
      trim: new THREE.MeshStandardMaterial({ map: maps.trim, roughness: 0.82 }),
      store: new THREE.MeshStandardMaterial({ map: maps.trim, color: 0x929f97, roughness: 0.69 }),
      glass: roomGlass(0.44, false),
      storeGlass: roomGlass(0.65, true),
    };
    const makeGeometry = (pos, nor) => {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(decode(pos, Float32Array), 3));
      geom.setAttribute('normal', new THREE.BufferAttribute(decode(nor, Int8Array), 3, true));
      return geom;
    };
    const batch = (geom, mat, matrices) => {
      const mesh = new THREE.InstancedMesh(geom, mat, matrices.length);
      matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
      mesh.computeBoundingSphere?.();
      mesh.frustumCulled = false; // The route culls this short block as a group.
      mesh.receiveShadow = true;
      shell.add(mesh);
      return mesh;
    };
    const projectWindow = geometry => {
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      const width = Math.max(max.x - min.x, 0.001), height = Math.max(max.y - min.y, 0.001);
      const positions = geometry.getAttribute('position');
      const uv = [];
      for (let i = 0; i < positions.count; i++) {
        uv.push((positions.getX(i) - min.x) / width, (positions.getY(i) - min.y) / height);
      }
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return geometry;
    };
    if (imported) {
      imported.children.forEach(piece => {
        const matrices = apartments[piece.name.includes('_double_') ? 1 : 0];
        piece.traverse(mesh => {
          if (!mesh.isMesh) return;
          if (mesh.material.name.endsWith('_glass')) {
            batch(projectWindow(mesh.geometry.clone()), materials.glass, matrices);
          } else batch(mesh.geometry, mesh.material, matrices);
        });
      });
      shell.userData.importedApartments = true;
    }
    for (const kind of ['square', 'shop']) {
      const matrices = front.filter(tile => tile.kind === kind && (kind === 'shop' || !imported || tile.style < 0))
        .map(tile => tile.matrix);
      for (const [material, pos, nor, uv, indices] of data[kind]) {
        const geom = makeGeometry(pos, nor);
        if (material === 'glass') projectWindow(geom);
        else geom.setAttribute('uv', new THREE.BufferAttribute(decode(uv, Float32Array), 2));
        geom.setIndex(new THREE.BufferAttribute(decode(indices, Uint16Array), 1));
        const key = material === 'glass' && kind === 'shop' ? 'storeGlass' : material;
        batch(geom, materials[key], matrices);
      }
    }
    const [positions, normals, colors] = data.sign;
    const sign = makeGeometry(positions, normals);
    sign.setAttribute('color', new THREE.BufferAttribute(decode(colors, Uint8Array), 3, true));
    batch(sign, new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true }), signs);
    shell.userData.kitReady = true;
  };
  script.onerror = () => script.remove();
  document.head.append(script);
}

let urbanApartments;
function loadUrbanApartments() {
  if (!urbanApartments) urbanApartments = new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'models/urban-apartments.js';
    script.onload = () => {
      const data = window.URBAN_APARTMENTS;
      delete window.URBAN_APARTMENTS;
      script.remove();
      if (!data) { resolve(null); return; }
      new THREE.GLTFLoader().parse(JSON.stringify(data), '', asset => resolve(asset.scene), () => resolve(null));
    };
    script.onerror = () => { script.remove(); resolve(null); };
    document.head.append(script);
  });
  return urbanApartments;
}
