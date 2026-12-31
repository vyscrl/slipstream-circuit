'use strict';
// ---------- pedestrians: photo-textured people, skinned in the vertex shader from baked animation frames ----------
// Meshes, atlases and bone tables come from models/people.js (tools/bake-people.py), fetched once the game is running.
const PED_PHONE = matchMedia('(pointer: coarse)').matches;
const PED_NEAR = PED_PHONE ? 10 : 24, PED_FAR = PED_PHONE ? 30 : 48;
const PED_AVATARS = PED_PHONE ? 5 : 8;
const PED_DETAIL_ENTER = PED_PHONE ? 17 : 22;
const PED_DETAIL_EXIT = PED_PHONE ? 22 : 28;
const PED_RANGE = PED_PHONE ? 95 : 120;
const PED_Y = 0.15; // pavement height

const crowd = { people: [], seen: [], avatars: [], pose: new THREE.Object3D(), requested: false };

function pedestrianBytes(text) {
  const raw = atob(text), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function pedestrianGeometry(lod, capacity, influences) {
  const bytes = pedestrianBytes(lod.data), view = new DataView(bytes.buffer), n = lod.count, stride = 21;
  const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const bone = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const o = i * stride;
    for (let a = 0; a < 3; a++) {
      position[i * 3 + a] = view.getInt16(o + a * 2, true) / 1000;
      normal[i * 3 + a] = view.getInt8(o + 6 + a) / 127;
    }
    uv[i * 2] = view.getUint16(o + 9, true) / 65535; uv[i * 2 + 1] = view.getUint16(o + 11, true) / 65535;
    const joint = bytes.subarray(o + 13, o + 17), blend = bytes.subarray(o + 17, o + 21);
    if (influences === 4) {
      bone.set(joint, i * 4);
      weight.set(blend, i * 4);
    } else {
      // Retain the two strongest joints for small on-screen silhouettes.
      let first = 0, second = 1;
      if (blend[second] > blend[first]) [first, second] = [second, first];
      for (let j = 2; j < 4; j++) {
        if (blend[j] > blend[first]) { second = first; first = j; }
        else if (blend[j] > blend[second]) second = j;
      }
      const primary = Math.round(255 * blend[first] / (blend[first] + blend[second] || 1));
      bone[i * 4] = joint[first];
      bone[i * 4 + 1] = joint[second];
      weight[i * 4] = primary;
      weight[i * 4 + 1] = 255 - primary;
    }
  }
  const index = new Uint16Array((bytes.length - n * stride) / 2);
  for (let i = 0; i < index.length; i++) index[i] = view.getUint16(n * stride + i * 2, true);
  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aBone', new THREE.BufferAttribute(bone, 4));
  geo.setAttribute('aWeight', new THREE.BufferAttribute(weight, 4, true));
  geo.setAttribute('aAnim', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage));
  return geo;
}

// one row per animation frame, three texels (a 3x4 matrix) per bone
function pedestrianFrames(avatar, bones) {
  const bytes = pedestrianBytes(avatar.anim), view = new DataView(bytes.buffer);
  const data = new Float32Array(bytes.length / 2);
  for (let i = 0; i < data.length; i++) data[i] = view.getInt16(i * 2, true) / (i % 4 === 3 ? 8192 : 32767);
  const tex = new THREE.DataTexture(data, bones * 3, avatar.rows, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function pedestrianMaterial(map, frames, size, influences) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0, side: THREE.DoubleSide,
    emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uFrames = { value: frames };
    sh.uniforms.uFrameSize = { value: size };
    sh.vertexShader = `attribute vec4 aBone, aWeight;
attribute vec3 aAnim;
uniform sampler2D uFrames;
uniform vec2 uFrameSize;
` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
  vec4 r0 = vec4(0.0), r1 = vec4(0.0), r2 = vec4(0.0);
  for (int i = 0; i < ${influences}; i++) {
    float w = aWeight[i];
    if (w <= 0.0) continue;
    float x = aBone[i] * 3.0 + 0.5;
    for (int f = 0; f < 2; f++) {
      float k = w * (f == 0 ? 1.0 - aAnim.z : aAnim.z), y = ((f == 0 ? aAnim.x : aAnim.y) + 0.5) / uFrameSize.y;
      r0 += k * texture2D(uFrames, vec2(x / uFrameSize.x, y));
      r1 += k * texture2D(uFrames, vec2((x + 1.0) / uFrameSize.x, y));
      r2 += k * texture2D(uFrames, vec2((x + 2.0) / uFrameSize.x, y));
    }
  }
  vec3 objectNormal = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));`)
      .replace('#include <begin_vertex>', `
  vec4 bind = vec4(position, 1.0);
  vec3 transformed = vec3(dot(r0, bind), dot(r1, bind), dot(r2, bind));`);
    // the lower left quarter of the atlas is hair and lashes; its mask sits to the right of it
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
  if (vUv.y < 0.5 && texture2D(map, vUv + vec2(0.5, 0.0)).r < 0.4) discard;
  #include <map_fragment>`);
  };
  m.customProgramCacheKey = () => 'pedestrian-' + influences;
  return m;
}

function pedestrianInstances(scene, geo, mat, capacity) {
  const mesh = new THREE.InstancedMesh(geo, mat, capacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

function loadPedestrians() {
  crowd.requested = true;
  const script = document.createElement('script');
  script.src = 'models/people.js';
  script.onload = () => PEOPLE_DATA.avatars.slice(0, PED_AVATARS).forEach((avatar, slot) => {
    const image = new Image();
    image.onload = () => {
      let source = image;
      if (PED_PHONE) {
        source = document.createElement('canvas');
        source.width = source.height = 512;
        source.getContext('2d').drawImage(image, 0, 0, 512, 512);
      }
      const map = new THREE.Texture(source);
      map.encoding = THREE.sRGBEncoding;
      map.anisotropy = 4;
      map.needsUpdate = true;
      const frames = pedestrianFrames(avatar, PEOPLE_DATA.bones);
      const size = new THREE.Vector2(PEOPLE_DATA.bones * 3, avatar.rows);
      const lod = (data, capacity, influences) => pedestrianInstances(crowd.scene,
        pedestrianGeometry(data, capacity, influences), pedestrianMaterial(map, frames, size, influences), capacity);
      crowd.avatars[slot] = {
        clips: avatar.clips, hand: avatar.hand,
        near: lod(avatar.near, PED_NEAR, 4),
        far: lod(avatar.far, PED_FAR, 2),
      };
    };
    image.src = avatar.atlas;
  });
  document.head.appendChild(script);
}

// canopy with a shaft down to the hand; the origin is the grip
function pedestrianUmbrella() {
  const profile = [[0, 0.87], [0.22, 0.83], [0.42, 0.73], [0.54, 0.6]].reverse();
  const canopy = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 10);
  const shaft = new THREE.CylinderGeometry(0.011, 0.011, 0.79, 5).translate(0, 0.44, 0);
  const tip = new THREE.CylinderGeometry(0.013, 0.019, 0.08, 5).translate(0, 0.88, 0);
  return mergeGeos([canopy, shaft, tip], [new THREE.Color(1, 1, 1), new THREE.Color(0.16, 0.16, 0.16), new THREE.Color(0.3, 0.3, 0.3)]);
}

function buildPedestrians(scene) {
  const rng = localRand(47291);
  const r = () => rng(), R = (lo, hi) => lo + (hi - lo) * r();
  const pick = list => list[Math.floor(r() * list.length)];
  crowd.scene = scene;
  crowd.umbrellas = pedestrianInstances(scene, pedestrianUmbrella(),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.66, vertexColors: true }), PED_NEAR + PED_FAR);
  // a soft contact patch under each person
  const patch = canvasTex(64, 64, x => {
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(0,0,0,0.8)'); g.addColorStop(0.45, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  }, { repeat: false });
  crowd.shadows = pedestrianInstances(scene, new THREE.PlaneGeometry(0.85, 0.85).rotateX(-Math.PI / 2).translate(0, 0.014, 0),
    new THREE.MeshBasicMaterial({ map: patch, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), PED_NEAR + PED_FAR);
  crowd.people.length = 0;
  const shades = ['#c8322c', '#1a1c20', '#e8c030', '#2a78b8', '#d8d8dc', '#8a3ab0'];
  // walkers, joggers, people standing about, and pairs side by side
  for (const side of [-1, 1]) for (let s = r() * 8; s < W.L; s += R(2, 9)) {
    const kind = r(), dir = r() < 0.5 ? -1 : 1, v = (kind < 0.25 ? 0 : kind > 0.94 ? R(2.6, 3.4) : R(0.8, 1.7)) * dir;
    const one = () => ({ s, side, lat: R(9.2, 10.1), v, k: R(0.95, 1.04), umbrella: r() < 0.7, shade: C(pick(shades)),
      look: Math.floor(r() * 840), ph: r(), turn: v ? 0 : R(-0.8, 0.8) });
    const first = one();
    crowd.people.push(first);
    if (r() < 0.22 && Math.abs(v) < 2) {
      const mate = one();
      mate.lat = first.lat + 0.62;
      mate.look = first.look + 1 + Math.floor(r() * 3); // never the same face twice side by side
      if (!v) { first.turn = -side * 0.55; mate.turn = side * 0.55; } // chatting
      crowd.people.push(mate);
    }
  }
}

function updatePedestrians(dt, view, ps) {
  if (!crowd.requested) loadPedestrians();
  const { umbrellas, shadows, pose, avatars } = crowd;
  const rain = CY.rain > 0.05;
  umbrellas.count = shadows.count = 0;
  const ready = avatars.filter(Boolean);
  for (const a of ready) a.near.count = a.far.count = 0;
  if (!ready.length) return;
  const seen = crowd.seen;
  seen.length = 0;
  for (const person of crowd.people) {
    person.s = (person.s + person.v * dt + W.L) % W.L;
    const along = wrapS(person.s - ps);
    if (along < -55 || along > 140 || placeHeadlands(person.s) || goldenGate(person.s)) continue;
    const q = posAt(person.s, person.side * person.lat);
    person.d = (q.x - view.position.x) ** 2 + (q.z - view.position.z) ** 2;
    if (person.d > PED_RANGE ** 2) continue;
    person.x = q.x; person.z = q.z; person.heading = Math.atan2(q.tx, q.tz);
    seen.push(person);
  }
  // nearest first, so the budgets always go to the people who are easiest to see
  seen.sort((a, b) => a.d - b.d);
  let near = 0, far = 0;
  for (const person of seen) {
    const avatar = avatars[person.look % PED_AVATARS];
    if (!avatar) continue;
    // Hysteresis keeps the silhouette stable as the camera crosses the transition.
    person.detailed = person.d < (person.detailed ? PED_DETAIL_EXIT : PED_DETAIL_ENTER) ** 2;
    const close = person.detailed && near < PED_NEAR;
    if (!close && far >= PED_FAR) continue;
    close ? near++ : far++;
    const mesh = close ? avatar.near : avatar.far;
    const speed = Math.abs(person.v), running = speed > 2, holding = rain && person.umbrella && !running;
    const name = running ? 'run' : (speed ? 'walk' : 'idle') + (holding ? 'Hold' : '');
    const [row, frames, step, seconds] = avatar.clips[name];
    // the cycle follows the ground covered, so the feet do not slide
    const cycle = speed ? CY.time * speed / (step * person.k) : CY.time / seconds;
    const at = ((cycle + person.ph) % 1) * frames, a = Math.floor(at) % frames;
    const heading = person.heading + (person.v < 0 ? Math.PI : 0) + person.turn;
    pose.position.set(person.x, PED_Y, person.z);
    pose.rotation.set(0, heading, 0);
    pose.scale.setScalar(person.k);
    pose.updateMatrix();
    const slot = mesh.count++;
    mesh.setMatrixAt(slot, pose.matrix);
    mesh.geometry.attributes.aAnim.setXYZ(slot, row + a, row + (a + 1) % frames, at - Math.floor(at));
    shadows.setMatrixAt(shadows.count++, pose.matrix);
    if (holding) {
      const grip = V3(...avatar.hand).applyMatrix4(pose.matrix);
      pose.position.copy(grip);
      pose.rotation.set(0.055 * Math.sin(at * 2 * Math.PI / frames), heading, 0.14);
      pose.updateMatrix();
      const index = umbrellas.count++;
      umbrellas.setMatrixAt(index, pose.matrix);
      umbrellas.setColorAt(index, person.shade);
    }
  }
  for (const a of ready) for (const mesh of [a.near, a.far]) {
    if (!mesh.count) continue;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.geometry.attributes.aAnim.needsUpdate = true;
  }
  if (umbrellas.count) {
    umbrellas.instanceMatrix.needsUpdate = true;
    umbrellas.instanceColor.needsUpdate = true;
  }
  if (shadows.count) shadows.instanceMatrix.needsUpdate = true;
}
