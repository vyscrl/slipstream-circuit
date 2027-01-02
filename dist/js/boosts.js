'use strict';
// ---------- every map: sculpted highway timing gantries (boost pads & speed cameras) ----------
let boostList = null;
function boostPlan() {
  if (boostList) return boostList;
  const L = W.L, list = [];
  // keep off the bridge span and out from under Tokyo's expressway overpasses (every 260 m from 190)
  const blocked = s => goldenGate(s, 30) || (W.map.city === 'tokyo' && Math.abs((s - 190) - Math.round((s - 190) / 260) * 260) < 26);
  const spot = s => { let at = s % L; for (let k = 0; k < 20 && blocked(at); k++) at = (at + 40) % L; return at; };
  // the run starts at 40 m: the first gate stays a distant landmark, not part of the opening view
  for (let i = 0; i < 6; i++) list.push({ kind: 'boost', s: spot(430 + i * L / 6), i });
  for (let i = 0; i < 3; i++) list.push({ kind: 'cam', s: spot(430 + L / 12 + i * L / 3), i });
  return (boostList = list);
}
// road distances other set pieces should keep clear of
function boostSites() { return boostPlan().map(p => p.s); }

defineDistrict('*', api => {
  const flat = (r, g, b) => new THREE.Color(r, g, b);
  const box = (list, w, h, d, x, y, z = 0, rz = 0, rx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    list.push(g.translate(x, y, z));
  };
  const cyl = (list, rt, rb, h, x, y, z = 0, seg = 10, rx = 0) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    if (rx) g.rotateX(rx);
    list.push(g.translate(x, y, z));
  };

  // LED matrix overhead signboards: crisp dot-pitch grid inside anodized louver backing
  const matrixSign = (text, sub, fg, accent) => canvasTex(512, 112, (x, w, h) => {
    x.fillStyle = '#080b0e'; x.fillRect(0, 0, w, h);
    const grd = x.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#0d1216'); grd.addColorStop(1, '#06080b');
    x.fillStyle = grd; x.fillRect(6, 6, w - 12, h - 12);
    x.fillStyle = accent; x.fillRect(10, 10, w - 20, 4); x.fillRect(10, h - 14, w - 20, 4);
    for (const sx of [16, w - 22]) { x.fillRect(sx, 20, 6, h - 40); }
    // Render crisp condensed highway telemetry typography
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 48px ui-monospace, "SF Mono", Menlo, monospace';
    x.fillText(text, w / 2, 49, w - 64);
    x.fillStyle = 'rgba(220,232,240,0.72)';
    x.font = '600 17px ui-monospace, "SF Mono", Menlo, monospace';
    x.fillText(sub, w / 2, 83, w - 72);
    // Overlay subtle physical LED pixel mask so boards read as real dot-matrix displays
    x.fillStyle = 'rgba(4,6,8,0.42)';
    for (let y = 0; y < h; y += 4) x.fillRect(0, y, w, 1);
    for (let px = 0; px < w; px += 4) x.fillRect(px, 0, 1, h);
  }, { repeat: false, aniso: 8 });

  // Scanned concrete + weathered steel materials (reusing already-loaded PHOTO scans)
  const metalNor = photoTex('metal', 'nor', 2), metalRgh = photoTex('metal', 'rough', 2);
  const frameMat = new THREE.MeshStandardMaterial({
    color: C(0x3a424c), roughness: 0.72, metalness: 0.78,
    normalMap: metalNor, normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: metalRgh, envMapIntensity: 0.9,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: C(0x181c22), roughness: 0.42, metalness: 0.65, envMapIntensity: 0.9,
  });
  const plinthMat = photoMat('concrete', { color: C(0xb4b0a8), roughness: 0.92, envMapIntensity: 0.4 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: C(0x0c141c), roughness: 0.04, metalness: 0.2, clearcoat: 1, envMapIntensity: 2.0,
  });
  const additive = o => new THREE.MeshBasicMaterial(Object.assign({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  }, o));

  // ---- concrete foundation plinths + flanged steel H-column helper ----
  const addPlinth = (plinths, steel, x) => {
    box(plinths, 1.35, 0.52, 1.55, x, 0.26);
    box(plinths, 1.12, 0.22, 1.32, x, 0.63);
    box(steel, 0.88, 0.08, 0.98, x, 0.78); // base plate
    for (const bx of [-0.32, 0.32]) for (const bz of [-0.36, 0.36]) cyl(steel, 0.035, 0.035, 0.14, x + bx, 0.85, bz, 6);
  };
  const addHCol = (steel, x, h) => {
    const cy = 0.8 + (h - 0.8) / 2, len = h - 0.8;
    box(steel, 0.12, len, 0.62, x, cy);          // web
    box(steel, 0.48, len, 0.09, x, cy, 0.31);    // front flange
    box(steel, 0.48, len, 0.09, x, cy, -0.31);   // rear flange
    for (let y = 2.4; y < h - 0.6; y += 2.2) box(steel, 0.44, 0.07, 0.58, x, y); // stiffener ribs
  };

  // ---- boost gate: galvanized highway space-frame gantry with telemetry matrix board ----
  const bPlinth = [], bSteel = [], bDark = [], bGlow = [];
  for (const f of [-1, 1]) {
    addPlinth(bPlinth, bSteel, f * 12.8);
    addHCol(bSteel, f * 12.8, 10.75);
    box(bSteel, 1.15, 0.22, 0.85, f * 12.4, 8.5, 0, f * 0.45); // knee brace
    box(bDark, 0.22, 0.24, 0.32, f * 12.52, 8.5, -0.45);       // beacon mount
    box(bGlow, 0.09, 2.2, 0.07, f * 12.5, 5.2, -0.38);         // subtle vertical clearance marker
  }
  // Upper/lower chords + front/rear diagonals + service catwalk
  for (const y of [8.55, 10.55]) for (const z of [-0.42, 0.42]) box(bSteel, 26.2, 0.2, 0.2, 0, y, z);
  for (let x = -12; x <= 12; x += 2.4) {
    const tilt = ((x / 2.4) % 2) ? 0.58 : -0.58;
    for (const z of [-0.42, 0.42]) box(bSteel, 0.11, 2.38, 0.11, x, 9.55, z, tilt);
    box(bSteel, 0.11, 0.11, 0.92, x, 8.55, 0);
    box(bSteel, 0.11, 0.11, 0.92, x, 10.55, 0);
  }
  box(bDark, 25.0, 0.08, 0.95, 0, 8.48, 0.05); // grating catwalk deck
  // Sign housing bezel + rear brackets + subtle downlights
  box(bDark, 8.35, 1.9, 0.42, 0, 9.55, -0.62);
  box(bSteel, 8.5, 0.12, 0.5, 0, 10.52, -0.62);
  box(bSteel, 8.5, 0.12, 0.5, 0, 8.58, -0.62);
  for (const lx of [-3.2, 0, 3.2]) { box(bDark, 0.36, 0.14, 0.48, lx, 10.72, -0.78); box(bGlow, 0.28, 0.05, 0.08, lx, 10.65, -0.96); }
  // Overhead lane status markers (compact telemetry beacons, no chunky neon bars)
  for (const lane of LANES) {
    box(bDark, 0.95, 0.48, 0.32, lane, 8.2, -0.56);
    box(bGlow, 0.72, 0.1, 0.06, lane, 8.2, -0.73);
  }
  const boostPlinth = mergeGeos(bPlinth), boostSteel = mergeGeos(bSteel), boostDark = mergeGeos(bDark), boostGlow = mergeGeos(bGlow);
  const boostGlowMat = new THREE.MeshBasicMaterial({ color: flat(0.28, 1.85, 1.05) });
  const boostSign = new THREE.MeshBasicMaterial({ map: matrixSign('NITRO REFILL', 'SECTOR TELEMETRY  ·  FULL CHARGE', '#5effb8', '#2fd48c'), color: flat(1.25, 1.25, 1.25) });

  // Recessed inductive road strips: feathered subtle chevrons aligned to lanes
  const chev = canvasTex(512, 128, x => {
    x.clearRect(0, 0, 512, 128);
    for (const lane of LANES) {
      const c = (lane / 14.4 + 0.5) * 512;
      x.fillStyle = 'rgba(20,30,28,0.45)'; x.fillRect(c - 28, 8, 56, 112);
      x.strokeStyle = 'rgba(130,255,200,0.95)'; x.lineWidth = 6; x.lineCap = 'square';
      x.beginPath();
      for (const y of [38, 72, 106]) { x.moveTo(c - 18, y); x.lineTo(c, y - 16); x.lineTo(c + 18, y); }
      x.stroke();
    }
  }, { repeat: false, aniso: 8 });
  const padMat = additive({ map: chev, color: flat(0.24, 1.0, 0.65), opacity: 0.42, fog: true, polygonOffset: true, polygonOffsetFactor: -4 });
  const pad = new THREE.PlaneGeometry(14.4, 3.6).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.06, 0);

  // ---- speed camera gantry: slim box-girder arch with realistic radar camera pods ----
  const cPlinth = [], cSteel = [], cDark = [], cLens = [], cGlow = [];
  for (const f of [-1, 1]) {
    addPlinth(cPlinth, cSteel, f * 12.9);
    addHCol(cSteel, f * 12.9, 9.45);
    box(cGlow, 0.07, 1.4, 0.06, f * 12.66, 7.2, -0.34);
  }
  box(cSteel, 26.4, 0.42, 0.54, 0, 9.3);
  box(cDark, 25.8, 0.14, 0.62, 0, 9.04);
  // Twin angled ANPR/radar enforcement pods per direction with weather hoods + recessed optics
  for (const x of [-4.2, -1.4, 1.4, 4.2]) {
    box(cSteel, 0.09, 0.44, 0.12, x, 8.85, -0.2);
    box(cDark, 0.56, 0.36, 0.78, x, 8.58, -0.45, 0, -0.14);
    box(cSteel, 0.62, 0.07, 0.92, x, 8.78, -0.52, 0, -0.14); // sun visor hood
    cyl(cDark, 0.11, 0.12, 0.18, x - 0.12, 8.56, -0.84, 12, Math.PI / 2 - 0.14);
    cyl(cLens, 0.085, 0.085, 0.05, x - 0.12, 8.54, -0.92, 12, Math.PI / 2 - 0.14);
    box(cGlow, 0.14, 0.11, 0.05, x + 0.14, 8.56, -0.84, 0, -0.14); // radar flash aperture
  }
  box(cDark, 6.2, 1.32, 0.34, 0, 10.12, -0.45);
  box(cSteel, 6.32, 0.09, 0.4, 0, 10.8, -0.45);
  box(cSteel, 6.32, 0.09, 0.4, 0, 9.44, -0.45);
  const camPlinth = mergeGeos(cPlinth), camSteel = mergeGeos(cSteel), camDark = mergeGeos(cDark), camLens = mergeGeos(cLens), camGlow = mergeGeos(cGlow);
  const camGlowMat = new THREE.MeshBasicMaterial({ color: flat(2.1, 1.15, 0.22) });
  const camSign = new THREE.MeshBasicMaterial({ map: matrixSign('SPEED TRAP', 'AUTOMATED RADAR  ·  MAX RECORDED', '#ffd25a', '#e09a24'), color: flat(1.2, 1.2, 1.2) });

  const boardGeo = (w, h, y, z) => new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(0, y, z);
  const boostBoard = boardGeo(7.9, 1.68, 9.55, -0.84), camBoard = boardGeo(5.9, 1.14, 10.12, -0.63);
  const plan = boostPlan();
  for (const site of plan) {
    const g = new THREE.Group(), q = posAt(site.s, 0), boost = site.kind === 'boost';
    g.position.set(q.x, 0, q.z); g.rotation.y = Math.atan2(q.tx, q.tz);
    if (boost) {
      const mPlinth = new THREE.Mesh(boostPlinth, plinthMat); mPlinth.receiveShadow = true;
      const mSteel = new THREE.Mesh(boostSteel, frameMat); mSteel.castShadow = mSteel.receiveShadow = true;
      g.add(mPlinth, mSteel, new THREE.Mesh(boostDark, trimMat), new THREE.Mesh(boostGlow, boostGlowMat), new THREE.Mesh(boostBoard, boostSign), new THREE.Mesh(pad, padMat));
    } else {
      const mPlinth = new THREE.Mesh(camPlinth, plinthMat); mPlinth.receiveShadow = true;
      const mSteel = new THREE.Mesh(camSteel, frameMat); mSteel.castShadow = mSteel.receiveShadow = true;
      g.add(mPlinth, mSteel, new THREE.Mesh(camDark, trimMat), new THREE.Mesh(camLens, lensMat), new THREE.Mesh(camGlow, camGlowMat), new THREE.Mesh(camBoard, camSign));
    }
    g.updateMatrixWorld(true);
    api.add(g, site.s);
    for (const f of [-1, 1]) { const p = posAt(site.s, f * 12.8); colliderAdd({ kind: 'circle', x: p.x, z: p.z, r: boost ? 0.45 : 0.25 }); }
  }

  // one subtle pass flash, soft on every edge
  const fade = canvasTex(256, 256, x => {
    x.scale(2, 2);
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }, { repeat: false });
  const flashMat = additive({ map: fade, color: flat(0.3, 1.0, 0.6), opacity: 0 });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(2 * WALK, 9).translate(0, 4.5, 0), flashMat);
  flash.visible = false; api.scene.add(flash);
  let glow = 0, prev = null;
  const wrapD = d => d - Math.round(d / W.L) * W.L;

  function passed(site, veh) {
    const q = posAt(site.s, 0);
    flash.position.set(q.x, 0, q.z); flash.rotation.y = Math.atan2(q.tx, q.tz);
    glow = 1;
    if (site.kind === 'boost') { veh.nitro = 1; flashMat.color.setRGB(0.28, 0.95, 0.58); toast('NITRO REFILLED'); return; }
    flashMat.color.setRGB(1.0, 0.93, 0.8);
    const mph = Math.round(veh.speed * MPH), key = `visceralCam:${W.map.id}:${site.i}`;
    let best = 0; try { best = +localStorage.getItem(key) || 0; } catch (e) {}
    if (mph > best) { try { localStorage.setItem(key, mph); } catch (e) {} }
    toast(`CAMERA ${site.i + 1}  ·  ${mph} MPH  ·  ${mph > best ? 'NEW BEST' : 'BEST ' + best}`);
  }

  api.tick((dt, time, ctx) => {
    padMat.opacity = 0.34 + 0.14 * Math.sin(time * 5.2);
    if (glow > 0) { glow = Math.max(0, glow - dt * 3.5); flashMat.opacity = glow * glow * 0.15; flash.visible = glow > 0; }
    if (!ctx.driving) return;
    const step = prev === null ? 0 : wrapD(ctx.s - prev);
    if (step > 0 && step < 30) for (let i = 0; i < plan.length; i++) { const d = wrapD(plan[i].s - prev); if (d > 0 && d <= step) passed(plan[i], ctx.veh); }
    prev = ctx.s;
  });
});
