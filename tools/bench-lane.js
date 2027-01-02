// Sustained driving benchmark: the car follows its lane at speed for BENCH_S seconds and every frame is timed.
// CAPTURE_RETINA=1 CAPTURE_PROBE=tools/bench-lane.js tools/capture-frame.sh /tmp/x.png 'map=nyc&auto&view=0&car=43&secs=40' ready
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 300 && !(state === 'drive' && document.getElementById('loading').classList.contains('hide')); i++) await sleep(100);
  await sleep(5000); // warm: late models, textures and the adaptive scaler
  const Q = new URLSearchParams(location.search), secs = +Q.get('secs') || 40;
  // hold the lane at a fixed 40 m/s, so every build is measured over the same road
  shotAuto = false;
  let s = +Q.get('from') || 100, last;
  const times = [], ratios = [];
  const drive = simFrame;
  simFrame = dt => { drive(dt); s = (s + 40 * dt) % W.L; const p = spawnPose(s, 1.8); veh.x = p.x; veh.z = p.z; veh.yaw = p.yaw; veh.ry = p.yaw; veh.vf = 40; veh.vl = 0; roadHint = -1; };
  { const p = spawnPose(s, 1.8); veh.reset(p.x, p.z, p.yaw); camState.yaw = p.yaw; }
  await sleep(1500);
  await new Promise(done => {
    const began = performance.now();
    const tick = now => { if (last !== undefined) { times.push(now - last); ratios.push(pr); } last = now; now - began < secs * 1000 ? requestAnimationFrame(tick) : done(); };
    requestAnimationFrame(tick);
  });
  const sorted = [...times].sort((a, b) => a - b), at = p => +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))].toFixed(1);
  const total = times.reduce((a, b) => a + b);
  return { ready: true, map: W.map.id, view: camMode, seconds: +(total / 1000).toFixed(1), frames: times.length, avgFps: +(1000 * times.length / total).toFixed(1),
    p50: at(0.5), p95: at(0.95), p99: at(0.99), over18ms: +(100 * times.filter(t => t > 18).length / times.length).toFixed(1) + '%', hitches50ms: times.filter(t => t > 50).length,
    canvas: canvas.width + 'x' + canvas.height, css: innerWidth + 'x' + innerHeight, ratioStart: +ratios[0].toFixed(2), ratioEnd: +ratios[ratios.length - 1].toFixed(2), quality: OPT.quality };
})()
