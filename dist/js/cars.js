'use strict';
// ---------- procedural car models: Chiron, Aventador, M4 ----------
const ENV_MATS = [];
const M = {};
function initMats() {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const treadTex = canvasTex(512, 1024, (x) => {
    const w = 128, h = 256; x.scale(4, 4);
    x.fillStyle = '#6a6a6a'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#9a9a9a'; x.fillRect(0, h * 0.34, w, h * 0.32);                         // tread band
    x.fillStyle = '#2a2a2a'; for (let i = 0; i < 48; i++) { x.fillRect(i * 2.6 + 1, h * 0.34, 1, h * 0.32); }       // tread grooves
    x.fillRect(0, h * 0.46, w, 3); x.fillRect(0, h * 0.54, w, 3);                          // circumferential grooves
    x.fillStyle = '#b4b4b4'; x.fillRect(0, h * 0.22, w, 3); x.fillRect(0, h * 0.78, w, 3);  // sidewall ribs
    x.fillStyle = '#c8c8c8'; x.font = 'bold 14px sans-serif'; x.fillText('HIGH-PERFORMANCE  RADIAL  UHP', 4, h * 0.14); x.fillText('HIGH-PERFORMANCE  RADIAL  UHP', 4, h * 0.88);
  }, { aniso: 8 });
  M.tire = std({ color: C(0x141416), roughness: 0.88, bumpMap: treadTex, bumpScale: 0.7 });
  M.alloy = std({ color: C(0xb8bcc2), metalness: 1, roughness: 0.28, envMapIntensity: 1.3 });
  M.darkAlloy = std({ color: C(0x25272b), metalness: 1, roughness: 0.3, envMapIntensity: 1.2 });
  M.disc = std({ color: C(0x6c6f74), metalness: 1, roughness: 0.5 });
  M.black = std({ color: C(0x060607), roughness: 0.55, metalness: 0.2 });
  M.chrome = std({ color: C(0xffffff), metalness: 1, roughness: 0.08, envMapIntensity: 1.6 });
  M.carbon = std({ color: 0xffffff, metalness: 0.4, roughness: 0.32, envMapIntensity: 0.9,
    map: canvasTex(512, 512, (x) => {
      x.scale(4, 4);
      x.fillStyle = '#0b0b0d'; x.fillRect(0, 0, 128, 128);
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
        x.fillStyle = (i + j) % 2 ? '#1c1c20' : '#101013';
        x.fillRect(i * 8, j * 8, 8, 4); x.fillStyle = (i + j) % 2 ? '#101013' : '#1d1d22'; x.fillRect(i * 8, j * 8 + 4, 8, 4);
      }
    }, { aniso: 8 }) });
  M.glass = new THREE.MeshPhysicalMaterial({ color: C(0x070b10), roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.5, envMapIntensity: 2.6, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  M.headliner = std({ color: C(0x141418), roughness: 0.97, side: THREE.DoubleSide });
  M.leather = std({ color: C(0x16161a), roughness: 0.55 });
  M.dash = std({ color: C(0x101013), roughness: 0.6, metalness: 0.1 });
  M.head = new THREE.MeshStandardMaterial({ color: C(0xdfe9ff), emissive: C(0xdfe9ff), emissiveIntensity: 3.2, roughness: 0.2 });
  M.tail = new THREE.MeshStandardMaterial({ color: C(0x500006), emissive: C(0xff1020), emissiveIntensity: 2.4, roughness: 0.3 });
  M.plate = std({ color: C(0xe8e8e0), roughness: 0.5 });
  M.rubber = std({ color: C(0x08080a), roughness: 0.95 });
  [M.alloy, M.darkAlloy, M.chrome, M.carbon, M.glass, M.black, M.dash, M.leather].forEach(m => ENV_MATS.push(m));
}

// ---------- body surface ----------
function makeSurface(S) {
  const stat = z => {
    const u = 2 * (z - (S.zMin + S.zMax) / 2) / (S.zMax - S.zMin);
    const p = u > 0 ? S.planF : S.planR;
    const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), p)), 1 / p);
    let yb = S.y0(z); const yt = S.y1(z);
    for (const a of S.arches) { const dz = Math.abs(z - a.z); if (dz < a.r) yb = Math.max(yb, a.y + Math.sqrt(a.r * a.r - dz * dz)); }
    yb = Math.min(yb, yt - 0.14);
    return { w: S.w(z) * e, yb, yt };
  };
  const g = (x, y, z) => {
    if (z < S.zMin || z > S.zMax) return 9;
    const s = stat(z); if (s.w <= 1e-4) return 9;
    const yc = (s.yb + s.yt) / 2, hh = (s.yt - s.yb) / 2, n = y > yc ? S.nTop : S.nBot;
    return Math.pow(Math.abs(x) / s.w, n) + Math.pow(Math.abs(y - yc) / hh, n);
  };
  const march = (o, d) => {
    let t0 = 0, t = 0, found = false;
    for (t = 0; t < 6; t += 0.02) { if (g(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t) < 1) { found = true; break; } t0 = t; }
    if (!found) return null;
    let a = t0, b = t;
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2; g(o.x + d.x * m, o.y + d.y * m, o.z + d.z * m) < 1 ? (b = m) : (a = m); }
    return V3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b);
  };
  const normal = p => {
    const e = 0.03;
    return V3(g(p.x + e, p.y, p.z) - g(p.x - e, p.y, p.z), g(p.x, p.y + e, p.z) - g(p.x, p.y - e, p.z), g(p.x, p.y, p.z + e) - g(p.x, p.y, p.z - e)).normalize();
  };
  return {
    stat, g, normal,
    front: (x, y) => march(V3(x, y, S.zMax + 1), V3(0, 0, -1)),
    rear: (x, y) => march(V3(x, y, S.zMin - 1), V3(0, 0, 1)),
    side: (z, y, sg) => march(V3(sg * 2, y, z), V3(-sg, 0, 0)),
    top: (x, z) => march(V3(x, 2.2, z), V3(0, -1, 0)),
  };
}

function loftTub(S, sf) {
  const ring = 44, N = 190, pos = [], mask = [], idx = [], sinA = [], zs = [];
  for (let i = 0; i <= N; i++) {
    const z = S.zMin + (S.zMax - S.zMin) * i / N, s = sf.stat(z);
    const yc = (s.yb + s.yt) / 2, hh = (s.yt - s.yb) / 2;
    for (let k = 0; k < ring; k++) {
      const th = TAU * k / ring, c = Math.cos(th), sn = Math.sin(th), n = sn >= 0 ? S.nTop : S.nBot;
      pos.push(s.w * sgnpow(c, 2 / n), yc + hh * sgnpow(sn, 2 / n), z);
      mask.push(S.trim ? S.trim(z, sn) : 0); sinA.push(sn); zs.push(z);
    }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < ring; k++) {
    const a = i * ring + k, b = a + ring, k2 = (k + 1) % ring, c = i * ring + k2, d = b - k + k2;
    if (S.cab) {
      const z = zs[a], hole = z > S.cab.zA && z < S.cab.zB && sinA[a] > 0.1 && sinA[c] > 0.1 &&
        [a, b, c, d].every(v => Math.abs(pos[v * 3]) < S.cab.wc(zs[v]) * 0.985);
      if (hole) continue;
    }
    idx.push(a, c, b, c, d, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  geo.setIndex(idx); geo.computeVertexNormals(); geo.userData.mask = mask;
  return geo;
}

function loftCabin(S, sf) {
  const cb = S.cab, ring = 22, N = 60, pos = [], gi = [], ri = [], sinA = [], stz = [];
  let hrMax = 0; for (let i = 0; i <= N; i++) hrMax = Math.max(hrMax, cb.hr(cb.zA + (cb.zB - cb.zA) * i / N));
  for (let i = 0; i <= N; i++) {
    const z = cb.zA + (cb.zB - cb.zA) * i / N, hr = cb.hr(z), wc = cb.wc(z), yb = S.y1(z) - 0.02;
    for (let k = 0; k <= ring; k++) {
      const th = Math.PI * k / ring, c = Math.cos(th), sn = Math.sin(th);
      pos.push(wc * sgnpow(c, 2 / cb.n), yb + hr * Math.pow(sn, 2 / cb.n), z); sinA.push(sn); stz.push(hr);
    }
  }
  const row = ring + 1;
  for (let i = 0; i < N; i++) for (let k = 0; k < ring; k++) {
    const a = i * row + k, b = a + row, c = a + 1, d = b + 1;
    ((sinA[a] + sinA[c]) / 2 > (cb.roofS || 0.88) && stz[a] > hrMax * (cb.roofH || 0.8) && stz[b] > hrMax * (cb.roofH || 0.8) ? ri : gi).push(a, c, b, c, d, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  geo.setIndex(gi.concat(ri)); geo.addGroup(0, gi.length, 0); geo.addGroup(gi.length, ri.length, 1);
  geo.computeVertexNormals();
  return geo;
}

// ---------- wheels ----------
function wheelGeos(R, rimR, tw, spec) {
  const hw = tw / 2, mid = rimR + (R - rimR) * 0.55;
  const tp = [[rimR, -hw * 0.9], [rimR + 0.008, -hw * 0.98], [mid, -hw], [R - 0.03, -hw * 0.93], [R - 0.008, -hw * 0.7], [R, -hw * 0.3], [R, hw * 0.3], [R - 0.008, hw * 0.7], [R - 0.03, hw * 0.93], [mid, hw], [rimR + 0.008, hw * 0.98], [rimR, hw * 0.9]];
  const tire = new THREE.LatheGeometry(tp.map(p => new THREE.Vector2(p[0], p[1])), 40);
  const parts = [];
  const barrel = new THREE.CylinderGeometry(rimR, rimR, tw * 0.8, 32, 1, true); parts.push(barrel);
  const lip = new THREE.TorusGeometry(rimR, 0.008, 6, 32); lip.rotateX(Math.PI / 2); lip.translate(0, hw * 0.92, 0); parts.push(lip);
  const face = hw * 0.62;
  for (let i = 0; i < spec.n; i++) {
    const a = TAU * i / spec.n, len = rimR * 0.86;
    const sp = new THREE.BoxGeometry(spec.sw || 0.05, 0.022, len);
    sp.translate(0, 0, len / 2 + rimR * 0.1); sp.rotateY(a); sp.translate(0, face, 0); parts.push(sp);
    if (spec.fork) { for (const o of [-0.18, 0.18]) { const f = new THREE.BoxGeometry(0.03, 0.02, len * 0.45); f.translate(0, 0, len * 0.78 + rimR * 0.1); f.rotateY(a + o); f.translate(0, face, 0); parts.push(f); } }
  }
  const hub = new THREE.CylinderGeometry(rimR * 0.2, rimR * 0.2, 0.05, 20); hub.translate(0, face + 0.005, 0); parts.push(hub);
  const inner = new THREE.CircleGeometry(rimR * 0.97, 24); inner.rotateX(-Math.PI / 2); inner.translate(0, hw * 0.3, 0); parts.push(inner);
  for (let i = 0; i < 5; i++) { const a = TAU * i / 5 + 0.3, nut = new THREE.CylinderGeometry(0.011, 0.011, 0.03, 8); nut.translate(Math.cos(a) * rimR * 0.3, face + 0.015, Math.sin(a) * rimR * 0.3); parts.push(nut); }
  const cap = new THREE.CylinderGeometry(rimR * 0.085, rimR * 0.1, 0.025, 16); cap.translate(0, face + 0.04, 0); parts.push(cap);
  const lip2 = new THREE.TorusGeometry(rimR * 0.93, 0.006, 6, 40); lip2.rotateX(Math.PI / 2); lip2.translate(0, hw * 0.82, 0); parts.push(lip2);
  const rim = mergeGeos(parts);
  const disc = new THREE.CylinderGeometry(rimR * 0.82, rimR * 0.82, 0.03, 32); disc.translate(0, -hw * 0.35, 0);
  const cal = new THREE.BoxGeometry(0.07, 0.07, 0.19); cal.translate(0, 0, rimR * 0.62); cal.rotateY(0.9); cal.translate(0, -hw * 0.3, 0);
  [tire, rim, disc, cal].forEach(g => g.rotateZ(-Math.PI / 2));
  return { tire, rim, disc, cal };
}

// ---------- the builder ----------
function buildCar(S) {
  const car = { spec: S, root: new THREE.Group(), body: new THREE.Group(), wheels: [], parts: {} };
  car.root.add(car.body);
  S.arches = [{ z: S.wbHalf, r: S.fR + 0.045, y: S.fR }, { z: -S.wbHalf, r: S.rR + 0.045, y: S.rR }];
  const sf = makeSurface(S); car.sf = sf;
  car.matPaint = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.62, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.015, envMapIntensity: 1.7, reflectivity: 0.75 });
  car.matSolid = new THREE.MeshPhysicalMaterial({ color: C(S.paints[0].c), metalness: 0.62, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.015, envMapIntensity: 1.7, reflectivity: 0.75 });
  car.matRoof = car.matPaint;
  ENV_MATS.push(car.matPaint, car.matSolid);
  car.matTail = M.tail.clone(); car.matHead = M.head.clone();
  car.tubGeo = loftTub(S, sf);
  const tub = new THREE.Mesh(car.tubGeo, car.matPaint); tub.castShadow = true; tub.receiveShadow = true; car.body.add(tub); car.parts.tub = tub;
  car.cabGeo = loftCabin(S, sf);
  const cab = new THREE.Mesh(car.cabGeo, [S.tint ? (M.tint || (M.tint = Object.assign(M.glass.clone(), { opacity: 0.86 }), ENV_MATS.push(M.tint), M.tint)) : M.glass, car.matPaint]); cab.renderOrder = 2; car.body.add(cab); car.parts.cab = cab;
  cab.castShadow = false;

  const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (parent || car.body).add(m); return m; };
  const bx = (w, h, d, mat, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
  car.add = add; car.bx = bx;
  const onSurf = (m, p, off) => { const n = sf.normal(p); m.position.copy(p).addScaledVector(n, off || 0.004); m.quaternion.setFromUnitVectors(V3(0, 0, 1), n); car.body.add(m); return m; };
  car.onSurf = onSurf;

  // wheels
  const fw = wheelGeos(S.fR, S.fRim, S.fTw, S.spokes), rw = wheelGeos(S.rR, S.rRim, S.rTw, S.spokes);
  const calMat = new THREE.MeshStandardMaterial({ color: C(S.caliper), roughness: 0.4, metalness: 0.3 });
  const rimMat = S.rimDark ? M.darkAlloy : M.alloy;
  for (let i = 0; i < 4; i++) {
    const front = i < 2, side = i % 2 === 0 ? -1 : 1, g = front ? fw : rw, R = front ? S.fR : S.rR, tw = front ? S.fTw : S.rTw;
    const z = (front ? 1 : -1) * S.wbHalf, wst = sf.stat(z).w;
    const x = side * (Math.min(wst, S.w(z)) - 0.03 - tw / 2 + 0.0);
    const root = new THREE.Group(); root.position.set(x, R, z); car.root.add(root);
    const steer = new THREE.Group(); root.add(steer);
    const flip = new THREE.Group(); flip.rotation.y = side < 0 ? Math.PI : 0; steer.add(flip);
    const spin = new THREE.Group(); flip.add(spin);
    const t = new THREE.Mesh(g.tire, M.tire); t.castShadow = true; spin.add(t);
    spin.add(new THREE.Mesh(g.rim, rimMat)); spin.add(new THREE.Mesh(g.disc, M.disc));
    flip.add(new THREE.Mesh(g.cal, calMat));
    car.wheels.push({ root, steer, spin, front, side, R });
  }

  // generic details
  S.details(car, S);

  // A-pillars (visible in cockpit)
  const cb = S.cab, pz0 = cb.zB, pz1 = cb.zB - (cb.zB - cb.zA) * 0.30;
  if (!S.tint) for (const sg of [-1, 1]) {
    const p0 = V3(sg * cb.wc(pz0) * 0.97, S.y1(pz0) + 0.0, pz0), p1 = V3(sg * cb.wc(pz1) * 0.82, S.y1(pz1) - 0.02 + cb.hr(pz1) * 0.86, pz1);
    const len = p0.distanceTo(p1), m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, len, 6), car.matSolid);
    m.position.copy(p0).add(p1).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), p1.clone().sub(p0).normalize()); car.body.add(m);
  }
  car.interior = buildInterior(car, S); car.body.add(car.interior.group);
  { // soft contact shadow: grounds the car even where the neon night gives the sun almost nothing to cast
    if (!M.contact) M.contact = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, map: canvasTex(128, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.filter = 'blur(12px)'; x.fillStyle = 'rgba(0,0,0,.72)'; x.beginPath(); x.roundRect ? x.roundRect(24, 30, w - 48, h - 60, 30) : x.rect(24, 30, w - 48, h - 60); x.fill(); x.fillStyle = 'rgba(0,0,0,.85)'; for (const [px, py] of [[30, 56], [98, 56], [30, 198], [98, 198]]) { x.beginPath(); x.ellipse(px, py, 13, 24, 0, 0, TAU); x.fill(); } x.filter = 'blur(5px)'; x.fillStyle = 'rgba(0,0,0,.8)'; for (const [px, py] of [[30, 56], [98, 56], [30, 198], [98, 198]]) { x.beginPath(); x.ellipse(px, py, 8, 13, 0, 0, TAU); x.fill(); } x.filter = 'blur(9px)'; x.fillStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.ellipse(w / 2, h / 2, 30, 78, 0, 0, TAU); x.fill(); }, { repeat: false }) }); // tight pools under the tyres, a deeper one under the floor
    const [width, length] = S.model?.size || [2.02, S.zMax - S.zMin];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(width, 2.25) * 1.31, length + 0.65).rotateX(-Math.PI / 2), M.contact);
    m.position.set(0, 0.015, S.model ? 0 : (S.zMax + S.zMin) / 2);
    m.renderOrder = 1; car.root.add(m); }
  // Capture only the stand-in meshes, before loaders, lights or a cockpit attach.
  if (S.model) car.shell = car.body.children.filter(o => o !== car.interior.group && o !== car.parts.cab);
  if (S.model) { if (!S.model.own) cockpitDetail(car, S); attachModel(car, S); if (S.id !== 'concept') attachCockpit(car, S); } else if (S.hover) hoverKit(car); else { bodyDetail(car, S); cockpitDetail(car, S); }
  setPaint(car, 0);
  return car;
}

function setPaint(car, i) {
  const S = car.spec, p = S.paints[i], pc = C(p.c), tc = C(S.trimC);
  car.paintIdx = i; car.matSolid.color.copy(pc); if (car.modelPaint) car.modelPaint.forEach(m => m.color.copy(pc)); if (car.hoverShell) car.hoverShell.color.copy(pc);
  const fill = (geo, maskArr) => {
    const c = geo.attributes.color, n = c.count;
    for (let v = 0; v < n; v++) { const t = maskArr ? maskArr[v] : 0, col = t > 0.5 ? tc : pc; c.setXYZ(v, col.r, col.g, col.b); }
    c.needsUpdate = true;
  };
  fill(car.tubGeo, car.tubGeo.userData.mask); fill(car.cabGeo, null);
}

function setCockpitMode(car, fp) {
  car.fp = fp;
  if (car.interior.nativeCabin) car.interior.nativeCabin.visible = fp;
  car.parts.cab.visible = !fp;
  car.interior.mirrorAssembly.visible = fp;
  car.interior.group.visible = true; car.interior.wheelRim.visible = true;
  if (car.donor) { // first person is the shared modelled interior; outside views the car's own model
    car.interior.group.visible = false; car.shell && car.shell.forEach(o => { o.visible = !fp && !car.holder; }); // stand-in until the model lands
    car.donor.visible = fp;
    if (car.ownWheel) car.ownWheel.visible = !fp; // or two wheels sit on top of each other
    if (car.holder) car.holder.visible = !fp;
    car.wheels.forEach(w => { w.root.visible = !fp && !!car.holder; });
    return;
  }
  if (car.holder && !car.spec.model.own) { // first person uses the built cockpit and hood, outside views the model
    car.holder.visible = !fp; car.wheels.forEach(w => { w.root.visible = !fp; }); car.shell.forEach(o => { o.visible = fp; });
    car.interior.group.visible = fp;
  }
}

// ---------- interior ----------
let _intLeatherTex = null;
function buildInterior(car, S) {
  const g = new THREE.Group(), I = S.interior, cb = S.cab;
  if (!_intLeatherTex) {
    _intLeatherTex = canvasTex(512, 512, (x) => {
      const w = 128, h = 128; x.scale(4, 4);
      x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { const v = 90 + rnd() * 90 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.3, 0, TAU); x.fill(); }
      x.strokeStyle = 'rgba(40,40,40,.45)'; x.lineWidth = 1; for (let i = 0; i < w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
    }, { aniso: 8 });
    _intLeatherTex.wrapS = _intLeatherTex.wrapT = THREE.RepeatWrapping; _intLeatherTex.repeat.set(3, 3);
  }
  const leather = _intLeatherTex;
  const mat = (c, r, m) => new THREE.MeshStandardMaterial({ color: C(c), roughness: r == null ? 0.6 : r, metalness: m || 0, envMapIntensity: 0.8 });
  const mDash = mat(I.dash, I.dashR || 0.55), _dim = I.dashR ? 0.7 : 1.1, mSeat = mat(I.seat, 0.54), mAcc = mat(I.accent, 0.36, 0.28), mDoor = mat(I.door, 0.62), mAlu = new THREE.MeshStandardMaterial({ color: C(0xb4b8be), metalness: 1, roughness: 0.28, envMapIntensity: 1.15 });
  mDash.bumpMap = mSeat.bumpMap = mDoor.bumpMap = leather;
  mDash.bumpScale = 0.0022; mSeat.bumpScale = 0.003; mDoor.bumpScale = 0.002;
  mDash.envMapIntensity = mDoor.envMapIntensity = _dim; ENV_MATS.push(mAlu);
  const bx = (w, h, d, m, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; if (ry) o.rotation.y = ry; if (rz) o.rotation.z = rz; g.add(o); return o; };
  const wcm = cb.wc(0) * 0.96, belt = S.y1(0) - 0.02, fz = cb.zB, rz = I.rearZ;
  bx(wcm * 2, 0.04, fz - rz + 0.4, mat(0x0a0a0b, 0.95), 0, 0.26, (fz + rz) / 2);                       // floor
  for (const sg of [-1, 1]) {
    bx(0.07, belt - 0.26, fz - rz, mDoor, sg * (wcm - 0.01), (belt + 0.26) / 2, (fz + rz) / 2);       // door panels
    bx(0.12, 0.05, fz - rz - 0.2, I.dashR ? mDoor : mAcc, sg * (wcm - 0.075), belt - 0.03, (fz + rz) / 2 + 0.1);        // armrest/sill trim
  }
  bx(wcm * 2, belt - 0.26, 0.06, mDoor, 0, (belt + 0.26) / 2, rz);                                    // rear bulkhead
  bx(wcm * 2, 0.04, 0.9, mDoor, 0, belt - 0.02, rz - 0.4);                                            // parcel shelf
  // dashboard: sloped top + cowl over instruments
  const dTop = I.dashY;
  bx(wcm * 2, dTop - 0.26, 0.6, mDash, 0, (dTop + 0.26) / 2, fz - 0.25);
  const dp = bx(wcm * 2, 0.04, 0.55, mDash, 0, dTop, fz - 0.3, -0.08);
  bx(wcm * 2, 0.05, 0.26, mDash, 0, dTop + 0.03, fz - 0.05, -0.2);
  // binnacle visor over cluster (raised slightly above the steering wheel spokes so gauges stay clear)
  const cz = I.wheel[2] + 0.14, cy = I.wheel[1] + 0.085;
  bx(0.4, 0.02, 0.09, mDash, I.wheel[0], cy + 0.092, cz + 0.06, -0.22);
  bx(0.4, 0.06, 0.04, mDash, I.wheel[0], cy - 0.105, cz + 0.04);
  // dash seam stitching, vents, glossy trim
  const stitch = new THREE.MeshStandardMaterial({ color: C(I.accent), roughness: 0.6, emissive: C(I.accent), emissiveIntensity: 0.08 });
  bx(wcm * 2 - 0.1, 0.006, 0.006, stitch, 0, dTop + 0.002, fz - 0.56);
  for (const sg of [-1, 1]) for (let v = 0; v < 5; v++) bx(0.09, 0.006, 0.01, mat(0x030304, 0.4, 0.8), sg * 0.5, dTop - 0.05 - v * 0.012, fz - 0.55);
  // centre console + tunnel
  bx(0.34, 0.2, fz - rz - 0.1, mDash, 0, 0.36, (fz + rz) / 2 - 0.1);
  bx(0.36, 0.03, 0.55, mAcc, 0, 0.47, I.shifterZ);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), mAlu); knob.position.set(0, 0.52, I.shifterZ); g.add(knob);
  // centre stack with dark navigation / media screen
  const screen = canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = '#090d14'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#111824'; x.fillRect(0, 0, w, 36);
    x.fillStyle = '#9aa8ba'; x.font = '600 18px sans-serif'; x.fillText('22:14', 18, 25); x.textAlign = 'right'; x.fillText('NAV · AUDIO', w - 18, 25); x.textAlign = 'left';
    x.strokeStyle = '#1d2b3f'; x.lineWidth = 1.5;
    for (let gx = 40; gx < w * 0.62; gx += 46) { x.beginPath(); x.moveTo(gx, 48); x.lineTo(gx, h - 18); x.stroke(); }
    for (let gy = 64; gy < h - 16; gy += 42) { x.beginPath(); x.moveTo(16, gy); x.lineTo(w * 0.62, gy); x.stroke(); }
    x.strokeStyle = '#4aa0d8'; x.lineWidth = 4; x.beginPath(); x.moveTo(96, h - 22); x.lineTo(132, 146); x.lineTo(222, 118); x.lineTo(248, 62); x.stroke();
    x.fillStyle = '#e8eef6'; x.beginPath(); x.arc(132, 146, 6, 0, TAU); x.fill();
    x.fillStyle = '#131b28'; x.fillRect(w * 0.65, 52, w * 0.31, h - 68);
    x.fillStyle = '#e2e7ee'; x.font = '600 20px sans-serif'; x.fillText('COAST FM', w * 0.68, 92);
    x.fillStyle = '#73859c'; x.font = '400 15px sans-serif'; x.fillText('98.4 MHz · STEREO', w * 0.68, 118);
    x.fillStyle = '#253247'; x.fillRect(w * 0.68, 144, w * 0.25, 6);
    x.fillStyle = '#4aa0d8'; x.fillRect(w * 0.68, 144, w * 0.14, 6);
  }, { repeat: false });
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: screen })); sc.position.set(0, dTop - 0.07, fz - 0.45); sc.rotation.x = -0.35; sc.rotation.y = 0; sc.rotateY(Math.PI); g.add(sc); sc.material.side = THREE.DoubleSide;
  // seats
  for (const sg of [-1, 1]) {
    const sx = sg * I.seatX, sz = I.seatZ;
    bx(0.5, 0.12, 0.55, mSeat, sx, 0.34, sz);                                       // base
    for (const sd of [-1, 1]) bx(0.07, 0.18, 0.5, mSeat, sx + sd * 0.23, 0.4, sz, 0, 0, sd * 0.2); // bolsters
    const back = bx(0.48, 0.62, 0.1, mSeat, sx, 0.68, sz - 0.27, -0.22);
    for (const sd of [-1, 1]) bx(0.07, 0.5, 0.14, mSeat, sx + sd * 0.23, 0.68, sz - 0.24, -0.22);
    bx(0.22, 0.2, 0.1, mSeat, sx, 1.02, sz - 0.35, -0.12);                          // headrest
    bx(0.4, 0.015, 0.012, mAcc, sx, 0.78, sz - 0.325, -0.22);
  }
  // steering wheel: flat-bottom rim, sculpted hub, angled twin spokes, metallic paddles
  const wheelPivot = new THREE.Group(); wheelPivot.position.set(I.wheel[0], I.wheel[1], I.wheel[2]); wheelPivot.rotation.x = 0.5; g.add(wheelPivot);
  const wheelRim = new THREE.Group(); wheelPivot.add(wheelRim);
  const tor = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.02, 16, 48), mDash); tor.scale.set(1, 0.93, 1); wheelRim.add(tor);
  const flat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.034), mat(0x0c0c0f, 0.42)); flat.position.y = -0.15; wheelRim.add(flat);
  const hubM = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.046, 24), mat(0x111216, 0.45)); hubM.rotation.x = Math.PI / 2; hubM.position.y = -0.015; wheelRim.add(hubM);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0025, 8, 28), mAlu); ring.position.set(0, -0.015, -0.024); wheelRim.add(ring);
  for (const sg of [-1, 1]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.018, 0.014), mAlu);
    sp.position.set(sg * 0.088, -0.032, 0); sp.rotation.z = sg * 0.16; wheelRim.add(sp);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.008), mAlu);
    pad.position.set(sg * 0.122, 0.005, 0.032); pad.rotation.z = -sg * 0.12; wheelRim.add(pad);
  }
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.1, 0.014), mAlu); stem.position.set(0, -0.095, 0); wheelRim.add(stem);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.024), new THREE.MeshBasicMaterial({ color: C(I.mark) })); mark.position.set(0, 0.156, 0); wheelRim.add(mark);
  const colMat = mat(0x0a0a0c, 0.6);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.3, 10), colMat); col.rotation.x = Math.PI / 2 + 0.0; col.position.set(I.wheel[0], I.wheel[1] - 0.04, I.wheel[2] + 0.17); col.rotation.x = Math.PI / 2 - 0.5; g.add(col);
  // instrument cluster
  const cc = document.createElement('canvas'); cc.width = 512; cc.height = 256;
  const ctex = new THREE.CanvasTexture(cc); ctex.encoding = THREE.sRGBEncoding;
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), new THREE.MeshBasicMaterial({ map: ctex, toneMapped: false }));
  cl.position.set(I.wheel[0], cy, cz); cl.rotation.y = Math.PI; cl.rotation.x = -0.12; g.add(cl);
  cl.material.color.setRGB(1.5, 1.5, 1.5);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.19), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.18, envMapIntensity: 3, clearcoat: 1, depthWrite: false }));
  glass.position.set(I.wheel[0], cy, cz - 0.006); glass.rotation.y = Math.PI; glass.rotation.x = -0.12; ENV_MATS.push(glass.material); g.add(glass);
  for (const [bw, bh, bx2, by2] of [[0.40, 0.014, 0, 0.097], [0.40, 0.014, 0, -0.097], [0.014, 0.2, 0.193, 0], [0.014, 0.2, -0.193, 0]]) { const fr = bx(bw, bh, 0.02, mat(0x050506, 0.4, 0.6), I.wheel[0] + bx2, cy + by2, cz - 0.004); fr.rotation.x = -0.12; }
  // rear-view mirror
  const mirrorAssembly = new THREE.Group();
  g.add(mirrorAssembly);
  const mirrorMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const mir = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.065), mirrorMat); mir.position.set(I.mirror[0], I.mirror[1], I.mirror[2]); mir.rotation.y = Math.PI; mir.rotation.x = 0.1; mirrorAssembly.add(mir);
  mirrorAssembly.add(bx(0.22, 0.08, 0.025, mat(0x070708, 0.5), I.mirror[0], I.mirror[1], I.mirror[2] + 0.018));
  mirrorAssembly.add(bx(0.02, 0.12, 0.02, mat(0x070708, 0.5), I.mirror[0] + 0.06, I.mirror[1] + 0.07, I.mirror[2] + 0.01));
  return { group: g, wheelPivot, wheelRim, clusterCanvas: cc, clusterTex: ctex, mirror: mir, mirrorMat, mirrorAssembly, screen };
}

// ---------- three specs ----------
function det_common(car, S, o) {
  const sf = car.sf, bx = car.bx, onS = car.onSurf;
  // plates
  const pf = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.012), M.plate); const p1 = sf.front(0, o.plateY); if (p1) onS(pf, p1, 0.006);
  const pr = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.012), M.plate); const p2 = sf.rear(0, o.plateYR); if (p2) onS(pr, p2, 0.006);
  // mirrors
  for (const sg of [-1, 1]) {
    const z = S.cab.zB - 0.12, x = S.cab.wc(z) + 0.1, y = S.y1(z) + 0.1;
    const arm = bx(0.12, 0.025, 0.03, car.matSolid, sg * (x - 0.05), y - 0.04, z); const m = bx(0.05, 0.1, 0.16, car.matSolid, sg * x, y, z - 0.03);
    m.rotation.y = sg * 0.2; m.castShadow = true;
  }
  // headlights/tail strips defined in specifics
  // exhausts
  for (const e of o.exhausts) {
    const g = new THREE.CylinderGeometry(e.r, e.r * 1.05, 0.14, 14, 1, true); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, M.chrome); const p = sf.rear(e.x, e.y); if (p) { m.position.set(e.x, e.y, p.z - 0.04); car.body.add(m); const inn = new THREE.Mesh(new THREE.CircleGeometry(e.r * 0.95, 14), M.black); inn.position.set(e.x, e.y, p.z + 0.02); inn.rotation.y = Math.PI; car.body.add(inn); }
  }
  // tail light
  for (const t of o.tails) { const m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, 0.02), car.matTail); const p = sf.rear(t.x, t.y); if (p) { onS(m, p, 0.004); m.rotation.z = t.rot || 0; m.scale.x = 1; } }
  for (const t of o.heads) { const m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, 0.02), car.matHead); const p = sf.front(t.x, t.y); if (p) { onS(m, p, 0.004); m.rotateZ(t.rot || 0); } }
  car.headMats = [car.matHead];
}

const CAR_SPECS = [
  // ===== BUGATTI CHIRON =====
  {
    id: 'chiron', name: 'Bugatti Chiron', tag: '8.0L W16 quad-turbo  |  AWD  |  1,500 hp', cluster: 'bugatti',
    zMin: -2.27, zMax: 2.27, planF: 3.2, planR: 3.4, nTop: 2.5, nBot: 5, wbHalf: 1.355, fR: 0.355, rR: 0.38, fRim: 0.255, rRim: 0.27, fTw: 0.285, rTw: 0.355,
    y0: prof([[-2.27, .26], [-1.9, .14], [-1, .11], [1, .11], [1.9, .12], [2.27, .22]]),
    y1: prof([[-2.27, .80], [-2.0, .97], [-1.4, 1.0], [-0.6, .96], [0.4, .95], [0.9, .91], [1.4, .82], [1.9, .66], [2.27, .50]]),
    w: prof([[-2.27, .84], [-1.9, .99], [-1.355, 1.02], [0, .99], [1.355, 1.01], [1.9, .97], [2.27, .84]]),
    cab: { zA: -1.4, zB: 0.78, n: 2.3, hr: prof([[-1.4, 0], [-1.0, .14], [-.45, .25], [0.1, .265], [.45, .19], [.78, 0]]), wc: prof([[-1.4, .55], [-1, .7], [-.3, .74], [.4, .76], [.78, .8]]) },
    trim: (z, sn) => (sn < -0.05 ? 1 : (sn < 0.5 && z > -1.7 && z < -0.15 ? 1 : 0)),
    trimC: 0x0b0b0e, paints: [{ n: 'Bugatti Blue', c: 0x0a2c8c }, { n: 'Italian Red', c: 0xa10c10 }, { n: 'Pearl White', c: 0xe6e8ea }, { n: 'Nocturne Black', c: 0x101114 }],
    spokes: { n: 10, sw: 0.034 }, caliper: 0xff7a00, rimDark: false,
    interior: { dash: 0x24262b, seat: 0x2a2b30, accent: 0x2d62c8, door: 0x15161a, mark: 0xffa030, dashY: 0.94, rearZ: -0.62, wheel: [0.36, 0.99, 0.1], dashR: 0.92, seatX: 0.36, seatZ: -0.25, shifterZ: -0.1, mirror: [0, 1.4, 0.56] },
    eye: [0.36, 1.29, -0.3], hood: [0, 1.0, 0.95],
    phys: { mass: 1996, kw: 1177, tq: 1600, redline: 6700, idle: 900, awd: true, wf: 0.43, cd: 0.36, area: 2.07, down: 1.5, mu: 1.62, B: 12, brake: 1.5, topKmh: 420, g1: 78, gears: 7, cyl: 8, turbo: 1, h: 0.5, b2: 1.0 },
    details(car, S) {
      const sf = car.sf, bx = car.bx, onS = car.onSurf;
      det_common(car, S, { plateY: 0.3, plateYR: 0.42, exhausts: [{ x: 0, y: 0.45, r: 0.07 }, { x: -0.22, y: 0.4, r: 0.05 }, { x: 0.22, y: 0.4, r: 0.05 }],
        tails: [{ x: -0.5, y: 0.78, w: 0.7, h: 0.04 }, { x: 0.5, y: 0.78, w: 0.7, h: 0.04 }, { x: 0, y: 0.78, w: 0.3, h: 0.035 }],
        heads: [{ x: -0.55, y: 0.5, w: 0.06, h: 0.07 }, { x: 0.55, y: 0.5, w: 0.06, h: 0.07 }, { x: -0.66, y: 0.5, w: 0.06, h: 0.07 }, { x: 0.66, y: 0.5, w: 0.06, h: 0.07 }, { x: -0.77, y: 0.5, w: 0.05, h: 0.06 }, { x: 0.77, y: 0.5, w: 0.05, h: 0.06 }] });
      // horseshoe grille
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 28, Math.PI), M.chrome); arc.rotation.z = Math.PI; const p = sf.front(0, 0.38); if (p) { onS(arc, p, 0.012); }
      const dark = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.02), M.black); const q = sf.front(0, 0.34); if (q) onS(dark, q, 0.0);
      for (const sg of [-1, 1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.02), M.carbon); const pp = sf.front(sg * 0.66, 0.27); if (pp) onS(v, pp, 0.002); }
      // side C-line intake + rear intake
      for (const sg of [-1, 1]) {
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.18, 0.6), M.black); const sp = sf.side(-0.7, 0.6, sg); if (sp) { onS(a, sp, 0.002); }
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.3), M.black); const sp2 = sf.side(0.75, 0.38, sg); if (sp2) onS(b, sp2, 0.002);
      }
      // rear wing + supports
      bx(1.5, 0.025, 0.42, car.matSolid, 0, 1.19, -2.06).rotation.x = -0.06;
      for (const sg of [-1, 1]) { bx(0.04, 0.14, 0.2, M.carbon, sg * 0.55, 1.1, -2.04); bx(0.015, 0.1, 0.45, car.matSolid, sg * 0.75, 1.17, -2.06); }
      bx(1.6, 0.04, 0.3, M.carbon, 0, 0.3, -2.2);          // diffuser
      for (let i = -3; i <= 3; i++) bx(0.012, 0.09, 0.3, M.black, i * 0.2, 0.32, -2.2);
    },
  },
  // ===== LAMBORGHINI AVENTADOR =====
  {
    id: 'lambo', name: 'Lamborghini Aventador SVJ', tag: '6.5L V12  |  AWD  |  759 hp', cluster: 'tft',
    zMin: -2.49, zMax: 2.45, planF: 2.5, planR: 3.2, nTop: 2.4, nBot: 5, wbHalf: 1.35, fR: 0.355, rR: 0.375, fRim: 0.25, rRim: 0.27, fTw: 0.255, rTw: 0.335,
    y0: prof([[-2.49, .30], [-2.0, .15], [-1, .10], [1, .10], [2.0, .08], [2.45, .14]]),
    y1: prof([[-2.49, .80], [-2.0, .93], [-1.4, .95], [-0.8, .92], [0, .88], [0.5, .86], [1.0, .80], [1.5, .70], [2.0, .56], [2.45, .38]]),
    w: prof([[-2.49, .86], [-2.0, .99], [-1.35, 1.04], [-0.5, 1.02], [0.5, 1.03], [1.35, 1.0], [2.0, .92], [2.45, .78]]),
    cab: { zA: -1.65, zB: 1.0, n: 2.4, hr: prof([[-1.65, 0], [-1.2, .1], [-.7, .22], [-.2, .27], [.1, .26], [.6, .12], [1.0, 0]]), wc: prof([[-1.65, .5], [-1.2, .66], [-.4, .76], [.4, .78], [1.0, .84]]) },
    trim: (z, sn) => (sn < -0.35 || (z > 1.7 && sn < 0.2) ? 1 : 0),
    trimC: 0x08080a, paints: [{ n: 'Arancio Argos', c: 0xff6a00 }, { n: 'Verde Mantis', c: 0x58b000 }, { n: 'Giallo Orion', c: 0xf2c200 }, { n: 'Grigio Titans', c: 0x55575c }],
    spokes: { n: 5, sw: 0.075, fork: false }, caliper: 0xffd000, rimDark: true,
    interior: { dash: 0x1f2024, seat: 0x26272b, accent: 0xff6a00, door: 0x111113, mark: 0xff6a00, dashY: 0.86, rearZ: -0.6, wheel: [0.34, 0.92, 0.28], dashR: 0.92, seatX: 0.34, seatZ: -0.2, shifterZ: -0.1, mirror: [0, 1.29, 0.82] },
    eye: [0.34, 1.19, -0.3], hood: [0, 0.9, 1.3],
    phys: { mass: 1770, kw: 566, tq: 720, redline: 8700, idle: 1000, awd: true, wf: 0.43, cd: 0.42, area: 2.0, down: 1.8, mu: 1.66, B: 12.5, brake: 1.55, topKmh: 352, g1: 80, gears: 7, cyl: 6, turbo: 0, h: 0.45, b2: 1.0 },
    details(car, S) {
      const sf = car.sf, bx = car.bx, onS = car.onSurf;
      det_common(car, S, { plateY: 0.22, plateYR: 0.5, exhausts: [{ x: -0.2, y: 0.55, r: 0.06 }, { x: 0.2, y: 0.55, r: 0.06 }, { x: 0, y: 0.7, r: 0.05 }],
        tails: [{ x: -0.55, y: 0.85, w: 0.5, h: 0.05, rot: 0.1 }, { x: 0.55, y: 0.85, w: 0.5, h: 0.05, rot: -0.1 }, { x: -0.9, y: 0.7, w: 0.1, h: 0.2 }, { x: 0.9, y: 0.7, w: 0.1, h: 0.2 }],
        heads: [{ x: -0.62, y: 0.42, w: 0.36, h: 0.025, rot: 0.25 }, { x: 0.62, y: 0.42, w: 0.36, h: 0.025, rot: -0.25 }] });
      // front intakes hexagon-ish
      for (const sg of [-1, 1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.02), M.black); const pp = sf.front(sg * 0.5, 0.22); if (pp) onS(v, pp, 0.002); }
      const cen = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.02), M.carbon); const c0 = sf.front(0, 0.2); if (c0) onS(cen, c0, 0.002);
      // big side intakes
      for (const sg of [-1, 1]) {
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.22, 0.7), M.black); const sp = sf.side(-0.55, 0.56, sg); if (sp) onS(a, sp, 0.002);
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.4), M.black); const sp2 = sf.side(0.8, 0.38, sg); if (sp2) onS(b, sp2, 0.002);
      }
      // rear engine cover vents
      for (let i = 0; i < 6; i++) { const v = bx(0.9, 0.012, 0.045, M.black, 0, 0.96 - (i > 3 ? 0.01 : 0), -1.2 - i * 0.12); }
      // wing
      bx(1.7, 0.03, 0.5, M.carbon, 0, 1.21, -2.25).rotation.x = -0.08;
      for (const sg of [-1, 1]) { bx(0.05, 0.28, 0.2, M.carbon, sg * 0.35, 1.07, -2.2); bx(0.015, 0.14, 0.52, car.matSolid, sg * 0.85, 1.2, -2.25); }
      bx(1.5, 0.05, 0.4, M.carbon, 0, 0.33, -2.35);
    },
  },
  // ===== BMW M4 =====
  {
    id: 'm4', name: 'BMW M4 Competition', tag: '3.0L I6 twin-turbo  |  RWD  |  503 hp', cluster: 'rpm',
    zMin: -2.4, zMax: 2.4, planF: 4.2, planR: 4.0, nTop: 2.7, nBot: 5.2, wbHalf: 1.4285, fR: 0.345, rR: 0.35, fRim: 0.24, rRim: 0.25, fTw: 0.275, rTw: 0.285,
    y0: prof([[-2.4, .38], [-2.0, .28], [-1.2, .18], [0, .17], [1.2, .17], [2.0, .2], [2.4, .3]]),
    y1: prof([[-2.4, .92], [-2.0, 1.03], [-1.5, 1.04], [-0.8, 1.01], [0, 1.0], [0.75, .99], [1.2, .95], [2.0, .84], [2.4, .68]]),
    w: prof([[-2.4, .86], [-1.8, .93], [-1.43, .945], [0, .93], [1.43, .945], [2.0, .92], [2.4, .84]]),
    cab: { zA: -1.38, zB: 0.8, n: 2.4, hr: prof([[-1.38, 0], [-1.0, .2], [-.55, .35], [0, .39], [.45, .37], [.8, 0]]), wc: prof([[-1.38, .6], [-1, .72], [-.3, .76], [.4, .78], [.8, .8]]) },
    trim: (z, sn) => (sn < -0.75 || (z < -2.0 && sn < -0.2) ? 1 : 0),
    trimC: 0x0b0b0d, paints: [{ n: 'Isle of Man Green', c: 0x1a5d3e }, { n: 'Sao Paulo Yellow', c: 0xf1d200 }, { n: 'Toronto Red', c: 0xb40d1f }, { n: 'Brooklyn Grey', c: 0x6f7378 }],
    spokes: { n: 10, sw: 0.03, fork: true }, caliper: 0xd0141c, rimDark: true,
    interior: { dash: 0x25272c, seat: 0x2b2c31, accent: 0x2a6bd8, door: 0x16161a, mark: 0x2a6bd8, dashY: 1.02, rearZ: -0.75, wheel: [0.36, 1.0, 0.12], seatX: 0.36, seatZ: -0.4, shifterZ: -0.15, mirror: [0, 1.51, 0.56] },
    eye: [0.36, 1.4, -0.38], hood: [0, 1.05, 1.1],
    phys: { mass: 1725, kw: 375, tq: 650, redline: 7200, idle: 800, awd: false, wf: 0.52, cd: 0.35, area: 2.3, down: 0.3, mu: 1.42, B: 10.5, brake: 1.35, topKmh: 290, g1: 66, gears: 8, cyl: 3, turbo: 1, h: 0.55, b2: 0.9 },
    details(car, S) {
      const sf = car.sf, bx = car.bx, onS = car.onSurf;
      det_common(car, S, { plateY: 0.3, plateYR: 0.72, exhausts: [{ x: -0.62, y: 0.4, r: 0.045 }, { x: -0.5, y: 0.4, r: 0.045 }, { x: 0.5, y: 0.4, r: 0.045 }, { x: 0.62, y: 0.4, r: 0.045 }],
        tails: [{ x: -0.62, y: 0.9, w: 0.5, h: 0.09, rot: 0.08 }, { x: 0.62, y: 0.9, w: 0.5, h: 0.09, rot: -0.08 }],
        heads: [{ x: -0.68, y: 0.7, w: 0.42, h: 0.05, rot: 0.12 }, { x: 0.68, y: 0.7, w: 0.42, h: 0.05, rot: -0.12 }] });
      // big kidney grilles
      for (const sg of [-1, 1]) {
        const k = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.03), M.black); const p = sf.front(sg * 0.14, 0.62); if (p) onS(k, p, 0.002);
        const fr = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.37, 0.018), M.chrome); const p2 = sf.front(sg * 0.14, 0.62); if (p2) onS(fr, p2, -0.012);
        for (let i = -3; i <= 3; i++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.012, 0.03), M.carbon); const pp = sf.front(sg * 0.14, 0.62 + i * 0.04); if (pp) onS(sl, pp, 0.012); }
      }
      for (const sg of [-1, 1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.02), M.black); const pp = sf.front(sg * 0.7, 0.32); if (pp) onS(v, pp, 0.003); }
      const lip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.025, 0.12), M.carbon); const lp = sf.front(0, 0.22); if (lp) { lip.position.set(0, 0.2, lp.z - 0.02); car.body.add(lp && lip); }
      // hood power bulge lines
      for (const sg of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.006, 0.9), M.black); const tp = sf.top(sg * 0.3, 1.5); if (tp) { onS(l, tp, 0.0); } }
      // side gills + trunk lip spoiler
      for (const sg of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.07, 0.2), M.black); const sp = sf.side(1.0, 0.62, sg); if (sp) onS(a, sp, 0.002); }
      bx(1.18, 0.035, 0.12, M.carbon, 0, 1.075, -2.2);
      bx(1.5, 0.05, 0.3, M.carbon, 0, 0.32, -2.3);
    },
  },
];

// ---------- extra cars: stretched / retuned variants of the base bodies ----------
function variantCar(base, o) {
  const sz = o.sz || 1, sy = o.sy || 1, sw = o.sw || 1, W2 = f => z => f(z / sz);
  const cab = Object.assign({}, base.cab, { zA: base.cab.zA * sz, zB: base.cab.zB * sz, hr: z => base.cab.hr(z / sz) * sy, wc: z => base.cab.wc(z / sz) * sw });
  const S = Object.assign({}, base, {
    id: o.id, name: o.name, tag: o.tag, zMin: base.zMin * sz, zMax: base.zMax * sz, wbHalf: base.wbHalf * sz,
    y0: z => base.y0(z / sz), y1: z => base.y1(z / sz) * sy, w: z => base.w(z / sz) * sw, cab,
    trim: (z, sn) => base.trim(z / sz, sn), paints: o.paints, phys: Object.assign({}, base.phys, o.phys),
    caliper: o.caliper != null ? o.caliper : base.caliper,
    details(car, S2) {
      const sf = car.sf, bx = car.bx;
      det_common(car, S2, { plateY: 0.28, plateYR: base.zMin < -2.4 ? 0.5 : 0.45, exhausts: o.exhausts || [{ x: -0.5, y: 0.4, r: 0.05 }, { x: 0.5, y: 0.4, r: 0.05 }],
        tails: o.tails || [{ x: -0.6, y: 0.82, w: 0.5, h: 0.07, rot: 0.08 }, { x: 0.6, y: 0.82, w: 0.5, h: 0.07, rot: -0.08 }],
        heads: o.heads || [{ x: -0.66, y: 0.62, w: 0.4, h: 0.06, rot: 0.1 }, { x: 0.66, y: 0.62, w: 0.4, h: 0.06, rot: -0.1 }] });
      const zr = S.zMin + 0.2, yw = S.y1(zr) + (o.wing || 0.12);
      if (o.wing !== 0) { bx(1.55, 0.03, 0.36, M.carbon, 0, yw, zr - 0.05).rotation.x = -0.07; for (const sg of [-1, 1]) bx(0.04, o.wing || 0.12, 0.18, M.carbon, sg * 0.55, yw - (o.wing || 0.12) / 2, zr); }
      for (const sg of [-1, 1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.02), M.black); const pp = sf.front(sg * 0.6, 0.34); if (pp) car.onSurf(v, pp, 0.003); }
      bx(1.4, 0.04, 0.26, M.carbon, 0, 0.3, S.zMin - 0.05);
    },
  });
  return S;
}
CAR_SPECS.push(
  variantCar(CAR_SPECS[2], { id: 'drift', name: 'Kaze Drift S', tag: '2.0L I4 turbo  |  RWD  |  310 hp  |  light and tail-happy', sz: 0.9, sy: 0.95, sw: 0.97, wing: 0.2,
    paints: [{ n: 'Pearl White', c: 0xe8eaee }, { n: 'Midnight Purple', c: 0x3a1566 }, { n: 'Acid Green', c: 0x7dd321 }, { n: 'Sunrise Orange', c: 0xff7a1a }],
    phys: { mass: 1240, kw: 230, tq: 420, redline: 7600, awd: false, mu: 1.32, topKmh: 255, g1: 60, gears: 6, cyl: 2, wf: 0.54, down: 0.2 }, caliper: 0xffd000 }),
  variantCar(CAR_SPECS[2], { id: 'muscle', name: 'Stallion GT V8', tag: '6.2L V8  |  RWD  |  650 hp  |  raw muscle', sz: 1.07, sy: 1.0, sw: 1.04, wing: 0.0,
    paints: [{ n: 'Highway Blue', c: 0x1b4fd0 }, { n: 'Race Red', c: 0xd0161a }, { n: 'Daytona Black', c: 0x0c0c0e }, { n: 'Bumblebee', c: 0xffc400 }],
    phys: { mass: 1830, kw: 480, tq: 880, redline: 6600, awd: false, turbo: 0, cyl: 4, mu: 1.36, topKmh: 320, g1: 74, gears: 6, down: 0.4, brake: 1.3 }, caliper: 0xd0141c }),
  variantCar(CAR_SPECS[1], { id: 'vortex', name: 'Vortex Zero', tag: 'Twin-motor hybrid  |  AWD  |  920 hp  |  ferocious launch', sz: 0.94, sy: 0.93, sw: 1.02, wing: 0.16,
    paints: [{ n: 'Plasma Cyan', c: 0x00bcd4 }, { n: 'Magma', c: 0xe0341a }, { n: 'Titanium', c: 0x8a8f98 }, { n: 'Violet Flux', c: 0x7a30e0 }],
    phys: { mass: 1650, kw: 686, tq: 1100, redline: 9000, turbo: 1, cyl: 4, mu: 1.72, topKmh: 360, g1: 90, gears: 8, down: 2.0, brake: 1.65 }, caliper: 0x00e5ff }),
  variantCar(CAR_SPECS[0], { id: 'phantom', name: 'Phantom Hyper GT', tag: '8.0L W16  |  AWD  |  1,600 hp  |  long-legged top speed', sz: 1.03, sy: 0.96, sw: 1.0, wing: 0.14,
    paints: [{ n: 'Stealth Black', c: 0x0a0a0c }, { n: 'Gold Dust', c: 0xc9a34a }, { n: 'Ghost Silver', c: 0xb5b9c2 }, { n: 'Crimson', c: 0x8a0c1e }],
    phys: { mass: 2020, kw: 1230, tq: 1650, topKmh: 440, g1: 80, down: 1.6 }, caliper: 0xffb000 })
);
CAR_SPECS.push(Object.assign(
  variantCar(CAR_SPECS[1], { id: 'volt', name: 'Volt 07 Skimmer', tag: 'Quad repulsor  |  twin ion jets  |  hovers', sz: 1.0, sy: 1.0, sw: 1.0, wing: 0.0,
    paints: [{ n: 'Taxi Yellow', c: 0xe8a80c }, { n: 'Signal Red', c: 0xb51d14 }, { n: 'Reef Teal', c: 0x11807a }, { n: 'Bone White', c: 0xd8d6cc }],
    phys: { mass: 1500, kw: 700, tq: 1100, mu: 1.6, topKmh: 340, g1: 84, gears: 7, down: 1.4 }, caliper: 0x00e5ff }),
  { hover: true }));
