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
    model: { id: 'f458', draco: true, wb: 2.65, paint: ['Body_Color'], wheels: ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'], steer: ['steering_wheel'], credit: 'Ferrari 458 by vicent091036 (CC BY)' },
  }));
  const concept = { id: 'concept', draco: false, wb: 2.75, eye: [0.37, -0.46], paint: ['Paint_1_Carmine', 'Paint 1 Carmine'], wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], steer: ['InteriorSteeringCylinder'], credit: 'Car Concept by Eric Chadwick / DGG (CC BY 4.0)' };
  CAR_SPECS.push(Object.assign({}, base, {
    id: 'concept', name: 'Concept GT', tag: 'Twin-turbo V8  |  RWD  |  artist-made model', eye: base.eye.slice(), hood: base.hood.slice(), wbHalf: 1.375,
    paints: [paint('Carmine', 0x8c0a12), paint('Graphite', 0x2b2e33), paint('Pearl', 0xd8d6d0), paint('Lagoon', 0x0d6a70)],
    phys: phys(base, { mass: 1520, kw: 520, tq: 760, mu: 1.66, topKmh: 335 }), model: concept,
  }));
  const volt = specOf('volt');
  Object.assign(volt, { model: concept, eye: volt.eye.slice(), hood: volt.hood.slice(), tag: 'Hover conversion  |  twin ion jets  |  artist-made body' });
})();

function attachModel(car, S) {
  const M_ = S.model;
  loadModel(M_.id, M_.draco).then(scene => {
    const src = scene.clone(true), holder = new THREE.Group(); holder.add(src);
    const find = n => src.getObjectByName(n) || src.getObjectByName(n.replace(/ /g, '_'));
    const centre = o => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    holder.updateMatrixWorld(true);
    let wheels = M_.wheels.map(find);
    // face +z, match the real wheelbase, tyres on the ground
    let f = centre(wheels[0]), r = centre(wheels[2]);
    holder.rotation.y = -Math.atan2(f.x - r.x, f.z - r.z); holder.updateMatrixWorld(true);
    f = centre(wheels[0]); r = centre(wheels[2]); holder.scale.setScalar(M_.wb / Math.abs(f.z - r.z)); holder.updateMatrixWorld(true);
    f = centre(wheels[0]); r = centre(wheels[2]); const f2 = centre(wheels[1]);
    holder.position.set(-(f.x + f2.x) / 2, -new THREE.Box3().setFromObject(wheels[0]).min.y, -(f.z + r.z) / 2); holder.updateMatrixWorld(true);

    car.wheels.forEach(w => { w.root.visible = false; });
    const mats = new Map(); car.modelPaint = [];
    src.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      let m = mats.get(o.material);
      if (!m) {
        const name = o.material.name || '';
        m = o.material.clone();
        if (M_.paint.includes(name)) { m = new THREE.MeshPhysicalMaterial({ name, color: m.color, map: m.map, normalMap: m.normalMap, metalness: 0.65, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 }); car.modelPaint.push(m); }
        else if (/glass|windshield/i.test(name)) m = new THREE.MeshPhysicalMaterial({ name, color: C(0x0b141a), metalness: 0.2, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.32, depthWrite: false, envMapIntensity: 2.4, side: THREE.DoubleSide });
        else if (/brakelight|taillight|lights_red/i.test(name)) { m.color = C(0x6a0308); m.emissive = C(0xff1408); m.emissiveIntensity = 2.6; }
        else if (/headlight|^lights$|leds/i.test(name)) { m.emissive = C(0xdfeaff); m.emissiveIntensity = 2.2; }
        else if (/chrome|metal|rim/i.test(name)) { m.metalness = 1; m.roughness = Math.min(m.roughness, 0.3); m.envMapIntensity = 1.5; }
        ENV_MATS.push(m); mats.set(o.material, m);
        if (W.envRT) m.envMap = W.envRT.texture;
      }
      o.material = m;
    });
    car.root.add(holder); holder.updateMatrixWorld(true); car.root.updateMatrixWorld(true);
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
    car.body.visible = true; car.body.children.forEach(o => { if (o !== car.interior.group) o.visible = false; });
    car.body.position.y = 0; car.body.rotation.set(0, 0, 0); car.root.updateMatrixWorld(true); car.body.attach(holder);
    car.interior.group.traverse(o => { if (o.isMesh) o.visible = false; });
    // steering wheel turns about its column; the driver's eye sits behind it
    const parts = M_.steer.map(find).filter(Boolean);
    if (parts.length) {
      const c = car.body.worldToLocal(centre(parts[0])), pivot = new THREE.Group(), rim = new THREE.Group();
      pivot.position.copy(c); pivot.rotation.x = 0.38; car.body.add(pivot); pivot.add(rim); car.root.updateMatrixWorld(true);
      parts.forEach(p => rim.attach(p)); car.interior.wheelRim = rim;
      const [ey, ez] = M_.eye || [0.27, -0.42]; S.eye.splice(0, 3, c.x, c.y + ey, c.z + ez); S.hood.splice(0, 3, 0, c.y + 0.3, c.z + 0.35);
    }
    car.parts.cab = new THREE.Group();
    setPaint(car, car.paintIdx || 0);
    car.ready = true;
  }).catch(err => { console.error(err.message || err); });
}
