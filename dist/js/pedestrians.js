'use strict';
// ---------- pedestrians: tapered bodies in coats, with skin, hair, trousers and shoes, and a real walking gait ----------
const PED_NEAR = 24, PED_FAR = 48;
function pedestrianGeometry(detailed, capacity) {
  // part: 0 coat (tinted per person), 1 skin, 2 hair, 3 trousers, 4 shoes, 5 bag, 6 hat, 7 backpack, 8 phone, 9 long coat hem
  // swing: ±1 upper limb, ±2 forearm or shin (bends at elbow or knee); then the hip or shoulder height
  const list = [], P = [], N = [], A = [], I = [];
  const add = (geo, part, swing = 0, pivot = 0) => list.push([geo, part, swing, pivot]);
  const lathe = (pts, sx, sz, seg = 10) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg).scale(sx, 1, sz); return g; };
  if (!detailed) {
    add(new THREE.BoxGeometry(0.39, 0.77, 0.26).translate(0, 1.08, 0), 0);
    add(new THREE.IcosahedronGeometry(0.13).scale(0.85, 1, 0.9).translate(0, 1.61, 0), 1);
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(0.14, 0.73, 0.17).translate(side * 0.09, 0.39, 0), 3, side, 0.76);
      add(new THREE.BoxGeometry(0.09, 0.57, 0.12).translate(side * 0.24, 1.11, 0), 0, -side, 1.4);
    }
  } else {
    add(lathe([[0.001, 0.62], [0.235, 0.62], [0.215, 0.8], [0.185, 1.02], [0.205, 1.2], [0.225, 1.36], [0.18, 1.46], [0.075, 1.5], [0.001, 1.5]], 1, 0.66), 0); // coat
    add(lathe([[0.085, 1.44], [0.095, 1.5], [0.07, 1.54]], 1, 0.9, 8), 0); // collar
    add(new THREE.CylinderGeometry(0.052, 0.058, 0.1, 8).translate(0, 1.53, 0.005), 1);
    add(new THREE.SphereGeometry(0.1, 10, 8).scale(0.92, 1.2, 1.02).translate(0, 1.66, 0.012), 1);
    add(new THREE.SphereGeometry(0.108, 10, 6, 0, TAU, 0, 1.75).scale(0.97, 1.16, 1.06).rotateX(-0.42).translate(0, 1.675, -0.006), 2);
    for (const x of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.084, 0.064, 0.36, 8).translate(x * 0.092, 0.6, 0), 3, x, 0.8);
      add(new THREE.CylinderGeometry(0.064, 0.048, 0.38, 8).translate(x * 0.092, 0.25, 0), 3, 2 * x, 0.8);
      add(new THREE.BoxGeometry(0.095, 0.075, 0.25).translate(x * 0.092, 0.045, 0.045), 4, 2 * x, 0.8);
      add(new THREE.CylinderGeometry(0.06, 0.05, 0.3, 7).rotateZ(x * 0.09).translate(x * 0.243, 1.26, 0), 0, -x, 1.4);
      add(new THREE.CylinderGeometry(0.048, 0.04, 0.28, 7).rotateZ(x * 0.09).translate(x * 0.268, 0.98, 0), 0, -2 * x, 1.4);
      add(new THREE.SphereGeometry(0.044, 6, 5).translate(x * 0.283, 0.82, 0.005), 1, -2 * x, 1.4);
    }
    add(new THREE.BoxGeometry(0.1, 0.24, 0.3).translate(0.3, 0.93, -0.03), 5);
    add(new THREE.CylinderGeometry(0.095, 0.125, 0.1, 10).translate(0, 1.775, 0), 6);
    add(new THREE.BoxGeometry(0.3, 0.38, 0.15).translate(0, 1.22, -0.2), 7);
    add(new THREE.BoxGeometry(0.07, 0.13, 0.018).translate(0.283, 0.79, 0.04), 8, -2, 1.4);
    add(new THREE.CylinderGeometry(0.22, 0.27, 0.34, 10, 1, true).scale(1, 1, 0.7).translate(0, 0.58, 0), 9);
    // Seams, cuffs and bag straps stay in the same instanced batch as the clothes.
    add(new THREE.BoxGeometry(0.016, 0.49, 0.012).translate(0, 1.16, 0.151), 10);
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(0.095, 0.018, 0.015).rotateZ(side * 0.22).translate(side * 0.1, 0.96, 0.12), 10);
      add(new THREE.CylinderGeometry(0.047, 0.044, 0.042, 7).translate(side * 0.278, 0.868, 0), 10, -2 * side, 1.4);
      add(new THREE.BoxGeometry(0.035, 0.43, 0.022).translate(side * 0.125, 1.19, 0.137), 7);
    }
  }
  for (const [geo, part, swing, pivot] of list) {
    const first = P.length / 3;
    P.push(...geo.attributes.position.array);
    N.push(...geo.attributes.normal.array);
    for (let i = 0; i < geo.attributes.position.count; i++) A.push(part, swing, pivot);
    for (let i = 0; i < (geo.index?.count ?? geo.attributes.position.count); i++) I.push(first + (geo.index ? geo.index.getX(i) : i));
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(I);
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 3));
  out.setAttribute('aWalk', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage));
  return out;
}
function pedestrianMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, emissive: C(0x10131a), side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec3 aPart, aWalk;\n' + sh.vertexShader
      .replace('#include <color_vertex>', `
  { float look = aWalk.z, p = aPart.x;
    vec3 skin = mix(vec3(0.62,0.38,0.26), vec3(0.13,0.065,0.04), fract(look*3.7)), hair = mix(vec3(0.012,0.01,0.01), vec3(0.24,0.13,0.05), step(0.72, fract(look*5.1)));
    vec3 trousers = fract(look*7.3) < 0.4 ? vec3(0.02,0.028,0.05) : fract(look*7.3) < 0.7 ? vec3(0.05,0.045,0.04) : fract(look*7.3) < 0.85 ? vec3(0.04,0.09,0.2) : vec3(0.2,0.16,0.1);
    vec3 extra = 0.04 + 0.3 * abs(sin(look * vec3(23.0, 41.0, 67.0)));
    vColor = p > 9.5 ? instanceColor * 0.42 : p < 0.5 || p > 8.5 ? instanceColor : p < 1.5 ? skin : p < 2.5 ? hair : p < 3.5 ? trousers : p < 4.5 ? vec3(0.015) : p < 5.5 ? vec3(0.09,0.05,0.03) : p < 7.5 ? extra * 0.6 : vec3(0.5,0.65,0.9); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float look = aWalk.z, p = aPart.x, side = sign(aPart.y), lower = step(1.5, abs(aPart.y));
    bool arm = aPart.z > 1.0, phone = aWalk.y == 0.0 && fract(look * 11.0) < 0.55 && side < 0.0 && arm;
    float a = sin(aWalk.x) * aWalk.y * side;
    if (lower > 0.5) { // knees fold on the forward swing, elbows stay a little bent
      float joint = arm ? 1.12 : 0.43;
      float bend = arm ? 0.2 + aWalk.y * 0.7 * max(0.0, sin(aWalk.x) * side) + (phone ? 1.5 : 0.0) : -aWalk.y * 1.7 * max(0.0, cos(aWalk.x) * side);
      float dy = transformed.y - joint, z = transformed.z;
      transformed.y = joint + z * sin(bend) + dy * cos(bend); transformed.z = z * cos(bend) - dy * sin(bend);
    }
    if (aPart.y != 0.0) { if (phone) a = 0.25; float dy = transformed.y - aPart.z, z = transformed.z;
      transformed.y = aPart.z + z * sin(a) + dy * cos(a); transformed.z = z * cos(a) - dy * sin(a); }
    bool hide = (p > 4.5 && p < 5.5 && look < 0.55) || (p > 5.5 && p < 6.5 && fract(look * 13.0) > 0.28) || (p > 6.5 && p < 7.5 && (fract(look * 17.0) > 0.25 || look < 0.55))
      || (p > 7.5 && p < 8.5 && !phone) || (p > 8.5 && p < 9.5 && fract(look * 19.0) > 0.35);
    if (hide) transformed = vec3(0.0, 1.0, 0.0); }`);
  };
  m.customProgramCacheKey = () => 'pedestrian';
  return m;
}

const crowd = { people: [], pose: new THREE.Object3D() };

function buildPedestrians(scene) {
  const rng = localRand(47291);
  const r = () => rng(), R = (lo, hi) => lo + (hi - lo) * r();
  const pick = list => list[Math.floor(r() * list.length)];
  const inst = (geo, mat, capacity) => {
    const mesh = new THREE.InstancedMesh(geo, mat, capacity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  };
  const material = pedestrianMaterial();
  crowd.close = inst(pedestrianGeometry(true, PED_NEAR), material, PED_NEAR);
  crowd.far = inst(pedestrianGeometry(false, PED_FAR), material, PED_FAR);
  crowd.umbrellas = inst(new THREE.ConeGeometry(0.56, 0.3, 8, 1, true).translate(0, 1.97, 0),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.66 }), PED_NEAR + PED_FAR);
  crowd.people.length = 0;
  const coats = ['#1d222c', '#5a2a30', '#2c4a52', '#8a7a5a', '#d8d4cc', '#33283e', '#b3542a', '#1f3a2a', '#c9a24a', '#8c2f3c', '#3a6ea8', '#e8a0a8', '#101114', '#6a7078'];
  const shades = ['#c8322c', '#1a1c20', '#e8c030', '#2a78b8', '#d8d8dc', '#8a3ab0'];
  // walkers, joggers, people standing about on their phones, and pairs side by side
  for (const side of [-1, 1]) for (let s = r() * 8; s < W.L; s += R(2, 9)) {
    const kind = r(), dir = r() < 0.5 ? -1 : 1, v = (kind < 0.25 ? 0 : kind > 0.94 ? R(2.6, 3.4) : R(0.8, 1.7)) * dir;
    const one = () => ({ s, side, lat: R(9.2, 10.1), v, k: R(0.88, 1.1), wide: R(0.88, 1.16), umbrella: r() < 0.7, coat: C(pick(coats)), shade: C(pick(shades)), ph: r() * TAU });
    crowd.people.push(one());
    if (r() < 0.22 && Math.abs(v) < 2) { const mate = one(); mate.lat = crowd.people[crowd.people.length - 1].lat + 0.62; crowd.people.push(mate); }
  }
}

function updatePedestrians(dt, view, ps) {
  const { close, far, umbrellas, pose } = crowd;
  const rain = CY.rain > 0.05;
  for (const mesh of [close, far, umbrellas]) mesh.count = 0;
  for (const person of crowd.people) {
    person.s = (person.s + person.v * dt + W.L) % W.L;
    const along = wrapS(person.s - ps);
    if (along < -55 || along > 140 || placeHeadlands(person.s) || goldenGate(person.s)) continue;
    const q = posAt(person.s, person.side * person.lat);
    const distance = (q.x - view.position.x) ** 2 + (q.z - view.position.z) ** 2;
    if (distance > 120 ** 2) continue;
    // Hysteresis keeps the silhouette stable as the camera crosses the transition.
    person.detailed = distance < (person.detailed ? 32 : 26) ** 2;
    const mesh = person.detailed && close.count < PED_NEAR ? close : far;
    if (mesh.count >= mesh.instanceMatrix.count) continue;
    const speed = Math.abs(person.v), running = speed > 2;
    const phase = CY.time * (running ? 3.2 : 4.4) * speed + person.ph;
    const direction = person.v < 0 ? -1 : 1;
    const bob = speed ? Math.abs(Math.sin(phase)) * 0.023 : 0;
    pose.position.set(q.x, 0.15 + bob, q.z);
    pose.rotation.set(0, Math.atan2(q.tx * direction, q.tz * direction), speed ? Math.sin(phase) * 0.025 : 0);
    pose.scale.set(person.k * person.wide, person.k, person.k * person.wide);
    pose.updateMatrix();
    const slot = mesh.count++;
    mesh.setMatrixAt(slot, pose.matrix);
    mesh.setColorAt(slot, person.coat);
    mesh.geometry.attributes.aWalk.setXYZ(slot, phase, running ? 0.95 : speed ? 0.5 : 0, person.ph / TAU);
    if (rain && person.umbrella) {
      const index = umbrellas.count++;
      umbrellas.setMatrixAt(index, pose.matrix);
      umbrellas.setColorAt(index, person.shade);
    }
  }
  for (const mesh of [close, far, umbrellas]) {
    if (!mesh.count) continue;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    if (mesh.geometry.attributes.aWalk) mesh.geometry.attributes.aWalk.needsUpdate = true;
  }
}
