'use strict';
// ---------- every map: boost gates that refill nitro, and speed-camera arches that keep your best. No score involved ----------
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
  const box = (list, w, h, d, x, y, z = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); list.push(g.translate(x, y, z)); };
  const label = (text, fg) => canvasTex(512, 96, x => { x.fillStyle = '#04100c'; x.fillRect(0, 0, 512, 96); x.fillStyle = fg; x.font = 'italic 900 62px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 52, 490); x.fillRect(0, 0, 512, 6); x.fillRect(0, 90, 512, 6); }, { repeat: false });
  const frame = new THREE.MeshStandardMaterial({ color: C(0x2b333d), roughness: 0.35, metalness: 0.75 });
  const additive = o => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }, o));

  // ---- boost gate: structure from 8.4 m up, pylons behind the pavement line, only light below ----
  const gSolid = [], gGlow = [];
  for (const f of [-1, 1]) {
    box(gSolid, 0.55, 10.2, 0.7, f * 12.8, 5.1); box(gSolid, 1.3, 0.4, 1.3, f * 12.8, 0.2);
    box(gGlow, 0.12, 9.6, 0.12, f * 12.45, 5.0, -0.38);
  }
  box(gSolid, 26.2, 0.35, 0.8, 0, 8.6); box(gSolid, 26.2, 0.35, 0.8, 0, 10.6);
  for (let x = -12; x <= 12; x += 2.4) box(gSolid, 0.16, 2.3, 0.16, x, 9.6, 0, (x / 2.4) % 2 ? 0.55 : -0.55);
  box(gGlow, 25.4, 0.14, 0.12, 0, 8.4, -0.42); box(gGlow, 25.4, 0.14, 0.12, 0, 10.8, -0.42);
  for (const x of [-7.5, -5.5, 5.5, 7.5]) for (const f of [-1, 1]) box(gGlow, 1.35, 0.26, 0.1, x + 0.0, 9.6 + f * 0.42, -0.46, f * (x < 0 ? -0.7 : 0.7));
  const boostSolid = mergeGeos(gSolid), boostGlow = mergeGeos(gGlow);
  const boostGlowMat = new THREE.MeshBasicMaterial({ color: flat(0.25, 2.3, 1.0) });
  const boostSign = new THREE.MeshBasicMaterial({ map: label('NITRO BOOST', '#66ffb4'), color: flat(1.35, 1.35, 1.35) });
  // one short chevron strip per lane: enough to read as a boost pad without painting the whole road
  const chev = canvasTex(512, 128, x => {
    x.strokeStyle = '#fff'; x.lineWidth = 8; x.beginPath();
    for (const lane of LANES) { const c = (lane / 14.4 + 0.5) * 512; for (const y of [34, 70, 106]) { x.moveTo(c - 20, y); x.lineTo(c, y - 20); x.lineTo(c + 20, y); } }
    x.stroke();
  }, { repeat: false });
  const padMat = additive({ map: chev, color: flat(0.2, 1.1, 0.6), opacity: 0.5, fog: true, polygonOffset: true, polygonOffsetFactor: -4 });
  const pad = new THREE.PlaneGeometry(14.4, 4.2).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.07, 0);

  // ---- speed camera: a slim arch with two camera heads ----
  const cSolid = [], cGlow = [];
  for (const f of [-1, 1]) { box(cSolid, 0.34, 9.4, 0.34, f * 12.9, 4.7); box(cGlow, 0.08, 1.6, 0.08, f * 12.68, 7.2, -0.2); }
  box(cSolid, 26, 0.3, 0.34, 0, 9.3);
  for (const x of [-3.6, 3.6]) { box(cSolid, 0.9, 0.55, 1.1, x, 8.85); box(cGlow, 0.34, 0.26, 0.08, x, 8.85, -0.6); box(cSolid, 0.14, 0.4, 0.14, x, 9.2); }
  box(cGlow, 25.6, 0.07, 0.08, 0, 9.48, -0.2);
  const camSolid = mergeGeos(cSolid), camGlow = mergeGeos(cGlow);
  const camGlowMat = new THREE.MeshBasicMaterial({ color: flat(2.4, 1.25, 0.15) });
  const camSign = new THREE.MeshBasicMaterial({ map: label('SPEED CHECK', '#ffcf4a'), color: flat(1.25, 1.25, 1.25) });

  const boardGeo = (w, h, y) => new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(0, y, -0.47);
  const boostBoard = boardGeo(8, 1.5, 9.6), camBoard = boardGeo(5.6, 1.05, 10.05);
  const plan = boostPlan();
  for (const site of plan) {
    const g = new THREE.Group(), q = posAt(site.s, 0), boost = site.kind === 'boost';
    g.position.set(q.x, 0, q.z); g.rotation.y = Math.atan2(q.tx, q.tz);
    g.add(new THREE.Mesh(boost ? boostSolid : camSolid, frame), new THREE.Mesh(boost ? boostGlow : camGlow, boost ? boostGlowMat : camGlowMat), new THREE.Mesh(boost ? boostBoard : camBoard, boost ? boostSign : camSign));
    if (boost) g.add(new THREE.Mesh(pad, padMat));
    g.updateMatrixWorld(true);
    api.add(g, site.s);
    for (const f of [-1, 1]) { const p = posAt(site.s, f * 12.8); colliderAdd({ kind: 'circle', x: p.x, z: p.z, r: boost ? 0.45 : 0.25 }); }
  }

  // one flash sheet, moved to whichever arch was just passed; it stays in the scene so its shader is warm
  // soft on every edge: a plain plane reads as a hard green pane hung across the street
  const fade = canvasTex(128, 128, x => {
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); // black before it reaches any edge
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
    if (site.kind === 'boost') { veh.nitro = 1; flashMat.color.setRGB(0.3, 1.0, 0.6); toast('NITRO REFILLED'); return; }
    flashMat.color.setRGB(1.0, 0.95, 0.85);
    const mph = Math.round(veh.speed * MPH), key = `visceralCam:${W.map.id}:${site.i}`;
    let best = 0; try { best = +localStorage.getItem(key) || 0; } catch (e) {}
    if (mph > best) { try { localStorage.setItem(key, mph); } catch (e) {} }
    toast(`CAMERA ${site.i + 1}  ·  ${mph} MPH  ·  ${mph > best ? 'NEW BEST' : 'BEST ' + best}`);
  }

  api.tick((dt, time, ctx) => {
    padMat.opacity = 0.38 + 0.2 * Math.sin(time * 6);
    if (glow > 0) { glow = Math.max(0, glow - dt * 3.2); flashMat.opacity = glow * glow * 0.24; flash.visible = glow > 0; }
    if (!ctx.driving) return;
    const step = prev === null ? 0 : wrapD(ctx.s - prev);
    // respawns and restarts jump; only ordinary forward travel counts as passing under an arch
    if (step > 0 && step < 30) for (let i = 0; i < plan.length; i++) { const d = wrapD(plan[i].s - prev); if (d > 0 && d <= step) passed(plan[i], ctx.veh); }
    prev = ctx.s;
  });
});
