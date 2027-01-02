'use strict';
// ---------- first person: a real modelled interior in every car, with live instruments ----------
const TRIM = { // seat/dash leather, second leather, accent, badge
  m: [0x14161c, 0x1b1f2a, 0x2f7dff, 'M'], amg: [0x141112, 0x3a0d10, 0xff3040, 'AMG'], gr: [0x151516, 0x2a0e10, 0xff4438, 'GR'],
  vette: [0x1a1512, 0x3a2416, 0xff9a2e, 'C8'], mclaren: [0x131314, 0x22150c, 0xff7a10, 'McL'], lambo: [0x121212, 0x2a2406, 0xffd21e, 'LP'],
  ferrari: [0x5a0b0e, 0x1a1a1c, 0xffd21e, 'F'], porsche: [0x3a2415, 0x1c1410, 0xffb45a, 'PORSCHE'],
  nissan: [0x121318, 0x181c26, 0xff4a3a, 'NISMO'], mazda: [0x17110e, 0x2a1a10, 0xff7b45, 'MAZDA'], ford: [0x101218, 0x182034, 0x3d8bff, 'GT'],
  dodge: [0x100f10, 0x3a0a0c, 0xff2a2a, 'SRT'], chevy: [0x4a2a14, 0x17120f, 0xffc36b, 'SS'], aston: [0x0e2a22, 0x4a3218, 0x5fe0a8, 'AM'],
  audi: [0x1a1b1f, 0x2b2d33, 0xff2d55, 'RS'], other: [0x16161a, 0x24242a, 0x4fe6ff, ''] };
const MARQUE = [['ferrari', /Ferrari/], ['porsche', /Porsche/], ['nissan', /Nissan/], ['mazda', /Mazda/], ['ford', /Ford/], ['dodge', /Dodge/], ['chevy', /Camaro/], ['aston', /Aston/], ['audi', /Audi/]];
const marqueOf = S => S.marque || (S.marque = (MARQUE.find(m => m[1].test(S.name)) || [TRIM[S.brand] ? S.brand : 'other'])[0]); // cached: the cluster asks every redraw
const trimOf = S => TRIM[marqueOf(S)];

// cross-section of the modelled rim at twelve o'clock, in rim space
function rimTop(rim, wheel) {
  rim.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(rim.matrixWorld).invert(), v = new THREE.Vector3(), m = new THREE.Matrix4(), pts = [];
  wheel.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; m.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); if (Math.abs(v.x) < 0.015 && v.y > 0.1) pts.push([v.y, v.z]); } });
  if (pts.length < 4) return null;
  const y1 = Math.max(...pts.map(p => p[0])), near = pts.filter(p => p[0] > y1 - 0.034), z = near.map(p => p[1]);
  return { y1, y0: Math.min(...near.map(p => p[0])), z0: Math.min(...z), z1: Math.max(...z) };
}

// sleek fitted racing gloves at nine and three, fingers wrapped snugly onto the rim (never detaching during turns)
function driverHands(rim, body, centre, wheel, accent) {
  const tx = cabinTextures().leather;
  // Charcoal motorsport leather with subtle contrast stitching matched to the cabin accent
  const glove = new THREE.MeshStandardMaterial({ color: C(0x23252a), roughness: 0.56, metalness: 0.05, normalMap: tx.normalMap, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.45 });
  const cuff = new THREE.MeshStandardMaterial({ color: C(0x14161a), roughness: 0.85, metalness: 0, normalMap: tx.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.25 });
  const stitch = new THREE.MeshStandardMaterial({ color: C(accent).lerp(C(0xc8cdd4), 0.45), roughness: 0.55 });
  const gripPad = new THREE.MeshStandardMaterial({ color: C(0x181a1e), roughness: 0.82 });
  // where the rim really is: the wheel's outermost points level with its hub
  rim.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(rim.matrixWorld).invert(), v = new THREE.Vector3(), m = new THREE.Matrix4(), side = { '-1': [], 1: [] };
  wheel.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; m.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); if (Math.abs(v.y) < 0.025 && Math.abs(v.x) > 0.13) side[Math.sign(v.x)].push([v.x, v.z]); } });
  const add = (geo, mat, parent) => { const o = new THREE.Mesh(geo, mat); parent.add(o); return o; };
  const ball = (p, r, mat, parent) => add(new THREE.SphereGeometry(r, 10, 8), mat, parent).position.set(p[0], p[1], p[2]);
  const limb = (pts, radii, mat, parent) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = V3(...pts[i]), b = V3(...pts[i + 1]), d = b.clone().sub(a), seg = add(new THREE.CylinderGeometry(radii[i + 1], radii[i], d.length(), 10, 1, true), mat, parent);
      seg.position.copy(a).addScaledVector(d, 0.5); seg.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
    }
    pts.forEach((p, i) => ball(p, radii[i], mat, parent));
  };
  for (const sg of [-1, 1]) {
    const pts = side[sg]; let lo = 0.15, hi = 0.175, zc = 0;
    if (pts.length > 8) { const xs = pts.map(p => Math.abs(p[0])); hi = Math.max(...xs); lo = Math.max(0.13, hi - 0.036); const zs = pts.filter(p => Math.abs(p[0]) > lo).map(p => p[1]); zc = (Math.min(...zs) + Math.max(...zs)) / 2; }
    const cx = sg * (lo + hi) / 2, R = (hi - lo) / 2 + 0.004;
    const ring = (deg, y, r = R) => { const a = deg * Math.PI / 180; return [cx + sg * Math.cos(a) * r, y, zc + Math.sin(a) * r]; };
    for (let f = 0; f < 4; f++) { // slim tapered fingers wrapping cleanly around the rim
      const y = 0.025 - f * 0.017, k = f === 3 ? 0.84 : 1;
      limb([ring(-52, y, R + 0.004), ring(0, y - 0.001, R + 0.004), ring(65, y - 0.002), ring(132, y - 0.005)], [0.0098, 0.0094, 0.0086, 0.0074].map(x => x * k), glove, rim);
      add(tube([ring(-42, y, R + 0.011), ring(-14, y, R + 0.011)], 0.0007, 6), stitch, rim);
    }
    // Compact contoured hand back + knuckle ridge (no giant protruding sphere)
    const back = add(new THREE.SphereGeometry(0.027, 14, 12), glove, rim);
    back.scale.set(0.55, 1.35, 0.62);
    back.position.set(...ring(-58, -0.003, R + 0.006));
    back.rotation.set(0.08, sg * 0.35, sg * 0.14);
    const pad = add(new THREE.BoxGeometry(0.005, 0.056, 0.014), gripPad, rim);
    pad.position.set(...ring(-38, -0.002, R + 0.012));
    pad.rotation.set(0, sg * 0.25, sg * 0.08);
    // Thumb hooked gently onto the inner rim/spoke
    const heel = ring(-90, -0.016, R + 0.005);
    limb([heel, ring(-128, 0.018, R + 0.009), [cx - sg * 0.019, 0.044, zc - 0.005]], [0.011, 0.0094, 0.0076], glove, rim);
    // Fitted wrist & cuff travel WITH the rim so hands never rip apart from wrists while turning
    const wrist = [heel[0] + sg * 0.01, heel[1] - 0.028, heel[2] - 0.024];
    const end = [wrist[0] + sg * 0.035, wrist[1] - 0.085, wrist[2] - 0.095];
    limb([heel, wrist], [0.021, 0.024], glove, rim);
    limb([wrist, end], [0.025, 0.037], cuff, rim); // a sleeve, thick enough to read as an arm
    const strap = add(new THREE.TorusGeometry(0.025, 0.0028, 6, 20), stitch, rim);
    strap.position.set(...wrist); strap.rotation.set(0.95, sg * 0.28, 0);
  }
}

// a screen mesh that faces the driver
function facing(map, w, h, p, parent, tilt = -0.2) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: true }));
  m.position.copy(p); m.rotation.set(tilt, Math.PI, 0, 'YXZ'); parent.add(m); return m;
}

// ---------- cabin materials, mirror, lights and wet glass ----------
const AO_LAYER = 3;
let CABIN_TEX = null;
function cabinTextures() { // fine leather grain and tight motorsport 2x2 twill carbon weave, built once
  if (CABIN_TEX) return CABIN_TEX;
  const leather = pbrSet(256, 256, 4242, (a, h, ro, w, hh, r) => {
    a.fillStyle = '#d4d6da'; a.fillRect(0, 0, w, hh); h.fillStyle = '#808080'; h.fillRect(0, 0, w, hh); ro.fillStyle = grey(168); ro.fillRect(0, 0, w, hh);
    for (let i = 0; i < 2400; i++) { const x = r() * w, y = r() * hh, s = 1.2 + r() * 3.1; h.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.16})`; h.beginPath(); h.ellipse(x, y, s, s * (0.55 + r() * 0.45), r() * 3, 0, TAU); h.fill(); h.strokeStyle = 'rgba(0,0,0,.22)'; h.lineWidth = 0.7; h.stroke(); }
    speckle(a, w, hh, r, 1200, '70,70,75', 0.22, 1.5);
  }, 1.0);
  const carbon = pbrSet(256, 256, 99, (a, h, ro, w) => {
    const n = 32, s = w / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const across = (i + j) % 4 < 2, g = a.createLinearGradient(i * s, j * s, i * s + (across ? 0 : s), j * s + (across ? s : 0));
      g.addColorStop(0, '#8d9198'); g.addColorStop(0.5, '#c2c7cf'); g.addColorStop(1, '#8d9198'); a.fillStyle = g; a.fillRect(i * s, j * s, s, s);
      const k = h.createLinearGradient(i * s, j * s, i * s + (across ? 0 : s), j * s + (across ? s : 0)); k.addColorStop(0, '#5a5a5a'); k.addColorStop(0.5, '#a8a8a8'); k.addColorStop(1, '#5a5a5a'); h.fillStyle = k; h.fillRect(i * s, j * s, s, s);
      ro.fillStyle = grey(across ? 85 : 118); ro.fillRect(i * s, j * s, s, s);
    }
  }, 0.75);
  return (CABIN_TEX = { leather, carbon });
}
function surfaceUv(geo, scale) { // the donor has no usable uv: project along each vertex's strongest axis
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const [u, v] = ax > ay && ax > az ? [z, y] : ay > az ? [x, z] : [x, y]; uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
// cut the donor's low windscreen header out of the driver's sightline
function openHeader(group, body, eye) {
  const v = new THREE.Vector3(), m = new THREE.Matrix4(), inv = new THREE.Matrix4();
  body.updateMatrixWorld(true); inv.copy(body.matrixWorld).invert();
  group.traverse(o => {
    if (!o.isMesh || !o.geometry.index) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    const p = o.geometry.attributes.position, idx = o.geometry.index.array, keep = [], high = new Uint8Array(p.count);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); high[i] = v.y > eye.y - 0.012 && Math.abs(v.x) < 0.6 && v.z > eye.z - 0.3 && v.z < eye.z + 1.0 ? 1 : 0; }
    for (let i = 0; i < idx.length; i += 3) if (!(high[idx[i]] || high[idx[i + 1]] || high[idx[i + 2]])) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    if (keep.length < idx.length) { const g = o.geometry.clone(); g.setIndex(keep); o.geometry = g; }
  });
}
function pill(w, h, r) {
  const s = new THREE.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s;
}
// the rear-view mirror hangs from a slim header and is aimed at the driver
function rearMirror(group, eye, mat) {
  const W2 = 0.305, H2 = 0.086, at = V3(eye.x - 0.22, eye.y + 0.127, eye.z + 0.50);
  const glass = new THREE.ShapeGeometry(pill(W2, H2, 0.026), 8), p = glass.attributes.position, uv = glass.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getX(i) / W2, p.getY(i) / H2 + 0.5); // left and right swap, like a mirror
  const head = new THREE.Group(); head.position.copy(at); group.add(head);
  const mir = new THREE.Mesh(glass, mat); mir.position.z = 0.012; head.add(mir);
  const shell = new THREE.MeshStandardMaterial({ color: C(0x0b0b0e), roughness: 0.28, metalness: 0.4, envMapIntensity: 0.6 });
  const back = new THREE.Mesh(new THREE.ExtrudeGeometry(pill(W2 + 0.016, H2 + 0.016, 0.032), { depth: 0.016, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 8 }), shell); back.position.z = -0.014; head.add(back);
  const coating = canvasTex(256, 72, (ctx, w, h) => {
    const tint = ctx.createLinearGradient(0, 0, 0, h);
    tint.addColorStop(0, 'rgba(170,204,229,0.17)');
    tint.addColorStop(0.15, 'rgba(134,178,207,0.03)');
    tint.addColorStop(0.74, 'rgba(8,19,27,0.04)');
    tint.addColorStop(1, 'rgba(6,12,19,0.42)');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, w, h);
  }, { repeat: false });
  const surface = new THREE.Mesh(glass, new THREE.MeshBasicMaterial({
    map: coating, transparent: true, depthWrite: false, toneMapped: false,
  }));
  surface.position.z = 0.013;
  head.add(surface);
  const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.002, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x76c8a3 }));
  sensor.position.set(W2 * 0.35, -H2 * 0.53, 0.014);
  head.add(sensor);
  group.updateWorldMatrix(true, false);
  head.lookAt(group.localToWorld(eye.clone()));
  const bar = new THREE.Mesh(tube([[eye.x + 0.34, eye.y + 0.205, eye.z + 0.4], [eye.x, eye.y + 0.262, eye.z + 0.5], [eye.x - 0.38, eye.y + 0.268, eye.z + 0.52], [eye.x - 0.74, eye.y + 0.25, eye.z + 0.5], [eye.x - 1.02, eye.y + 0.19, eye.z + 0.4]], 0.017, 30), shell); group.add(bar);
  group.add(new THREE.Mesh(tube([[at.x, at.y + 0.035, at.z + 0.01], [at.x - 0.005, at.y + 0.085, at.z + 0.035], [at.x - 0.01, eye.y + 0.268, eye.z + 0.52]], 0.007, 8), shell));
  return mir;
}
function shiftLights(group, p) { // sleek recessed shift-light pod flush along the top of the instrument housing
  const bar = new THREE.Mesh(new THREE.ExtrudeGeometry(pill(0.186, 0.013, 0.006), { depth: 0.012, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 }),
    new THREE.MeshStandardMaterial({ color: C(0x090a0d), roughness: 0.3, metalness: 0.6 }));
  bar.position.set(p.x, p.y, p.z - 0.008); bar.rotation.set(-0.14, Math.PI, 0, 'YXZ'); group.add(bar);
  const leds = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.0045, 0.003), new THREE.MeshBasicMaterial({ color: 0x0a0b0e }));
    m.position.set(p.x + 0.0715 - i * 0.013, p.y, p.z - 0.011);
    m.rotation.set(-0.14, Math.PI, 0, 'YXZ');
    group.add(m); leds.push(m);
  }
  return leds;
}
// rain beads on the windscreen and two wipers that clear it
function windscreen(group, eye) {
  const W2 = 512, H2 = 256; // quarter-pixel upload vs 1024x512 keeps Tokyo Rain silky smooth
  const c = document.createElement('canvas'); c.width = W2; c.height = H2;
  const drops = document.createElement('canvas'); drops.width = W2; drops.height = H2;
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.66), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  m.position.set(eye.x - 0.02, eye.y + 0.035, eye.z + 0.74); m.rotation.y = Math.PI; m.renderOrder = 12; group.add(m);
  return { m, c, drops, ctx: c.getContext('2d'), dctx: drops.getContext('2d'), w: W2, h: H2, tex, phase: 0, last: -Math.PI * 0.94, dropCarry: 0 };
}
function updateWindscreen(G, dt, rain, speed) {
  G.m.visible = rain > 0.03; if (!G.m.visible) return;
  const d = G.dctx, x = G.ctx, w = G.w, h = G.h;
  G.dropCarry += rain * dt * (42 + speed * 0.9);
  const n = Math.min(28, G.dropCarry | 0); G.dropCarry -= n;
  for (let i = 0; i < n; i++) {
    const px = rnd() * w, py = rnd() * h, r = 0.7 + rnd() * rnd() * 2.1;
    // Slight radial streak at high speed sells velocity on the wet glass
    const stretch = 1 + clamp((speed - 22) / 55, 0, 1.35);
    d.fillStyle = 'rgba(185,215,255,.16)'; d.beginPath(); d.ellipse(px, py, r * 0.85, r * stretch, 0, 0, TAU); d.fill();
    d.fillStyle = 'rgba(255,255,255,.52)'; d.beginPath(); d.arc(px - r * 0.25, py - r * 0.35, r * 0.32, 0, TAU); d.fill();
    d.strokeStyle = 'rgba(0,0,0,.22)'; d.lineWidth = 0.8; d.beginPath(); d.arc(px, py, r, 0.2, 2.9); d.stroke();
  }
  G.phase = (G.phase + dt * (2.6 + clamp(rain * 1.4, 0, 1.5))) % TAU;
  const swing = (1 - Math.cos(G.phase)) / 2, a = -Math.PI * 0.94 + swing * Math.PI * 0.7, pivots = [[w * 0.34, h * 1.12], [w * 0.8, h * 1.12]], L = h * 0.93;
  d.save(); d.globalCompositeOperation = 'destination-out';
  for (const [px, py] of pivots) { d.beginPath(); d.moveTo(px, py); d.arc(px, py, L, Math.min(a, G.last), Math.max(a, G.last) + 0.025); d.closePath(); d.fill(); }
  d.restore(); G.last = a;
  x.clearRect(0, 0, w, h); x.drawImage(G.drops, 0, 0); x.lineCap = 'round';
  for (const [px, py] of pivots) {
    const ex = px + Math.cos(a) * L, ey = py + Math.sin(a) * L;
    x.strokeStyle = 'rgba(8,8,12,.95)'; x.lineWidth = 4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * L * 0.62, py + Math.sin(a) * L * 0.62); x.stroke();
    x.lineWidth = 6; x.beginPath(); x.moveTo(px + Math.cos(a) * L * 0.42, py + Math.sin(a) * L * 0.42); x.lineTo(ex, ey); x.stroke();
    x.strokeStyle = 'rgba(170,195,225,.55)'; x.lineWidth = 1; x.stroke();
  }
  G.tex.needsUpdate = true;
}

// The donor's door mirror faces share its matte chrome material, so the mirrors read as flat cream ovals. Glass is cut
// from those faces and shows the outer part of the rear-view picture: one draw each, no extra render.
function doorMirrors(car, group, chrome, mat) {
  car.body.updateMatrixWorld(true); chrome.updateWorldMatrix(true, false);
  const to = car.body.matrixWorld.clone().invert().multiply(chrome.matrixWorld), pos = chrome.geometry.attributes.position, idx = chrome.geometry.index;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), tri = new THREE.Triangle(a, b, c), n = new THREE.Vector3(), mid = new THREE.Vector3();
  const sides = [[], []];
  for (let i = 0, end = idx ? idx.count : pos.count; i < end; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(to));
    tri.getMidpoint(mid);
    const out = Math.abs(mid.x);
    if (out < 0.9 || out > 1.1 || mid.y < 0.76 || mid.y > 0.96 || mid.z < 0.36 || mid.z > 0.54 || tri.getNormal(n).z > -0.8) continue;
    for (const v of [a, b, c]) sides[mid.x > 0 ? 0 : 1].push(v.x + n.x * 0.002, v.y + n.y * 0.002, v.z + n.z * 0.002);
  }
  sides.forEach((face, side) => {
    if (!face.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(face, 3)); g.computeVertexNormals(); g.computeBoundingBox();
    const { min, max } = g.boundingBox, uv = [];
    for (let i = 0; i < face.length; i += 3) uv.push((side ? 0 : 0.7) + 0.3 * (face[i] - min.x) / (max.x - min.x), 0.1 + 0.8 * (face[i + 1] - min.y) / (max.y - min.y));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    group.add(new THREE.Mesh(g, mat));
  });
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
        else if (n === 'Ferrari_Yellow') hide(trimOf(S) === TRIM.ferrari ? 0xb8860b : 0x1e2025, 0.52, 0.2);
        else if (n === 'metal_gray') hide(0x3b3e46, 0.36, 0.85);
        else if (n === 'Carbon_Fiber') hide(0x16171c, 0.38, 0.42);
        else if (n === '' || /DodgerBlue/.test(n)) hide(0x17171b, 0.55, 0.15);
        else if (/glass/i.test(n)) m = new THREE.MeshPhysicalMaterial({ name: n, color: C(0x0b141a), roughness: 0.02, transparent: true, opacity: 0.1, depthWrite: false });
        m.envMapIntensity = n === 'Body_Color' ? 1.3 : /chrome/i.test(n) ? 0.4 : /Ferrari_Yellow/.test(n) ? 0.28 : /metal/i.test(n) ? 0.25 : 0.1;
        const tx = cabinTextures(), weave = n === 'Interior_dark' || n === 'plastic_gray' || n === 'Carbon_Fiber', hideLike = /Leather|Interior_light|DodgerBlue/.test(n) || n === '';
        if (hideLike) { m.map = tx.leather.map; m.normalMap = tx.leather.normalMap; m.normalScale = new THREE.Vector2(0.32, 0.32); m.roughnessMap = tx.leather.roughnessMap; m.roughness = 0.62; m.envMapIntensity = 0.32; }
        if (weave) { m.map = tx.carbon.map; m.normalMap = tx.carbon.normalMap; m.normalScale = new THREE.Vector2(0.22, 0.22); m.roughnessMap = tx.carbon.roughnessMap; m.roughness = 0.46; m.metalness = 0.26; m.envMapIntensity = 0.48; }
        if (hideLike || weave) m.color.multiplyScalar(weave ? 1.25 : 1.35);
        if (W.envRT) m.envMap = W.envRT.texture; ENV_MATS.push(m); mats.set(o.material, m);
      }
      o.material = m;
      if (o.material.normalMap && !o.userData.uv) { o.geometry = o.geometry.clone(); surfaceUv(o.geometry, /Interior_dark|plastic_gray|Carbon/.test(o.material.name) ? 24 : 16); }
    });
    car.body.add(group); car.body.updateMatrixWorld(true);
    const c = car.body.worldToLocal(centre(find('steering_wheel'))), pivot = new THREE.Group(), rim = new THREE.Group();
    pivot.position.copy(c); pivot.rotation.x = 0.38; group.add(pivot); pivot.add(rim); car.root.updateMatrixWorld(true); const wheel = find('steering_wheel'); rim.attach(wheel);
    pivot.position.y -= 0.028;
    const top = rimTop(rim, wheel);
    driverHands(rim, group, c, wheel, accent);
    const eye = V3(c.x, c.y + 0.285, c.z - 0.34);
    if (top) { // twelve-o'clock stripe in the trim colour, a band hugging the modelled rim
      const r = (top.y1 - top.y0) / 2 + 0.0012, R = (top.y1 + top.y0) / 2, arc = 0.1;
      const mark = new THREE.Mesh(new THREE.TorusGeometry(R, r, 12, 4, arc), new THREE.MeshStandardMaterial({ color: C(accent), roughness: 0.5 }));
      mark.rotation.z = Math.PI / 2 - arc / 2; mark.position.z = (top.z0 + top.z1) / 2; mark.scale.z = clamp((top.z1 - top.z0 + 0.0024) / (2 * r), 0.4, 1.4); rim.add(mark);
    }
    openHeader(holder, car.body, eye);
    const scale = new THREE.Vector3();
    group.traverse(o => {
      if (!o.isMesh || !o.material || o.material.transparent) return;
      o.receiveShadow = true;
      // every caster is drawn again in the shadow pass; small trim throws no shadow anyone can see
      o.geometry.computeBoundingSphere(); o.getWorldScale(scale);
      o.castShadow = o.geometry.boundingSphere.radius * scale.x > 0.3;
    });
    if (badge) facing(canvasTex(128, 64, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      const bKey = badge.toUpperCase();
      if (bKey === 'M') {
        ['#2b8cff', '#1c409c', '#e62230'].forEach((col, i) => { x.fillStyle = col; x.fillRect(22 + i * 10, 14, 8, 36); });
        x.fillStyle = '#f0f4f8'; x.font = 'italic 900 38px "Avenir Next", sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('M', 58, 33);
      } else if (bKey === 'F') {
        x.fillStyle = '#c89b14'; x.beginPath(); x.moveTo(42, 8); x.lineTo(86, 8); x.lineTo(84, 38); x.quadraticCurveTo(64, 58, 64, 58); x.quadraticCurveTo(64, 58, 44, 38); x.closePath(); x.fill();
        x.strokeStyle = '#141518'; x.lineWidth = 3; x.stroke();
        x.fillStyle = '#141518'; x.font = 'italic 900 28px "Avenir Next", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('F', 64, 32);
      } else if (bKey === 'LP') {
        x.fillStyle = '#1a1b1f'; x.beginPath(); x.moveTo(30, 32); x.lineTo(44, 10); x.lineTo(84, 10); x.lineTo(98, 32); x.lineTo(84, 54); x.lineTo(44, 54); x.closePath(); x.fill();
        x.strokeStyle = '#d4aa1a'; x.lineWidth = 3; x.stroke();
        x.fillStyle = '#f0c93a'; x.font = 'italic 900 26px "Avenir Next", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('LP', 64, 33);
      } else if (bKey === 'MCL') {
        x.strokeStyle = '#ff7a10'; x.lineWidth = 4; x.beginPath(); x.moveTo(22, 42); x.quadraticCurveTo(62, 6, 108, 18); x.stroke();
        x.fillStyle = '#e8edf2'; x.font = 'italic 800 22px "Avenir Next", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('McL', 64, 42);
      } else {
        x.fillStyle = '#' + accent.toString(16).padStart(6, '0'); x.fillRect(28, 46, 72, 3);
        x.fillStyle = '#e6e9ee'; x.font = `italic 800 ${badge.length > 4 ? 20 : 32}px "Avenir Next", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(badge, w / 2, h / 2 - 2);
      }
    }, { repeat: false }), 0.072, 0.036, V3(0, 0, -0.048), rim, 0);
    const I = car.interior, at = (x, y, z) => V3(x, c.y + y, c.z + z);
    // Cover donor dash lettering cleanly and mask the donor's glowing dial behind the steering wheel
    facing(canvasTex(512, 112, (x, w, h) => { x.fillStyle = '#0a0b0f'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 4; x.strokeRect(4, 4, w - 8, h - 8); x.fillStyle = '#cfd5de'; x.textAlign = 'center'; x.textBaseline = 'middle'; let size = 46; do x.font = `italic 700 ${size--}px "Avenir Next", sans-serif`; while (x.measureText(S.name.toUpperCase()).width > w - 32); x.fillText(S.name.toUpperCase(), w / 2, h / 2); }, { repeat: false }), 0.22, 0.044, at(c.x - 0.8, 0.008, 0.175), group, -0.3);
    { // matte cowl mask over donor's circular yellow dial so only our crisp digital cluster shows
      const mask = new THREE.Mesh(new THREE.ShapeGeometry(pill(0.24, 0.15, 0.045), 10), new THREE.MeshStandardMaterial({ color: C(0x0b0c10), roughness: 0.96, metalness: 0, envMapIntensity: 0.08, side: THREE.DoubleSide }));
      mask.position.copy(at(c.x, 0.095, 0.105));
      mask.rotation.set(-0.14, Math.PI, 0, 'YXZ');
      group.add(mask);
    }
    { // housings, so the screens read as part of the dash
      const shell = new THREE.MeshStandardMaterial({ color: C(0x0d0d10), roughness: 0.3, metalness: 0.5, envMapIntensity: 0.6 });
      const house = (w, h, p, tilt) => { const g = new THREE.Group(); g.position.copy(p); g.rotation.set(tilt, Math.PI, 0, 'YXZ'); group.add(g);
        const bezel = new THREE.Mesh(new THREE.ExtrudeGeometry(pill(w + 0.012, h + 0.012, 0.022), { depth: 0.018, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 10 }), shell); bezel.position.z = -0.024; bezel.castShadow = bezel.receiveShadow = true; g.add(bezel);
        const face = new THREE.ShapeGeometry(pill(w, h, 0.016), 8), p0 = face.attributes.position, uv = face.attributes.uv;
        for (let i = 0; i < p0.count; i++) uv.setXY(i, p0.getX(i) / w + 0.5, p0.getY(i) / h + 0.5);
        const sheet = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map: glareTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); sheet.position.z = 0.002; sheet.renderOrder = 9; g.add(sheet); };
      house(0.235, 0.092, at(c.x, 0.19, 0.05), -0.14);
      I.leds = shiftLights(group, at(c.x, 0.246, 0.048)); house(0.21, 0.122, at(c.x - 0.36, 0.045, 0.085), -0.22);
    }
    facing(I.clusterTex, 0.235, 0.092, at(c.x, 0.19, 0.05), group, -0.14);
    const dc = document.createElement('canvas'); dc.width = 384; dc.height = 224;
    const dt = new THREE.CanvasTexture(dc); dt.encoding = THREE.sRGBEncoding;
    facing(dt, 0.21, 0.122, at(c.x - 0.36, 0.045, 0.085), group, -0.22);
    I.dashCanvas = dc; I.dashTex = dt; car.accent = '#' + accent.toString(16).padStart(6, '0');
    I.mirrorMat.side = THREE.DoubleSide; I.mirrorMat.toneMapped = false; I.mirror = rearMirror(group, eye, I.mirrorMat);
    if (find('chrome')) doorMirrors(car, group, find('chrome'), I.mirrorMat);
    I.glass = windscreen(group, eye); I.wheelRim = rim; I.wheelPivot = pivot;
    S.eye.splice(0, 3, eye.x, eye.y, eye.z); S.hood.splice(0, 3, 0, c.y + 0.3, c.z + 0.35);
    // how strongly each surface mirrors the street; contact shading reads the solid parts
    const gloss = n => /chrome/i.test(n) ? 2.4 : /Carbon|plastic_gray|Interior_dark/.test(n) ? 1.3 : /metal/i.test(n) ? 1.5 : /Body/.test(n) ? 2.4 : /Leather/.test(n) ? 0.7 : 0.6;
    mergeStatic(holder); mergeStatic(rim); // the gloved hands alone are dozens of small parts
    car.cabinMats = [];
    group.traverse(o => {
      if (!o.isMesh) return;
      const m = o.material;
      if (!m.transparent) { o.layers.enable(AO_LAYER); o.renderOrder = o.renderOrder || -15; } // the cabin first, so hidden street is never shaded
      if (m.isMeshStandardMaterial && !car.cabinMats.includes(m)) { car.cabinMats.push(m); m.userData.street = m.userData.glass ? 1.6 : gloss(m.name || ''); }
      if (m.isMeshStandardMaterial && !m.transparent && !/Body/.test(m.name)) m.onBeforeCompile = cabinFill;
    });
    car.donor = group; setCockpitMode(car, !!car.fp);
  }).catch(err => console.error(err.message || err));
}

// Cabin fill: a soft key from above the windscreen plus a sheen on grazing edges, so the wheel and dash keep
// their shape day and night without adding a dynamic light.
const CAB_NIGHT = { get value() { return W.night; } };
function cabinFill(shader) {
  shader.uniforms.uCabNight = CAB_NIGHT;
  shader.fragmentShader = 'uniform float uCabNight;\n' + shader.fragmentShader.replace('#include <aomap_fragment>',
    `#include <aomap_fragment>
float cabLift = mix(0.28, 0.5, uCabNight);
vec3 cabTint = mix(vec3(1.0, 0.96, 0.92), vec3(0.72, 0.84, 1.0), uCabNight);
float cabKey = saturate(dot(normal, vec3(-0.25, 0.83, 0.5)));
float cabEdge = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 3.0);
reflectedLight.indirectDiffuse += (diffuseColor.rgb * 2.1 + 0.014) * cabTint * cabLift * (0.3 + 1.1 * cabKey);
reflectedLight.indirectSpecular += cabTint * cabEdge * mix(0.07, 0.04, uCabNight);`);
}

// A dash screen holds one texel per screen pixel: drawn in its own w x h units onto a canvas sized for the
// window, and sampled without mipmaps, which would soften the type and be rebuilt on every upload.
function screenRes(tex, cv, w, h, share) { // share: screen width as a fraction of the view height
  const k = clamp(Math.round(innerHeight * pr * share / w * 8) / 8, 0.75, 1.5), cw = Math.round(w * k), ch = Math.round(h * k);
  if (cv.width !== cw || cv.height !== ch || tex.generateMipmaps) {
    tex.dispose(); cv.width = cw; cv.height = ch;
    tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.anisotropy = 8;
  }
  const x = cv.getContext('2d'); x.setTransform(cw / w, 0, 0, ch / h, 0, 0); return x;
}
let GLARE = null; // cover glass: a soft window reflection and the shadow of the bezel lip, shared and never redrawn
const glareTex = () => GLARE || (GLARE = canvasTex(256, 128, (x, w, h) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  const band = x.createLinearGradient(0, 0, w * 0.55, h * 1.25);
  [[0, 46], [0.22, 20], [0.4, 6], [0.5, 22], [0.56, 7], [1, 0]].forEach(([at, v]) => band.addColorStop(at, `rgb(${v * 0.8 | 0},${v * 0.92 | 0},${v})`));
  x.fillStyle = band; x.fillRect(0, 0, w, h);
  const lip = x.createLinearGradient(0, 0, 0, h * 0.14);
  lip.addColorStop(0, 'rgba(150,175,205,.22)'); lip.addColorStop(1, 'rgba(150,175,205,0)');
  x.fillStyle = lip; x.fillRect(0, 0, w, h * 0.14);
}, { repeat: false }));

// ---------- instrument cluster: tach, mph/kmh speedometer, gear, nitro ----------
const spdUnit = () => (typeof units === 'undefined' || units) ? [1, 'MPH'] : [1.609344, 'KM/H'];
function glassSheen(x, w, h) {
  const g = x.createLinearGradient(0, 0, w * 0.65, h);
  g.addColorStop(0, 'rgba(255,255,255,.07)');
  g.addColorStop(0.28, 'rgba(255,255,255,.02)');
  g.addColorStop(0.32, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,.18)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
}
// The Concept has a native 4:1 emissive display behind its own instrument glass.
function drawConceptCluster(I, s) {
  const cv = I.clusterCanvas;
  if (cv.width !== 512 || cv.height !== 128) { I.clusterTex.dispose(); cv.width = 512; cv.height = 128; } // the stand-in dash may have resized it
  const x = cv.getContext('2d'), [k, unitLbl] = spdUnit();
  const spd = s.mph * k, ratio = clamp(s.rpm / s.redline, 0, 1), hot = ratio > 0.92;
  x.fillStyle = '#020408'; x.fillRect(0, 0, 512, 128);
  const gr = x.createLinearGradient(16, 12, 496, 112);
  gr.addColorStop(0, hot ? '#ff334d' : '#4fe6ff'); gr.addColorStop(0.5, '#dbe6f2'); gr.addColorStop(1, s.boost > 0.5 ? '#ffffff' : '#ffb02e');
  x.beginPath(); x.moveTo(16, 112); x.lineTo(79, 12); x.lineTo(433, 12); x.lineTo(496, 112); x.closePath();
  x.lineJoin = 'round'; x.strokeStyle = gr; x.lineWidth = 3; x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = s.boost > 0.5 ? '#9ef5ff' : '#fff'; x.font = 'italic 900 72px "Avenir Next", sans-serif'; x.fillText(Math.round(spd), 258, 56);
  x.fillStyle = hot ? '#ff334d' : '#4fe6ff'; x.font = 'italic 900 50px "Avenir Next", sans-serif'; x.fillText(s.gearLabel, 140, 60);
  x.fillStyle = 'rgba(220,235,250,.72)'; x.font = '700 15px "Avenir Next", sans-serif';
  x.fillText(unitLbl, 258, 97); x.fillText('GEAR', 140, 97);
  x.fillText('RPM', 367, 97); x.fillText('N₂O', 417, 97);
  for (let i = 0; i < 12; i++) {
    const rOn = i < ratio * 12, nOn = i < s.nitro * 12;
    x.fillStyle = rOn ? (i >= 10 ? '#ff334d' : i >= 8 ? '#ffb02e' : '#4fe6ff') : '#232c38';
    x.fillRect(351, 79 - 5 * i, 32, 3.6);
    x.fillStyle = nOn ? (s.boost > 0.5 ? '#ffffff' : '#ff4d84') : '#232c38';
    x.fillRect(404, 79 - 5 * i, 26, 3.6);
  }
  glassSheen(x, 512, 128);
  I.clusterTex.needsUpdate = true;
}

function drawTrackCluster(x, s, acc, hex) {
  const [k, unitLbl] = spdUnit(), spd = s.mph * k;
  const rpm = Math.round(s.rpm), ratio = clamp(rpm / s.redline, 0, 1), red = ratio >= 0.92;
  // Carbon weave backing tint + crisp divider rails
  x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 1;
  for (let gx = 24; gx < 500; gx += 24) { x.beginPath(); x.moveTo(gx, 66); x.lineTo(gx, 186); x.stroke(); }
  x.lineWidth = 2; x.strokeStyle = '#33404f';
  x.beginPath(); x.moveTo(164, 70); x.lineTo(146, 158); x.moveTo(368, 70); x.lineTo(350, 158); x.stroke();
  // Top shift strip: cyan/accent -> amber -> red limiter
  x.font = '700 14px "Avenir Next", sans-serif';
  for (let i = 0; i * 1000 <= s.redline; i++) {
    x.fillStyle = i * 1000 >= s.redline * 0.9 ? '#ff6270' : '#c7d5e4';
    x.fillText(i, 46 + i * 420000 / s.redline, 22);
  }
  for (let i = 0; i < 42; i++) {
    const t = i / 42, left = 43 + i * 10;
    const on = i < ratio * 42;
    x.fillStyle = on ? (t >= 0.86 ? '#ff2f55' : t >= 0.68 ? '#ffb02e' : acc) : (t >= 0.86 ? 'rgba(130,30,40,.55)' : '#1e2734');
    x.beginPath(); x.moveTo(left, 60); x.lineTo(left + 5, 36); x.lineTo(left + 13, 36); x.lineTo(left + 8, 60); x.fill();
  }
  // Boxed gear pill with redline flash
  if (red) { x.fillStyle = 'rgba(255,47,85,.28)'; x.fillRect(50, 72, 92, 68); }
  x.strokeStyle = red ? '#ff2f55' : acc; x.lineWidth = hex ? 4 : 2;
  if (hex) { x.beginPath(); x.moveTo(42, 106); x.lineTo(66, 70); x.lineTo(126, 70); x.lineTo(150, 106); x.lineTo(126, 142); x.lineTo(66, 142); x.closePath(); x.stroke(); }
  else x.strokeRect(50, 72, 92, 68);
  x.fillStyle = red ? '#ff4a68' : acc;
  x.font = 'italic 900 62px "Avenir Next", sans-serif'; x.fillText(s.gearLabel, 96, 108);
  // Central hero speed
  x.fillStyle = s.boost > 0.5 ? '#c6fbff' : '#ffffff';
  x.font = 'italic 900 80px "Avenir Next", sans-serif'; x.fillText(Math.round(spd), 256, 108);
  // Right RPM + Nitro
  x.fillStyle = red ? '#ff4a68' : '#f0f5fc';
  x.font = 'italic 800 30px "Avenir Next", sans-serif'; x.fillText(rpm, 422, 94);
  x.fillStyle = '#b9cbde'; x.font = '800 18px "Avenir Next", sans-serif';
  x.fillText('GEAR', 96, 158); x.fillText(unitLbl, 256, 158); x.fillText('RPM', 422, 120);
  x.fillStyle = '#1b2430'; x.fillRect(374, 138, 96, 10);
  const ng = x.createLinearGradient(374, 0, 470, 0);
  ng.addColorStop(0, s.boost > 0.5 ? '#ffffff' : '#ff2f6d'); ng.addColorStop(1, s.boost > 0.5 ? '#4fe6ff' : '#ffb02e');
  x.fillStyle = ng; x.fillRect(374, 138, 96 * clamp(s.nitro, 0, 1), 10);
  x.fillStyle = s.boost > 0.5 ? '#ffffff' : '#9bb0c4';
  x.font = '800 16px "Avenir Next", sans-serif'; x.fillText(s.boost > 0.5 ? 'BOOSTING' : 'NITRO', 422, 162);
  if (red) { x.fillStyle = '#ff2f55'; x.font = '900 14px "Avenir Next", sans-serif'; x.fillText('▲ SHIFT ▲', 256, 180); }
  if (s.hb) { x.fillStyle = '#ff4339'; x.font = '800 13px "Avenir Next", sans-serif'; x.fillText('(P)', 64, 178); }
  if (s.lights) { x.fillStyle = '#48e898'; x.font = '800 12px "Avenir Next", sans-serif'; x.fillText('LOW BEAM', 120, 178); }
}

// Porsche and Ferrari put one big tachometer dead centre: silver-on-black for Stuttgart, yellow for Maranello.
function drawCentreTach(x, s, acc, yellow) {
  const [k, unitLbl] = spdUnit(), n = Math.ceil(s.redline / 1000), ratio = clamp(s.rpm / (n * 1000), 0, 1), red = s.rpm >= s.redline * 0.92;
  const cx = 256, cy = 106, r = 90, a0 = 0.75 * Math.PI, span = 1.5 * Math.PI, ink = yellow ? '#15130d' : '#eef3fa';
  x.fillStyle = yellow ? '#f4c40f' : '#080a0f'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
  x.lineWidth = 4; x.strokeStyle = '#aeb7c4'; x.stroke();
  x.font = 'italic 800 19px "Avenir Next", sans-serif';
  for (let i = 0; i <= n; i++) {
    const a = a0 + span * i / n, c = Math.cos(a), q = Math.sin(a);
    x.strokeStyle = x.fillStyle = i * 1000 >= s.redline * 0.88 ? '#d3142f' : ink; x.lineWidth = 3;
    x.beginPath(); x.moveTo(cx + c * (r - 12), cy + q * (r - 12)); x.lineTo(cx + c * (r - 4), cy + q * (r - 4)); x.stroke();
    x.fillText(i, cx + c * (r - 25), cy + q * (r - 25));
  }
  const a = a0 + span * ratio;
  x.strokeStyle = yellow ? '#111' : '#ff3b30'; x.lineWidth = 5; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); x.stroke();
  x.fillStyle = '#101216'; x.beginPath(); x.arc(cx, cy, 14, 0, TAU); x.fill();
  x.fillStyle = ink; x.font = 'italic 900 38px "Avenir Next", sans-serif'; x.fillText(s.gearLabel, cx, cy + 56);
  x.fillStyle = s.boost > 0.5 ? '#c6fbff' : '#fff'; x.font = 'italic 900 68px "Avenir Next", sans-serif'; x.fillText(Math.round(s.mph * k), 84, 92);
  x.fillStyle = red ? '#ff4a68' : '#fff'; x.font = 'italic 800 36px "Avenir Next", sans-serif'; x.fillText(Math.round(s.rpm), 428, 92);
  x.fillStyle = acc; x.font = '800 20px "Avenir Next", sans-serif'; x.fillText(unitLbl, 84, 138); x.fillText(red ? 'SHIFT' : 'RPM', 428, 128);
  x.fillStyle = '#1b2430'; x.fillRect(378, 154, 100, 12); x.fillStyle = s.boost > 0.5 ? '#4fe6ff' : '#ff4d6d'; x.fillRect(378, 154, 100 * clamp(s.nitro, 0, 1), 12);
  x.fillStyle = '#9bb0c4'; x.font = '800 14px "Avenir Next", sans-serif'; x.fillText('NITRO', 428, 182);
  if (s.hb) { x.fillStyle = '#ff4339'; x.fillText('(P)', 50, 174); }
  if (s.lights) { x.fillStyle = '#48e898'; x.fillText('LIGHTS', 112, 174); }
}

function drawCluster(car, s) {
  const I = car.interior, [k, unitLbl] = spdUnit(), spd = s.mph * k;
  const rpmFrac = clamp(s.rpm / s.redline, 0, 1);
  if (I.nativeCabin) return drawConceptCluster(I, s);
  const classic = /^(m3e30|m3e36|p930|kenmeri|miata|rx7|r34)$/.test(car.spec.id);
  const w = 512, h = 200, acc = classic ? '#ffad56' : car.accent || '#4fe6ff';
  const x = screenRes(I.clusterTex, I.clusterCanvas, w, h, 0.45);
  // nothing on the dial moved: keep the texture the card already has
  const key = [Math.round(spd), Math.round(s.rpm / 25), s.gearLabel, Math.round(s.nitro * 96), s.boost > 0.5, s.hb, s.lights, unitLbl, acc, I.clusterCanvas.width].join();
  if (key === I.clusterKey) return;
  I.clusterKey = key;
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0f1420'); g.addColorStop(0.55, '#070a10'); g.addColorStop(1, '#020305');
  x.clearRect(0, 0, w, h); x.fillStyle = g;
  x.beginPath(); x.moveTo(64, 4); x.lineTo(448, 4); x.quadraticCurveTo(510, 18, 508, 196); x.lineTo(4, 196); x.quadraticCurveTo(2, 18, 64, 4); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2; x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const marque = marqueOf(car.spec);
  if (marque === 'porsche' || marque === 'ferrari') {
    drawCentreTach(x, s, acc, marque === 'ferrari');
    I.clusterTex.needsUpdate = true;
    return;
  }
  if (/^(f458|sf90|f488|enzo|p1|m570|huracan|huracanf|aventador|countach|gallardo|sian|c8|c8dh|gt3|amgbs|amggtr|r8)$/.test(car.spec.id)) {
    drawTrackCluster(x, s, acc, marque === 'lambo');
    I.clusterTex.needsUpdate = true;
    return;
  }
  const dial = (cx, cy, r, v, max, step, label, redFrom) => {
    const a0 = 0.78 * Math.PI, span = 1.44 * Math.PI, at = f => a0 + span * f, f = clamp(v / max, 0, 1);
    // Recessed dial face
    const rg = x.createRadialGradient(cx, cy - 10, 10, cx, cy, r);
    rg.addColorStop(0, classic ? 'rgba(42,30,18,.35)' : 'rgba(24,36,56,.35)'); rg.addColorStop(1, 'rgba(0,0,0,.45)');
    x.fillStyle = rg; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    x.lineWidth = 10; x.strokeStyle = '#182130'; x.beginPath(); x.arc(cx, cy, r, at(0), at(1)); x.stroke();
    const arcColor = redFrom && v >= redFrom ? '#ff2f55' : (f > 0.78 && redFrom ? '#ffb02e' : acc);
    x.strokeStyle = arcColor; x.lineWidth = 10; x.beginPath(); x.arc(cx, cy, r, at(0), at(f)); x.stroke();
    for (let i = 0; i <= max / step + 0.01; i++) {
      const a = at(i * step / max);
      x.strokeStyle = redFrom && i * step >= redFrom ? '#ff334d' : '#e4ecf7'; x.lineWidth = 2.2;
      x.beginPath(); x.moveTo(cx + Math.cos(a) * (r - 15), cy + Math.sin(a) * (r - 15)); x.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); x.stroke();
      x.fillStyle = redFrom && i * step >= redFrom ? '#ff6c7d' : '#dbe6f4'; x.font = '800 15px "Avenir Next", sans-serif';
      // a speedometer has more ticks than room for numbers: label every other one
      if (step < 10 || max / step < 8 || i % 2 === 0) x.fillText(String(i * step), cx + Math.cos(a) * (r - 26), cy + Math.sin(a) * (r - 26));
    }
    x.strokeStyle = 'rgba(130,145,165,.55)'; x.lineWidth = 1; x.beginPath();
    for (let i = 0.5; i < max / step; i++) {
      const a = at(i * step / max);
      x.moveTo(cx + Math.cos(a) * (r - 11), cy + Math.sin(a) * (r - 11));
      x.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6));
    }
    x.stroke();
    const a = at(f);
    x.strokeStyle = classic ? '#ff6a2c' : '#ff4757'; x.lineWidth = 4; x.beginPath(); x.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28); x.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); x.stroke();
    x.fillStyle = '#aebfd3'; x.font = '800 13px "Avenir Next", sans-serif'; x.fillText(label, cx, cy + r * 0.62);
  };
  dial(112, 112, 88, s.rpm / 1000, Math.ceil(s.redline / 1000), 1, '×1000 RPM', s.redline / 1000 * 0.88);
  const topScaled = s.topMph * k, step = topScaled > 280 ? 60 : topScaled > 200 ? 40 : 20;
  const maxSpd = Math.ceil(topScaled / step) * step;
  dial(400, 112, 88, spd, maxSpd, step, unitLbl);
  // BMW M signature tri-stripe at the top center
  if (car.spec.brand === 'm') {
    ['#2b8cff', '#1c409c', '#e62230'].forEach((c, idx) => { x.fillStyle = c; x.fillRect(232 + idx * 16, 12, 14, 5); });
  }
  x.fillStyle = rpmFrac > 0.92 ? '#ff334d' : '#fff'; x.font = 'italic 900 36px "Avenir Next", sans-serif'; x.fillText(s.gearLabel, 112, 112);
  x.fillStyle = s.boost > 0.5 ? '#c6fbff' : '#fff'; x.font = 'italic 900 64px "Avenir Next", sans-serif'; x.fillText(String(Math.round(spd)), 256, 74, 104); // the gap between the dials
  x.fillStyle = acc; x.font = '800 20px "Avenir Next", sans-serif'; x.fillText(unitLbl, 256, 114);
  if (rpmFrac > 0.92) { x.fillStyle = '#ff2f55'; x.font = '900 11px "Avenir Next", sans-serif'; x.fillText('SHIFT', 256, 30); }
  // Nitro bar with gradient
  x.fillStyle = '#182130'; x.fillRect(194, 136, 124, 9);
  const ng = x.createLinearGradient(194, 0, 318, 0);
  ng.addColorStop(0, s.boost > 0.5 ? '#ffffff' : '#ff2f6d'); ng.addColorStop(1, s.boost > 0.5 ? '#4fe6ff' : '#ffb02e');
  x.fillStyle = ng; x.fillRect(194, 136, 124 * clamp(s.nitro, 0, 1), 9);
  x.fillStyle = s.boost > 0.5 ? '#fff' : '#8fa0b5'; x.font = '800 14px "Avenir Next", sans-serif'; x.fillText(s.boost > 0.5 ? 'BOOST' : 'NITRO', 256, 160);
  x.fillStyle = s.hb ? '#ff3040' : '#252e3c'; x.fillText('(P)', 224, 179);
  x.fillStyle = s.lights ? '#44e896' : '#252e3c'; x.fillText('LIGHTS', 284, 179);
  I.clusterTex.needsUpdate = true;
}
// ---------- centre screen: live nav with traffic blips, G-meter, lap %, radio EQ ----------
function drawDash(car, v, road, radio) {
  const I = car.interior; if (!I.dashCanvas) return;
  const w = 384, h = 224, x = screenRes(I.dashTex, I.dashCanvas, w, h, 0.352), acc = car.accent || '#4fe6ff';
  x.fillStyle = car.navBg || (car.navBg = '#' + new THREE.Color(acc).lerp(new THREE.Color(0x0e1830), 0.9).getHexString()); x.fillRect(0, 0, w, h);
  const head = v.yaw - (v.beta || 0), cs = Math.cos(head), sn = Math.sin(head), i0 = road >= 0 ? road : 0; // heading of travel, so a drift does not swing the map
  x.save(); x.beginPath(); x.rect(0, 34, w, 148); x.clip();
  // heading-up map: city blocks and cross streets follow the road, so bends and distance read at a glance
  const Z = 0.62, at = (wx, wz) => [w / 2 - ((wx - v.x) * cs - (wz - v.z) * sn) * Z, 148 - ((wx - v.x) * sn + (wz - v.z) * cs) * Z];
  const edge = (k, lat) => { const i = wrapI(i0 + k), P = W.P[i], T = W.T[i]; return at(P[0] + T[1] * lat, P[1] - T[0] * lat); };
  const quad = (a, b, c, d) => { x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(c[0], c[1]); x.lineTo(d[0], d[1]); x.closePath(); };
  x.beginPath(); // blocks are pinned to track samples, so they scroll past instead of swimming
  for (let k = -(i0 % 16) - 48; k < 112; k += 16) for (const side of [-1, 1]) {
    quad(edge(k + 2, side * 24), edge(k + 14, side * 24), edge(k + 14, side * 62), edge(k + 2, side * 62));
    quad(edge(k + 2, side * 76), edge(k + 14, side * 76), edge(k + 14, side * 124), edge(k + 2, side * 124));
  }
  x.fillStyle = 'rgba(120,160,220,.17)'; x.fill();
  // Road corridor halo + centerline
  x.lineJoin = 'round'; x.lineCap = 'round';
  x.beginPath();
  for (let k = -48; k <= 112; k += 3) {
    const i = wrapI(i0 + k), p = at(W.P[i][0], W.P[i][1]);
    k === -48 ? x.moveTo(p[0], p[1]) : x.lineTo(p[0], p[1]);
  }
  x.strokeStyle = 'rgba(160,215,255,.22)'; x.lineWidth = 30; x.stroke();
  x.strokeStyle = '#6f8fc4'; x.lineWidth = 20; x.stroke();
  x.strokeStyle = acc; x.lineWidth = 6; x.stroke();
  // Live nearby traffic blips — extra valuable in cockpit with bottom-left minimap removed
  if (typeof traffic !== 'undefined' && traffic.cars) {
    x.fillStyle = '#ff9a3c';
    for (const t of traffic.cars) {
      if (t.out) continue;
      const dx = t.x - v.x, dz = t.z - v.z;
      if (Math.abs(dx) > 240 || Math.abs(dz) > 240) continue;
      const [px, py] = at(t.x, t.z);
      if (py < 36 || py > 180 || px < 8 || px > w - 8) continue;
      x.beginPath(); x.arc(px, py, 6.5, 0, TAU); x.fill();
    }
  }
  // Player chevron
  x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(w / 2, 128); x.lineTo(w / 2 + 16, 164); x.lineTo(w / 2, 154); x.lineTo(w / 2 - 16, 164); x.closePath(); x.fill();
  x.strokeStyle = acc; x.lineWidth = 3; x.stroke();
  // Corner G-force target ring
  const gx = w - 40, gy = 146, gr = 24, lg = clamp(v.latG / 1.8, -1, 1);
  x.fillStyle = 'rgba(8,14,26,.78)'; x.beginPath(); x.arc(gx, gy, gr, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(180,210,240,.28)'; x.lineWidth = 1.5; x.stroke();
  x.strokeStyle = 'rgba(180,210,240,.15)'; x.beginPath(); x.moveTo(gx - gr, gy); x.lineTo(gx + gr, gy); x.moveTo(gx, gy - gr); x.lineTo(gx, gy + gr); x.stroke();
  x.fillStyle = acc; x.beginPath(); x.arc(gx + lg * (gr - 6), gy, 4.5, 0, TAU); x.fill();
  // the street you are on, and how far the next district is
  if (W.map.city && typeof rq !== 'undefined' && typeof placeZone === 'function') {
    const zones = CITY().zones, f = lapF(rq.s), next = zones.find(z => z[0] > f) || zones[0];
    const m = ((next[0] - f + 1) % 1) * W.L, dist = units ? (m / 1609.34).toFixed(1) + ' mi' : (m / 1000).toFixed(1) + ' km';
    const tag = (t, ty, size, color, right) => {
      x.font = `800 ${size}px "Avenir Next", sans-serif`;
      const tw = Math.min(170, x.measureText(t).width), tx = right ? w - 10 - tw : 10;
      x.fillStyle = 'rgba(8,14,26,.82)'; x.fillRect(tx - 5, ty - size * 0.7, tw + 10, size * 1.4);
      x.fillStyle = color; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(t, tx, ty + 1, 170);
    };
    tag(placeZone(rq.s).street, 170, 16, '#fff');
    tag(next[1], 48, 13, acc, true);
    tag(dist, 66, 13, '#c3d4e8', true);
  }
  x.restore();
  // Header bar: map name, lap %, clock
  x.fillStyle = 'rgba(14,20,34,.92)'; x.fillRect(0, 0, w, 34);
  x.fillStyle = acc; x.fillRect(0, 33, w, 1.5);
  x.textBaseline = 'middle'; x.font = '800 21px "Avenir Next", sans-serif'; x.textAlign = 'left'; x.fillStyle = '#fff';
  x.fillText(W.map.name.toUpperCase(), 12, 18, 190);
  const lapPct = typeof rq !== 'undefined' && W.L ? Math.round(lapF(rq.s) * 100) : 0;
  x.fillStyle = '#c3d4e8'; x.font = '800 18px "Avenir Next", sans-serif'; x.textAlign = 'center';
  x.fillText(lapPct + '% LAP', w - 120, 18);
  const d = new Date(); x.textAlign = 'right'; x.fillStyle = '#dce6f2'; x.font = '800 19px "Avenir Next", sans-serif';
  x.fillText(d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'), w - 12, 17);
  // Bottom bar: radio status + animated EQ bars + G readout
  x.fillStyle = 'rgba(10,15,26,.95)'; x.fillRect(0, 182, w, 42);
  x.textAlign = 'left'; x.fillStyle = radio ? acc : '#aebdd0'; x.font = '800 20px "Avenir Next", sans-serif';
  x.fillText(radio ? 'VISCERAL FM' : 'RADIO OFF  [M]', 12, 203);
  if (radio) {
    const t = performance.now() * 0.008;
    for (let i = 0; i < 6; i++) {
      const bh = 4 + Math.abs(Math.sin(t + i * 1.15)) * 16;
      x.fillStyle = acc; x.fillRect(190 + i * 9, 211 - bh, 4, bh);
    }
  }
  x.fillStyle = '#dce6f2'; x.textAlign = 'right'; x.font = '800 22px "Avenir Next", sans-serif';
  x.fillText(Math.abs(v.latG).toFixed(1) + ' G', w - 12, 203);
  I.dashTex.needsUpdate = true;
}
