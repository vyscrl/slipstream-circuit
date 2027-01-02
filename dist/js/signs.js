'use strict';
// ---------- road signs, roadside plates, lane paint and sharper lettering ----------

// every painted sign and shop front stays legible at a glancing angle
canvasTex = (base => function (w, h, draw, opts = {}) { return base(w, h, draw, Object.assign({}, opts, { aniso: Math.max(8, opts.aniso || 0) })); })(canvasTex);

const ROAD_FONT = '"DIN Alternate", "Helvetica Neue", "Hiragino Sans", Arial, sans-serif';
const ROAD_STYLE = {
  tokyo:    { bg: '#0f478f', shield: '#0f478f' },
  london:   { bg: '#006a38', shield: '#f4ce16' },
  paris:    { bg: '#1a4c99', shield: '#c4102c' },
  dubai:    { bg: '#1a3a6b', shield: '#c4102c' },
  hongkong: { bg: '#0b6844', shield: '#f4ce16' },
  sydney:   { bg: '#006238', shield: '#f4ce16' },
  nyc:      { bg: '#005d3c', shield: '#12468f' },
  sf:       { bg: '#005f3e', shield: '#144482' },
  miami:    { bg: '#00624c', shield: '#d4621a' },
  rio:      { bg: '#00683c', shield: '#165a2e' },
};

function signWear(x, left, top, w, h, seed) {
  const r = localRand(seed);
  x.save();
  x.translate(left, top);
  const edge = x.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, 'rgba(255,255,255,.2)');
  edge.addColorStop(0.08, 'rgba(255,255,255,0)');
  edge.addColorStop(0.68, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,.32)');
  x.fillStyle = edge; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 160; i++) {
    x.fillStyle = r() < 0.5 ? 'rgba(15,12,9,.21)' : 'rgba(255,250,235,.16)';
    x.fillRect(r() * (w - 3), r() * (h - 5), 1 + r() * 2, 1 + r() * 4);
  }
  const inset = Math.min(w, h) * 0.19;
  for (const px of [inset, w - inset]) for (const py of [inset * 0.65, h - inset * 0.65]) {
    const radius = Math.max(1.6, Math.min(w, h) * 0.01);
    x.fillStyle = '#333336'; x.beginPath(); x.arc(px, py, radius, 0, TAU); x.fill();
    x.fillStyle = '#d4d1c8'; x.fillRect(px - radius * 0.65, py - radius * 0.45, radius, radius * 0.45);
  }
  x.restore();
}

function reflective(x, w, h, colour) { // sheeting: a flat field with a soft sheen and fine honeycomb grain
  x.fillStyle = colour; x.fillRect(0, 0, w, h);
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,255,255,.05)'; for (let py = 0; py < h; py += 7) for (let px = (py / 7 % 2) * 4; px < w; px += 8) x.fillRect(px, py, 3, 3);
}
function plateFrame(x, w, h, inset, radius, colour, width) { x.strokeStyle = colour; x.lineWidth = width; roundRect(x, inset, inset, w - inset * 2, h - inset * 2, radius); x.stroke(); }
function arrow(x, cx, cy, size, angle, colour) {
  x.save(); x.translate(cx, cy); x.rotate(angle); x.fillStyle = colour; x.beginPath();
  x.moveTo(0, -size); x.lineTo(size * 0.62, -size * 0.2); x.lineTo(size * 0.2, -size * 0.2); x.lineTo(size * 0.2, size); x.lineTo(-size * 0.2, size); x.lineTo(-size * 0.2, -size * 0.2); x.lineTo(-size * 0.62, -size * 0.2); x.closePath(); x.fill(); x.restore();
}
function guideTex(city, title, sub, route, mode) {
  const style = ROAD_STYLE[city] || { bg: '#0b5d3b', shield: '#1b4f9c' };
  return canvasTex(1024, 448, (x, w, h) => {
    reflective(x, w, h, style.bg); signWear(x, 0, 0, w, h, 19); plateFrame(x, w, h, 14, 30, '#f4f8f4', 9);
    x.textBaseline = 'middle';
    if (route) { // route shield matched to each city's highway authority
      const isUS = city === 'nyc' || city === 'sf' || city === 'miami';
      if (isUS) {
        // Authentic US Interstate shield (red crown + blue lower crest)
        x.save();
        x.beginPath();
        x.moveTo(46, 56); x.quadraticCurveTo(86, 40, 128, 48); x.quadraticCurveTo(170, 40, 210, 56);
        x.quadraticCurveTo(214, 126, 128, 154); x.quadraticCurveTo(42, 126, 46, 56); x.closePath();
        x.fillStyle = style.shield; x.fill();
        x.save(); x.clip(); x.fillStyle = '#c4102c'; x.fillRect(40, 38, 176, 36); x.restore();
        x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke();
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `900 54px ${ROAD_FONT}`; x.fillText(route, 128, 108, 128);
        x.restore();
      } else if (city === 'rio') {
        // Brazilian federal highway oval shield
        x.save();
        x.beginPath(); x.ellipse(128, 96, 82, 48, 0, 0, TAU);
        x.fillStyle = '#114d2c'; x.fill();
        x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke();
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `900 52px ${ROAD_FONT}`; x.fillText(route, 128, 99, 134);
        x.restore();
      } else {
        x.fillStyle = style.shield; roundRect(x, 44, 44, 168, 104, 16); x.fill();
        x.strokeStyle = '#fff'; x.lineWidth = 6; roundRect(x, 44, 44, 168, 104, 16); x.stroke();
        const darkText = style.shield === '#f4ce16' || style.shield === '#f7d117';
        x.fillStyle = darkText ? '#14210f' : '#fff'; x.textAlign = 'center'; x.font = `900 62px ${ROAD_FONT}`; x.fillText(route, 128, 99, 148);
      }
    }
    x.fillStyle = '#f7faf7'; x.textAlign = route ? 'left' : 'center';
    x.font = `800 88px ${ROAD_FONT}`; x.fillText(title, route ? 244 : w / 2, 100, route ? w - 290 : w - 90);
    x.fillStyle = 'rgba(247,250,247,.85)'; x.fillRect(44, 180, w - 88, 5);
    x.textAlign = 'center'; x.fillStyle = '#f7faf7'; x.font = `600 62px ${ROAD_FONT}`; x.fillText(sub, w / 2, 252, w - 100);
    for (const px of mode ? [w * 0.2, w * 0.5, w * 0.8] : [w * 0.3, w * 0.7]) arrow(x, px, 366, 46, Math.PI, '#f7faf7');
  }, { repeat: false, aniso: 16 });
}
function exitTex(city, number, place, metres) {
  return canvasTex(512, 448, (x, w) => {
    const style = ROAD_STYLE[city] || { bg: '#0b5d3b' };
    reflective(x, w, 448, style.bg); signWear(x, 0, 0, w, 448, 23); plateFrame(x, w, 448, 12, 26, '#f4f8f4', 8);
    x.fillStyle = '#f4f8f4'; roundRect(x, 34, 34, w - 68, 92, 12); x.fill();
    x.fillStyle = '#10251a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 60px ${ROAD_FONT}`; x.fillText(`EXIT ${number}`, w / 2, 82);
    x.fillStyle = '#f7faf7'; x.font = `800 56px ${ROAD_FONT}`; x.fillText(place, w / 2, 204, w - 56);
    x.font = `600 46px ${ROAD_FONT}`; x.fillText(metres, w / 2, 280);
    arrow(x, w / 2, 368, 44, Math.PI / 4, '#f7faf7');
  }, { repeat: false, aniso: 16 });
}

// ---------- light levels: what glows, and how much, follows the sky ----------
// One place for it. Lamps and neon are off by day; a sign face is paint in daylight and a lit box at night,
// held under the bloom threshold so its lettering survives. Vehicle lamps are not touched here.
const GLOW = { basic: new Set(), sheet: new Set(), flood: new Set(), ready: false };
const SIGN_LEVEL = { day: 0.62, night: 1.1 }, NEON_LEVEL = { day: 0.55, night: 2.3 };
function roadSheet(map, opts) { // sheeting: paint lit by the sun; after dark mostly its own dim return, so the headlights cannot wash it white
  const m = new THREE.MeshStandardMaterial(Object.assign({ map, emissiveMap: map, emissive: 0xffffff, roughness: 0.92, metalness: 0, envMapIntensity: 0.15 }, opts));
  GLOW.sheet.add(m); return m;
}
function collectGlows() {
  const roots = [...CY.chunks.map(c => c.g), ...PLACES.groups.map(p => p.g), ...SC.blimps.map(b => b.g), ...SC.trains.flatMap(t => t.cars)];
  for (const root of roots) root.traverse(o => {
    for (const m of [].concat(o.material || [])) {
      if (m.userData.flood) GLOW.flood.add(m);
      else if (m.isMeshBasicMaterial && m.blending !== THREE.AdditiveBlending && !m.userData.lit) {
        const c = m.color, peak = Math.max(c.r, c.g, c.b);
        if (m.map || peak > 1) { m.userData.lit = c.clone().multiplyScalar(1 / Math.max(peak, 1e-3)); m.userData.peak = peak; GLOW.basic.add(m); }
      }
    }
  });
  GLOW.ready = true;
}
function tuneGlows() {
  const t = W.tod; if (!t) return;
  const n = sstep(0.05, 0.8, t.night);
  for (const m of GLOW.sheet) { m.emissiveIntensity = lerp(0.55, 0.3, n); m.color.setScalar(lerp(0.9, 0.12, n)); }
  if (!GLOW.ready) return;
  for (const m of GLOW.basic) {
    const L = m.map ? SIGN_LEVEL : NEON_LEVEL;
    m.color.copy(m.userData.lit).multiplyScalar(Math.min(m.userData.peak, lerp(L.day, L.night, n)));
  }
  for (const m of GLOW.flood) m.emissive.copy(m.userData.flood).multiplyScalar(0.04 + 0.7 * n);
  for (const l of SC.lights) l.m.material.uniforms.uInt.value = 0.16 * n;
  if (CY.neon) CY.neon.beamA.uniforms.uInt.value = CY.neon.beamB.uniforms.uInt.value = 0.11 * t.lamp;
}
applyTod = (base => function () { base(); tuneGlows(); })(applyTod);
// the theme paints the neon on the first frame, so levels are taken after it
updateTheme = (base => function (...a) { base.apply(this, a); if (!GLOW.ready && CY.neon && themeDone) { collectGlows(); tuneGlows(); } })(updateTheme);

// overhead gantry at the start of each neighbourhood: lattice truss, two lit sign faces
streetSigns = function (scene, M) {
  const city = W.map.city;
  // galvanised, not polished: a flat mirror post threw the low sun back as a white column
  M.steel.roughness = 0.68; M.steel.metalness = 0.3; M.steel.envMapIntensity = 0.6;
  CITY().zones.forEach(([f, name, street], i) => {
    const s = f * W.L + (f ? 8 : 90);
    if (goldenGate(s)) return;
    const t = landmark(scene, M, s, 0), next = CITY().zones[(i + 1) % CITY().zones.length][1];
    const route = (street.match(/\b[A-Z]{1,2} ?\d{1,3}\b/) || [''])[0].replace(' ', '') || String(1 + (i * 17 + name.length * 7) % 96);
    for (const x of [-9.6, 9.6]) { t.box('steel', 0.34, 10.4, 0.34, x, 5.2); t.box('paving', 0.9, 0.7, 0.9, x, 0.35); }
    for (const y of [9.35, 10.35]) for (const z of [-0.3, 0.3]) t.strut('steel', V3(-9.6, y, z), V3(9.6, y, z), 0.07);
    for (let x = -9.6; x < 9.5; x += 1.2) for (const z of [-0.3, 0.3]) { t.strut('steel', V3(x, 9.35, z), V3(x + 0.6, 10.35, z), 0.035); t.strut('steel', V3(x + 0.6, 10.35, z), V3(x + 1.2, 9.35, z), 0.035); }
    for (const [map, w, h, x, y] of [[guideTex(city, name, street, route, i % 2), 7.6, 3.33, 3.9, 8.75], [exitTex(city, 2 + i * 3, next, `${[250, 400, 600, 800][i % 4]} m`), 3.4, 2.98, -4.6, 8.6]]) {
      t.panel(map, w, h, x, y, -0.42, Math.PI).material = roadSheet(map);
      t.box('steel', w + 0.1, h + 0.1, 0.06, x, y, -0.37); // backing tray, with two hanger channels clamped to the truss
      for (const u of [-w * 0.3, w * 0.3]) { t.box('dark', 0.12, h + 0.35, 0.06, x + u, y + 0.1, -0.33); for (const at of [9.35, 10.35]) t.box('steel', 0.22, 0.14, 0.12, x + u, at, -0.3); }
    }
    for (const x of [1.4, 3.9, 6.4, -4.6]) {
      t.box('dark', 0.08, 0.08, 1.0, x, 10.55, -0.8);
      t.box('dark', 0.56, 0.1, 0.24, x, 10.56, -1.3);
      t.box('lit', 0.5, 0.06, 0.14, x, 10.48, -1.3);
    }
    t.done();
  });
};

// ---------- kerbside plates and lane paint ----------
const PLATES = [
  (x, w, city) => { // speed limit (authentic US MUTCD plate in NYC/Miami/SF, circular elsewhere)
    if (city === 'nyc' || city === 'miami' || city === 'sf') {
      const lim = city === 'nyc' ? '45' : '55';
      x.fillStyle = '#f4f4ee'; roundRect(x, 22, 6, w - 44, w - 12, 16); x.fill();
      x.strokeStyle = '#141414'; x.lineWidth = 8; roundRect(x, 30, 14, w - 60, w - 28, 12); x.stroke();
      x.fillStyle = '#141414'; x.font = `800 38px ${ROAD_FONT}`; x.fillText('SPEED', w / 2, 58); x.fillText('LIMIT', w / 2, 98);
      x.font = `900 118px ${ROAD_FONT}`; x.fillText(lim, w / 2, 182);
    } else {
      x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 4, 0, TAU); x.fill(); x.strokeStyle = '#c8102e'; x.lineWidth = 30; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 22, 0, TAU); x.stroke();
      x.fillStyle = '#111'; x.font = `900 112px ${ROAD_FONT}`; x.fillText('65', w / 2, w / 2 + 6);
    }
  },
  (x, w) => { // speed camera
    x.fillStyle = '#f7c81e'; roundRect(x, 6, 6, w - 12, w - 12, 20); x.fill(); plateFrame(x, w, w, 14, 14, '#14120c', 8);
    x.fillStyle = '#14120c'; roundRect(x, 70, 62, 116, 70, 10); x.fill(); x.beginPath(); x.arc(128, 97, 24, 0, TAU); x.fillStyle = '#f7c81e'; x.fill();
    x.fillStyle = '#14120c'; x.font = `900 40px ${ROAD_FONT}`; x.fillText('SPEED', w / 2, 170); x.fillText('CAMERA', w / 2, 212);
  },
  (x, w) => { // merge warning
    x.save(); x.translate(w / 2, w / 2); x.rotate(Math.PI / 4); x.fillStyle = '#f7c81e'; roundRect(x, -84, -84, 168, 168, 14); x.fill(); x.strokeStyle = '#14120c'; x.lineWidth = 8; roundRect(x, -72, -72, 144, 144, 8); x.stroke(); x.restore();
    arrow(x, 112, 128, 52, 0, '#14120c'); x.strokeStyle = '#14120c'; x.lineWidth = 20; x.beginPath(); x.moveTo(176, 180); x.quadraticCurveTo(160, 130, 116, 112); x.stroke();
  },
  (x, w, city) => { // no stopping (authentic white/red US plate in NYC/Miami/SF, blue circle elsewhere)
    if (city === 'nyc' || city === 'miami' || city === 'sf') {
      x.fillStyle = '#f4f4ee'; roundRect(x, 22, 6, w - 44, w - 12, 16); x.fill();
      x.strokeStyle = '#c8102e'; x.lineWidth = 9; roundRect(x, 30, 14, w - 60, w - 28, 12); x.stroke();
      x.fillStyle = '#c8102e'; x.fillRect(36, 20, w - 72, 58);
      x.fillStyle = '#fff'; x.font = `900 44px ${ROAD_FONT}`; x.fillText('NO', w / 2, 52);
      x.fillStyle = '#c8102e'; x.font = `900 34px ${ROAD_FONT}`; x.fillText('STOPPING', w / 2, 126); x.fillText('ANY', w / 2, 170); x.fillText('TIME', w / 2, 210);
    } else {
      x.fillStyle = '#1b4f9c'; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 6, 0, TAU); x.fill(); x.strokeStyle = '#c8102e'; x.lineWidth = 24; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 18, 0, TAU); x.stroke();
      x.beginPath(); x.moveTo(56, 56); x.lineTo(200, 200); x.moveTo(200, 56); x.lineTo(56, 200); x.stroke();
    }
  },
];

function buildRoadFurniture(scene) {
  const o = new THREE.Object3D(), r = localRand(3131), city = W.map.city;
  const faces = PLATES.map(draw => roadSheet(canvasTex(512, 512, (x, w, h) => {
    x.save(); x.scale(2, 2); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, 256, city); x.restore();
    x.globalCompositeOperation = 'source-atop';
    signWear(x, 0, 0, w, h, 61);
  }, { repeat: false, aniso: 16 }), { alphaTest: 0.5 }));
  // the same outline in bare aluminium, so a plate is not invisible from behind
  const backs = faces.map(f => new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (x, w, h) => { x.drawImage(f.map.image, 0, 0, w, h); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#8b9096'; x.fillRect(0, 0, w, h); }, { repeat: false }), alphaTest: 0.5, roughness: 0.55, metalness: 0.5 }));
  const spots = faces.map(() => []), posts = [];
  let k = 0;
  for (let s = 75; s < W.L - 30; s += 85 + r() * 70, k++) {
    if (goldenGate(s, 8)) continue;
    const side = k % 3 ? 1 : -1, q = posAt(s, side * (ROAD_HALF + 0.75)), yaw = Math.atan2(-q.tx, -q.tz);
    spots[k % faces.length].push([q.x, q.z, yaw]); posts.push([q.x, q.z, yaw]);
  }
  const plate = new THREE.PlaneGeometry(0.95, 0.95);
  faces.forEach((mat, i) => {
    const m = new THREE.InstancedMesh(plate, mat, spots[i].length);
    spots[i].forEach(([x, z, yaw], n) => { o.position.set(x, 2.55, z); o.rotation.set(0, yaw, 0); o.updateMatrix(); m.setMatrixAt(n, o.matrix); });
    m.frustumCulled = false; scene.add(m);
    const back = new THREE.InstancedMesh(plate.clone().rotateY(Math.PI).translate(0, 0, -0.008), backs[i], spots[i].length); back.instanceMatrix = m.instanceMatrix; back.frustumCulled = false; scene.add(back);
  });
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 3, 6).translate(0, 1.5, -0.04), new THREE.MeshStandardMaterial({ color: C(0x8a9096), metalness: 0.8, roughness: 0.4 }), posts.length);
  posts.forEach(([x, z, yaw], n) => { o.position.set(x, 0, z); o.rotation.set(0, yaw, 0); o.updateMatrix(); post.setMatrixAt(n, o.matrix); });
  post.frustumCulled = false; post.castShadow = true; scene.add(post);
  buildLanePaint(scene);
  buildCurveChevrons(scene);
  buildDelineators(scene);
  buildRoadStuds(scene);
}

// Raised retroreflective cat's-eye road studs (white lane dividers, amber edges) inspired by Strada/src/road-detail.js (1 InstancedMesh draw)
function buildRoadStuds(scene) {
  if (!W || !W.L) return;
  const lanes = [-3.5, 0, 3.5], edges = [-(ROAD_HALF - 0.18), ROAD_HALF - 0.18];
  const white = C(0xc2cde6), amber = C(0xd98422);
  const items = [];
  for (let s = 12; s < W.L - 12; s += 16) {
    if (goldenGate(s, 6)) continue;
    for (const l of lanes) { const q = posAt(s, l); items.push([q.x, q.z, Math.atan2(-q.tx, -q.tz), white]); }
    for (const l of edges) { const q = posAt(s, l); items.push([q.x, q.z, Math.atan2(-q.tx, -q.tz), amber]); }
  }
  if (!items.length) return;
  const geo = new THREE.BoxGeometry(0.11, 0.022, 0.13);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const o = new THREE.Object3D();
  items.forEach(([x, z, yaw, col], i) => {
    o.position.set(x, 0.014, z); o.rotation.set(0, yaw, 0); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); im.setColorAt(i, col);
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.frustumCulled = false;
  scene.add(im);
}

// High-speed optical flow: reflective yellow/black chevron curve boards along the outer shoulder of bends (2 InstancedMesh draws total)
function buildCurveChevrons(scene) {
  const spots = [], o = new THREE.Object3D();
  for (let s = 20; s < W.L - 20; s += 26) {
    if (goldenGate(s, 10)) continue;
    const a = posAt(s - 10, 0), b = posAt(s, 0), c = posAt(s + 10, 0);
    // Signed curvature from tangent cross product
    const cross = (b.tx - a.tx) * c.tz - (b.tz - a.tz) * c.tx;
    if (Math.abs(cross) < 0.045) continue;
    const outerSide = cross > 0 ? -1 : 1;
    const q = posAt(s, outerSide * (ROAD_HALF + 0.95));
    const yaw = Math.atan2(-q.tx, -q.tz);
    spots.push([q.x, q.z, yaw, outerSide > 0 ? 1 : -1]);
  }
  if (!spots.length) return;
  const chevTex = canvasTex(256, 320, (x, w, h) => {
    reflective(x, w, h, '#f6c218');
    x.fillStyle = '#14130f';
    x.beginPath();
    x.moveTo(46, 20); x.lineTo(136, 20); x.lineTo(222, h / 2); x.lineTo(136, h - 20);
    x.lineTo(46, h - 20); x.lineTo(132, h / 2); x.closePath(); x.fill();
    plateFrame(x, w, h, 8, 12, '#14130f', 8);
    signWear(x, 0, 0, w, h, 91);
  }, { repeat: false, aniso: 16 });
  const boardGeo = new THREE.PlaneGeometry(0.95, 1.18);
  const boardMat = roadSheet(chevTex, { side: THREE.DoubleSide });
  const boards = new THREE.InstancedMesh(boardGeo, boardMat, spots.length);
  const posts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.036, 0.036, 1.8, 5).translate(0, 0.9, -0.05),
    new THREE.MeshStandardMaterial({ color: C(0x6e747c), metalness: 0.75, roughness: 0.48 }),
    spots.length
  );
  spots.forEach(([x, z, yaw, flip], i) => {
    o.position.set(x, 1.38, z); o.rotation.set(0, yaw, 0); o.scale.set(flip, 1, 1); o.updateMatrix();
    boards.setMatrixAt(i, o.matrix);
    o.position.set(x, 0, z); o.scale.set(1, 1, 1); o.updateMatrix();
    posts.setMatrixAt(i, o.matrix);
  });
  boards.frustumCulled = false; posts.frustumCulled = false;
  scene.add(boards, posts);
}

// Orange flexible highway delineator bollards with white retroreflective collars along open stretches (1 InstancedMesh draw)
function buildDelineators(scene) {
  const spots = [], o = new THREE.Object3D();
  const open = (typeof CITY === 'function' && CITY() && CITY().open) || [];
  for (const [a, b, side] of open) {
    for (let s = a * W.L + 12; s < b * W.L - 12; s += 18) {
      if (goldenGate(s, 8)) continue;
      const q = posAt(s, side * (ROAD_HALF + 0.35));
      spots.push([q.x, q.z]);
    }
  }
  if (!spots.length) return;
  const tex = canvasTex(64, 128, (x, w, h) => {
    x.fillStyle = '#e85b18'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#f4f6f8'; x.fillRect(0, 14, w, 16); x.fillRect(0, 40, w, 14);
    x.fillStyle = '#1b1d20'; x.fillRect(0, h - 10, w, 10);
  }, { repeat: false, aniso: 8 });
  const mat = roadSheet(tex);
  const geo = new THREE.CylinderGeometry(0.045, 0.055, 0.92, 6).translate(0, 0.46, 0);
  const im = new THREE.InstancedMesh(geo, mat, spots.length);
  spots.forEach(([x, z], i) => {
    o.position.set(x, 0, z); o.rotation.set(0, 0, 0); o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
  });
  im.frustumCulled = false;
  scene.add(im);
}

// worn thermoplastic: crisp 256×512 direction arrows and SLOW legends with tyre-track abrasion & chips
function paintTex(draw) {
  return canvasTex(256, 512, (x, w, h) => {
    x.save(); x.scale(2, 1); draw(x, 128, h); x.restore();
    // Subtle reflective glass-bead speckle on top before chipping
    const r = localRand(77);
    x.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 650; i++) {
      x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(20,20,18,0.1)';
      x.fillRect(r() * w, r() * h, 2, 2);
    }
    // Tyre wear strips + random edge chipping
    x.globalCompositeOperation = 'destination-out';
    const wear = x.createLinearGradient(0, 0, w, 0);
    wear.addColorStop(0, 'rgba(0,0,0,0)'); wear.addColorStop(0.28, 'rgba(0,0,0,0.22)');
    wear.addColorStop(0.5, 'rgba(0,0,0,0.06)'); wear.addColorStop(0.72, 'rgba(0,0,0,0.22)');
    wear.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = wear; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      x.fillStyle = `rgba(0,0,0,${0.18 + r() * 0.62})`;
      x.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 8);
    }
  }, { repeat: false, aniso: 16 });
}
function buildLanePaint(scene) {
  const texes = [
    paintTex((x) => { x.fillStyle = '#d8d6cc'; x.beginPath(); x.moveTo(64, 20); x.lineTo(112, 180); x.lineTo(78, 170); x.lineTo(78, 492); x.lineTo(50, 492); x.lineTo(50, 170); x.lineTo(16, 180); x.closePath(); x.fill(); }),
    paintTex((x) => { x.fillStyle = '#d8d6cc'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 62px ${ROAD_FONT}`; x.save(); x.translate(64, 256); x.scale(1, 5.2); x.fillText('SLOW', 0, 0, 120); x.restore(); }),
  ];
  const lanes = [-5.25, -1.8, 1.8, 5.25], quad = new THREE.PlaneGeometry(1.5, 6).rotateX(-Math.PI / 2), o = new THREE.Object3D();
  texes.forEach((map, kind) => {
    const spots = [];
    for (let s = kind ? 260 : 130; s < W.L - 40; s += kind ? 520 : 240) {
      if (goldenGate(s, 8)) continue;
      for (const lane of lanes) { const q = posAt(s, lane); spots.push([q.x, q.z, Math.atan2(-q.tx, -q.tz)]); }
    }
    const mat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.55, opacity: 0.8, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
    const m = new THREE.InstancedMesh(quad, mat, spots.length);
    spots.forEach(([x, z, yaw], n) => { o.position.set(x, 0.022, z); o.rotation.set(0, yaw, 0); o.updateMatrix(); m.setMatrixAt(n, o.matrix); });
    m.frustumCulled = false; m.renderOrder = 2; m.receiveShadow = true; scene.add(m);
  });
}

buildDressing = (base => function (scene) { base(scene); buildRoadFurniture(scene); })(buildDressing);
