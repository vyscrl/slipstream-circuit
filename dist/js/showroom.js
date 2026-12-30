'use strict';
// ---------- showroom: the car menu is its own lit studio, apart from the street ----------
const SHOW = { car: null, want: null, out: null, t: 1, dir: 1, yaw: 0.72, spin: 0.16, held: false, pulse: 0, stats: {}, goal: {} };

function softbox(scene, color, w, h, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.lookAt(0, 0.6, 0); scene.add(m); return m;
}
function initShowroom(renderer) {
  const scene = SHOW.scene = new THREE.Scene(); scene.background = new THREE.Color(0x05040b);
  SHOW.cam = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.2, 120); SHOW.renderer = renderer;
  { // studio reflections for paint and glass
    const env = new THREE.Scene(); env.background = new THREE.Color(0x0b0a16);
    softbox(env, [5, 5, 5.4], 9, 1.3, 0, 6, 0); softbox(env, [3, 3, 3.2], 12, 0.5, 0, 3.4, 6); softbox(env, [3, 3, 3.2], 12, 0.5, 0, 3.4, -6);
    softbox(env, [4.5, 0.5, 1.6], 1.2, 7, -7, 2.5, 2); softbox(env, [0.3, 2.6, 4], 1.2, 7, 7, 2.5, -2); softbox(env, [0.5, 0.45, 0.6], 30, 3, 0, -0.5, -12);
    const pm = new THREE.PMREMGenerator(renderer); SHOW.env = pm.fromScene(env, 0.015).texture; pm.dispose();
  }
  const back = canvasTex(64, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#030208'); g.addColorStop(0.55, '#120a26'); g.addColorStop(0.82, '#3a1246'); g.addColorStop(1, '#0a0610'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, { repeat: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 18, 48, 1, true), new THREE.MeshBasicMaterial({ map: back, side: THREE.BackSide })); wall.position.y = 8.6; scene.add(wall);
  const floorMat = new THREE.MeshStandardMaterial({ color: C(0x12111b), roughness: 0.3, metalness: 0.1, envMapIntensity: 0.12 });
  floorMat.envMap = SHOW.env;
  SHOW.mirror = new PlanarMirror(); SHOW.mirror.apply(floorMat, 0.95, 'concrete');
  const floor = SHOW.floor = new THREE.Mesh(new THREE.CircleGeometry(26, 72).rotateX(-Math.PI / 2), floorMat); floor.receiveShadow = true; scene.add(floor);
  const neon = (r, t, col) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(...col) })); m.position.y = 0.012; scene.add(m); return m; };
  SHOW.rings = [neon(3.3, 0.022, [3.2, 0.35, 1.1]), neon(3.55, 0.009, [3.2, 1.6, 0.4]), neon(7.5, 0.035, [0.2, 1.5, 2.6]), neon(12.5, 0.05, [2.2, 0.25, 1.4])];
  for (let i = 0; i < 26; i++) { // standing light blades round the hall
    const a = TAU * i / 26, h = 3 + (i * 7 % 5) * 1.1, col = i % 2 ? [3, 0.35, 1.2] : [0.25, 1.8, 3];
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, h, 0.09), new THREE.MeshBasicMaterial({ color: new THREE.Color(...col) })); m.position.set(Math.cos(a) * 17, h / 2, Math.sin(a) * 17); scene.add(m);
  }
  for (const z of [-2.6, 0, 2.6]) softbox(scene, [2.4, 2.4, 2.6], 5.5, 0.22, 0, 6.6, z).rotation.set(Math.PI / 2, 0, 0);
  scene.add(new THREE.HemisphereLight(0xb8c4ff, 0x140c1c, 0.45));
  const key = new THREE.SpotLight(0xfff2e6, 2.1, 30, 0.62, 0.8, 1); key.position.set(3.5, 8, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 4; scene.add(key);
  for (const [col, x, z] of [[0xff3d8b, -7, -3], [0x3fd8ff, 7, -4]]) { const l = new THREE.DirectionalLight(col, 0.55); l.position.set(x, 4.5, z); scene.add(l); }
}

// cars carry street reflections when driving and studio reflections here
function dress(car, env) {
  if (!env) return;
  car.root.traverse(o => {
    for (const m of o.material ? [].concat(o.material) : []) if (m.isMeshStandardMaterial && m.envMap !== env) { if (!m.envMap) m.needsUpdate = true; m.envMap = env; }
  });
  if (env === SHOW.env) for (const m of car.modelPaint || []) m.envMapIntensity = 1.2;
}
const carReady = car => !car.spec.model || car.ready;

function showroomSelect(car, dir) {
  SHOW.want = car; SHOW.dir = dir || 1;
}
function showroomLeave() {
  for (const c of [SHOW.car, SHOW.out, SHOW.want]) if (c) { SHOW.scene.remove(c.root); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.root.visible = true; if (W.envRT) dress(c, W.envRT.texture); }
  SHOW.car = SHOW.out = SHOW.want = null;
}

function updateShowroom(dt) {
  const cam = SHOW.cam;
  // swap only once the next car has arrived, so the stage is never empty
  if (SHOW.want && SHOW.want !== SHOW.car && carReady(SHOW.want) && SHOW.t >= 0.6) {
    if (SHOW.out) SHOW.scene.remove(SHOW.out.root);
    SHOW.out = SHOW.car; SHOW.car = SHOW.want; SHOW.t = SHOW.out ? 0 : 0.45; SHOW.pulse = 1;
    const c = SHOW.car; c.root.position.set(0, 0, 40); c.root.rotation.set(0, 0, 0); c.root.visible = true; SHOW.scene.add(c.root); dress(c, SHOW.env); SHOW.renderer.compile(SHOW.scene, cam);
  }
  $('spin').classList.toggle('hide', !SHOW.want || carReady(SHOW.want));
  SHOW.t = Math.min(1, SHOW.t + Math.min(dt, 0.033) / 0.75);
  if (!SHOW.held) SHOW.spin += (0.16 - SHOW.spin) * Math.min(1, dt * 1.5);
  SHOW.yaw += SHOW.spin * dt * (SHOW.held ? 0 : 1);
  const e = SHOW.t < 0.5 ? 4 * SHOW.t ** 3 : 1 - Math.pow(-2 * SHOW.t + 2, 3) / 2; // ease in and out
  const rx = Math.cos(SHOW.yaw), rz = -Math.sin(SHOW.yaw); // camera's right
  const slide = (car, off, roll) => {
    car.root.position.set(rx * off, 0, rz * off); dress(car, SHOW.env);
    for (const w of car.wheels) w.spin.rotation.x = roll / Math.max(w.R || 0.34, 0.25) * (w.side > 0 ? 1 : -1);
  };
  if (SHOW.car) slide(SHOW.car, SHOW.dir * 12 * (1 - e), -12 * (1 - e));
  if (SHOW.out) { slide(SHOW.out, -SHOW.dir * 12 * e, 12 * e); if (SHOW.t >= 1) { SHOW.scene.remove(SHOW.out.root); SHOW.out = null; } }
  SHOW.pulse = Math.max(0, SHOW.pulse - dt * 1.6);
  SHOW.rings[0].material.color.setRGB(3.2, 0.35, 1.1).multiplyScalar(1 + SHOW.pulse * 1.8); SHOW.rings[0].scale.setScalar(1 + SHOW.pulse * 0.05);
  // framing: keep the car clear of the info panel and the card strip
  const w = innerWidth, h = innerHeight, narrow = w < 860, r = Math.max(9, 8 * h / w); // step back on tall screens so the whole car fits
  cam.aspect = w / h; cam.setViewOffset(w, h, narrow ? 0 : -w * 0.055, h * (narrow ? 0.02 : 0.055), w, h);
  cam.position.set(Math.sin(SHOW.yaw) * r, 1.95 + (1 - e) * 0.15, Math.cos(SHOW.yaw) * r); cam.lookAt(0, 0.62, 0);
  for (const k in SHOW.goal) { // figures roll to their new values
    const g = SHOW.goal[k], v = SHOW.stats[k] = SHOW.stats[k] == null ? g.v : SHOW.stats[k] + (g.v - SHOW.stats[k]) * Math.min(1, dt * 9);
    const text = g.f(Math.abs(g.v - v) < 0.05 ? g.v : v), el = $(k + 'V'); if (el.textContent !== text) el.textContent = text;
  }
}
function renderShowroom(post) {
  const R = SHOW.renderer, pr = R.getPixelRatio();
  R.shadowMap.needsUpdate = true;
  const size = Math.round(innerWidth * pr) + 'x' + Math.round(innerHeight * pr);
  if (size !== SHOW.size) { SHOW.size = size; SHOW.mirror.size(innerWidth * pr, innerHeight * pr); }
  SHOW.mirror.render(R, SHOW.scene, SHOW.cam, [SHOW.floor, ...SHOW.rings]);
  if (post) post.render(SHOW.scene, SHOW.cam, { threshold: 1.2, bloom: 0.28, blur: 0, ca: 0, night: 0.6, vig: 0.34, wet: 0, grade: 0.2, horizon: 0.5, tint: new THREE.Vector3(1, 1, 1), lift: new THREE.Vector3(0, 0, 0), contrast: 1.04 });
  else R.render(SHOW.scene, SHOW.cam);
}
