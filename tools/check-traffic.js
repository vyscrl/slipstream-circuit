// Evaluated in an isolated capture-frame.sh page: drive the traffic model for ten simulated minutes.
// A wall is all four lanes taken side by side; a simple driver that only looks ahead should still get through, but not for free.
// CAPTURE_PROBE=tools/check-traffic.js tools/capture-frame.sh /tmp/t.png 'auto&map=nyc' ready
(async () => {
  await new Promise(resolve => setTimeout(resolve, 600));
  paused = true;
  const out = {};
  for (const [name, n] of [['medium', 70], ['heavy', 95], ['rushHour', 108]]) {
    const t = new Traffic(); t.setDensity(n);
    const dt = 1 / 30, speed = 52;
    let ps = 40, lat = 1.8, target = 1.8, hits = 0, cool = 0, wallSamples = 0, samples = 0, longest = 0, run = 0, changes = 0;
    for (let k = 0; k < 600 / dt; k++) {
      ps = (ps + speed * dt) % W.L;
      t.update(dt, { lat, v: speed }, ps);
      const clear = l => Math.min(200, ...t.cars.filter(c => !c.out && c.crash <= 0 && Math.abs(c.lat - LANES[l]) < 2.2 && wrapS(c.s - ps) > -3).map(c => wrapS(c.s - ps) - c.type.len / 2 - 2.3));
      if (k % 6 === 0) { // look left and right, one lane at a time
        const here = LANES.reduce((b, v, i) => (Math.abs(v - target) < Math.abs(LANES[b] - target) ? i : b), 0);
        if (clear(here) < 55) { const best = [here - 1, here + 1].filter(l => l >= 0 && l < 4).reduce((b, l) => (clear(l) > clear(b) ? l : b), here); if (best !== here) { target = LANES[best]; changes++; } }
      }
      lat += clamp(target - lat, -9 * dt, 9 * dt);
      cool -= dt;
      for (const c of t.cars) if (!c.out && c.crash <= 0 && cool <= 0 && Math.abs(wrapS(c.s - ps)) < c.type.len / 2 + 2.2 && Math.abs(c.lat - lat) < c.type.wid / 2 + 0.9) { hits++; cool = 2; }
      if (k % 15 === 0) {
        samples++;
        let wall = false;
        for (let d = 0; d < 250 && !wall; d += 3) wall = [0, 1, 2, 3].every(l => t.cars.some(c => !c.out && c.crash <= 0 && c.lane === l && Math.abs(wrapS(c.s - ps - d)) < c.type.len / 2 + 2.4));
        if (wall) { wallSamples++; run += 0.5; longest = Math.max(longest, run); } else run = 0;
      }
    }
    const km = speed * 600 / 1000;
    out[name] = { cars: t.cars.filter(c => !c.out).length, wallPercent: +(100 * wallSamples / samples).toFixed(1), longestWallSeconds: longest, hitsPerKm: +(hits / km).toFixed(2), laneChangesPerKm: +(changes / km).toFixed(1) };
  }
  return { ready: true, ...out };
})();
