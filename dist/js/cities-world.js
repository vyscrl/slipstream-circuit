'use strict';
// ---------- World Tour cities: London, Paris, Dubai, Hong Kong, Sydney ----------
// Same layout rules as cities.js. Everything stands behind the kerb or passes well overhead.

function clockFace(t, x, y, z, ry, size) {
  const face = canvasTex(128, 128, c => { c.fillStyle = '#fff0c0'; c.beginPath(); c.arc(64, 64, 62, 0, TAU); c.fill(); c.strokeStyle = '#2a2212'; c.lineWidth = 6; c.stroke(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.beginPath(); c.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); c.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55); c.stroke(); } c.lineWidth = 7; c.beginPath(); c.moveTo(36, 46); c.lineTo(64, 64); c.lineTo(64, 18); c.stroke(); }, { repeat: false });
  t.panel(face, size, size, x, y, z, ry, 1.7).material.transparent = true;
}

// ----- London -----
function bigBen(t) {
  t.box('stone', 62, 20, 16, 30, 10, -6); for (let x = 4; x <= 58; x += 6) { t.box('lit', 2, 7, 0.2, x, 8, 2.1); t.cyl('stone', 0.2, 0.9, 6, x + 3, 23, 1.6, 6); }
  t.box('stone', 14, 62, 14, -10, 31);
  for (let y = 8; y < 58; y += 9) for (const x of [-13, -10, -7]) t.box('lit', 1.1, 5, 0.2, x, y, 7.1);
  t.box('dark', 16, 1.4, 16, -10, 62.6); t.box('stone', 15.4, 13, 15.4, -10, 70);
  clockFace(t, -10, 70, 7.85, 0, 10.5); clockFace(t, -2.2, 70, 0, Math.PI / 2, 10.5); clockFace(t, -17.8, 70, 0, -Math.PI / 2, 10.5);
  t.box('dark', 16.4, 1.4, 16.4, -10, 77.2); t.box('lit', 11, 4, 11, -10, 80); t.cyl('dark', 0.4, 9.6, 16, -10, 90, 0, 4, Math.PI / 4); t.cyl('lit', 0.3, 0.3, 7, -10, 101.5, 0, 6);
}
function londonEye(t) {
  const y = 66, R = 56;
  t.add('steel', new THREE.TorusGeometry(R, 0.7, 8, 72).translate(0, y, 0));
  t.add('coolLit', new THREE.TorusGeometry(R - 1.4, 0.22, 5, 72).translate(0, y, 0));
  for (let i = 0; i < 32; i++) { const a = i * TAU / 32; t.strut('steel', V3(0, y, 0), V3(Math.cos(a) * R, y + Math.sin(a) * R, 0), 0.1); t.add('lit', new THREE.SphereGeometry(1.7, 10, 6).scale(1.3, 1, 1).translate(Math.cos(a) * (R + 2.4), y + Math.sin(a) * (R + 2.4), 0)); }
  t.cyl('dark', 3, 3, 8, 0, y, 0, 16);
  for (const x of [-22, 22]) t.strut('steel', V3(x, 0, -20), V3(0, y, -3), 1.3);
}
function shard(t) {
  t.cyl('glass', 1.2, 24, 190, 0, 95, 0, 4, Math.PI / 4);
  for (let y = 14; y < 180; y += 13) { const r = 24 - 22.8 * y / 190; t.cyl('coolLit', r + 0.15, r + 0.15, 0.3, 0, y, 0, 4, Math.PI / 4); }
  for (const x of [-1.4, 1.4]) t.strut('steel', V3(x, 180, 0), V3(x * 0.3, 206, 0), 0.25);
}
function stPauls(t) {
  t.box('stone', 60, 22, 24, 0, 11, -6); for (let x = -26; x <= 26; x += 5.2) { t.cyl('stone', 0.8, 0.9, 18, x, 10, 7.5, 10); t.box('lit', 2.2, 6, 0.2, x + 2.6, 7, 6.1); }
  t.cyl('stone', 15, 15, 12, 0, 28, -6, 28); t.add('copper', new THREE.SphereGeometry(15, 28, 14, 0, TAU, 0, Math.PI / 2).scale(1, 1.15, 1).translate(0, 34, -6));
  t.cyl('stone', 3, 3.4, 8, 0, 55, -6, 12); t.add('lit', new THREE.SphereGeometry(1.6, 10, 8).translate(0, 61, -6)); t.box('lit', 0.4, 4, 0.4, 0, 64, -6); t.box('lit', 2, 0.4, 0.4, 0, 64.6, -6);
  for (const x of [-23, 23]) { t.box('stone', 9, 36, 9, x, 18, 2); t.cyl('copper', 0.4, 4.6, 9, x, 40.5, 2, 12); }
}
function towerBridge(scene, M, centre) { // two gothic stone towers, high walkways, suspension chains in pale blue
  for (const offset of [-55, 55]) {
    const t = landmark(scene, M, centre + offset, 0);
    for (const x of [-13.5, 13.5]) {
      t.box('stone', 6, 40, 8, x, 20); for (let y = 8; y < 36; y += 7) t.box('lit', 1.6, 3.4, 8.2, x, y);
      for (const u of [-2.6, 2.6]) for (const z of [-3.6, 3.6]) t.cyl('stone', 0.2, 0.9, 9, x + u, 44.5, z, 6);
      t.cyl('copper', 0.3, 3.4, 9, x, 45, 0, 4, Math.PI / 4);
    }
    t.box('stone', 22, 8, 7, 0, 30); t.box('lit', 20, 0.3, 7.2, 0, 25.8); t.box('sky', 22, 1.6, 3, 0, 37);
    t.done();
  }
  const height = u => { const a = Math.abs(u); return a < 55 ? 36 : Math.max(3, 36 - 33 * Math.sin(Math.min(1, (a - 55) / 130) * Math.PI / 2)); };
  for (let from = -210; from < 210; from += 70) {
    const t = landmark(scene, M, centre + from + 35, 0);
    t.group.position.set(0, 0, 0); t.group.rotation.y = 0;
    const at = (u, lat, y) => { const q = posAt(centre + u, lat); return V3(q.x, y, q.z); };
    for (const lat of [-12.8, 12.8]) for (let u = from; u < from + 70; u += 7) {
      if (Math.abs(u + 3.5) > 55) { t.strut('sky', at(u, lat, height(u)), at(u + 7, lat, height(u + 7)), 0.36); t.strut('sky', at(u, lat, 1.2), at(u, lat, height(u)), 0.08); }
      t.strut('sky', at(u, lat * 0.875, 1.2), at(u + 7, lat * 0.875, 1.2), 0.11); t.strut('white', at(u, lat * 0.875, 0), at(u, lat * 0.875, 1.2), 0.11);
    }
    t.done();
  }
  railColliders(centre);
}
function railColliders(centre) { for (let u = -210; u < 210; u += 7) for (const side of [-1, 1]) { const q = posAt(centre + u + 3.5, side * 10.5); colliderAdd({ kind: 'box', x: q.x, z: q.z, hw: 0.14, hd: 3.65, c: q.tz, s: q.tx }); } }

// ----- Paris -----
function eiffel(t) { // four curved legs meeting in a lattice needle, floodlit gold
  const half = y => 2.2 + 30 * Math.pow(Math.max(0, 1 - y / 190), 2.6), corners = [[-1, -1], [-1, 1], [1, 1], [1, -1]];
  const at = (i, y) => V3(corners[i % 4][0] * half(y), y, corners[i % 4][1] * half(y));
  for (let y = 0; y < 180; y += 10) for (let i = 0; i < 4; i++) {
    t.strut('gold', at(i, y), at(i, y + 10), y < 60 ? 1.4 : 0.6); t.strut('gold', at(i, y), at(i + 1, y + 10), 0.22); t.strut('gold', at(i + 1, y), at(i, y + 10), 0.22); t.strut('gold', at(i, y + 10), at(i + 1, y + 10), 0.3);
  }
  for (const [y, h] of [[36, 4], [74, 3], [176, 3]]) t.box('gold', half(y) * 2.5, h, half(y) * 2.5, 0, y);
  for (const f of [0, Math.PI / 2]) for (const s of [-1, 1]) t.add('gold', new THREE.TorusGeometry(17, 0.8, 6, 32, Math.PI).translate(0, 13, s * 24).rotateY(f));
  t.cyl('gold', 0.3, 1.6, 26, 0, 193, 0, 8); t.add('lit', new THREE.SphereGeometry(2, 8, 6).translate(0, 180, 0));
}
function arcDeTriomphe(t) { // wide enough to drive through: the piers stand on the pavements
  for (const x of [-17, 17]) { t.box('stone', 8, 24, 11, x, 12); t.box('stone', 8.8, 1.4, 11.8, x, 18); for (const f of [-1, 1]) t.box('lit', 3.6, 6, 0.2, x, 9, f * 5.65); colliderAdd({ kind: 'circle', x: t.q.x + t.q.tz * x, z: t.q.z - t.q.tx * x, r: 3 }); }
  t.add('stone', new THREE.TorusGeometry(14, 1.5, 8, 32, Math.PI).scale(1, 0.55, 1).translate(0, 18.6, 5)); t.add('stone', new THREE.TorusGeometry(14, 1.5, 8, 32, Math.PI).scale(1, 0.55, 1).translate(0, 18.6, -5));
  t.box('stone', 42, 9, 11, 0, 31); t.box('stone', 45, 1.6, 13, 0, 36.2); t.box('stone', 42.6, 0.8, 11.6, 0, 27); t.box('lit', 26, 0.2, 9, 0, 26.4);
}
function louvre(t) {
  const pane = (s, x, z) => { t.cyl('glass', 0.1, s, s * 0.95, x, s * 0.475, z, 4, Math.PI / 4); const k = s * Math.SQRT1_2; for (const [u, v] of [[-k, -k], [-k, k], [k, k], [k, -k]]) t.strut('lit', V3(x + u, 0.2, z + v), V3(x, s * 0.96, z), 0.16); };
  pane(17, 0, 4); pane(5.5, -24, 8); pane(5.5, 24, 8);
  for (const [x, z, w, d] of [[0, -26, 80, 13], [-44, -4, 13, 36], [44, -4, 13, 36]]) { t.box('limestone', w, 17, d, x, 8.5, z); t.box('dark', w + 0.6, 4, d + 0.6, x, 19, z); t.box('lit', w + 0.3, 0.3, d + 0.3, x, 17, z); }
}

// ----- Dubai -----
function burjKhalifa(t) {
  let y = 0, r = 22;
  for (let k = 0; k < 11; k++) { const h = 34 - k * 1.6; t.cyl('glass', r * 0.93, r, h, 0, y + h / 2, 0, 9, k * 0.7); t.cyl('steel', r * 0.95, r * 0.95, 0.8, 0, y + h, 0, 9, k * 0.7); for (let a = 0; a < 3; a++) { const g = a * TAU / 3 + k * 0.25; t.cyl('office', r * 0.36, r * 0.42, h * (0.55 + 0.15 * a), Math.cos(g) * r * 0.85, y + h * 0.3, Math.sin(g) * r * 0.85, 9); } y += h; r *= 0.83; }
  t.cyl('steel', 0.3, r, 60, 0, y + 30, 0, 9); t.box('red', 0.9, 0.9, 0.9, 0, y + 61);
}
function burjAlArab(t) { // the sail on its island
  const sail = new THREE.Shape(); sail.moveTo(-14, 0); sail.lineTo(-14, 118); sail.quadraticCurveTo(30, 86, 26, 0);
  t.add('sail', new THREE.ExtrudeGeometry(sail, { depth: 9, bevelEnabled: false, curveSegments: 20 }).translate(0, 4, -4.5));
  t.cyl('white', 0.9, 1.6, 138, -15, 71, 0, 10); for (let y = 12; y < 100; y += 9) t.strut('coolLit', V3(-14, y, 5), V3(Math.min(24, 26 - y * y * 0.0022), y - 5, 5), 0.3);
  t.cyl('white', 7, 7, 1.4, 4, 108, 2, 20); t.cyl('rock', 34, 40, 4, 4, 1, 0, 24); t.box('red', 0.8, 0.8, 0.8, -15, 141);
}
function dubaiFrame(t) {
  for (const x of [-24, 24]) { t.box('gold', 8, 96, 7, x, 48); for (let y = 6; y < 92; y += 6) t.box('lit', 3, 1.2, 7.2, x, y); }
  t.box('gold', 56, 9, 7, 0, 100.5); t.box('coolLit', 40, 1, 7.2, 0, 97);
}

// ----- Hong Kong -----
function bankOfChina(t) {
  const prism = (x, z, h, turn) => {
    t.cyl('glass', 11, 11, h, x, h / 2, z, 3, turn);
    const p = i => { const a = turn + i * TAU / 3; return [x + Math.sin(a) * 11.2, z + Math.cos(a) * 11.2]; };
    for (let i = 0; i < 3; i++) for (let y = 0; y + 26 <= h; y += 26) { const a = p(i), b = p(i + 1); t.strut('coolLit', V3(a[0], y, a[1]), V3(b[0], y + 26, b[1]), 0.22); t.strut('coolLit', V3(b[0], y, b[1]), V3(a[0], y + 26, a[1]), 0.22); }
  };
  prism(0, 0, 182, 0); prism(-9, 5, 104, Math.PI / 3); prism(9, 5, 130, -Math.PI / 3);
  for (const x of [-3, 3]) t.cyl('steel', 0.2, 0.35, 42, x, 203, 0, 6);
}
function ifc(t) {
  t.cyl('office', 13, 16, 190, 0, 95, 0, 8, Math.PI / 8);
  for (let y = 30; y < 180; y += 30) t.cyl('steel', 16.2 - y * 0.015, 16.2 - y * 0.015, 1.2, 0, y, 0, 8, Math.PI / 8);
  for (let i = 0; i < 14; i++) { const a = i * TAU / 14; t.strut('lit', V3(Math.sin(a) * 12, 188, Math.cos(a) * 12), V3(Math.sin(a) * 8, 208, Math.cos(a) * 8), 0.45); }
}
function victoriaPeak(t) {
  t.add('hill', new THREE.IcosahedronGeometry(1, 3).scale(210, 105, 80).translate(0, -8, -30));
  const r = localRand(852); for (let i = 0; i < 260; i++) { const x = r() * 340 - 170, y = r() * r() * 62; t.box(r() < 0.6 ? 'lit' : 'coolLit', 1.2, 1.6 + r() * 3, 1.2, x, y, 45 - y * 0.55); }
  t.box('white', 20, 7, 10, 0, 100, -30); t.box('amber', 21, 2, 11, 0, 100, -30);
}
function harbourBoats(t) { // red-sailed junk and a green-hulled ferry
  t.add('brick', new THREE.BoxGeometry(22, 3.4, 7).translate(-14, 1.6, 0)); t.box('brick', 6, 3, 6, -23, 4.6);
  for (const [x, h] of [[-19, 17], [-11, 22], [-4, 13]]) { t.cyl('trunk', 0.2, 0.25, h, x, h / 2 + 3, 0, 6); const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(8, h * 0.45, 0.5, h * 0.86); s.lineTo(-1.5, h * 0.1); t.add('vermilion', new THREE.ShapeGeometry(s).translate(x, 6, 0.25)); t.add('vermilion', new THREE.ShapeGeometry(s).rotateY(Math.PI).translate(x, 6, -0.25)); }
  t.box('leaf', 24, 3, 8, 20, 1.5, 12); t.box('white', 20, 3.2, 7, 20, 4.6, 12); t.box('lit', 18, 1.3, 7.2, 20, 4.8, 12); t.box('leaf', 14, 0.8, 6, 20, 6.8, 12);
}

// ----- Sydney -----
function operaHouse(t) {
  t.box('paving', 92, 5, 46, 0, 2.5); t.box('stone', 80, 3, 38, 0, 6.5); t.box('lit', 80.4, 0.5, 38.4, 0, 5.3);
  const shell = (x, z, s, face) => {
    const g = new THREE.SphereGeometry(s, 20, 14, 0, Math.PI * 0.62, 0, Math.PI * 0.5).scale(0.62, 1.45, 1).rotateY(face > 0 ? Math.PI * 0.69 : -Math.PI * 0.31);
    t.add('sail', g.translate(x, 8, z));
  };
  for (const [z, x0, k] of [[-9, -22, 1], [10, 6, 0.82]]) { shell(x0, z, 20 * k, 1); shell(x0 + 13 * k, z, 16 * k, 1); shell(x0 + 24 * k, z, 12 * k, 1); shell(x0 - 9 * k, z, 10 * k, -1); }
}
function harbourBridge(scene, M, centre) { // the Coathanger: twin steel arches, hangers down to the deck, stone pylons
  const top = u => 78 - 62 * (u / 130) ** 2, low = u => 56 - 54 * (u / 130) ** 2;
  for (let from = -140; from < 140; from += 70) {
    const t = landmark(scene, M, centre + from + 35, 0);
    t.group.position.set(0, 0, 0); t.group.rotation.y = 0;
    const at = (u, lat, y) => { const q = posAt(centre + u, lat); return V3(q.x, y, q.z); };
    for (let u = from; u < from + 70; u += 10) {
      if (Math.abs(u + 5) > 130) continue;
      for (const lat of [-13, 13]) {
        t.strut('steel', at(u, lat, top(u)), at(u + 10, lat, top(u + 10)), 0.6); t.strut('steel', at(u, lat, low(u)), at(u + 10, lat, low(u + 10)), 0.6);
        t.strut('steel', at(u, lat, low(u)), at(u, lat, top(u)), 0.22); t.strut('steel', at(u, lat, low(u)), at(u + 10, lat, top(u + 10)), 0.18);
        if (low(u) > 6) t.strut('dark', at(u, lat, 0.4), at(u, lat, low(u)), 0.14);
      }
      if (low(u) > 14) t.strut('steel', at(u, -13, top(u)), at(u, 13, top(u)), 0.28); // cross braces, high above the lanes
    }
    t.done();
  }
  for (const offset of [-142, 142]) { const t = landmark(scene, M, centre + offset, 0); for (const x of [-17, 17]) { t.box('stone', 8, 38, 13, x, 19); t.box('stone', 9, 2, 14, x, 39); t.box('lit', 2, 8, 13.2, x, 30); } t.done(); }
  for (let u = -210; u < 210; u += 7) for (const lat of [-12, 12]) { const t = landmark(scene, M, centre + u + 3.5, 0); t.box('steel', 0.12, 1.2, 7.1, lat, 0.6); t.done(); }
  railColliders(centre);
}

Object.assign(CITIES, {
  london: {
    tints: ['#ffffff', '#e2c8b4', '#d8d2c6', '#c8a090'], bridge: { at: 0.52, style: 'tower' },
    zones: [[0, 'WESTMINSTER', 'Bridge Street'], [0.14, 'SOUTH BANK', 'Belvedere Road'], [0.30, 'THE CITY', 'Ludgate Hill'], [0.48, 'TOWER BRIDGE', 'A100'], [0.58, 'SOUTHWARK', 'Tooley Street'], [0.74, 'SOHO', 'Shaftesbury Avenue'], [0.88, 'EMBANKMENT', 'Victoria Embankment']],
    reserved: [[0.09, -1, 45], [0.36, -1, 48], [0.66, -1, 30]], open: [[0.14, 0.27, 1], [0.87, 0.97, 1]], water: [[0.14, 0.27, 1], [0.87, 0.97, 1]],
    build(scene, M, L, put) { put(bigBen, 0.09, -34); put(londonEye, 0.21, 110); put(stPauls, 0.36, -40); put(shard, 0.66, -48); skylineAcross(put, [0.92], 1, 250); },
  },
  paris: {
    tints: ['#ffffff', '#f4e8d0', '#e8dcc4', '#d8d2c6'],
    zones: [[0, 'CHAMPS-ÉLYSÉES', 'Av. des Champs-Élysées'], [0.20, 'TROCADÉRO', 'Av. de New-York'], [0.38, 'QUAI BRANLY', 'Rive Gauche'], [0.56, 'SAINT-GERMAIN', 'Bd Saint-Germain'], [0.72, 'LOUVRE', 'Rue de Rivoli'], [0.88, 'OPÉRA', 'Av. de l’Opéra']],
    reserved: [[0.76, -1, 55]], open: [[0.24, 0.36, 1], [0.24, 0.36, -1], [0.44, 0.54, 1]], water: [[0.24, 0.36, 1], [0.44, 0.54, 1]],
    build(scene, M, L, put) { put(arcDeTriomphe, 0.07, 0); put(eiffel, 0.30, -95); centralPark(scene, M, L * 0.245, L * 0.35); put(louvre, 0.76, -52); skylineAcross(put, [0.49], 1, 300); },
  },
  dubai: {
    tints: ['#ffffff', '#f0e0c0', '#d0e0ec', '#e8d0b0'],
    zones: [[0, 'SHEIKH ZAYED ROAD', 'E 11'], [0.22, 'DOWNTOWN', 'Mohammed bin Rashid Blvd'], [0.42, 'JUMEIRAH', 'Jumeirah Beach Rd'], [0.62, 'MARINA', 'Al Marsa Street'], [0.82, 'ZABEEL', 'Al Majlis Street']],
    reserved: [[0.29, -1, 40], [0.86, -1, 36]], open: [[0.42, 0.60, 1], [0.64, 0.74, -1]], water: [[0.64, 0.74, -1]],
    build(scene, M, L, put) { put(burjKhalifa, 0.29, -75); beach(scene, M, L * 0.42, L * 0.60, 1); put(burjAlArab, 0.53, 150); put(dubaiFrame, 0.86, -40); skylineAcross(put, [0.67, 0.71], -1, 190); },
  },
  hongkong: {
    tints: ['#ffffff', '#cfe0dc', '#d8d2c6', '#c8b8c8'],
    zones: [[0, '中環  CENTRAL', '干諾道中 Connaught Rd'], [0.20, '灣仔  WAN CHAI', '告士打道 Gloucester Rd'], [0.40, '銅鑼灣  CAUSEWAY BAY', '軒尼詩道'], [0.58, '維港  HARBOURFRONT', '龍和道 Lung Wo Rd'], [0.80, '旺角  MONG KOK', '彌敦道 Nathan Rd']],
    reserved: [[0.10, -1, 28], [0.18, -1, 28]], open: [[0.56, 0.78, 1], [0.60, 0.70, -1]], water: [[0.56, 0.78, 1]],
    build(scene, M, L, put) {
      put(bankOfChina, 0.10, -30); put(ifc, 0.18, -32); put(harbourBoats, 0.62, 62); put(harbourBoats, 0.71, 90);
      put(victoriaPeak, 0.65, -200); centralPark(scene, M, L * 0.61, L * 0.69); skylineAcross(put, [0.60, 0.67, 0.74], 1, 250);
      for (let s = 0.42 * L; s < 0.52 * L; s += 190) overpass(scene, M, s);
    },
  },
  sydney: {
    tints: ['#ffffff', '#e8dcc4', '#d0e0ec', '#d8c0b0'], bridge: { at: 0.44, style: 'harbour' },
    zones: [[0, 'THE ROCKS', 'George Street'], [0.14, 'CIRCULAR QUAY', 'Alfred Street'], [0.38, 'HARBOUR BRIDGE', 'Bradfield Highway'], [0.52, 'NORTH SYDNEY', 'Pacific Highway'], [0.70, 'DARLING HARBOUR', 'Harbour Street'], [0.86, 'MACQUARIE STREET', 'CBD']],
    reserved: [], open: [[0.16, 0.34, 1], [0.70, 0.82, 1], [0.86, 0.94, -1]], water: [[0.16, 0.34, 1], [0.70, 0.82, 1]],
    build(scene, M, L, put) { put(operaHouse, 0.255, 85); centralPark(scene, M, L * 0.86, L * 0.93); put(harbourBoats, 0.31, 100); skylineAcross(put, [0.20, 0.76], 1, 280); },
  },
});
