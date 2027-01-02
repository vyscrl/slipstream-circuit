// Rendered-frame benchmark of a real drive. Normal entry (?go=1, warmed), throttle held, gentle steering.
// CAPTURE_PROBE=tools/bench-drive.js CAPTURE_SIZE=1470,820 CAPTURE_SCALE=2 tools/capture-frame.sh out.png 'go=1&map=nyc&view=0&car=0' ready
new Promise(async resolve => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), seconds = +(new URLSearchParams(location.search).get('secs') || 30);
  const t0 = performance.now();
  while (!(window.__g && state === 'drive' && cur.ready && !warming)) { if (performance.now() - t0 > 60000) return resolve({ ready: false, state }); await wait(100); }
  const loadMs = Math.round(performance.now() - t0);
  const times = []; const draw = post.render.bind(post);
  post.render = (...a) => { draw(...a); times.push(performance.now()); };
  keys.KeyW = true;
  const steer = setInterval(() => { const s = Math.sin(performance.now() / 1700); keys.KeyA = s < -0.55; keys.KeyD = s > 0.55; }, 100);
  await wait(4000); times.length = 0; // settle: late uploads belong to the transition figure
  await wait(seconds * 1000);
  clearInterval(steer);
  const d = times.slice(1).map((t, i) => t - times[i]), s = [...d].sort((a, b) => a - b), q = p => +s[Math.min(s.length - 1, p * s.length | 0)].toFixed(1);
  const c = renderer.domElement;
  resolve({ ready: true, loadMs, secs: +((times[times.length - 1] - times[0]) / 1000).toFixed(1), frames: d.length, fps: +(1000 * d.length / d.reduce((a, b) => a + b, 0)).toFixed(1),
    p50: q(0.5), p95: q(0.95), p99: q(0.99), missed: d.filter(x => x > 18.5).length, hitches50: d.filter(x => x > 50).length,
    out: c.width + 'x' + c.height, pr: +renderer.getPixelRatio().toFixed(2), quality: OPT.quality, map: W.map.id, view: camMode });
})
