'use strict';
// ---------- showroom: the car menu is its own lit studio, apart from the street ----------
const SHOW = { layout: 'menu', car: null, want: null, out: null, t: 1, dir: 1, yaw: 0.72, spin: 0.16, held: false, pulse: 0, stats: {}, goal: {} };

function softbox(scene, color, w, h, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.lookAt(0, 0.6, 0); scene.add(m); return m;
}
// a quiet tint of the maker's colour on the rim lights and the floor ring
const HALL = [[/BMW/, 0x5a96ff], [/Mercedes/, 0x8fe8e0], [/Porsche|McLaren|Lamborghini/, 0xffab3d], [/Ferrari|Toyota|Nissan|Mazda/, 0xff5a4a], [/./, 0xd8e2ff]];
function hexGrid(scene, y, radius, cell, mat) { // a honeycomb of light tubes, the look of a detailing bay
  const geo = new THREE.TorusGeometry(cell, 0.028, 4, 6).rotateX(Math.PI / 2), spots = [];
  const dx = cell * 1.5, dz = cell * Math.sqrt(3);
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const x = i * dx, z = j * dz + (i & 1 ? dz / 2 : 0); if (Math.hypot(x, z) < radius) spots.push([x, z]); }
  const m = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D();
  spots.forEach(([x, z], i) => { o.position.set(x, y, z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.frustumCulled = false; scene.add(m); return m;
}
function initShowroom(renderer) {
  const scene = SHOW.scene = new THREE.Scene(); scene.background = new THREE.Color(0x05040b);
  SHOW.cam = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.2, 120); SHOW.renderer = renderer;
  { // studio reflections for paint and glass: a black room with soft strip lights, so the body lines read as long clean highlights
    const env = new THREE.Scene(); env.background = new THREE.Color(0x020308);
    const soft = canvasTex(128, 128, (x, w, h) => {
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 22; i++) { const v = Math.round(255 * Math.min(1, (i + 1) / 18)); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, i, w - i * 2, h - i * 2); }
    }, { repeat: false });
    const light = (col, w, h, px, py, pz) => { softbox(env, col, w, h, px, py, pz).material.map = soft; };
    light([2.3, 2.35, 2.5], 13, 4.2, 0, 7.5, 0);                     // the ceiling bank
    light([3.4, 3.4, 3.6], 15, 0.65, 0, 2.5, 7); light([3.4, 3.4, 3.6], 15, 0.65, 0, 2.5, -7); // one line down each flank
    light([1.1, 1.15, 1.3], 15, 0.3, 0, 0.9, 8); light([1.1, 1.15, 1.3], 15, 0.3, 0, 0.9, -8);
    light([0.15, 2.1, 2.3], 1.1, 7, -8, 2.6, 3.5); light([3.4, 1.55, 0.3], 1.1, 7, 8, 2.6, -3.5); // teal on one side, amber on the other
    light([2.4, 2.5, 2.8], 0.5, 6, -7.5, 3, -5); light([2.4, 2.5, 2.8], 0.5, 6, 7.5, 3, 5);
    light([0.1, 0.1, 0.13], 30, 30, 0, -3, 0);
    hexGrid(env, 9, 9, 1.25, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.95, 1.1) }));
    const pm = new THREE.PMREMGenerator(renderer); SHOW.env = pm.fromScene(env, 0.004).texture; pm.dispose(); soft.dispose();
  }
  const back = canvasTex(64, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#040507'); g.addColorStop(0.6, '#0b0d12'); g.addColorStop(0.86, '#252a35'); g.addColorStop(1, '#090a0d'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, { repeat: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 18, 48, 1, true), new THREE.MeshBasicMaterial({ map: back, side: THREE.BackSide })); wall.position.y = 8.6; scene.add(wall);
  const floorMat = new THREE.MeshStandardMaterial({
    color: C(0x0c0d11).multiplyScalar(3.4), map: photoTex('concrete', 'map', 14.56),
    roughness: 0.16, metalness: 0.15, envMap: SHOW.env, envMapIntensity: 0.16,
    transparent: true, opacity: 0.8, // polished: the car's mirror image shows through from underneath
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 72).rotateX(-Math.PI / 2), floorMat); floor.receiveShadow = true; floor.renderOrder = -1; scene.add(floor);
  // one thin ring under the car and a soft pool of light around it; the car is the only thing to look at
  SHOW.ring = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.012, 6, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial()); SHOW.ring.position.y = 0.012; scene.add(SHOW.ring);
  const glow = canvasTex(256, 256, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.45, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }, { repeat: false });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, color: 0x2a303c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pool.position.y = 0.006; scene.add(pool);
  // a strip of light that rakes across each new car
  SHOW.sweep = new THREE.PointLight(0xffffff, 0, 9, 1.4); scene.add(SHOW.sweep);
  SHOW.colA = new THREE.Color(0xd8e2ff); SHOW.goalA = SHOW.colA.clone(); SHOW.clock = 0;
  scene.add(new THREE.HemisphereLight(0xb8c4ff, 0x140c1c, 0.3));
  const key = new THREE.SpotLight(0xfff2e6, 1.5, 30, 0.62, 0.8, 1); key.position.set(3.5, 8, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 4; key.shadow.normalBias = 0.025; scene.add(key);
  SHOW.rim = [[0xd8e2ff, -7, -3], [0xb8c8e8, 7, -4]].map(([col, x, z]) => { const l = new THREE.DirectionalLight(col, 0.45); l.position.set(x, 3.2, z); scene.add(l); return l; });
}

// cars carry street reflections when driving and studio reflections here
function dress(car, env) {
  if (!env) return;
  car.root.traverse(o => {
    for (const m of o.material ? [].concat(o.material) : []) if (m.isMeshStandardMaterial && m.envMap !== env) { if (!m.envMap) m.needsUpdate = true; m.envMap = env; }
  });
  if (env === SHOW.env) for (const m of car.modelPaint || []) m.envMapIntensity = 1.15 - 0.6 * Math.min(1, (m.color.r + m.color.g + m.color.b) / 2.2); // pale paint needs far less
}
const carReady = car => !car.spec.model || car.ready;
// the floor's reflection: the car again, upside down, sharing every mesh and material
function mirrorCar(car) {
  const u = car.root.userData; car.root.userData = {}; // clone() serialises userData, and grounding.js caches live meshes there
  const m = car.root.clone(true), lights = [];
  car.root.userData = u;
  m.traverse(o => { o.castShadow = false; if (o.isLight) lights.push(o); });
  for (const l of lights) l.parent.remove(l); // an extra light would rebuild every shader
  m.scale.y = -1; return m;
}
function showroomDrop(car) { SHOW.scene.remove(car.root); if (car.mirrored) { SHOW.scene.remove(car.mirrored); car.mirrored = null; } }

// A car seen for the first time has shaders to build, and drawing it before they are ready froze the menu for up to half a second.
// So they are built behind the current car, and it only rolls in once the graphics driver reports them finished.
function warmCar(car) {
  if (car.warm === true) return true;
  const R = SHOW.renderer, gl = R.getContext(), done = R.extensions.get('KHR_parallel_shader_compile');
  if (!car.warm) {
    const here = car.root.parent, at = car.root.position.clone(), textures = new Set();
    dress(car, SHOW.env);
    car.root.position.set(0, -400, 0); SHOW.scene.add(car.root);
    R.setRenderTarget(post ? post.rt : null); R.compile(SHOW.scene, SHOW.cam); R.setRenderTarget(null);
    if (here) here.add(car.root); else SHOW.scene.remove(car.root);
    car.root.position.copy(at);
    car.root.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (m[k] && m[k].image) textures.add(m[k]); });
    car.warm = { textures: [...textures], programs: R.info.programs.slice(), since: performance.now() };
  }
  const w = car.warm;
  for (const began = performance.now(); w.textures.length;) { R.initTexture(w.textures.pop()); if (performance.now() - began > 5) return false; } // a few uploads a frame
  if (done && performance.now() - w.since < 2500 && !w.programs.every(p => !p.program || gl.getProgramParameter(p.program, done.COMPLETION_STATUS_KHR))) return false;
  car.warm = true; return true;
}
// while the menu idles, get the next cars in the direction of travel ready, so the next press is instant
function prefetchCars(dt) {
  if (SHOW.t < 1 || SHOW.want !== SHOW.car || (SHOW.rest = (SHOW.rest || 0) + dt) < 0.12) return;
  const group = ROSTER, at = group.indexOf(carIdx);
  if (at < 0) return;
  for (const step of [1, -1, 2]) {
    const i = group[(at + step * SHOW.dir + group.length * 2) % group.length];
    if (i === carIdx) continue;
    const built = carsBuilt[i], car = getCar(i);
    if (!built) { SHOW.rest = 0; return; } // building was this round's work
    if (carReady(car) && car.warm !== true) warmCar(car);
  }
}
function showroomSelect(car, dir) {
  SHOW.want = car; SHOW.dir = dir || 1; SHOW.rest = 0;
}
function showroomLeave() {
  for (const c of [SHOW.car, SHOW.out, SHOW.want]) if (c) { showroomDrop(c); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.root.visible = true; if (W.envRT) dress(c, W.envRT.texture); }
  SHOW.car = SHOW.out = SHOW.want = null;
}

function updateShowroom(dt) {
  const cam = SHOW.cam;
  prefetchCars(dt);
  // swap only once the next car has arrived, so the stage is never empty
  if (SHOW.want && SHOW.want !== SHOW.car && carReady(SHOW.want) && warmCar(SHOW.want)) {
    if (SHOW.out) showroomDrop(SHOW.out);
    SHOW.out = SHOW.car; SHOW.car = SHOW.want; SHOW.t = SHOW.out ? 0 : 0.75; SHOW.pulse = 1; SHOW.paint = -1;
    const c = SHOW.car, s = c.spec;
    SHOW.goalA.setHex(HALL.find(h => h[0].test(s.name))[1]).convertSRGBToLinear();
    c.root.position.set(0, 0, 40); c.root.rotation.set(0, 0, 0); c.root.visible = true; SHOW.scene.add(c.root); dress(c, SHOW.env);
    if (c.mirrored) SHOW.scene.remove(c.mirrored); c.mirrored = mirrorCar(c); SHOW.scene.add(c.mirrored);
  }
  $('spin').classList.toggle('hide', !SHOW.want || SHOW.want === SHOW.car || SHOW.want.warm === true);
  SHOW.t = Math.min(1, SHOW.t + dt / 0.36);
  if (!SHOW.held) SHOW.spin += (0.16 - SHOW.spin) * Math.min(1, dt * 1.5);
  SHOW.yaw += SHOW.spin * dt * (SHOW.held ? 0 : 1);
  const e = SHOW.t < 0.5 ? 4 * SHOW.t ** 3 : 1 - Math.pow(-2 * SHOW.t + 2, 3) / 2; // ease in and out
  const rx = Math.cos(SHOW.yaw), rz = -Math.sin(SHOW.yaw); // camera's right
  const slide = (car, off, roll) => {
    car.root.position.set(rx * off, 0, rz * off); if (car.mirrored) car.mirrored.position.copy(car.root.position);
    for (const w of car.wheels) w.spin.rotation.x = roll / Math.max(w.R || 0.34, 0.25) * (w.side > 0 ? 1 : -1);
  };
  if (SHOW.car && SHOW.car.paintIdx !== SHOW.paint) { SHOW.paint = SHOW.car.paintIdx; dress(SHOW.car, SHOW.env); }
  if (SHOW.car) slide(SHOW.car, SHOW.dir * 12 * (1 - e), -12 * (1 - e));
  if (SHOW.out) { slide(SHOW.out, -SHOW.dir * 12 * e, 12 * e); if (SHOW.t >= 1) { showroomDrop(SHOW.out); SHOW.out = null; } }
  SHOW.pulse = Math.max(0, SHOW.pulse - dt * 1.6);
  SHOW.clock += dt;
  const A = SHOW.colA.lerp(SHOW.goalA, Math.min(1, dt * 3.5));
  SHOW.ring.material.color.copy(A).multiplyScalar(1.1 + SHOW.pulse * 2.4); SHOW.ring.scale.setScalar(1 + SHOW.pulse * 0.05);
  SHOW.rim[0].color.copy(A); SHOW.rim[1].color.copy(A).lerp(_white, 0.5);
  SHOW.sweep.intensity = Math.sin(Math.PI * Math.min(1, SHOW.t)) * 1.7; SHOW.sweep.position.set(rx * SHOW.dir * (5 - 10 * SHOW.t), 2.2, rz * SHOW.dir * (5 - 10 * SHOW.t)).add(_tn.set(Math.sin(SHOW.yaw) * 2.6, 0, Math.cos(SHOW.yaw) * 2.6));
  // framing: the car sits clear of the panel on the left and the bar or rail along the bottom, with air round it
  const w = innerWidth, h = innerHeight, narrow = w < 760, r = Math.max(11, 10 * h / w); // step back on tall screens so the whole car fits
  const garage = SHOW.layout === 'garage', tx = narrow ? 0 : -(garage ? 165 : 110), ty = h * (garage ? 0.085 : 0.035);
  const ease = Math.min(1, dt * 8);
  SHOW.vx = SHOW.vx == null ? tx : SHOW.vx + (tx - SHOW.vx) * ease; SHOW.vy = SHOW.vy == null ? ty : SHOW.vy + (ty - SHOW.vy) * ease;
  cam.setViewOffset(w, h, SHOW.vx, SHOW.vy, w, h);
  const d = r + (1 - e) * 1.9; // push in as the new car lands
  cam.position.set(Math.sin(SHOW.yaw) * d, 1.55 + (1 - e) * 0.5 + Math.sin(SHOW.clock * 0.27) * 0.12, Math.cos(SHOW.yaw) * d); cam.lookAt(0, 0.65, 0);
  for (const k in SHOW.goal) { // figures roll to their new values
    const g = SHOW.goal[k], v = SHOW.stats[k] = SHOW.stats[k] == null ? g.v : SHOW.stats[k] + (g.v - SHOW.stats[k]) * Math.min(1, dt * 9);
    const text = g.f(Math.abs(g.v - v) < 0.05 ? g.v : v), el = $(k + 'V'); if (el.textContent !== text) el.textContent = text;
  }
}
function renderShowroom(post) {
  const R = SHOW.renderer;
  // the car only turns under a fixed lamp via the camera, so its shadow changes just while it slides in
  if (SHOW.t < 1 || SHOW.shadowAge < 3) { R.shadowMap.needsUpdate = true; SHOW.shadowAge = SHOW.t < 1 ? 0 : SHOW.shadowAge + 1; }
  if (post) post.render(SHOW.scene, SHOW.cam, { threshold: 2.1, bloom: 0.16, blur: 0, ca: 0, night: 0.6, vig: 0.3, wet: 0, grade: 0.2, shaft: 0, horizon: 0.5, tint: new THREE.Vector3(1, 1, 1), lift: new THREE.Vector3(0, 0, 0), contrast: 1.04 });
  else R.render(SHOW.scene, SHOW.cam);
}
