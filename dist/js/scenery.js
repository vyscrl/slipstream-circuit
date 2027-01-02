'use strict';
// ---------- street life and skyline: people, stalls, lanterns, monorail, blimps, searchlights, holograms ----------
const SC = { trains: [], blimps: [], lights: [], koi: [], vents: [] };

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
// clipped shrubs: leaf cards over a ball, lit by the ball's normal so they stay soft
function leafClusterGeometry() {
  const q = localRand(815), P = [], N = [], U = [], K = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 150; i++) {
    n.set(q() * 2 - 1, q() * 2 - 1, q() * 2 - 1).normalize();
    const depth = q(), lump = 1 + 0.34 * Math.sin(n.x * 6 + 1) * Math.sin(n.y * 5 - n.z * 7); // a clipped tree is never a true ball
    v.copy(n).multiplyScalar((0.24 + 0.27 * depth) * lump);
    const shade = (0.3 + 0.7 * depth) * (0.62 + 0.38 * n.y) * (0.75 + 0.5 * q()); // dark inside and underneath
    a.set(q() - 0.5, q() - 0.5, q() - 0.5).cross(n).normalize(); b.crossVectors(n, a).addScaledVector(n, q() - 0.5).normalize();
    const size = 0.09 + 0.06 * q();
    for (const [x, y] of corners) { P.push(v.x + (a.x * x + b.x * y) * size, v.y + (a.y * x + b.y * y) * size, v.z + (a.z * x + b.z * y) * size); N.push(n.x, n.y, n.z); U.push(x * 0.5 + 0.5, y * 0.5 + 0.5); K.push(shade, shade, shade); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  return g;
}
// a street vendor's cart in painted timber and steel: panelled counter, spoked wheels, trays of goods, a striped
// scalloped awning on four poles and a chalk price board. Local +z faces the road.
function stallGeometry() {
  const body = [], cols = [], cloth = [], clothCols = [];
  const add = (g, hex, list = body, c = cols) => { list.push(g); c.push(C(hex)); };
  const box = (hex, w, h, d, x, y, z) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
  box('#5a3a26', 2.3, 0.72, 0.62, 0, 0.66, 0.45);                                       // carcass
  for (let i = -3; i <= 3; i++) box(i & 1 ? '#7a5236' : '#6a452e', 0.3, 0.6, 0.03, i * 0.33, 0.66, 0.775); // tongue and groove
  for (const y of [0.34, 0.98]) box('#2c2018', 2.36, 0.07, 0.05, 0, y, 0.79);
  box('#a9adb0', 2.55, 0.06, 0.8, 0, 1.05, 0.48);                                       // steel top
  for (const u of [-0.85, 0.85]) {                                                       // wheels
    add(new THREE.TorusGeometry(0.27, 0.035, 5, 16).translate(u, 0.31, 0.82), '#17181a');
    for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.5, 0.025, 0.02).rotateZ(k * Math.PI / 4).translate(u, 0.31, 0.82), '#8a8c8e');
  }
  for (const u of [-1.14, 1.14]) for (const z of [0.16, 0.74]) box('#33373a', 0.045, 1.35, 0.045, u, 1.75, z);
  const goods = ['#c8822c', '#b0341c', '#d8b040', '#5a8a34'];
  for (let t = 0; t < 4; t++) {                                                          // trays
    const x = -0.9 + t * 0.6; box('#3a3c3e', 0.5, 0.07, 0.42, x, 1.11, 0.5);
    for (let i = 0; i < 6; i++) add(new THREE.OctahedronGeometry(0.075).rotateY(i).translate(x - 0.15 + (i % 3) * 0.15, 1.18, 0.41 + (i / 3 | 0) * 0.17), goods[t]);
  }
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 10).translate(0.98, 1.25, 0.22), '#c4c8cc'); // urn
  for (let i = 0; i < 9; i++) {                                                          // awning stripes, white takes the tint
    const x = -1.2 + i * 0.3, hex = i & 1 ? '#f2ead8' : '#ffffff', list = i & 1 ? body : cloth, c = i & 1 ? cols : clothCols;
    add(new THREE.BoxGeometry(0.3, 0.035, 1.12).rotateX(0.27).translate(x, 2.5, 0.5), hex, list, c);
    add(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 8, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 2.34, 1.04), hex, list, c);
  }
  return { body: mergeGeos(body, cols), cloth: mergeGeos(cloth, clothCols) };
}

const leafClusterTexture = () => canvasTex(512, 512, (x, w, h) => {
  const q = localRand(816);
  x.clearRect(0, 0, w, h);
  x.scale(4, 4);
  for (let i = 0; i < 46; i++) {
    const l = 95 + q() * 160 | 0;
    x.fillStyle = `rgb(${l * 0.86 | 0},${l},${l * 0.72 | 0})`;
    x.beginPath(); x.ellipse(18 + q() * 92, 18 + q() * 92, 15, 6.5, q() * TAU, 0, TAU); x.fill();
  }
}, { repeat: false, aniso: 4 });

function buildScenery(scene) {
  if (W.map.passo) return;
  const b = kitBuilder(scene), r = localRand(91177), R = (a, c) => a + (c - a) * r(), pick = a => a[(r() * a.length) | 0];
  const std = o => new THREE.MeshStandardMaterial(o), basic = o => new THREE.MeshBasicMaterial(o), lit = (x, y, z) => basic({ color: new THREE.Color(x, y, z) });
  const box = new THREE.BoxGeometry(1, 1, 1), plane = new THREE.PlaneGeometry(1, 1);
  const dark = std({ color: C(0x1b1f24), roughness: 0.42, metalness: 0.8, normalMap: photoTex('metal', 'nor', 2), normalScale: new THREE.Vector2(0.25, 0.25) });
  b.def('post', box, dark, { fx: true });
  b.def('wood', box, weathered(std({ color: C(0x6a4a32), roughness: 0.75 }), 'plaster', { scale: 0.8, strength: 1.2 }), { fx: true });
  b.def('glowStrip', box, lit(3.2, 1.9, 0.8), { fx: true });
  const ad = canvasTex(512, 768, (x) => {
    const w = 256, h = 384; x.scale(2, 2);
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0f1624'); g.addColorStop(0.55, '#1d2d44'); g.addColorStop(1, '#0c1018');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const glow = x.createRadialGradient(w * 0.5, h * 0.42, 8, w * 0.5, h * 0.42, 118);
    glow.addColorStop(0, 'rgba(235,140,70,0.62)'); glow.addColorStop(0.5, 'rgba(90,150,210,0.22)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = glow; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 3; x.strokeRect(14, 14, w - 28, h - 28);
    x.fillStyle = '#f4f0e8'; x.textAlign = 'center';
    x.font = '800 18px ui-sans-serif, system-ui, sans-serif'; x.fillText('METRO ARTS SERIES', w / 2, 54);
    x.fillStyle = '#e69f56'; x.fillRect(68, 68, w - 136, 3);
    x.fillStyle = '#ffffff'; x.font = '900 44px "Avenir Next", sans-serif'; x.fillText('NIGHT', w / 2, 238); x.fillText('DRIVE', w / 2, 286);
    x.fillStyle = 'rgba(220,230,242,0.82)'; x.font = '600 16px ui-sans-serif, system-ui, sans-serif'; x.fillText('GALLERY 14  ·  OPEN LATE', w / 2, 336);
  }, { repeat: false, aniso: 8 });
  // two faces back to back, so the lettering reads from either side
  b.def('poster', mergeSurfUV([plane.clone(), plane.clone().rotateY(Math.PI)]), basic({ map: ad, color: new THREE.Color(1.25, 1.25, 1.25) }), { fx: true });
  b.def('pot', mergeSurf([new THREE.CylinderGeometry(0.5, 0.38, 0.9, 12), new THREE.CylinderGeometry(0.55, 0.52, 0.12, 12).translate(0, 0.44, 0)]), photoMat('concrete', { color: C(0x7c7870), roughness: 0.88 }), { fx: true });
  b.def('leaves', leafClusterGeometry(), std({ map: leafClusterTexture(), vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.82, emissive: 0x0b1208 }), { fx: true });
  b.def('hydrant', mergeSurf([
    cylY(0.18, 0.21, 0.08, 0, 0.04, 0, 12),
    cylY(0.125, 0.145, 0.52, 0, 0.34, 0, 12),
    cylY(0.16, 0.155, 0.06, 0, 0.61, 0, 12),
    new THREE.SphereGeometry(0.135, 12, 8).scale(1, 0.72, 1).translate(0, 0.66, 0),
    cylY(0.04, 0.04, 0.08, 0, 0.76, 0, 6),
    cylZ(0.058, 0.058, 0.42, 0, 0.42, 0, 8),
    cylZ(0.042, 0.042, 0.22, 0, 0.38, 0, 8).rotateY(Math.PI / 2),
  ]), std({ color: C(0xb4241a), roughness: 0.36, metalness: 0.45, normalMap: photoTex('metal', 'nor', 2), normalScale: new THREE.Vector2(0.18, 0.18) }), { fx: true });
  b.def('bin', mergeSurf([
    new THREE.CylinderGeometry(0.28, 0.24, 0.82, 12),
    new THREE.TorusGeometry(0.275, 0.025, 6, 12).rotateX(Math.PI / 2).translate(0, 0.41, 0),
    new THREE.CylinderGeometry(0.22, 0.29, 0.14, 12).translate(0, 0.48, 0),
  ]), std({ color: C(0x233830), roughness: 0.46, metalness: 0.55 }), { fx: true });
  const chochinTex = (hi, mid, rim) => canvasTex(256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rim); g.addColorStop(0.14, mid); g.addColorStop(0.5, hi); g.addColorStop(0.86, mid); g.addColorStop(1, rim);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(18,12,8,0.42)';
    for (let y = 36; y < h - 28; y += 28) x.fillRect(0, y, w, 4);
    x.fillStyle = 'rgba(20,16,12,0.88)'; x.fillRect(0, 0, w, 24); x.fillRect(0, h - 24, w, 24);
  }, { repeat: false, aniso: 4 });
  const lantern = new THREE.SphereGeometry(0.5, 10, 7).scale(1, 1.25, 1);
  b.def('lampRed', lantern, basic({ map: chochinTex('#ff9c5e', '#d64528', '#2a0e0a'), color: new THREE.Color(2.4, 2.0, 1.8) }));
  b.def('lampGold', lantern, basic({ map: chochinTex('#fff0b8', '#d99834', '#2a1c0a'), color: new THREE.Color(2.6, 2.3, 1.9) }));
  b.def('string', tube([[-13.4, 0, 0], [-7, -0.8, 0], [0, -1.1, 0], [7, -0.8, 0], [13.4, 0, 0]], 0.018, 20), std({ color: C(0x0a0a0b), roughness: 0.8 }), { fx: true });
  b.def('rail', box, std({ color: C(0x3a4048), roughness: 0.4, metalness: 0.8 }));
  b.def('railLight', box, lit(0.3, 2.4, 3.4));

  const stall = stallGeometry();
  b.def('stall', stall.body, weathered(std({ vertexColors: true, roughness: 0.62, metalness: 0.2 }), 'metal', { scale: 0.9, strength: 0.9, bump: 0.5 }), { fx: true, recv: true });
  b.def('stallCloth', stall.cloth, weathered(std({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), 'plaster', { scale: 0.7, strength: 0.6 }), { fx: true });
  const board = canvasTex(512, 256, (x) => {
    const w = 256, h = 128; x.scale(2, 2);
    x.fillStyle = '#181c1a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6a4a2c'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8);
    x.fillStyle = '#f2e8d4'; x.textBaseline = 'middle'; x.font = 'bold 22px sans-serif';
    [['COFFEE', '3.00'], ['PRETZEL', '4.50'], ['HOT DOG', '6.00'], ['LEMONADE', '3.50']].forEach(([n, p], j) => { x.textAlign = 'left'; x.fillText(n, 20, 26 + j * 26); x.textAlign = 'right'; x.fillText(p, w - 20, 26 + j * 26); });
  }, { repeat: false, aniso: 8 });
  b.def('board', plane, std({ map: board, roughness: 0.8, emissive: 0xffffff, emissiveMap: board, emissiveIntensity: 0.35 }), { fx: true });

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
        put('stall', 0, 0.15, 0, 1, 1, 1); put('stallCloth', 0, 0.15, 0, 1, 1, 1, pick(colors));
        put('board', 1.72, 1.0, 0.75, 0.8, 0.72, 1, null, -0.25); put('post', 1.72, 0.4, 0.73, 0.06, 0.55, 0.06);
        put('glowStrip', 0, 2.5, 0.45, 2.0, 0.035, 0.05); put('lampGold', 0, 2.2, 0.5, 0.2, 0.2, 0.2);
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
    if (goldenGate(ss) || (W.map.city && !['tokyo', 'hongkong'].includes(W.map.city))) continue;
    const p = at(ss, 0), y = 9.6 + (k % 2) * 0.6, key = k % 2 ? 'lampGold' : 'lampRed';
    b.put(s, 'string', p.x, y, p.z, p.a, 1, 1, 1);
    for (let u = -10.5; u <= 10.6; u += 2.1) { const t = 1 - (u / 13.4) ** 2; b.put(s, key, p.x + p.tz * u, y - 1.1 * t - 0.36, p.z - p.tx * u, p.a, 0.48, 0.48, 0.48); }
  }
  // monorail over the left-hand facades: Tokyo only (elsewhere it was a bright dashed bar across the sky)
  const monorail = W.map.theme === 'tokyo';
  for (let s = 0; monorail && s < W.L - 4; s += 9) {
    if (goldenGate(s, 5)) continue;
    const p = at(s + 4.5, 10.4); b.put(s, 'rail', p.x, 21.6, p.z, p.a, 1.0, 0.7, 9.4); b.put(s, 'railLight', p.x, 21.2, p.z, p.a, 0.07, 0.05, 2.4);
  }
  for (let s = 20; monorail && s < W.L; s += 45) { if (goldenGate(s)) continue; const p = at(s, 12.95), m = at(s, 11.7); b.put(s, 'rail', p.x, 11, p.z, p.a, 0.5, 22, 0.5); b.put(s, 'rail', m.x, 21.2, m.z, m.a, 2.8, 0.45, 0.6); colliderAdd({ kind: 'circle', x: p.x, z: p.z, r: 0.35 }); }
  b.finish();
  CY.neon.b.push(b.mat('railLight'));

  // ---------- moving things ----------
  buildPedestrians(scene);

  // monorail trains: sculpted aerodynamic shells with segmented lit windows, bogie skirts and roof AC pods
  const shell = std({ color: C(0xcbd1da), roughness: 0.28, metalness: 0.72, envMapIntensity: 1.5 });
  const trainDark = std({ color: C(0x1e242c), roughness: 0.5, metalness: 0.6 });
  const glass = lit(1.75, 1.62, 1.32), stripe = lit(0.24, 1.85, 2.45);
  const carGeo = mergeSurf([
    rbox(2.06, 1.78, 10.2, 0, 0.12, 0),
    rbox(1.94, 0.62, 10.45, 0, -0.82, 0), // straddle skirt over rail
    rbox(1.38, 0.24, 2.6, 0, 1.08, -2.1),  // AC unit 1
    rbox(1.38, 0.24, 2.6, 0, 1.08, 2.1),   // AC unit 2
  ]);
  for (let t = 0; monorail && t < 4; t++) {
    const cars = [0, 1, 2, 3].map(ci => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(carGeo, shell));
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.66, 9.2), glass); band.position.y = 0.28; g.add(band);
      for (let wz = -3.8; wz <= 3.8; wz += 1.9) { const mull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 0.18), trainDark); mull.position.set(0, 0.28, wz); g.add(mull); }
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.09, 0.1, 10.1), stripe); trim.position.y = -0.34; g.add(trim);
      if (ci === 0) { const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.0, 1.55, 12).rotateX(Math.PI / 2).scale(1.0, 0.9, 1.0), shell); nose.position.set(0, 0.05, 5.45); g.add(nose); const head = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.08), lit(2.6, 2.5, 2.2)); head.position.set(0, -0.15, 6.2); g.add(head); }
      scene.add(g); return g;
    });
    SC.trains.push({ cars, s: W.L * t / 4, v: t % 2 ? 24 : 31 });
  }
  // airships with sculpted teardrop envelopes, swept fins, nacelles and curved side banners
  const blimpPts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20, z = (t - 0.5) * 28;
    const u = t < 0.58 ? t / 0.58 : 1 - (t - 0.58) / 0.42;
    const r = Math.max(0.02, 4.9 * Math.sin(Math.pow(Math.max(0, Math.min(1, u)), 0.76) * Math.PI * 0.5));
    blimpPts.push(new THREE.Vector2(r, z));
  }
  const blimpGeo = new THREE.LatheGeometry(blimpPts, 28).rotateX(Math.PI / 2);
  const blimpTex = canvasTex(512, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c8cfd6'); g.addColorStop(0.55, '#9ea7b2'); g.addColorStop(1, '#68717c');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(30,36,44,0.22)'; x.lineWidth = 1.5;
    for (let u = 0; u < w; u += w / 16) { x.beginPath(); x.moveTo(u, 0); x.lineTo(u, h); x.stroke(); }
    for (let v = 0; v < h; v += h / 6) { x.beginPath(); x.moveTo(0, v); x.lineTo(w, v); x.stroke(); }
  }, { repeat: false });
  const hull = std({ map: blimpTex, color: C(0xd0d6dd), roughness: 0.42, metalness: 0.28, envMapIntensity: 1.25 });
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(5.6, 0); finShape.lineTo(4.0, 3.6); finShape.lineTo(0.8, 3.1); finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.22, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.11, 0, 0);
  const gondolaGeo = mergeSurf([
    new THREE.BoxGeometry(1.9, 1.15, 5.4).translate(0, 0, 0),
    new THREE.CylinderGeometry(0.95, 0.95, 1.15, 12).scale(1, 1, 0.72).translate(0, 0, 2.7),
    new THREE.CylinderGeometry(0.95, 0.95, 1.15, 12).scale(0.85, 1, 0.7).translate(0, 0, -2.7),
  ]);
  const nacelleGeo = new THREE.CylinderGeometry(0.32, 0.38, 1.8, 10).rotateX(Math.PI / 2);
  for (let k = 0; k < 4 && !W.map.landmarks; k++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(blimpGeo, hull));
    const tex = advertTexture(k % 2);
    for (const sg of [-1, 1]) {
      const arc = new THREE.CylinderGeometry(5.02, 5.02, 13.5, 18, 1, true, sg * Math.PI * 0.5 - 0.52, 1.04).rotateX(Math.PI / 2);
      const s = new THREE.Mesh(arc, basic({ map: tex, color: new THREE.Color(1.15, 1.15, 1.15), side: THREE.DoubleSide }));
      g.add(s);
      const finH = new THREE.Mesh(finGeo, hull); finH.position.set(sg * 2.1, 0, -10.8); finH.rotation.z = -sg * Math.PI / 2; g.add(finH);
      const nac = new THREE.Mesh(nacelleGeo, trainDark); nac.position.set(sg * 1.45, -5.0, -0.8); g.add(nac);
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), sg < 0 ? lit(4.5, 0.3, 0.2) : lit(0.2, 4.2, 0.5));
      nav.position.set(sg * 5.6, 0, -10.2); g.add(nav);
    }
    for (const sy of [-1, 1]) {
      const finV = new THREE.Mesh(finGeo, hull); finV.position.set(0, sy * 2.1, -10.8); if (sy < 0) finV.rotation.z = Math.PI; g.add(finV);
    }
    const tailLed = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), lit(4.2, 4.0, 3.6)); tailLed.position.set(0, 0, -14.1); g.add(tailLed);
    const gondola = new THREE.Mesh(gondolaGeo, trainDark); gondola.position.y = -5.15; g.add(gondola);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.44, 4.6), glass); cabGlass.position.set(0, -4.98, 0.6); g.add(cabGlass);
    scene.add(g); SC.blimps.push({ g, s: W.L * (k + 0.15) / 4, y: 46 + k * 4 });
  }
  if (SC.blimps.length && typeof loadPropModels === 'function') {
    loadPropModels(p => {
      const a = p.airship; if (!a) return;
      for (const b of SC.blimps) {
        b.g.clear();
        const m = new THREE.Mesh(a.geo, a.mat);
        m.scale.setScalar(1.05);
        b.g.add(m);
        b.g.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), lit(4.5, 0.3, 0.2))).position.set(-4.5, 0, -10.5);
        b.g.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), lit(0.2, 4.2, 0.5))).position.set(4.5, 0, -10.5);
        b.g.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), lit(4.2, 4.0, 3.6))).position.set(0, 0, -14.2);
      }
    });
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
  for (let s = 45; s < W.L; s += R(55, 110)) SC.vents.push({ s, lat: (r() < 0.5 ? -1 : 1) * R(7.9, 9.2) });
}

function updateScenery(dt, view, ps) {
  const t = CY.time, near = (s, back, ahead) => { const d = wrapS(s - ps); return d > -back && d < ahead; };
  updatePedestrians(dt, view, ps);
  for (const tr of SC.trains) {
    tr.s = (tr.s + tr.v * dt) % W.L;
    tr.cars.forEach((g, k) => { const q = posAt(tr.s - k * 11, 10.4); g.position.set(q.x, 23.1, q.z); g.rotation.y = Math.atan2(q.tx, q.tz); g.visible = near(tr.s, 200, 700) && !goldenGate((tr.s - k * 11 + W.L) % W.L); });
  }
  for (const b of SC.blimps) { b.s = (b.s + 5 * dt) % W.L; const q = posAt(b.s, Math.sin(b.s * 0.008) * 14); b.g.position.set(q.x, b.y + Math.sin(t * 0.4 + b.y) * 1.2, q.z); b.g.rotation.y = Math.atan2(q.tx, q.tz); }
  for (const l of SC.lights) { l.m.visible = (l.m.position.x - view.position.x) ** 2 + (l.m.position.z - view.position.z) ** 2 < 600 * 600; l.m.rotation.set(Math.sin(t * 0.37 + l.ph) * 0.55, 0, Math.cos(t * 0.29 + l.ph) * 0.55); }
  for (const k of SC.koi) {
    k.s = (k.s + 6.5 * dt) % W.L; k.m.visible = near(k.s, 60, 420); if (!k.m.visible) continue;
    const q = posAt(k.s, k.lat + Math.sin(t * 0.5 + k.ph) * 2.2); k.m.position.set(q.x, k.y + Math.sin(t * 0.9 + k.ph) * 0.8, q.z); k.m.rotation.y = Math.atan2(q.tx, q.tz) + Math.cos(t * 0.5 + k.ph) * 0.8; // weave side-on so the shape reads k.m.material.uniforms.uTime.value = t;
  }
  for (const v of SC.vents) if (near(v.s, 10, 90) && rnd() < dt * 5) { const q = posAt(v.s, v.lat); fx.emit(0, q.x, 0.2, q.z, rng(-0.3, 0.3), rng(0.8, 1.6), rng(-0.3, 0.3), rng(1.4, 2.4), 1.1, 0.7, 0.72, 0.78); }
}
