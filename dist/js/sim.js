'use strict';
// ---------- arcade highway handling: the car rides the road and slides across it, after the original Squeeze ----------
const G = 9.81;
const MPH = 2.23694, GEARS = [0.19, 0.31, 0.44, 0.57, 0.71, 0.85, 1.0];
// every figure the car shows or drives with comes from its own power, weight, grip and top speed
function carPerf(spec) {
  const p = spec.phys, awd = /AWD/.test(spec.tag || ''), power = 60 + p.kw * 1000 * 0.9 / p.mass, roll = 0.15; // the constant lets small cars get up to speed too
  // every car does at least 150 mph; faster cars keep their lead over slower ones
  const mph = 150 + Math.max(0, p.topKmh * 0.621371 - 121) * 0.92, top = mph / MPH;
  const aim = top * 1.18, drag = Math.max(0, power / aim - roll) / (aim * aim); // a little headroom, so the top figure is actually reached
  const grip = G * Math.min(1.25, p.mu * 0.7), traction = grip * (awd ? 1 : 0.82);
  const push = (v, boost) => Math.min(traction * (1 + 0.1 * boost), power * (1 + 0.3 * boost) / Math.max(v, 4)) - roll - drag * v * v * (1 - 0.2 * boost);
  let v = 0, t = 0; while (v < 60 / MPH && t < 30) { v += push(v, 0) * 0.01; t += 0.01; }
  return { top, push, grip, zeroSixty: t + 0.15, topMph: Math.round(mph), hp: Math.round(p.kw / 0.7457), lb: Math.round(p.mass * 2.20462 / 10) * 10, agility: clamp(p.mu / 1.6, 0.86, 1.1) * clamp(Math.pow(1500 / p.mass, 0.3), 0.85, 1.14) };
}
class Vehicle {
  constructor(spec) { this.setSpec(spec); this.reset(0, 0, 0); }
  setSpec(spec) {
    const p = this.p = Object.assign({}, spec.phys); this.spec = spec;
    p.wheelR = spec.rR; p.Iz = p.mass * spec.wbHalf * spec.wbHalf * 1.1;
    p.len = spec.zMax - spec.zMin; p.halfW = 0.95; this.perf = carPerf(spec);
  }
  reset(x, z, yaw) {
    Object.assign(this, { x, z, yaw, hint: -1, vf: 0, vl: 0, r: 0, steer: 0, steerIn: 0, thr: 0, brk: 0, hb: 0, gear: 1, rpm: 900, cut: 0, ax: 0, ay: 0, pitch: 0, roll: 0, pitchV: 0, rollV: 0, slipF: 0, slipR: 0, spin: 0, frontWheelTravel: 0, rearWheelTravel: 0, reverse: false, onSurf: 0, inWater: 0, kick: 0, shift: 0, auto: true, assist: 2, boost: 0, lastGear: 1, hit: 0, lockup: 0, nitro: 0.35, boosting: 0, flick: 0, steerHold: 0, dh: 0, driftAng: 0, drifting: false, latG: 0, lonG: 0, beta: 0, drift: 0, dmix: 0, exitT: 0, hbPrev: false, ry: yaw });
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
    a -= clamp(v, -1, 1) * this.hb * (this.drift ? 1 : 5) + Math.sign(v) * 1.6 * Math.abs(Math.sin(this.beta)); // a held slide keeps most of its pace
    if (v > top) a -= (v - top) * 0.6;
    v = a > 0 && v <= top ? Math.min(v + a * dt, top) : v + a * dt;
    if (v < 0 && this.brk < 0.05) v = Math.min(0, v + dt * 10);
    const s = Math.abs(v);
    const reach = (8.6 + Math.min(s, 75) * 0.08) / (1 + Math.pow(s / 118, 1.35) * 0.4) * Math.min(1, s / 11.5) * (this.brk > 0.2 && v > 14 ? 1.2 : 1) * (1 + 0.35 * this.hb) * P.agility;
    // drifting: handbrake plus steering breaks the tail loose, then the slide holds itself. Steering into the corner
    // deepens the angle, opposite lock trims it; centring the wheel, full opposite lock or lifting off ends it.
    const press = inp.hb && !this.hbPrev; this.hbPrev = !!inp.hb;
    if (!this.drift && v > 18 && this.hb > 0.5 && Math.abs(inp.steer) > 0.3) { this.drift = -Math.sign(inp.steer); this.exitT = 0; }
    let u = 0, ang = 0; // u: +1 into the corner, -1 opposite lock
    if (this.drift) {
      u = -inp.steer * this.drift;
      if (press && u < -0.5) { this.drift = -this.drift; u = -u; } // flick to the other side
      ang = clamp(0.48 + 0.3 * u + 0.08 * this.thr, 0.14, 0.85 - 0.3 * clamp((s - 40) / 60, 0, 1));
      this.exitT = this.hb < 0.3 && (u < -0.6 || this.thr < 0.1 || Math.abs(inp.steer) < 0.15) ? this.exitT + dt : 0;
      if (this.exitT > 0.5 || v < 14) this.drift = 0;
    }
    this.beta += (this.drift * ang - this.beta) * -Math.expm1(-(this.drift ? 5 : 7) * dt);
    this.dmix += ((this.drift ? 1 : 0) - this.dmix) * Math.min(1, dt * 6);
    const latWant = this.drift ? this.drift * reach * clamp(0.02 + 0.3 * u, -0.22, 0.32) : -inp.steer * reach, vl0 = this.vl;
    const rate = (this.drift ? 3.5 : Math.abs(inp.steer) > 0.01 ? (latWant * this.vl < 0 ? 12 : 8) : 10) * P.agility * P.agility;
    this.vl = clamp(this.vl + (latWant - this.vl) * -Math.expm1(-rate * dt), -30, 30);
    const off = Math.atan2(this.vl, Math.max(s, 14)) * (v < 0 ? -1 : 1) * (1 + 0.9 * this.hb * (1 - this.dmix));
    this.ry = Math.atan2(tx, tz); // vf and vl are along and across the road, not the car
    this.yaw += angDiff(this.yaw, this.ry + off + this.beta) * -Math.expm1(-18 * dt);
    this.vf = v;
    this.vx = tx * v + tz * this.vl; this.vz = tz * v - tx * this.vl;
    this.x += this.vx * dt; this.z += this.vz * dt;
    { const lat = q.lat + this.vl * dt, lim = ROAD_HALF - 1.05 - Math.abs(Math.sin(this.beta)) * Math.max(0, p.len / 2 - 0.95); // guard rail: scrape along, lose a little speed
      if (Math.abs(lat) > lim) { const over = lat - Math.sign(lat) * lim; this.x -= tz * over; this.z += tx * over; if (this.vl * lat > 0) { this.vl *= -0.15; this.vf *= 1 - 0.5 * dt; this.drift = 0; } } }
    // sound, gauges and body motion
    let gear = v < -0.2 ? -1 : Math.max(1, this.gear);
    if (gear > 0 && this.shift <= 0) { if (gear < GEARS.length && s > GEARS[gear - 1] * P.top * 0.985) { gear++; this.shift = 0.16; } else if (gear > 1 && s < GEARS[gear - 2] * P.top * 0.82) { gear--; this.shift = 0.08; } }
    this.gear = gear; this.reverse = gear < 0; this.shift = Math.max(0, this.shift - dt);
    const rpm = clamp(Math.max(p.redline * s / (GEARS[Math.max(gear, 1) - 1] * P.top), p.idle + this.thr * p.redline * 0.35 * Math.max(0, 1 - s / 12)), p.idle, p.redline);
    this.rpm += (rpm - this.rpm) * Math.min(1, dt * 14);
    this.steer = this.drift ? clamp(-this.beta * 0.9 - inp.steer * 0.1, -0.55, 0.55) : -inp.steer * 0.22; // opposite lock shows on the wheels
    const ax = (this.vf - v0) / dt, ay = clamp((this.vl - vl0) / dt, -16, 16);
    this.ax += (ax - this.ax) * Math.min(1, dt * 8); this.ay += (ay - this.ay) * Math.min(1, dt * 8);
    this.latG = this.ay / G; this.lonG = ax / G;
    const slide = clamp(Math.abs(this.beta) / 0.4, 0, 1);
    this.skid = s > 8 ? Math.max(slide, this.hb > 0.4 ? 0.8 : 0, this.brk > 0.8 && s > 25 ? 0.3 : 0) : 0;
    this.drifting = Math.abs(this.beta) > 0.17 && v > 14;
    this.driftAng = this.beta;
    if (this.drifting) this.nitro = Math.min(1, this.nitro + dt * 0.08 * slide); // drifting refills the tank, as the tip says
    this.speed = Math.hypot(this.vx, this.vz);
    // Accumulate rolling distance along each axle's heading. A held handbrake
    // locks the rear tyres while the steered fronts keep rolling through a slide.
    const frontHeading = this.yaw + this.steer;
    const frontSpeed = this.vx * Math.sin(frontHeading) + this.vz * Math.cos(frontHeading);
    const rearSpeed = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw);
    this.frontWheelTravel += frontSpeed * dt;
    this.rearWheelTravel += rearSpeed * dt * Math.max(0, 1 - this.hb * 1.25);
    const tp = clamp(-this.ax * 0.003, -0.05, 0.05), tr2 = clamp(this.ay * 0.0045 + (this.kick || 0), -0.09, 0.09);
    this.pitchV += ((tp - this.pitch) * 120 - this.pitchV * 14) * dt; this.pitch += this.pitchV * dt;
    this.rollV += ((tr2 - this.roll) * 120 - this.rollV * 13) * dt; this.roll += this.rollV * dt;
    this.kick = (this.kick || 0) * Math.pow(0.001, dt);
    this.fwdSpeed = this.vf; this.r = 0;
  }
  // apply impulse at world contact point (relative to cg)
  impulse(jx, jz, rx, rz) {
    const sy = Math.sin(this.ry), cy = Math.cos(this.ry), m = this.p.mass;
    const dvx = jx / m, dvz = jz / m;
    this.vf += dvx * sy + dvz * cy; this.vl += dvx * cy - dvz * sy;
    this.r += (rz * jx - rx * jz) / this.p.Iz;
  }
}

// ---------- traffic ----------
// w: how common, vk: pace against its lane, slow: keeps to the two right-hand lanes
const TRAFFIC_TYPES = [
  // the first six also make up the parked and flying cars
  { name: 'sedan', len: 4.6, wid: 1.8, mass: 1500, w: 16 },
  { name: 'suv', len: 4.8, wid: 1.95, mass: 2100, w: 12, vk: 0.96 },
  { name: 'hatch', len: 3.8, wid: 1.72, mass: 1150, w: 9 },
  { name: 'van', len: 4.8, wid: 1.95, mass: 2300, w: 6, vk: 0.92 },
  { name: 'pickup', len: 4.8, wid: 1.95, mass: 2200, w: 6, vk: 0.94 },
  { name: 'coupe', len: 4.6, wid: 1.8, mass: 1350, w: 8, vk: 1.05 },
  { name: 'taxi', len: 4.6, wid: 1.8, mass: 1550, w: 10, colors: ['#eab016'] },
  { name: 'sports', len: 4.4, wid: 1.92, mass: 1350, w: 5, vk: 1.22 },
  { name: 'limo', len: 7.6, wid: 1.9, mass: 2900, w: 2, vk: 0.9, colors: ['#0c0d10', '#e9e9e6'] },
  { name: 'police', len: 4.7, wid: 1.85, mass: 1800, w: 3, vk: 1.14, colors: ['#171a22'] },
  { name: 'ambulance', len: 5.6, wid: 2.1, mass: 3200, w: 2, vk: 1.12, colors: ['#e9eae6'] },
  { name: 'bike', len: 2.3, wid: 0.8, mass: 320, w: 7, vk: 1.18 },
  { name: 'boxtruck', len: 7.8, wid: 2.4, mass: 7000, w: 5, vk: 0.86, slow: true },
  { name: 'bus', len: 11.6, wid: 2.5, mass: 12000, w: 4, vk: 0.8, slow: true, colors: ['#c9892b', '#1f5a9a', '#a31f2a', '#0f7a6e'] },
  { name: 'semi', len: 15.2, wid: 2.5, mass: 18000, w: 4, vk: 0.84, slow: true, colors: ['#e8e9ea', '#c5c9d0', '#8c1418', '#1c3560'] },
  { name: 'tanker', len: 13.2, wid: 2.45, mass: 16000, w: 2, vk: 0.8, slow: true, colors: ['#b9bec6', '#c9892b'] },
];
// what is actually on the road: mostly white, black, grey and silver
const PAINT_MIX = [['#e8e9ea', 24], ['#0e0f12', 20], ['#5a5e64', 18], ['#b4b8be', 15], ['#1c3560', 9], ['#8c1418', 8], ['#24402f', 2], ['#7a6448', 2], ['#c4681c', 2]];
const roadPaint = () => { let r = rnd() * 100; return PAINT_MIX.find(p => (r -= p[1]) < 0)[0]; };
// local liveries
const TAXI_PAINT = { nyc: '#eab016', sf: '#e8a018', miami: '#e8d23a', rio: '#e8c21a', london: '#0a0b0d', paris: '#17181b', tokyo: '#12452c', hongkong: '#b81420', sydney: '#e9e9e6', dubai: '#d8ccb0' };
const BUS_PAINT = { nyc: ['#dfe3e8', '#1f5a9a'], london: ['#b8121b'], hongkong: ['#b8121b', '#d8a21c'], paris: ['#dfe6e2', '#0f7a6e'], tokyo: ['#dfe3e8', '#2a8a58'], rio: ['#c9892b', '#1f5a9a'], sydney: ['#1f5a9a'], dubai: ['#c8b89a'], sf: ['#c9892b', '#dfe3e8'], miami: ['#1a8aa0'] };
function trafficPaint(type) {
  const city = W.map.city, list = type.name === 'taxi' ? [TAXI_PAINT[city] || '#eab016'] : type.name === 'bus' ? BUS_PAINT[city] || type.colors : type.colors;
  return list ? list[(rnd() * list.length) | 0] : roadPaint();
}
const SIGNAL = 1.1; // seconds of indicator before a car starts to move over
const TRAFFIC_WEIGHT = TRAFFIC_TYPES.reduce((a, t) => a + t.w, 0);

const LANES = [-5.25, -1.8, 1.8, 5.25];
const AHEAD = 800, BEHIND = 220; // traffic lives in this window around the player, metres
const wrapS = d => ((d % W.L) + W.L * 1.5) % W.L - W.L / 2;
// No scripted gap: each lane runs at its own pace and drivers make their own decisions, so the way through keeps
// changing. The one rule kept above them: all four lanes are never left blocked side by side.
const LANE_PACE = [23, 27, 31.5, 36]; // m/s, slow lane on the right to fast lane on the left
const ABREAST = 7; // a lane is "taken" this far either side of a car
class Traffic {
  constructor() { this.cars = []; this.lanes = [[], [], [], []]; this.centre = 40; this.clock = 0; }
  pickType() { let r = rnd() * TRAFFIC_WEIGHT; return TRAFFIC_TYPES.findIndex(t => (r -= t.w) < 0); }
  covers(o, lane, s, reach) { return !o.out && o.crash <= 0 && (o.lane === lane || o.next === lane) && Math.abs(wrapS(o.s - s)) < o.type.len / 2 + reach; }
  // would a car in this lane at s leave no lane open beside it?
  wouldWall(c, lane, s) {
    for (let l = 0; l < 4; l++) if (l !== lane && !this.cars.some(o => o !== c && this.covers(o, l, s, ABREAST))) return false;
    return true;
  }
  free(c, lane, s, len) { return !this.cars.some(o => o !== c && this.covers(o, lane, s, len / 2 + 14)) && !this.wouldWall(c, lane, s); }
  pace(type, lane) { return Math.min(LANE_PACE[lane] + (rnd() - 0.5) * 5 + ((type.vk || 1) - 1) * 8, type.slow ? 26 : 44); }
  // put a car somewhere between lo and hi metres from the player, on an empty bit of road
  spawn(c, lo, hi) {
    let ti = this.pickType(), type, lane, s, ok = false;
    for (let k = 0; k < 60 && !ok; k++) {
      type = TRAFFIC_TYPES[ti]; lane = type.slow ? (rnd() * 2) | 0 : type.vk > 1.1 ? 2 + ((rnd() * 2) | 0) : (rnd() * 4) | 0;
      s = (this.centre + rng(lo, hi) + W.L) % W.L;
      ok = this.free(c, lane, s, type.len);
      if (!ok && k === 6) ti = 2; // crowded: try something short
    }
    const want = this.pace(type, lane);
    Object.assign(c, { type, ti, lane, lat: LANES[lane], s, out: !ok, turn: 0, color: C(trafficPaint(type)), next: -1, signal: 0, blink: 0, crash: 0, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, w: 0,
      want, v: want, think: rnd(), nudge: 0, nudgeT: 0, swerve: 0, react: 0, flash: 0, braking: false, passed: false, rel: 0, lead: null });
    if (!ok) { c.s = (this.centre + W.L / 2) % W.L; c.out = 1; } // no room: sit this one out, far away
    this.place(c);
  }
  place(c) { const q = posAt(c.s, c.lat); c.x = q.x; c.z = q.z; c.yaw = Math.atan2(q.tx, q.tz) + (c.turn || 0); }
  setDensity(n) {
    this.cars = [];
    for (let i = 0; i < n; i++) { const c = { lane: -1, next: -1, s: 0, out: 1, crash: 0, type: TRAFFIC_TYPES[0] }; this.cars.push(c); this.spawn(c, -BEHIND, AHEAD); if (Math.abs(wrapS(c.s - this.centre)) < 34) this.spawn(c, 60, AHEAD); }
  }
  // room to move over: a safe gap in front, more behind for whoever is closing, never across the player's nose
  clearToMove(c, to, player, ps) {
    const half = c.type.len / 2, d = wrapS(ps - c.s);
    const closing = Math.max(0, (player.v || 0) - c.v);
    if (d > -(30 + closing * 2.6) && d < 14 && Math.abs(player.lat - LANES[to]) < 3) return false;
    for (const o of this.cars) {
      if (o === c || o.out || o.crash > 0 || (o.lane !== to && o.next !== to)) continue;
      const gap = wrapS(o.s - c.s), room = Math.abs(gap) - half - o.type.len / 2;
      if (room < (gap > 0 ? 5 + Math.max(0, c.v - o.v) * 1.8 : 6 + Math.max(0, o.v - c.v) * 2.2)) return false;
    }
    return !this.wouldWall(c, to, c.s);
  }
  // a driver stuck behind someone slower looks left and right; now and then one moves over just because
  decide(c, player, ps) {
    const stuck = c.lead && c.lead.v < c.want - 2 && c.lead.rel - c.rel < 45;
    if (!stuck && rnd() > 0.035) return;
    const first = rnd() < 0.5 ? -1 : 1;
    for (const step of [first, -first]) {
      const to = c.lane + step;
      if (to >= 0 && to <= (c.type.slow ? 1 : 3) && this.clearToMove(c, to, player, ps)) { c.next = to; c.signal = rng(0.5, 1.3); return; }
    }
  }
  signalStep(c, dt, player, ps) {
    if (c.next >= 0 && (c.signal -= dt) <= 0) {
      const to = c.next; c.next = -1;
      if (this.clearToMove(c, to, player, ps)) { this.lanes[to].push(c); c.lane = to; c.want = this.pace(c.type, to); }
    }
    const off = LANES[c.next >= 0 ? c.next : c.lane] - c.lat;
    c.blink = Math.abs(off) > 0.25 ? Math.sign(off) : 0; // which indicator is flashing
  }
  // four abreast: one driver presses on and another backs off until a lane opens
  breakWalls(ps) {
    const near = this.cars.filter(c => !c.out && c.crash <= 0 && wrapS(c.s - ps) > -30 && wrapS(c.s - ps) < 420);
    for (const t of [0, 1.6, 3.2, 4.8]) for (const c of near) { // now, and where everyone is heading
      const row = [null, null, null, null];
      for (const o of near) if (Math.abs(wrapS(o.s + o.v * t - c.s - c.v * t)) < o.type.len / 2 + ABREAST) row[o.lane] = row[o.lane] || o;
      if (row.some(o => !o)) continue;
      const room = (o, dir) => Math.min(200, ...near.filter(p => p !== o && p.lane === o.lane && wrapS(p.s - o.s) * dir > 0).map(p => Math.abs(wrapS(p.s - o.s))));
      const go = row.reduce((a, b) => (room(b, 1) > room(a, 1) ? b : a)), wait = row.filter(o => o !== go).reduce((a, b) => (room(b, -1) > room(a, -1) ? b : a));
      go.nudge = 12; go.nudgeT = 3.5; wait.nudge = -15; wait.nudgeT = 3.5;
    }
  }
  // the player shaves past: a horn, a flash of the high beams, a flinch or a dab of brake
  react(c, player) {
    const rel = c.rel, gapLat = Math.abs(player.lat - c.lat), closing = (player.v || 0) - c.v;
    if (rel > 6 && rel < 40) c.passed = false;
    if (!c.passed && rel < 3 && rel > -6 && gapLat < c.type.wid / 2 + 2.3 && closing > 12) {
      c.passed = true; const r = rnd();
      if (r < 0.45 && typeof snd !== 'undefined') snd.honk(clamp(1 - gapLat / 5, 0.25, 0.8), c.type.len > 7 ? 180 : 330 + (c.ti % 4) * 40);
      if (r > 0.3 && r < 0.75) c.flash = 0.9;
      if (!c.type.slow && r > 0.55) { c.swerve = Math.sign(c.lat - player.lat) * 0.55; c.react = 0.7; }
      if (r < 0.2) { c.nudge = -5; c.nudgeT = 0.8; }
    }
    if (c.rel > 8 && c.rel < 55 && gapLat < 1.6 && closing > 20 && c.flash <= 0 && rnd() < 0.004) c.flash = 0.5; // headlights filling the mirror
  }
  update(dt, player, ps) {
    this.centre = ps;
    for (const l of this.lanes) l.length = 0;
    for (const c of this.cars) { c.rel = wrapS(c.s - ps); if (c.crash <= 0 && !c.out) this.lanes[c.lane].push(c); }
    for (const l of this.lanes) { l.sort((a, b) => a.rel - b.rel); l.forEach((c, i) => { c.lead = l[i + 1] || null; }); }
    if ((this.clock += dt) > 0.12) { this.clock = 0; this.breakWalls(ps); }
    for (const c of this.cars) {
      if (c.crash > 0) {
        c.crash -= dt; c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.w * dt; const k = Math.pow(0.35, dt); c.vx *= k; c.vz *= k; c.w *= k;
        if (c.crash <= 0) this.spawn(c, 500, AHEAD);
        continue;
      }
      if (c.out) { if ((c.out -= dt) <= 0) this.spawn(c, 600, AHEAD); continue; }
      // car following: keep a time gap, brake harder the faster the gap is closing
      let gap = 1e4, ahead = c.v;
      if (c.lead) { gap = c.lead.rel - c.rel - (c.type.len + c.lead.type.len) / 2; ahead = c.lead.v; }
      // hold further back from a slow or stopped player, or the queue parks inside the chase camera
      if (c.rel < 0 && Math.abs(player.lat - c.lat) < 1.2 + c.type.wid / 2) { const room = 2.3 + 10 * clamp((20 - (player.v || 0)) / 20, 0, 1), g = -c.rel - c.type.len / 2 - room; if (g < gap) { gap = g; ahead = player.v || 0; } }
      c.nudgeT = Math.max(0, c.nudgeT - dt);
      const goal = Math.max(8, c.want + (c.nudgeT > 0 ? c.nudge : 0));
      const safe = 3 + Math.max(0, c.v * 0.9 + c.v * (c.v - ahead) / 8.5);
      const acc = clamp(3.2 * (1 - Math.pow(c.v / goal, 4) - Math.pow(safe / Math.max(gap, 1), 2)), -9, 3.2);
      c.v = Math.max(0, c.v + acc * dt); if (gap < 1.2) c.v = Math.min(c.v, ahead);
      c.braking = acc < -1.4;
      if ((c.think -= dt) <= 0) { c.think = rng(0.4, 0.9); if (c.next < 0) this.decide(c, player, ps); }
      this.signalStep(c, dt, player, ps);
      this.react(c, player);
      c.flash = Math.max(0, c.flash - dt); c.react = Math.max(0, c.react - dt);
      const rate = c.type.name === 'bike' ? 3.4 : c.type.slow ? 1.2 : 2.3, flinch = c.react > 0 ? c.swerve : 0;
      const target = clamp(LANES[c.lane] + flinch, -ROAD_HALF + 1, ROAD_HALF - 1);
      const slide = clamp(target - c.lat, -rate * dt, rate * dt); c.lat += slide; c.turn += ((dt > 0 ? Math.atan2(slide / dt, Math.max(c.v, 8)) : 0) - c.turn) * Math.min(1, dt * 6);
      c.s = (c.s + c.v * dt + W.L) % W.L; this.place(c);
      // left the window: come back at the other end
      const d = wrapS(c.s - ps);
      if (d < -BEHIND) this.spawn(c, 600, AHEAD); else if (d > AHEAD + 60) this.spawn(c, -BEHIND, -130);
    }
  }
  // only cars in front of the camera, or near enough to show in the mirror, are worth drawing.
  // The list stays sparse so each car keeps its index.
  render(night) {
    const p = camera.position, e = camera.matrixWorld.elements, near = camMode === 0 ? 160 : 45, seen = [];
    this.cars.forEach((c, i) => {
      if (c.out) return;
      const dx = c.x - p.x, dz = c.z - p.z;
      if (-dx * e[8] - dz * e[10] > -15 || dx * dx + dz * dz < near * near) seen[i] = c;
    });
    drawHoverTraffic(seen, performance.now() / 600, night);
  }
}

// ---------- collisions ----------
function circlesOf(x, z, yaw, len, hw) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), r = hw, off = Math.max(0, len / 2 - r - 0.1), out = [], n = Math.max(2, Math.ceil(off * 2 / (r * 1.3)));
  for (let i = 0; i <= n; i++) { const o = -off + off * 2 * i / n; out.push([x + sy * o, z + cy * o, r]); }
  return out;
}
function collideStatic(v, onHit) {
  const p = v.p, cs = circlesOf(v.x, v.z, v.yaw - v.beta * 0.5, p.len, p.halfW);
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
        const sy = Math.sin(v.ry), cy = Math.cos(v.ry); v.vx = sy * v.vf + cy * v.vl; v.vz = cy * v.vf - sy * v.vl;
      }
    }
  }
  if (hitMax > 1.5 && onHit) onHit(hitMax);
}
function collideTraffic(v, traffic, onHit) {
  const p = v.p, pc = circlesOf(v.x, v.z, v.yaw - v.beta * 0.5, p.len, p.halfW);
  for (const c of traffic.cars) {
    if (c.out) continue;
    const dx = c.x - v.x, dz = c.z - v.z, reach = c.type.len / 2 + 5; if (dx * dx + dz * dz > reach * reach) continue;
    const tc = circlesOf(c.x, c.z, c.yaw, c.type.len, c.type.wid / 2);
    for (const a of pc) for (const b of tc) {
      const ex = a[0] - b[0], ez = a[1] - b[1], d = Math.hypot(ex, ez), min = a[2] + b[2]; if (d >= min) continue;
      const nx = ex / (d || 1), nz = ez / (d || 1), pen = min - d;
      v.x += nx * pen * 0.55; v.z += nz * pen * 0.55; c.x -= nx * pen * 0.45; c.z -= nz * pen * 0.45;
      const cvx = c.crash > 0 ? c.vx : Math.sin(c.yaw) * c.v, cvz = c.crash > 0 ? c.vz : Math.cos(c.yaw) * c.v;
      const rvx = v.vx - cvx, rvz = v.vz - cvz, vn = rvx * nx + rvz * nz;
      if (vn < 0) {
        const m1 = p.mass, m2 = c.type.mass, j = -(1.25) * vn / (1 / m1 + 1 / m2);
        v.impulse(nx * j, nz * j, a[0] - v.x, a[1] - v.z);
        c.vx = cvx - nx * j / m2; c.vz = cvz - nz * j / m2; c.w += clamp(((b[0] - c.x) * (-nz * j) - (b[1] - c.z) * (-nx * j)) / (m2 * c.type.len * c.type.len / 10) * -1, -3, 3); c.crash = 7; c.v = 0;
        const sy = Math.sin(v.ry), cy = Math.cos(v.ry); v.vx = sy * v.vf + cy * v.vl; v.vz = cy * v.vf - sy * v.vl;
        onHit && onHit(-vn);
      }
    }
  }
}
