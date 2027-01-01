'use strict';
// ---------- grounding: long sun shadows, contact shade where things meet the floor, and real grass ----------
// Runs after buildWorld; it only reads what the other files built.
const GROUND = { half: 45, lawnTris: [], cells: new Map(), grass: null, mat: null, u: { value: 0 }, at: null };

function setupShadows(renderer, quality) {
  const low = quality.shadow <= 1024, s = W.sun.shadow, c = s.camera;
  GROUND.half = low ? 30 : 45;
  const size = Math.min(low ? 1536 : 3072, renderer.capabilities.maxTextureSize);
  s.mapSize.set(size, size); c.left = c.bottom = -GROUND.half; c.right = c.top = GROUND.half; c.near = 1; c.far = 800; c.updateProjectionMatrix();
  s.bias = -0.00015; s.normalBias = 0.05;
}

const _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sc = new THREE.Vector3(), _sd = new THREE.Vector3();
const sunShadowFloor = () => lerp(0.67, 0.84, sstep(0.35, 0.85, W.tod.night));
// the shadow box sits ahead of the camera and moves in whole texels, so edges do not crawl
function followSun(car) {
  const s = W.sun, d = _sd.copy(W.sunDir), e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, lead = GROUND.half * 0.6;
  // a street between towers only gets sun from fairly high up; a low light direction left every road in the dark
  const floor = sunShadowFloor();
  if (d.y < floor) {
    const flat = Math.hypot(d.x, d.z) || 1;
    const k = Math.sqrt(1 - floor * floor) / flat;
    d.set(d.x * k, floor, d.z * k);
  }
  d.normalize();
  _sc.set(car.x - e[8] / l * lead, 0, car.z - e[10] / l * lead);
  _sr.set(d.z, 0, -d.x).normalize(); _su.crossVectors(d, _sr).normalize();
  const texel = GROUND.half * 2 / s.shadow.mapSize.x, x = _sc.dot(_sr), y = _sc.dot(_su);
  _sc.addScaledVector(_sr, Math.round(x / texel) * texel - x).addScaledVector(_su, Math.round(y / texel) * texel - y);
  s.target.position.copy(_sc); s.position.copy(_sc).addScaledVector(d, 400); s.target.updateMatrixWorld();
}

// everything solid and standing throws a shadow; lit panels, glass cards and the far backdrop do not
function castFrom(mesh) {
  const m = mesh.material;
  if (!m || Array.isArray(m) || m.transparent || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
  if (mesh === W.ground || mesh === W.hills || m === W.seaMat || m === W.waterMat) return;
  const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const h = g.boundingBox.max.y - g.boundingBox.min.y, span = g.boundingBox.max.x - g.boundingBox.min.x;
  if (!mesh.isInstancedMesh && (h < 1 || span > 600)) return;
  if (mesh.isInstancedMesh && !mesh.instanceMatrix.array.some((v, i) => i % 16 === 5 && v * h > 1.2)) return; // nothing in the batch stands tall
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
    const a = r() * TAU, d = Math.sqrt(r()) * 0.42, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.07 + r() * 0.13, w = 0.012 + r() * 0.01, turn = r() * TAU, lean = 0.02 + r() * 0.08;
    const sx = Math.cos(turn) * w, sz = Math.sin(turn) * w, lx = -Math.sin(turn) * lean, lz = Math.cos(turn) * lean;
    const p = [[x - sx, 0, z - sz], [x + sx, 0, z + sz], [x + lx * 0.4 + sx * 0.6, h * 0.65, z + lz * 0.4 + sz * 0.6], [x + lx * 0.4 - sx * 0.6, h * 0.65, z + lz * 0.4 - sz * 0.6], [x + lx, h, z + lz]];
    const dry = r() < 0.12;
    for (const i of [0, 1, 2, 0, 2, 3, 3, 2, 4]) {
      pos.push(...p[i]); nor.push(lx * 2, 1, lz * 2);
      const k = 0.45 + 0.75 * (p[i][1] / h); col.push((dry ? 0.17 : 0.055) * k, (dry ? 0.15 : 0.115) * k, (dry ? 0.06 : 0.028) * k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const CELL = 16, REACH = 36, CLUMPS = 6000;
function sowLawns(scene) {
  const lawn = typeof LIFE !== 'undefined' && LIFE.lots && LIFE.lots.lawn;
  // the park lawns and the flat green slabs both take the photograph
  if (lawn) { lawn.map = lawn.emissiveMap = grassTexture(PHOTO_GRASS.map, 2, true); lawn.needsUpdate = true; }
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
    for (let i = 0; i < idx.count; i += 3) {
      a.fromBufferAttribute(p, idx.getX(i)); b.fromBufferAttribute(p, idx.getX(i + 1)); c.fromBufferAttribute(p, idx.getX(i + 2));
      let n = e1.subVectors(b, a).cross(e2.subVectors(c, a)).length() * 0.5 * 2.6;
      for (n = (n | 0) + (r() < n % 1 ? 1 : 0); n > 0; n--) {
        let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const x = a.x + (b.x - a.x) * u + (c.x - a.x) * v, z = a.z + (b.z - a.z) * u + (c.z - a.z) * v, key = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
        let list = GROUND.cells.get(key); if (!list) GROUND.cells.set(key, list = []);
        list.push(x, a.y, z, r());
      }
    }
  }
  GROUND.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: C(0x14230c), emissiveIntensity: 0 });
  GROUND.mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = GROUND.u;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec3 at = instanceMatrix[3].xyz; float gust = sin(uTime * 1.7 + at.x * 0.31 + at.z * 0.23) + 0.4 * sin(uTime * 4.3 + at.x + at.z);
    transformed.x += gust * transformed.y * transformed.y * 1.6; }`);
  };
  GROUND.lawn = lawn;
  GROUND.grass = new THREE.InstancedMesh(bladeClump(), GROUND.mat, CLUMPS);
  GROUND.grass.frustumCulled = false; GROUND.grass.receiveShadow = true; GROUND.grass.count = 0;
  GROUND.grass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CLUMPS * 3), 3);
  scene.add(GROUND.grass);
}
const _gd = new THREE.Object3D(), _gc = new THREE.Color();
function tendGrass(view) {
  const g = GROUND.grass; if (!g) return;
  GROUND.u.value = performance.now() / 1000 % 3600;
  GROUND.mat.emissiveIntensity = GROUND.lawn.emissiveIntensity > 0 ? 0.35 : 0;
  const p = view.position;
  if (GROUND.at && (p.x - GROUND.at.x) ** 2 + (p.z - GROUND.at.z) ** 2 < 36) return;
  GROUND.at = { x: p.x, z: p.z };
  let n = 0;
  const x0 = Math.floor((p.x - REACH) / CELL), x1 = Math.floor((p.x + REACH) / CELL), z0 = Math.floor((p.z - REACH) / CELL), z1 = Math.floor((p.z + REACH) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const list = GROUND.cells.get(cx + ',' + cz); if (!list) continue;
    for (let i = 0; i < list.length && n < CLUMPS; i += 4) {
      const d = Math.hypot(list[i] - p.x, list[i + 2] - p.z); if (d > REACH) continue;
      const k = list[i + 3], fade = Math.min(1, (REACH - d) / 10);
      _gd.position.set(list[i], list[i + 1], list[i + 2]); _gd.rotation.set(0, k * TAU, 0); _gd.scale.set(1, (0.7 + k * 0.7) * fade, 1); _gd.updateMatrix();
      g.setMatrixAt(n, _gd.matrix); g.setColorAt(n, _gc.setRGB(0.8 + k * 0.45, 0.85 + ((k * 7) % 1) * 0.3, 0.75 + ((k * 13) % 1) * 0.3)); n++;
    }
  }
  g.count = n; g.instanceMatrix.needsUpdate = true; g.instanceColor.needsUpdate = true;
}

function finishGround(scene, renderer, quality) {
  setupShadows(renderer, quality);
  // open sky fills what the buildings shade. The colour is lifted, since weather.js rewrites the intensity every frame
  if (W.map.canyon) applyTod = (base => function () { base(); const k = 1 + 0.45 * (1 - W.tod.night); W.hemi.color.multiplyScalar(k); W.hemi.groundColor.multiplyScalar(k); })(applyTod);
  scene.traverse(o => { if (o.isMesh) castFrom(o); });
  if (!W.map.canyon) return;
  contactPatches();
  wallFootShade(scene);
  sowLawns(scene);
  if (typeof cullChunks === 'function') cullChunks = (base => function (view, far, detail) { base(view, far, detail); if (view === camera && far > 200) tendGrass(view); })(cullChunks);
}
