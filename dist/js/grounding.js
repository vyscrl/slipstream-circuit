'use strict';
// ---------- grounding: long sun shadows, contact shade where things meet the floor, and real grass ----------
// Runs after buildWorld; it only reads what the other files built.
const GROUND = { half: 42, far: 150, lawnTris: [], cells: new Map(), grass: null, mat: null, u: { value: 0 }, at: null };

// Two shadow maps for one sun. The near one is redrawn every frame and is sharp to about 2.5 cm; the far one covers the
// street out to some 250 m with everything that does not move, and is redrawn only after the car has gone a little way.
// The far map hangs off a second, black directional light; these patches read it instead of lighting anything twice.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/#endif\s*$/, `
  #if NUM_DIR_LIGHT_SHADOWS == 2
  float sunShadow() {
    vec2 e = abs(vDirectionalShadowCoord[0].xy - 0.5) * 2.0, g = abs(vDirectionalShadowCoord[1].xy - 0.5) * 2.0;
    float out1 = smoothstep(0.84, 0.97, max(e.x, e.y)), out2 = smoothstep(0.8, 0.98, max(g.x, g.y)), s = 1.0;
    if (out1 < 1.0) s = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
    if (out1 > 0.0 && out2 < 1.0) s = mix(s, mix(getShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, directionalLightShadows[1].shadowBias, directionalLightShadows[1].shadowRadius, vDirectionalShadowCoord[1]), 1.0, out2), out1);
    return s;
  }
  #endif
#endif`);
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( RE_Direct )
  getDirectionalDirectLightIrradiance( directionalLights[ 0 ], geometry, directLight );
  if ( dot( geometry.normal, directLight.direction ) > 0.0 ) {
    if ( receiveShadow ) directLight.color *= sunShadow();
    RE_Direct( directLight, geometry, material, reflectedLight );
  }
#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`);

// Light off the street, worked out in every lit surface without another light or draw. The black far-shadow light
// carries its colour (photoreal.js): shop and lamp spill after dark, warm bounce off the sunlit ground by day. It pools
// at the foot of the buildings and fades upward, and by day the same band darkens where walls meet the pavement.
THREE.ShaderChunk.lights_fragment_end += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2 && defined( RE_IndirectDiffuse )
{
  vec3 stUp = viewMatrix[1].xyz, stW = cameraPosition + (vec4(geometry.position, 0.0) * viewMatrix).xyz;
  float stFlat = dot(stUp, geometry.normal), stWall = 1.0 - max(stFlat, 0.0), stY = max(stW.y, 0.0);
  reflectedLight.indirectDiffuse *= 1.0 - 0.32 * stWall * (1.0 - smoothstep(0.1, 2.6, stY));
  float stPatch = 0.62 + 0.38 * sin(stW.x * 0.37 + sin(stW.z * 0.11) * 2.0) * sin(stW.z * 0.29 + sin(stW.x * 0.13) * 2.0);
  float stReach = (0.25 + 0.75 * stPatch) * exp(-stY / 6.5) + 0.07 * exp(-stY / 45.0);
  #ifdef STANDARD
  stReach *= 0.3 + 0.7 * smoothstep(0.35, 0.75, material.specularRoughness); // glossy paint keeps its own colour
  #endif
  reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[ 1 ].color * stWall * stReach * (1.0 - smoothstep(140.0, 320.0, length(geometry.position)));
}
#endif`;

// ----- draw only what a camera can see -----
// Instanced batches are built with culling off, because three.js only knows the size of one instance. This tests the
// instances themselves, for every camera: the main view, both shadow boxes, the wet road, the mirror and the paint.
const _sceneIdentity = new THREE.Matrix4();
const _cullM = new THREE.Matrix4(), _cullS = new THREE.Sphere(), _cullAll = new THREE.Box3(), _cullV = new THREE.Vector3();
function instanceBounds(o) {
  const c = o.userData.cull, g = o.geometry, n = o.count, a = o.instanceMatrix.array;
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (!c.pts || c.pts.length < n * 4) c.pts = new Float32Array(Math.max(n, o.instanceMatrix.count) * 4);
  const worldSpace = o.matrixWorld.equals(_sceneIdentity);
  _cullAll.makeEmpty();
  for (let i = 0; i < n; i++) {
    _cullM.fromArray(a, i * 16);
    if (!worldSpace) _cullM.premultiply(o.matrixWorld);
    _cullS.copy(g.boundingSphere).applyMatrix4(_cullM);
    const x = _cullS.center.x, y = _cullS.center.y, z = _cullS.center.z, r = _cullS.radius + c.margin;
    c.pts[i * 4] = x; c.pts[i * 4 + 1] = y; c.pts[i * 4 + 2] = z; c.pts[i * 4 + 3] = r;
    _cullAll.expandByPoint(_cullV.set(x - r, y - r, z - r)).expandByPoint(_cullV.set(x + r, y + r, z + r));
  }
  _cullAll.getBoundingSphere(c.all); c.ver = o.instanceMatrix.version; c.n = n;
}
THREE.Frustum.prototype.intersectsObject = (base => function (o) {
  const c = o.userData.cull;
  if (!c) return base.call(this, o);
  if (c.ver !== o.instanceMatrix.version || c.n !== o.count) instanceBounds(o);
  if (!c.n || !this.intersectsSphere(c.all)) return false;
  if (c.n > 160) return true;
  for (let i = 0; i < c.n * 4; i += 4) { _cullS.center.set(c.pts[i], c.pts[i + 1], c.pts[i + 2]); _cullS.radius = c.pts[i + 3]; if (this.intersectsSphere(_cullS)) return true; }
  return false;
})(THREE.Frustum.prototype.intersectsObject);
function trackInstances(mesh, margin) {
  if (!mesh.isInstancedMesh || mesh.userData.cull || mesh.material.isShaderMaterial) return;
  mesh.userData.cull = { all: new THREE.Sphere(), pts: null, ver: -1, n: -1, margin };
  mesh.frustumCulled = true;
}
// traffic, lorries and people arrive after the start, so the scene is looked over now and then
let trackAt = 0;
function trackLate() {
  if (performance.now() < trackAt) return;
  trackAt = performance.now() + 1500;
  for (const o of W.scene.children) if (o.isInstancedMesh && o.instanceMatrix.usage === THREE.DynamicDrawUsage) trackInstances(o, 2.5);
}

function setupShadows(renderer, quality) {
  const low = quality.shadow <= 1024, most = renderer.capabilities.maxTextureSize;
  GROUND.half = low ? 30 : 42; GROUND.far = low ? 110 : 150;
  const far = W.sunFar = new THREE.DirectionalLight(0x000000, 1); far.castShadow = true;
  W.scene.add(far, far.target); // after the sun, so the sun stays light number one
  for (const [l, half, size] of [[W.sun, GROUND.half, low ? 1536 : 3072], [far, GROUND.far, low ? 1024 : 2048]]) {
    const s = l.shadow, c = s.camera, px = Math.min(size, most);
    s.mapSize.set(px, px); c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 520; c.updateProjectionMatrix();
  }
  W.sun.shadow.bias = -0.00006; W.sun.shadow.normalBias = 0.03; // 3 cm each: more, and thin posts let go of their shadows
  far.shadow.bias = -0.0009; far.shadow.normalBias = 0.22; far.shadow.autoUpdate = false;
  castShadows(renderer);
}

// which blocks can throw a shadow into a light's box: a tower reaches it from well outside, and from behind the camera
const _lp = new THREE.Vector3(), _ld = new THREE.Vector3(), _lx = new THREE.Vector3(), _ly = new THREE.Vector3();
function lightReaches(target, half, x, z, radius, tall) {
  _lp.set(x, 0, z).sub(target);
  const u = _lp.dot(_lx), v = _lp.dot(_ly), top = v + _ly.y * tall, r = half + radius;
  return Math.abs(u) < r && Math.min(v, top) < r && Math.max(v, top) > -r;
}
function castShadows(renderer) {
  const map = renderer.shadowMap, base = map.render, flags = [], cityFlags = [], hide = [];
  let at = null;
  const pass = (lights, scn, cam, light, half, still) => {
    const target = light.target.position;
    _ld.subVectors(light.position, target).normalize();
    _lx.set(_ld.z, 0, -_ld.x).normalize();
    _ly.crossVectors(_ld, _lx);
    for (const c of CY.chunks) { flags.push(c.g.visible); c.g.visible = lightReaches(target, half, c.x, c.z, 70, 110); }
    // A frontage can cast into the frame from behind the view. Use its low-detail
    // silhouette except close to the road camera, where rails and awnings are visible.
    if (CM.ready) for (const c of CM.chunks.values()) {
      if (!c.live) continue;
      cityFlags.push(c.g, c.g.visible);
      c.g.visible = lightReaches(target, half, c.x, c.z, 75, 165);
      if (!c.g.visible) continue;
      const close = (c.x - GROUND.centre.x) ** 2 + (c.z - GROUND.centre.z) ** 2 < 52 ** 2;
      const lod = !still && close ? 0 : 1;
      for (const m of c.g.children) {
        cityFlags.push(m, m.visible);
        m.visible = m.userData.lod === lod;
      }
    }
    if (still) {
      // cars, people and trains would leave their shadows behind in a map that is not redrawn
      const skip = o => { if (o.visible) { hide.push(o); o.visible = false; } };
      for (const o of scn.children) if (o === cur.root || o.userData.low || (o.instanceMatrix && o.instanceMatrix.usage === THREE.DynamicDrawUsage)) skip(o);
      // low things do not show at this map's texel size, however deep they are nested
      scn.traverseVisible(o => { if (o.isMesh && o.userData.low) skip(o); });
    }
    map.needsUpdate = true; base.call(map, lights, scn, cam);
    CY.chunks.forEach((c, i) => { c.g.visible = flags[i]; }); flags.length = 0;
    for (let i = 0; i < cityFlags.length; i += 2) cityFlags[i].visible = cityFlags[i + 1];
    cityFlags.length = 0;
    for (const o of hide) o.visible = true; hide.length = 0;
  };
  // mirrors, badges and trim on the player's car are a draw each and add nothing to its shadow
  const smallParts = root => {
    if (root.userData.smallAt > performance.now()) return root.userData.small;
    const out = [], size = new THREE.Vector3(), scale = new THREE.Vector3();
    root.traverse(m => {
      if (!m.isMesh || !m.castShadow) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      m.geometry.boundingBox.getSize(size).multiply(m.getWorldScale(scale));
      if (size.length() < 0.7) out.push(m);
    });
    root.userData.small = out; root.userData.smallAt = performance.now() + 2000; // a donor model arrives late
    return out;
  };
  map.render = (lights, scn, cam) => {
    trackLate();
    const far = W.sunFar;
    if (scn !== W.scene || !map.needsUpdate || !W.map.canyon || !lights.includes(far)) return base.call(map, lights, scn, cam);
    const small = camMode !== 0 && cur ? smallParts(cur.root) : [];
    for (const m of small) m.castShadow = false;
    pass(lights.filter(l => l !== far), scn, cam, W.sun, GROUND.half, false);
    for (const m of small) m.castShadow = true;
    const { fx, fz } = GROUND.centre;
    const d = _sd, revision = CM.shadowRevision;
    // The far pass can show procedural façades before their imported replacements arrive.
    const stale = !at || at.revision !== revision ||
      Math.hypot(fx - at.x, fz - at.z) > 60 || d.dot(at.d) < 0.999; // the box reaches 150 m either way, and each redraw drops a frame on a busy street
    if (!stale) return;
    at = { x: fx, z: fz, d: d.clone(), revision };
    aimShadow(far, fx, fz, GROUND.far, d); far.updateMatrixWorld();
    far.shadow.needsUpdate = true; pass([far], scn, cam, far, GROUND.far, true);
  };
}

const _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sc = new THREE.Vector3(), _sd = new THREE.Vector3();
// the lowest the shadow sun may stand, and how far (per metre of height) a shadow may reach across the street
const SUN_FLOOR = 0.5, SUN_ACROSS = 0.46, _sq = { i: 0 };
const sunRise = { y: null, hint: -1 };
const sunShadowFloor = () => (sunRise.y === null ? SUN_FLOOR : sunRise.y); // where the lifted sun stands now
// A street between towers only gets sun from fairly high up. The compass bearing stays that of the sun in the sky;
// only the height changes: low while it shines along the street (long shadows of cars, trees and people down a lit
// road), higher while it crosses it (one side shaded, the rest in sun).
function sunHeight(car, d) {
  roadQuery(car.x, car.z, sunRise.hint, _sq); sunRise.hint = _sq.i;
  const t = W.T[_sq.i], flat = Math.hypot(d.x, d.z) || 1, across = Math.abs(d.x * t[1] - d.z * t[0]) / flat;
  const cot = SUN_ACROSS / Math.max(across, 0.05), want = Math.max(d.y, SUN_FLOOR, 1 / Math.sqrt(1 + cot * cot));
  sunRise.y = sunRise.y === null ? want : sunRise.y + (want - sunRise.y) * 0.04; // eased, so corners do not make shadows jump
  return sunRise.y;
}
// a shadow box moves in whole texels, so edges do not crawl
function aimShadow(l, x, z, half, d) {
  _sc.set(x, 0, z); _sr.set(d.z, 0, -d.x).normalize(); _su.crossVectors(d, _sr).normalize();
  const texel = half * 2 / l.shadow.mapSize.x, u = _sc.dot(_sr), v = _sc.dot(_su);
  _sc.addScaledVector(_sr, Math.round(u / texel) * texel - u).addScaledVector(_su, Math.round(v / texel) * texel - v);
  l.target.position.copy(_sc); l.position.copy(_sc).addScaledVector(d, 300); l.target.updateMatrixWorld();
}
function followSun(car) {
  const d = _sd.copy(W.sunDir), e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / l, fz = -e[10] / l;
  const up = sunHeight(car, d), k = Math.sqrt(Math.max(0, 1 - up * up)) / (Math.hypot(d.x, d.z) || 1);
  d.set(d.x * k, up, d.z * k).normalize();
  GROUND.centre = { x: car.x + fx * 20, z: car.z + fz * 20, fx: car.x + fx * GROUND.far * 0.72, fz: car.z + fz * GROUND.far * 0.72 };
  aimShadow(W.sun, car.x + fx * GROUND.half * 0.6, car.z + fz * GROUND.half * 0.6, GROUND.half, d);
}

// everything solid and standing throws a shadow; lit panels, glass cards and the far backdrop do not
function castFrom(mesh) {
  const m = mesh.material;
  if (!m || Array.isArray(m) || m.transparent || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
  if (mesh === W.ground || mesh === W.hills || m === W.seaMat || m === W.waterMat) return;
  const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
  let tall = 0;
  const h = g.boundingBox.max.y - g.boundingBox.min.y, span = g.boundingBox.max.x - g.boundingBox.min.x;
  if (!mesh.isInstancedMesh && (h < 1 || span > 600)) return;
  if (mesh.isInstancedMesh && mesh.instanceMatrix.usage === THREE.DynamicDrawUsage) tall = h; // filled in as it drives by
  else if (mesh.isInstancedMesh) { const a = mesh.instanceMatrix.array; for (let i = 5; i < a.length; i += 16) tall = Math.max(tall, a[i] * h); } else tall = h;
  if (tall < 0.5) return; // nothing in the batch stands up
  mesh.userData.low = tall < 4.5; // too small to show in the far shadow map
  mesh.castShadow = true;
}

const softDot = () => canvasTex(64, 64, x => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.6, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }, { repeat: false });
const shade = map => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide });

// a soft patch under every small thing that stands on the street: posts, bins, hydrants, crates, planters
function contactPatches() {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat = shade(softDot());
  const m4 = new THREE.Matrix4(), box = new THREE.Box3(), out = new THREE.Object3D();
  for (const chunk of CY.chunks) {
    const spots = [];
    for (const mesh of chunk.g.children) {
      if (!mesh.isInstancedMesh || mesh.material.transparent || mesh.material.isMeshBasicMaterial) continue;
      const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m4); box.copy(g.boundingBox).applyMatrix4(m4);
        const w = box.max.x - box.min.x, d = box.max.z - box.min.z;
        if (box.min.y < 0.3 && box.min.y > -0.2 && box.max.y > 0.35 && w < 3 && d < 3) spots.push([(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2, w * 1.7 + 0.25, d * 1.7 + 0.25]);
      }
    }
    if (!spots.length) continue;
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach(([x, z, w, d], i) => { out.position.set(x, 0.17, z); out.scale.set(w, 1, d); out.updateMatrix(); im.setMatrixAt(i, out.matrix); });
    im.frustumCulled = false; im.renderOrder = 2; im.userData.fx = true; chunk.g.add(im);
  }
}

// the pavement darkens into the foot of the buildings
function wallFootShade(scene) {
  const map = canvasTex(64, 4, x => { const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); x.fillStyle = g; x.fillRect(0, 0, 64, 4); }, { repeat: false });
  map.wrapT = THREE.RepeatWrapping;
  const mat = shade(map), a = WALK - 1.3, b = WALK + 0.35;
  mat.userData.bake = 400; // one black wash: draw order among its strips cannot show
  for (let from = 0; from < W.N; from += 40) {
    const to = Math.min(W.N, from + 40);
    for (const [l, r, uA, uB] of [[a, b, 0, 1], [-b, -a, 1, 0]]) { const m = new THREE.Mesh(ribbon(l, r, 0.18, 0.18, uA, uB, 8, false, from, to), mat); m.renderOrder = 2; scene.add(m); }
  }
}

// ----- grass -----
function grassTexture(src, rep, srgb) {
  const t = new THREE.TextureLoader().load(src); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; return t;
}
function bladeClump() {
  const r = localRand(77), pos = [], col = [], nor = [];
  for (let b = 0; b < 18; b++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 0.42, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.045 + r() * 0.085, w = 0.017 + r() * 0.014, turn = r() * TAU, lean = 0.02 + r() * 0.08;
    const sx = Math.cos(turn) * w, sz = Math.sin(turn) * w, lx = -Math.sin(turn) * lean, lz = Math.cos(turn) * lean;
    const p = [[x - sx, 0, z - sz], [x + sx, 0, z + sz], [x + lx * 0.4 + sx * 0.6, h * 0.65, z + lz * 0.4 + sz * 0.6], [x + lx * 0.4 - sx * 0.6, h * 0.65, z + lz * 0.4 - sz * 0.6], [x + lx, h, z + lz]];
    const dry = r() < 0.12;
    for (const i of [0, 1, 2, 0, 2, 3, 3, 2, 4]) {
      pos.push(...p[i]); nor.push(lx, 1, lz);
      const k = 0.62 + 0.55 * (p[i][1] / h); col.push((dry ? 0.34 : 0.15) * k, (dry ? 0.3 : 0.27) * k, (dry ? 0.1 : 0.055) * k); // the turf's own greens, darker at the root
    }
  }
  // seed stems and a flower head, after the meadow in Strada: Passo Sera (Leonxlnx, MIT). Every clump carries them;
  // the shader lets only a few clumps show theirs, so a lawn gets scattered daisies without another draw
  const bloom = new Array(pos.length / 3).fill(0);
  const tri = (p, c, flower) => { for (let i = 0; i < 3; i++) { pos.push(...p[i]); col.push(...c); nor.push(0, 1, 0); bloom.push(flower); } };
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + r(), x = Math.cos(a) * 0.14, z = Math.sin(a) * 0.14, h = 0.22 + r() * 0.1, flower = i === 2 ? 2 : 1;
    tri([[x - 0.004, 0, z], [x + 0.004, 0, z], [x * 1.35, h, z * 1.35]], [0.07, 0.1, 0.025], flower);
    const cx = x * 1.35, cz = z * 1.35;
    if (flower === 1) tri([[cx - 0.01, h, cz], [cx + 0.01, h, cz], [cx, h + 0.055, cz]], [0.3, 0.24, 0.1], 1); // oat head
    else for (let k = 0; k < 5; k++) { // five petals round a yellow eye
      const q = k * TAU / 5, w = q + 0.62;
      tri([[cx, h + 0.006, cz], [cx + Math.cos(q) * 0.034, h, cz + Math.sin(q) * 0.034], [cx + Math.cos(w) * 0.034, h, cz + Math.sin(w) * 0.034]], [0.72, 0.7, 0.62], 2);
      tri([[cx, h + 0.012, cz], [cx + Math.cos(q) * 0.011, h + 0.009, cz + Math.sin(q) * 0.011], [cx + Math.cos(w) * 0.011, h + 0.009, cz + Math.sin(w) * 0.011]], [0.75, 0.42, 0.03], 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('bloom', new THREE.Float32BufferAttribute(bloom, 1));
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const CELL = 16, REACH = 34, CLUMPS = 6000;
function sowLawns(scene) {
  const lawn = typeof LIFE !== 'undefined' && LIFE.lots && LIFE.lots.lawn;
  if (lawn) {
    lawn.map = lawn.emissiveMap = grassTexture(PHOTO_GRASS.map, 1.55, true);
    lawn.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec2 vTurf; attribute float turfEdge, turfWidth; varying float vTurfEdge, vTurfWidth;\n' + sh.vertexShader
        .replace('#include <project_vertex>', '#include <project_vertex>\nvTurf = position.xz; vTurfEdge = turfEdge; vTurfWidth = turfWidth;');
      sh.fragmentShader = 'varying vec2 vTurf; varying float vTurfEdge, vTurfWidth;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          float growth = 0.5 + 0.3 * sin(vTurf.x * 0.54 + sin(vTurf.y * 0.36)) + 0.2 * sin(dot(vTurf, vec2(0.92, -0.37)));
          vec3 turf = diffuseColor.rgb * mix(vec3(0.77, 0.85, 0.67), vec3(1.16, 1.07, 0.94), growth);
          diffuseColor.rgb = mix(turf * vec3(1.04, 0.84, 0.61), turf, smoothstep(0.0, 0.72, min(vTurfEdge, vTurfWidth - vTurfEdge)));`);
    };
    lawn.customProgramCacheKey = () => 'lawnEdge';
    lawn.needsUpdate = true;
  }
  const turf = [];
  scene.traverse(o => {
    const m = o.isMesh && o.material;
    if (m && m.color && !m.map && m.color.getHex() === C(0x2c4a26).getHex()) { m.map = grassTexture(PHOTO_GRASS.map, 9, true); m.normalMap = grassTexture(PHOTO_GRASS.nor, 9); m.color.set(0xffffff); m.needsUpdate = true; }
    if (m && m === lawn) turf.push(o);
  });
  if (!turf.length) return;
  const r = localRand(4242), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (const mesh of turf) {
    const p = mesh.geometry.attributes.position, idx = mesh.geometry.index;
    const across = mesh.geometry.attributes.aSL;
    const left = across.getY(0), right = across.getY(1);
    const edge = new Float32Array(p.count);
    // The ribbon has two vertices per cross-section. Carry distance from both edges in metres.
    // Fragment distance is reconstructed from the across-road coordinate to keep the fade narrow.
    for (let i = 0; i < edge.length; i++) edge[i] = across.getY(i) - left;
    mesh.geometry.setAttribute('turfEdge', new THREE.BufferAttribute(edge, 1));
    mesh.geometry.setAttribute('turfWidth', new THREE.BufferAttribute(new Float32Array(p.count).fill(right - left), 1));
    for (let i = 0; i < idx.count; i += 3) {
      a.fromBufferAttribute(p, idx.getX(i)); b.fromBufferAttribute(p, idx.getX(i + 1)); c.fromBufferAttribute(p, idx.getX(i + 2));
      let n = e1.subVectors(b, a).cross(e2.subVectors(c, a)).length() * 0.5 * 2.6;
      for (n = (n | 0) + (r() < n % 1 ? 1 : 0); n > 0; n--) {
        let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const x = a.x + (b.x - a.x) * u + (c.x - a.x) * v, z = a.z + (b.z - a.z) * u + (c.z - a.z) * v, key = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
        const acrossAt = across.getY(idx.getX(i)) * (1 - u - v) + across.getY(idx.getX(i + 1)) * u + across.getY(idx.getX(i + 2)) * v;
        const room = Math.min(acrossAt - left, right - acrossAt);
        if (room < 0.47) continue;
        const growth = 0.6 + 0.4 * Math.sin(x * 0.55 + Math.sin(z * 0.33)) * Math.cos(z * 0.41);
        if (r() > 0.52 + 0.48 * growth) continue;
        let list = GROUND.cells.get(key); if (!list) GROUND.cells.set(key, list = []);
        list.push(x, a.y, z, r());
      }
    }
  }
  GROUND.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: C(0x14230c), emissiveIntensity: 0 });
  GROUND.mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = GROUND.u;
    // a blade has no dark side: light both faces as the front, or half the lawn turns to black spikes
    sh.fragmentShader = sh.fragmentShader.split('gl_FrontFacing').join('true');
    sh.vertexShader = 'uniform float uTime; attribute float bloom;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec3 at = instanceMatrix[3].xyz;
    float lot = fract(sin(dot(at.xz, vec2(12.9898, 78.233))) * 43758.5453);
    if (bloom > 0.5 && lot < (bloom > 1.5 ? 0.9 : 0.55)) transformed *= 0.0; float gust = sin(uTime * 1.7 + at.x * 0.31 + at.z * 0.23) + 0.4 * sin(uTime * 4.3 + at.x + at.z);
    transformed.x += gust * transformed.y * transformed.y * 1.6; }`);
  };
  GROUND.lawn = lawn;
  GROUND.grass = new THREE.InstancedMesh(bladeClump(), GROUND.mat, CLUMPS);
  GROUND.grass.frustumCulled = false; GROUND.grass.receiveShadow = true; GROUND.grass.count = 0;
  // tendGrass writes only yaw, height and place: without this 1 every clump's matrix collapses and no blade is drawn
  for (let i = 0; i < CLUMPS; i++) GROUND.grass.instanceMatrix.array[i * 16 + 15] = 1;
  GROUND.grass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CLUMPS * 3), 3);
  scene.add(GROUND.grass);
}
function tendGrass(view) {
  const g = GROUND.grass; if (!g) return;
  GROUND.u.value = performance.now() / 1000 % 3600;
  GROUND.mat.emissiveIntensity = GROUND.lawn.emissiveIntensity > 0 ? 0.35 : 0;
  const p = view.position;
  if (GROUND.at && (p.x - GROUND.at.x) ** 2 + (p.z - GROUND.at.z) ** 2 < 36) return;
  GROUND.at = { x: p.x, z: p.z };
  const matrices = g.instanceMatrix.array, colors = g.instanceColor.array;
  let n = 0;
  const x0 = Math.floor((p.x - REACH) / CELL), x1 = Math.floor((p.x + REACH) / CELL), z0 = Math.floor((p.z - REACH) / CELL), z1 = Math.floor((p.z + REACH) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const list = GROUND.cells.get(cx + ',' + cz); if (!list) continue;
    for (let i = 0; i < list.length && n < CLUMPS; i += 4) {
      const x = list[i], y = list[i + 1], z = list[i + 2], k = list[i + 3];
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d2 > REACH ** 2) continue;
      const fade = d2 <= (REACH - 10) ** 2 ? 1 : (REACH - Math.sqrt(d2)) / 10;
      const width = 0.82 + k * 0.18, cos = Math.cos(k * TAU) * width, sin = Math.sin(k * TAU) * width;
      // The identity entries stay in place. Only yaw, vertical scale and position change.
      const m = n * 16, c = n * 3;
      matrices[m] = cos;
      matrices[m + 2] = -sin;
      matrices[m + 5] = (0.62 + k * 0.66) * fade;
      matrices[m + 8] = sin;
      matrices[m + 10] = cos;
      matrices[m + 12] = x;
      matrices[m + 13] = y;
      matrices[m + 14] = z;
      colors[c] = 0.8 + k * 0.45;
      colors[c + 1] = 0.85 + ((k * 7) % 1) * 0.3;
      colors[c + 2] = 0.75 + ((k * 13) % 1) * 0.3;
      n++;
    }
  }
  g.count = n;
  if (n) {
    for (const a of [g.instanceMatrix, g.instanceColor]) {
      a.updateRange.count = n * a.itemSize;
      a.needsUpdate = true;
    }
  }
}

// ----- fewer draws for what never moves -----
// Landmarks, billboards, lawn strips and the shade at the wall foot are each a mesh of their own. Those that share a
// material and stand together are welded into one: the same triangles and pixels, a fraction of the draw calls.
const BAKE = { near: 96, wide: 260, maxRadius: 90, draws: 0, into: 0 };
const bakeable = m => m.isMesh && !m.isInstancedMesh && !m.children.length && m.visible && m.frustumCulled && !m.customDepthMaterial &&
  m.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && !Array.isArray(m.material) && !m.material.isShaderMaterial &&
  (!m.material.transparent || m.material.userData.bake) && !m.geometry.isInstancedBufferGeometry && !Object.keys(m.geometry.morphAttributes).length;
const bakeKey = m => [m.material.uuid, +m.castShadow, +m.receiveShadow, m.renderOrder, Object.entries(m.geometry.attributes).map(([n, a]) => n + a.itemSize + a.array.constructor.name + +a.normalized).sort().join()].join('|');
function weld(meshes) {
  const parts = meshes.map(m => m.matrixWorld.equals(_sceneIdentity)
    ? m.geometry : m.geometry.clone().applyMatrix4(m.matrixWorld));
  const out = new THREE.BufferGeometry();
  let nv = 0, ni = 0; for (const g of parts) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  for (const [name, a] of Object.entries(parts[0].attributes)) {
    const all = new a.array.constructor(nv * a.itemSize); let o = 0;
    for (const g of parts) { const b = g.attributes[name]; all.set(b.array.subarray(0, b.count * b.itemSize), o); o += b.count * b.itemSize; }
    out.setAttribute(name, new THREE.BufferAttribute(all, a.itemSize, a.normalized));
  }
  const idx = nv <= 65536 ? new Uint16Array(ni) : new Uint32Array(ni); let v = 0, i = 0;
  for (const g of parts) {
    const n = g.attributes.position.count;
    if (g.index) for (let k = 0; k < g.index.count; k++) idx[i++] = g.index.array[k] + v; else for (let k = 0; k < n; k++) idx[i++] = k + v;
    v += n;
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere();
  const first = meshes[0], m = new THREE.Mesh(out, first.material);
  m.userData.low = meshes.every(x => x.userData.low); m.castShadow = first.castShadow; m.receiveShadow = first.receiveShadow; m.renderOrder = first.renderOrder; m.matrixAutoUpdate = false;
  return m;
}
// small enough and the right way out (a mirrored part would be turned inside out by baking its matrix in)
const bakeSpot = m => {
  if (m.matrixWorld.determinant() <= 0) return null;
  if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
  const s = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld);
  return s.radius < BAKE.maxRadius ? s.center : null;
};
function bakeStatic(scene) {
  scene.updateMatrixWorld(true);
  // loose meshes already in world space
  const loose = new Map(), fixed = new Set([W.ground, W.hills, W.buildings, ...(W.reflective || [])]);
  for (const m of scene.children) {
    if (fixed.has(m) || !bakeable(m) || !m.matrixWorld.equals(_sceneIdentity)) continue;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const c = m.geometry.boundingSphere.center, cell = m.material.userData.bake || BAKE.wide;
    if (!m.material.userData.bake && m.geometry.boundingSphere.radius > BAKE.maxRadius * 2) continue;
    const key = bakeKey(m) + '|' + Math.floor(c.x / cell) + ',' + Math.floor(c.z / cell);
    (loose.get(key) || loose.set(key, []).get(key)).push(m);
  }
  for (const list of loose.values()) if (list.length > 1) { scene.add(weld(list)); for (const m of list) scene.remove(m); BAKE.draws += list.length; BAKE.into++; }
  // landmark groups: welded across neighbours, and culled by their common middle as before
  if (typeof PLACES === 'undefined') return;
  const near = new Map(), placed = new Set(PLACES.groups.map(p => p.g));
  for (const p of PLACES.groups) {
    if (p.g.parent !== scene) continue; // nested in another group: its owner's visibility covers it
    const meshes = p.g.isMesh ? [p.g] : []; if (!p.g.isMesh) p.g.traverse(o => { if (o.isMesh) meshes.push(o); });
    for (const m of meshes) {
      let shown = true; for (let o = m; o && o !== scene; o = o.parent) shown = shown && o.visible;
      if (!shown || !bakeable(m) || !bakeSpot(m)) continue;
      const key = bakeKey(m) + '|' + p.modelChunk + '|' + Math.floor(p.x / BAKE.near) + ',' + Math.floor(p.z / BAKE.near);
      let b = near.get(key); if (!b) near.set(key, b = { meshes: [], x: 0, z: 0, modelChunk: p.modelChunk });
      b.meshes.push(m); b.x += p.x; b.z += p.z;
    }
  }
  for (const b of near.values()) {
    const n = b.meshes.length; if (n < 2) continue;
    const g = weld(b.meshes); scene.add(g); PLACES.groups.push({ g, x: b.x / n, z: b.z / n, modelChunk: b.modelChunk });
    for (const m of b.meshes) m.parent.remove(m);
    BAKE.draws += n; BAKE.into++;
  }
  const empty = o => !o.isMesh && !o.isPoints && !o.isLine && !o.isLight && !o.isSprite && o.children.every(empty);
  PLACES.groups = PLACES.groups.filter(p => { if (!p.g.parent) return false; if (p.g.parent !== scene || !placed.has(p.g) || !empty(p.g)) return true; scene.remove(p.g); return false; });
}

// the street trees come in blocks with culling off: cull them tree by tree, for every camera and shadow box
function cullTrees() {
  if (typeof TREES === 'undefined') return;
  for (const b of TREES.blocks) for (const m of [...b.near, ...b.far]) {
    m.geometry.boundingSphere = null; // was the whole block; the test below wants one tree
    trackInstances(m, 1.5); m.updateMatrix(); m.matrixAutoUpdate = false;
  }
}

function finishGround(scene, renderer, quality) {
  setupShadows(renderer, quality);
  scene.traverse(o => { if (o.isMesh) castFrom(o); });
  if (!W.map.canyon) return;
  contactPatches();
  wallFootShade(scene);
  sowLawns(scene);
  if (new URLSearchParams(location.search).get('bake') !== '0') { bakeStatic(scene); cullTrees(); }
  for (const c of CY.chunks) c.g.traverse(o => trackInstances(o, 0.5));
  if (typeof cullChunks === 'function') cullChunks = (base => function (view, far, detail) { base(view, far, detail); if (view === camera && far > 200) tendGrass(view); })(cullChunks);
}
