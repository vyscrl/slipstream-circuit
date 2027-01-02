'use strict';
// ---------- skid marks, smoke/dust/sparks, audio ----------
class Skids {
  constructor(scene, max = 4000) {
    this.max = max; this.i = 0; this.last = [null, null, null, null];
    this.pos = new Float32Array(max * 4 * 3); this.alpha = new Float32Array(max * 4);
    const idx = new Uint32Array(max * 6); for (let q = 0; q < max; q++) { const b = q * 4; idx.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], q * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute float alpha; varying float a; void main(){ a=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(0.02,0.02,0.025,a*0.62); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh); this.g = g;
  }
  add(w, x, z, nx, nz, a) {
    const l = this.last[w];
    if (a < 0.05) { this.last[w] = null; return; }
    if (l && Math.hypot(x - l.x, z - l.z) > 0.25 && Math.hypot(x - l.x, z - l.z) < 3) {
      const q = this.i * 12, h = 0.14, y = 0.035, k = this.i * 4;
      const p = this.pos; p[q] = l.x + l.nx * h; p[q + 1] = y; p[q + 2] = l.z + l.nz * h; p[q + 3] = l.x - l.nx * h; p[q + 4] = y; p[q + 5] = l.z - l.nz * h;
      p[q + 6] = x + nx * h; p[q + 7] = y; p[q + 8] = z + nz * h; p[q + 9] = x - nx * h; p[q + 10] = y; p[q + 11] = z - nz * h;
      this.alpha[k] = this.alpha[k + 1] = l.a; this.alpha[k + 2] = this.alpha[k + 3] = a;
      this.i = (this.i + 1) % this.max; this.g.attributes.position.needsUpdate = true; this.g.attributes.alpha.needsUpdate = true;
      this.last[w] = { x, z, nx, nz, a };
    } else if (!l || Math.hypot(x - l.x, z - l.z) >= 3) this.last[w] = { x, z, nx, nz, a };
  }
  break_() { this.last = [null, null, null, null]; }
}

class Particles {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0; this.P = new Float32Array(n * 3); this.V = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.sz = new Float32Array(n); this.kind = new Float32Array(n); this.sizeA = new Float32Array(n); this.alphaA = new Float32Array(n); this.col = new Float32Array(n * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.sizeA, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.alphaA, 1)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uScale: { value: 600 }, uTex: { value: W.tex.glowTex } },
      vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; varying float a; varying vec3 c; uniform float uScale; void main(){ a=alpha; c=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*uScale/(-mv.z); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D uTex; varying float a; varying vec3 c; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float t=a<0.0 ? pow(max(0.0,1.0-d),1.6) : texture2D(uTex,gl_PointCoord).a; gl_FragColor=vec4(c,t*abs(a)); }' });
    this.mesh = new THREE.Points(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.g = g; this.mat = m;
    for (let k = 0; k < n; k++) { this.life[k] = 0; this.P[k * 3 + 1] = -100; }
  }
  emit(kind, x, y, z, vx, vy, vz, life, size, r, g, b) {
    const k = this.i; this.i = (this.i + 1) % this.n;
    this.P[k * 3] = x; this.P[k * 3 + 1] = y; this.P[k * 3 + 2] = z; this.V[k * 3] = vx; this.V[k * 3 + 1] = vy; this.V[k * 3 + 2] = vz; this.life[k] = life; this.max[k] = life; this.sz[k] = size; this.kind[k] = kind; this.col[k * 3] = r; this.col[k * 3 + 1] = g; this.col[k * 3 + 2] = b;
  }
  update(dt) {
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) { this.alphaA[k] = 0; continue; }
      this.life[k] -= dt; const t = 1 - this.life[k] / this.max[k], kind = this.kind[k];
      this.P[k * 3] += this.V[k * 3] * dt; this.P[k * 3 + 1] += this.V[k * 3 + 1] * dt; this.P[k * 3 + 2] += this.V[k * 3 + 2] * dt;
      if (kind === 2) { this.V[k * 3 + 1] -= 9 * dt; this.sizeA[k] = this.sz[k]; this.alphaA[k] = 1 - t; if (this.P[k * 3 + 1] < 0.02) this.life[k] = 0; }
      else { this.V[k * 3] *= 1 - dt * 1.4; this.V[k * 3 + 2] *= 1 - dt * 1.4; this.V[k * 3 + 1] += 0.6 * dt; this.sizeA[k] = this.sz[k] * (1 + t * 3.2); this.alphaA[k] = (kind === 0 ? 0.42 : kind === 3 ? 0.2 : 0.34) * (1 - t) * Math.min(1, t * 8) * (kind === 3 ? -1 : 1); } // negative alpha: flat soft puff, no glowing core
    }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.size.needsUpdate = true; this.g.attributes.alpha.needsUpdate = true; this.g.attributes.color.needsUpdate = true;
  }
}

// ---------- audio ----------
class Sound {
  constructor() { this.ok = false; this.music = false; }
  init() {
    if (this.ok) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC(); this.master = a.createGain(); this.master.gain.value = 0.5; this.master.connect(a.destination);
    const comp = a.createDynamicsCompressor(); comp.connect(this.master); this.out = comp;
    const mk = (type, f) => { const o = a.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
    this.e1 = mk('sawtooth', 50); this.e2 = mk('square', 25); this.e3 = mk('triangle', 100);
    this.eLP = a.createBiquadFilter(); this.eLP.type = 'lowpass'; this.eLP.frequency.value = 600; this.eLP.Q.value = 0.8;
    this.eG = a.createGain(); this.eG.gain.value = 0;
    const sh = a.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 2.2); } sh.curve = cv;
    const g1 = a.createGain(), g2 = a.createGain(), g3 = a.createGain(); g1.gain.value = 0.5; g2.gain.value = 0.3; g3.gain.value = 0.3;
    this.e1.connect(g1); this.e2.connect(g2); this.e3.connect(g3); [g1, g2, g3].forEach(g => g.connect(sh)); sh.connect(this.eLP); this.eLP.connect(this.eG); this.eG.connect(this.out);
    // noise sources
    const buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = buf;
    const nz = () => { const s = a.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
    this.induct = nz(); this.iF = a.createBiquadFilter(); this.iF.type = 'bandpass'; this.iF.frequency.value = 900; this.iG = a.createGain(); this.iG.gain.value = 0; this.induct.connect(this.iF); this.iF.connect(this.iG); this.iG.connect(this.out);
    this.tire = nz(); this.tF = a.createBiquadFilter(); this.tF.type = 'bandpass'; this.tF.frequency.value = 1500; this.tF.Q.value = 5; this.tG = a.createGain(); this.tG.gain.value = 0; this.tire.connect(this.tF); this.tF.connect(this.tG); this.tG.connect(this.out);
    this.wind = nz(); this.wF = a.createBiquadFilter(); this.wF.type = 'lowpass'; this.wF.frequency.value = 500; this.wG = a.createGain(); this.wG.gain.value = 0; this.wind.connect(this.wF); this.wF.connect(this.wG); this.wG.connect(this.out);
    this.turbo = mk('sine', 1500); this.tbG = a.createGain(); this.tbG.gain.value = 0; this.turbo.connect(this.tbG); this.tbG.connect(this.out);
    this.ok = true;
  }
  resume() { if (this.ac && this.ac.state === 'suspended') this.ac.resume(); }
  burst(vol, f, dur) { if (!this.ok) return; const a = this.ac, s = a.createBufferSource(); s.buffer = this.noiseBuf; const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = f; const g = a.createGain(); g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur); s.connect(fl); fl.connect(g); g.connect(this.out); s.start(0, Math.random()); s.stop(a.currentTime + dur + 0.05); }
  // another driver's horn as you shave past
  honk(vol, f) { if (!this.ok) return; const a = this.ac, t = a.currentTime, g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.16, t + 0.02); g.gain.setValueAtTime(vol * 0.16, t + 0.22); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6); g.connect(this.out);
    for (const k of [1, 1.26]) { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k * 1.03, t); o.frequency.exponentialRampToValueAtTime(f * k * 0.94, t + 0.6); o.connect(g); o.start(t); o.stop(t + 0.62); } }
  horn(on) { if (!this.ok) return; if (on && !this.hornO) { const a = this.ac; this.hornO = [a.createOscillator(), a.createOscillator()]; this.hornG = a.createGain(); this.hornG.gain.value = 0.12; this.hornO.forEach((o, i) => { o.type = 'square'; o.frequency.value = i ? 392 : 311; o.connect(this.hornG); o.start(); }); this.hornG.connect(this.out); } else if (!on && this.hornO) { this.hornO.forEach(o => o.stop()); this.hornG.disconnect(); this.hornO = null; } }
  update(v, spec, cam) {
    if (!this.ok) return; const t = this.ac.currentTime, p = v.p, x = v.rpm / p.redline, hz = v.rpm / 60 * p.cyl, load = v.thr;
    const cab = cam === 0 ? 0.55 : 1;
    this.e1.frequency.setTargetAtTime(hz, t, 0.03); this.e2.frequency.setTargetAtTime(hz * 0.5, t, 0.03); this.e3.frequency.setTargetAtTime(hz * 2.01, t, 0.03);
    this.eLP.frequency.setTargetAtTime((350 + x * 1800 + load * 1400) * (cam === 0 ? 0.7 : 1.1), t, 0.05);
    this.eG.gain.setTargetAtTime((0.1 + load * 0.2 + x * 0.06) * (cam === 0 ? 0.8 : 1), t, 0.04);
    this.iF.frequency.setTargetAtTime(500 + x * 2500, t, 0.05); this.iG.gain.setTargetAtTime(load * 0.07 * (0.3 + x), t, 0.05);
    this.tbG.gain.setTargetAtTime(p.turbo ? Math.max(0, load - 0.2) * x * 0.012 : 0, t, 0.08); this.turbo.frequency.setTargetAtTime(1200 + x * 5200, t, 0.1);
    this.tF.frequency.setTargetAtTime(1100 + v.speed * 12, t, 0.06); this.tG.gain.setTargetAtTime(v.skid * v.skidVol * 0.11, t, 0.05);
    this.wF.frequency.setTargetAtTime(300 + v.speed * 12, t, 0.1); this.wG.gain.setTargetAtTime(Math.min(0.28, Math.pow(v.speed / 90, 1.5) * 0.3) * cab, t, 0.1);
    // exhaust pops on lift at high rpm / shift
    if (this.prevThr > 0.6 && v.thr < 0.2 && x > 0.5 && !this.popCool) { this.burst(0.2, 900, 0.18); this.popCool = 0.4; }
    if (this.prevGear != null && v.gear !== this.prevGear && v.gear > 0 && v.thr > 0.3) this.burst(0.14, 700, 0.12);
    this.popCool = Math.max(0, (this.popCool || 0) - 0.016); this.prevThr = v.thr; this.prevGear = v.gear;
  }
  // tiny synthwave radio
  startMusic() {
    if (!this.ok || this.music) return; this.music = true; const a = this.ac; this.mg = a.createGain(); this.mg.gain.value = 0.14; this.mg.connect(this.master);
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(this.mg); this.mus = lp;
    const roots = [45, 41, 43, 48], scale = [0, 3, 7, 10, 12, 15, 19, 22]; let step = 0, next = a.currentTime + 0.1; const bpm = 104, sp = 60 / bpm / 4;
    const note = (f, t, d, type, g) => { const o = a.createOscillator(), e = a.createGain(); o.type = type; o.frequency.value = f; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.01); e.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(e); e.connect(lp); o.start(t); o.stop(t + d + 0.05); };
    const m2f = m => 440 * Math.pow(2, (m - 69) / 12);
    this.musT = setInterval(() => {
      while (next < a.currentTime + 0.3) {
        const bar = Math.floor(step / 16) % 4, s = step % 16, r = roots[bar];
        if (s % 2 === 0) note(m2f(r - 12 + (s % 8 === 6 ? 7 : 0)), next, sp * 1.8, 'sawtooth', 0.5);
        const ar = scale[(s * 3 + bar) % 8]; if (s % 1 === 0) note(m2f(r + 12 + ar), next, sp * 0.9, 'square', 0.12);
        if (s === 0) [0, 7, 12, 15].forEach(i => note(m2f(r + i + 12), next, sp * 15, 'sawtooth', 0.07));
        if (s % 4 === 0) { const o = a.createOscillator(), e = a.createGain(); o.frequency.setValueAtTime(140, next); o.frequency.exponentialRampToValueAtTime(40, next + 0.12); e.gain.setValueAtTime(0.7, next); e.gain.exponentialRampToValueAtTime(0.001, next + 0.18); o.connect(e); e.connect(this.mg); o.start(next); o.stop(next + 0.2); }
        if (s % 8 === 4) { const sN = a.createBufferSource(); sN.buffer = this.noiseBuf; const e = a.createGain(); e.gain.setValueAtTime(0.3, next); e.gain.exponentialRampToValueAtTime(0.001, next + 0.14); sN.connect(e); e.connect(this.mg); sN.start(next, Math.random()); sN.stop(next + 0.16); }
        next += sp; step++;
      }
    }, 80);
  }
  stopMusic() { if (!this.music) return; this.music = false; clearInterval(this.musT); if (this.mg) this.mg.disconnect(); }
}

// ---------- precipitation: rain streaks (neon city) or snow flecks (alpine) ----------
class Precip {
  constructor(scene, kind) {
    this.kind = kind; this.n = kind === 'snow' ? 1800 : 2600; this.box = [50, 26, 50];
    this.p = new Float32Array(this.n * 3); for (let i = 0; i < this.n; i++) { this.p[i * 3] = (Math.random() - 0.5) * this.box[0]; this.p[i * 3 + 1] = Math.random() * this.box[1]; this.p[i * 3 + 2] = (Math.random() - 0.5) * this.box[2]; }
    this.pos = new Float32Array(this.n * 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.LineBasicMaterial({ color: kind === 'snow' ? 0xffffff : 0x9fb8ff, transparent: true, opacity: kind === 'snow' ? 1 : 0.2, depthWrite: false, fog: false });
    this.mesh = new THREE.LineSegments(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh); this.g = g;
  }
  update(dt, cam, vx, vz) {
    const rain = this.kind !== 'snow', fall = rain ? 26 : 2.6, len = rain ? 1.1 : 0.22, [bx, by, bz] = this.box;
    for (let i = 0; i < this.n; i++) {
      const o = i * 3, P = this.p;
      P[o + 1] -= fall * dt; P[o] -= vx * dt * 0.6; P[o + 2] -= vz * dt * 0.6; if (!rain) P[o] += Math.sin(P[o + 1] * 1.3 + i) * dt * 0.8;
      if (P[o + 1] < 0) P[o + 1] += by;
      let dx = P[o] - (cam.x % 1) * 0; // wrap relative to camera
      const wx = ((P[o] % bx) + bx) % bx - bx / 2, wz = ((P[o + 2] % bz) + bz) % bz - bz / 2;
      P[o] = wx; P[o + 2] = wz;
      const q = i * 6, x = cam.x + wx, y = P[o + 1] + Math.max(0, cam.y - 8), z = cam.z + wz;
      this.pos[q] = x; this.pos[q + 1] = y; this.pos[q + 2] = z; this.pos[q + 3] = x + vx * len * 0.03; this.pos[q + 4] = y + len; this.pos[q + 5] = z + vz * len * 0.03;
    }
    this.g.attributes.position.needsUpdate = true;
  }
}

// ---------- post-processing: HDR scene -> contact shade -> bloom, lamp streaks and haze -> sharpen, filmic curve and grade, motion blur, aberration, grain ----------
// bloom weights from half size down to 1/64: the small levels keep a lamp's colour and shape, the wide ones give a long soft tail
const BLOOM_LEVELS = [0.56, 0.5, 0.42, 0.33, 0.24, 0.2];
// Keep the soft light buffers within their own pixel budget as scene density climbs.
const softEffectScale = (w, h) => Math.min(1, Math.sqrt(1.35e6 / (w * h)));

class Post {
  constructor(renderer) {
    this.r = renderer; this.ok = false;
    try {
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scn = new THREE.Scene(); this.scn.add(this.quad);
      const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
      this.mDown = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 1 } }, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float thr;
        vec3 pre(vec3 c){
          // A single invalid HDR sample otherwise spreads through all four blur levels.
          if (!all(greaterThanEqual(c,vec3(0.0)))) return vec3(0.0);
          c = min(c, vec3(1000.0)); // an overflowed sample is infinite, and infinity scaled down is NaN
          float l = max(c.r,max(c.g,c.b));
          if(l>4.0){ c*=4.0/l; l=4.0; } // one very hot lamp must not grow into a white ball: dim it whole, so a tail lamp stays red
          float knee = clamp(l-thr+0.35,0.0,0.7); // eases in, so a surface near the limit does not flicker
          return c * max(l-thr,knee*knee/1.4) / max(l,1e-4);
        }
        // on the first step each tap is thresholded alone and the brightest count for less, so a one-pixel glint cannot flicker the glow
        void main(){ vec3 a=texture2D(t,vUv+px*vec2(-1.,-1.)).rgb, b=texture2D(t,vUv+px*vec2(1.,-1.)).rgb, c=texture2D(t,vUv+px*vec2(-1.,1.)).rgb, d=texture2D(t,vUv+px*vec2(1.,1.)).rgb;
          if(thr>0.0){ a=pre(a); b=pre(b); c=pre(c); d=pre(d);
            vec4 w=1.0/(1.0+0.35*vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b))));
            gl_FragColor=vec4((a*w.x+b*w.y+c*w.z+d*w.w)/dot(w,vec4(1.0)),1.0); }
          else gl_FragColor=vec4((a+b+c+d)*0.25,1.0); }` });
      // adds the levels back up from the smallest
      this.mUp = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { a: { value: null }, b: { value: null }, wa: { value: 1 }, wb: { value: 1 } }, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D a, b; uniform float wa, wb;
        void main(){ gl_FragColor=vec4(texture2D(a,vUv).rgb*wa+texture2D(b,vUv).rgb*wb,1.0); }` });
      // anamorphic streak: only the hottest part of the glow, drawn out sideways over three widening passes
      this.mStreak = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { t: { value: null }, dx: { value: 0 }, cut: { value: 0 } }, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float dx, cut;
        void main(){ vec3 s=vec3(0.0); for(float i=-4.0;i<=4.0;i++){ vec3 c=texture2D(t,vUv+vec2(i*dx,0.0)).rgb; if(cut>0.0){ float l=max(c.r,max(c.g,c.b)); c*=max(l-cut,0.0)/max(l,1e-4); } s+=c*(5.0-abs(i)); }
          gl_FragColor=vec4(s/25.0,1.0); }` });
      // night air: light hanging in the haze under each lamp and, on a wet road, its long mirrored streak. Quarter size
      this.mAtmo = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { t: { value: null }, horizon: { value: 0.5 }, beam: { value: 0 }, wet: { value: 0 }, time: { value: 0 } }, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float horizon, beam, wet, time;
        void main(){
          vec3 b=vec3(0.0), m=vec3(0.0);
          for(float i=0.0;i<14.0;i++){ float s=(i+0.5)/14.0; b+=texture2D(t,vUv+vec2((vUv.x-0.5)*0.1,0.2)*s).rgb*(1.0-s)*(1.0-s); }
          float dy=horizon-vUv.y;
          if(wet>0.0 && dy>0.0){
            float x=vUv.x+sin(vUv.y*310.0+time*5.0)*0.0022*min(dy*5.0,1.0), w=0.0;
            for(float i=0.0;i<16.0;i++){ float s=i/15.0, ry=horizon+dy*(0.6+2.2*s), k=1.0-abs(s-0.35); if(ry<1.0){ m+=texture2D(t,vec2(x,ry)).rgb*k; } w+=k; }
            m*=smoothstep(0.0,0.05,dy)*(1.0-smoothstep(0.2,0.5,dy))/w;
          }
          gl_FragColor=vec4(b/14.0*beam*smoothstep(0.12,0.45,vUv.y)+m*wet*3.0,1.0); // no beams hanging off glints near the bumper
        }` });
      this.mBlur = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 dir;
        void main(){ vec3 c=texture2D(t,vUv).rgb*0.2270270; c+=(texture2D(t,vUv+dir*1.3846).rgb+texture2D(t,vUv-dir*1.3846).rgb)*0.3162162; c+=(texture2D(t,vUv+dir*3.2308).rgb+texture2D(t,vUv-dir*3.2308).rgb)*0.0702703; gl_FragColor=vec4(c,1.0); }` });
      // contact shading for the cabin: occlusion from the interior's own depth, at half size
      this.mDepth = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
      this.mAO = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: { d: { value: null }, near: { value: 0.06 }, far: { value: 4 }, proj: { value: new THREE.Vector2(1, 1) }, px: { value: new THREE.Vector2() } }, fragmentShader: `varying vec2 vUv; uniform sampler2D d; uniform float near, far; uniform vec2 proj, px;
        float lin(vec2 u){ float z=texture2D(d,u).x; return near*far/(far-z*(far-near)); }
        vec3 at(vec2 u){ float z=lin(u); return vec3((u*2.0-1.0)*z/proj, -z); }
        void main(){
          float raw=texture2D(d,vUv).x; if(raw>=0.9999){ gl_FragColor=vec4(1.0); return; }
          vec3 p=at(vUv);
          vec3 ax=at(vUv+vec2(px.x,0.0))-p, bx=p-at(vUv-vec2(px.x,0.0)), ay=at(vUv+vec2(0.0,px.y))-p, by=p-at(vUv-vec2(0.0,px.y));
          vec3 n=normalize(cross(abs(ax.z)<abs(bx.z)?ax:bx, abs(ay.z)<abs(by.z)?ay:by));
          float spin=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))*6.2832, occ=0.0;
          for(float i=0.0;i<16.0;i++){
            float k=(i+0.5)/16.0, a=spin+i*2.39996, rad=0.075*sqrt(k);
            vec2 u=vUv+vec2(cos(a),sin(a))*rad*proj*0.5/(-p.z);
            vec3 v=at(u)-p; float l=length(v);
            occ+=max(dot(v/max(l,1e-4),n)-0.08,0.0)*(1.0-smoothstep(0.05,0.16,l));
          }
          gl_FragColor=vec4(vec3(clamp(1.0-occ/16.0*2.6,0.0,1.0)),1.0);
        }` });
      // contact shading for the street: where walls, kerbs, wheels and posts meet the ground, from the frame's own depth.
      // Half size; red is how open the spot is, green its distance, which the blur uses to stop at edges.
      const depthIn = { d: { value: null }, near: { value: 0.15 }, far: { value: 3600 }, proj: { value: new THREE.Vector2(1, 1) }, px: { value: new THREE.Vector2() } };
      this.mStreet = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: depthIn, fragmentShader: `varying vec2 vUv; uniform sampler2D d; uniform float near, far; uniform vec2 proj, px;
        float lin(vec2 u){ float z=texture2D(d,u).x; return near*far/(far-z*(far-near)); }
        vec3 at(vec2 u){ float z=lin(u); return vec3((u*2.0-1.0)*z/proj, -z); }
        void main(){
          float z0=lin(vUv); if(z0>140.0){ gl_FragColor=vec4(1.0,z0,0.0,1.0); return; }
          vec3 p=at(vUv);
          vec3 ax=at(vUv+vec2(px.x,0.0))-p, bx=p-at(vUv-vec2(px.x,0.0)), ay=at(vUv+vec2(0.0,px.y))-p, by=p-at(vUv-vec2(0.0,px.y));
          vec3 n=normalize(cross(abs(ax.z)<abs(bx.z)?ax:bx, abs(ay.z)<abs(by.z)?ay:by));
          vec2 cell=mod(floor(gl_FragCoord.xy),4.0); float spin=(cell.x+cell.y*4.0)*0.3927, occ=0.0;
          for(float i=0.0;i<12.0;i++){
            float k=(i+0.5+fract(spin*1.7)*0.5)/12.0, a=spin+i*2.39996, rad=1.7*k*k+0.06;
            vec2 o=vec2(cos(a),sin(a))*min(rad*0.5/z0,0.14)*proj;
            vec3 v=at(vUv+o)-p; float l=length(v);
            occ+=max(dot(v/max(l,1e-4),n)-0.1-0.0016*z0,0.0)*(1.0-smoothstep(rad*1.1,rad*2.6+0.15,l));
          }
          gl_FragColor=vec4(mix(pow(clamp(1.0-occ/12.0*2.7,0.0,1.0),1.25),1.0,smoothstep(70.0,140.0,z0)*0.7),z0,0.0,1.0);
        }` });
      this.mSmooth = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
        void main(){ vec2 c=texture2D(t,vUv).rg; float s=0.0, w=0.0; for(float y=-1.5;y<2.0;y++) for(float x=-1.5;x<2.0;x++){ vec2 q=texture2D(t,vUv+vec2(x,y)*px).rg; float k=max(0.0,1.0-abs(q.g-c.g)/(0.04*c.g+0.06)); s+=q.r*k; w+=k; } gl_FragColor=vec4(w>0.0?s/w:c.r,c.g,0.0,1.0); }` });
      this.streetAO = new URLSearchParams(location.search).get('ao') !== '0';
      // Bloom rays sample soft buffers. Integrate them on a matching grid and composite once.
      this.mRays = new THREE.ShaderMaterial({
        vertexShader: vs, depthTest: false, depthWrite: false,
        uniforms: {
          b1: { value: null }, b2: { value: null }, horizon: { value: 0.5 },
          grade: { value: 0 }, sunPos: { value: new THREE.Vector3() }, time: { value: 0 }
        },
        fragmentShader: `varying vec2 vUv; uniform sampler2D b1,b2;
        uniform float horizon,grade,time; uniform vec3 sunPos;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453); }
        void main(){
          vec3 c=vec3(0.0);
          if(grade>0.0 && distance(vUv,vec2(0.5,horizon))<0.8){ // light shafts streaming from the far end of the street
            vec2 vp=vec2(0.5,horizon); vec3 sh=vec3(0.0); float jit=h(vUv*417.0);
            for(float i=0.0;i<10.0;i++){ vec2 u=mix(vUv,vp,(i+jit)/10.0*0.7); sh+=texture2D(b2,u).rgb*(1.0-i/11.5); }
            c+=sh/10.0*vec3(1.0,0.82,0.55)*0.3*grade*(1.0-smoothstep(0.1,0.8,distance(vUv,vp)));
          }
          if(sunPos.z>0.0){ // low sun or moon: rays break around the skyline
            vec3 sr=vec3(0.0); float jit=h(vUv*531.0);
            for(float i=0.0;i<12.0;i++){ vec3 s=texture2D(b1,mix(vUv,sunPos.xy,(i+jit)/12.0*0.85)).rgb; sr+=s*(1.0-i/13.0); }
            c+=sr/12.0*vec3(1.0,0.85,0.68)*sunPos.z*0.7*(1.0-smoothstep(0.1,0.95,distance(vUv,sunPos.xy)));
          }
          gl_FragColor=vec4(c,1.0);
        }`
      });
      this.mComp = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: { street: { value: null }, streetAmt: { value: 0 }, airSun: { value: new THREE.Vector3() }, airCol: { value: new THREE.Color(0, 0, 0) }, valley: { value: new THREE.Vector2() }, proj: { value: new THREE.Vector2(1, 1) }, t: { value: null }, rays: { value: null }, raysAmt: { value: 0 }, halo: { value: null }, haze: { value: null }, streak: { value: null }, atmo: { value: null }, streakAmt: { value: 0 }, atmoAmt: { value: 0 }, sharp: { value: 0.75 }, exposure: { value: 1 }, bloom: { value: 0.3 }, blur: { value: 0 }, ca: { value: 0 }, time: { value: 0 }, vig: { value: 0.35 }, grain: { value: 0.035 }, night: { value: 0 }, wet: { value: 0 }, horizon: { value: 0.5 }, tint: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3(0, 0, 0) }, contrast: { value: 1 }, grade: { value: 0 }, zb: { value: null }, nf: { value: new THREE.Vector2(0.15, 3600) }, keep: { value: new THREE.Vector2() }, up: { value: new THREE.Vector4(0, 1, 0, 0) }, fxaa: { value: 0 }, px: { value: new THREE.Vector2() }, ao: { value: null }, aoAmt: { value: 0 } },
        fragmentShader: `varying vec2 vUv; uniform sampler2D t,rays,halo,haze,streak,atmo; uniform float raysAmt, streakAmt, atmoAmt, sharp; uniform float exposure,bloom,blur,ca,time,vig,grain,night,wet,horizon,contrast,grade,fxaa; uniform vec2 px; uniform vec3 tint,lift; uniform sampler2D ao, street, zb; uniform vec2 nf, keep; uniform vec4 up; uniform float aoAmt, streetAmt; uniform vec2 proj, valley; uniform vec3 airSun, airCol;
        // Uchimura's filmic curve: a short toe that keeps true black, a straight middle, and a long shoulder so highlights roll off
        vec3 film(vec3 x){ const float P=1.0,a=1.08,m=0.2,l=0.34,c=1.36; const float l0=((P-m)*l)/a, S0=m+l0, S1=m+a*l0, C2=(a*P)/(P-S1);
          vec3 w0=1.0-smoothstep(vec3(0.0),vec3(m),x), w2=step(vec3(m+l0),x), w1=1.0-w0-w2;
          return m*pow(x/m,vec3(c))*w0+(m+a*(x-m))*w1+(P-(P-S1)*exp(-C2*(x-S0)/P))*w2; }
        vec3 grade3(vec3 c){ c=max(c,0.0)*exposure*1.18; float pk=max(c.r,max(c.g,c.b));
          vec3 each=film(c), held=c/max(pk,1e-4)*film(vec3(pk)).r; // per channel, and with the hue held: half of each keeps neon coloured without going plastic
          return mix(each,held,0.45); }
        // edges are judged as the eye will see them: on linear light a dark kerb at night never counted as an edge at all
        float seen(vec3 c){ float l=max(dot(c,vec3(0.2126,0.7152,0.0722))*exposure,0.0); return sqrt(l/(1.0+l)); }
        float luma(vec2 u){ return seen(texture2D(t,u).rgb); }
        vec3 squash(vec3 c){ c=max(c,0.0); return c/(1.0+max(c.r,max(c.g,c.b))); } // HDR folded into 0..1, hue kept
        vec3 unsquash(vec3 c){ return c/max(1.0-max(c.r,max(c.g,c.b)),0.02); }
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453); }
        // what the camera rides with (the player's car, or the cabin round the driver) never smears, nor smears outwards
        float solid(vec2 u){ if(keep.x<=0.0 || abs(u.x-0.5)>keep.y) return 0.0; float z=texture2D(zb,u).x, l=nf.x*nf.y/(nf.y-z*(nf.y-nf.x));
          if(l>keep.x) return 0.0;
          // outside the cockpit the road right under the car is near too, and must still smear: keep only what stands above it
          return up.w>0.0 ? step(0.08, up.w+dot(up.xyz, vec3((u*2.0-1.0)/proj,-1.0)*l)) : 1.0; }
        void main(){
          vec2 d=vUv-0.5; float r2=dot(d,d);
          vec3 c=vec3(0.0);
          vec2 off=d*blur*0.045; vec2 cav=d*ca*(0.4+r2*3.0);
          float smear=length(off/px); // how many pixels the speed blur covers here: the middle of the frame stays sharp
          if(smear>1.25 && solid(vUv)>0.5) smear=0.0;
          if(smear>1.25){ float w=0.0, jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
            for(float i=0.0;i<7.0;i++){ vec2 u=vUv-off*((i+jit)/7.0-0.5); vec3 q=texture2D(t,u).rgb; if(all(greaterThanEqual(q,vec3(0.0)))){ float k=1.0-solid(u); c+=q*k; w+=k; } }
            c=w>0.0?c/w:texture2D(t,vUv).rgb; }
          else c=vec3(texture2D(t,vUv+cav).r, texture2D(t,vUv).g, texture2D(t,vUv-cav).b);
          // an invalid HDR sample (some thin geometry shades to NaN) draws as a black speck: borrow from beside it
          if(!all(greaterThanEqual(c,vec3(0.0)))){ c=texture2D(t,vUv+px*vec2(2.0,1.0)).rgb; if(!all(greaterThanEqual(c,vec3(0.0)))) c=texture2D(t,vUv-px*vec2(1.0,2.0)).rgb; smear=9.0; }
          bool smoothed=false;
          if(fxaa>0.5 && smear<=0.75){ // find the edge's direction from the corners and average along it
            float nw=luma(vUv+px*vec2(-.5,.5)), ne=luma(vUv+px*vec2(.5,.5)), sw=luma(vUv+px*vec2(-.5,-.5)), se=luma(vUv+px*vec2(.5,-.5)), m=luma(vUv);
            float lo=min(m,min(min(nw,ne),min(sw,se))), hi=max(m,max(max(nw,ne),max(sw,se)));
            if(hi-lo>max(0.035,hi*0.12)){
              vec2 dir=vec2((sw+se)-(nw+ne), (nw+sw)-(ne+se));
              dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+max((nw+ne+sw+se)*0.03,0.008)), -6.0, 6.0)*px;
              // averaged with the range folded down: a lamp ten times brighter than the wall behind it still gets a soft edge
              vec3 near2=0.5*(squash(texture2D(t,vUv-dir*0.1667).rgb)+squash(texture2D(t,vUv+dir*0.1667).rgb));
              vec3 far4=near2*0.5+0.25*(squash(texture2D(t,vUv-dir*0.5).rgb)+squash(texture2D(t,vUv+dir*0.5).rgb));
              float fl=seen(unsquash(far4));
              c=unsquash(fl<lo||fl>hi?near2:far4); // the wide pair is dropped where it ran off the edge
              smoothed=true;
            }
          }
          if(!smoothed && sharp>0.0 && smear<2.5){ // contrast-adaptive sharpen: strongest on soft detail, none on hard edges, never past the neighbours
            vec3 e=squash(texture2D(t,vUv).rgb), n=squash(texture2D(t,vUv+vec2(0.0,px.y)).rgb), s=squash(texture2D(t,vUv-vec2(0.0,px.y)).rgb), ea=squash(texture2D(t,vUv+vec2(px.x,0.0)).rgb), we=squash(texture2D(t,vUv-vec2(px.x,0.0)).rgb);
            vec3 mn=min(e,min(min(n,s),min(ea,we))), mx=max(e,max(max(n,s),max(ea,we)));
            vec3 amp=sqrt(clamp(min(mn,1.0-mx)/max(mx,vec3(1e-4)),0.0,1.0));
            float k=-amp.g/mix(8.0,4.6,sharp);
            vec3 o=clamp((e+(n+s+ea+we)*k)/(1.0+4.0*k),mn,mx);
            c=max(c+(unsquash(o)-unsquash(e))*(1.0-smoothstep(0.75,2.5,smear)),0.0);
          }
          if(aoAmt>0.0) c*=mix(1.0, texture2D(ao,vUv).r, aoAmt);
          float reach=1e4;
          if(streetAmt>0.0){
            vec2 sa=texture2D(street,vUv).rg; reach=sa.g; float lit=max(c.r,max(c.g,c.b))*exposure;
            c*=mix(1.0, sa.r, streetAmt*(1.0-smoothstep(0.9,2.0,lit))*smoothstep(1.3,2.6,sa.g)); // lamps and signs are never shaded; the cabin has its own pass
            // sunlight scattered by the air between: distance turns gold towards the sun
            vec3 viewRay=vec3((vUv*2.0-1.0)/proj,-1.0);
            float mu=max(dot(normalize(viewRay),airSun),0.0);
            if(reach<3000.0) c+=airCol*(pow(mu,6.0)*0.5+pow(mu,48.0)*0.7)*(1.0-exp(-reach*0.0016));
            if(valley.x>0.0 && reach<1600.0) {
              // Warm light in the lower valley and cooler air above the trees.
              float height=valley.y + dot(up.xyz,viewRay)*reach;
              float bank=1.0-smoothstep(7.0,65.0,max(height,0.0));
              float glow=pow(mu,5.0);
              float haze=valley.x*smoothstep(24.0,300.0,reach)*(0.27+0.73*bank);
              vec3 mist=mix(vec3(0.24,0.31,0.34),vec3(0.84,0.63,0.36),0.16+0.84*glow);
              c=mix(c,mist,haze);
            }
          }
          if(wet>0.0 && vUv.y<horizon){
            float dy=horizon-vUv.y; vec3 rf=vec3(0.0); float rw=0.0;
            for(float i=0.0;i<10.0;i++){ float k=1.0+i*0.2; float ry=horizon+dy*k; float wob=sin(vUv.x*90.0+i*2.0+time*6.0)*0.0012*(1.0+dy*6.0); if(ry>0.995) continue; rf+=texture2D(t,vec2(vUv.x+wob,ry)).rgb; rw+=1.0; }
            rf/=max(rw,1.0); float lum=dot(c,vec3(0.2126,0.7152,0.0722)); float road=1.0-clamp(lum*1.6,0.0,1.0);
            float fade=smoothstep(0.0,0.04,dy)*(1.0-smoothstep(0.12,0.42,dy));
            c+=rf*wet*road*fade*0.42;
          }
          float nk=smoothstep(0.35,0.9,night);
          vec3 bl=texture2D(halo,vUv).rgb; // every level, already summed
          bl=max(mix(vec3(dot(bl,vec3(0.2126,0.7152,0.0722))),bl,1.0+0.3*nk),0.0);
          c+=bl*bloom;
          if(nk>0.0){ // the widest glow again, thicker with distance: wet air around the lamps. Only lamps feed it, so black stays black
            c+=texture2D(haze,vUv).rgb*nk*bloom*0.38*mix(0.25,1.0,smoothstep(8.0,110.0,reach));
          }
          if(atmoAmt>0.0) c+=texture2D(atmo,vUv).rgb*atmoAmt*(1.0-0.6*clamp(dot(c,vec3(0.2126,0.7152,0.0722)),0.0,1.0));
          if(streakAmt>0.0) c+=texture2D(streak,vUv).rgb*vec3(0.75,0.9,1.2)*streakAmt;
          if(raysAmt>0.0) c+=texture2D(rays,vUv).rgb;
          if(grade>0.0){ vec2 dd=(vUv-vec2(0.5,horizon))*vec2(1.3,1.7); float m=exp(-dot(dd,dd)*16.0); c+=vec3(0.2,0.15,0.085)*m*grade*(1.0-0.6*night); } // lit mist at the end of the street
          c=grade3(c*tint+lift*0.2); c=mix(c,c*c*(3.0-2.0*c),(contrast-1.0)*1.6); // contrast as an S-curve, which cannot clip either end
          if(grade>0.0){ // teal shadows, amber highlights, soft filmic toe
            c=max(c,0.0); float l=dot(c,vec3(0.2126,0.7152,0.0722));
            vec3 g=c*mix(vec3(0.88,1.01,1.06),vec3(1.07,1.0,0.88),smoothstep(0.02,0.45,l));
            g=mix(g,g*g*(3.0-2.0*g),0.18*step(l,1.0));
            c=mix(c,g,grade);
          }
          if(nk>0.0){ // night film stock: teal in the shadows, amber in the highlights, richer colour where there is little, blacks lifted a hair
            c=max(c,0.0); float l=dot(c,vec3(0.2126,0.7152,0.0722));
            c*=mix(vec3(1.0),mix(vec3(0.66,1.08,1.22),vec3(1.14,1.0,0.82),smoothstep(0.012,0.3,l)),nk*0.9);
            c*=1.0-0.08*nk*(1.0-smoothstep(0.0,0.07,l)); // deeper blacks under the teal
            c+=vec3(0.0,0.00045,0.0008)*nk*(1.0-smoothstep(0.0,0.08,l));
            float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)); l=dot(c,vec3(0.2126,0.7152,0.0722));
            c=max(mix(vec3(l),c,1.0+nk*(0.06+0.22*(1.0-(mx-mn)/max(mx,1e-4)))),0.0);
          }
          c*=1.0-vig*smoothstep(0.18,0.75,r2*2.2);
          c=pow(max(c,0.0),vec3(1.0/2.2));
          c+=(h(vUv*vec2(1731.0,977.0))-0.5)*grain*(0.6+0.8*night);
          gl_FragColor=vec4(c,1.0);
        }` });
      this.w = 0; this.h = 0; this.samples = 2; this.ok = true;
    } catch (e) { this.ok = false; }
  }
  // multisampling is the dearest single thing here; a slow machine trades it for edge smoothing in the composite
  setSamples(n) { this.samples = n; if (this.rt && this.rt.samples !== undefined) { this.rt.samples = n; this.rt.dispose(); } }
  size(w, h) {
    if (!this.ok) return; w = Math.max(2, w | 0); h = Math.max(2, h | 0); if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    const gl2 = this.r.capabilities.isWebGL2;
    if (this.rt) this.rt.dispose();
    // the stencil bit is unused: asking for it is how r128 gives 24-bit depth instead of 16, which z-fought anything a few cm apart past 20 m
    const opt = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: true };
    // the same 24 bits, readable: the contact shade works from them
    if (gl2) { opt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type); opt.depthTexture.format = THREE.DepthStencilFormat; }
    this.rt = gl2 && THREE.WebGLMultisampleRenderTarget ? new THREE.WebGLMultisampleRenderTarget(w, h, opt) : new THREE.WebGLRenderTarget(w, h, opt);
    if (this.rt.samples !== undefined && gl2) this.rt.samples = this.samples;
    const scale = softEffectScale(w, h), effectW = w * scale | 0, effectH = h * scale | 0;
    if (effectW === this.effectW && effectH === this.effectH) return;
    this.effectW = effectW; this.effectH = effectH;
    const o2 = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
    // Above the effects budget, changes to scene resolution often leave these dimensions alone.
    const target = (buffer, w, h) => {
      if (!buffer) return new THREE.WebGLRenderTarget(w, h, o2);
      buffer.setSize(w, h);
      return buffer;
    };
    this.bA = this.bA || []; this.bB = this.bB || [];
    for (let i = 0; i < BLOOM_LEVELS.length; i++) {
      const bw = Math.max(2, effectW >> (i + 1)), bh = Math.max(2, effectH >> (i + 1));
      this.bA[i] = target(this.bA[i], bw, bh);
      this.bB[i] = target(this.bB[i], bw, bh);
    }
    for (const k of ['stA', 'stB', 'atm', 'rays']) this[k] = target(this[k], Math.max(2, effectW >> 2), Math.max(2, effectH >> 2));
  }
  occlusion(scene, camera, layer) {
    const r = this.r, w = Math.max(2, Math.min(960, this.w >> 1)), h = Math.max(2, Math.round(w * this.h / this.w));
    if (!this.dRT || this.dRT.width !== w || this.dRT.height !== h) {
      for (const k of ['dRT', 'aoA', 'aoB']) if (this[k]) this[k].dispose();
      const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: false };
      this.dRT = new THREE.WebGLRenderTarget(w, h, o); this.dRT.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      this.aoA = new THREE.WebGLRenderTarget(w, h, Object.assign({ depthBuffer: false }, o)); this.aoB = this.aoA.clone();
      this.dCam = new THREE.PerspectiveCamera();
    }
    const c = this.dCam; camera.updateMatrixWorld(); c.position.copy(camera.position); c.quaternion.copy(camera.quaternion); c.fov = camera.fov; c.aspect = camera.aspect; c.near = 0.06; c.far = 4; c.updateProjectionMatrix(); c.layers.set(layer);
    const old = scene.overrideMaterial; scene.overrideMaterial = this.mDepth; r.setRenderTarget(this.dRT); r.clear(); r.render(scene, c); scene.overrideMaterial = old;
    const u = this.mAO.uniforms; u.d.value = this.dRT.depthTexture; u.proj.value.set(c.projectionMatrix.elements[0], c.projectionMatrix.elements[5]); u.px.value.set(1 / w, 1 / h); this.pass(this.mAO, this.aoA);
    this.mBlur.uniforms.t.value = this.aoA.texture; this.mBlur.uniforms.dir.value.set(1 / w, 0); this.pass(this.mBlur, this.aoB);
    this.mBlur.uniforms.t.value = this.aoB.texture; this.mBlur.uniforms.dir.value.set(0, 1 / h); this.pass(this.mBlur, this.aoA);
  }
  // contact shade for the whole street, at half size. Returns the texture to multiply by
  contact(camera) {
    const scale = softEffectScale(this.w, this.h) * 0.5, e = camera.projectionMatrix.elements;
    const w = Math.max(2, this.w * scale | 0), h = Math.max(2, this.h * scale | 0);
    if (!this.sA || this.sA.width !== w || this.sA.height !== h) {
      if (this.sA) { this.sA.dispose(); this.sB.dispose(); }
      const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
      this.sA = new THREE.WebGLRenderTarget(w, h, o); this.sB = new THREE.WebGLRenderTarget(w, h, o);
    }
    const u = this.mStreet.uniforms; u.d.value = this.rt.depthTexture; u.near.value = camera.near; u.far.value = camera.far; u.proj.value.set(e[0], e[5]); u.px.value.set(1 / w, 1 / h);
    this.pass(this.mStreet, this.sA);
    this.mSmooth.uniforms.t.value = this.sA.texture; this.mSmooth.uniforms.px.value.set(1 / w, 1 / h); this.pass(this.mSmooth, this.sB);
    return this.sB.texture;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scn, this.cam); }
  render(scene, camera, p) {
    const r = this.r;
    if (!this.ok || !this.rt) { r.render(scene, camera); return; }
    // the cabin barely moves against the eye, so its contact shade can serve two frames
    if (p.aoLayer && (this.aoFor !== this.w || (this.aoTick = !this.aoTick))) { this.occlusion(scene, camera, p.aoLayer); this.aoFor = this.w; }
    r.setRenderTarget(this.rt); r.render(scene, camera);
    let src = this.rt.texture;
    const n = BLOOM_LEVELS.length;
    for (let i = 0; i < n; i++) {
      const tg = this.bA[i];
      this.mDown.uniforms.t.value = src; this.mDown.uniforms.px.value.set(0.25 / tg.width, 0.25 / tg.height); this.mDown.uniforms.thr.value = i === 0 ? p.threshold : 0;
      this.pass(this.mDown, tg);
      this.mBlur.uniforms.t.value = tg.texture; this.mBlur.uniforms.dir.value.set(1 / tg.width, 0); this.pass(this.mBlur, this.bB[i]);
      this.mBlur.uniforms.t.value = this.bB[i].texture; this.mBlur.uniforms.dir.value.set(0, 1 / tg.height); this.pass(this.mBlur, tg);
      src = tg.texture;
    }
    // sum the levels from the smallest up (the blur scratch targets are free by now)
    const up = this.mUp.uniforms;
    for (let i = n - 2; i >= 0; i--) { up.a.value = this.bA[i].texture; up.b.value = i === n - 2 ? this.bA[n - 1].texture : this.bB[i + 1].texture; up.wa.value = BLOOM_LEVELS[i]; up.wb.value = i === n - 2 ? BLOOM_LEVELS[n - 1] : 1; this.pass(this.mUp, this.bB[i]); }
    // streaks and hanging light only after dark; day frames skip both passes
    const night = typeof bare !== 'undefined' && bare ? 0 : sstep(0.35, 0.9, p.night), wet = p.wet || 0, horizon = p.horizon == null ? 0.5 : p.horizon, time = (performance.now() % 1000) / 1000;
    if (night > 0) {
      const s = this.mStreak.uniforms, px = 1 / this.stA.width;
      s.t.value = this.bA[0].texture; s.dx.value = px * 1.5; s.cut.value = 0.6; this.pass(this.mStreak, this.stA);
      s.t.value = this.stA.texture; s.dx.value = px * 5; s.cut.value = 0; this.pass(this.mStreak, this.stB);
      s.t.value = this.stB.texture; s.dx.value = px * 15; this.pass(this.mStreak, this.stA);
      const a = this.mAtmo.uniforms; a.t.value = this.bA[1].texture; a.horizon.value = horizon; a.beam.value = p.shaft === 0 ? 0 : 1; a.wet.value = wet; a.time.value = performance.now() / 1000 % 62.832; this.pass(this.mAtmo, this.atm);
    }
    const rayGrade = p.shaft === 0 ? 0 : (p.grade || 0) ** 2;
    const raysOn = rayGrade > 0 || (p.sun && p.sun.z > 0);
    if (raysOn) {
      const a = this.mRays.uniforms;
      a.b1.value = this.bA[0].texture; a.b2.value = this.bA[1].texture;
      a.horizon.value = horizon; a.grade.value = rayGrade; a.time.value = time;
      if (p.sun) a.sunPos.value.copy(p.sun); else a.sunPos.value.set(0, 0, 0);
      this.pass(this.mRays, this.rays);
    }
    const u = this.mComp.uniforms; u.t.value = this.rt.texture; u.rays.value = this.rays.texture; u.raysAmt.value = raysOn ? 1 : 0; u.halo.value = this.bB[0].texture; u.haze.value = this.bB[3].texture; u.streak.value = this.stA.texture; u.atmo.value = this.atm.texture;
    u.streakAmt.value = night * 0.7; u.atmoAmt.value = night * 0.7;
    u.exposure.value = r.toneMappingExposure; u.bloom.value = p.bloom; u.blur.value = p.blur; u.zb.value = this.rt.depthTexture || null; u.nf.value.set(camera.near, camera.far); u.keep.value.set(this.rt.depthTexture && p.keepZ ? p.keepZ : 0, p.keepW || 0); { const v = camera.matrixWorldInverse.elements; u.up.value.set(v[4], v[5], v[6], p.camY || 0); u.proj.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]); } u.ca.value = p.ca; u.time.value = time; u.night.value = p.night; u.vig.value = p.vig; u.wet.value = wet; u.horizon.value = horizon; if (p.tint) u.tint.value.copy(p.tint); else u.tint.value.set(1, 1, 1); if (p.lift) u.lift.value.copy(p.lift); u.contrast.value = p.contrast || 1; u.grade.value = p.grade || 0; u.fxaa.value = this.samples ? 0 : 1; u.px.value.set(1 / this.w, 1 / this.h);
    const street = this.streetAO && scene === W.scene && this.rt.depthTexture ? this.contact(camera) : null, k = W.tod || {}, look = street ? LIGHT.bloom * (k.bloom === undefined ? 1 : k.bloom) : 1;
    u.street.value = street; u.streetAmt.value = street ? 0.95 : 0; u.bloom.value = p.bloom * look; u.grade.value *= u.grade.value; // below full strength the amber and teal drop away fast
    if (street) { const e = camera.projectionMatrix.elements; u.proj.value.set(e[0], e[5]); u.airSun.value.copy(W.sunDir).transformDirection(camera.matrixWorldInverse); u.airCol.value.copy(k.sun).multiplyScalar(k.sunI * 0.07 * (1 - W.night)); }
    const alpine = scene === W.scene && W.map.passo;
    u.valley.value.set(alpine ? 0.46 * (1 - p.night) : 0, camera.position.y);
    u.grain.value = alpine ? 0.013 : 0.035;
    u.sharp.value = alpine ? 0.46 : 0.75;
    if (alpine) {
      u.tint.value.x *= 0.98; u.tint.value.z *= 1.10;
      u.exposure.value *= 0.84; u.blur.value *= 0.73; u.ca.value *= 0.55;
    }
    u.aoAmt.value = p.aoLayer ? 0.92 : 0; u.ao.value = p.aoLayer ? this.aoA.texture : null;
    this.pass(this.mComp, null);
  }
}
