// From the menu: press RACE, then switch cameras and respawn, reporting the worst frames of each step
// and when Passo Sera's late art arrives.
// CAPTURE_RETINA=1 CAPTURE_PROBE=tools/bench-transitions.js tools/capture-frame.sh /tmp/x.png 'map=passosera' ready
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 400 && !(window.__g?.cur()?.ready && document.getElementById('loading').classList.contains('hide')); i++) await sleep(100);
  const menuAt = Math.round(performance.now());
  await sleep(+new URLSearchParams(location.search).get('dwell') || 300);
  let times = [], last;
  const tick = now => { if (last !== undefined) times.push(now - last); last = now; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const art = () => { if (!W.map.passo) return true; let trees = false, houses = false; scene.traverse(o => { if (o.userData.stradaWoods) trees = true; if (o.material?.customProgramCacheKey?.() === 'strada-village') houses = true; }); return trees && houses; };
  const step = async (name, act, ms) => {
    await sleep(100); times = []; const t0 = performance.now();
    act();
    await sleep(ms);
    const sorted = [...times].sort((a, b) => b - a);
    out[name] = { worst: sorted.slice(0, 3).map(Math.round), over50: times.filter(t => t > 50).length };
    return t0;
  };
  const out = { menuReadyMs: menuAt, artAtRacePress: art() };
  const key = code => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  let began, artMs = null;
  const watch = setInterval(() => { if (began && artMs === null && art()) artMs = Math.round(performance.now() - began); }, 100);
  await step('race', () => { began = performance.now(); document.getElementById('btnDrive').click(); }, 5000);
  out.artMsAfterRace = artMs;
  for (const name of ['camHood', 'camChase', 'camFar', 'camCockpit']) await step(name, () => key('KeyV'), 1200);
  await step('respawn', () => key('KeyR'), 1500);
  await step('pauseResume', () => { setPause(true); setPause(false); }, 800);
  clearInterval(watch);
  return { ready: true, state, ...out };
})()
