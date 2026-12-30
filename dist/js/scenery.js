'use strict';
// ---------- street life and skyline: people, stalls, lanterns, tunnels, monorail, blimps, searchlights, drones, holograms ----------
const SC = { people: [], trains: [], blimps: [], lights: [], koi: [], vents: [] };

const HOLO_VS = `uniform float uTime, uSeed; varying vec3 vN, vV; varying float vZ;
void main(){ vec3 p = position; p.x += sin(uTime*2.6 + uSeed - p.z*1.7) * 0.34 * smoothstep(0.7, -2.2, p.z); vZ = p.z;
  vec4 mv = modelViewMatrix*vec4(p,1.0); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`;
const HOLO_FS = `uniform float uTime; uniform vec3 uCol, uCol2; varying vec3 vN, vV; varying float vZ;
void main(){ float d = length(vV); float rim = 1.0 - abs(dot(normalize(vN), vV/d));
  float scan = 0.7 + 0.3*sin(gl_FragCoord.y*1.6 - uTime*8.0);
  vec3 c = mix(uCol, uCol2, smoothstep(-0.2, 0.5, sin(vZ*4.0 + 1.0)));
  gl_FragColor = vec4(c * (0.12 + 1.1*pow(rim, 1.6)) * scan * exp(-d*0.004), 1.0); }`;

function koiGeometry() {
  const body = loftHull([[-1.6, 0.06, -0.08, 0, 0.1], [-0.9, 0.22, -0.24, 0.05, 0.3], [0.2, 0.46, -0.4, 0.1, 0.52], [1.1, 0.4, -0.34, 0.06, 0.42], [1.7, 0.16, -0.16, 0, 0.16]]);
  const fin = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return g; };
  return mergeSurf([body,
    fin([[0, 0, -1.5], [0, 0.75, -2.5], [0, 0.1, -2.0]]), fin([[0, 0, -1.5], [0, -0.1, -2.0], [0, -0.7, -2.45]]),
    fin([[0, 0.45, 0.4], [0, 0.95, -0.2], [0, 0.3, -0.7]]),
    fin([[0.35, -0.15, 0.8], [1.05, -0.4, 0.1], [0.35, -0.2, 0.2]]), fin([[-0.35, -0.15, 0.8], [-0.35, -0.2, 0.2], [-1.05, -0.4, 0.1]])]);
}
function personGeometry() {
  return mergeSurf([
    cylY(0.17, 0.23, 0.72, 0, 1.13, 0, 8), new THREE.SphereGeometry(0.14, 8, 6).translate(0, 1.66, 0),
    new THREE.BoxGeometry(0.13, 0.78, 0.17).translate(-0.1, 0.39, 0.09), new THREE.BoxGeometry(0.13, 0.78, 0.17).translate(0.1, 0.39, -0.09),
    new THREE.BoxGeometry(0.08, 0.62, 0.1).translate(-0.27, 1.12, 0), new THREE.BoxGeometry(0.08, 0.62, 0.1).translate(0.27, 1.12, 0)]);
}

function buildScenery(scene) {
  const b = kitBuilder(scene), r = localRand(91177), R = (a, c) => a + (c - a) * r(), pick = a => a[(r() * a.length) | 0];
  const std = o => new THREE.MeshStandardMaterial(o), basic = o => new THREE.MeshBasicMaterial(o), lit = (x, y, z) => basic({ color: new THREE.Color(x, y, z) });
  const box = new THREE.BoxGeometry(1, 1, 1), plane = new THREE.PlaneGeometry(1, 1);
  const dark = std({ color: C(0x1b1f24), roughness: 0.45, metalness: 0.75 });
  b.def('post', box, dark, { fx: true });
  b.def('wood', box, std({ color: C(0x4a3424), roughness: 0.75 }), { fx: true });
  b.def('glowStrip', box, lit(3.2, 1.9, 0.8), { fx: true });
  b.def('canopy', new THREE.CylinderGeometry(0.62, 0.72, 0.28, 4, 1).rotateY(Math.PI / 4).scale(1.3, 1, 1), std({ color: 0xffffff, roughness: 0.6 }), { fx: true });
  const menu = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#2a1205'; x.fillRect(0, 0, w, h); const q = localRand(44); x.fillStyle = '#ffd9a0'; for (let j = 0; j < 4; j++) { x.fillRect(16, 16 + j * 28, 60 + q() * 90, 9); x.fillRect(w - 56, 16 + j * 28, 36, 9); } }, { repeat: false });
  b.def('menu', plane, basic({ map: menu, color: new THREE.Color(2.2, 2.0, 1.6), side: THREE.DoubleSide }), { fx: true });
  const ad = canvasTex(128, 192, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff5fa2'); g.addColorStop(1, '#3a1a9a'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 70, 34, 0, TAU); x.fill(); x.font = 'italic 900 26px sans-serif'; x.textAlign = 'center'; x.fillText('NOVA', 64, 146); x.fillText('COLA', 64, 174); }, { repeat: false });
  b.def('poster', plane, basic({ map: ad, color: new THREE.Color(1.5, 1.5, 1.5), side: THREE.DoubleSide }), { fx: true });
  b.def('pot', new THREE.CylinderGeometry(0.5, 0.38, 1, 8), std({ color: C(0x55534d), roughness: 0.8 }), { fx: true });
  b.def('leaves', new THREE.IcosahedronGeometry(0.5, 1), std({ color: 0xffffff, roughness: 0.85, flatShading: true }), { fx: true });
  b.def('hydrant', mergeSurf([cylY(0.13, 0.16, 0.6, 0, 0.3, 0, 10), new THREE.SphereGeometry(0.14, 10, 6).translate(0, 0.6, 0), cylZ(0.06, 0.06, 0.42, 0, 0.38, 0, 8)]), std({ color: C(0xb8281c), roughness: 0.4, metalness: 0.4 }), { fx: true });
  b.def('bin', new THREE.CylinderGeometry(0.28, 0.24, 0.9, 10), std({ color: C(0x233a30), roughness: 0.5, metalness: 0.5 }), { fx: true });
  const lantern = new THREE.SphereGeometry(0.5, 10, 8).scale(1, 1.25, 1);
  b.def('lampRed', lantern, lit(3.6, 0.5, 0.25)); b.def('lampGold', lantern, lit(3.8, 2.1, 0.55));
  b.def('string', tube([[-13.4, 0, 0], [-7, -0.8, 0], [0, -1.1, 0], [7, -0.8, 0], [13.4, 0, 0]], 0.018, 20), std({ color: C(0x0a0a0b), roughness: 0.8 }), { fx: true });
  b.def('rib', new THREE.TorusGeometry(ROAD_HALF + 2.3, 0.3, 6, 28, Math.PI), dark);
  const ringGeo = new THREE.TorusGeometry(ROAD_HALF + 1.95, 0.07, 6, 40, Math.PI);
  b.def('ringA', ringGeo, lit(4.5, 1.5, 0.45)); b.def('ringB', ringGeo, lit(0.25, 3.2, 3.0));
  b.def('rail', box, std({ color: C(0x3a4048), roughness: 0.4, metalness: 0.8 }));
  b.def('railLight', box, lit(0.3, 2.4, 3.4));

  const colors = ['#b4322a', '#1f6e68', '#c98a20', '#3a4a8c', '#7a2a6a', '#d8d2c2'].map(c => new THREE.Color(c).convertSRGBToLinear());
  const greens = ['#2e5a30', '#3f7436', '#274a34', '#7a4a6a'].map(c => new THREE.Color(c).convertSRGBToLinear());
  const clear = (x, z, d) => CY.parked.every(p => (p.x - x) ** 2 + (p.z - z) ** 2 > d * d);
  const at = (s, lat) => { const q = posAt(s, lat); return { x: q.x, z: q.z, a: Math.atan2(q.tx, q.tz), tx: q.tx, tz: q.tz, side: Math.sign(lat) || 1 }; };
  // local frame for a kerbside object: u along the street, o out from the facade toward the road
  const frame = s0 => (s, side, lat, build) => {
    const p = at(s, side * lat), face = Math.atan2(-side * p.tz, side * p.tx), c = Math.cos(face), sn = Math.sin(face);
    build((key, u, y, o, sx, sy, sz, color, turn = 0) => b.put(s0 === undefined ? s : s0, key, p.x + c * u + sn * o, y, p.z - sn * u + c * o, face + turn, sx, sy, sz, color));
  };
  const local = frame();

  for (const side of [-1, 1]) {
    for (let s = R(5, 12); s < W.L - 8; s += R(6, 13)) {
      if (goldenGate(s) || placeClear(s, side, 3)) continue;
      const kind = r(), p = posAt(s, side * 12);
      if (!clear(p.x, p.z, 4.2)) continue;
      if (kind < 0.36) local(s, side, 12.1, put => { // food stall
        put('wood', 0, 0.55, 0.45, 2.4, 0.9, 0.5); put('wood', 0, 1.03, 0.5, 2.6, 0.07, 0.75);
        for (const u of [-1.2, 1.2]) put('post', u, 1.35, 0.6, 0.07, 2.4, 0.07);
        put('canopy', 0, 2.62, 0.25, 2.0, 1, 1.5, pick(colors)); put('glowStrip', 0, 2.44, 0.95, 2.4, 0.06, 0.06); put('glowStrip', 0, 0.98, 0.9, 2.5, 0.04, 0.04); put('menu', 0, 1.85, -0.25, 2.1, 0.8, 1); put('menu', 0, 0.6, 0.71, 2.0, 0.5, 1);
        for (const u of [-1.0, 1.0]) put('lampRed', u, 2.2, 0.85, 0.34, 0.34, 0.34);
        for (const u of [-0.7, 0.6]) put('pot', u, 0.3, 1.15, 0.42, 0.6, 0.42);
      });
      else if (kind < 0.45) local(s, side, 12, put => { // bus shelter
        for (const u of [-1.6, 1.6]) put('post', u, 1.3, -0.3, 0.09, 2.6, 0.09);
        put('post', 0, 2.65, 0.1, 3.6, 0.1, 1.4); put('glowStrip', 0, 2.57, 0.7, 3.4, 0.05, 0.05); put('poster', -1.62, 1.35, 0.25, 1.1, 1.7, 1, null, Math.PI / 2); put('wood', 0.2, 0.5, -0.1, 2.2, 0.09, 0.45);
      });
      else if (kind < 0.62) local(s, side, 12.4, put => { // planter with a clipped tree
        put('pot', 0, 0.35, 0, 1.0, 0.7, 1.0); put('post', 0, 1.3, 0, 0.12, 1.4, 0.12);
        const g = pick(greens); put('leaves', 0, 2.35, 0, 1.7, 1.5, 1.7, g); put('leaves', R(-0.4, 0.4), 3.0, R(-0.3, 0.3), 1.1, 1.0, 1.1, g);
      });
      else if (kind < 0.74) local(s, side, 8.85, put => put('hydrant', 0, 0.15, 0, 1, 1, 1));
      else if (kind < 0.86) local(s, side, 12.6, put => { put('wood', 0, 0.6, 0, 1.9, 0.09, 0.5); put('wood', 0, 1.0, -0.26, 1.9, 0.4, 0.07); for (const u of [-0.8, 0.8]) put('post', u, 0.37, 0, 0.08, 0.45, 0.45); });
      else local(s, side, 9, put => { put('bin', 0, 0.6, 0, 1, 1, 1); put('bin', 0.65, 0.6, 0, 1, 1, 1); });
    }
  }
  // lantern festoons across the street, a few strings at a time
  for (let s = 55; s < W.L - 40; s += R(120, 190)) for (let k = 0; k < 4; k++) {
    const ss = s + k * 7;
    if (goldenGate(ss) || (W.map.landmarks && (ss / W.L < 0.29 || ss / W.L > 0.56))) continue;
    const p = at(ss, 0), y = 9.6 + (k % 2) * 0.6, key = k % 2 ? 'lampGold' : 'lampRed';
    b.put(s, 'string', p.x, y, p.z, p.a, 1, 1, 1);
    for (let u = -10.5; u <= 10.6; u += 2.1) { const t = 1 - (u / 13.4) ** 2; b.put(s, key, p.x + p.tz * u, y - 1.1 * t - 0.36, p.z - p.tx * u, p.a, 0.48, 0.48, 0.48); }
  }
  // light tunnels
  for (const f of [0.3, 0.74]) for (let k = 0, s = W.L * f; k < 24; k++, s += 9) {
    if (goldenGate(s) || W.map.landmarks) continue;
    const p = at(s, 0); b.put(s, 'rib', p.x, 0, p.z, p.a, 1, 1, 1); b.put(s, k % 2 ? 'ringA' : 'ringB', p.x, 0, p.z, p.a, 1, 1, 1);
    for (const u of [-9.75, 9.75]) b.put(s, 'railLight', p.x + p.tz * u, 1.1, p.z - p.tx * u, p.a, 0.08, 0.1, 8.6);
  }
  // monorail over the left-hand facades
  for (let s = 0; s < W.L - 4; s += 9) {
    if (goldenGate(s, 5) || (W.map.landmarks && placeZone(s).city !== 'tokyo')) continue;
    const p = at(s + 4.5, 10.4); b.put(s, 'rail', p.x, 21.6, p.z, p.a, 1.0, 0.7, 9.4); b.put(s, 'railLight', p.x, 21.2, p.z, p.a, 0.12, 0.09, 6);
  }
  for (let s = 20; s < W.L; s += 45) { if (goldenGate(s) || (W.map.landmarks && placeZone(s).city !== 'tokyo')) continue; const p = at(s, 12.95), m = at(s, 11.7); b.put(s, 'rail', p.x, 11, p.z, p.a, 0.5, 22, 0.5); b.put(s, 'rail', m.x, 21.2, m.z, m.a, 2.8, 0.45, 0.6); colliderAdd({ kind: 'circle', x: p.x, z: p.z, r: 0.35 }); }
  b.finish();
  CY.neon.a.push(b.mat('ringA')); CY.neon.b.push(b.mat('ringB'), b.mat('railLight'));

  // ---------- moving things ----------
  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const N = PED_MAX;
  SC.bodies = inst(pedestrianGeometry(), pedestrianMaterial(), N); SC.walk = SC.bodies.geometry.attributes.aWalk;
  SC.umbrellas = inst(mergeSurf([new THREE.ConeGeometry(0.62, 0.26, 9, 1, true).translate(0, 2.16, 0), cylY(0.012, 0.012, 0.75, 0.05, 1.76, 0, 5)]), basic({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), N); // lit umbrellas
  const coats = ['#1d222c', '#5a2a30', '#2c4a52', '#8a7a5a', '#d8d4cc', '#33283e', '#b3542a', '#1f3a2a'];
  const shades = ['#c8322c', '#1a1c20', '#e8c030', '#2a78b8', '#d8d8dc', '#8a3ab0'];
  for (const side of [-1, 1]) for (let s = r() * 8; s < W.L; s += R(2, 9)) SC.people.push({ s, side, lat: R(9.2, 10.1), away: placeHeadlands(s), v: (r() < 0.25 ? 0 : R(0.8, 1.7)) * (r() < 0.5 ? -1 : 1), k: R(0.9, 1.1), umbrella: r() < 0.7, coat: C(pick(coats)), shade: C(pick(shades)), ph: r() * TAU });
  for (const m of [SC.bodies, SC.umbrellas]) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);

  // monorail trains: four cars with lit windows
  const shell = std({ color: C(0xc9ced6), roughness: 0.3, metalness: 0.8, envMapIntensity: 1.6 }), glass = lit(1.9, 1.75, 1.35), stripe = lit(0.2, 2.6, 3.4);
  for (let t = 0; t < 4; t++) {
    const cars = [0, 1, 2, 3].map(() => {
      const g = new THREE.Group(), add = (w, h, d, y, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.y = y; g.add(m); };
      add(2.0, 2.2, 10.5, 0, shell); add(2.04, 0.7, 9.4, 0.25, glass); add(2.06, 0.12, 10.4, -0.55, stripe); scene.add(g); return g;
    });
    SC.trains.push({ cars, s: W.L * t / 4, v: t % 2 ? 24 : 31 });
  }
  // blimps with lit flanks
  const hull = std({ color: C(0x6a7078), roughness: 0.45, metalness: 0.55, envMapIntensity: 1.4 });
  for (let k = 0; k < 4 && !W.map.landmarks; k++) {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), hull); body.scale.set(5, 5, 14); g.add(body);
    const tex = advertTexture(k % 2);
    for (const sg of [-1, 1]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), basic({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5) })); s.position.x = sg * 5.15; s.rotation.y = sg * Math.PI / 2; g.add(s); }
    for (const [x, y] of [[0, 4], [0, -4], [4, 0], [-4, 0]]) { const fin = new THREE.Mesh(new THREE.BoxGeometry(x ? 3 : 0.2, x ? 0.2 : 3, 4), hull); fin.position.set(x, y, -12); g.add(fin); }
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 5), glass); gondola.position.y = -5.4; g.add(gondola);
    scene.add(g); SC.blimps.push({ g, s: W.L * (k + 0.15) / 4, y: 46 + k * 4 });
  }
  // searchlights sweeping from the rooftops
  const beamGeo = new THREE.CylinderGeometry(0.5, 4.5, 110, 14, 1, true).rotateX(Math.PI).translate(0, 55, 0);
  for (let k = 0, s = 60; s < W.L && !W.map.landmarks; s += 210, k++) {
    const mat = new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color(k % 2 ? 0.5 : 1.0, 0.7, k % 2 ? 1.0 : 0.55) }, uInt: { value: 0.22 } } });
    const m = new THREE.Mesh(beamGeo, mat), p = posAt(s, (k % 2 ? 1 : -1) * 30); m.position.set(p.x, 30, p.z); m.renderOrder = 7; scene.add(m); SC.lights.push({ m, ph: k * 1.7 });
  }
  // holographic koi swimming above the traffic
  const fish = koiGeometry(), pairs = [[[0.1, 1.2, 1.5], [1.4, 0.2, 0.8]], [[1.5, 0.5, 0.1], [1.6, 1.4, 0.9]], [[1.2, 0.15, 1.3], [0.2, 0.7, 1.6]]];
  for (let k = 0; k < 9 && !W.map.landmarks; k++) {
    const [c1, c2] = pairs[k % 3];
    const mat = new THREE.ShaderMaterial({ vertexShader: HOLO_VS, fragmentShader: HOLO_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uSeed: { value: k * 2.3 }, uCol: { value: new THREE.Color(...c1) }, uCol2: { value: new THREE.Color(...c2) } } });
    const m = new THREE.Mesh(fish, mat); m.scale.setScalar(1.9 + (k % 3) * 0.45); m.renderOrder = 8; scene.add(m); SC.koi.push({ m, s: W.L * k / 9 + 130, lat: (k % 3 - 1) * 3.4, y: 7.6 + (k % 4) * 0.9, ph: k * 1.9 });
  }
  // drones: blinking points that wander with you
  const n = 70, g = new THREE.BufferGeometry(), col = new Float32Array(n * 3), size = new Float32Array(n);
  for (let i = 0; i < n; i++) { col.set([[1, 0.15, 0.1], [0.15, 0.8, 1], [1, 0.85, 0.5]][i % 3], i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  SC.drones = new THREE.Points(g, W.glowMat); SC.drones.frustumCulled = false; SC.drones.visible = !W.map.landmarks; scene.add(SC.drones);
  SC.droneSeeds = Array.from({ length: n }, () => ({ ds: r() * 600, lat: R(-11, 11), y: R(9, 30), v: R(-9, 9), ph: r() * TAU }));
  for (let s = 45; s < W.L; s += R(55, 110)) SC.vents.push({ s, lat: (r() < 0.5 ? -1 : 1) * R(7.9, 9.2) });
}

const _po = new THREE.Object3D();
function updateScenery(dt, view, ps) {
  const t = CY.time, near = (s, back, ahead) => { const d = wrapS(s - ps); return d > -back && d < ahead; };
  // people stroll; only the nearby ones are posed
  let i = 0; const rain = CY.rain > 0.05;
  let u = 0;
  for (const p of SC.people) {
    p.s = (p.s + p.v * dt + W.L) % W.L;
    if (p.away || i >= SC.bodies.instanceMatrix.count || !near(p.s, 40, 190)) continue;
    const q = posAt(p.s, p.side * p.lat), bob = p.v ? Math.abs(Math.sin(t * 5.5 * Math.abs(p.v) * 0.8 + p.ph)) * 0.05 : 0;
    _po.position.set(q.x, 0.15 + bob, q.z); _po.rotation.set(0, Math.atan2(q.tx * (p.v < 0 ? -1 : 1), q.tz * (p.v < 0 ? -1 : 1)), p.v ? Math.sin(t * 4.4 + p.ph) * 0.03 : 0); _po.scale.setScalar(p.k); _po.updateMatrix();
    SC.bodies.setMatrixAt(i, _po.matrix); SC.bodies.setColorAt(i, p.coat); SC.walk.setXYZ(i, t * 4.4 * Math.abs(p.v) + p.ph, p.v ? 0.5 : 0, p.ph / TAU); i++;
    if (rain && p.umbrella) { SC.umbrellas.setMatrixAt(u, _po.matrix); SC.umbrellas.setColorAt(u, p.shade); u++; }
  }
  SC.walk.needsUpdate = true;
  for (const [m, n] of [[SC.bodies, i], [SC.umbrellas, u]]) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  for (const tr of SC.trains) {
    tr.s = (tr.s + tr.v * dt) % W.L;
    tr.cars.forEach((g, k) => { const q = posAt(tr.s - k * 11, 10.4); g.position.set(q.x, 23.1, q.z); g.rotation.y = Math.atan2(q.tx, q.tz); g.visible = near(tr.s, 200, 700) && (!W.map.landmarks || placeZone(tr.s).city === 'tokyo') && !goldenGate((tr.s - k * 11 + W.L) % W.L); });
  }
  for (const b of SC.blimps) { b.s = (b.s + 5 * dt) % W.L; const q = posAt(b.s, Math.sin(b.s * 0.008) * 14); b.g.position.set(q.x, b.y + Math.sin(t * 0.4 + b.y) * 1.2, q.z); b.g.rotation.y = Math.atan2(q.tx, q.tz); }
  for (const l of SC.lights) { l.m.visible = (l.m.position.x - view.position.x) ** 2 + (l.m.position.z - view.position.z) ** 2 < 600 * 600; l.m.rotation.set(Math.sin(t * 0.37 + l.ph) * 0.55, 0, Math.cos(t * 0.29 + l.ph) * 0.55); }
  for (const k of SC.koi) {
    k.s = (k.s + 6.5 * dt) % W.L; k.m.visible = near(k.s, 60, 420); if (!k.m.visible) continue;
    const q = posAt(k.s, k.lat + Math.sin(t * 0.5 + k.ph) * 2.2); k.m.position.set(q.x, k.y + Math.sin(t * 0.9 + k.ph) * 0.8, q.z); k.m.rotation.y = Math.atan2(q.tx, q.tz) + Math.cos(t * 0.5 + k.ph) * 0.8; // weave side-on so the shape reads k.m.material.uniforms.uTime.value = t;
  }
  const pos = SC.drones.geometry.attributes.position, size = SC.drones.geometry.attributes.size;
  SC.droneSeeds.forEach((d, k) => {
    d.ds += d.v * dt; const rel = ((d.ds - ps) % 600 + 600) % 600 - 80, q = posAt(ps + rel, d.lat + Math.sin(t * 0.7 + d.ph) * 2);
    pos.setXYZ(k, q.x, d.y + Math.sin(t * 1.3 + d.ph) * 0.7, q.z); size.setX(k, Math.sin(t * 6 + d.ph * 3) > 0.2 ? 11 : 3);
  });
  pos.needsUpdate = size.needsUpdate = true;
  for (const v of SC.vents) if (near(v.s, 10, 90) && rnd() < dt * 5) { const q = posAt(v.s, v.lat); fx.emit(0, q.x, 0.2, q.z, rng(-0.3, 0.3), rng(0.8, 1.6), rng(-0.3, 0.3), rng(1.4, 2.4), 1.1, 0.7, 0.72, 0.78); }
}
