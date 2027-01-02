'use strict';
// ---------- artist-made models: loaded on demand from dist/models/<id>.js ----------
const MODEL_JOBS = {};
let dracoSrc, dracoLoader; // one decoder and one set of workers for every car
function loadScript(src) { return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => fail(new Error('could not load ' + src)); document.head.appendChild(s); }); }
function loadModel(id, draco) {
  return MODEL_JOBS[id] || (MODEL_JOBS[id] = (async () => {
    // both asked for at once, so neither queues behind the street's scripts
    await Promise.all([draco && (dracoSrc = dracoSrc || loadScript('models/draco.js').catch(error => {
      dracoSrc = undefined;
      throw error;
    })), loadScript(`models/${id}.js`)]);
    const bin = atob(window.MODEL_DATA[id]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    delete window.MODEL_DATA[id];
    const loader = new THREE.GLTFLoader();
    if (draco) {
      if (!dracoLoader) { dracoLoader = new THREE.DRACOLoader(); dracoLoader.setDecoderConfig({ type: 'js' }); dracoLoader._loadLibrary = () => Promise.resolve(window.DRACO_SRC); }
      loader.setDRACOLoader(dracoLoader);
    }
    return new Promise((ok, fail) => loader.parse(buf.buffer, '', g => ok(g.scene), fail));
  })().catch(error => {
    delete MODEL_JOBS[id];
    throw error;
  }));
}

// downloaded cars were decimated hard, and their stored normals shade black paint as a patchwork of triangles.
// Rebuild them: filter face normals across gentle folds, then average per corner, keeping folds sharper than `crease`.
function* smoothNormals(geo, paint) {
  const crease = paint ? 46 : 38;
  const pos = geo.attributes.position, n = pos.count, ix = geo.index, nf = (ix ? ix.count : n) / 3;
  if (!geo.attributes.normal || !nf) return;
  geo.computeBoundingBox();
  const lo = geo.boundingBox.min, size = geo.boundingBox.getSize(new THREE.Vector3()), k = 16000 / (Math.max(size.x, size.y, size.z) || 1);
  const weld = new Int32Array(n), seen = new Map(); // vertices split by uv seams still share a surface
  for (let i = 0; i < n; i++) {
    const key = (Math.round((pos.getX(i) - lo.x) * k) * 16384 + Math.round((pos.getY(i) - lo.y) * k)) * 16384 + Math.round((pos.getZ(i) - lo.z) * k);
    let w = seen.get(key); if (w === undefined) seen.set(key, w = seen.size); weld[i] = w;
    if (!(i & 4095)) yield;
  }
  const corner = new Int32Array(nf * 3), face = new Float32Array(nf * 3), area = new Float32Array(nf), angle = new Float32Array(nf * 3);
  const start = new Int32Array(seen.size + 1), p = [0, 1, 2].map(() => new THREE.Vector3()), u = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let f = 0; f < nf; f++) {
    for (let j = 0; j < 3; j++) { const i = corner[f * 3 + j] = ix ? ix.getX(f * 3 + j) : f * 3 + j; p[j].fromBufferAttribute(pos, i); start[weld[i] + 1]++; }
    c.crossVectors(u.subVectors(p[1], p[0]), v.subVectors(p[2], p[0]));
    const len = c.length(); area[f] = len / 2; if (len > 0) c.divideScalar(len).toArray(face, f * 3);
    for (let j = 0; j < 3; j++) { u.subVectors(p[(j + 1) % 3], p[j]); v.subVectors(p[(j + 2) % 3], p[j]); const d = u.length() * v.length(); angle[f * 3 + j] = d > 0 ? Math.acos(clamp(u.dot(v) / d, -1, 1)) : 0; }
    if (!(f & 1023)) yield;
  }
  for (let w = 0; w < seen.size; w++) start[w + 1] += start[w];
  const fill = start.slice(), around = new Int32Array(nf * 3);
  for (let q = 0; q < nf * 3; q++) around[fill[weld[corner[q]]]++] = q; // corners touching each welded point
  const cos = Math.cos(crease * Math.PI / 180);
  let from = face, to = new Float32Array(nf * 3);
  for (let pass = 0; pass < (paint ? 3 : 1); pass++) { // bilateral: like faces pull together, a panel edge stays put
    for (let f = 0; f < nf; f++) {
      const x = from[f * 3], y = from[f * 3 + 1], z = from[f * 3 + 2];
      let sx = 0, sy = 0, sz = 0;
      for (let j = 0; j < 3; j++) {
        const w = weld[corner[f * 3 + j]];
        for (let a = start[w]; a < start[w + 1]; a++) {
          const g = (around[a] / 3) | 0, gx = from[g * 3], gy = from[g * 3 + 1], gz = from[g * 3 + 2], d = x * gx + y * gy + z * gz;
          if (d <= cos) continue;
          const t = (d - cos) / (1 - cos), m = area[g] * t * t + 1e-12;
          sx += gx * m; sy += gy * m; sz += gz * m;
        }
      }
      const len = Math.hypot(sx, sy, sz) || 1; to[f * 3] = sx / len; to[f * 3 + 1] = sy / len; to[f * 3 + 2] = sz / len;
      if (!(f & 511)) yield;
    }
    const swap = from === face ? new Float32Array(nf * 3) : from; from = to; to = swap;
  }
  // decimation pulled neighbouring pieces of a panel apart by millimetres, so also borrow from points that only nearly touch
  const reach = (Math.max(size.x, size.y, size.z) || 1) * (paint ? 0.006 : 1e-6), cells = new Map(), at3 = new Float32Array(seen.size * 3), near = new Array(seen.size);
  const cell = (x, y, z) => (x * 4096 + y) * 4096 + z;
  for (let i = 0; i < n; i++) at3.set([pos.getX(i) - lo.x, pos.getY(i) - lo.y, pos.getZ(i) - lo.z], weld[i] * 3);
  for (let w = 0; paint && w < seen.size; w++) {
    const key = cell(Math.floor(at3[w * 3] / reach) + 1, Math.floor(at3[w * 3 + 1] / reach) + 1, Math.floor(at3[w * 3 + 2] / reach) + 1);
    const list = cells.get(key); if (list) list.push(w); else cells.set(key, [w]);
  }
  const nearTo = w => { // pairs of point, closeness
    if (!paint) return [w, 1];
    const out = [], x = at3[w * 3], y = at3[w * 3 + 1], z = at3[w * 3 + 2];
    const cx = Math.floor(x / reach) + 1, cy = Math.floor(y / reach) + 1, cz = Math.floor(z / reach) + 1;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) for (const o of cells.get(cell(cx + i, cy + j, cz + l)) || []) {
      const d = Math.hypot(at3[o * 3] - x, at3[o * 3 + 1] - y, at3[o * 3 + 2] - z);
      if (d < reach && out.length < 20) out.push(o, o === w ? 1 : 1 - d / reach);
    }
    return out;
  };
  // one normal per corner; a vertex splits only where its corners disagree
  const first = new Int32Array(n).fill(-1), next = [], source = [], normals = [], index = new Uint32Array(nf * 3);
  for (let q = 0; q < nf * 3; q++) {
    const f = (q / 3) | 0, i = corner[q], w = weld[i], x = from[f * 3], y = from[f * 3 + 1], z = from[f * 3 + 2];
    const list = near[w] || (near[w] = nearTo(w));
    let sx = 0, sy = 0, sz = 0;
    for (let b = 0; b < list.length; b += 2) for (let a = start[list[b]]; a < start[list[b] + 1]; a++) {
      const o = around[a], g = (o / 3) | 0, gx = from[g * 3], gy = from[g * 3 + 1], gz = from[g * 3 + 2], d = x * gx + y * gy + z * gz;
      if (d <= cos) continue;
      const m = angle[o] * Math.sqrt(area[g]) * list[b + 1] * (d - cos) + 1e-12; sx += gx * m; sy += gy * m; sz += gz * m;
    }
    let len = Math.hypot(sx, sy, sz); if (!len) { sx = x; sy = y; sz = z; len = Math.hypot(x, y, z) || 1; }
    sx /= len; sy /= len; sz /= len;
    let at = first[i];
    while (at >= 0 && normals[at * 3] * sx + normals[at * 3 + 1] * sy + normals[at * 3 + 2] * sz < 0.996) at = next[at];
    if (at < 0) { at = source.length; source.push(i); normals.push(sx, sy, sz); next.push(first[i]); first[i] = at; }
    index[q] = at;
    if (!(q & 255)) yield;
  }
  for (const name of Object.keys(geo.attributes)) {
    if (name === 'normal') continue;
    const a = geo.attributes[name], s = a.itemSize, arr = a.isInterleavedBufferAttribute ? a.data.array : a.array, stride = a.isInterleavedBufferAttribute ? a.data.stride : s, off = a.offset || 0;
    const out = new arr.constructor(source.length * s);
    for (let i = 0; i < source.length; i++) for (let j = 0; j < s; j++) out[i * s + j] = arr[source[i] * stride + off + j];
    geo.setAttribute(name, new THREE.BufferAttribute(out, s, a.normalized));
    yield;
  }
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(new THREE.BufferAttribute(source.length > 65535 ? index : new Uint16Array(index), 1));
}

// once per model, in slices short enough that the menu never hitches
const MODEL_PREP = {};
// One at a time (the menu prefetches three neighbours, and together they ate whole frames), and the chosen car first:
// in a queue by arrival it waited behind every car flicked past, and a race could start without it.
const PREP_QUEUE = [];
let preparing = false;
async function pumpPrep() {
  if (preparing) return;
  preparing = true;
  while (PREP_QUEUE.length) {
    const wanted = cur && cur.spec.model && cur.spec.model.id;
    let i = PREP_QUEUE.findIndex(job => job.id === wanted);
    if (i < 0 && state === 'drive') { await new Promise(r => setTimeout(r, 500)); continue; } // neighbours can wait for the menu
    await PREP_QUEUE.splice(Math.max(0, i), 1)[0].run();
  }
  preparing = false;
}
function prepModel(M_) {
  const id = M_.id;
  if (MODEL_PREP[id]) return MODEL_PREP[id];
  const load = loadModel(id, M_.draco);
  return (MODEL_PREP[id] = load.then(scene => new Promise((ok, fail) => {
    const work = async () => {
    const meshes = [], done = new Set(), aniso = Math.min(8, W.renderer.capabilities.getMaxAnisotropy());
    scene.traverse(o => { if (o.isMesh) meshes.push(o); });
    let began = performance.now();
    for (const o of meshes) {
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) { const t = o.material[key]; if (t) t.anisotropy = aniso; }
      if (M_.artist || done.has(o.geometry) || o.isSkinnedMesh || Object.keys(o.geometry.morphAttributes).length) continue;
      done.add(o.geometry);
      // behind the loading screen nothing is there to hitch, so take long slices and finish sooner
      for (const _ of smoothNormals(o.geometry, o.material.name === 'PAINT')) if (performance.now() - began > (warming ? 40 : 8)) { await new Promise(r => setTimeout(r, 0)); began = performance.now(); }
    }
    return scene;
    };
    PREP_QUEUE.push({ id, run: () => work().then(ok, fail) });
    pumpPrep();
  })).catch(error => {
    delete MODEL_PREP[id];
    // A failed preparation can leave partially processed geometry.
    if (MODEL_JOBS[id] === load) delete MODEL_JOBS[id];
    throw error;
  }));
}

// some models reuse the tail-lamp material on window surrounds and trim, which then glowed red along the glass
function keepTailsAft(src, id) {
  const box = new THREE.Box3().setFromObject(src), aft = box.min.z + (box.max.z - box.min.z) * 0.24, v = new THREE.Vector3(), trim = new Map(), found = [];
  src.traverse(o => { if (o.isMesh && lampKind(id, o.material.name) === 'tail') found.push(o); });
  for (const o of found) {
    const g = o.geometry, pos = g.attributes.position, ix = g.index, back = [], rest = [];
    for (let i = 0, n = ix ? ix.count : pos.count; i < n; i += 3) {
      const tri = [0, 1, 2].map(j => ix ? ix.getX(i + j) : i + j);
      (tri.reduce((z, k) => z + v.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld).z, 0) / 3 < aft ? back : rest).push(...tri);
    }
    if (!rest.length) continue;
    const part = index => { const p = new THREE.BufferGeometry(); for (const k in g.attributes) p.setAttribute(k, g.attributes[k]); p.setIndex(index); return p; };
    if (!trim.has(o.material)) trim.set(o.material, new THREE.MeshStandardMaterial({ color: C(0x060608), metalness: 0.4, roughness: 0.18 }));
    const other = new THREE.Mesh(part(rest), trim.get(o.material));
    other.position.copy(o.position); other.quaternion.copy(o.quaternion); other.scale.copy(o.scale); o.parent.add(other); other.updateMatrixWorld(true);
    o.geometry = part(back);
  }
}

// bounds of what is actually drawn: Box3.setFromObject counts vertices no triangle uses and floated the Concept GT 15 cm
function usedBox(root) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  root.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index;
    for (let i = 0, n = ix ? ix.count : p.count; i < n; i++) box.expandByPoint(v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld));
  });
  return box;
}

// moves the triangles that pass `test` (world space corners) into a new child mesh, which it returns.
// A child, not a sibling: a wheel node can itself be the mesh, and the piece has to stay on the wheel.
function carve(mesh, test) {
  const g = mesh.geometry, pos = g.attributes.position, ix = g.index, n = ix ? ix.count : pos.count, v = [0, 1, 2].map(() => new THREE.Vector3()), yes = [], no = [];
  for (let i = 0; i < n; i += 3) {
    const tri = [0, 1, 2].map(j => ix ? ix.getX(i + j) : i + j);
    tri.forEach((k, j) => v[j].fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld));
    (test(v) ? yes : no).push(...tri);
  }
  if (!yes.length || !no.length) return yes.length ? mesh : null;
  const part = list => { // only the vertices it draws, or bounds taken from it cover the whole source mesh
    const map = new Map(), index = list.map(k => { let at = map.get(k); if (at === undefined) map.set(k, at = map.size); return at; }), p = new THREE.BufferGeometry();
    for (const name of Object.keys(g.attributes)) {
      const a = g.attributes[name], s = a.itemSize, arr = a.isInterleavedBufferAttribute ? a.data.array : a.array, stride = a.isInterleavedBufferAttribute ? a.data.stride : s, off = a.offset || 0, out = new arr.constructor(map.size * s);
      for (const [from, to] of map) for (let j = 0; j < s; j++) out[to * s + j] = arr[from * stride + off + j];
      p.setAttribute(name, new THREE.BufferAttribute(out, s, a.normalized));
    }
    p.setIndex(index); return p;
  };
  const other = new THREE.Mesh(part(yes), mesh.material);
  mesh.add(other); other.updateMatrixWorld(true);
  mesh.geometry = part(no);
  return other;
}

// tyres and rims that some downloads left in the body: material names per axle
const WHEEL_EXTRA = {
  amggt: ['part_3 part_4 part_5 part_6 part_19 part_22 part_23', 'part_6 part_19 part_22'],
  m570: ['part_8', ''], p1: ['part_2 part_6 part_23 part_38 part_39', ''], huracanf: ['', 'part_3 part_7'],
};

// some sources pose the front wheels on lock; spun about the car's axle those precess, so turn each one to its narrowest
function straighten(holder, wheel) {
  const hub = usedBox(wheel).getCenter(new THREE.Vector3()), pts = [], v = new THREE.Vector3();
  wheel.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, step = Math.max(1, p.count >> 10);
    for (let i = 0; i < p.count; i += step) pts.push(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).x - hub.x, v.z - hub.z);
  });
  const width = deg => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); let lo = Infinity, hi = -Infinity; for (let i = 0; i < pts.length; i += 2) { const x = pts[i] * c + pts[i + 1] * s; lo = Math.min(lo, x); hi = Math.max(hi, x); } return hi - lo; };
  let best = 0, least = width(0);
  for (let deg = -45; deg <= 45; deg++) { const w = width(deg); if (w < least) { least = w; best = deg; } }
  if (Math.abs(best) < 3 || width(0) - least < 0.03) return;
  const pivot = new THREE.Group(); pivot.position.copy(holder.worldToLocal(hub.clone())); holder.add(pivot); pivot.updateMatrixWorld(true);
  pivot.attach(wheel); pivot.rotation.y = best * Math.PI / 180; pivot.updateMatrixWorld(true); holder.attach(wheel); holder.remove(pivot);
}

// puts each wheel in order before it gets a spin pivot; returns the parts of each that must steer but not spin
function tidyWheels(holder, src, wheels, id) {
  const extra = WHEEL_EXTRA[id], hubOf = w => usedBox(w).getCenter(new THREE.Vector3());
  if (extra) {
    const front = hubOf(wheels[0]), rear = hubOf(wheels[2]), R = Math.max(...wheels.map(w => usedBox(w).getSize(new THREE.Vector3()).y)) / 2;
    const own = new Set(), body = [];
    wheels.forEach(w => w.traverse(o => own.add(o)));
    src.traverse(o => { if (o.isMesh && !own.has(o)) body.push(o); });
    wheels.forEach((w, i) => {
      const hub = i < 2 ? front : rear, x = Math.sign(hubOf(w).x) * Math.abs(front.x), names = extra[i < 2 ? 0 : 1].split(' ');
      for (const o of body) {
        if (!names.includes(o.material.name)) continue;
        const got = carve(o, v => v.every(p => Math.abs(p.x - x) < (id === 'amggt' ? 0.34 : 0.26) && Math.hypot(p.y - hub.y, p.z - hub.z) < R * (id === 'p1' ? 1.015 : id === 'amggt' ? 1.2 : 1.08))); // the P1's struts start just outside its tyre
        if (got) w.attach(got);
      }
    });
    if (id === 'amggt') { // only its rear left wheel is whole and square: the other three are copies of it
      const good = wheels[2], from = hubOf(good);
      for (const i of [0, 1, 3]) {
        const old = wheels[i], side = Math.sign(hubOf(old).x), copy = good.clone(true), pivot = new THREE.Group();
        old.parent.remove(old); good.parent.add(copy); copy.updateMatrixWorld(true);
        pivot.position.copy(holder.worldToLocal(from.clone())); holder.add(pivot); pivot.updateMatrixWorld(true); pivot.attach(copy);
        pivot.position.copy(holder.worldToLocal(new THREE.Vector3(side * Math.abs(from.x), from.y, (i < 2 ? front : rear).z)));
        if (side !== Math.sign(from.x)) pivot.rotation.y = Math.PI;
        pivot.updateMatrixWorld(true); holder.attach(copy); holder.remove(pivot); wheels[i] = copy;
      }
    }
  }
  wheels.forEach(w => straighten(holder, w));
  const still = wheels.map(w => {
    const meshes = [];
    w.traverse(o => { if (o.isMesh) { const box = usedBox(o), size = box.getSize(new THREE.Vector3()); meshes.push({ o, c: box.getCenter(new THREE.Vector3()), span: size.y + size.z, R: size.y / 2 }); } });
    const main = meshes.reduce((a, b) => b.span > a.span ? b : a), R = main.R, out = [];
    const radius = p => Math.hypot(p.y - main.c.y, p.z - main.c.z) / R;
    for (const m of meshes) {
      if (m === main) continue;
      const pos = m.o.geometry.attributes.position, ix = m.o.geometry.index, v = new THREE.Vector3();
      let min = Infinity, max = 0;
      for (let i = 0, n = ix ? ix.count : pos.count; i < n; i++) { const r = radius(v.fromBufferAttribute(pos, ix ? ix.getX(i) : i).applyMatrix4(m.o.matrixWorld)); min = Math.min(min, r); max = Math.max(max, r); }
      if (min > 1.02) holder.attach(m.o);           // a stray piece of bodywork outside the tyre: it orbited the axle
      else if (radius(m.c) > 0.15 && max < 0.92) out.push(m.o); // a caliper
    }
    // one black mesh for tyre and rim together (the M2's is textured): cut the tyre band off so it can be rubber
    for (const m of meshes) {
      const mat = m.o.material, col = mat.color;
      if ((id !== 'm2' && (mat.map || col.r + col.g + col.b > 0.2)) || m.span < 3.6 * R || out.includes(m.o)) continue;
      const pos = m.o.geometry.attributes.position, v = new THREE.Vector3();
      let hubward = false;
      for (let i = 0; i < pos.count && !hubward; i++) hubward = radius(v.fromBufferAttribute(pos, i).applyMatrix4(m.o.matrixWorld)) < 0.45;
      const tyre = hubward && carve(m.o, c => c.every(p => radius(p) > (id === 'm2' ? 0.8 : 0.76)));
      if (tyre) tyre.userData.tyre = true;
    }
    return out;
  });
  const hubs = wheels.map(hubOf), ground = Math.min(...wheels.map(w => usedBox(w).min.y));
  holder.position.x -= (hubs[0].x + hubs[1].x) / 2; holder.position.y -= ground; holder.position.z -= (hubs[0].z + hubs[2].z) / 2;
  holder.updateMatrixWorld(true);
  return still;
}

// downloaded parts carry no names worth reading, so tyres and rims are told apart by where they sit on the wheel
function wheelRoles(wheels) {
  const roles = new Map(), v = new THREE.Vector3();
  for (const wheel of wheels) {
    const box = usedBox(wheel), c = box.getCenter(new THREE.Vector3()), R = (box.max.y - box.min.y) / 2;
    wheel.traverse(o => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position, step = Math.max(1, p.count >> 9);
      let sum = 0, min = Infinity, max = 0, n = 0;
      for (let i = 0; i < p.count; i += step, n++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const r = Math.hypot(v.y - c.y, v.z - c.z) / R; sum += r; min = Math.min(min, r); max = Math.max(max, r); }
      const m = o.material, tone = m.color.r + m.color.g + m.color.b;
      // a metalness map overrides the factor, and an unmapped pure black "metal" ring is still the tyre
      const rubber = m.map ? m.metalness < 0.65 || !!m.metalnessMap || tone < 1 : tone < 0.85 && (m.metalness < 0.65 || tone < 0.1);
      roles.set(o, o.userData.tyre || (max > 0.90 && sum / n > 0.73 && min > 0.45 && rubber) ? 'tyre' : 'rim');
    });
  }
  return roles;
}

// Vertical ground-contact & wheel-arch cavity occlusion (ported from Strada/src/rolling.js, MIT):
// stays vertical in world space as the wheel spins, planting tyres onto the road & darkening upper spokes.
function wheelCavity(m) {
  m.customProgramCacheKey = () => 'wheelCavity';
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying float vWCavY;\n' + sh.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvWCavY=(modelMatrix*vec4(transformed,1.0)).y;'
    );
    sh.fragmentShader = 'varying float vWCavY;\n' + sh.fragmentShader.replace(
      '#include <dithering_fragment>',
      'float wCav=(0.52+0.48*smoothstep(0.0,0.16,vWCavY))*(1.0-0.28*smoothstep(0.46,0.68,vWCavY));\ngl_FragColor.rgb*=wCav;\n#include <dithering_fragment>'
    );
  };
}

const phys = (base, o) => Object.assign({}, base.phys, o);
const specOf = id => CAR_SPECS.find(s => s.id === id);
(() => {
  const base = specOf('artura');
  CAR_SPECS.push(Object.assign({}, base, {
    id: 'f458', name: 'Ferrari 458 Spider', brand: 'ferrari', hub: 'FERRA', tag: '4.5L V8  |  RWD  |  562 hp  |  artist-made model', eye: base.eye.slice(), hood: base.hood.slice(), wbHalf: 1.325,
    paints: [paint('Rosso Corsa', 0xb00610), paint('Giallo Modena', 0xf2c200), paint('Blu Tour de France', 0x0a2a6a), paint('Nero', 0x0a0a0c), paint('Bianco Avus', 0xe8e9ea)],
    phys: phys(base, { mass: 1485, kw: 419, tq: 540, redline: 9000, mu: 1.64, topKmh: 325, g1: 82, cyl: 4, turbo: 0 }),
    model: { id: 'f458', artist: true, draco: true, wb: 2.65, paint: ['Body_Color'], wheels: ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'], steer: ['steering_wheel'], own: true, credit: 'Ferrari 458 by vicent091036 (CC BY)' },
    credit: 'Model by vicent091036 (CC BY 4.0)',
  }));
  const concept = { id: 'concept', artist: true, draco: false, wb: 2.75, eye: [0.37, -0.46], paint: ['Paint_1_Carmine', 'Paint 1 Carmine'], wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], steer: ['InteriorSteeringCylinder'], own: true, credit: 'Car Concept by Eric Chadwick / DGG (CC BY 4.0)' };
  CAR_SPECS.push(Object.assign({}, base, {
    id: 'concept', name: 'Concept GT', brand: 'other', hub: 'GT', tag: 'Twin-turbo V8  |  RWD  |  artist-made model', eye: base.eye.slice(), hood: base.hood.slice(), wbHalf: 1.375,
    paints: [paint('Carmine', 0x8c0a12), paint('Graphite', 0x2b2e33), paint('Pearl', 0xd8d6d0), paint('Lagoon', 0x0d6a70)],
    phys: phys(base, { mass: 1520, kw: 520, tq: 760, mu: 1.66, topKmh: 335 }), model: concept, credit: 'Model by Eric Chadwick / DGG (CC BY 4.0)',
  }));
  CAR_SPECS.splice(CAR_SPECS.indexOf(specOf('volt')), 1); // its folded-wheel hover conversion looked broken
})();

// every downloaded car (tools/make-carlist.py) replaces the code-built line-up
(() => {
  const base = specOf('artura');
  const hex = c => new THREE.Color(c[0], c[1], c[2]).convertLinearToSRGB().getHex();
  const EXTRA = [paint('Ruby', 0x9a0a12), paint('Sunburst', 0xf2b400), paint('Marina Blue', 0x0c3f8c), paint('Obsidian', 0x0b0c0e), paint('Chalk', 0xdedcd6)];
  for (const m of MODEL_CARS) {
    const half = (m.wb || 2.65) / 2, roof = m.size[2];
    CAR_SPECS.push(Object.assign({}, base, {
      id: m.id, name: m.name, tag: m.tag, credit: m.credit, wbHalf: half,
      brand: /BMW M/.test(m.name) ? 'm' : /AMG/.test(m.name) ? 'amg' : /Corvette/.test(m.name) ? 'vette' : /McLaren/.test(m.name) ? 'mclaren' : /Lamborghini/.test(m.name) ? 'lambo' : /Ferrari/.test(m.name) ? 'ferrari' : /Porsche/.test(m.name) ? 'porsche' : /Nissan/.test(m.name) ? 'nissan' : /Audi/.test(m.name) ? 'audi' : /Mazda/.test(m.name) ? 'mazda' : /Toyota/.test(m.name) ? 'gr' : /Ford/.test(m.name) ? 'ford' : /Dodge/.test(m.name) ? 'dodge' : /Chevrolet/.test(m.name) ? 'chevy' : /Aston/.test(m.name) ? 'aston' : 'other',
      hub: m.name.split(' ')[0].toUpperCase().slice(0, 5),
      eye: m.id === 'c8' ? [0.36, roof - 0.16, -0.22] : base.eye.slice(), hood: [0, roof * 0.7, half * 0.55],
      paints: [paint('Factory', hex(m.paint || [0.8, 0.8, 0.8]))].concat(m.textured || !m.paint ? [] : EXTRA),
      phys: phys(base, { mass: m.mass, kw: m.kw, tq: m.tq, redline: m.redline, mu: m.mu, topKmh: m.top, cyl: m.cyl, turbo: m.turbo }),
      model: { id: m.id, size: m.size, draco: true, wb: m.wb || 2.65, paint: ['PAINT'], wheels: m.flip ? ['wheel_rr', 'wheel_rl', 'wheel_fr', 'wheel_fl'] : ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'], steer: m.steer ? ['steer'] : [], own: m.id === 'c8', eye: [0.27, -0.42] },
    }));
  }
  for (let i = CAR_SPECS.length - 1; i >= 0; i--) if (!CAR_SPECS[i].model) CAR_SPECS.splice(i, 1);
})();

// one mesh per material: a downloaded car arrives in hundreds of pieces, each a draw call in every pass
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), groups = new Map();
  (function visit(o) {
    if (!o.visible) return;
    const g = o.geometry;
    if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.children.length && !Array.isArray(o.material) && !Object.keys(g.morphAttributes).length && g.attributes.normal) {
      const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, Object.keys(g.attributes).sort().map(k => k + g.attributes[k].itemSize)].join('|');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
    o.children.forEach(visit);
  })(root);
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const names = Object.keys(list[0].geometry.attributes), out = {}, index = [];
    let verts = 0;
    for (const o of list) verts += o.geometry.attributes.position.count;
    for (const k of names) out[k] = new Float32Array(verts * list[0].geometry.attributes[k].itemSize);
    let base = 0;
    for (const o of list) {
      const g = o.geometry, n = g.attributes.position.count;
      m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m);
      for (const k of names) {
        const a = g.attributes[k], size = a.itemSize, arr = a.isInterleavedBufferAttribute ? a.data.array : a.array, dst = out[k];
        const max = !a.normalized ? 1 : arr instanceof Int8Array ? 127 : arr instanceof Uint8Array ? 255 : arr instanceof Int16Array ? 32767 : 65535;
        for (let i = 0; i < n; i++) {
          const at = (base + i) * size;
          dst[at] = a.getX(i) / max; if (size > 1) dst[at + 1] = a.getY(i) / max; if (size > 2) dst[at + 2] = a.getZ(i) / max; if (size > 3) dst[at + 3] = a.getW(i) / max;
          if (k === 'position' || k === 'normal' || k === 'tangent') {
            v.fromArray(dst, at);
            if (k === 'position') v.applyMatrix4(m); else if (k === 'normal') v.applyMatrix3(nm).normalize(); else v.transformDirection(m);
            v.toArray(dst, at);
          }
        }
      }
      const ix = g.index, count = ix ? ix.count : n, flip = m.determinant() < 0; // mirrored parts wind backwards
      for (let i = 0; i < count; i += 3) {
        const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
        index.push(base + a, base + (flip ? c : b), base + (flip ? b : c));
      }
      base += n;
    }
    const geo = new THREE.BufferGeometry();
    for (const k of names) geo.setAttribute(k, new THREE.BufferAttribute(out[k], list[0].geometry.attributes[k].itemSize));
    geo.setIndex(new THREE.BufferAttribute(verts > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
    const mesh = new THREE.Mesh(geo, list[0].material);
    mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; mesh.renderOrder = list[0].renderOrder;
    for (const o of list) o.parent.remove(o);
    root.add(mesh);
  }
}

// face +z, match the real wheelbase, tyres on the ground
function alignCar(holder, wheels, wb) {
  const centre = o => usedBox(o).getCenter(new THREE.Vector3());
  holder.updateMatrixWorld(true);
  let f = centre(wheels[0]), r = centre(wheels[2]);
  holder.rotation.y = -Math.atan2(f.x - r.x, f.z - r.z); holder.updateMatrixWorld(true);
  f = centre(wheels[0]); r = centre(wheels[2]); holder.scale.setScalar(wb / Math.abs(f.z - r.z)); holder.updateMatrixWorld(true);
}

// [tail, head] materials per model, picked by colour/emissive and front-rear position; prep-car's head_/tail_ prefixes are loose substring hits
const MODEL_LAMPS = {
  gt86: ['part_2', ''], supra: ['part_16 glass_54_29 glass_58_46', 'head_55_32'], m2: ['part_0', 'head_14_1'],
  m3e30: ['glass_12_7', 'glass_8_14 glass_12_19'], m3e36: ['tail_10_7', 'head_10_0 part_1'], m340i: ['glass_11_6', ''], m3f80: ['glass_7_14', ''],
  c63: ['glass_7_28 part_30', 'part_26'], a45: ['part_0 part_6', 'part_2'], e63: ['tail_15_16', 'head_16_12'], amggt: ['part_9 part_28', 'part_12 part_15'],
  amggtr: ['part_4 part_5', 'part_10'], amgbs: ['part_6', 'part_5'], c8: ['tail_10_16 tail_12_18 part_17', 'head_10_13 part_12'], c8dh: ['glass_51_8', ''],
  p1: ['part_20', ''], m570: ['part_18', 'part_21'], huracanf: ['part_25 part_37', 'head_8_32 part_34'], aventador: ['part_8 part_9 part_10', 'glass_11_32 part_30'],
  countach: ['part_14', 'part_12'], gallardo: ['glass_9_8 part_17', 'head_17_10 part_13'], sian: ['tail_12_20 tail_15_21 tail_16_25', 'head_10_23 part_22'],
  p911: ['', 'glass_6_7 glass_5_8'], p930: ['glass_12_5 glass_12_6', ''], gt3: ['glass_23_44', 'part_46 head_26_47'], r34: ['part_2', 'glass_8_1'],
  gtr: ['part_8', 'part_4'], kenmeri: ['', 'part_12'], rx7: ['part_6', 'part_8'], miata: ['', 'glass_12_7 part_8'], mustang: ['glass_11_9', ''],
  challenger: ['part_2', 'part_13'], camaro: ['glass_7_9', ''], db11: ['tail_19_4 tail_10_9', 'part_6 part_7 part_8'], r8: ['glass_15_18 glass_16_19', 'part_12 part_15'],
  sf90: ['glass_9_10', 'part_11'], f488: ['part_2', 'head_9_15'], enzo: ['part_4 part_26', 'part_10 part_23'],
  rs6: ['tail_15_6 tail_16_7 tail_17_13', 'head_9_0 head_16_9'],
  f458: ['Taillight_Glass', 'Projector_Glass'], concept: ['Brakelight', 'Headlight'],
};
function lampKind(id, name) {
  if (!name) return '';
  const t = MODEL_LAMPS[id] || ['', ''];
  return t[0].split(' ').includes(name) ? 'tail' : t[1].split(' ').includes(name) ? 'head' : '';
}

// lenses for lamps with no material of their own, for the +x side (mirrored), in car space metres
// strip: [height, x,y, x,y, ...]   ring: [0, x, y, outer radius, inner radius]
const LAMP_PATCHES = {
  p911: { tail: [[0.026,0.778,0.716,0.672,0.687,0.432,0.703]] },
  kenmeri: { tail: [[0,0.634,0.646,0.093,0.058],[0,0.41,0.646,0.067,0.038]] },
  miata: { tail: [[0.06,0.502,0.665,0.381,0.665]] },
  urus: { head: [[0.022,0.88,0.943,0.762,0.87,0.528,0.86]], tail: [[0.022,0.87,1.058,0.784,1.103,0.528,1.113]] },
  huracan: { head: [[0.025,0.765,0.636,0.65,0.566,0.522,0.55]], tail: [[0.022,0.826,0.742,0.742,0.79,0.608,0.79]] },
  sian: { tail: [[0.022,0.88,0.72,0.74,0.72,0.56,0.72]] }, // symmetrical red lens backing so right lamp matches left
  m8: { head: [[0.026,0.874,0.742,0.72,0.684,0.534,0.655]], tail: [[0.034,0.822,0.898,0.592,0.854,0.336,0.838]] },
  gt86: { head: [[0.028,0.736,0.681,0.63,0.623,0.458,0.604]] },
  m340i: { head: [[0,0.704,0.655,0.054,0.035],[0,0.573,0.649,0.048,0.032]] },
  m3f80: { head: [[0,0.688,0.642,0.058,0.038],[0,0.557,0.633,0.054,0.035]] },
  c8dh: { head: [[0.022,0.861,0.726,0.726,0.646,0.502,0.604]] },
  p1: { head: [[0.022,0.819,0.575,0.771,0.598,0.662,0.556,0.56,0.511]] },
  p930: { head: [[0,0.62,0.68,0.087,0.062]] },
  mustang: { head: [[0.02,0.835,0.695,0.71,0.698,0.555,0.667]] },
  camaro: { head: [[0,0.77,0.557,0.098,0.072],[0,0.552,0.53,0.062,0.043]] },
};

// projects the patches onto the loaded shell in one pass over its triangles: one mesh per lamp end
function fitLamps(car, id, holder) {
  const inv = new THREE.Matrix4().copy(car.root.matrixWorld).invert();
  for (const [kind, shapes] of Object.entries(LAMP_PATCHES[id] || {})) {
    const tail = kind === 'tail', dir = tail ? -1 : 1, points = new Map(), quads = [];
    const point = (x, y) => { const k = x.toFixed(4) + ',' + y.toFixed(4); if (!points.has(k)) points.set(k, { x, y, z: -Infinity }); return points.get(k); };
    for (const s of shapes) for (const side of [1, -1]) {
      const rows = [];
      if (!s[0]) {
        const [, x, y, ro, ri] = s;
        for (let k = 0; k <= 24; k++) rows.push([ri, (ri + ro) / 2, ro].map(r => point((x + Math.cos(k / 24 * Math.PI * 2) * r) * side, y + Math.sin(k / 24 * Math.PI * 2) * r)));
      } else for (let i = 1; i + 3 < s.length; i += 2) for (let k = i > 1 ? 1 : 0; k <= 8; k++) {
        const x = s[i] + (s[i + 2] - s[i]) * k / 8, y = s[i + 1] + (s[i + 3] - s[i + 1]) * k / 8;
        rows.push([-0.5, 0, 0.5].map(h => point(x * side, y + h * s[0])));
      }
      for (let i = 1; i < rows.length; i++) for (let j = 0; j < 2; j++) quads.push([rows[i - 1][j], rows[i][j], rows[i][j + 1], rows[i - 1][j + 1]]);
    }
    const list = [...points.values()], xs = list.map(p => p.x), ys = list.map(p => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const m = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    holder.traverse(o => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : pos.count;
      m.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < n; i += 3) {
        [a, b, c].forEach((v, j) => v.fromBufferAttribute(pos, ix ? ix.getX(i + j) : i + j).applyMatrix4(m));
        const lx = Math.min(a.x, b.x, c.x), hx = Math.max(a.x, b.x, c.x), ly = Math.min(a.y, b.y, c.y), hy = Math.max(a.y, b.y, c.y);
        if (hx < x0 || lx > x1 || hy < y0 || ly > y1) continue;
        const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
        if (Math.abs(d) < 1e-12) continue;
        for (const p of list) {
          if (p.x < lx || p.x > hx || p.y < ly || p.y > hy) continue;
          const u = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / d, v = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / d;
          if (u >= -1e-5 && v >= -1e-5 && u + v <= 1 + 1e-5) p.z = Math.max(p.z, (u * a.z + v * b.z + (1 - u - v) * c.z) * dir);
        }
      }
    });
    const verts = [], index = [];
    for (const q of quads) {
      const z = q.map(p => p.z);
      if (!(Math.max(...z) - Math.min(...z) < 0.07)) continue; // a miss or a jump across a gap
      const at = verts.length / 3;
      q.forEach(p => verts.push(p.x, p.y, (p.z + 0.006) * dir));
      const ccw = (q[1].x - q[0].x) * (q[2].y - q[0].y) - (q[1].y - q[0].y) * (q[2].x - q[0].x) > 0;
      if (ccw !== tail) index.push(at, at + 1, at + 2, at, at + 2, at + 3);
      else index.push(at, at + 2, at + 1, at, at + 3, at + 2);
    }
    if (!index.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(index); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: C(tail ? 0x6a0308 : 0xaab4be), emissive: C(tail ? 0xff1408 : 0xdfeaff), emissiveIntensity: tail ? 1.1 : 0.25, metalness: 0.2, roughness: 0.15, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    ENV_MATS.push(mat); if (W.envRT) mat.envMap = W.envRT.texture;
    (tail ? car.modelTail : car.modelHead).push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    car.root.add(mesh); car.root.updateMatrixWorld(true); holder.attach(mesh);
  }
}

function attachModel(car, S) {
  const M_ = S.model;
  prepModel(M_).then(scene => {
    const src = scene.clone(true), holder = new THREE.Group(); holder.add(src);
    const find = n => src.getObjectByName(n) || src.getObjectByName(n.replace(/ /g, '_'));
    const centre = o => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    holder.updateMatrixWorld(true);
    let wheels = M_.wheels.map(find);
    alignCar(holder, wheels, M_.wb);
    const still = tidyWheels(holder, src, wheels, M_.id);

    car.wheels.forEach(w => { w.root.visible = false; });
    keepTailsAft(src, M_.id);
    const mats = new Map(), roles = wheelRoles(wheels); car.modelHead = []; car.modelTail = []; car.modelPaint = car.modelPaint || [];
    src.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      const role = roles.get(o) || '', key = o.material.uuid + role;
      let m = mats.get(key);
      if (!m) {
        const name = o.material.name || '';
        m = o.material.clone();
        const lamp = lampKind(M_.id, name);
        if (M_.paint.includes(name)) { // keep the file's side: the Enzo and DB11 doors are wound backwards and vanished when culled
          m = new THREE.MeshPhysicalMaterial({ name, color: m.color, map: m.map, normalMap: m.normalMap, metalness: 0.55, roughnessMap: m.roughnessMap, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.025, envMapIntensity: 1.6, side: m.side });
          m.shadowSide = THREE.BackSide; car.modelPaint.push(m); // shadows as before, so no new acne
        }
        else if (M_.id === 'concept' && name === 'Dashboard') {
          // The original emissive atlas contains a static zero. Keep the native UVs.
          const tex = car.interior.clusterTex;
          tex.flipY = false;
          tex.needsUpdate = true;
          m.emissiveMap = tex;
          m.emissive.setRGB(1, 0.54, 0.16);
          m.emissiveIntensity = 1.4;
        }
        else if (lamp) { // a mapped lamp glows through its own texture so the lens detail survives
          const tail = lamp === 'tail';
          if (tail) { // a solid deep-red lens: clear or chromed ones mirror the sky and read white
            if (!m.map) { m.color = C(0x5c0205); m.metalness = 0.2; m.roughness = 0.1; }
            m.transparent = false; m.opacity = 1; m.depthWrite = true; m.envMapIntensity = 0.5;
          }
          m.emissiveMap = m.emissiveMap || m.map; m.emissive = C(tail ? 0xff0a04 : 0xdfeaff); m.emissiveIntensity = tail ? 0.6 : 0.25; // while driving, the brake lights set their own
          (tail ? car.modelTail : car.modelHead).push(m);
        }
        else if (M_.id === 'amgbs' && name === 'part_2') m = new THREE.MeshPhysicalMaterial({ name, color: C(0x06090e), metalness: 0.08, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.85, emissive: C(0x000000), emissiveIntensity: 0 });
        else if (M_.id === 'amgbs' && name === 'part_14') m = new THREE.MeshStandardMaterial({ name, color: C(0x161a20), metalness: 0.1, roughness: 0.65, envMapIntensity: 0.35, emissive: C(0x000000), emissiveIntensity: 0 });
        else if (role === 'tyre') { if (!m.map) m.color = C(0x0a0a0b); m.metalness = 0; m.roughness = 0.86; m.roughnessMap = m.metalnessMap = null; m.envMapIntensity = 0.22; wheelCavity(m); }
        else if (/glass|windshield|window/i.test(name)) m = new THREE.MeshPhysicalMaterial({ name, color: C(m.map ? 0x4a5660 : 0x05080b), map: m.map, normalMap: m.normalMap, alphaTest: m.alphaTest, metalness: 0, roughness: 0.01, reflectivity: 0.55, clearcoat: 1, clearcoatRoughness: 0, transparent: true, opacity: M_.own ? 0.34 : 0.72, depthWrite: false, envMapIntensity: 1.5, side: THREE.DoubleSide });
        else if (/tire|tyre|rubber|pneu/i.test(name)) { m.color = m.map ? m.color : C(0x0b0b0c); m.metalness = 0; m.roughness = 0.88; m.envMapIntensity = 0.3; }
        else if (role === 'rim' && (m.metalness > 0.5 || m.color.r > 0.2)) { m.metalness = 1; if (!m.roughnessMap) m.roughness = clamp(m.roughness, 0.14, 0.26); m.envMapIntensity = 1.7; wheelCavity(m); }
        else if (/chrome|metal|(^|[^t])rim|alloy|jante|alum/i.test(name)) { m.metalness = 1; if (!m.roughnessMap) m.roughness = Math.min(m.roughness, 0.24); m.envMapIntensity = 1.9; }
        else if (!M_.artist && !m.roughnessMap) m.roughness = Math.max(m.roughness, 0.08); // a perfect mirror only sparkles
        ENV_MATS.push(m); mats.set(key, m);
        if (W.envRT) m.envMap = W.envRT.texture;
      }
      o.material = m;
    });
    // Measure tyre centres in aligned model space before the player's yaw or
    // showroom animation can skew the wheel's world-space bounding box.
    const wheelCenters = wheels.map(node => {
      const bounds = new THREE.Box3(), point = new THREE.Vector3();
      node.traverse(o => {
        if (!o.isMesh || roles.get(o) !== 'tyre') return;
        const positions = o.geometry.attributes.position, index = o.geometry.index; // only drawn vertices: some files carry strays
        for (let i = 0, n = index ? index.count : positions.count; i < n; i++) {
          bounds.expandByPoint(point.fromBufferAttribute(positions, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld));
        }
      });
      if (bounds.isEmpty()) bounds.setFromObject(node);
      return bounds.getCenter(point);
    });
    car.root.add(holder); holder.updateMatrixWorld(true); car.root.updateMatrixWorld(true);
    fitLamps(car, M_.id, holder);
    const hover = !!S.hover;
    car.wheels = wheels.map((node, i) => {
      const c = wheelCenters[i], root = new THREE.Group(), steer = new THREE.Group(), spin = new THREE.Group();
      root.position.copy(c); car.root.add(root); root.add(steer); steer.add(spin); car.root.updateMatrixWorld(true); spin.attach(node); still[i].forEach(p => steer.attach(p));
      if (hover) { // wheels fold flat into the arches and become repulsors
        const side = Math.sign(c.x) || 1; steer.rotation.z = side * Math.PI / 2; root.position.y = c.y * 0.95; root.position.x = c.x * 0.93;
        const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 1.4, 2.0) });
        for (const [rad, t] of [[c.y * 0.72, 0.028], [c.y * 0.38, 0.018]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, t, 10, 40), glow); ring.rotation.x = Math.PI / 2; ring.position.set(0, -c.y * 0.42, 0); root.add(ring); }
      }
      return { root, steer: hover ? new THREE.Group() : steer, spin: hover ? new THREE.Group() : spin, front: i < 2, side: 1, R: c.y };
    });
    // hand the whole shell to the body group so it pitches and rolls
    car.body.visible = true;
    car.shell.forEach(o => { o.visible = false; });
    car.parts.cab.visible = false;
    car.holder = holder;
    car.body.position.y = 0; car.body.rotation.set(0, 0, 0); car.root.updateMatrixWorld(true); car.body.attach(holder);
    if (M_.own) car.interior.group.traverse(o => { if (o.isMesh) o.visible = false; });
    // steering wheel turns about its column; the driver's eye sits behind it
    const parts = M_.own && !car.donor ? M_.steer.map(find).filter(Boolean) : [];
    if (parts.length) {
      const c = car.body.worldToLocal(centre(parts[0])), pivot = new THREE.Group(), rim = new THREE.Group();
      pivot.position.copy(c); pivot.rotation.x = 0.38; car.body.add(pivot); pivot.add(rim); car.root.updateMatrixWorld(true);
      parts.forEach(p => rim.attach(p)); car.ownWheel = pivot;
      if (!car.donor) car.interior.wheelRim = rim; // the detailed cockpit brings its own, whichever loads first
      const [ey, ez] = M_.eye || [0.27, -0.42]; S.eye.splice(0, 3, c.x, c.y + ey, c.z + ez); S.hood.splice(0, 3, 0, c.y + 0.3, c.z + 0.35);
    }
    if (S.id === 'concept') {
      const I = car.interior;
      I.nativeCabin = new THREE.Group();
      car.body.add(I.nativeCabin);
      I.mirrorMat.side = THREE.DoubleSide;
      I.mirrorMat.toneMapped = false;
      I.mirror = rearMirror(I.nativeCabin, V3(...S.eye), I.mirrorMat);
      I.glass = windscreen(I.nativeCabin, V3(...S.eye));
    }
    if (M_.id === 'gtr') { // Ground the rear GT wing onto the decklid with carbon pylons & tame bright teal end-plates
      const carbon = new THREE.MeshStandardMaterial({ color: C(0x14171c), roughness: 0.34, metalness: 0.5 });
      for (const sx of [-0.42, 0.42]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.28, 0.16), carbon);
        strut.position.set(sx, 1.18, -1.96);
        strut.rotation.x = 0.12;
        holder.add(strut);
      }
      src.traverse(o => {
        if (!o.isMesh) return;
        const m = o.material;
        if (m && m.color && m.color.g > 0.45 && m.color.b > 0.45 && m.color.r < 0.25) {
          m.color.setHex(0x161920); m.roughness = 0.34; m.metalness = 0.45;
        }
      });
    }
    mergeStatic(holder); wheels.forEach(mergeStatic);
    const calipers = still.flat();
    for (const root of [holder, ...wheels, ...calipers]) root.traverse(o => { if (o.isMesh && !o.material.transparent && !o.renderOrder) o.renderOrder = -15; }); // nearest thing on screen: draw it first
    car.parts.cab = new THREE.Group();
    setPaint(car, car.paintIdx || 0);
    if (typeof mendNormals === 'function') mendNormals(car.root);
    car.ready = true;
    setCockpitMode(car, !!car.fp);
  }).catch(err => { console.error(err.message || err); });
}
