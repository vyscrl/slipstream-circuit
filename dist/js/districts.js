'use strict';
// ---------- districts: what makes each map its own. Builders register by MAPS id; main.js builds and ticks them ----------
const DISTRICT = { builders: {}, items: [], ticks: [], far: 420 };
// several files may add to one map
function defineDistrict(id, build) { (DISTRICT.builders[id] || (DISTRICT.builders[id] = [])).push(build); }

function buildDistricts(scene) {
  const api = {
    scene, id: W.map.id, L: W.L,
    // show obj only while the camera is within DISTRICT.far of road distance s
    add(obj, s) { const q = posAt(s, 0); scene.add(obj); DISTRICT.items.push({ obj, x: q.x, z: q.z }); return obj; },
    // fn(dt, time, ctx) every frame; ctx = { camera, s, veh, driving, night }
    tick(fn) { DISTRICT.ticks.push(fn); },
  };
  const before = new Map();
  for (const [k, a] of W.grid) before.set(k, a.length);
  for (const build of [...(DISTRICT.builders['*'] || []), ...(DISTRICT.builders[W.map.id] || [])]) build(api);
  clearParked(before);
}

// parked cars are set down before any district exists: take away those a new column or pylon would stand in
function clearParked(before) {
  if (!CY.parked) return;
  const feet = [];
  for (const [k, a] of W.grid) for (let i = before.get(k) || 0; i < a.length; i++) feet.push(a[i]);
  CY.parked = CY.parked.filter(car => {
    const e = car.m.elements, n = Math.hypot(e[8], e[10]), fx = e[8] / n, fz = e[10] / n;
    const hit = feet.some(c => {
      const dx = c.x - car.x, dz = c.z - car.z;
      return Math.abs(dx * fx + dz * fz) < 2.2 + Math.max(c.r, 1.6) && Math.abs(dx * fz - dz * fx) < 0.95 + Math.max(c.r, 0.9);
    });
    if (hit) for (const a of W.grid.values()) for (let i = a.length - 1; i >= 0; i--) if (a[i].x === car.x && a[i].z === car.z) a.splice(i, 1);
    return !hit;
  });
}

let districtTime = 0;
const districtCtx = { camera: null, s: 0, veh: null, driving: false, night: 0 }; // reused, so a frame allocates nothing
function updateDistricts(dt, camera, s, veh, driving) {
  districtTime += dt;
  const { x, z } = camera.position, far = DISTRICT.far * DISTRICT.far;
  for (const it of DISTRICT.items) it.obj.visible = (it.x - x) ** 2 + (it.z - z) ** 2 < far;
  districtCtx.camera = camera; districtCtx.s = s; districtCtx.veh = veh; districtCtx.driving = driving; districtCtx.night = W.night;
  for (const fn of DISTRICT.ticks) fn(dt, districtTime, districtCtx);
}
