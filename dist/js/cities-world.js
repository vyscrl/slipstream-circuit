'use strict';
// ---------- World Tour cities: London, Paris, Dubai, Hong Kong, Sydney ----------
// Same layout rules as cities.js. Everything stands behind the kerb or passes well overhead.

function clockFace(t, x, y, z, ry, size) {
  const face = canvasTex(512, 512, c => { c.scale(4, 4); c.fillStyle = '#fff0c0'; c.beginPath(); c.arc(64, 64, 62, 0, TAU); c.fill(); c.strokeStyle = '#2a2212'; c.lineWidth = 6; c.stroke(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.beginPath(); c.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); c.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55); c.stroke(); } c.lineWidth = 7; c.beginPath(); c.moveTo(36, 46); c.lineTo(64, 64); c.lineTo(64, 18); c.stroke(); }, { repeat: false, aniso: 4 });
  t.panel(face, size, size, x, y, z, ry, 1.7).material.transparent = true;
}

// ----- London -----
function bigBen(t) {
  // the Palace: a long Gothic range with buttresses, pinnacles, two storeys of lancets and a slate roof
  t.box('stone', 62, 20, 15, 30, 10, -6.6);
  for (let x = -0.6; x <= 61; x += 5.15) { t.box('stone', 0.9, 21, 1.4, x, 10.5, 1.2); t.box('stone', 0.6, 2.6, 0.6, x, 22.2, 1.2); t.cyl('stone', 0.02, 0.5, 3, x, 25, 1.2, 4, Math.PI / 4); }
  for (let x = 2; x < 58; x += 5.15) for (const dx of [-1.15, 1.15]) { archWindow(t, 'stone', x + dx, 2.4, 0.9, 0, 1.5, 6); archWindow(t, 'stone', x + dx, 11, 0.9, 0, 1.5, 6.2); }
  for (const y of [1.4, 9.6, 18.8]) course(t, 'stone', 62, 15, 30, y, -6.6, 0.3);
  for (let x = 0; x <= 61; x += 1.3) t.box('stone', 0.6, 0.8, 0.4, x, 20.6, 0.9); // crenellated parapet
  const roof = new THREE.Shape(); roof.moveTo(-6.6, 0); roof.lineTo(6.6, 0); roof.lineTo(0, 6); t.add('slate', extrude(roof, 60).rotateY(Math.PI / 2).translate(30, 20.2, -6.6));
  // Elizabeth Tower: ribbed shaft, clock stage, open belfry and a two-tier iron roof
  t.box('stone', 13, 62, 13, -10, 31);
  for (const x of [-17, -3]) for (const z of [-7, 7]) { t.box('stone', 1.7, 63, 1.7, x, 31.5, z); t.cyl('stone', 0.05, 1.1, 5, x, 81, z, 4, Math.PI / 4); t.box('stone', 1.3, 15, 1.3, x, 70, z); }
  for (const ry of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const at = (u, out) => [-10 + u * Math.cos(ry) + out * Math.sin(ry), -u * Math.sin(ry) + out * Math.cos(ry)];
    for (let u = -4.8; u <= 4.9; u += 1.6) { const [x, z] = at(u, 6.65); t.box('stone', 0.28, 60, 0.28, x, 31, z, ry); }
    for (let y = 5; y < 56; y += 10.4) for (const u of [-4, -0.8, 0.8, 4]) { const [x, z] = at(u, 6.52); archWindow(t, 'stone', x, y, z, ry, 0.75, 4.6); }
    for (const u of [-4.4, -1.5, 1.5, 4.4]) { const [x, z] = at(u, 5.6); archWindow(t, 'stone', x, 77.9, z, ry, 1.6, 4.4); }
    for (const [u, y, w, h] of [[0, 64.2, 12.4, 0.5], [0, 75.8, 12.4, 0.5], [-5.9, 70, 0.5, 12], [5.9, 70, 0.5, 12]]) { const [x, z] = at(u, 7.9); t.box('gold', w, h, 0.35, x, y, z, ry); }
  }
  for (const y of [12, 22.5, 33, 43.5, 54, 62]) course(t, 'stone', 13.2, 13.2, -10, y, 0, 0.5);
  t.box('stone', 15.4, 13, 15.4, -10, 70);
  clockFace(t, -10, 70, 7.85, 0, 10.5); clockFace(t, -2.2, 70, 0, Math.PI / 2, 10.5); clockFace(t, -17.8, 70, 0, -Math.PI / 2, 10.5);
  course(t, 'stone', 15.4, 15.4, -10, 76.8, 0, 0.6); t.box('stone', 10.8, 5, 10.8, -10, 80);
  course(t, 'stone', 13, 13, -10, 82.4, 0, 0.4);
  t.cyl('slate', 4.6, 9.4, 7, -10, 86.4, 0, 4, Math.PI / 4); t.box('gold', 6.8, 0.5, 6.8, -10, 90.1); t.box('slate', 5.4, 3.4, 5.4, -10, 92);
  t.cyl('slate', 0.25, 4.4, 11, -10, 99.2, 0, 4, Math.PI / 4); t.cyl('gold', 0.14, 0.14, 5, -10, 106.5, 0, 6);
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
  t.box('limestone', 60, 22, 24, 0, 11, -6); for (let x = -26; x <= 26; x += 5.2) t.cyl('stone', 0.8, 0.9, 18, x, 10, 7.5, 10);
  t.cyl('stone', 15, 15, 12, 0, 28, -6, 28); t.add('copper', new THREE.SphereGeometry(15, 28, 14, 0, TAU, 0, Math.PI / 2).scale(1, 1.15, 1).translate(0, 34, -6));
  t.cyl('stone', 3, 3.4, 8, 0, 55, -6, 12); t.add('lit', new THREE.SphereGeometry(1.6, 10, 8).translate(0, 61, -6)); t.box('lit', 0.4, 4, 0.4, 0, 64, -6); t.box('lit', 2, 0.4, 0.4, 0, 64.6, -6);
  for (const x of [-23, 23]) { t.box('stone', 9, 36, 9, x, 18, 2); t.cyl('copper', 0.4, 4.6, 9, x, 40.5, 2, 12); }
}
function towerBridge(scene, M, centre) { // two gothic stone towers, high walkways, suspension chains in pale blue
  const gate = { a: 10.4, spring: 11, k: 0.55 }, turret = (t, x, z) => {
  // painted and weathered steel: the flat pale blue read as a plastic tube, above all after dark
  if (!M.towerBlue) M.towerBlue = weathered(new THREE.MeshStandardMaterial({ color: C(0x2f566e), roughness: 0.55, metalness: 0.45, envMapIntensity: 0.5 }), 'metal', { scale: 2.2, strength: 1.1 });
    t.cyl('stone', 1.55, 1.75, 45, x, 22.5, z, 8, Math.PI / 8);
    for (const y of [6, 24, 30.5, 37, 45]) t.cyl('stone', 2, 2, 0.5, x, y, z, 8, Math.PI / 8);
    t.cyl('stone', 1.35, 1.35, 3.2, x, 46.8, z, 8, Math.PI / 8); t.cyl('stone', 1.9, 1.9, 0.5, x, 48.5, z, 8, Math.PI / 8);
    t.cyl('slate', 0.06, 1.75, 6, x, 51.6, z, 8, Math.PI / 8); t.cyl('gold', 0.08, 0.08, 2, x, 55.4, z, 5);
  };
  for (const offset of [-55, 55]) {
    const t = landmark(scene, M, centre + offset, 0);
    // lower stage with the road arch, then the storeys above it
    archWall(t, 'stone', 30, 24, 8, gate);
    for (const z of [-4, 4]) { archRing(t, 'stone', 1.1, 0.7, gate, 0, 0, z); archRing(t, 'stone', 0.5, 1.2, gate, 0, 0, z); }
    t.box('stone', 30, 16, 8, 0, 32);
    for (const x of [-12.8, 12.8]) course(t, 'stone', 4.6, 8, x, 1.6, 0, 0.4); // the plinth stops short of the road
    for (const y of [23.6, 30, 39.4]) course(t, 'stone', 30, 8, 0, y, 0, 0.4);
    for (const x of [-15.4, 15.4]) for (const z of [-3.9, 3.9]) turret(t, x, z);
    for (const [ry, z] of [[0, 4], [Math.PI, -4]]) {
      for (let x = -10.5; x <= 10.6; x += 3.5) { archWindow(t, 'stone', x, 25.2, z, ry, 1.5, 4); archWindow(t, 'stone', x, 31.8, z, ry, 1.5, 5.2); }
      for (const x of [-12.7, 12.7]) for (const y of [4.5, 13]) archWindow(t, 'stone', x, y, z, ry, 1.5, 5);
      for (let x = -13; x <= 13.1; x += 1.3) t.box('stone', 0.65, 0.9, 0.5, x, 40.7, z * 0.96);
      // a gabled dormer breaks the parapet
      const g = new THREE.Shape(); g.moveTo(-4, 0); g.lineTo(4, 0); g.lineTo(0, 7); t.add('stone', extrude(g, 1.2, 0.15).translate(0, 40, z * 0.88));
      archWindow(t, 'stone', 0, 41, z * 0.88 + Math.sign(z) * 0.62, ry, 1.8, 3.6);
    }
    t.cyl('slate', 3.2, 17, 9, 0, 44.6, 0, 4, Math.PI / 4).translate(0, -44.6, 0).scale(1, 1, 0.3).translate(0, 44.6, 0);
    t.box('slate', 4.5, 3, 2.6, 0, 50.2); t.cyl('slate', 0.1, 1.6, 7, 0, 55, 0, 4, Math.PI / 4); t.cyl('gold', 0.1, 0.1, 3, 0, 59.5, 0, 5);
    t.done();
  }
  const height = u => { const a = Math.abs(u); return a < 55 ? 36 : Math.max(3, 36 - 33 * Math.sin(Math.min(1, (a - 55) / 130) * Math.PI / 2)); };
  for (let from = -210; from < 210; from += 70) {
    const t = landmark(scene, M, centre + from + 35, 0);
    t.group.position.set(0, 0, 0); t.group.rotation.y = 0;
    const at = (u, lat, y) => { const q = posAt(centre + u, lat); return V3(q.x, y, q.z); };
    for (const lat of [-12.8, 12.8]) for (let u = from; u < from + 70; u += 7) {
      if (Math.abs(u + 3.5) > 55) { t.strut('towerBlue', at(u, lat, height(u)), at(u + 7, lat, height(u + 7)), 0.36); t.strut('towerBlue', at(u, lat, 1.2), at(u, lat, height(u)), 0.08); }
      t.strut('towerBlue', at(u, lat * 0.875, 1.2), at(u + 7, lat * 0.875, 1.2), 0.11);
      if (u >= -51 && u + 7 <= 53) { // the two high-level walkways between the towers, latticed girders
        const w = lat * 0.8;
        for (const y of [31, 34.4]) t.strut('towerBlue', at(u, w, y), at(u + 7, w, y), 0.3);
        t.strut('white', at(u, w, 31), at(u + 3.5, w, 34.4), 0.11); t.strut('white', at(u + 3.5, w, 34.4), at(u + 7, w, 31), 0.11); t.strut('towerBlue', at(u, w, 31), at(u, w, 34.4), 0.14);
      } t.strut('white', at(u, lat * 0.875, 0), at(u, lat * 0.875, 1.2), 0.11);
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
  const gate = { a: 12.4, spring: 13, k: 0 };
  archWall(t, 'stone', 43, 33, 12, gate);
  for (const x of [-17, 17]) colliderAdd({ kind: 'circle', x: t.q.x + t.q.tz * x, z: t.q.z - t.q.tx * x, r: 3 });
  for (const z of [-6, 6]) {
    const f = Math.sign(z), ry = f > 0 ? 0 : Math.PI;
    archRing(t, 'stone', 1.5, 0.6, gate, 0, 0, z); archRing(t, 'stone', 0.7, 1.1, gate, 0, 0, z);
    t.box('stone', 1.4, 2.6, 1.2, 0, 26.2, z); // keystone
    for (const x of [-17.5, 17.5]) {
      // carved groups on a plinth in front of each pier, and a relief panel above
      t.box('stone', 7.4, 2.4, 1.6, x, 3.6, z + f * 0.5);
      const r = localRand(x > 0 ? 31 : 77);
      for (let i = 0; i < 46; i++) { const h = r(); t.add('stone', new THREE.IcosahedronGeometry(0.3 + r() * 0.45, 1).scale(0.8, 1.7, 0.6).rotateZ((r() - 0.5) * 1.1).translate(x + (r() - 0.5) * 5.4 * (1 - h * 0.55), 5.4 + h * 8, z + f * (0.15 + r() * 0.35))); }
      for (const [dx, dy, w, h] of [[0, 23.2, 7.4, 0.35], [0, 18.4, 7.4, 0.35], [-3.55, 20.8, 0.35, 5.1], [3.55, 20.8, 0.35, 5.1]]) t.box('stone', w, h, 0.5, x + dx, dy, z + f * 0.2);
      for (let i = 0; i < 26; i++) t.add('stone', new THREE.IcosahedronGeometry(0.32 + r() * 0.3, 1).scale(0.75, 1.9, 0.45).translate(x - 3 + i % 13 * 0.5, 20 + r() * 1.6, z));
    }
    for (let x = -20.5; x <= 20.6; x += 2.05) { t.box('stone', 0.35, 2.4, 0.4, x, 28.6, z + f * 0.15); } // frieze
    for (let x = -18.5; x <= 18.6; x += 4.1) { for (const [dy, h] of [[31.2, 0.3], [34.8, 0.3]]) t.box('stone', 3, h, 0.35, x, dy + 4, z); for (const dx of [-1.4, 1.4]) t.box('stone', 0.3, 3.9, 0.35, x + dx, 37, z); }
  }
  for (const y of [15.4, 24.6]) { for (const x of [-17, 17]) course(t, 'stone', 9.2, 12, x, y, 0, 0.35); }
  course(t, 'stone', 43, 12, 0, 27, 0, 0.5); course(t, 'stone', 43, 12, 0, 30.4, 0, 1.1);
  t.box('stone', 42, 7, 11.4, 0, 36.5); course(t, 'stone', 42, 11.4, 0, 40.2, 0, 0.8);
  for (let x = -20; x <= 20.1; x += 1.6) for (const z of [-6.4, 6.4]) t.box('stone', 0.7, 0.9, 0.4, x, 41.4, z);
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
  t.cyl('white', 0.9, 1.6, 138, -15, 71, 0, 10);
  for (let y = 7; y < 112; y += 3.5) { const right = y < 40 ? 25.8 : Math.max(-9, 26 - 40 * Math.pow((y - 40) / 78, 1.6)); for (const z of [-4.6, 4.6]) t.box('pane', right + 13, 1.5, 0.1, (right - 13) / 2, y + 4, z); } for (let y = 12; y < 100; y += 9) t.strut('coolLit', V3(-14, y, 5), V3(Math.min(24, 26 - y * y * 0.0022), y - 5, 5), 0.3);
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
  crag(t, 210, 105, 80, 0, -8, -30, 852);
  const r = localRand(852); for (let i = 0; i < 260; i++) { const x = r() * 340 - 170, y = r() * r() * 62; t.box(r() < 0.6 ? 'lit' : 'coolLit', 1.2, 1.6 + r() * 3, 1.2, x, y, 45 - y * 0.55); }
  t.box('white', 20, 7, 10, 0, 100, -30); t.box('amber', 21, 2, 11, 0, 100, -30);
}
function harbourBoats(t) { // red-sailed junk and a green-hulled ferry
  t.add('brick', new THREE.BoxGeometry(22, 3.4, 7).translate(-14, 1.6, 0)); t.box('brick', 6, 3, 6, -23, 4.6);
  for (const [x, h] of [[-19, 17], [-11, 22], [-4, 13]]) { t.cyl('trunk', 0.2, 0.25, h, x, h / 2 + 3, 0, 6); const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(8, h * 0.45, 0.5, h * 0.86); s.lineTo(-1.5, h * 0.1); t.add('vermilion', new THREE.ShapeGeometry(s).translate(x, 6, 0.25)); t.add('vermilion', new THREE.ShapeGeometry(s).rotateY(Math.PI).translate(x, 6, -0.25)); }
  t.box('leaf', 24, 3, 8, 20, 1.5, 12); t.box('white', 20, 3.2, 7, 20, 4.6, 12); t.box('lit', 18, 1.3, 7.2, 20, 4.8, 12); t.box('leaf', 14, 0.8, 6, 20, 6.8, 12);
}

// ----- Sydney -----
// one vaulted sail: a ridge sweeping up to a point, ribbed flanks down to the podium, glass in its mouth
function sailShell(t, x, y, z, size, dir) {
  const N = 20, M = 12, len = size * 1.05, high = size * 1.12, half = size * 0.5;
  const at = (u, v, side) => {
    const ridge = V3(len * u, high * Math.pow(Math.sin(u * 1.45) / Math.sin(1.45), 1.25), 0);
    const foot = V3(len * 0.62 * u, 0, side * half * Math.sin(u * Math.PI / 2));
    const p = ridge.lerp(foot, v); p.z += side * Math.sin(v * Math.PI) * half * 0.3 * Math.sin(u * Math.PI / 2);
    return V3(x + dir * p.x, y + p.y, z + p.z);
  };
  const sheet = (pos, index) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g; };
  for (const side of [-1, 1]) {
    const pos = [], index = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) pos.push(...at(i / N, j / M, side).toArray());
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; if (side * dir > 0) index.push(a, a + 1, b, a + 1, b + 1, b); else index.push(a, b, a + 1, a + 1, b, b + 1); }
    t.add('sail', sheet(pos, index));
    for (let v = 0.25; v < 1; v += 0.25) for (let i = 0; i < N; i++) t.strut('stone', at(i / N, v, side), at((i + 1) / N, v, side), 0.09); // tile lids
    for (let i = 0; i < N; i++) t.strut('white', at(i / N, 0, side), at((i + 1) / N, 0, side), 0.22);
    for (let j = 0; j < M; j++) t.strut('white', at(1, j / M, side), at(1, (j + 1) / M, side), 0.26);
  }
  const mouth = [], index = [];
  for (let j = 0; j <= M; j++) for (const side of [-1, 1]) { const p = at(1, j / M, side); mouth.push(p.x - dir * size * 0.06, p.y, p.z); }
  for (let j = 0; j < M; j++) { const a = j * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  t.add('pane', sheet(mouth, index));
  const lip = (j, side) => { const p = at(1, j / M, side); p.x -= dir * size * 0.06; return p; }; // bronze glazing bars
  for (let j = 2; j < M; j += 2) t.strut('dark', lip(j, -1), lip(j, 1), 0.1);
  for (const k of [-0.6, 0, 0.6]) { const foot = lip(M, k < 0 ? -1 : 1); foot.z = z + (foot.z - z) * Math.abs(k); t.strut('dark', foot, lip(0, 1), 0.1); }
}
function operaHouse(t) {
  t.box('granite', 92, 5, 46, 0, 2.5); t.box('stone', 80, 3, 38, 0, 6.5); t.box('lit', 80.4, 0.2, 38.4, 0, 5.15);
  course(t, 'stone', 80, 38, 0, 7.6, 0, 0.4);
  for (let k = 0; k < 10; k++) t.box('stone', 30, 0.5, 1, 8, 7.75 - k * 0.5, 19.4 + k * 0.8); // the great stair
  for (let u = -44; u <= 44; u += 4) t.box('pane', 2.4, 2.6, 0.2, u, 2.6, 23.05);
  for (const [z, x0, k] of [[-9, -24, 1], [10, 2, 0.82]]) {
    sailShell(t, x0 + 13 * k, 8, z, 22 * k, -1); sailShell(t, x0 + 12 * k, 8, z, 18 * k, 1); sailShell(t, x0 + 23 * k, 8, z, 14 * k, 1); sailShell(t, x0 + 33 * k, 8, z, 10 * k, 1);
  }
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
  for (const offset of [-142, 142]) { const t = landmark(scene, M, centre + offset, 0); for (const x of [-17, 17]) { t.box('stone', 8, 38, 13, x, 19); course(t, 'stone', 8, 13, x, 39, 0, 0.6); for (const y of [4, 24]) course(t, 'stone', 8, 13, x, y, 0, 0.35); for (const [ry, z] of [[0, 6.5], [Math.PI, -6.5]]) archWindow(t, 'stone', x, 27, z, ry, 2.6, 8, 0); t.box('lit', 2, 8, 13.2, x, 30); } t.done(); }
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
