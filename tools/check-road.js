// Evaluated in an isolated capture-frame.sh page: is anything solid or visible inside the driving lanes?
// CAPTURE_PROBE=tools/check-road.js tools/capture-frame.sh /tmp/road.png 'auto&map=tokyo' ready
(async () => {
  await new Promise(resolve => setTimeout(resolve, 600));
  paused = true;
  const solid = [], q = {};
  for (const list of W.grid.values()) for (const c of list) {
    roadQuery(c.x, c.z, -1, q);
    const reach = c.kind === 'box' ? Math.min(c.hw, c.hd) : c.r;
    if (Math.abs(q.lat) - reach < ROAD_HALF) solid.push(Math.round(q.s));
  }
  // rays run along the lanes at bumper and windscreen height against all static scenery
  const skip = new Set([cur.root, W.ground, W.sky.mesh, fx.mesh, skids.mesh, precip && precip.mesh, HEAD.beams, W.hills]);
  traffic.cars.length = 0;
  for (const f of [CY.moving, CY.road]) { f.begin(); f.end(); } // no vehicles, only scenery
  const targets = [];
  scene.traverse(o => {
    if (!o.isMesh || o.material.blending === THREE.AdditiveBlending || o.material.transparent) return;
    for (let p = o; p; p = p.parent) if (skip.has(p) || p === CY.road.shadows) return;
    if (CY.moving.types.some(set => set.includes(o)) || o === SC.bodies) return;
    targets.push(o);
  });
  for (const c of CY.chunks) { c.g.visible = true; for (const m of c.g.children) m.visible = true; }
  for (const p of PLACES.groups) p.g.visible = true;
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), seen = [];
  for (let s = 0; s < W.L; s += 8) for (const lat of [-6, -2, 2, 6]) for (const y of [0.6, 1.8, 3.5]) {
    const a = posAt(s, lat), b = posAt(s + 8, lat), from = V3(a.x, y, a.z), to = V3(b.x, y, b.z), d = to.sub(from), len = d.length();
    ray.set(from, d.normalize()); ray.far = len;
    const hit = ray.intersectObjects(targets, false)[0];
    if (hit) seen.push({ s: Math.round(s), lat, y, geo: hit.object.geometry.type, colour: hit.object.material.color && hit.object.material.color.getHexString() });
  }
  return { ready: true, map: W.map.id, lengthM: Math.round(W.L), targets: targets.length, collidersInLane: [...new Set(solid)].slice(0, 12), hits: seen.length, first: seen.slice(0, 12) };
})();
