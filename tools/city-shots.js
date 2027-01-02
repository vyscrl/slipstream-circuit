// Candidate pictures for dist/routes/<id>.jpg: six landmark views of one map, as data URLs in the report (shots[], plus a numbered sheet).
// CAPTURE_PROBE=tools/city-shots.js tools/capture-frame.sh /tmp/x.png 'map=nyc&auto&view=2&car=43' ready
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 300 && !(state === 'drive' && cur.ready !== false && document.getElementById('loading').classList.contains('hide')); i++) await sleep(100);
  await sleep(1500);
  shotAuto = false; veh.vf = 0;
  document.head.insertAdjacentHTML('beforeend', '<style>body>*:not(#c){display:none!important}</style>');
  // tallest landmarks first
  const marks = PLACES.groups.map(p => { const b = new THREE.Box3().setFromObject(p.g); return { x: p.x, z: p.z, h: b.max.y }; })
    .filter(m => isFinite(m.h) && m.h > 8).sort((a, b) => b.h - a.h);
  const cands = [];
  for (const m of marks) {
    if (cands.length >= 6) break;
    if (cands.some(c => c.m && Math.hypot(c.m.x - m.x, c.m.z - m.z) < 90)) continue;
    let best = null;
    const ideal = clamp(m.h * 1.3, 70, 220);
    for (let s = 0; s < W.L; s += 10) {
      const q = posAt(s, 2.5), dx = m.x - q.x, dz = m.z - q.z, d = Math.hypot(dx, dz), facing = (dx * q.tx + dz * q.tz) / (d || 1);
      if (d < 45 || d > 320 || facing < 0.8) continue;
      const score = facing * 2 - Math.abs(d - ideal) / ideal;
      if (!best || score > best.score) best = { s, score };
    }
    if (best) cands.push({ s: best.s, m });
  }
  for (let k = 0; cands.length < 6; k++) cands.push({ s: W.L * (k + 0.5) / 6 });
  let C_ = null;
  updateCamera = () => {
    driven = 0; adaptT = adaptSum = 0;
    const q = posAt(C_.s, 2.5);
    const high = C_.m ? clamp(C_.m.h * 0.04, 3.2, 7) : 4.5;
    camera.position.set(q.x, high, q.z);
    if (C_.m) camera.lookAt(C_.m.x, Math.min(C_.m.h * 0.42, 60), C_.m.z);
    else { const a = posAt(C_.s + 60, 0); camera.lookAt(a.x, 5, a.z); }
    camera.fov = 58; camera.near = 0.2; camera.updateProjectionMatrix();
    cur.root.position.y = -500;
  };
  pr = 2; resize();
  const sheet = document.createElement('canvas'); sheet.width = 1280; sheet.height = 1080;
  const ctx = sheet.getContext('2d'), out = document.createElement('canvas'); out.width = 1280; out.height = 720;
  const shots = [];
  for (let i = 0; i < 6; i++) {
    C_ = cands[i];
    const p = spawnPose(Math.max(0, C_.s - 4), 2.5); veh.reset(p.x, p.z, p.yaw); veh.vf = 0; roadHint = -1;
    await sleep(3200);
    pr = 2; resize();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
      out.getContext('2d').drawImage(canvas, 0, 0, 1280, 720); r();
    })));
    shots.push(out.toDataURL('image/jpeg', 0.82));
    ctx.drawImage(out, (i % 2) * 640, Math.floor(i / 2) * 360, 640, 360);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif'; ctx.fillText(String(i), (i % 2) * 640 + 12, Math.floor(i / 2) * 360 + 36);
  }
  return { ready: true, sheet: sheet.toDataURL('image/jpeg', 0.85), shots };
})()
