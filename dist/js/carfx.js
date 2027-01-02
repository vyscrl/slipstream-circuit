'use strict';
// ---------- how the car feels and reads: near-miss kick, brake-light trails, hot tips, night rim light, billboard bounce ----------
// Loaded after main.js. Looks only: score stays distance only.
const CARFX = { kick: 0, side: 1, heat: 0, joint: 0, scan: 0, n: 16, rim: { value: new THREE.Color(0, 0, 0) } };

traffic.react = (base => function (c, player) {
  const was = c.passed;
  base.call(this, c, player);
  if (was || !c.passed || state !== 'drive') return;
  const close = clamp(1 - (Math.abs(player.lat - c.lat) - c.type.wid / 2 - 0.9) / 1.4, 0.25, 1);
  CARFX.kick = Math.max(CARFX.kick, close); CARFX.side = Math.sign(c.lat - player.lat) || 1;
  CARFX.heat = Math.min(1, CARFX.heat + close * 0.6);
  const gap = Math.abs(player.lat - c.lat) - c.type.wid / 2 - 0.95; // metres between the two flanks
  if (gap > -0.1 && gap < 1.1 && veh.speed > 22 && typeof HUD !== 'undefined') HUD.nearMiss(gap);
  camState.shake = Math.max(camState.shake, close * 0.45);
})(traffic.react);

Post.prototype.render = (base => function (sc, cam, p) {
  if (state === 'drive') {
    const k = CARFX.kick, fast = clamp((veh.speed * MPH - 130) / 70, 0, 1);
    p.blur += k * (camMode === 0 ? 0.3 : 0.75); p.ca += k * 0.004 + fast * 0.0025; p.vig += k * 0.14 + fast * 0.04;
  }
  return base.call(this, sc, cam, p);
})(Post.prototype.render);

// two short ribbons of red light left behind the tail lamps under braking
(() => {
  const n = CARFX.n, pos = new Float32Array(n * 4 * 3), col = new Float32Array(n * 4 * 3), idx = [];
  for (let side = 0; side < 2; side++) for (let i = 0; i < n - 1; i++) { const q = side * n * 2 + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  m.frustumCulled = false; m.visible = false; scene.add(m);
  CARFX.trail = { m, g, pos, col, pts: [[], []], lit: 0 };
  const soft = canvasTex(64, 64, x => { const r = x.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, '#fff'); r.addColorStop(0.3, '#ffb060'); r.addColorStop(1, '#000'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); }, { repeat: false });
  CARFX.tips = [-1, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); s.visible = false; scene.add(s); return s; });
})();

const carfxPoint = new THREE.Vector3();
function updateTrails(dt, hw, rear) {
  const T = CARFX.trail, n = CARFX.n, braking = veh.brk > 0.15 && veh.speed > 12 && state === 'drive';
  T.lit += ((braking ? 1 : 0) - T.lit) * Math.min(1, dt * (braking ? 14 : 3));
  T.m.visible = T.lit > 0.02 && camMode !== 0;
  for (let side = 0; side < 2; side++) {
    const pts = T.pts[side];
    cur.body.localToWorld(carfxPoint.set((side ? 1 : -1) * hw * 0.78, 0.74, rear + 0.06));
    if (pts.length && pts[0].distanceToSquared(carfxPoint) > 100) pts.length = 0; // teleport or reset
    pts.unshift(pts.length === n ? pts.pop().copy(carfxPoint) : carfxPoint.clone());
    for (let i = 0; i < n; i++) {
      const raw = pts[Math.min(i, pts.length - 1)], o = (side * n * 2 + i * 2) * 3;
      const d = raw.distanceTo(pts[0]), p = d > 1.4 ? carfxPoint.copy(pts[0]).lerp(raw, 1.4 / d) : raw; // a few metres of smear, at any frame rate
      const fade = T.lit * Math.pow(Math.max(0, 1 - d / 1.4), 1.6) * (1 - i / (n - 1));
      for (let e = 0; e < 2; e++) {
        T.pos[o + e * 3] = p.x; T.pos[o + e * 3 + 1] = p.y + (e ? 0.03 : -0.03); T.pos[o + e * 3 + 2] = p.z;
        T.col[o + e * 3] = fade * 1.7; T.col[o + e * 3 + 1] = fade * 0.05; T.col[o + e * 3 + 2] = fade * 0.03;
      }
    }
  }
  T.g.attributes.position.needsUpdate = T.g.attributes.color.needsUpdate = true;
}

// a cool edge on the player's paint at night, so the silhouette stands off dark road
function addRim(m) {
  m.userData.rim = true;
  const before = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), had = key();
  m.onBeforeCompile = function (sh, r) {
    before.call(this, sh, r);
    sh.uniforms.uRim = CARFX.rim;
    sh.fragmentShader = 'uniform vec3 uRim;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb += uRim * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 3.5);\n#include <tonemapping_fragment>');
  };
  m.customProgramCacheKey = () => had + '|rim';
  m.needsUpdate = true;
}

updateCockpitLight = (base => function (dt) {
  base(dt);
  const drive = state === 'drive', night = W.night, c = cur;
  CARFX.kick = Math.max(0, CARFX.kick - dt * 3.2);
  CARFX.heat = Math.max(0, Math.min(1, CARFX.heat + (drive && veh.boosting > 0.4 ? dt * 1.2 : -dt * 0.35)));
  if (drive && camMode !== 0 && CARFX.kick > 0.01) camera.rotateZ(CARFX.side * CARFX.kick * CARFX.kick * 0.03);
  // expansion joints thump every so often across a bridge deck
  if (drive && W.map.city && veh.speed > 15 && typeof goldenGate === 'function' && goldenGate(lastS)) { if ((CARFX.joint += veh.speed * dt) > 24) { CARFX.joint = 0; camState.shake = Math.max(camState.shake, 0.16); } }
  const rear = c.spec.zMin || -2.2, hw = c.wheels.length ? Math.abs(c.wheels[0].root.position.x) + 0.12 : 0.95;
  updateTrails(dt, hw, rear);
  const rpmF = veh.p && veh.p.redline ? veh.rpm / veh.p.redline : 0;
  const overrun = drive && !c.spec.hover && rpmF > 0.80 && veh.thr < 0.22 ? 0.55 + 0.45 * Math.sin(performance.now() * 0.045) : 0;
  const pop = drive && !c.spec.hover && veh.boosting > 0.4 ? 0.7 + 0.3 * Math.sin(performance.now() * 0.06) : 0;
  const glow = drive && camMode !== 0 && !c.spec.hover ? Math.max(CARFX.heat, overrun * 0.95, pop) : 0;
  CARFX.tips.forEach((s, i) => {
    s.visible = glow > 0.05;
    if (!s.visible) return;
    c.body.localToWorld(s.position.set((i ? 1 : -1) * hw * 0.42, 0.36, rear - 0.03 - (pop || overrun) * 0.08));
    s.scale.setScalar(0.12 + glow * 0.16 + overrun * 0.12);
    s.material.color.setRGB(glow * 1.9, glow * (pop > overrun ? 0.72 : 1.05), glow * (pop > overrun ? 1.15 : 0.48));
  });
  CARFX.rim.value.setRGB(0.015, 0.11, 0.16).multiplyScalar(drive ? sstep(0.4, 0.9, night) : 0);
  if (drive && CARFX.scanned !== c && (c.ready || (CARFX.scan -= dt) <= 0)) {
    CARFX.scan = 1.0;
    if (c.ready) CARFX.scanned = c;
    c.root.traverse(o => {
      const mat = o.material;
      if (!mat) return;
      if (Array.isArray(mat)) { for (let i = 0; i < mat.length; i++) { const m = mat[i]; if (m && m.isMeshPhysicalMaterial && m.clearcoat > 0.5 && !m.transparent && !m.userData.rim) addRim(m); } }
      else if (mat.isMeshPhysicalMaterial && mat.clearcoat > 0.5 && !mat.transparent && !mat.userData.rim) addRim(mat);
    });
  }
  // the nearest lit billboard throws its colour onto the car's flanks
  if (drive && night > 0.4 && typeof HOLO !== 'undefined' && HOLO.boards) {
    let best = null, near = 900;
    for (const b of HOLO.boards) { const d = (b.x - veh.x) ** 2 + (b.z - veh.z) ** 2; if (d < near) { near = d; best = b; } }
    if (best) {
      const t = 1 - near / 900, side = (best.x - veh.x) * Math.cos(veh.yaw) - (best.z - veh.z) * Math.sin(veh.yaw) > 0 ? 1 : -1;
      const lamp = side > 0 ? neonL : neonR;
      cur.body.localToWorld(lamp.position.set(side * (hw + 0.7), 1.2, 0.2)); // both lamps ride in the cabin: one steps outside for it
      lamp.color.lerp(best.tint, t); lamp.intensity += t * 1.8;
    }
  }
})(updateCockpitLight);
