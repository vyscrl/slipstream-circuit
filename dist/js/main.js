'use strict';
// ---------- bootstrap ----------
const $ = id => document.getElementById(id);
const QS = new URLSearchParams(location.search);
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: QS.get('post') === '0', powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.autoUpdate = false; // frame() updates it once; it is drawn up to four times a frame
// reading each shader's log makes the driver finish it on the spot; skip that so they can build side by side
renderer.debug.checkShaderErrors = QS.has('glcheck'); renderer.extensions.has('KHR_parallel_shader_compile') && renderer.extensions.get('KHR_parallel_shader_compile');
const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 3600); scene.add(camera);
W.scene = scene; W.renderer = renderer;
const QUALITY = { shadow: QS.get('q') === 'low' ? 1024 : 2048 };
// sharpness is capped by total pixels, so a big window costs no more than a small one
const PR_MIN = 0.65;
const ultra = () => QS.get('q') === 'ultra' || OPT.quality === 'ultra';
const pixelCap = () => { if (ultra()) return Math.min(3.5, Math.sqrt(12.3e6 / (innerWidth * innerHeight))); // 7x the pixels of AUTO, drawn above screen size and scaled down
  const [budget, top] = QS.get('q') === 'low' || OPT.quality === 'smooth' ? [1.1e6, 1] : OPT.quality === 'sharp' ? [5.6e6, 2] : [3.8e6, 1.75]; const density = window.devicePixelRatio || 1;
  const ceiling = OPT.quality === 'auto' ? Math.max(1.15, density) : density;
  return Math.max(PR_MIN, Math.min(ceiling, top, Math.sqrt(budget / (innerWidth * innerHeight)))); };
// Auto starts where it last held 60, or at 1.1 the first time: dropping from the top stutters the first seconds
let prKept = 1.1; try { prKept = clamp(+localStorage.getItem('visceralPr') || 1.1, 1, 2); } catch (e) {}
let prMax = pixelCap(), pr = OPT.quality === 'auto' ? Math.min(prMax, prKept, window.devicePixelRatio || 1) : prMax;
let post = null;
function resize() { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); if (post) post.size(innerWidth * pr, innerHeight * pr); if (W.map && W.map.canyon && CY.refl) CY.refl.size(innerWidth * Math.min(pr, 1.5), innerHeight * Math.min(pr, 1.5)); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { probeRatio = 0; tried = null; held = 0; prMax = pixelCap(); pr = Math.min(pr, prMax); resize(); });

// ask for the chosen car and its cabin before the street asks for its own files, so the menu is not kept waiting behind them
{ const m = (CAR_SPECS[QS.has('car') ? +QS.get('car') : CAR_SPECS.findIndex(s => s.id === 'enzo')] || {}).model;
  if (m) for (const [id, draco] of [[m.id, m.draco], ['cockpit', true]]) loadModel(id, draco).catch(() => {}); }
initMats();
buildWorld(scene, renderer, QUALITY);
buildDistricts(scene);
finishGround(scene, renderer, QUALITY);
const todStart = QS.has('tod') ? +QS.get('tod') : OPT.tod() ?? W.map.tod;
initTod(todStart); regenEnv();
const DENSITY = [['Light', 40], ['Medium', 70], ['Heavy', 95], ['Rush Hour', 108]]; // cars within ~1 km of you
let density = (() => { try { const v = localStorage.getItem('visceralTraffic'); return v === null ? 1 : clamp(+v | 0, 0, 3); } catch (e) { return 1; } })();
const traffic = new Traffic();
traffic.setDensity(+QS.get('traffic') || DENSITY[density][1]);
post = QS.get('post') === '0' ? null : new Post(renderer); if (post && !post.ok) post = null; if (post) renderer.toneMapping = THREE.NoToneMapping; if (post) post.size(innerWidth * pr, innerHeight * pr);
if (post && OPT.quality === 'smooth') post.setSamples(0);
const precip = W.map.precip ? new Precip(scene, W.map.precip) : null;
const skids = new Skids(scene), fx = new Particles(scene), snd = new Sound();
// live street reflections on the car's paint: one face of a small cube map per frame
const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const cubeCam = new THREE.CubeCamera(0.6, 130, cubeRT);
let cubeFace = 0, cubeReady = 0;
// the evening sky laid over whatever paint faces up or turns away from the eye: roof, deck lid and haunches
const SKY_SHEEN = { uSkyLow: { value: new THREE.Color() }, uSkyHigh: { value: new THREE.Color() } };
// after dark the sky on screen is a photograph the hour's colours do not describe: horizon and zenith by city
const NIGHT_SKY = ({ miami: [[0.34, 0.08, 0.24], [0.11, 0.06, 0.26]], tokyo: [[0.22, 0.07, 0.25], [0.05, 0.05, 0.18]], hongkong: [[0.08, 0.17, 0.22], [0.06, 0.05, 0.18]] }[W.map.city] || [[0.17, 0.11, 0.17], [0.05, 0.08, 0.2]]).map(c => new THREE.Color(...c));
function skySheen(m) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, SKY_SHEEN);
    sh.fragmentShader = 'uniform vec3 uSkyLow, uSkyHigh;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', `{
      vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), eye = normalize(vViewPosition);
      float rise = dot(reflect(-eye, normal), up), graze = pow(1.0 - clamp(dot(normal, eye), 0.0, 1.0), 3.0);
      gl_FragColor.rgb += mix(uSkyLow, uSkyHigh, smoothstep(0.05, 0.7, rise)) * smoothstep(-0.02, 0.3, rise) * (0.16 + 1.3 * graze);
    }
    #include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => 'sky-sheen';
  m.needsUpdate = true; m.userData.sheen = true;
}
const showFarCity = on => { if (W.far) W.far.towers.visible = W.far.masts.visible = W.far.pts.visible = on; };
function renderPaintReflection() {
  cubeCam.position.set(veh.x, 1.0, veh.z); cubeCam.updateMatrixWorld();
  const view = cubeCam.children[cubeFace]; cullChunks(view, 90, 30);
  cur.root.visible = false; showFarCity(false); const old = renderer.getRenderTarget(); renderer.setRenderTarget(cubeRT, cubeFace); renderer.render(scene, view); renderer.setRenderTarget(old); cur.root.visible = true; showFarCity(true);
  if (W.map.canyon) cullChunks(camera, 310, 130); // give the main view its street back
  cubeFace = (cubeFace + 1) % 6;
  if (W.tod) { SKY_SHEEN.uSkyLow.value.copy(W.tod.glow).multiplyScalar(0.8).lerp(NIGHT_SKY[0], W.night); SKY_SHEEN.uSkyHigh.value.copy(W.tod.mid).multiplyScalar(1.1).lerp(NIGHT_SKY[1], W.night); }
  if (++cubeReady < 6) return;
  for (const m of cur.modelPaint || []) if (!m.userData.sheen) skySheen(m);
  for (const m of cur.modelPaint || []) if (m.envMap !== cubeRT.texture) { m.envMap = cubeRT.texture; m.envMapIntensity = 1.8; m.needsUpdate = true; }
  for (const m of cur.cabinMats || []) if (m.envMap !== cubeRT.texture) { m.envMap = cubeRT.texture; m.envMapIntensity = m.userData.street; m.needsUpdate = true; }
}
const mirrorRT = new THREE.WebGLRenderTarget(640, 180, { type: THREE.HalfFloatType }); const mirrorCam = new THREE.PerspectiveCamera(22, 640 / 180, 0.35, 230);
const carsBuilt = []; let carIdx = QS.has('car') ? +QS.get('car') : CAR_SPECS.findIndex(s => s.id === 'enzo'), cur = null, veh = null;
const headL = new THREE.SpotLight(0xfff0d8, 0, 72, 0.54, 0.65, 1.8); headL.position.set(0, 0.7, 2); const headT = new THREE.Object3D(); headT.position.set(0, 0.4, 30); headL.target = headT;
const cabinL = new THREE.PointLight(0xffd9b0, 0, 4.2, 1.6); scene.add(cabinL);
// cockpit key light: passing street lamps sweep real shadows across the dash, wheel and hands.
// It stays in the scene at zero intensity outside first person so shaders never recompile.
const lampL = new THREE.SpotLight(0xffc890, 0, 8, 0.62, 0.7, 1); scene.add(lampL, lampL.target);
lampL.castShadow = true; lampL.shadow.mapSize.set(1024, 1024); lampL.shadow.camera.near = 0.4; lampL.shadow.camera.far = 8; lampL.shadow.bias = -0.0006; lampL.shadow.normalBias = 0.012; lampL.shadow.radius = 3;
lampL.shadow.autoUpdate = false; lampL.shadow.needsUpdate = true; // only redrawn in first person
let lampRun = 0, neonRun = 0;
const neonL = new THREE.PointLight(0xff3d9a, 0, 2.6, 1.4), neonR = new THREE.PointLight(0x37e6ff, 0, 2.6, 1.4); scene.add(neonL, neonR);
// A light at zero brightness is still paid for by every lit pixel, mostly its shadow lookup: about 2 ms a frame.
// So the cockpit's two lamps are only in the scene in first person. warmScene builds the shaders both ways.
function cockpitLights(on) { if (on !== !!lampL.parent) { if (on) scene.add(lampL, lampL.target, cabinL); else scene.remove(lampL, lampL.target, cabinL); } }
function compileBoth() { // and draws once with each, so neither is first used mid-drive
  for (const on of [true, false]) { cockpitLights(on); renderer.compile(scene, camera); } // ask for both sets first, so all the shaders link side by side
  for (const on of [true, false]) { cockpitLights(on); renderer.compile(scene, camera); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); }
}
function updateCockpitLight(dt) {
  cockpitLights(camMode === 0 && state === 'drive');
  const c = cur, v = veh, fp = camMode === 0 && state === 'drive';
  lampRun = (lampRun + Math.max(v.speed, 4) * dt / 42) % 2;
  const t = lampRun % 1, side = lampRun < 1 ? 1 : -1;
  c.body.localToWorld(lampL.position.set(side * 1.7, 2.5, 3.6 - 4.6 * t));
  c.body.localToWorld(lampL.target.position.set(0.15, 0.7, 0.45)); lampL.target.updateMatrixWorld();
  const tint = CY.lights && CY.lights[0].color;
  if (tint) { lampL.color.copy(tint).lerp(_white, 0.45); cabinL.color.copy(tint).lerp(_white, 0.6); }
  if (fp && (!lean || frames % 4 === 0)) lampL.shadow.needsUpdate = true;
  lampL.intensity = fp ? (0.32 + Math.sin(Math.PI * t) ** 2 * 1.8) * (0.45 + W.night * 0.55) : 0;
  neonRun += Math.max(v.speed, 3) * dt;
  const eye = c.spec.eye, N = CY.neon;
  [[neonL, 1, N && N.a[0], 17, 0], [neonR, -1, N && N.b[0], 23, 9]].forEach(([l, sg, mat, every, off]) => {
    const u = ((neonRun + off) % every) / every; // one sign every few metres, front to back
    c.body.localToWorld(l.position.set(eye[0] + sg * 0.85, eye[1] + 0.12, eye[2] + 1.1 - u * 1.5));
    if (mat) l.color.copy(mat.color).multiplyScalar(1 / Math.max(mat.color.r, mat.color.g, mat.color.b, 1e-3));
    l.intensity = fp ? (0.12 + Math.sin(Math.PI * u) ** 4 * 1.5) * W.night : 0;
  });
}
const _white = new THREE.Color(1, 1, 1);
// one wide lamp stands in for the pair: at road distance they read the same, and each spotlight is paid for by every lit pixel
initShowroom(renderer);
function getCar(i) { if (!carsBuilt[i]) { carsBuilt[i] = buildCar(CAR_SPECS[i]); carsBuilt[i].root.traverse(o => { if (o.isMesh && o !== carsBuilt[i].parts.cab) o.receiveShadow = true; }); } return carsBuilt[i]; }
function spawnPose(s, lane) { const q = posAt(s, lane); return { x: q.x, z: q.z, yaw: Math.atan2(q.tx, q.tz) }; }
function selectCar(i, paint, dir) {
  clearTimeout(garageCarTimer);
  garageCar = null;
  const step = dir || Math.sign(i - carIdx) || 1;
  if (cur && state !== 'menu') scene.remove(cur.root);
  carIdx = (i + CAR_SPECS.length) % CAR_SPECS.length; cur = getCar(carIdx);
  if (paint != null) setPaint(cur, paint);
  cur.mirrorTarget = null;
  cur.interior.mirrorMat.map = mirrorRT.texture; if (cur.interior.mirror) cur.interior.mirror.material = cur.interior.mirrorMat; cur.interior.mirrorMat.color.set(0xffffff); cur.interior.mirrorMat.needsUpdate = true;
  if (!veh) veh = new Vehicle(cur.spec); else { const o = { x: veh.x, z: veh.z, yaw: veh.yaw, vf: veh.vf, gear: veh.gear }; veh.setSpec(cur.spec); veh.reset(o.x, o.z, o.yaw); veh.vf = state === 'drive' ? Math.min(o.vf, veh.perf.top) : 0; veh.gear = o.gear; }
  setCockpitMode(cur, camMode === 0 && state === 'drive');
  if (state === 'menu') { showroomSelect(cur, step); showSelection(); }
  else { scene.add(cur.root); updateMenu(); }
}

// ---------- state ----------
let state = 'menu', camMode = QS.has('view') ? +QS.get('view') : W.map.canyon ? 2 : 0, paused = false;
const keys = {}, look = { yaw: 0, pitch: 0, drag: null }, rq = { i: 0 };
let roadHint = -1, lastS = 0, wanted = 0, units = OPT.units === 'mph' ? 1 : 0, lightsOn = true, fpsOn = QS.has('fps'), dsm = 0, toastT = 0;
const camState = { yaw: 0, shake: 0 };
let hornHeld = false, gpad = null, shotAuto = QS.has('auto');
const surfDefs = [
  { grip: 1.0, roll: 0.012, drag: 0.0 }, { grip: 0.88, roll: 0.02, drag: 0.02 }, { grip: 0.52, roll: 0.075, drag: 0.04, dust: 1 }, { grip: 0.3, roll: 0.3, drag: 1.0 },
];
let surf = surfDefs[0];

function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1700); }
const MAKERS = /^(Mercedes-AMG|Aston Martin|[A-Za-z]+)/;
const makerOf = s => s.id === 'concept' ? 'Concept' : /Corvette/.test(s.name) ? 'Chevrolet' : (s.name.match(MAKERS) || [''])[0];
const modelOf = s => s.id === 'concept' ? s.name : s.name.replace(makerOf(s), '').trim() || s.name;
let selectionFrame = 0, centeredCar = false;
let garageCar = null, garageCarTimer = 0;
const garageCarIndex = () => garageCar?.index ?? carIdx;
function flushGarageCar() {
  if (garageCar) selectCar(garageCar.index, 0, garageCar.direction);
}
function queueGarageCar(index, direction = Math.sign(index - garageCarIndex())) {
  clearTimeout(garageCarTimer);
  garageCar = index === carIdx ? null : { index, direction };
  showSelection();
  if (garageCar) garageCarTimer = setTimeout(flushGarageCar, 150);
}
function raceSelectedCar() {
  flushGarageCar();
  startDrive();
}
function updateMenu() {
  const index = garageCarIndex(), s = CAR_SPECS[index], P = carPerf(s);
  const paintIndex = garageCar ? 0 : cur.paintIdx;
  $('carMaker').textContent = makerOf(s); $('carName').textContent = modelOf(s); $('carCount').textContent = `${index + 1} / ${CAR_SPECS.length}`; $('carTag').textContent = s.credit ? `${s.tag}  ·  ${s.credit}` : s.tag;
  const stat = (id, v, value, f) => { $(id).style.width = Math.round(clamp(v, 0.04, 1) * 100) + '%'; SHOW.goal[id] = { v: value, f }; };
  stat('stTop', (P.topMph - 135) / 150, P.topMph, v => Math.round(v) + ' mph'); stat('stAcc', (7.2 - P.zeroSixty) / 5, P.zeroSixty, v => v.toFixed(1) + ' s'); stat('stPow', P.hp / 1000, P.hp, v => Math.round(v) + ' hp'); stat('stGrip', (P.lb - 1500) / 3500, P.lb, v => Math.round(v / 10) * 10 + ' lb');
  $('paintRow').innerHTML = ''; s.paints.forEach((pt, i) => { const b = document.createElement('button'); b.className = 'sw' + (i === paintIndex ? ' on' : ''); b.style.background = '#' + pt.c.toString(16).padStart(6, '0'); b.title = pt.n; b.onclick = () => { flushGarageCar(); setPaint(cur, i); updateMenu(); }; $('paintRow').appendChild(b); });
  $('paintName').textContent = s.paints[paintIndex].n;
}
// the garage is browsed by maker; arrows step through whatever group is showing
const BRANDS = [['All', () => true], ['BMW', /BMW/], ['Mercedes', /Mercedes/], ['Porsche', /Porsche/], ['Ferrari', /Ferrari/], ['Lamborghini', /Lamborghini/], ['McLaren', /McLaren/], ['Japan', /Toyota|Nissan|Mazda|Honda|Acura/], ['USA', /Chevrolet|Corvette|Ford|Dodge/], ['More', null]].map(([name, test]) => ({ name, test }));
const inBrand = (b, s) => { if (typeof b.test === 'function') return true; if (b.test) return b.test.test(s.name); return !BRANDS.slice(1, -1).some(o => o.test.test(s.name)); };
let brand = BRANDS[0];
const groupOf = () => CAR_SPECS.map((s, i) => i).filter(i => inBrand(brand, CAR_SPECS[i]));
function stepCar(d) { const g = groupOf(), at = g.indexOf(garageCarIndex()); queueGarageCar(g[at < 0 ? 0 : (at + d + g.length) % g.length], d); }
function showBrand(b) {
  brand = b; [...$('brands').children].forEach((el, k) => el.classList.toggle('on', BRANDS[k] === b));
  [...$('strip').children].forEach((el, i) => el.classList.toggle('hide', !inBrand(b, CAR_SPECS[i])));
  const g = groupOf(); if (!g.includes(garageCarIndex())) queueGarageCar(g[0], 1); else showSelection();
}
// Update the controls immediately and center the final card once per frame.
function showSelection() {
  updateMenu();
  document.querySelector('.car').classList.add('in');
  const strip = $('strip'), cards = strip.children;
  for (let i = 0; i < cards.length; i++) {
    const active = i === garageCarIndex();
    cards[i].classList.toggle('on', active);
    cards[i].setAttribute('aria-pressed', String(active));
  }
  if (selectionFrame) return;
  selectionFrame = requestAnimationFrame(() => {
    selectionFrame = 0;
    const card = cards[garageCarIndex()];
    if (!card?.offsetWidth) return;
    strip.scrollTo({ left: card.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2, behavior: centeredCar ? 'smooth' : 'auto' });
    centeredCar = true;
  });
}

// maps are built once per page: load the picked one and drive straight off
function goRoute() {
  const q = new URLSearchParams(location.search);
  q.set('map', pendingRoute); q.set('car', carIdx); q.set('paint', cur.paintIdx); q.set('go', '1'); q.delete('tod'); q.delete('tour');
  warming = true; loadingFor(pendingRoute); $('loading').classList.remove('hide');
  setTimeout(() => { location.search = q.toString(); }, 30);
}
let streetWarm = shotAuto;
function startDrive() {
  if (state === 'drive') return;
  flushGarageCar();
  if (!shotAuto) { snd.init(); snd.resume(); }
  if (pendingRoute && pendingRoute !== W.map.id) return goRoute();
  if (!streetWarm) return buildStreet();
  steerSmooth = 0;
  if (!QS.has('view') && OPT.camera !== 'auto') camMode = +OPT.camera;
  showroomLeave(); scene.add(cur.root); scene.add(headL, headT);
  const p = spawnPose(QS.has('s') ? +QS.get('s') : 40, 1.8); veh.reset(p.x, p.z, p.yaw); veh.vf = 18; veh.gear = 2; sc.total = 0; showAll(false);
  { const at = QS.has('s') ? +QS.get('s') : 40; for (const c of traffic.cars) if (c.s - at > -30 && c.s - at < 45 && Math.abs(c.lat - 1.8) < 2) { c.s = (at + 50 + (c.s % 37)) % W.L; traffic.place(c); } }
  camState.yaw = p.yaw; roadHint = -1; $('menu').classList.add('hide'); $('hud').classList.remove('hide'); state = 'drive';
  setCockpitMode(cur, camMode === 0); skids.break_(); RUN.start();
}
function respawn() {
  roadQuery(veh.x, veh.z, -1, rq);
  const p = spawnPose(rq.s, 1.8);
  const { nitro } = veh;
  veh.reset(p.x, p.z, p.yaw);
  Object.assign(veh, { nitro });
  steerSmooth = 0; roadHint = -1; veh.vf = 6; camState.yaw = p.yaw; skids.break_(); toast('Respawned');
}

// ---------- input ----------
addEventListener('keydown', e => {
  if (e.repeat && !['KeyQ', 'KeyE'].includes(e.code)) return;
  keys[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (state === 'menu') {
    if (warming) return; // still behind the loading screen
    if (!$('allCars').classList.contains('hide')) { if (e.code === 'Escape') showAll(false); return; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') stepCar(1);
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') stepCar(-1);
    else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { flushGarageCar(); const n = cur.spec.paints.length; setPaint(cur, (cur.paintIdx + (e.code === 'ArrowUp' ? 1 : n - 1)) % n); updateMenu(); }
    else if (e.code === 'Enter' || e.code === 'Space') raceSelectedCar();
    return;
  }
  if (!paused && RUN.key(e.code)) return;
  switch (e.code) {
    case 'Escape': case 'KeyP': setPause(!paused); break;
    case 'KeyV': camMode = (camMode + 1) % 4; camState.yaw = veh.yaw; setCockpitMode(cur, camMode === 0); toast(['Cockpit', 'Hood', 'Chase', 'Far chase'][camMode]); break;
    case 'KeyT': { todIdx((W.todIdx + 1) % TODS.length); break; }
    case 'KeyR': respawn(); break;
    case 'KeyL': lightsOn = !lightsOn; toast('Headlights ' + (lightsOn ? 'on' : 'off')); break;
    case 'KeyH': snd.horn(true); hornHeld = true; break;
    case 'KeyM': if (snd.music) { snd.stopMusic(); toast('Radio off'); } else { snd.startMusic(); toast('Radio: Visceral FM'); } break;
    case 'KeyU': units = 1 - units; OPT.units = units ? 'mph' : 'kmh'; OPT.save(); break;
    case 'KeyF': fpsOn = !fpsOn; break;
    case 'KeyP': if (post) { post.ok = !post.ok; renderer.toneMapping = post.ok ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(mm => mm.needsUpdate = true); }); toast('Effects ' + (post.ok ? 'ON' : 'OFF')); } break;
    case 'KeyC': look.back = true; break;
    case 'Tab': e.preventDefault(); selectCar(carIdx + 1, null); toast(cur.spec.name); break;
    case 'KeyB': setPaint(cur, (cur.paintIdx + 1) % cur.spec.paints.length); toast(cur.spec.paints[cur.paintIdx].n); break;
  }
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyH') { snd.horn(false); hornHeld = false; } if (e.code === 'KeyC') look.back = false; });
function clearFocusInput() {
  if (state === 'drive' && !paused) setPause(true);
  for (const code in keys) keys[code] = false;
  look.drag = null;
}
addEventListener('blur', clearFocusInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearFocusInput();
});
canvas.addEventListener('pointerdown', event => {
  if (paused || event.button !== 0 || look.drag !== null) return;
  canvas.setPointerCapture(event.pointerId);
  look.drag = event.pointerId; SHOW.held = state === 'menu'; if (SHOW.held) SHOW.spin = 0;
  look.lx = event.clientX;
  look.ly = event.clientY;
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, event => {
    if (look.drag === event.pointerId) { look.drag = null; SHOW.held = false; }
  });
}
canvas.addEventListener('pointermove', event => {
  if (look.drag !== event.pointerId) return;
  const dx = event.clientX - look.lx;
  const dy = event.clientY - look.ly;
  look.lx = event.clientX;
  look.ly = event.clientY;
  if (state === 'menu') {
    SHOW.yaw -= dx * 0.008; SHOW.spin = clamp(-dx * 0.25, -3, 3); // keeps turning after a flick
  } else {
    look.yaw = clamp(look.yaw + dx * 0.006, -2.2, 2.2);
    look.pitch = clamp(look.pitch - dy * 0.004, -0.5, 0.5);
  }
});
function todIdx(i) { W.todIdx = i; W.todSrc = W.tod; W.todTarget = todCopy(TODS[i]); W.todT = 0; toast('Time: ' + TODS[i].name); }
function setPause(p) {
  if (state !== 'drive') return;
  if (p) {
    for (const code in keys) keys[code] = false;
    for (const control in touch) touch[control] = 0;
    look.back = false;
    look.drag = null;
    if (hornHeld) snd.horn(false);
    hornHeld = false;
  }
  paused = p; $('pause').classList.toggle('hide', !p); if (p) { snd.ok && snd.ac.suspend(); } else { snd.resume(); } }
function changeMap(d) { try { localStorage.setItem('visceralMap', MAPS[(MAP_IDX + d + MAPS.length) % MAPS.length].id); } catch (e) {} const q = new URLSearchParams(location.search); q.delete('map'); q.delete('tod'); q.set('car', carIdx); location.search = q.toString(); }
$('loading') && (document.querySelector('.sub').textContent = W.map.name.toUpperCase());
MAPS.forEach((mp, i) => { const b = document.createElement('button'); b.className = 'map' + (i === MAP_IDX ? ' on' : ''); b.style.setProperty('--art', mp.art); b.innerHTML = `<b>${mp.name}</b><small>${mp.blurb}</small>`; b.onclick = () => { if (i !== MAP_IDX) changeMap(i - MAP_IDX); }; $('maps').appendChild(b); });
function showAll(on) {
  $('allCars').classList.toggle('hide', !on); if (!on) return;
  $('allList').innerHTML = '';
  CAR_SPECS.forEach((s, i) => { const b = document.createElement('button'), P = carPerf(s); if (i === garageCarIndex()) b.className = 'on'; b.innerHTML = `${s.name}<small>${P.hp} hp  ·  ${P.topMph} mph</small>`; b.onclick = () => { queueGarageCar(i); showAll(false); }; $('allList').appendChild(b); });
}
CAR_SPECS.forEach((s, i) => {
  const b = document.createElement('button'), at = (window.THUMBS || { ids: [] }).ids.indexOf(s.id); b.className = 'card';
  b.innerHTML = `<i></i><small>${makerOf(s)}</small><b>${modelOf(s)}</b>`;
  if (at >= 0) { const T = window.THUMBS, rows = Math.ceil(T.ids.length / T.cols); Object.assign(b.firstChild.style, { backgroundImage: `url(${T.src})`, backgroundSize: `${T.cols * 100}% ${rows * 100}%`, backgroundPosition: `${(at % T.cols) / (T.cols - 1) * 100}% ${Math.floor(at / T.cols) / (rows - 1) * 100}%` }); }
  b.onclick = () => { if (i !== garageCarIndex() && !stripDragged) queueGarageCar(i); }; $('strip').appendChild(b);
});
BRANDS.forEach(b => { const el = document.createElement('button'); el.textContent = b.name; if (b === brand) el.className = 'on'; el.onclick = () => showBrand(b); $('brands').appendChild(el); });
// drag the strip to flick through it
let stripDragged = false;
{ const st = $('strip'); let x0 = null, left = 0;
  st.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { x0 = e.clientX; left = st.scrollLeft; stripDragged = false; } });
  addEventListener('pointermove', e => { if (x0 == null) return; if (Math.abs(e.clientX - x0) > 6) { stripDragged = true; st.scrollLeft = left - (e.clientX - x0) * 1.3; } });
  addEventListener('pointerup', () => { x0 = null; setTimeout(() => { stripDragged = false; }, 0); });
}
DENSITY.forEach(([name, n], i) => { const b = document.createElement('button'); b.textContent = name; if (i === density) b.className = 'on'; b.onclick = () => { density = i; traffic.setDensity(n); [...$('traffic').children].forEach((c, k) => c.classList.toggle('on', k === i)); try { localStorage.setItem('visceralTraffic', i); } catch (e) {} }; $('traffic').appendChild(b); });
$('strip').addEventListener('wheel', e => { e.preventDefault(); $('strip').scrollLeft += e.deltaX + e.deltaY; }, { passive: false });
$('btnAll').onclick = () => showAll(true); $('btnAllClose').onclick = () => showAll(false);
$('btnDrive').onclick = raceSelectedCar; $('btnPrev').onclick = () => stepCar(-1); $('btnNext').onclick = () => stepCar(1);
$('btnTouchPause').onclick = () => setPause(true);
$('btnResume').onclick = () => setPause(false);
$('btnRestart').onclick = () => { setPause(false); respawn(); if (typeof RUN !== 'undefined' && RUN.start) RUN.start(); };
$('btnMenu').onclick = () => { setPause(false); state = 'menu'; $('menu').classList.remove('hide'); $('hud').classList.add('hide'); veh.reset(veh.x, veh.z, veh.yaw); setCockpitMode(cur, false); scene.remove(cur.root); for (const l of [headL, headT]) if (l.parent) l.parent.remove(l); showroomSelect(cur, 1); showSelection(); snd.stopMusic(); snd.horn(false); };
// touch pads
const touch = { l: 0, r: 0, g: 0, b: 0, hb: 0, n: 0 };
document.querySelectorAll('[data-t]').forEach(button => {
  const control = button.dataset.t;
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (paused) return;
    button.setPointerCapture(event.pointerId);
    touch[control] = 1;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, () => { touch[control] = 0; });
  }
});

function readInput() {
  const k = keys; let steer = ((k.KeyD || k.ArrowRight) ? 1 : 0) - ((k.KeyA || k.ArrowLeft) ? 1 : 0) + touch.r - touch.l, thr = (k.KeyW || k.ArrowUp) ? 1 : touch.g, brk = (k.KeyS || k.ArrowDown) ? 1 : touch.b, hb = !!(k.Space || touch.hb), nitro = !!(k.ShiftLeft || k.ShiftRight || touch.n);
  const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
  if (gp) { const ax = gp.axes[0] || 0; if (Math.abs(ax) > 0.08) steer = ax; thr = Math.max(thr, gp.buttons[7] ? gp.buttons[7].value : 0); brk = Math.max(brk, gp.buttons[6] ? gp.buttons[6].value : 0); if (gp.buttons[0] && gp.buttons[0].pressed) hb = true; if ((gp.buttons[1] && gp.buttons[1].pressed) || (gp.buttons[5] && gp.buttons[5].pressed)) nitro = true; }
  if (shotAuto) { thr = 0.8; steer = Math.sin(performance.now() / 1500) * 0.35; }
  if (RUN.over) return { steer: 0, thr: 0, brk: veh.vf > 1 ? 0.7 : 0, hb: false, nitro: false };
  return { steer: clamp(steer, -1, 1), thr, brk, hb, nitro };
}
// smooth keyboard steering
let steerSmooth = 0;

// ---------- simulation step ----------
function simFrame(dt) {
  const inp = readInput();
  const rate = Math.abs(inp.steer) < 0.01 ? 12 : inp.steer * steerSmooth < 0 ? 20 : 9; steerSmooth += clamp(inp.steer - steerSmooth, -rate * dt, rate * dt); inp.steer = steerSmooth;
  roadQuery(veh.x, veh.z, roadHint, rq); roadHint = rq.i;
  const al = Math.abs(rq.lat), lakeLat = rq.lat * W.inSide;
  surf = lakeLat > 108 ? surfDefs[3] : al < 7.6 ? surfDefs[0] : al < 13.4 ? surfDefs[1] : surfDefs[2];
  veh.inWater = surf === surfDefs[3] ? veh.inWater + dt : 0; if (veh.inWater > 2.5) respawn();
  veh.onSurf = surf.dust ? 1 : 0;
  const H = 1 / 120; let n = Math.min(8, Math.ceil(dt / H)); const h = dt / n;
  for (let i = 0; i < n; i++) {
    veh.step(h, inp, surf);
    collideStatic(veh, sp => onHit(sp)); collideTraffic(veh, traffic, sp => onHit(sp));
  }
  traffic.update(dt, { lat: rq.lat, v: veh.vf }, rq.s); scoreStep(dt);
  W.psLat = rq.lat;
}
// ---------- score: ground covered ----------
const sc = { total: 0, shown: 0, best: (() => { try { return +localStorage.getItem('visceralBest') || 0; } catch (e) { return 0; } })(), savedAt: 0 };
function scoreStep(dt) { RUN.step(dt); if (veh.vf > 5 && !RUN.over) sc.total += veh.vf * dt; }
function onHit(speed) {
  if (veh.hitCool > 0 || RUN.over) return; veh.hitCool = 0.15;
  snd.burst(clamp(speed / 20, 0.1, 0.7), 1200, 0.35); camState.shake = Math.max(camState.shake, clamp(speed / 12, 0.2, 1.4)); veh.kick = (rnd() - 0.5) * 0.1;
  for (let i = 0; i < Math.min(14, speed * 1.4 | 0); i++) fx.emit(2, veh.x, 0.5, veh.z, rng(-5, 5), rng(1, 5), rng(-5, 5), 0.5, 0.18, 1, 0.75, 0.3);
  if (!RUN.hit(speed) && speed > 6) { if (typeof HUD !== 'undefined' && HUD.impact) HUD.impact(speed); else toast('IMPACT'); }
}

// ---------- visuals ----------
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), idQ = new THREE.Quaternion();
function updateCar(dt) {
  const c = cur, v = veh;
  c.root.position.set(v.x, 0, v.z); c.root.rotation.y = v.yaw;
  const hover = c.spec.hover;
  c.body.rotation.x = v.pitch; c.body.rotation.z = v.roll * (hover ? 2.2 : 1); c.body.position.y = (hover ? 0.4 + Math.sin(performance.now() / 420) * 0.035 : 0) + Math.abs(v.roll) * 0.1;
  c.root.updateMatrixWorld(true); c.body.localToWorld(headL.position.set(0, 0.7, 2)); c.body.localToWorld(headT.position.set(0, 0.4, 30));
  for (const w of c.wheels) {
    w.steer.rotation.y = w.front ? v.steer : 0;
    const travel = w.front ? v.frontWheelTravel : v.rearWheelTravel;
    const radius = w.R > 0 ? w.R : v.p.wheelR;
    w.spin.rotation.x = w.side * (travel / radius % TAU);
  }
  const ws = c.interior.wheelRim; ws.rotation.z = v.steer * 5.2 * 0 + steerSmooth * 1.6;
  { const e = c.spec.eye; tmpV.set(e[0] * 0.55, e[1] + 0.07, e[2] + 0.2); c.body.localToWorld(tmpV); cabinL.position.copy(tmpV); cabinL.intensity = camMode === 0 && state === 'drive' ? 0.75 + W.night * 0.25 : 0; }
  // lights
  const night = W.night, hl = lightsOn ? 1 : 0;
  c.matHead.emissiveIntensity = hl ? 1.0 + night * 3 : 0.05; const dim = c.spec.hover ? 0.55 : 1; headL.intensity = hl ? (0.2 + night * 0.62) * dim : 0; // the beams on the road are drawn in headbeams.js; any stronger and a white lorry's doors burn out
  c.matTail.emissiveIntensity = v.brk > 0.15 ? 3.2 : (hl ? 0.9 + night * 0.8 : 0.25);
  for (const m of c.modelHead || []) m.emissiveIntensity = c.matHead.emissiveIntensity * 0.65;
  for (const m of c.modelTail || []) m.emissiveIntensity = c.matTail.emissiveIntensity;
}
function updateFx(dt) {
  const c = cur, v = veh, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
  const skidV = c.spec.hover ? 0 : v.skid * (surf.grip > 0.8 ? 1 : 0.4);
  for (let i = 0; i < 4; i++) {
    const w = c.wheels[i], lx = w.root.position.x, lz = w.root.position.z, wx = v.x + lx * cy + lz * sy, wz = v.z - lx * sy + lz * cy;
    const rearOrSlide = !w.front || Math.abs(v.slipF) > 0.2;
    if (surf.grip > 0.8 && skidV > 0.2 && rearOrSlide && !(v.inWater > 0)) skids.add(i, wx, wz, v.vz / (v.speed || 1), -v.vx / (v.speed || 1), clamp(skidV, 0, 1)); // width follows travel, not a sideways body else skids.last[i] = null;
    if (skidV > 0.25 && surf.grip > 0.8 && !w.front && rnd() < dt * 40 * skidV) fx.emit(0, wx, 0.15, wz, rng(-0.6, 0.6) + v.vx * 0.15, rng(0.4, 1.2), rng(-0.6, 0.6) + v.vz * 0.15, rng(1.1, 1.8), 0.9, 0.82, 0.82, 0.84);
    if (v.drifting && !w.front && !c.spec.hover && rnd() < dt * 120 * skidV) fx.emit(3, wx + rng(-0.25, 0.25), 0.25, wz + rng(-0.25, 0.25), v.vx * 0.7 + rng(-1.6, 1.6), rng(0.5, 1.8), v.vz * 0.7 + rng(-1.6, 1.6), rng(0.9, 1.7), 3.4, 0.75, 0.78, 0.86);
    if (!c.spec.hover && surf.dust && v.speed > 4 && rnd() < dt * 30 * clamp(v.speed / 25, 0, 1)) fx.emit(1, wx, 0.1, wz, rng(-1, 1), rng(0.3, 1.2), rng(-1, 1), rng(0.9, 1.5), 0.8, 0.62, 0.55, 0.4);
  }
  // pops of flame while holding a slide on the throttle
  if (v.drifting && !c.spec.hover && v.thr > 0.7 && rnd() < dt * 14) { const bz = c.spec.zMin - 0.1; for (let j = 0; j < 4; j++) fx.emit(2, v.x + sy * bz, 0.45, v.z + cy * bz, -sy * 5 + v.vx + rng(-0.5, 0.5), rng(0, 0.6), -cy * 5 + v.vz + rng(-0.5, 0.5), 0.14, 0.45, 1, 0.5, 0.12); }
  // exhaust flames on shifts / limiter (Lambo, Chiron)
  const night = W.night;
  if (v.shift > 0.12 && v.thr > 0.7 && night > 0.3 && rnd() < dt * 40) { const bz = c.spec.zMin - 0.1; fx.emit(2, v.x + sy * (bz), 0.55, v.z + cy * bz, -sy * 4 + rng(-1, 1), rng(0, 1), -cy * 4 + rng(-1, 1), 0.25, 0.35, 1, 0.5, 0.15); }
  if (v.boosting > 0.4) { const bz = c.spec.zMin - 0.05; for (const sx of [-0.35, 0.35]) if (rnd() < dt * 90) fx.emit(2, v.x + sy * bz + cy * sx, 0.45, v.z + cy * bz - sy * sx, -sy * 9 + rng(-0.6, 0.6), rng(0, 0.5), -cy * 9 + rng(-0.6, 0.6), 0.22, 0.5, 0.55, 0.8, 1.0); }
  v.skidVol = c.spec.hover ? 0 : surf.grip > 0.8 ? 1 : 0.35;
  fx.update(dt);
}
function updateCamera(dt) {
  const v = veh, c = cur, spd = v.speed;
  c.root.updateMatrixWorld(true);
  let fovT = (camMode === 0 ? 68 : camMode === 1 ? 76 : 66) + clamp(spd / 110, 0, 1) * (camMode === 0 ? 9 : camMode === 1 ? 22 : 18) ;
  fovT += v.boosting * (camMode === 0 ? 5 : camMode === 1 ? 12 : 4); camera.fov += (fovT - camera.fov) * Math.min(1, dt * 4); camera.near = camMode === 0 ? 0.06 : 0.15; camera.updateProjectionMatrix();
  camState.shake = Math.max(0, camState.shake - dt * 2.5);
  const sh = camState.shake * 0.04 + v.boosting * 0.012 + clamp(spd / 100, 0, 1) * 0.0035 * (camMode === 0 ? 1 : 0.5) * (surf.dust ? 3 : 1);
  if (look.drag === null) {
    const recenter = Math.exp(-4 * dt);
    look.yaw *= recenter;
    look.pitch *= recenter;
  }
  if (camMode <= 1) {
    const e = camMode === 0 ? c.spec.eye : c.spec.hood;
    tmpV.set(e[0] - (camMode === 0 ? v.ay * 0.0012 : 0), e[1], e[2] + (camMode === 0 ? -v.ax * 0.0009 : 0));
    c.body.localToWorld(tmpV); camera.position.copy(tmpV);
    tmpE.set(v.pitch * 0.5, 0, v.roll * 0.45, 'YXZ'); tmpQ.setFromEuler(tmpE);
    const lyaw = look.back ? Math.PI : look.yaw;
    const steerLook = (v.drifting ? 0 : v.steer) * 0.35 * (camMode === 0 ? 1 : 0) + clamp(v.vl * 0.012, -0.1, 0.1);
    tmpE.set(look.pitch - (camMode === 0 ? 0.14 : 0), lyaw + steerLook + v.yaw + Math.PI, 0, 'YXZ');
    camera.quaternion.setFromEuler(tmpE).multiply(tmpQ);
    const jit = sh * (camMode === 0 ? 0.45 : 1); camera.position.x += (rnd() - 0.5) * jit; camera.position.y += (rnd() - 0.5) * jit;
    return;
  }
  const far = camMode === 3;
  const speedBlend = clamp(spd / 55, 0, 1);
  const distance = (far ? 10.5 : W.map.canyon ? 5.6 : 6.2) + speedBlend * 1.1;
  const height = (far ? 3.4 : W.map.canyon ? 2.5 : 2.05) + speedBlend * 0.35;
  const travelYaw = v.vf > 4 ? Math.atan2(v.vx, v.vz) : v.yaw;
  const slip = clamp(angDiff(v.yaw, travelYaw), -0.7, 0.7);
  const targetYaw = v.yaw + slip * (v.drifting ? 0.65 : 0.35)
    + (look.back ? Math.PI : look.yaw);
  const followRate = look.back || look.drag !== null ? 13 : 5;
  camState.yaw += angDiff(camState.yaw, targetYaw) * -Math.expm1(-followRate * dt);
  const orbitPitch = clamp(look.pitch, -0.16, 0.28);
  const radius = distance * Math.cos(orbitPitch);
  camera.position.set(
    v.x - Math.sin(camState.yaw) * radius + (rnd() - 0.5) * sh,
    height + Math.sin(orbitPitch) * distance + (rnd() - 0.5) * sh,
    v.z - Math.cos(camState.yaw) * radius
  );
  const leadTime = look.back ? 0 : 0.035 * speedBlend;
  camera.lookAt(v.x + v.vx * leadTime, far ? 1.15 : 0.95, v.z + v.vz * leadTime);
}
function renderMirror() {
  const car = cur;
  // Tracking from the rear glass keeps the near lane visible on crests and in corners.
  car.root.localToWorld(mirrorCam.position.set(0, car.spec.eye[1] + 0.14, -0.85));
  mirrorCam.rotation.set(-0.09, veh.yaw, 0, 'YXZ');
  cullChunks(mirrorCam, 180, 40);
  const target = renderer.getRenderTarget();
  const shadows = renderer.shadowMap.needsUpdate;
  const visible = car.root.visible;
  try {
    car.root.visible = false;
    renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(mirrorRT);
    showFarCity(false);
    renderer.render(scene, mirrorCam);
    showFarCity(true);
  } finally {
    renderer.setRenderTarget(target);
    renderer.shadowMap.needsUpdate = shadows;
    car.root.visible = visible;
    if (W.map.canyon) cullChunks(camera, 310, 130);
  }
}
function updateSun() {
  followSun(veh);
  W.sky.mesh.position.copy(camera.position);
  W.hills.position.set(camera.position.x, 0, camera.position.z); W.ground.position.set(camera.position.x - (camera.position.x % 8), 0, camera.position.z - (camera.position.z % 8));
  W.waterMat.normalMap.offset.set((performance.now() * 0.00002) % 1, (performance.now() * 0.000012) % 1);
  W.sky.mat.uniforms.uTime.value = performance.now() / 1000;
  if (precip) precip.update(lastDt, camera.position, veh ? veh.vx * 0.15 : 0, veh ? veh.vz * 0.15 : 0);
  const sc = renderer.getPixelRatio() * innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360)); W.glowMat.uniforms.uScale.value = sc * 0.06; fx.mat.uniforms.uScale.value = sc * 0.1;
}
function drawHud(dt) {
  document.body.classList.toggle('fp', camMode === 0);
  const v = veh, disp = v.speed * (units ? MPH : 3.6);
  $('spd').textContent = Math.round(disp); $('unit').textContent = units ? 'MPH' : 'KM/H';
  $('gear').textContent = v.reverse ? 'R' : String(v.gear);
  const f = v.rpm / v.p.redline; $('rpmFill').style.width = (f * 100).toFixed(1) + '%'; $('rpmFill').classList.toggle('red', f > 0.92);
  $('fxv').style.opacity = (v.boosting * 0.9 + clamp((v.speed - 55) / 80, 0, 0.35)).toFixed(2);
  const score = Math.floor(sc.total);
  if (score > sc.best) { sc.best = score; if (performance.now() - sc.savedAt > 2000) { sc.savedAt = performance.now(); try { localStorage.setItem('visceralBest', score); } catch (e) {} } }
  $('pts').textContent = score.toLocaleString(); $('best').textContent = 'BEST ' + sc.best.toLocaleString();
  $('nitroFill').style.width = (v.nitro * 100).toFixed(0) + '%'; $('nitroFill').classList.toggle('on', v.boosting > 0.5);
  $('tod').textContent = TODS[W.todIdx].name.toUpperCase();
  $('asst').textContent = v.boosting > 0.5 ? 'NITRO' : '';
  if (fpsOn) { $('fps').textContent = `${fpsAvg.toFixed(0)} fps · ${(pr).toFixed(2)}x · ${renderer.info.render.calls} calls`; $('fps').classList.remove('hide'); } else $('fps').classList.add('hide');
}
// minimap
const mm = $('mini') && $('mini').getContext('2d');
function drawMini() {
  if (!mm) return;
  const w = 160, c = mm; c.clearRect(0, 0, w, w); c.save(); c.translate(w / 2, w / 2); c.beginPath(); c.arc(0, 0, w / 2 - 2, 0, TAU); c.clip(); c.fillStyle = 'rgba(8,12,24,.72)'; c.fillRect(-w / 2, -w / 2, w, w);
  c.rotate(veh.yaw); const sc = 0.14; c.lineWidth = 7; c.strokeStyle = 'rgba(210,225,255,.7)'; c.lineJoin = 'round'; c.beginPath();
  const i0 = roadHint >= 0 ? roadHint : 0; let first = true;
  for (let k = -120; k <= 120; k += 2) { const i = wrapI(i0 + k), x = (W.P[i][0] - veh.x) * sc, z = (W.P[i][1] - veh.z) * sc; if (first) { c.moveTo(-x, z * 0 + z); first = false; } else c.lineTo(-x, z); }
  // note: rotate(yaw) with mirrored x → draw in screen space where forward is up
  c.stroke(); c.restore();
}
function drawMiniFixed() {
  if (!mm) return;
  const w = 160, c = mm; c.clearRect(0, 0, w, w); c.save(); c.translate(w / 2, w / 2); c.beginPath(); c.arc(0, 0, w / 2 - 2, 0, TAU); c.clip(); c.fillStyle = 'rgba(8,12,24,.72)'; c.fillRect(-w / 2, -w / 2, w, w);
  const sc = 0.16, cs = Math.cos(veh.yaw), sn = Math.sin(veh.yaw), i0 = roadHint >= 0 ? roadHint : 0;
  const map = (px, pz) => { const dx = px - veh.x, dz = pz - veh.z; return [(dx * cs - dz * sn) * sc, -(dx * sn + dz * cs) * sc]; };
  c.lineWidth = 6; c.strokeStyle = 'rgba(200,220,255,.75)'; c.lineJoin = 'round'; c.beginPath();
  for (let k = -110; k <= 110; k += 2) { const i = wrapI(i0 + k), p = map(W.P[i][0], W.P[i][1]); k === -110 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); } c.stroke();
  c.fillStyle = '#ff9a3c'; for (const t of traffic.cars) { const p = map(t.x, t.z); if (Math.abs(p[0]) < 75 && Math.abs(p[1]) < 75) c.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
  c.fillStyle = '#4fe0ff'; c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 6); c.lineTo(-5, 6); c.closePath(); c.fill(); c.restore();
}

// ---------- main loop ----------
let last = performance.now(), acc = 0, fpsAvg = 60, frames = 0, adaptT = 0, adaptSum = 0, clusterT = 0, gearLabel = '1';
let adaptWorst = 0;
let lastDt = 0.016;
const _hv = new THREE.Vector3(), _tn = new THREE.Vector3(), _lf = new THREE.Vector3();
function horizonUv() { _hv.set(0, 0, -1).applyQuaternion(camera.quaternion); _hv.y = 0; if (_hv.lengthSq() < 1e-4) return 0.5; _hv.normalize().multiplyScalar(2000).add(camera.position); _hv.y = 0; _hv.project(camera); return clamp(_hv.y * 0.5 + 0.5, 0.05, 0.95); }
let mirrorAt = -Infinity, paintAt = -Infinity, clusterAt = -Infinity;
let calm = 0, backoff = 16, probing = false, warming = true;
let probeRatio = 0;
// lean frames redraw shadows, mirror and reflections half as often: that is where a busy frame's time goes, not in pixels
let lean = OPT.quality === 'smooth', driven = 0;
let slow = 0, steady = 0, bareWait = 40; // windows of 30 frames, about half a second each
let tried = null, held = 0, triedFor = OPT.quality; // the frame time and resolution before the last run of resolution drops; windows left with resolution held
let bare = lean; // the night extras (damp road, lamp streaks, beams): shed before resolution goes under 1x, and not brought back, or they flap
const _sun = new THREE.Vector3();
function sunUv() { // screen position and strength of the sun or moon; strength 0 when high or behind
  _sun.copy(W.sunDir).applyQuaternion(_tmpCam.copy(camera.quaternion).invert());
  if (_sun.z > -0.2 || W.sunDir.y > 0.35) return _sun.set(0, 0, 0);
  _sun.copy(W.sunDir).multiplyScalar(2000).add(camera.position).project(camera);
  return _sun.set(_sun.x * 0.5 + 0.5, _sun.y * 0.5 + 0.5, 0.22 * (1 - W.night * 0.5));
}
const _tmpCam = new THREE.Quaternion();
function frame(now) {
  requestAnimationFrame(frame);
  // an even 60 on a 120 Hz screen: drawn whenever it can be, frames land unevenly and feel like stutter
  if (now - last < 9 && !ultra()) return; // 9, not more: 90 and 100 Hz screens must not be halved
  const elapsed = (now - last) / 1000;
  last = now;
  if (paused || document.hidden || elapsed <= 0) {
    adaptT = 0;
    adaptSum = 0;
    adaptWorst = 0;
    return;
  }
  const dt = Math.min(0.05, elapsed);
  lastDt = dt;
  if (state === 'menu') { updateShowroom(dt); renderShowroom(post); adaptT = 0; adaptSum = 0; adaptWorst = 0; return; }
  fpsAvg += (1 / Math.max(elapsed, 0.004) - fpsAvg) * 0.08;
  if (state === 'drive') driven += dt;
  if (elapsed < 0.1 && !warming && driven > 2.5) { adaptSum += elapsed; adaptT++; adaptWorst = Math.max(adaptWorst, elapsed); }
  if (adaptT >= 30) {
    // one hitch in half a second (a late upload, another program) is not load, and fewer pixels would not have stopped it
    const ms = (adaptSum - adaptWorst) / (adaptT - 1) * 1000;
    adaptWorst = 0;
    adaptT = 0;
    adaptSum = 0;
    // vsync pins a comfortable frame at 16.7 ms, so headroom cannot be read off it: try a step up now and then,
    // and wait twice as long after every try that did not hold
    const msaa = post && post.samples > 0, smooth = OPT.quality === 'smooth';
    // when the processor or the geometry is the limit, fewer pixels buy nothing: after three steps without a gain, take them back
    const previousRatio = triedFor === OPT.quality && pr > probeRatio ? probeRatio : 0;
    probeRatio = 0;
    if (triedFor !== OPT.quality) { tried = null; held = 0; triedFor = OPT.quality; }
    if (held > 0) held--;
    if (tried && ms <= 17.9) tried = null;
    else if (tried && tried.pr - pr > 0.25) { if (ms > tried.ms * 0.92) { pr = Math.min(prMax, tried.pr); resize(); held = 60; } tried = null; }
    if (ultra()) { calm = 0; } // the player asked for the pixels: hold them
    else if (previousRatio && ms > 17.1) {
      pr = Math.min(prMax, previousRatio); resize();
      backoff = Math.min(128, backoff * 2); probing = false; calm = 0;
    } else if (ms > 17.9 && (msaa || !lean || !bare || (pr > PR_MIN && !held))) { // about two dropped frames a window; the slow climb below is what stops resize() thrashing
      if (msaa) post.setSamples(0); else if (!lean) lean = true; else if (!bare && (pr <= 1.01 || held) && slow >= 2) bare = true; else if (pr > PR_MIN && !held) { if (!tried) tried = { ms, pr }; pr = Math.max(PR_MIN, pr - (ms > 26 ? 0.2 : 0.1)); resize(); }
      if (probing) backoff = Math.min(128, backoff * 2);
      probing = false; calm = 0;
    } else if ((pr < prMax || (!smooth && (lean || (post && !msaa)))) && (ms < 11.5 || (ms < 17.0 && !held && ++calm >= backoff))) {
      if (pr < prMax) { probeRatio = pr; pr = Math.min(prMax, pr + 0.05); resize(); } else if (lean) lean = false; else post.setSamples(2);
      probing = true; calm = 0;
    } else {
      probing = false;
      // a window that held 60 without a change is a resolution worth starting from next time
      if (OPT.quality === 'auto' && ms <= 17.9 && Math.abs(pr - prKept) > 0.05) { prKept = pr; try { localStorage.setItem('visceralPr', pr.toFixed(2)); } catch (e) {} }
    }
    // and after a long stretch without a slow one, the extras come back, waiting twice as long each time
    if (ms > 17.9) { slow++; steady = 0; } else { slow = Math.max(0, slow - 0.25); if (bare && !smooth && ++steady >= bareWait) { bare = false; steady = 0; bareWait *= 2; } }
  }
  veh.hitCool = Math.max(0, (veh.hitCool || 0) - dt);
  simFrame(dt);
  if (updateTod(dt)) regenEnv();
  updateTheme(state === 'drive' || state === 'menu' ? dt : 0);
  if (precip && W.map.canyon) { precip.mat.opacity = CY.rain; precip.mesh.visible = CY.rain > 0.01; }
  updateCar(dt); updateCamera(dt); updateCockpitLight(dt);
  if (state === 'drive') { updateFx(dt); snd.update(veh, cur.spec, camMode); drawHud(dt); }
  cur.interior.group.visible = !cur.donor && (!cur.holder || !!cur.spec.model.own || (camMode === 0 && state === 'drive'));
  if (camMode === 0 && state === 'drive') {
    gearLabel = veh.reverse ? 'R' : String(veh.gear);
    if (now >= clusterAt || cur.interior.lastGear !== gearLabel) {
      clusterAt = now + 28;
      cur.interior.lastGear = gearLabel;
      drawCluster(cur, { mph: veh.speed * MPH, topMph: veh.perf.topMph, rpm: veh.rpm, redline: veh.p.redline,
        gearLabel, hb: veh.hb > 0.5, nitro: veh.nitro, boost: veh.boosting, lights: lightsOn });
    }
    if (frames % 6 === 0) drawDash(cur, veh, roadHint, snd.music);
    { const I = cur.interior, f = veh.rpm / veh.p.redline; if (I.leds) I.leds.forEach((l, i) => l.material.color.setHex(f > 0.56 + i * 0.033 ? (i < 5 ? 0x2bff77 : i < 9 ? 0xffb020 : 0xff2038) : 0x0c0e10));
      if (I.glass && frames % 2 === 0) updateWindscreen(I.glass, dt * 2, (CY.rain || 0) * 2.4, veh.speed); }
  }
  updateSun(); frames++;
  traffic.render(W.night);
  cur.root.visible = !(state === 'menu' && cur.spec.model && !cur.ready); // no stand-in body while a car loads
  if (W.map.canyon) {
    roadQuery(veh.x, veh.z, roadHint, rq); updateCanyon(dt, camera, rq.s); updateDistricts(dt, camera, rq.s, veh, state === 'drive' && !paused);
  }
  scene.updateMatrixWorld();
  // the mirror and the paint take turns with the road reflection, so no frame pays for all three
  if (now >= paintAt && camMode !== 1 && frames % 2 === 1) { paintAt = now + (camMode === 0 ? 120 : 80) * (lean ? 3 : 1); renderPaintReflection(); } // rare, so it goes first
  else if (camMode === 0 && state === 'drive' && now >= mirrorAt && frames % 2 === 1) { mirrorAt = now + (lean ? 62 : 28); renderMirror(); }
  // the wet road holds its last reflection for a frame; it is re-projected, so it does not swim
  if (W.map.canyon && CY.refl.wet.value > 0.01 && frames % (lean || camMode === 0 ? 4 : 2) === 0) {
    const hide = [precip && precip.mesh, fx.mesh, ...W.reflective].filter(Boolean); CY.chunks.forEach(c => c.g.children.forEach(m => { if (m.userData.fx) hide.push(m); }));
    CY.moving.types.forEach(set => set.cyan && hide.push(set.cyan)); hide.push(...CY.moving.extras);
    if (W.far) hide.push(W.far.towers, W.far.masts, W.far.pts);
    // distant landmarks are lost in the ripples, and were nearly half this pass's draw calls
    if (typeof PLACES !== 'undefined') for (const p of PLACES.groups) if ((p.x - camera.position.x) ** 2 + (p.z - camera.position.z) ** 2 > 180 * 180) hide.push(p.g);
    cullChunks(camera, 150, 60); CY.refl.render(renderer, scene, camera, hide); cullChunks(camera, 310, 130);
  }
  renderer.shadowMap.needsUpdate = !(lean || (camMode === 0 && state === 'drive')) || frames % 2 === 0; // in the cockpit the extra passes need the time // drawn with the main view, so the player's car is never missing
  if (post) { const sp = state === 'drive' ? clamp((veh.speed - 22) / 55, 0, 1) : 0, rush = sp * (0.5 + 0.5 * sp) + (state === 'drive' ? veh.boosting * 0.5 : 0), ride = camMode === 0 ? 3.2 : camera.position.distanceTo(cur.root.position) + 2.6; post.render(scene, camera, { threshold: 1.15 + (1 - W.night) * 0.75 + (W.map.canyon ? 0.25 : 0), bloom: 0.2 + W.night * 0.15, blur: camMode === 0 ? rush * 0.7 : rush * 1.15, keepZ: ride, camY: camMode === 0 ? 0 : camera.position.y, keepW: camMode === 0 ? 1 : camMode === 1 ? 0.5 : Math.min(0.5, 1.5 / (2 * ride * Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.02), ca: camMode === 0 ? 0.0015 : sp * 0.004 + veh.boosting * 0.004, aoLayer: camMode === 0 && cur.donor ? AO_LAYER : 0, night: W.night, vig: 0.32, wet: W.map.wet && !W.map.canyon ? 1 : 0, grade: CY.grade, horizon: horizonUv(), sun: sunUv(), tint: _tn.set(W.tod.tr, W.tod.tg, W.tod.tb), lift: _lf.set(W.tod.lr, W.tod.lg, W.tod.lb), contrast: W.tod.con });  }
  else renderer.render(scene, camera);
}
RUN.init(); resize(); selectCar(carIdx, QS.has('paint') ? +QS.get('paint') : 0);
{ const p = spawnPose(QS.has('s') ? +QS.get('s') : 40, 1.8); veh.reset(p.x, p.z, p.yaw); }
if (shotAuto) startDrive();
window.__bootMs = Math.round(performance.now());
window.__g = { veh, W, scene, camera, renderer, cur: () => cur, setCar: selectCar };
requestAnimationFrame(frame);

// ---------- warm-up: build shaders and upload the street while the loading screen still covers it ----------
// Cars, lorries, people and photographs arrive late. Without this each one froze the first seconds of a drive,
// and pressing RACE froze again while the whole city was built for the graphics chip.
// A vertex with a zero normal shades to NaN: black specks, or a white sheet once the road mirror's mips spread
// it. Merged and instanced scenery has a few thousand; point them up.
function mendNormals(root) {
  const seen = new Set();
  root.traverse(o => {
    const a = o.isMesh && o.geometry.attributes.normal;
    if (!a || seen.has(a)) return;
    seen.add(a);
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      if (x * x + y * y + z * z > 1e-8) continue;
      const one = !a.normalized ? 1 : (a.array || a.data.array) instanceof Int8Array ? 127 : 32767;
      a.setXYZ(i, 0, one, 0); (a.data || a).needsUpdate = true;
    }
  });
}
function warmScene() {
  mendNormals(scene);
  const menu = state === 'menu', root = cur.root, home = root.parent;
  if (menu) {
    const keep = [root.position.clone(), root.rotation.y];
    scene.add(root, headL, headT);
    updateCar(0); updateCamera(0.016); updateSun(); traffic.render(W.night);
    if (W.map.canyon) updateCanyon(0, camera, 40);
    scene.updateMatrixWorld();
    uploadTextures();
    // compile() first, so the shaders build side by side; then one real pass of every view uploads the street
    renderer.setRenderTarget(post ? post.rt : null); compileBoth(); renderer.setRenderTarget(null);
    renderMirror(); for (let i = 0; i < 6; i++) renderPaintReflection();
    scene.remove(root, headL, headT); if (home) home.add(root);
    root.position.copy(keep[0]); root.rotation.y = keep[1];
    if (home === SHOW.scene) dress(cur, SHOW.env); // hand the car its studio reflections back
  } else {
    scene.updateMatrixWorld(); uploadTextures();
    renderer.setRenderTarget(post ? post.rt : null); compileBoth(); renderer.setRenderTarget(null);
    renderMirror();
  }
}
function streetTextures() {
  const seen = new Set();
  scene.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) if (m[k] && m[k].image && !m[k].isRenderTargetTexture) seen.add(m[k]); });
  return [...seen];
}
function uploadTextures() { for (const t of streetTextures()) renderer.initTexture(t); } // otherwise each one uploads the first time it comes into view, mid-drive
// While the menu idles, do the slow half of that ahead of RACE: textures a few per frame, then ask for the street's
// shaders, which the driver links in the background. RACE pressed early just does the rest itself.
function prewarmStreet() {
  const textures = streetTextures(), lamps = [false, true]; // out of the cockpit last, as a race starts
  const step = () => {
    if (streetWarm || streetBuilding || state !== 'menu') return;
    for (const began = performance.now(); textures.length && performance.now() - began < 4;) renderer.initTexture(textures.pop());
    if (textures.length) return requestAnimationFrame(step);
    const root = cur.root, home = root.parent, fp = !!lampL.parent;
    scene.add(root, headL, headT); // the headlight changes the light count, which every lit shader is built for
    cockpitLights(lamps.pop()); renderer.setRenderTarget(post ? post.rt : null); renderer.compile(scene, camera); renderer.setRenderTarget(null); cockpitLights(fp);
    scene.remove(root, headL, headT); if (home) home.add(root);
    if (lamps.length) requestAnimationFrame(step); // one set of lamps a frame, so the menu hitches half as long
  };
  requestAnimationFrame(step);
}
// calls done() once the car (and, for a race, the street's late assets) has arrived, or after 4.5 s
function whenArrived(withStreet, done) {
  const began = performance.now();
  const wait = () => {
    const spec = cur.spec, late = performance.now() - began;
    const car = !spec.model || (cur.ready && (spec.id === 'concept' || cur.donor));
    const street = !withStreet || !W.map.canyon || (CY.envRT && FAR_U.uPhoto.value && CY.road.heavy.truck && (!crowd.requested || crowd.avatars.filter(Boolean).length >= PED_AVATARS));
    if (!(car && street) && late < 4500) return setTimeout(wait, withStreet ? 60 : 16);
    // one more beat for the textures that came with the last script, and to paint the screen; the menu has only its car, so two frames do
    if (withStreet) setTimeout(done, 120); else requestAnimationFrame(() => requestAnimationFrame(done));
  };
  wait();
}
// The menu opens as soon as the car is here. The street is built on the first RACE, behind the loading screen,
// so that browsing routes and cars never waits for it.
let streetBuilding = false;
function buildStreet() {
  if (streetBuilding) return;
  streetBuilding = warming = true;
  $('loading').classList.remove('hide');
  whenArrived(true, () => {
    try { warmScene(); } catch (e) { console.warn('warm-up skipped', e); }
    streetWarm = true; streetBuilding = warming = false;
    $('loading').classList.add('hide');
    startDrive();
  });
}
function warmUp() {
  if (W.map.canyon && !crowd.requested) loadPedestrians();
  if (!shotAuto) snd.init(); // building the audio graph costs 0.2 s: pay it here, not on RACE (it stays silent until then)
  whenArrived(false, () => {
    if (streetBuilding) return;
    $('loading').classList.add('hide'); warming = false;
    // the street's photographs and buildings are still landing: wait for them, or their shaders are built twice
    if (!QS.has('go')) whenArrived(true, prewarmStreet);
  });
}
warmUp();
if (QS.has('go')) {
  setTimeout(startDrive, 0);
  const q = new URLSearchParams(location.search); q.delete('go'); try { history.replaceState(null, '', '?' + q); } catch (e) {} // a later reload stays in the menu
}
