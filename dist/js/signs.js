'use strict';
// ---------- road signs, roadside plates, lane paint and sharper lettering ----------

// every painted sign and shop front stays legible at a glancing angle
canvasTex = (base => function (w, h, draw, opts = {}) { return base(w, h, draw, Object.assign({}, opts, { aniso: Math.max(8, opts.aniso || 0) })); })(canvasTex);

const ROAD_FONT = '"DIN Alternate", "Helvetica Neue", "Hiragino Sans", Arial, sans-serif';
const ROAD_STYLE = { tokyo: { bg: '#10468c', shield: '#10468c' }, london: { bg: '#00703c', shield: '#f7d117' }, paris: { bg: '#1b4f9c', shield: '#c8102e' },
  dubai: { bg: '#1b3a6b', shield: '#c8102e' }, hongkong: { bg: '#0b6b46', shield: '#f7d117' }, sydney: { bg: '#00653a', shield: '#f7d117' } };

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
    reflective(x, w, h, style.bg); plateFrame(x, w, h, 14, 30, '#f4f8f4', 9);
    x.textBaseline = 'middle';
    if (route) { // route shield
      x.fillStyle = style.shield; roundRect(x, 44, 44, 168, 104, 16); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 6; roundRect(x, 44, 44, 168, 104, 16); x.stroke();
      x.fillStyle = style.shield === '#f7d117' ? '#14210f' : '#fff'; x.textAlign = 'center'; x.font = `900 62px ${ROAD_FONT}`; x.fillText(route, 128, 99, 148);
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
    reflective(x, w, 448, style.bg); plateFrame(x, w, 448, 12, 26, '#f4f8f4', 8);
    x.fillStyle = '#f4f8f4'; roundRect(x, 34, 34, w - 68, 92, 12); x.fill();
    x.fillStyle = '#10251a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 60px ${ROAD_FONT}`; x.fillText(`EXIT ${number}`, w / 2, 82);
    x.fillStyle = '#f7faf7'; x.font = `800 56px ${ROAD_FONT}`; x.fillText(place, w / 2, 204, w - 56);
    x.font = `600 46px ${ROAD_FONT}`; x.fillText(metres, w / 2, 280);
    arrow(x, w / 2, 368, 44, Math.PI / 4, '#f7faf7');
  }, { repeat: false, aniso: 16 });
}

// overhead gantry at the start of each neighbourhood: lattice truss, two lit sign faces
streetSigns = function (scene, M) {
  const city = W.map.city;
  CITY().zones.forEach(([f, name, street], i) => {
    const s = f * W.L + (f ? 8 : 90);
    if (goldenGate(s)) return;
    const t = landmark(scene, M, s, 0), next = CITY().zones[(i + 1) % CITY().zones.length][1];
    const route = (street.match(/\b[A-Z]{1,2} ?\d{1,3}\b/) || [''])[0].replace(' ', '') || String(1 + (i * 17 + name.length * 7) % 96);
    for (const x of [-9.6, 9.6]) { t.box('steel', 0.34, 8.6, 0.34, x, 4.3); t.box('paving', 0.9, 0.7, 0.9, x, 0.35); }
    for (const y of [7.55, 8.55]) for (const z of [-0.3, 0.3]) t.strut('steel', V3(-9.6, y, z), V3(9.6, y, z), 0.07);
    for (let x = -9.6; x < 9.5; x += 1.2) for (const z of [-0.3, 0.3]) { t.strut('steel', V3(x, 7.55, z), V3(x + 0.6, 8.55, z), 0.035); t.strut('steel', V3(x + 0.6, 8.55, z), V3(x + 1.2, 7.55, z), 0.035); }
    t.panel(guideTex(city, name, street, route, i % 2), 7.6, 3.33, 3.9, 6.9, -0.42, Math.PI, 1.05);
    t.panel(exitTex(city, 2 + i * 3, next, `${[250, 400, 600, 800][i % 4]} m`), 3.4, 2.98, -4.6, 6.75, -0.42, Math.PI, 1.05);
    for (const x of [1.4, 3.9, 6.4, -4.6]) { t.box('dark', 0.08, 0.08, 1.0, x, 8.75, -0.8); t.box('lit', 0.5, 0.08, 0.14, x, 8.7, -1.3); }
    t.done();
  });
};

// ---------- kerbside plates and lane paint ----------
const PLATES = [
  (x, w) => { // speed limit
    x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 4, 0, TAU); x.fill(); x.strokeStyle = '#c8102e'; x.lineWidth = 30; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 22, 0, TAU); x.stroke();
    x.fillStyle = '#111'; x.font = `900 112px ${ROAD_FONT}`; x.fillText('65', w / 2, w / 2 + 6);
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
  (x, w) => { // no stopping
    x.fillStyle = '#1b4f9c'; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 6, 0, TAU); x.fill(); x.strokeStyle = '#c8102e'; x.lineWidth = 24; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 18, 0, TAU); x.stroke();
    x.beginPath(); x.moveTo(56, 56); x.lineTo(200, 200); x.moveTo(200, 56); x.lineTo(56, 200); x.stroke();
  },
];

function buildRoadFurniture(scene) {
  const o = new THREE.Object3D(), r = localRand(3131);
  const faces = PLATES.map(draw => new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (x, w, h) => { x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, w, h); }, { repeat: false }),
    alphaTest: 0.5, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.22 }));
  faces.forEach(m => { m.emissiveMap = m.map; });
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
  });
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 3, 6).translate(0, 1.5, -0.04), new THREE.MeshStandardMaterial({ color: C(0x8a9096), metalness: 0.8, roughness: 0.4 }), posts.length);
  posts.forEach(([x, z, yaw], n) => { o.position.set(x, 0, z); o.rotation.set(0, yaw, 0); o.updateMatrix(); post.setMatrixAt(n, o.matrix); });
  post.frustumCulled = false; post.castShadow = true; scene.add(post);
  buildLanePaint(scene);
}

// worn thermoplastic: direction arrows in each lane, now and then SLOW
function paintTex(draw) {
  return canvasTex(128, 512, (x, w, h) => {
    draw(x, w, h);
    const r = localRand(77); x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 1700; i++) { x.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.6})`; x.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 7); }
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
