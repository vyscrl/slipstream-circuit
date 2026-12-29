'use strict';
// ---------- first person: a real modelled interior in every car, with live instruments ----------
const TRIM = { // seat/dash leather, second leather, accent, badge
  m: [0x14161c, 0x1b1f2a, 0x2f7dff, 'M'], amg: [0x141112, 0x3a0d10, 0xff3040, 'AMG'], gr: [0x151516, 0x2a0e10, 0xff4438, 'GR'],
  vette: [0x1a1512, 0x3a2416, 0xff9a2e, 'C8'], mclaren: [0x131314, 0x22150c, 0xff7a10, 'McL'], lambo: [0x121212, 0x2a2406, 0xffd21e, 'LP'],
  ferrari: [0x5a0b0e, 0x1a1a1c, 0xffd21e, 'F'], porsche: [0x3a2415, 0x1c1410, 0xffb45a, 'PORSCHE'], other: [0x16161a, 0x24242a, 0x4fe6ff, ''] };
const trimOf = S => TRIM[/Ferrari/.test(S.name) ? 'ferrari' : /Porsche/.test(S.name) ? 'porsche' : TRIM[S.brand] ? S.brand : 'other'];

function driverHands(rim, body, centre) {
  const grain = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); const r = localRand(77); for (let i = 0; i < 2600; i++) { const v = 70 + r() * 120 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * w, r() * h, 1.5, 1.5); } });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.encoding = THREE.LinearEncoding;
  const glove = new THREE.MeshStandardMaterial({ color: C(0x141418), roughness: 0.45, bumpMap: grain, bumpScale: 0.0015 }), cloth = new THREE.MeshStandardMaterial({ color: C(0x1e2636), roughness: 0.92, bumpMap: grain, bumpScale: 0.004 });
  const put = (geo, mat, p, parent, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(p[0], p[1], p[2]); m.rotation.z = rz; parent.add(m); return m; };
  const limb = (pts, r, mat, parent) => { parent.add(new THREE.Mesh(tube(pts, r, 14), mat)); for (const p of [pts[0], pts[pts.length - 1]]) put(new THREE.SphereGeometry(r, 10, 8), mat, p, parent); };
  for (const sg of [-1, 1]) {
    const hx = sg * 0.165;
    put(new THREE.SphereGeometry(0.03, 16, 12).scale(0.85, 1.25, 0.8), glove, [hx + sg * 0.01, 0.022, -0.022], rim, sg * 0.25);
    for (let f = 0; f < 4; f++) { const y = 0.046 - f * 0.017; limb([[hx + sg * 0.02, y, -0.025], [hx + sg * 0.005, y, 0.026], [hx - sg * 0.02, y - 0.004, 0.02]], 0.0082, glove, rim); }
    limb([[hx + sg * 0.004, 0.04, -0.034], [hx - sg * 0.022, 0.056, -0.024], [hx - sg * 0.032, 0.063, -0.002]], 0.0095, glove, rim);
    limb([[hx + sg * 0.012, 0, -0.033], [hx + sg * 0.026, -0.032, -0.07]], 0.025, glove, rim);
    const wx = centre.x + hx + sg * 0.028, wy = centre.y - 0.012, wz = centre.z - 0.05;
    limb([[wx, wy, wz], [wx + sg * 0.065, wy - 0.12, wz - 0.13], [wx + sg * 0.085, wy - 0.23, wz - 0.28]], 0.038, cloth, body);
  }
}

// a screen mesh that faces the driver
function facing(map, w, h, p, parent, tilt = -0.2) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: true }));
  m.position.copy(p); m.rotation.set(tilt, Math.PI, 0, 'YXZ'); parent.add(m); return m;
}

function attachCockpit(car, S) {
  loadModel('cockpit', true).then(scene => {
    const src = scene.clone(true), holder = new THREE.Group(), group = new THREE.Group(); holder.add(src); group.add(holder);
    const find = n => src.getObjectByName(n), centre = o => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    alignCar(holder, ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map(find), 2.65);
    ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].forEach(n => { find(n).visible = false; });
    const [leather, second, accent, badge] = trimOf(S), mats = new Map();
    car.modelPaint = car.modelPaint || [];
    src.traverse(o => {
      if (!o.isMesh) return;
      o.receiveShadow = true; o.castShadow = !/glass/i.test(o.material.name);
      let m = mats.get(o.material);
      if (!m) {
        const n = o.material.name; m = o.material.clone();
        const hide = (c, rough, metal) => { m.map = null; m.color = C(c); if (rough != null) m.roughness = rough; if (metal != null) m.metalness = metal; };
        if (n === 'Body_Color') { m = new THREE.MeshPhysicalMaterial({ name: n, color: C(S.paints[car.paintIdx || 0].c), metalness: 0.65, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }); car.modelPaint.push(m); }
        else if (n === 'Leather_red') hide(leather, 0.55);
        else if (n === 'Leather') hide(second, 0.6);
        else if (n === 'Carpet') hide(0x0c0c0e, 0.95);
        else if (n === 'Interior_light') hide(0x202126, 0.6, 0.15);
        else if (n === 'Interior_dark') hide(0x131317, 0.55, 0.2);
        else if (n === 'plastic_gray') hide(0x26282e, 0.5, 0.3);
        else if (n === 'Ferrari_Yellow') hide(trimOf(S) === TRIM.ferrari ? 0xf2c200 : 0x26272b, 0.45);
        else if (n === 'metal_gray') hide(0x3b3e46, 0.36, 0.85);
        else if (/glass/i.test(n)) m = new THREE.MeshPhysicalMaterial({ name: n, color: C(0x0b141a), roughness: 0.02, transparent: true, opacity: 0.1, depthWrite: false });
        m.envMapIntensity = n === 'Body_Color' ? 1.3 : /chrome|metal/i.test(n) ? 0.3 : 0.08; if (W.envRT) m.envMap = W.envRT.texture; ENV_MATS.push(m); mats.set(o.material, m);
      }
      o.material = m;
    });
    car.body.add(group); car.body.updateMatrixWorld(true);
    const c = car.body.worldToLocal(centre(find('steering_wheel'))), pivot = new THREE.Group(), rim = new THREE.Group();
    pivot.position.copy(c); pivot.rotation.x = 0.38; group.add(pivot); pivot.add(rim); car.root.updateMatrixWorld(true); rim.attach(find('steering_wheel'));
    driverHands(rim, group, c);
    group.traverse(o => { if (o.isMesh && o.material && !o.material.transparent) o.castShadow = o.receiveShadow = true; });
    if (badge) facing(canvasTex(128, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#e6e9ee'; x.font = `italic bold ${badge.length > 4 ? 22 : 36}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(badge, w / 2, h / 2); }, { repeat: false }), 0.07, 0.035, V3(0, 0, -0.048), rim, 0);
    const I = car.interior, at = (x, y, z) => V3(x, c.y + y, c.z + z);
    // the donor dash carries its own model lettering: cover it with this car's nameplate
    facing(canvasTex(512, 112, (x, w, h) => { x.fillStyle = '#0b0c10'; x.fillRect(0, 0, w, h); x.fillStyle = '#cfd5de'; x.textAlign = 'center'; x.textBaseline = 'middle'; let size = 52; do x.font = `italic 700 ${size--}px sans-serif`; while (x.measureText(S.name.toUpperCase()).width > w - 24); x.fillText(S.name.toUpperCase(), w / 2, h / 2); }, { repeat: false }), 0.17, 0.037, at(c.x - 0.8, 0.008, 0.175), group, -0.3);
    { // housings, so the screens read as part of the dash
      const shell = new THREE.MeshStandardMaterial({ color: C(0x0d0d10), roughness: 0.5, envMapIntensity: 0.35 });
      const house = (w, h, p, tilt) => { const g = new THREE.Group(); g.position.copy(p); g.rotation.set(tilt, Math.PI, 0, 'YXZ'); group.add(g);
        for (const [geo, y, z] of [[rbox(w + 0.02, h + 0.018, 0.03), 0, -0.019], [rbox(w + 0.03, 0.014, 0.06), h / 2 + 0.012, -0.002]]) { const m = new THREE.Mesh(geo, shell); m.position.set(0, y, z); m.castShadow = m.receiveShadow = true; g.add(m); } };
      house(0.235, 0.092, at(c.x, 0.168, 0.05), -0.14); house(0.21, 0.122, at(c.x - 0.36, 0.045, 0.085), -0.22);
    }
    facing(I.clusterTex, 0.235, 0.092, at(c.x, 0.168, 0.05), group, -0.14);
    const dc = document.createElement('canvas'); dc.width = 384; dc.height = 224;
    const dt = new THREE.CanvasTexture(dc); dt.encoding = THREE.sRGBEncoding;
    facing(dt, 0.21, 0.122, at(c.x - 0.36, 0.045, 0.085), group, -0.22);
    I.dashCanvas = dc; I.dashTex = dt; car.accent = '#' + accent.toString(16).padStart(6, '0');
    const mir = facing(I.mirrorMat.map, 0.212, 0.056, at(c.x - 0.323, 0.297, -0.128), group, 0); mir.material = I.mirrorMat;
    I.mirrorMat.side = THREE.DoubleSide; I.mirror = mir; I.wheelRim = rim; I.wheelPivot = pivot;
    S.eye.splice(0, 3, c.x, c.y + 0.285, c.z - 0.4); S.hood.splice(0, 3, 0, c.y + 0.3, c.z + 0.35);
    car.donor = group; setCockpitMode(car, !!car.fp);
  }).catch(err => console.error(err.message || err));
}

// ---------- instrument cluster: tach, mph speedometer, gear, nitro ----------
function drawCluster(car, s) {
  const x = car.interior.clusterCanvas.getContext('2d'), w = 512, h = 200, acc = car.accent || '#4fe6ff';
  const cv = car.interior.clusterCanvas; if (cv.height !== h) cv.height = h;
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d1018'); g.addColorStop(1, '#030406');
  x.clearRect(0, 0, w, h); x.fillStyle = g; x.beginPath(); x.moveTo(70, 4); x.lineTo(442, 4); x.quadraticCurveTo(510, 20, 508, 196); x.lineTo(4, 196); x.quadraticCurveTo(2, 20, 70, 4); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const dial = (cx, cy, r, v, max, step, label, redFrom) => {
    const a0 = 0.78 * Math.PI, span = 1.44 * Math.PI, at = f => a0 + span * f;
    x.lineWidth = 9; x.strokeStyle = '#18202c'; x.beginPath(); x.arc(cx, cy, r, at(0), at(1)); x.stroke();
    x.strokeStyle = redFrom && v >= redFrom ? '#ff3040' : acc; x.beginPath(); x.arc(cx, cy, r, at(0), at(clamp(v / max, 0, 1))); x.stroke();
    for (let i = 0; i <= max / step + 0.01; i++) {
      const a = at(i * step / max), big = true;
      x.strokeStyle = redFrom && i * step >= redFrom ? '#ff3040' : '#dfe8f4'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14)); x.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); x.stroke();
      x.fillStyle = '#aab8ca'; x.font = '600 13px sans-serif'; x.fillText(String(i * step), cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24));
    }
    const a = at(clamp(v / max, 0, 1)); x.strokeStyle = '#ff5a3c'; x.lineWidth = 4; x.beginPath(); x.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); x.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4)); x.stroke();
    x.fillStyle = '#7f8ea3'; x.font = '600 11px sans-serif'; x.fillText(label, cx, cy + r * 0.62);
  };
  const mph = s.kmh * 0.621371;
  dial(112, 112, 88, s.rpm / 1000, 9, 1, 'x1000 rpm', s.redline / 1000 * 0.9);
  dial(400, 112, 88, mph, 320, 40, 'MPH');
  x.fillStyle = '#fff'; x.font = 'italic 800 34px sans-serif'; x.fillText(s.gearLabel, 112, 112);
  x.fillStyle = '#fff'; x.font = 'italic 800 30px sans-serif'; x.fillText(String(Math.round(mph)), 400, 112);
  x.font = 'italic 900 66px sans-serif'; x.fillText(String(Math.round(mph)), 256, 76);
  x.fillStyle = acc; x.font = '700 15px sans-serif'; x.fillText('MPH', 256, 118);
  x.fillStyle = '#1b2230'; x.fillRect(196, 140, 120, 8); x.fillStyle = s.boost > 0.5 ? '#ffffff' : '#ffa12e'; x.fillRect(196, 140, 120 * s.nitro, 8);
  x.fillStyle = '#7f8ea3'; x.font = '600 11px sans-serif'; x.fillText('NITRO', 256, 162);
  x.fillStyle = s.hb ? '#ff3040' : '#232b39'; x.fillText('(P)', 222, 182); x.fillStyle = s.lights ? '#3ddc84' : '#232b39'; x.fillText('LIGHTS', 280, 182);
  car.interior.clusterTex.needsUpdate = true;
}
// ---------- centre screen: moving map, radio, clock ----------
function drawDash(car, v, road, radio) {
  const I = car.interior; if (!I.dashCanvas) return;
  const x = I.dashCanvas.getContext('2d'), w = 384, h = 224, acc = car.accent;
  x.fillStyle = '#05080f'; x.fillRect(0, 0, w, h);
  const cs = Math.cos(v.yaw), sn = Math.sin(v.yaw), i0 = road >= 0 ? road : 0;
  x.save(); x.beginPath(); x.rect(0, 30, w, 150); x.clip();
  x.strokeStyle = '#2b3f63'; x.lineWidth = 16; x.lineJoin = 'round'; x.beginPath();
  for (let k = -60; k <= 140; k += 3) { const i = wrapI(i0 + k), dx = W.P[i][0] - v.x, dz = W.P[i][1] - v.z, px = w / 2 - (dx * cs - dz * sn) * 0.5, py = 150 - (dx * sn + dz * cs) * 0.5; k === -60 ? x.moveTo(px, py) : x.lineTo(px, py); }
  x.stroke(); x.strokeStyle = acc; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(w / 2, 138); x.lineTo(w / 2 + 10, 162); x.lineTo(w / 2, 156); x.lineTo(w / 2 - 10, 162); x.closePath(); x.fill(); x.restore();
  x.textBaseline = 'middle'; x.font = '700 17px sans-serif'; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(W.map.name.toUpperCase(), 12, 16);
  const d = new Date(); x.textAlign = 'right'; x.fillText(d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'), w - 12, 16);
  x.textAlign = 'left'; x.fillStyle = acc; x.font = '700 15px sans-serif'; x.fillText(radio ? '♫ VISCERAL FM' : 'RADIO OFF  [M]', 12, 204);
  x.fillStyle = '#9fb0c8'; x.textAlign = 'right'; x.fillText(Math.abs(v.latG).toFixed(1) + ' g', w - 12, 204);
  I.dashTex.needsUpdate = true;
}
