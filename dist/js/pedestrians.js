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

// skeleton indices from tools/bake-people.py
const PED_BONE = { chest: 3, lHand: 9, lFoot: 12, rFoot: 20 };
// garment colours, as multipliers on the photograph's own light and shade (linear)
const PED_DYES = [[0.14, 0.14, 0.15], [0.5, 0.52, 0.55], [1.7, 1.6, 1.45], [0.22, 0.34, 0.8], [2.1, 0.36, 0.3], [0.45, 1.2, 1.15],
  [0.85, 0.95, 0.42], [2.2, 1.35, 0.25], [1.05, 0.3, 0.5], [1.6, 1.1, 0.7], [0.5, 1.0, 0.55], [0.8, 0.55, 1.55], [2.3, 0.85, 0.2]];
const PED_SHOP_LIGHT = [[1.0, 0.66, 0.34], [1.0, 0.78, 0.55], [0.55, 0.8, 1.0], [1.0, 0.3, 0.62], [0.3, 0.95, 0.85], [1.0, 0.86, 0.66], [0.08, 0.06, 0.05]];

const crowd = { people: [], seen: [], avatars: [], pose: new THREE.Object3D(), bone: new THREE.Matrix4(), local: new THREE.Matrix4(), requested: false };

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
  for (const [name, size] of [['aAnim', 3], ['aTop', 3], ['aLegs', 3], ['aLamp', 4], ['aShop', 4]])
    geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(THREE.DynamicDrawUsage));
  return geo;
}

// where props and footfalls hang, in the bind pose: the middle of the vertices a bone carries
function pedestrianAnchors(geo) {
  const P = geo.attributes.position.array, B = geo.attributes.aBone.array, Wt = geo.attributes.aWeight.array;
  const mid = bone => {
    const c = [0, 0, 0];
    let n = 0, back = 0;
    for (let i = 0; i < P.length / 3; i++) {
      let w = 0;
      for (let j = 0; j < 4; j++) if (B[i * 4 + j] === bone) w += Wt[i * 4 + j];
      if (w < 150) continue;
      for (let a = 0; a < 3; a++) c[a] += P[i * 3 + a];
      back = Math.min(back, P[i * 3 + 2]); n++;
    }
    return n ? { x: c[0] / n, y: c[1] / n, z: c[2] / n, back } : null;
  };
  return { chest: mid(PED_BONE.chest), hand: mid(PED_BONE.lHand), lFoot: mid(PED_BONE.lFoot), rFoot: mid(PED_BONE.rFoot) };
}

// the bone's bind-to-posed matrix, blended between two animation frames
function pedestrianBone(out, data, bones, row, next, mix, bone) {
  const a = (row * bones + bone) * 12, b = (next * bones + bone) * 12, m = out.elements;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) m[c * 4 + r] = data[a + r * 4 + c] * (1 - mix) + data[b + r * 4 + c] * mix;
  m[3] = m[7] = m[11] = 0; m[15] = 1;
  return out;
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

// bone matrices for this vertex, read from the animation texture
const pedestrianSkin = influences => `  vec4 r0 = vec4(0.0), r1 = vec4(0.0), r2 = vec4(0.0);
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
`;
// the same pose seen from the sun, so the people near the car throw real walking shadows
function pedestrianDepth(frames, size, influences) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uFrames = { value: frames }; sh.uniforms.uFrameSize = { value: size };
    sh.vertexShader = 'attribute vec4 aBone, aWeight; attribute vec3 aAnim; uniform sampler2D uFrames; uniform vec2 uFrameSize;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `${pedestrianSkin(influences)}
  vec4 bind = vec4(position, 1.0); vec3 transformed = vec3(dot(r0, bind), dot(r1, bind), dot(r2, bind));`);
  };
  m.customProgramCacheKey = () => 'pedestrian-depth-' + influences;
  return m;
}

function pedestrianMaterial(map, frames, size, influences) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0, side: THREE.DoubleSide,
    emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uFrames = { value: frames };
    sh.uniforms.uFrameSize = { value: size };
    sh.vertexShader = `attribute vec4 aBone, aWeight;
attribute vec3 aAnim, aTop, aLegs;
attribute vec4 aLamp, aShop;
uniform sampler2D uFrames;
uniform vec2 uFrameSize;
varying vec3 vTop, vLegs, vLit, vRim;
varying float vBindY;
` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
${pedestrianSkin(influences)}  vec3 objectNormal = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));`)
      .replace('#include <begin_vertex>', `
  vec4 bind = vec4(position, 1.0);
  vec3 transformed = vec3(dot(r0, bind), dot(r1, bind), dot(r2, bind));
  // street lamp and shop window light, worked out per vertex so that it costs next to nothing
  vec3 wn = normalize(mat3(instanceMatrix) * objectNormal);
  vec3 toLamp = aLamp.xyz - mat3(instanceMatrix) * transformed;
  float d2 = dot(toLamp, toLamp), lampAt = aLamp.w / (1.0 + d2 * 0.012);
  vec2 face = vec2(sin(aShop.w), cos(aShop.w));
  float shopAt = max(dot(wn.xz, face) * 0.75 + 0.25, 0.0) * (1.0 - 0.45 * clamp(transformed.y / 1.9, 0.0, 1.0));
  vLit = vec3(1.0, 0.64, 0.33) * lampAt * max(dot(wn, toLamp) / sqrt(d2) * 0.85 + 0.15, 0.0) + aShop.rgb * shopAt;
  vRim = aShop.rgb + vec3(1.0, 0.64, 0.33) * lampAt * 0.5;
  vTop = aTop; vLegs = aLegs; vBindY = position.y;`);
    // the lower left quarter of the atlas is hair and lashes; its mask sits to the right of it.
    // the upper left quarter is the body: its cloth is re-dyed per person, its skin is left alone
    sh.fragmentShader = `varying vec3 vTop, vLegs, vLit, vRim;
varying float vBindY;
` + sh.fragmentShader.replace('#include <map_fragment>', `
  if (vUv.y < 0.5 && texture2D(map, vUv + vec2(0.5, 0.0)).r < 0.4) discard;
  #include <map_fragment>
  vec3 dye = vBindY > 0.96 ? vTop : vLegs;
  if (dye.r >= 0.0 && vUv.x < 0.5 && vUv.y >= 0.5 && vBindY > 0.13) {
    vec3 c = diffuseColor.rgb;
    float skin = step(c.g * 1.18, c.r) * step(c.r, c.g * 2.7) * step(c.b * 1.02, c.g) * step(0.07, c.r);
    diffuseColor.rgb = mix(min(dot(c, vec3(0.3, 0.55, 0.15)) * dye, vec3(0.92)), c, skin);
  }`)
      .replace('#include <emissivemap_fragment>', `
  #include <emissivemap_fragment>
  float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
  totalEmissiveRadiance += diffuseColor.rgb * vLit + vRim * rim * rim * rim * 0.22;`);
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
      const near = lod(avatar.near, PED_NEAR, 4);
      near.castShadow = near.receiveShadow = true; near.customDepthMaterial = pedestrianDepth(frames, size, 4);
      crowd.avatars[slot] = {
        clips: avatar.clips, hand: avatar.hand, near, far: lod(avatar.far, PED_FAR, 2),
        frames: frames.image.data, bones: PEOPLE_DATA.bones, anchor: pedestrianAnchors(near.geometry),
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

// a rucksack, about the origin at the middle of the back; +z faces the wearer
function pedestrianBackpack() {
  // a sphere squared off into a soft rounded sack
  const body = new THREE.SphereGeometry(1, 12, 10), p = body.attributes.position;
  const square = v => Math.sign(v) * Math.pow(Math.abs(v), 0.6);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, square(p.getX(i)) * 0.14 * (1 - 0.12 * Math.max(0, p.getY(i))), square(p.getY(i)) * 0.19, square(p.getZ(i)) * 0.085);
  body.computeVertexNormals();
  const pocket = new THREE.BoxGeometry(0.19, 0.13, 0.04).translate(0, -0.07, -0.09);
  const zip = new THREE.BoxGeometry(0.17, 0.012, 0.008).translate(0, 0.0, -0.112);
  const straps = [-0.085, 0.085].map(x => new THREE.BoxGeometry(0.035, 0.34, 0.016).translate(x, 0.03, 0.084));
  const white = new THREE.Color(1, 1, 1), dark = new THREE.Color(0.55, 0.55, 0.55), pale = new THREE.Color(1.8, 1.8, 1.8);
  return mergeGeos([body, pocket, zip, ...straps], [white, dark, pale, dark, dark]);
}

// a carrier bag; the origin is the hand holding its handles
function pedestrianBag() {
  const bag = new THREE.CylinderGeometry(0.15, 0.17, 0.3, 4, 1).rotateY(Math.PI / 4).scale(0.45, 1, 1.05).translate(0, -0.29, 0);
  const handles = [-0.025, 0.025].map(x => new THREE.TorusGeometry(0.07, 0.007, 4, 8, Math.PI).rotateY(Math.PI / 2).translate(x, -0.14, 0));
  const label = [-1, 1].map(x => new THREE.BoxGeometry(0.004, 0.08, 0.12).translate(x * 0.077, -0.29, 0));
  const white = new THREE.Color(1, 1, 1), dark = new THREE.Color(0.2, 0.2, 0.2), pale = new THREE.Color(1.8, 1.8, 1.8);
  return mergeGeos([bag, ...handles, ...label], [white, dark, dark, pale, pale]);
}

// coloured per instance, so the colour buffer must exist before the warm-up compiles the shader
function pedestrianProp(scene, geo, roughness, capacity) {
  const mesh = pedestrianInstances(scene, geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness, vertexColors: true }), capacity);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
  return mesh;
}

function pedestrianDecal(scene, map, geo, capacity, opacity) {
  const mesh = pedestrianInstances(scene, geo, new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), capacity);
  mesh.renderOrder = 4; // over the lamp pools, which would otherwise wash the shadow out
  return mesh;
}

function buildPedestrians(scene) {
  const rng = localRand(47291);
  const r = () => rng(), R = (lo, hi) => lo + (hi - lo) * r();
  const pick = list => list[Math.floor(r() * list.length)];
  crowd.scene = scene;
  const all = PED_NEAR + PED_FAR;
  crowd.umbrellas = pedestrianProp(scene, pedestrianUmbrella(), 0.66, all);
  crowd.backpacks = pedestrianProp(scene, pedestrianBackpack(), 0.8, PED_NEAR);
  crowd.bags = pedestrianProp(scene, pedestrianBag(), 0.55, PED_NEAR);
  // soft contact patches: one under the body and a tight one under each shoe
  const blob = canvasTex(256, 256, x => {
    x.scale(4, 4);
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.4, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  }, { repeat: false, aniso: 4 });
  crowd.shadows = pedestrianDecal(scene, blob, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), all + PED_NEAR * 2, 0.96);
  // and by day the long shadow the sun throws: feet at the origin, stretching along +z
  const long = canvasTex(256, 512, x => {
    x.scale(4, 4);
    x.filter = 'blur(4px)'; x.fillStyle = '#000';
    const oval = (cx, cy, rx, ry) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill(); };
    // the top of the canvas is the far end: head, shoulders, hips, two legs
    oval(32, 18, 9, 11); oval(32, 48, 18, 22); oval(32, 72, 13, 14); oval(25, 98, 6, 24); oval(39, 98, 6, 24);
  }, { repeat: false, aniso: 4 });
  long.flipY = false; // the plane starts at the feet, so the legs must be there and the head at the far end
  crowd.casts = pedestrianDecal(scene, long, new THREE.PlaneGeometry(0.62, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), all, 0);
  crowd.people.length = 0;
  const shades = ['#c8322c', '#1a1c20', '#e8c030', '#2a78b8', '#d8d8dc', '#8a3ab0', '#1f6a4a', '#d86a1e', '#e890b0'];
  const packs = ['#1c1e22', '#3a4a30', '#6a2a24', '#22345c', '#8a6a44', '#b8b0a0'];
  const bags = ['#e8e4da', '#c8322c', '#1c1e22', '#a88458', '#2a78b8', '#e8a0b8', '#3f7a54'];
  const dye = keep => r() < keep ? [-1, -1, -1] : pick(PED_DYES);
  let face = 0;
  // walkers, joggers, people standing about, and pairs side by side
  for (const side of [-1, 1]) for (let s = r() * 8; s < W.L; s += R(2, 9)) {
    const kind = r(), dir = r() < 0.5 ? -1 : 1, v = (kind < 0.25 ? 0 : kind > 0.94 ? R(2.6, 3.4) : R(0.8, 1.7)) * dir;
    // faces are dealt in turn, so neighbours along the pavement are never the same person
    const one = () => {
      const k = R(0.92, 1.07), carry = r(), runs = Math.abs(v) > 2;
      return { s, side, lat: R(9.2, 10.1), v, k, w: k * R(0.93, 1.09), umbrella: r() < 0.7, shade: C(pick(shades)),
        top: dye(0.4), legs: dye(0.6), pack: carry < (runs ? 0.1 : 0.22) ? C(pick(packs)) : null,
        bag: !runs && carry > 0.72 ? C(pick(bags)) : null,
        look: (face += 1 + (r() < 0.5 ? 2 : 0)), ph: r(), turn: v ? 0 : R(-0.8, 0.8) };
    };
    const first = one();
    crowd.people.push(first);
    if (r() < 0.22 && Math.abs(v) < 2) {
      const mate = one();
      mate.lat = first.lat + 0.62;
      if (!v) { first.turn = -side * 0.55; mate.turn = side * 0.55; } // chatting
      crowd.people.push(mate);
    }
  }
}

function updatePedestrians(dt, view, ps) {
  if (W.map.passo) return; // an empty mountain pass
  if (!crowd.requested) loadPedestrians();
  const { umbrellas, backpacks, bags, shadows, casts, pose, avatars, bone, local } = crowd;
  const rain = CY.rain > 0.05;
  umbrellas.count = backpacks.count = bags.count = shadows.count = casts.count = 0;
  // the sun's shadows fade out under cloud and at night; lamps and windows take over
  const sun = W.sunDir, level = Math.hypot(sun.x, sun.z) || 1;
  const cast = clamp((W.tod.sunI - 1.3) / 1.4, 0, 1) * (1 - clamp(W.night * 1.6, 0, 1)) * (rain ? 0 : 1);
  casts.material.opacity = 0.68 * cast;
  // the same lifted sun as the real shadows (grounding.js), so people and posts throw matching lengths
  const up = Math.max(sun.y, sunShadowFloor()), castLength = clamp(1.75 * Math.sqrt(1 - up * up) / up, 0.5, 3.4), castHeading = Math.atan2(-sun.x, -sun.z);
  const lampOn = W.tod.lamp * 1.9, shopOn = clamp(W.tod.win, 0, 1.3) * 0.42;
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
    person.x = q.x; person.z = q.z; person.heading = Math.atan2(q.tx, q.tz); person.tx = q.tx; person.tz = q.tz;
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
    const next = row + (a + 1) % frames, mix = at - Math.floor(at), k = person.k, w = person.w || k;
    pose.position.set(person.x, PED_Y, person.z);
    pose.rotation.set(0, heading, 0);
    pose.scale.set(w, k, k);
    pose.updateMatrix();
    const slot = mesh.count++, g = mesh.geometry.attributes;
    mesh.setMatrixAt(slot, pose.matrix);
    g.aAnim.setXYZ(slot, row + a, next, mix);
    g.aTop.setXYZ(slot, ...(person.top || PED_DYES[0]));
    g.aLegs.setXYZ(slot, ...(person.legs || PED_DYES[0]));
    // the nearest lamp head (one every 42 m), and the shop window behind, which changes every few doors
    const post = Math.round((person.s - 10) / 42), lamp = W.lamps[clamp(post, 0, W.lamps.length - 1)];
    g.aLamp.setXYZW(slot, lamp.hx - person.x, 8.75, lamp.hz - person.z, lampOn);
    const door = person.s / 11, cell = Math.floor(door), blend = clamp((door - cell - 0.3) / 0.4, 0, 1);
    const shop = n => PED_SHOP_LIGHT[((n * 7 + (person.side > 0 ? 3 : 0)) % PED_SHOP_LIGHT.length + PED_SHOP_LIGHT.length) % PED_SHOP_LIGHT.length];
    const from = shop(cell), to = shop(cell + 1);
    g.aShop.setXYZW(slot, (from[0] + (to[0] - from[0]) * blend) * shopOn, (from[1] + (to[1] - from[1]) * blend) * shopOn,
      (from[2] + (to[2] - from[2]) * blend) * shopOn, Math.atan2(person.side * person.tz, -person.side * person.tx));
    const blob = (x, z, turn, wide, long, y) => {
      local.makeRotationY(turn).scale(V3(wide, 1, long)).setPosition(x, y, z);
      shadows.setMatrixAt(shadows.count++, local);
    };
    // walkers' patches stretch along the stride
    blob(person.x, person.z, heading, speed ? 0.78 : 0.9, speed ? 1.25 : 0.78, PED_Y + 0.014);
    if (cast > 0.01 && !close) { // near people are in the real shadow map
      local.makeRotationY(castHeading).scale(V3(k, 1, castLength * k)).setPosition(person.x, PED_Y + 0.012, person.z);
      casts.setMatrixAt(casts.count++, local);
    }
    if (close) {
      const posed = index => pedestrianBone(bone, avatar.frames, avatar.bones, row + a, next, mix, index);
      for (const [index, foot] of [[PED_BONE.lFoot, avatar.anchor.lFoot], [PED_BONE.rFoot, avatar.anchor.rFoot]]) {
        const ankle = V3(foot.x, foot.y, foot.z).applyMatrix4(posed(index));
        const planted = clamp(1 - (ankle.y - foot.y) * 7, 0, 1); // a lifted foot's shadow shrinks away
        if (planted < 0.1) continue;
        const at = ankle.setZ(ankle.z + 0.05).applyMatrix4(pose.matrix);
        blob(at.x, at.z, heading, 0.28 * planted, 0.46 * planted, PED_Y + 0.016);
      }
      // carried things ride the bone that carries them
      const carry = (props, anchor, index, dz, colour) => {
        local.makeTranslation(anchor.x, anchor.y, anchor.z + dz);
        local.premultiply(posed(index)).premultiply(pose.matrix);
        props.setColorAt(props.count, colour);
        props.setMatrixAt(props.count++, local);
      };
      const { chest, hand } = avatar.anchor;
      // the chest bone's vertices reach up to the neck, so the sack hangs below their middle
      if (person.pack) carry(backpacks, { x: chest.x, y: chest.y - 0.21, z: chest.back - 0.065 }, PED_BONE.chest, 0, person.pack);
      if (person.bag && !running) {
        // a bag hangs straight down however the hand is turned
        const grip = V3(hand.x, hand.y, hand.z).applyMatrix4(posed(PED_BONE.lHand));
        grip.x += 0.025;
        grip.applyMatrix4(pose.matrix);
        local.makeRotationY(heading).setPosition(grip.x, grip.y, grip.z);
        bags.setColorAt(bags.count, person.bag);
        bags.setMatrixAt(bags.count++, local);
      }
    }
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
    for (const name of ['aAnim', 'aTop', 'aLegs', 'aLamp', 'aShop']) mesh.geometry.attributes[name].needsUpdate = true;
  }
  for (const mesh of [umbrellas, backpacks, bags, shadows, casts]) {
    mesh.visible = mesh.count > 0;
    if (!mesh.count) continue;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
