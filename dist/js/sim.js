'use strict';
// ---------- vehicle dynamics (bicycle model w/ weight transfer, friction circle, gearbox) ----------
const G = 9.81;
// handling feel. Arrays are indexed by assist level: 0 off, 1 sport, 2 full.
const HANDLING = {
  lockLow: 0.58, lockSlip: 0.05,          // parking lock (rad); steering kept beyond the grip-limited cornering angle
  caster: [0.3, 0.55, 0.75], casterDead: 0.08, // self-aligning countersteer per rad of rear slip past the dead zone
  loadSens: 0.16,                         // grip coefficient lost per 100% extra axle load
  yawDamp: [3.5, 6, 9],
  settle: [14, 20, 26],                   // high-speed damping of yaw the path does not need; zero in a steady corner
  catchAt: [9, 0.36, 0.3], catchDrift: 0.28, catchRate: [0, 45, 70], // slide angle where yaw catch begins, extra angle in a held drift, strength
  hbGrab: 20, hbRelease: 12,              // rear grip returns progressively after the handbrake
  driftRear: [0.3, 0.5],                  // rear grip given up in a powered drift: RWD or assists off, AWD with assists
};
function makeGears(p) {
  const R = p.wheelR, wmax = p.redline * TAU / 60, top = p.topKmh / 3.6 * 1.04, g1 = p.g1 / 3.6, n = p.gears;
  const out = [];
  for (let i = 0; i < n; i++) { const v = g1 * Math.pow(top / g1, i / (n - 1)); out.push(wmax * R / v); }
  return out;
}
class Vehicle {
  constructor(spec) { this.setSpec(spec); this.reset(0, 0, 0); }
  setSpec(spec) {
    const p = this.p = Object.assign({}, spec.phys); this.spec = spec;
    p.wheelR = spec.rR; p.L = spec.wbHalf * 2; p.a = p.L * (1 - p.wf); p.b = p.L - p.a;   // CG→front, CG→rear
    p.Iz = p.mass * p.a * p.b * 1.18; p.gearRatios = makeGears(p); p.finalEff = 0.9;
    p.len = spec.zMax - spec.zMin; p.halfW = 0.95;
  }
  reset(x, z, yaw) {
    Object.assign(this, { x, z, yaw, vf: 0, vl: 0, r: 0, steer: 0, steerIn: 0, thr: 0, brk: 0, hb: 0, gear: 1, rpm: 900, cut: 0, ax: 0, ay: 0, pitch: 0, roll: 0, pitchV: 0, rollV: 0, slipF: 0, slipR: 0, spin: 0, wheelRot: 0, reverse: false, onSurf: 0, inWater: 0, kick: 0, shift: 0, auto: true, assist: 2, boost: 0, lastGear: 1, hit: 0, lockup: 0, nitro: 0.35, boosting: 0, flick: 0, steerHold: 0, dh: 0, driftAng: 0, drifting: false, latG: 0, lonG: 0 });
    this.wx = 0; this.wz = 0; this.speed = 0;
  }
  torque(rpm, thr) {
    const p = this.p, x = rpm / p.redline, w = Math.max(rpm, 400) * TAU / 60;
    let t = p.tq * (0.42 + 0.58 * sstep(0.06, 0.4, x)) * (1 - 0.3 * sstep(0.82, 1.0, x));
    t = Math.min(t, p.kw * 1000 / w);
    if (rpm > p.redline * 0.985) t = 0;
    return t * thr;
  }
  step(dt, inp, surf) {
    const p = this.p, m = p.mass, L = p.L, a = p.a, b = p.b;
    const fwdSpeed = this.vf;
    // pedals w/ reverse logic
    let thr = inp.thr, brk = inp.brk;
    if (this.auto) {
      if (this.reverse) { if (inp.brk > 0.05 && fwdSpeed < 0.8) { thr = inp.brk; brk = inp.thr; } else if (inp.thr > 0.05 && fwdSpeed > -0.8) { this.reverse = false; } else { thr = inp.brk; brk = inp.thr; } }
      else if (inp.brk > 0.05 && fwdSpeed < 0.8 && inp.thr < 0.05) { this.reverse = true; thr = inp.brk; brk = 0; }
    }
    this.thr += (thr - this.thr) * Math.min(1, dt * (thr > this.thr ? 9 : 14));
    this.brk += (brk - this.brk) * Math.min(1, dt * 18);
    this.hb += ((inp.hb ? 1 : 0) - this.hb) * Math.min(1, dt * (inp.hb ? HANDLING.hbGrab : HANDLING.hbRelease));
    // weight-shift flick: a fast steering reversal while on the gas unsettles the rear (pendulum drift entry)
    { const sp0 = Math.abs(this.vf), st = inp.steer; this.flick = Math.max(0, this.flick - dt * 1.8);
      const sg = Math.abs(st) > 0.3 ? Math.sign(st) : 0;
      if (sg && this.steerHold && sg !== this.steerHold && this.thr > 0.3 && sp0 > 12) this.flick = Math.min(1, this.flick + 0.85 * (1 - clamp((sp0 - 30) / 22, 0, 1)));
      if (sg) this.steerHold = sg; }
    this.dh += (((this.drifting || this.hb > 0.5) && this.thr > 0.45 && this.vf > 8 && this.assist < 3 ? 1 : 0) - this.dh) * Math.min(1, dt * 4);
    // nitro
    { const want = inp.nitro && this.nitro > 0.01 && this.vf > 3 && !this.reverse ? 1 : 0;
      this.boosting += (want - this.boosting) * Math.min(1, dt * 5); if (want) this.nitro = Math.max(0, this.nitro - dt * 0.17); }
    // steering
    const spd = Math.abs(this.vf);
    const asLevel = this.assist, slipRear = Math.atan2(this.vl - b * this.r, Math.max(spd, 3));
    // full input asks for roughly the angle the tyres can use; slides, handbrake turns and countersteer get the wide lock back
    const wide = lerp(HANDLING.lockLow, 0.075, Math.pow(clamp(spd / 75, 0, 1), 0.65)) * (1 + 0.12 * this.hb);
    const useful = Math.min(wide, L * (p.mu * G + p.mu * p.down * spd * spd / m) / Math.max(spd * spd, 1) + HANDLING.lockSlip);
    const counter = inp.steer * slipRear < 0 ? sstep(0.1, 0.3, Math.abs(slipRear)) : 0;
    const maxS = lerp(useful, wide, Math.max(clamp(this.hb, 0, 1), this.dh, counter));
    let target = inp.steer * maxS;
    if (this.vf > 5) {
      const past = Math.sign(slipRear) * Math.max(0, Math.abs(slipRear) - HANDLING.casterDead);
      target += clamp(-past * HANDLING.caster[asLevel] * (1 - 0.75 * this.hb) * (1 - 0.55 * this.dh), -wide * 0.8, wide * 0.8);
    }
    const rate = (Math.abs(target) > Math.abs(this.steer) ? 3.2 : 6.5);
    this.steer += clamp(target - this.steer, -rate * dt * 0.6 * 1.6, rate * dt * 0.6 * 1.6);
    const d = this.steer, cd = Math.cos(d), sd = Math.sin(d);
    // gearbox
    const R = p.wheelR, gr = p.gearRatios;
    if (this.reverse) this.gear = -1; else if (this.gear < 1) this.gear = 1;
    if (this.auto && !this.reverse) {
      if (this.shift <= 0) {
        if (this.rpm > p.redline * (0.9 + 0.05 * this.thr) && this.gear < gr.length) { this.gear++; this.shift = 0.2; }
        else if (this.gear > 1 && this.rpm < p.redline * 0.36 + (this.thr > 0.6 ? 0.1 * p.redline : 0)) { this.gear--; this.shift = 0.1; }
      }
    } else if (!this.reverse && this.manualReq) { this.gear = clamp(this.gear + this.manualReq, 1, gr.length); this.shift = 0.15; this.manualReq = 0; }
    this.shift = Math.max(0, this.shift - dt);
    const ratio = (this.gear < 0 ? gr[0] * 0.9 : gr[this.gear - 1]) * p.finalEff * 1;
    const wheelRpm = Math.abs(this.vf) / R * ratio * 60 / TAU;
    // axle loads
    const down = p.down * this.vf * this.vf, W0 = m * G + down;
    const tr = clamp(this.ax, -14, 14) * m * (p.h || 0.5) / L;
    let Fzf = clamp(m * G * b / L + down * 0.42 - tr, W0 * 0.12, W0 * 0.88), Fzr = W0 - Fzf;
    // tyre load sensitivity: the loaded axle gains less grip than weight, the light one keeps a little more
    const sens = (Fz, rest) => 1 - HANDLING.loadSens * clamp(Fz / rest - 1, -0.6, 0.6);
    const sF = sens(Fzf, m * G * b / L + down * 0.42), sR = sens(Fzr, m * G * a / L + down * 0.58);
    // drive
    const grip = surf.grip, mu = p.mu * grip;
    let rpmTarget = Math.max(p.idle, wheelRpm);
    if (this.cut > 0) this.cut -= dt;
    let Tq = this.torque(this.rpm, Math.max(this.thr, this.boosting)) * (this.shift > 0 ? 0.0 : 1) * (p.turbo ? 1 + 0.0 : 1);
    let Fdrive = Tq * ratio / R * (this.gear < 0 ? -1 : 1) * (1 + 0.5 * this.boosting);
    { const vt = p.topKmh / 3.6 * (1 + 0.07 * this.boosting); if (this.vf > vt) Fdrive *= clamp(1 - (this.vf - vt) / 1.5, 0, 1); }
    const driveLoad = p.awd ? W0 : Fzr, Fcap = mu * driveLoad;
    let spinF = 0;
    if (Math.abs(Fdrive) > Fcap * 0.96) {
      spinF = clamp(Math.abs(Fdrive) / (Fcap * 0.96) - 1, 0, 1.2);
      const tc = this.assist === 2 ? 0.92 : this.assist === 1 ? 0.97 : 1;   // traction control
      Fdrive = Math.sign(Fdrive) * Fcap * (spinF > 0.0 ? tc * (0.98 - Math.min(0.22, spinF * 0.12)) : 1);
      if (this.assist === 2) spinF *= 0.35;
    }
    this.spin += (spinF - this.spin) * Math.min(1, dt * 10);
    // engine rpm model
    const launch = p.idle + this.thr * (p.redline * 0.55 - p.idle) * (1 - clamp(Math.abs(this.vf) / 8, 0, 1)) + this.spin * p.redline * 0.15;
    rpmTarget = Math.max(rpmTarget * (1 + this.spin * 0.25), launch);
    this.rpm += (rpmTarget - this.rpm) * Math.min(1, dt * (rpmTarget > this.rpm ? 14 : 7));
    this.rpm = clamp(this.rpm, p.idle, p.redline);
    if (this.rpm >= p.redline * 0.995) { this.limiter = 0.08; }
    // brakes (front-biased) + handbrake
    const bf = this.brk * p.brake * mu * 0.62 * 1.0 / 1.0;
    const brakeF = Math.min(this.brk * p.brake * m * G * 0.95, mu * W0 * 0.98 * p.brake / p.brake);
    let FxBrake = -Math.sign(this.vf || 0) * brakeF;
    const hbF = this.hb * Math.min(mu * Fzr * 0.8, 9000) * 0.4;
    FxBrake += -Math.sign(this.vf || 0) * hbF * (Math.abs(this.vf) > 0.3 ? 1 : 0);
    if (Math.abs(this.vf) < 0.35 && this.thr < 0.05) FxBrake = 0;
    const absLock = Math.max(0, this.brk * p.brake * 0.95 * m * G / (mu * W0) - 1);
    // drag
    const vtot = Math.hypot(this.vf, this.vl);
    const Fdrag = -0.5 * 1.2 * p.cd * p.area * vtot * this.vf - surf.roll * m * G * Math.sign(this.vf) * clamp(Math.abs(this.vf), 0, 1) - surf.drag * m * this.vf;
    // lateral tire forces
    const vlf = this.vl + a * this.r, vlr = this.vl - b * this.r, vfs = Math.max(Math.abs(this.vf), 3.0);
    const vlatW = vlf * cd - this.vf * sd, vlongW = this.vf * cd + vlf * sd;
    let af = Math.atan2(vlatW, Math.max(Math.abs(vlongW), 3.0)), ar = Math.atan2(vlr, vfs);
    const usedF = Math.abs(FxBrake) * 0.62 / (mu * Fzf + 1), usedR = (Math.abs(p.awd ? Fdrive * 0.62 : Fdrive) + Math.abs(FxBrake) * 0.38) / (mu * Fzr + 1);
    const circ = u => Math.sqrt(Math.max(0.12, 1 - Math.min(u, 0.97) * Math.min(u, 0.97)));
    let FmaxF = mu * sF * Fzf * circ(usedF) * (p.b2 || 1) * 0.5 * 2 * (1 - 0.15 * absLock), FmaxR = mu * sR * Fzr * circ(usedR) * (1 - 0.1 * this.spin) * (1 - 0.8 * this.hb) * (1 - (p.awd && asLevel ? HANDLING.driftRear[1] : HANDLING.driftRear[0]) * this.dh) * (1 - this.flick * (this.assist === 2 ? 0.12 : this.assist === 1 ? 0.28 : 0.42));
    const B = p.B, Cc = 1.4;
    const tire = (al, Fm) => -Fm * Math.sin(Cc * Math.atan(B * al));
    const Fyf = tire(af, FmaxF), Fyr = tire(ar, FmaxR);
    // equations of motion
    let Fx = Fdrive + FxBrake + Fdrag - Fyf * sd;
    let Fy = Fyf * cd + Fyr;
    const axB = Fx / m + this.vl * this.r, ayB = Fy / m - this.vf * this.r;
    let tz = a * Fyf * cd - b * Fyr;
    // yaw damping + ESC assist
    tz -= this.r * m * HANDLING.yawDamp[asLevel] * (1 - 0.75 * Math.max(this.hb, this.dh));
    if (this.vf > 12) {
      const extra = this.r - Fy / m / this.vf, closing = extra * this.vl > 0;   // extra yaw swings the slide open, unless it is already closing
      const ease = closing ? 1 - sstep(0.03, 0.2, Math.abs(this.vl) / this.vf) : 1;
      tz -= extra * m * HANDLING.settle[asLevel] * sstep(12, 45, this.vf) * ease * (1 - clamp(Math.max(this.hb, this.dh), 0, 1));
    }
    this.r += tz / p.Iz * dt;
    // yaw catch: solved implicitly so it only ever removes rotation and cannot kick the car the other way
    if (spd > 6) {
      const over = clamp(Math.abs(ar) - HANDLING.catchAt[asLevel] - HANDLING.catchDrift * this.dh, 0, 0.5) * (1 - clamp(this.hb, 0, 1));
      this.r /= 1 + dt * HANDLING.catchRate[asLevel] * over * m / p.Iz * 10 / Math.max(Math.abs(this.r), 0.25);
    }
    this.vf += axB * dt; this.vl += ayB * dt;
    // standstill hold
    if (Math.abs(this.vf) < 0.25 && this.thr < 0.04 && this.hb < 0.1) { this.vf *= 1 - Math.min(1, dt * 10); this.vl *= 1 - Math.min(1, dt * 10); this.r *= 1 - Math.min(1, dt * 8); }
    if (Math.abs(this.vf) < 3.2) { const k = Math.min(1, dt * 3.5); this.vl *= 1 - k * 0.4; }
    // accel for body motion
    this.ax += (Fx / m - this.ax) * Math.min(1, dt * 8); this.ay += (Fy / m - this.ay) * Math.min(1, dt * 8);
    this.slipF = af; this.slipR = ar;
    this.skid = clamp(Math.max(Math.abs(ar) - 0.12, Math.abs(af) - 0.16, 0) * 3.5 + this.spin * 0.9 + absLock * 0.7 + (this.hb > 0.4 && spd > 4 ? 0.8 : 0), 0, 1) * (spd > 2.5 || this.spin > 0.2 ? 1 : 0);
    this.latG = Fy / m / G; this.lonG = axB / G;
    this.driftAng = this.vf > 7 ? Math.atan2(this.vl, this.vf) : 0;
    this.drifting = Math.abs(this.driftAng) > 0.2 && this.vf > 8;
    if (this.drifting) this.nitro = Math.min(1, this.nitro + dt * 0.1 * clamp(Math.abs(this.driftAng) / 0.5, 0, 1));
    // integrate position
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    this.vx = sy * this.vf + cy * this.vl; this.vz = cy * this.vf - sy * this.vl;
    this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.r * dt;
    this.speed = Math.hypot(this.vx, this.vz);
    this.wheelRot += this.vf / R * dt * (1 + this.spin * 0.5);
    // body attitude springs
    const tp = clamp(-this.ax * 0.0055, -0.07, 0.07), tr2 = clamp(this.ay * 0.004 + (this.kick || 0), -0.09, 0.09);
    this.pitchV += ((tp - this.pitch) * 120 - this.pitchV * 14) * dt; this.pitch += this.pitchV * dt;
    this.rollV += ((tr2 - this.roll) * 120 - this.rollV * 13) * dt; this.roll += this.rollV * dt;
    this.kick = (this.kick || 0) * Math.pow(0.001, dt);
    this.fwdSpeed = this.vf;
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
    const type = TRAFFIC_TYPES[(rnd() * TRAFFIC_TYPES.length) | 0], lane = (rnd() * 4) | 0, dir = lane >= 2 ? 1 : -1;
    const lat = [-5.25, -1.8, 1.8, 5.25][lane];
    let s = (i + rnd() * 0.8) / count * W.L; if (avoidS != null) s = avoidS;
    const c = this.cars[i] || (this.cars[i] = {});
    Object.assign(c, { type, ti: TRAFFIC_TYPES.indexOf(type), lane, dir, lat, s, v: 0, vmax: (lane % 2 ? 24 : 15) * rng(0.8, 1.15), color: C(TRAFFIC_COLORS[(rnd() * TRAFFIC_COLORS.length) | 0]), crash: 0, nmF: undefined, nmGap: 99, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, w: 0, wheel: 0 });
    c.v = c.vmax * 0.9; this.place(c);
  }
  place(c) {
    const q = posAt(c.s, c.lat); c.x = q.x; c.z = q.z; c.yaw = Math.atan2(q.tx * c.dir, q.tz * c.dir);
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
      c.v += clamp(Math.min(want, c.vmax) - c.v, -14 * dt, 3 * dt);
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
