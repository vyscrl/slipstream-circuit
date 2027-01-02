// Stops the car in its lane in several places and counts how often traffic sits inside the chase camera.
// Runs the simulation directly, so it is independent of frame rate.
// CAPTURE_PROBE=tools/check-camera-traffic.js tools/capture-frame.sh /tmp/x.png 'map=nyc&auto&view=2&car=43' ready
(async () => {
  for (let i = 0; i < 300 && !(state === 'drive' && document.getElementById('loading').classList.contains('hide')); i++) await new Promise(r => setTimeout(r, 100));
  paused = true;
  let samples = 0, inside = 0, places = 0, hit = 0, nearest = 99;
  const dt = 1 / 30;
  for (let n = 0; n < 24; n++) {
    const s = W.L * (n + 0.5) / 24, p = spawnPose(s, 1.8);
    veh.reset(p.x, p.z, p.yaw); veh.vf = 0;
    // what a respawn leaves: a clear patch, then traffic carries on
    for (const c of traffic.cars) { const d = wrapS(c.s - s); if (d > -30 && d < 45 && Math.abs(c.lat - 1.8) < 2) { c.s = (s + 50 + (c.s % 37)) % W.L; traffic.place(c); } }
    let bad = false;
    for (let i = 0; i < 20 / dt; i++) {
      traffic.update(dt, { lat: 1.8, v: 0 }, s);
      if (i % 15) continue;
      samples++;
      // chase camera: 6 m behind the car; is a vehicle in the lane covering that point?
      let covered = false;
      for (const c of traffic.cars) {
        if (c.out || Math.abs(c.lat - 1.8) > 1.6) continue;
        const d = wrapS(c.s - s), front = d + c.type.len / 2;
        if (d < 0) { nearest = Math.min(nearest, -front); if (front > -7.2 && d - c.type.len / 2 < -5.2) covered = true; }
      }
      if (covered) { inside++; bad = true; }
    }
    places++; if (bad) hit++;
  }
  return { ready: true, places, placesWithCameraCovered: hit, shareOfStoppedTime: Math.round(inside / samples * 100) + '%', closestNoseBehindCentre: Math.round(nearest * 10) / 10 };
})()
