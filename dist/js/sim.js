'use strict';
// ---------- arcade highway handling: the car rides the road and slides across it, after the original Squeeze ----------
const G = 9.81;
const MPH = 2.23694, GEARS = [0.19, 0.31, 0.44, 0.57, 0.71, 0.85, 1.0];
// every figure the car shows or drives with comes from its own power, weight, grip and top speed
function carPerf(spec) {
  const p = spec.phys, awd = /AWD/.test(spec.tag || ''), top = p.topKmh / 3.6, power = p.kw * 1000 * 0.85 / p.mass, roll = 0.15;
  const drag = Math.max(0, power / top - roll) / (top * top); // engine and air balance exactly at the car's top speed
  const grip = G * Math.min(1.25, p.mu * 0.7), traction = grip * (awd ? 1 : 0.82);
  const push = (v, boost) => Math.min(traction * (1 + 0.1 * boost), power * (1 + 0.3 * boost) / Math.max(v, 4)) - roll - drag * v * v * (1 - 0.2 * boost);
  let v = 0, t = 0; while (v < 60 / MPH && t < 30) { v += push(v, 0) * 0.01; t += 0.01; }
  return { top, push, grip, zeroSixty: t + 0.15, topMph: Math.round(p.topKmh * 0.621371), hp: Math.round(p.kw / 0.7457), lb: Math.round(p.mass * 2.20462 / 10) * 10, agility: clamp(p.mu / 1.6, 0.86, 1.1) * clamp(Math.pow(1500 / p.mass, 0.3), 0.85, 1.14) };
}
class Vehicle {
  constructor(spec) { this.setSpec(spec); this.reset(0, 0, 0); }
  setSpec(spec) {
    const p = this.p = Object.assign({}, spec.phys); this.spec = spec;
    p.wheelR = spec.rR; p.Iz = p.mass * spec.wbHalf * spec.wbHalf * 1.1;
    p.len = spec.zMax - spec.zMin; p.halfW = 0.95; this.perf = carPerf(spec);
  }
  reset(x, z, yaw) {
    Object.assign(this, { x, z, yaw, hint: -1, vf: 0, vl: 0, r: 0, steer: 0, steerIn: 0, thr: 0, brk: 0, hb: 0, gear: 1, rpm: 900, cut: 0, ax: 0, ay: 0, pitch: 0, roll: 0, pitchV: 0, rollV: 0, slipF: 0, slipR: 0, spin: 0, wheelRot: 0, reverse: false, onSurf: 0, inWater: 0, kick: 0, shift: 0, auto: true, assist: 2, boost: 0, lastGear: 1, hit: 0, lockup: 0, nitro: 0.35, boosting: 0, flick: 0, steerHold: 0, dh: 0, driftAng: 0, drifting: false, latG: 0, lonG: 0 });
    this.wx = 0; this.wz = 0; this.speed = 0;
  }
  step(dt, inp) {
    const p = this.p, q = roadQuery(this.x, this.z, this.hint == null ? -1 : this.hint, this.q || (this.q = {})); this.hint = q.i;
    const road = posAt(q.s, 0), tx = road.tx, tz = road.tz;
    this.thr += (inp.thr - this.thr) * Math.min(1, dt * 12);
    this.brk += (inp.brk - this.brk) * Math.min(1, dt * 18);
    this.hb += ((inp.hb ? 1 : 0) - this.hb) * Math.min(1, dt * 14);
    const want = inp.nitro && this.nitro > 0.01 && this.vf > 3 ? 1 : 0;
    this.boosting += (want - this.boosting) * Math.min(1, dt * 6); if (want) this.nitro = Math.max(0, this.nitro - dt * 0.17);
    this.nitro = Math.min(1, this.nitro + dt * 0.03);
    const P = this.perf, top = P.top * (1 + 0.08 * this.boosting);
    const v0 = this.vf; let v = v0, a = 0;
    if (this.thr > 0.02 && v >= -0.5) a += this.thr * P.push(Math.max(v, 0), this.boosting) * (this.shift > 0 ? 0.25 : 1); // the drive drops away for a moment on each shift
    if (this.brk > 0.05) a -= this.brk * (v > 0.5 ? P.grip : this.thr < 0.05 && v > -9 ? 4 : 0);
    if (this.thr < 0.05 && this.brk < 0.05) a -= clamp(v, -1, 1) * (0.9 + v * v * 0.00045);
    a -= clamp(v, -1, 1) * this.hb * 5;
    if (v > top) a -= (v - top) * 0.6;
    v += a * dt;
    if (v < 0 && this.brk < 0.05) v = Math.min(0, v + dt * 10);
    const s = Math.abs(v);
    const reach = (8.6 + Math.min(s, 75) * 0.08) / (1 + Math.pow(s / 118, 1.35) * 0.4) * Math.min(1, s / 11.5) * (this.brk > 0.2 && v > 14 ? 1.2 : 1) * (1 + 0.35 * this.hb) * P.agility;
    const latWant = -inp.steer * reach, vl0 = this.vl;
    const rate = (Math.abs(inp.steer) > 0.01 ? (latWant * this.vl < 0 ? 12 : 8) : 10) * P.agility * P.agility;
    this.vl = clamp(this.vl + (latWant - this.vl) * -Math.expm1(-rate * dt), -30, 30);
    const off = Math.atan2(this.vl, Math.max(s, 14)) * (v < 0 ? -1 : 1) * (1 + 0.9 * this.hb);
    this.yaw += angDiff(this.yaw, Math.atan2(tx, tz) + off) * -Math.expm1(-18 * dt);
    this.vf = v;
    this.vx = tx * v + tz * this.vl; this.vz = tz * v - tx * this.vl;
    this.x += this.vx * dt; this.z += this.vz * dt;
    { const lat = q.lat + this.vl * dt, lim = ROAD_HALF - 1.05; // guard rail: scrape along, lose a little speed
      if (Math.abs(lat) > lim) { const over = lat - Math.sign(lat) * lim; this.x -= tz * over; this.z += tx * over; if (this.vl * lat > 0) { this.vl *= -0.15; this.vf *= 1 - 0.5 * dt; } } }
    // sound, gauges and body motion
    let gear = v < -0.2 ? -1 : Math.max(1, this.gear);
    if (gear > 0 && this.shift <= 0) { if (gear < GEARS.length && s > GEARS[gear - 1] * P.top * 0.985) { gear++; this.shift = 0.16; } else if (gear > 1 && s < GEARS[gear - 2] * P.top * 0.82) { gear--; this.shift = 0.08; } }
    this.gear = gear; this.reverse = gear < 0; this.shift = Math.max(0, this.shift - dt);
    const rpm = clamp(Math.max(p.redline * s / (GEARS[Math.max(gear, 1) - 1] * P.top), p.idle + this.thr * p.redline * 0.35 * Math.max(0, 1 - s / 12)), p.idle, p.redline);
    this.rpm += (rpm - this.rpm) * Math.min(1, dt * 14);
    this.steer = -inp.steer * 0.22;
    const ax = (this.vf - v0) / dt, ay = clamp((this.vl - vl0) / dt, -16, 16);
    this.ax += (ax - this.ax) * Math.min(1, dt * 8); this.ay += (ay - this.ay) * Math.min(1, dt * 8);
    this.latG = this.ay / G; this.lonG = ax / G;
    this.skid = s > 8 ? Math.max(this.hb > 0.4 ? 0.8 : 0, this.brk > 0.8 && s > 25 ? 0.3 : 0) : 0;
    this.drifting = this.hb > 0.5 && Math.abs(this.vl) > 4 && v > 15;
    this.driftAng = this.drifting ? off * 2.2 : 0;
    this.speed = Math.hypot(this.vx, this.vz);
    this.wheelRot += this.vf / p.wheelR * dt;
    const tp = clamp(-this.ax * 0.003, -0.05, 0.05), tr2 = clamp(this.ay * 0.0045 + (this.kick || 0), -0.09, 0.09);
    this.pitchV += ((tp - this.pitch) * 120 - this.pitchV * 14) * dt; this.pitch += this.pitchV * dt;
    this.rollV += ((tr2 - this.roll) * 120 - this.rollV * 13) * dt; this.roll += this.rollV * dt;
    this.kick = (this.kick || 0) * Math.pow(0.001, dt);
    this.fwdSpeed = this.vf; this.r = 0;
  }
  // apply impulse at world contact point (relative to cg)
  impulse(jx, jz, rx, rz) {
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), m = this.p.mass;
    const dvx = jx / m, dvz = jz / m;
    this.vf += dvx * sy + dvz * cy; this.vl += dvx * cy - dvz * sy;
    this.r += (rz * jx - rx * jz) / this.p.Iz;
  }
}

// ---------- traffic ----------
const TRAFFIC_TYPES = [
  { name: 'sedan', zMin: -2.3, zMax: 2.3, planF: 3.4, planR: 3.4, nTop: 2.4, nBot: 4, y0: prof([[-2.3, .35], [-1.6, .22], [1.6, .22], [2.3, .34]]), y1: prof([[-2.3, .9], [-1.6, .96], [0, .92], [1.0, .9], [2.0, .78], [2.3, .6]]), w: prof([[-2.3, .8], [-1.5, .9], [1.5, .9], [2.3, .8]]), cab: { zA: -1.4, zB: 0.8, n: 2.3, hr: prof([[-1.4, 0], [-.9, .3], [0, .44], [.5, .38], [.8, 0]]), wc: prof([[-1.4, .6], [-.8, .72], [.4, .74], [.8, .78]]) }, wbHalf: 1.3, R: 0.33, len: 4.6, wid: 1.8 },
  { name: 'suv', zMin: -2.4, zMax: 2.4, planF: 3.6, planR: 3.8, nTop: 2.8, nBot: 4, y0: prof([[-2.4, .42], [-1.6, .3], [1.6, .3], [2.4, .42]]), y1: prof([[-2.4, 1.12], [-1.8, 1.14], [0, 1.1], [1.0, 1.08], [2.0, .95], [2.4, .8]]), w: prof([[-2.4, .85], [-1.6, .95], [1.6, .95], [2.4, .85]]), cab: { zA: -2.0, zB: 0.9, n: 2.6, hr: prof([[-2.0, 0], [-1.9, .5], [-.5, .66], [.5, .62], [.9, 0]]), wc: prof([[-2.0, .8], [-1.5, .86], [.4, .88], [.9, .86]]) }, wbHalf: 1.4, R: 0.37, len: 4.8, wid: 1.95 },
  { name: 'hatch', zMin: -1.9, zMax: 1.9, planF: 3.2, planR: 3.4, nTop: 2.4, nBot: 4, y0: prof([[-1.9, .34], [-1.3, .22], [1.3, .22], [1.9, .32]]), y1: prof([[-1.9, .98], [-1.2, 1.0], [0, .94], [.8, .92], [1.6, .76], [1.9, .6]]), w: prof([[-1.9, .78], [-1.2, .86], [1.2, .86], [1.9, .78]]), cab: { zA: -1.7, zB: 0.7, n: 2.3, hr: prof([[-1.7, 0], [-1.4, .4], [-.4, .52], [.3, .46], [.7, 0]]), wc: prof([[-1.7, .62], [-1, .74], [.3, .76], [.7, .78]]) }, wbHalf: 1.2, R: 0.31, len: 3.8, wid: 1.72 },
];
(() => {
  const suv = TRAFFIC_TYPES[1], sed = TRAFFIC_TYPES[0];
  TRAFFIC_TYPES.push(Object.assign({}, suv, { name: 'van', y1: z => suv.y1(z) + 0.3, cab: Object.assign({}, suv.cab, { hr: z => suv.cab.hr(z) * 1.45 }) }));
  TRAFFIC_TYPES.push(Object.assign({}, suv, { name: 'pickup', y1: z => z > 0.2 ? Math.min(suv.y1(z), 0.86 - Math.max(0, z - 1.4) * 0.12) : suv.y1(z), cab: Object.assign({}, suv.cab, { zB: 0.3, hr: z => z > 0.3 ? 0 : suv.cab.hr(z) * 0.95 }) }));
  TRAFFIC_TYPES.push(Object.assign({}, sed, { name: 'coupe', y1: z => sed.y1(z) * 0.93, cab: Object.assign({}, sed.cab, { hr: z => sed.cab.hr(z) * 0.78 }) }));
})();
const TRAFFIC_COLORS = ['#d9dadc', '#1b1c20', '#8a8d93', '#a31f2a', '#2a4f8a', '#e8e2c8', '#3b5a45', '#c9892b', '#6c3a7a', '#0f6a6e', '#e8d23a', '#d8582a', '#5a8fd8', '#f0f0f0'];

const LANES = [-5.25, -1.8, 1.8, 5.25];
class Traffic {
  constructor(scene, count) {
    this.cars = []; this.meshes = [];
    TRAFFIC_TYPES.forEach(t => {
      t.arches = [{ z: t.wbHalf, r: t.R + 0.04, y: t.R }, { z: -t.wbHalf, r: t.R + 0.04, y: t.R }]; t.nTop = t.nTop; t.trim = null;
      const sf = makeSurface(t), tubG = loftTub(t, sf), cabG = loftCabin(t, sf);
      const colorize = (g, c, pick) => { const n = g.attributes.color.count; for (let i = 0; i < n; i++) g.attributes.color.setXYZ(i, c.r, c.g, c.b); };
      colorize(tubG, new THREE.Color(1, 1, 1)); colorize(cabG, C(0x0b0d10));
      // roof part in white: second group
      const gr = cabG.groups[1]; const idx = cabG.index.array; for (let q = gr.start; q < gr.start + gr.count; q++) { const v = idx[q]; cabG.attributes.color.setXYZ(v, 1, 1, 1); }
      cabG.index && (cabG.groups = []); tubG.groups = [];
      const geo = mergeGeosIndexedColor([tubG, cabG]);
      t.geo = geo; t.cap = count + 2; t.n = 0;
      t.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.45, envMapIntensity: 0.9 }), t.cap);
      ENV_MATS.push(t.mesh.material); t.mesh.setColorAt(0, new THREE.Color(1,1,1)); t.mesh.count = 0; t.mesh.castShadow = true; t.mesh.frustumCulled = false; scene.add(t.mesh);
      const wg = new THREE.CylinderGeometry(t.R, t.R, 0.24, 14).rotateZ(Math.PI / 2);
      t.wheelMesh = new THREE.InstancedMesh(wg, M.tire, t.cap * 4); t.wheelMesh.count = 0; t.wheelMesh.frustumCulled = false; scene.add(t.wheelMesh);
      const hg = new THREE.CylinderGeometry(t.R * 0.66, t.R * 0.66, 0.27, 10).rotateZ(Math.PI / 2);
      t.hubMesh = new THREE.InstancedMesh(hg, new THREE.MeshStandardMaterial({ color: 0xb9bdc4, metalness: 0.9, roughness: 0.28, envMapIntensity: 1.2 }), t.cap * 4); ENV_MATS.push(t.hubMesh.material); t.hubMesh.count = 0; t.hubMesh.frustumCulled = false; scene.add(t.hubMesh);
    });
    this.dummy = new THREE.Object3D(); this.col = new THREE.Color();
    for (let i = 0; i < count; i++) this.spawn(i, count);
    const lens = new THREE.BoxGeometry(0.34, 0.12, 0.09);
    this.lamps = [0xffefd5, 0xff273e].map(color => {
      const material = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.InstancedMesh(lens, material, count * 2);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    });
  }
  spawn(i, count, avoidS) {
    const type = TRAFFIC_TYPES[(rnd() * TRAFFIC_TYPES.length) | 0], lane = avoidS == null ? i % 4 : (rnd() * 4) | 0, dir = 1;
    const lat = LANES[lane];
    let s = (i + rnd() * 0.8) / count * W.L; if (avoidS != null) s = avoidS;
    const c = this.cars[i] || (this.cars[i] = {});
    Object.assign(c, { type, ti: TRAFFIC_TYPES.indexOf(type), lane, dir, lat, s, v: 0, vmax: [23, 26, 29, 33][lane] * rng(0.9, 1.1) * (/van|suv|pickup/.test(type.name) ? 0.93 : 1), turn: 0, color: C(TRAFFIC_COLORS[(rnd() * TRAFFIC_COLORS.length) | 0]), crash: 0, nmF: undefined, nmGap: 99, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, w: 0, wheel: 0 });
    c.v = c.vmax * 0.9; this.place(c);
  }
  place(c) {
    const q = posAt(c.s, c.lat); c.x = q.x; c.z = q.z; c.yaw = Math.atan2(q.tx * c.dir, q.tz * c.dir) + (c.turn || 0);
  }
  setDensity(n) { this.cars = []; for (let i = 0; i < n; i++) this.spawn(i, n); }
  // move over when the next lane has room: nothing close ahead or behind, and not the player
  changeLane(c, player, ps) {
    const to = c.lane + (rnd() < 0.5 ? -1 : 1); if (to < 0 || to > 3) return;
    const near = (s, back, ahead) => { let d = ((s - c.s) % W.L + W.L * 1.5) % W.L - W.L / 2; return d > -back && d < ahead; };
    if (near(ps, 45, 20) && Math.abs(player.lat - LANES[to]) < 3) return;
    if (this.cars.some(o => o !== c && o.lane === to && near(o.s, 16, 18))) return;
    c.lane = to;
  }
  update(dt, player, ps) {
    for (const c of this.cars) {
      if (c.crash > 0) {
        c.crash -= dt; c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.w * dt; const k = Math.pow(0.35, dt); c.vx *= k; c.vz *= k; c.w *= k;
        if (c.crash <= 0) { const ahead = ps + (rnd() < 0.5 ? 1 : -1) * rng(500, 1500); this.spawn(this.cars.indexOf(c), this.cars.length, ((ahead % W.L) + W.L) % W.L); }
        continue;
      }
      // follow gap
      let gap = 1e9;
      for (const o of this.cars) { if (o === c || o.crash > 0 || o.lane !== c.lane) continue; let d = (o.s - c.s) * c.dir; d = ((d % W.L) + W.L) % W.L; if (d < gap) gap = d; }
      const pl = (ps - c.s) * c.dir; let pd = ((pl % W.L) + W.L) % W.L;
      if (pd < gap && Math.abs(player.lat - c.lat) < 2.2) gap = pd;
      const want = gap < 6 + c.v * 1.6 ? Math.max(0, (gap - 5.5) * 1.3) : c.vmax;
      c.v += clamp(Math.min(want, c.vmax) - c.v, -9 * dt, 2.5 * dt);
      if (rnd() < dt * (gap < 30 ? 0.18 : 0.025)) this.changeLane(c, player, ps);
      const slide = clamp(LANES[c.lane] - c.lat, -1.8 * dt, 1.8 * dt); c.lat += slide; c.turn += ((dt > 0 ? Math.atan2(slide / dt, Math.max(c.v, 8)) : 0) - c.turn) * Math.min(1, dt * 6);
      c.s += c.v * dt * c.dir; if (c.s < 0) c.s += W.L; if (c.s >= W.L) c.s -= W.L;
      this.place(c); c.wheel += c.v / c.type.R * dt;
      // recycle if far from player along loop
      let dd = Math.abs(((c.s - ps) % W.L + W.L) % W.L); dd = Math.min(dd, W.L - dd);
      if (dd > W.L * 0.48 && rnd() < 0.002) { const ahead = ps + (rnd() < 0.5 ? 1 : -1) * rng(350, 900); this.spawn(this.cars.indexOf(c), this.cars.length, ((ahead % W.L) + W.L) % W.L); }
    }
  }
  render(night) {
    if (W.map.canyon) { this.lamps.forEach(m => { m.visible = false; }); TRAFFIC_TYPES.forEach(t => { t.mesh.visible = t.wheelMesh.visible = t.hubMesh.visible = false; }); drawHoverTraffic(this.cars, performance.now() / 600); return; }
    const d = this.dummy;
    TRAFFIC_TYPES.forEach(t => { t.n = 0; t.wn = 0; });
    let lampIndex = 0;
    const hover = !!W.map.canyon, now = performance.now() / 600;
    for (const [n, c] of this.cars.entries()) {
      const lift = hover ? 0.55 + Math.sin(now + n * 1.7) * 0.07 : 0;
      const t = c.type; d.position.set(c.x, lift, c.z); d.rotation.set(0, c.yaw, 0); d.scale.set(1, 1, 1); d.updateMatrix();
      t.mesh.setMatrixAt(t.n, d.matrix); t.mesh.setColorAt(t.n, c.color); t.n++;
      const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
      for (let k = 0; k < (hover ? 0 : 4); k++) {
        const sx = k % 2 ? 1 : -1, sz = k < 2 ? 1 : -1, lx = sx * (t.w(sz * t.wbHalf) - 0.18), lz = sz * t.wbHalf;
        d.position.set(c.x + lx * cy + lz * sy, t.R, c.z - lx * sy + lz * cy); d.rotation.set(c.wheel, c.yaw, 0, 'YXZ'); d.updateMatrix(); t.hubMesh.setMatrixAt(t.wn, d.matrix); t.wheelMesh.setMatrixAt(t.wn++, d.matrix);
      }
      d.rotation.set(0, c.yaw, 0);
      for (const side of [-1, 1]) {
        for (const [end, mesh] of this.lamps.entries()) {
          const lz = end === 0 ? t.zMax - 0.12 : t.zMin + 0.12;
          const lx = side * t.w(lz) * 0.68;
          d.position.set(c.x + lx * cy + lz * sy, t.R + 0.13 + lift, c.z - lx * sy + lz * cy);
          d.updateMatrix();
          mesh.setMatrixAt(lampIndex, d.matrix);
        }
        lampIndex++;
      }
    }
    for (const [end, mesh] of this.lamps.entries()) {
      mesh.material.color.setHex(end === 0 ? 0xffefd5 : 0xff273e);
      mesh.material.color.multiplyScalar(0.45 + night * 1.6);
      mesh.count = lampIndex;
      mesh.instanceMatrix.needsUpdate = true;
    }
    TRAFFIC_TYPES.forEach(t => { t.mesh.count = t.n; t.mesh.instanceMatrix.needsUpdate = true; if (t.mesh.instanceColor) t.mesh.instanceColor.needsUpdate = true; t.wheelMesh.count = t.wn; t.wheelMesh.instanceMatrix.needsUpdate = true; t.hubMesh.count = t.wn; t.hubMesh.instanceMatrix.needsUpdate = true; });
  }
}
function mergeGeosIndexedColor(list) {
  let nv = 0, ni = 0; list.forEach(g => { nv += g.attributes.position.count; ni += g.index.count; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), Cc = new Float32Array(nv * 3), I = new Uint32Array(ni);
  let vo = 0, io = 0;
  list.forEach(g => { P.set(g.attributes.position.array, vo * 3); N.set(g.attributes.normal.array, vo * 3); Cc.set(g.attributes.color.array, vo * 3); for (let i = 0; i < g.index.count; i++) I[io + i] = g.index.array[i] + vo; vo += g.attributes.position.count; io += g.index.count; });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); out.setIndex(new THREE.BufferAttribute(I, 1)); return out;
}

// ---------- collisions ----------
function circlesOf(x, z, yaw, len, hw) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), r = hw, off = Math.max(0, len / 2 - r - 0.1), out = [];
  for (const o of [-off, 0, off]) out.push([x + sy * o, z + cy * o, r]);
  return out;
}
function collideStatic(v, onHit) {
  const p = v.p, cs = circlesOf(v.x, v.z, v.yaw, p.len, p.halfW);
  let hitMax = 0;
  for (const c of cs) {
    for (const o of collidersNear(c[0], c[1])) {
      let nx, nz, pen;
      if (o.kind === 'circle') { const dx = c[0] - o.x, dz = c[1] - o.z, d = Math.hypot(dx, dz); pen = c[2] + o.r - d; if (pen <= 0) continue; nx = dx / (d || 1); nz = dz / (d || 1); }
      else {
        const dx = c[0] - o.x, dz = c[1] - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
        const qx = clamp(lx, -o.hw, o.hw), qz = clamp(lz, -o.hd, o.hd), ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
        if (d >= c[2]) continue;
        let lnx, lnz;
        if (d < 1e-4) { const px = o.hw - Math.abs(lx), pz = o.hd - Math.abs(lz); if (px < pz) { lnx = Math.sign(lx) || 1; lnz = 0; pen = px + c[2]; } else { lnx = 0; lnz = Math.sign(lz) || 1; pen = pz + c[2]; } }
        else { lnx = ex / d; lnz = ez / d; pen = c[2] - d; }
        nx = lnx * o.c + lnz * o.s; nz = -lnx * o.s + lnz * o.c;
      }
      v.x += nx * pen; v.z += nz * pen;
      const vn = v.vx * nx + v.vz * nz;
      if (vn < 0) {
        const j = -(1 + 0.18) * vn * p.mass;
        v.impulse(nx * j, nz * j, c[0] - v.x, c[1] - v.z);
        // tangential friction
        const tx = -nz, tz = nx, vt = v.vx * tx + v.vz * tz; v.impulse(-tx * vt * p.mass * 0.12, -tz * vt * p.mass * 0.12, c[0] - v.x, c[1] - v.z);
        hitMax = Math.max(hitMax, -vn);
        const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw); v.vx = sy * v.vf + cy * v.vl; v.vz = cy * v.vf - sy * v.vl;
      }
    }
  }
  if (hitMax > 1.5 && onHit) onHit(hitMax);
}
function collideTraffic(v, traffic, onHit) {
  const p = v.p, pc = circlesOf(v.x, v.z, v.yaw, p.len, p.halfW);
  for (const c of traffic.cars) {
    const dx = c.x - v.x, dz = c.z - v.z; if (dx * dx + dz * dz > 100) continue;
    const tc = circlesOf(c.x, c.z, c.yaw, c.type.len, c.type.wid / 2);
    for (const a of pc) for (const b of tc) {
      const ex = a[0] - b[0], ez = a[1] - b[1], d = Math.hypot(ex, ez), min = a[2] + b[2]; if (d >= min) continue;
      const nx = ex / (d || 1), nz = ez / (d || 1), pen = min - d;
      v.x += nx * pen * 0.55; v.z += nz * pen * 0.55; c.x -= nx * pen * 0.45; c.z -= nz * pen * 0.45;
      const cvx = c.crash > 0 ? c.vx : Math.sin(c.yaw) * c.v, cvz = c.crash > 0 ? c.vz : Math.cos(c.yaw) * c.v;
      const rvx = v.vx - cvx, rvz = v.vz - cvz, vn = rvx * nx + rvz * nz;
      if (vn < 0) {
        const m1 = p.mass, m2 = 1500, j = -(1.25) * vn / (1 / m1 + 1 / m2);
        v.impulse(nx * j, nz * j, a[0] - v.x, a[1] - v.z);
        c.vx = cvx - nx * j / m2; c.vz = cvz - nz * j / m2; c.w += ((b[0] - c.x) * (-nz * j) - (b[1] - c.z) * (-nx * j)) / 3200 * -1; c.crash = 7; c.v = 0;
        const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw); v.vx = sy * v.vf + cy * v.vl; v.vz = cy * v.vf - sy * v.vl;
        onHit && onHit(-vn);
      }
    }
  }
}
