'use strict';
// ---------- the five cities: street names, where the water, bridge and landmarks sit, and what only that city has ----------
// Positions are lap fractions; side -1 is left of the road, 1 is right.
// reserved: [fraction, side, half frontage m]; open: [from, to, side] with no buildings; water: the open spans that face sea.
const CITIES = {
  nyc: {
    tints: ['#ffffff', '#d8d2c6', '#c6a28c', '#aebbc0'], bridge: { at: 0.58, style: 'brooklyn' },
    zones: [[0, 'CENTRAL PARK SOUTH', 'W 59 St'], [0.04, 'TIMES SQUARE', '7 Av & W 45 St'], [0.12, 'MIDTOWN EAST', 'E 42 St'], [0.22, 'FIFTH AVENUE', 'W 34 St'], [0.31, 'FLATIRON', 'Broadway & E 23 St'],
      [0.40, 'FDR DRIVE', 'East River'], [0.55, 'BROOKLYN BRIDGE', 'Brooklyn bound'], [0.64, 'DUMBO', 'Water St'], [0.78, 'DOWNTOWN', 'Wall St'], [0.90, 'CENTRAL PARK SOUTH', 'W 59 St']],
    reserved: [[0.07, -1, 30], [0.15, -1, 42], [0.18, 1, 50], [0.25, -1, 48], [0.335, -1, 36]],
    open: [[0.90, 1.02, -1], [0.40, 0.55, 1], [0.64, 0.76, 1]], water: [[0.40, 0.55, 1], [0.64, 0.76, 1]],
    build(scene, M, L, put) {
      put(timesSquare, 0.07, -23); put(chrysler, 0.15, -30); put(grandCentral, 0.18, 26); put(empireState, 0.25, -33); put(flatiron, 0.335, -30);
      centralPark(scene, M, L * 0.90, L * 1.018);
      skylineAcross(put, [0.44, 0.50, 0.70], 1, 230);
    },
  },
  tokyo: {
    tints: ['#ffffff', '#d8d2c6', '#aebbc0', '#c2c8d8'],
    zones: [[0, '新宿  SHINJUKU', '甲州街道 Koshu-kaido'], [0.09, '西新宿  NISHI-SHINJUKU', '都庁通り Tocho-dori'], [0.18, '歌舞伎町  KABUKICHO', '靖国通り Yasukuni-dori'], [0.30, '渋谷  SHIBUYA', '道玄坂 Dogenzaka'],
      [0.48, '首都高  SHUTO C1', '環状線 Inner Loop'], [0.58, '芝公園  SHIBA PARK', '桜田通り Sakurada-dori'], [0.74, '六本木  ROPPONGI', '外苑東通り'], [0.86, '銀座  GINZA', '中央通り Chuo-dori']],
    reserved: [[0.12, -1, 55], [0.34, -1, 34], [0.36, 1, 30], [0.63, -1, 62]],
    open: [[0.655, 0.72, -1]], water: [],
    build(scene, M, L, put) {
      put(tocho, 0.12, -34); put(kabukichoGate, 0.21, 0); put(shibuya109, 0.34, -25); put(qfront, 0.36, 24); put(tokyoTower, 0.63, -44);
      scramble(scene, 0.35 * L); centralPark(scene, M, L * 0.655, L * 0.70);
      for (let s = 190; s < L; s += 260) if (Math.abs(wrapS(s - 0.21 * L)) > 60 && Math.abs(wrapS(s - 0.35 * L)) > 60) overpass(scene, M, s);
      expressway(scene, M, 0.44 * L, 0.56 * L); expressway(scene, M, 0.90 * L, 0.99 * L);
    },
  },
  sf: {
    tints: ['#ffffff', '#e8ddc8', '#c8d8d0', '#e0c0b0'], bridge: { at: 0.62, style: 'golden' },
    zones: [[0, 'FINANCIAL DISTRICT', 'Montgomery St'], [0.11, 'EMBARCADERO', 'The Embarcadero'], [0.19, 'PACIFIC HEIGHTS', 'Steiner St'], [0.27, 'MARINA', 'Lombard St'],
      [0.36, 'BAYFRONT', 'Marina Blvd'], [0.58, 'GOLDEN GATE BRIDGE', 'US 101 North'], [0.66, 'MARIN HEADLANDS', 'Conzelman Rd'], [0.86, 'SAN DIEGO HARBOR', 'N Harbor Dr']],
    reserved: [[0.07, -1, 46], [0.14, 1, 62], [0.22, -1, 44], [0.30, 1, 44]],
    open: [[0.36, 0.55, 1], [0.66, 0.86, -1], [0.66, 0.86, 1], [0.87, 0.97, 1]], water: [[0.36, 0.55, 1], [0.87, 0.97, 1]],
    build(scene, M, L, put) {
      put(transamerica, 0.07, -34); put(ferryBuilding, 0.14, 26); put(paintedLadies, 0.22, -22); put(palaceOfFineArts, 0.30, 32);
      marinHeadlands(scene, M, L * 0.67, L * 0.85);
      skylineAcross(put, [0.42, 0.91], 1, 240);
    },
  },
  rio: {
    tints: ['#ffffff', '#f4e2c0', '#f0c8b0', '#cfe4dc', '#e8d8f0'],
    zones: [[0, 'COPACABANA', 'Av. Atlântica'], [0.15, 'URCA', 'Av. Pasteur'], [0.30, 'BOTAFOGO', 'Praia de Botafogo'], [0.40, 'COSME VELHO', 'Rua Cosme Velho'],
      [0.56, 'LAPA', 'Arcos da Lapa'], [0.72, 'ATERRO DO FLAMENGO', 'Av. Infante Dom Henrique'], [0.92, 'LEME', 'Av. Atlântica']],
    reserved: [[0.65, -1, 46]],
    open: [[0.02, 0.29, 1], [0.37, 0.52, -1], [0.72, 0.91, 1]], water: [], // beach() lays its own sea
    build(scene, M, L, put) {
      put(sugarloaf, 0.17, 270); put(redeemer, 0.465, -270); put(lapaArches, 0.65, -30); put(sugarloaf, 0.83, 330);
      for (const [a, b] of [[0.02, 0.29], [0.72, 0.91]]) beach(scene, M, a * L, b * L, 1);
      centralPark(scene, M, L * 0.375, L * 0.515);
      skylineAcross(put, [0.10, 0.24, 0.80], 1, 420);
    },
  },
  miami: {
    tints: ['#ffffff', '#ffd8d0', '#cdeee2', '#fff0c8', '#dcd4f4'],
    zones: [[0, 'OCEAN DRIVE', 'South Beach'], [0.24, 'COLLINS AVE', 'Mid-Beach'], [0.44, 'MACARTHUR CAUSEWAY', 'A1A West'], [0.66, 'BRICKELL', 'Brickell Ave'], [0.84, 'WYNWOOD', 'NW 2nd Ave']],
    reserved: [],
    open: [[0.015, 0.23, 1], [0.015, 0.23, -1], [0.45, 0.63, -1], [0.45, 0.63, 1]], water: [[0.45, 0.63, -1], [0.45, 0.63, 1]],
    build(scene, M, L, put) {
      let k = 0;
      for (let s = L * 0.02; s < L * 0.225; s += 27, k++) { const t = landmark(scene, M, s + 13, WALK + 9); decoHotel(t, k); t.done(); }
      beach(scene, M, L * 0.015, L * 0.23, -1);
      for (let s = L * 0.04; s < L * 0.22; s += 130) put(lifeguard, s / L, -27);
      skylineAcross(put, [0.49, 0.54, 0.59], 1, 210); skylineAcross(put, [0.12], -1, 520);
    },
  },
};
const CITY = () => CITIES[W.map.city];
const lapF = s => (((s / W.L) % 1) + 1) % 1;
const inSpan = (f, a, b, m = 0) => (f > a - m && f < b + m) || (b > 1 && f < b - 1 + m);
const APPROACH = 100; // open forecourt before each landmark so it reads from the driver's seat

function placeZone(s) {
  const f = lapF(s), zones = CITY().zones; let z = zones[zones.length - 1];
  for (const q of zones) if (f >= q[0]) z = q;
  return { name: z[1], street: z[2], city: W.map.city };
}
function goldenGate(s, margin = 0) { // on the bridge span, whichever bridge this city has
  const b = W.map.city && CITY().bridge;
  return !!b && Math.abs(wrapS(s - b.at * W.L)) < 210 + margin;
}
function placeClear(s, side, margin = 0) { // true where a generic frontage must not be built
  if (!W.map.city) return false;
  const f = lapF(s), m = margin / W.L, c = CITY();
  return c.open.some(([a, b, k]) => k === side && inSpan(f, a, b, m)) ||
    c.reserved.some(([at, k, half]) => { const d = wrapS(s - at * W.L); return k === side && d > -(half + APPROACH) - margin && d < half + margin; });
}
// natural or waterfront ground: no kerbside crowd or paving behind the wall
function placeHeadlands(s) {
  if (!W.map.city) return false;
  const f = lapF(s);
  return W.map.city === 'sf' ? inSpan(f, 0.66, 0.86) : W.map.city === 'miami' && inSpan(f, 0.45, 0.63);
}

function waterRibbon(scene, from, to, side, near = WALK + 0.6, far = 420) {
  if (!W.seaMat) W.seaMat = new THREE.MeshStandardMaterial({ color: C(0x051a28), normalMap: W.waterMat.normalMap, normalScale: new THREE.Vector2(0.16, 0.16), roughness: 0.12, metalness: 0, envMapIntensity: 0, emissive: C(0x07131f) });
  const a = side > 0 ? near : -far, b = side > 0 ? far : -near;
  scene.add(new THREE.Mesh(ribbon(a, b, -0.05, -0.05, 0, 5, 28, false, Math.floor(from / W.ds), Math.ceil(to / W.ds)), W.seaMat));
}

// ---------- shared pieces ----------
function skylineAcross(put, fractions, side, dist) { // lit towers on the far shore
  fractions.forEach((f, i) => put(t => {
    const r = localRand(400 + i * 37 + (side > 0 ? 3 : 9));
    for (let k = 0; k < 11; k++) {
      const x = (k - 5) * 24 + r() * 8, h = 30 + r() * r() * 130, w = 11 + r() * 10, z = -r() * 70;
      t.box(k % 3 ? 'office' : 'glass', w, h, w, x, h / 2, z); t.box(r() < 0.5 ? 'lit' : 'coolLit', w + 0.3, 0.8, w + 0.3, x, h, z);
      if (h > 90) { t.cyl('steel', 0.2, 0.3, 16, x, h + 8, z, 6); t.box('red', 0.8, 0.8, 0.8, x, h + 16, z); }
    }
  }, f, side * dist));
}
function cable(t, mat, a, b, sag, radius, n = 10) {
  let prev = a;
  for (let i = 1; i <= n; i++) { const u = i / n, p = a.clone().lerp(b, u); p.y -= sag * 4 * u * (1 - u); t.strut(mat, prev, p, radius); prev = p; }
}

// ---------- New York: Brooklyn Bridge, granite towers with twin pointed arches and a web of stays ----------
function brooklynBridge(scene, M, centre) {
  for (const offset of [-105, 105]) {
    const t = landmark(scene, M, centre + offset, 0);
    for (const x of [-12.6, 12.6]) t.box('stone', 4.4, 44, 6, x, 22);
    for (const s of [-1, 1]) t.add('stone', new THREE.BoxGeometry(13, 3, 5.8).rotateZ(-s * 0.5).translate(s * 5.6, 41, 0)); // pointed arch
    t.box('stone', 30, 14, 6, 0, 51); t.box('stone', 32, 1.6, 7, 0, 58.8); t.box('stone', 31, 0.8, 6.6, 0, 44);
    for (const x of [-12.6, 12.6]) t.box('red', 0.6, 0.6, 0.6, x, 60);
    t.done();
  }
  const height = u => Math.abs(u) <= 105 ? 8 + 49 * (u / 105) ** 2 : 57 - 0.52 * (Math.abs(u) - 105);
  for (let from = -210; from < 210; from += 70) {
    const t = landmark(scene, M, centre + from + 35, 0);
    t.group.position.set(0, 0, 0); t.group.rotation.y = 0;
    const at = (u, lat, y) => { const q = posAt(centre + u, lat); return V3(q.x, y, q.z); };
    for (const lat of [-12.6, 12.6]) for (let u = from; u < from + 70; u += 7) {
      t.strut('steel', at(u, lat, height(u)), at(u + 7, lat, height(u + 7)), 0.3);
      t.strut('steel', at(u, lat, 1.1), at(u, lat, height(u)), 0.05);
      const tower = u < 0 ? -105 : 105;
      if (Math.abs(u - tower) < 70 && (u / 7 | 0) % 2 === 0) t.strut('steel', at(tower, lat, 56), at(u, lat, 1.2), 0.045); // diagonal stay
      t.strut('dark', at(u, lat * 0.85, 1.2), at(u + 7, lat * 0.85, 1.2), 0.1);
      t.strut('dark', at(u, lat * 0.85, 0), at(u, lat * 0.85, 1.2), 0.1);
    }
    for (let u = from; u < from + 70; u += 14) for (const lat of [-11, 11]) t.add('lit', new THREE.SphereGeometry(0.22, 6, 4).translate(...at(u, lat, 3.2).toArray()));
    t.done();
  }
  for (let u = -210; u < 210; u += 7) for (const side of [-1, 1]) { const q = posAt(centre + u + 3.5, side * 10.5); colliderAdd({ kind: 'box', x: q.x, z: q.z, hw: 0.14, hd: 3.65, c: q.tz, s: q.tx }); }
}

// ---------- Tokyo: stacked expressways ----------
function overpass(scene, M, s) { // a second deck crossing the street, lit underneath, with sound walls
  const t = landmark(scene, M, s, 0), y = 12 + (Math.floor(s / 260) % 2) * 3;
  t.box('paving', 34, 1.3, 11, 0, y);
  for (const z of [-5.4, 5.4]) { t.box('dark', 34, 1.5, 0.25, 0, y + 1.4, z); t.box('coolLit', 34, 0.12, 0.3, 0, y - 0.66, z); }
  for (const x of [-14, 14]) { t.box('paving', 1.6, y, 2.4, x, y / 2); t.box('paving', 4, 0.9, 3, x, y - 1.1); colliderAdd({ kind: 'circle', x: t.q.x + t.q.tz * x, z: t.q.z - t.q.tx * x, r: 1 }); }
  t.panel(textPanel(768, 160, '#14498f', '#f2f7f2', [['首都高速  SHUTO EXPWY', 56, 0.34], ['渋谷 SHIBUYA ↑    銀座 GINZA →', 46, 0.74]]), 9.5, 2, 3, y - 1.9, -5.6, Math.PI, 1.1);
  t.done();
}
function expressway(scene, M, from, to) { // a deck running above the right-hand lanes, with lamps and pillars
  for (let s = from; s < to; s += 14) {
    const t = landmark(scene, M, s + 7, 0);
    t.box('paving', 7.4, 1.1, 14.4, -8.6, 17);
    for (const x of [-12.2, -5]) t.box('dark', 0.25, 1.4, 14.4, x, 18.2);
    t.box('amber', 0.14, 0.14, 14.4, -5, 16.4); t.box('paving', 1.2, 16.4, 1.6, -12.8, 8.2); t.box('paving', 6.6, 0.9, 1.6, -9.4, 16);
    t.done();
    const q = posAt(s + 7, -12.8); colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 0.8 });
  }
}

// ---------- Rio ----------
function redeemer(t) { // Christ the Redeemer on the Corcovado, floodlit above the forest
  t.add('hill', new THREE.IcosahedronGeometry(1, 3).scale(105, 92, 75).translate(0, -6, 0));
  t.add('hill', new THREE.IcosahedronGeometry(1, 2).scale(130, 46, 80).translate(65, -8, 14));
  t.cyl('rock', 7, 20, 26, 0, 88, 0, 9);
  t.box('stone', 9, 9, 9, 0, 104);
  t.cyl('white', 2.3, 4.4, 25, 0, 121, 0, 12);                      // robe
  t.box('white', 33, 3.1, 3.2, 0, 130.5);                           // outstretched arms
  for (const x of [-9, 9]) t.box('white', 12, 4.6, 3, x * 0.62, 128.9); // sleeves
  for (const x of [-17.2, 17.2]) t.box('white', 2, 2.2, 1.4, x, 130.3);
  t.add('white', new THREE.SphereGeometry(2.3, 16, 12).scale(1, 1.2, 1).translate(0, 137, 0));
  t.add('lit', new THREE.TorusGeometry(8, 0.25, 6, 24).rotateX(Math.PI / 2).translate(0, 108.8, 0));
}
function sugarloaf(t) { // Pão de Açúcar and Morro da Urca joined by the cable car
  const dome = (x, rad, h) => t.add('granite', new THREE.LatheGeometry([[1, 0], [0.92, 0.22], [0.8, 0.48], [0.66, 0.7], [0.48, 0.87], [0.26, 0.97], [0.001, 1]].map(p => new THREE.Vector2(p[0] * rad, p[1] * h)), 18).translate(x, -2, 0));
  dome(0, 46, 150); dome(78, 44, 66); dome(-46, 26, 40);
  for (const [x, rad] of [[10, 58], [84, 55], [-50, 36]]) t.add('leaf', new THREE.IcosahedronGeometry(1, 2).scale(rad, 13, rad * 0.8).translate(x, 2, 8));
  cable(t, 'dark', V3(2, 149, 0), V3(78, 66, 0), 7, 0.3); cable(t, 'dark', V3(78, 66, 0), V3(150, 4, 10), 5, 0.3);
  for (const [x, y] of [[40, 100.5], [115, 30]]) { t.box('lit', 4, 3, 3, x, y); t.box('dark', 0.3, 3, 0.3, x, y + 3); }
  for (let k = 0; k < 40; k++) t.add('lit', new THREE.SphereGeometry(0.6, 4, 3).translate(-60 + k * 5, 2.5, 46 + Math.sin(k * 1.7) * 6)); // shore lights
  for (const [x, z] of [[-70, 90], [30, 120], [105, 75]]) { t.box('white', 9, 2, 3, x, 0.8, z); t.box('lit', 4, 1.4, 2, x, 2.4, z); t.cyl('steel', 0.12, 0.12, 9, x + 2, 6, z, 5); } // yachts
}
function lapaArches(t) { // the white Carioca aqueduct, two tiers of arches with the tram on top
  for (let k = -6; k <= 6; k++) {
    const x = k * 7.4;
    t.box('white', 2.2, 17, 4.4, x + 3.7, 8.5);
    for (const [y, rad] of [[6.2, 2.6], [13.4, 2.6]]) { t.add('white', new THREE.TorusGeometry(rad, 0.75, 6, 14, Math.PI).translate(x, y, 2)); t.add('white', new THREE.TorusGeometry(rad, 0.75, 6, 14, Math.PI).translate(x, y, -2)); t.box('white', 7.4, 1.2, 4.4, x, y + rad + 1.1); }
  }
  t.box('stone', 98, 1.1, 5.4, 0, 18.3); t.box('butter', 9, 3.2, 2.6, -12, 20.6); t.box('lit', 8, 1.3, 2.7, -12, 21.1);
}
function beach(scene, M, from, to, side) { // promenade wave mosaic, sand, then sea
  const wave = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#d9d2c4'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d1c1e';
    for (let k = 0; k < 4; k++) { x.beginPath(); for (let v = 0; v <= h; v += 8) x.lineTo(k * 64 + 8 + Math.sin(v / h * TAU * 2) * 20, v); for (let v = h; v >= 0; v -= 8) x.lineTo(k * 64 + 38 + Math.sin(v / h * TAU * 2) * 20, v); x.fill(); }
  });
  const strip = (a, b, y, mat) => scene.add(new THREE.Mesh(ribbon(side > 0 ? a : -b, side > 0 ? b : -a, y, y, 0, 1, 9, false, Math.floor(from / W.ds), Math.ceil(to / W.ds)), mat));
  strip(WALK + 0.6, WALK + 9, 0.12, new THREE.MeshStandardMaterial({ map: wave, roughness: 0.55, color: C(0x8a8a8a) }));
  strip(WALK + 9, WALK + 46, 0.02, new THREE.MeshStandardMaterial({ map: W.tex.sand, roughness: 1, color: C(0x9a8a70) }));
  waterRibbon(scene, from, to, side, WALK + 46);
}

// ---------- Miami ----------
function decoHotel(t, k) { // pastel Art Deco: stacked eyebrow ledges, a central name fin and neon trim
  const body = ['decoPink', 'decoMint', 'decoButter', 'decoSky', 'decoLilac', 'decoWhite'][k % 6], neon = ['neonPink', 'neonCyan', 'amber'][k % 3];
  const floors = 3 + (k * 7 % 3), h = floors * 3.5 + 1.2, w = 23;
  t.box(body, w, h, 11, 0, h / 2, -3);
  for (const x of [-w / 2, w / 2]) t.cyl(body, 1.6, 1.6, h, x * 0.9, h / 2, 2.3, 16);
  for (let f = 1; f <= floors; f++) {
    const y = f * 3.5 + 0.4;
    t.box('white', w + 0.8, 0.22, 1.5, 0, y, 3); t.box(neon, w + 0.9, 0.09, 0.09, 0, y - 0.15, 3.8);
    if (f < floors) for (let x = -w / 2 + 2.2; x < w / 2 - 1; x += 3.4) if (Math.abs(x) > 2.2) t.box((x * 3 + f + k | 0) % 3 ? 'lit' : 'dark', 2.2, 1.7, 0.15, x, y + 1.5, 2.56);
  }
  t.box(body, 4.2, h + 5, 1.4, 0, (h + 5) / 2, 3.1);
  for (const x of [-2.2, 2.2]) t.box(neon, 0.12, h + 5, 0.12, x, (h + 5) / 2, 3.85);
  for (let i = 0; i < 3; i++) t.box('white', 3.4 - i * 1.1, 0.7, 1.2, 0, h + 5.3 + i * 0.7, 3.1);
  const name = ['COLONY', 'BREAKWATER', 'CARLYLE', 'AVALON', 'CAVALIER', 'STARLITE', 'MARLIN', 'CRESCENT'][k % 8];
  const hue = ['#ff5ac0', '#4ff0e0', '#ffc04a'][k % 3];
  t.panel(textPanel(128, 512, '#12101c', hue, [...name.slice(0, 6)].map((c, i) => [c, 70, 0.1 + i * 0.16]), '900'), 2.6, Math.min(h - 1, 11), 0, h - Math.min(h - 1, 11) / 2 + 3, 3.82);
  t.box('white', 9, 0.3, 3.4, 0, 3.5, 4.4); t.box(neon, 9.1, 0.12, 0.12, 0, 3.3, 6.1); t.box('lit', 7, 2.7, 0.2, 0, 1.5, 2.56);
  for (const x of [-7.5, 7.5]) { t.cyl('steel', 0.04, 0.04, 2.6, x, 1.3, 5, 5); t.add(body, new THREE.ConeGeometry(1.5, 0.6, 10).translate(x, 2.8, 5)); }
}
function lifeguard(t) {
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) t.cyl('white', 0.14, 0.14, 2.6, x, 1.3, z, 6);
  t.box('mint', 4.2, 0.3, 4.2, 0, 2.7); t.box('pink', 3.4, 2.4, 3.2, 0, 4.1); t.box('lit', 2.2, 1, 0.1, 0, 4.3, 1.65);
  t.add('butter', new THREE.ConeGeometry(3.3, 1.5, 4).rotateY(Math.PI / 4).translate(0, 6.1, 0));
}

function streetSigns(scene, M) { // overhead guide sign where each neighbourhood begins
  for (const [f, name, street] of CITY().zones) {
    const s = f * W.L + (f ? 8 : 90);
    if (goldenGate(s)) continue;
    const t = landmark(scene, M, s, 0);
    for (const x of [-9.4, 9.4]) t.box('steel', 0.3, 7.4, 0.3, x, 3.7);
    t.box('steel', 19.1, 0.3, 0.3, 0, 7.4);
    const map = textPanel(768, 192, W.map.city === 'tokyo' ? '#14498f' : '#17603f', '#f2f7f2', [[name, 68, 0.36], [street, 46, 0.76]]);
    t.panel(map, 8.4, 2.1, 3.4, 6.35, -0.2, Math.PI, 1.1);
    t.done();
  }
}

function buildPlaces(scene) {
  const M = placeMaterials(), L = W.L, city = CITY();
  const std = o => new THREE.MeshStandardMaterial(o);
  M.gold = std({ color: C(0xc89a4a), metalness: 0.6, roughness: 0.42, emissive: C(0x6a4410) });
  M.sail = std({ color: C(0xe8eaec), roughness: 0.4, emissive: C(0x3a3c44), side: THREE.DoubleSide });
  M.granite = std({ color: C(0x6a5c50), roughness: 0.92, emissive: C(0x1a0f0a) });
  M.neonPink = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 0.4, 2.2) });
  M.neonCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 3.4, 3.2) });
  for (const [name, hex] of [['decoPink', 0xd8a2a0], ['decoMint', 0x9cc4ae], ['decoButter', 0xe0cb8e], ['decoSky', 0x94b6cc], ['decoLilac', 0xb6a2c4], ['decoWhite', 0xd6d4ce]]) M[name] = std({ color: C(hex), roughness: 0.7, emissive: C(hex).multiplyScalar(0.05) });
  // floodlights only read after dark: dim them under the daytime skies
  const dusk = 0.12 + 0.88 * TODS[W.map.tod].night;
  for (const k in M) if (M[k].emissive) M[k].emissive.multiplyScalar(dusk);
  const put = (build, f, lat) => { const t = landmark(scene, M, f * L, lat); build(t); t.done(); };
  city.build(scene, M, L, put);
  for (const [a, b, side] of city.water) waterRibbon(scene, a * L, b * L, side);
  if (city.bridge) {
    const centre = city.bridge.at * L;
    for (const side of [-1, 1]) waterRibbon(scene, centre - 210, centre + 210, side, WALK);
    ({ golden: goldenGateBridge, brooklyn: brooklynBridge, tower: towerBridge, harbour: harbourBridge })[city.bridge.style](scene, M, centre);
  }
  placeWalls(scene, M); streetSigns(scene, M);
}
