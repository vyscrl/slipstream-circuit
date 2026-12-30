'use strict';
// ---------- artist-made models: loaded on demand from dist/models/<id>.js ----------
const MODEL_JOBS = {};
function loadScript(src) { return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => fail(new Error('could not load ' + src)); document.head.appendChild(s); }); }
function loadModel(id, draco) {
  return MODEL_JOBS[id] || (MODEL_JOBS[id] = (async () => {
    if (draco && !window.DRACO_SRC) await loadScript('models/draco.js');
    await loadScript(`models/${id}.js`);
    const bin = atob(window.MODEL_DATA[id]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    delete window.MODEL_DATA[id];
    const loader = new THREE.GLTFLoader();
    if (draco) { const d = new THREE.DRACOLoader(); d.setDecoderConfig({ type: 'js' }); d._loadLibrary = () => Promise.resolve(window.DRACO_SRC); loader.setDRACOLoader(d); }
    return new Promise((ok, fail) => loader.parse(buf.buffer, '', g => ok(g.scene), fail));
  })());
}

const phys = (base, o) => Object.assign({}, base.phys, o);
const specOf = id => CAR_SPECS.find(s => s.id === id);
(() => {
  const base = specOf('artura');
  CAR_SPECS.push(Object.assign({}, base, {
    id: 'f458', name: 'Ferrari 458 Spider', tag: '4.5L V8  |  RWD  |  562 hp  |  artist-made model', eye: base.eye.slice(), hood: base.hood.slice(), wbHalf: 1.325,
    paints: [paint('Rosso Corsa', 0xb00610), paint('Giallo Modena', 0xf2c200), paint('Blu Tour de France', 0x0a2a6a), paint('Nero', 0x0a0a0c), paint('Bianco Avus', 0xe8e9ea)],
    phys: phys(base, { mass: 1485, kw: 419, tq: 540, redline: 9000, mu: 1.64, topKmh: 325, g1: 82, cyl: 4, turbo: 0 }),
    model: { id: 'f458', draco: true, wb: 2.65, paint: ['Body_Color'], wheels: ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'], steer: ['steering_wheel'], own: true, credit: 'Ferrari 458 by vicent091036 (CC BY)' },
    credit: 'Model by vicent091036 (CC BY 4.0)',
  }));
  const concept = { id: 'concept', draco: false, wb: 2.75, eye: [0.37, -0.46], paint: ['Paint_1_Carmine', 'Paint 1 Carmine'], wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], steer: ['InteriorSteeringCylinder'], own: true, credit: 'Car Concept by Eric Chadwick / DGG (CC BY 4.0)' };
  CAR_SPECS.push(Object.assign({}, base, {
    id: 'concept', name: 'Concept GT', tag: 'Twin-turbo V8  |  RWD  |  artist-made model', eye: base.eye.slice(), hood: base.hood.slice(), wbHalf: 1.375,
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
      brand: /BMW M/.test(m.name) ? 'm' : /AMG/.test(m.name) ? 'amg' : /Corvette/.test(m.name) ? 'vette' : /McLaren/.test(m.name) ? 'mclaren' : /Lamborghini/.test(m.name) ? 'lambo' : /Toyota/.test(m.name) ? 'gr' : 'other',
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
  const centre = o => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  holder.updateMatrixWorld(true);
  let f = centre(wheels[0]), r = centre(wheels[2]);
  holder.rotation.y = -Math.atan2(f.x - r.x, f.z - r.z); holder.updateMatrixWorld(true);
  f = centre(wheels[0]); r = centre(wheels[2]); holder.scale.setScalar(wb / Math.abs(f.z - r.z)); holder.updateMatrixWorld(true);
  f = centre(wheels[0]); r = centre(wheels[2]); const f2 = centre(wheels[1]);
  holder.position.set(-(f.x + f2.x) / 2, -new THREE.Box3().setFromObject(wheels[0]).min.y, -(f.z + r.z) / 2); holder.updateMatrixWorld(true);
}

// [tail, head] materials per model, picked by colour/emissive and front-rear position; prep-car's head_/tail_ prefixes are loose substring hits
const MODEL_LAMPS = {
  rs6: ['tail_15_6 tail_17_13', 'head_9_0 head_16_9'],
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
  c43: { head: [[0.022,0.79,0.678,0.672,0.633,0.547,0.553]], tail: [[0.026,0.784,0.649,0.672,0.633,0.544,0.63]] }, // tail: on the lip, the housings are open holes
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
  loadModel(M_.id, M_.draco).then(scene => {
    const src = scene.clone(true), holder = new THREE.Group(); holder.add(src);
    const find = n => src.getObjectByName(n) || src.getObjectByName(n.replace(/ /g, '_'));
    const centre = o => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    holder.updateMatrixWorld(true);
    let wheels = M_.wheels.map(find);
    alignCar(holder, wheels, M_.wb);

    car.wheels.forEach(w => { w.root.visible = false; });
    const mats = new Map(); car.modelHead = []; car.modelTail = []; car.modelPaint = car.modelPaint || [];
    src.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      let m = mats.get(o.material);
      if (!m) {
        const name = o.material.name || '';
        m = o.material.clone();
        const lamp = lampKind(M_.id, name);
        if (M_.paint.includes(name)) { m = new THREE.MeshPhysicalMaterial({ name, color: m.color, map: m.map, normalMap: m.normalMap, metalness: 0.65, roughnessMap: m.roughnessMap, roughness: 0.32, clearcoat: 0.86, clearcoatRoughness: 0.085, envMapIntensity: 1.6 }); car.modelPaint.push(m); }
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
          if (tail && !m.map) m.color = C(0x6a0308);
          m.emissiveMap = m.emissiveMap || m.map; m.emissive = C(tail ? 0xff1408 : 0xdfeaff); m.emissiveIntensity = tail ? 1.1 : 0.25;
          (tail ? car.modelTail : car.modelHead).push(m);
        }
        else if (/glass|windshield|window/i.test(name)) m = new THREE.MeshPhysicalMaterial({ name, color: C(m.map ? 0x6a7a84 : 0x0b141a), map: m.map, normalMap: m.normalMap, alphaTest: m.alphaTest, metalness: 0.2, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.32, depthWrite: false, envMapIntensity: 2.4, side: THREE.DoubleSide });
        else if (/tire|tyre|rubber|pneu/i.test(name)) { m.color = m.map ? m.color : C(0x0b0b0c); m.metalness = 0; m.roughness = 0.88; m.envMapIntensity = 0.3; }
        else if (/chrome|metal|(^|[^t])rim|alloy|jante|alum/i.test(name)) { m.metalness = 1; if (!m.roughnessMap) m.roughness = Math.min(m.roughness, 0.24); m.envMapIntensity = 1.9; }
        ENV_MATS.push(m); mats.set(o.material, m);
        if (W.envRT) m.envMap = W.envRT.texture;
      }
      o.material = m;
    });
    car.root.add(holder); holder.updateMatrixWorld(true); car.root.updateMatrixWorld(true);
    fitLamps(car, M_.id, holder);
    const local = o => car.root.worldToLocal(centre(o));
    const hover = !!S.hover;
    car.wheels = wheels.map((node, i) => {
      const c = local(node), root = new THREE.Group(), steer = new THREE.Group(), spin = new THREE.Group();
      root.position.copy(c); car.root.add(root); root.add(steer); steer.add(spin); car.root.updateMatrixWorld(true); spin.attach(node);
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
    mergeStatic(holder); wheels.forEach(mergeStatic);
    for (const root of [holder, ...wheels]) root.traverse(o => { if (o.isMesh && !o.material.transparent && !o.renderOrder) o.renderOrder = -15; }); // nearest thing on screen: draw it first
    car.parts.cab = new THREE.Group();
    setPaint(car, car.paintIdx || 0);
    car.ready = true;
    setCockpitMode(car, !!car.fp);
  }).catch(err => { console.error(err.message || err); });
}
