'use strict';
// ---------- street trees: leaf-card canopies and feathered palms, instanced per block, swaying in the wind ----------
const TREE_U = { uTime: { value: 0 }, uUp: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Color() }, uNight: { value: 0 } };
const TREES = { blocks: [], park: [], petals: null };

function leafTex(kind) {
  return canvasTex(256, 256, x => {
    const r = localRand(kind.length * 977 + 13), base = { plane: [92, 34, 30], deep: [118, 38, 24], lime: [78, 46, 34], sakura: [338, 62, 80], jacaranda: [262, 42, 62], maple: [24, 66, 42] }[kind];
    x.strokeStyle = 'rgba(52,36,24,.9)'; x.lineWidth = 3;
    for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(128, 128); x.quadraticCurveTo(128 + (r() - 0.5) * 90, 128 + (r() - 0.5) * 90, 128 + Math.cos(i) * 96, 128 + Math.sin(i) * 96); x.stroke(); }
    const bloom = kind === 'sakura' || kind === 'jacaranda';
    for (let i = 0; i < (bloom ? 210 : 130); i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 108, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d;
      const hue = base[0] + (r() - 0.5) * (bloom ? 16 : 26), sat = base[1] + (r() - 0.5) * 14, lum = base[2] + (r() - 0.5) * (bloom ? 18 : 20) - (py - 128) * 0.05;
      x.save(); x.translate(px, py); x.rotate(r() * TAU); x.fillStyle = `hsl(${hue},${sat}%,${lum}%)`;
      if (bloom) { for (let p = 0; p < 5; p++) { x.rotate(TAU / 5); x.beginPath(); x.ellipse(0, -5.5, 3.6, 6, 0, 0, TAU); x.fill(); } x.fillStyle = `hsl(${hue - 20},70%,55%)`; x.beginPath(); x.arc(0, 0, 2, 0, TAU); x.fill(); }
      else {
        const len = 12 + r() * 9, wid = len * (0.36 + r() * 0.12);
        x.beginPath(); x.moveTo(-len, 0); x.quadraticCurveTo(-len * 0.2, -wid * 1.5, len, 0); x.quadraticCurveTo(-len * 0.2, wid * 1.5, -len, 0); x.fill();
        x.strokeStyle = `hsl(${hue},${sat}%,${lum + 13}%)`; x.lineWidth = 1; x.beginPath(); x.moveTo(-len, 0); x.lineTo(len * 0.8, 0); x.stroke();
      }
      x.restore();
    }
  }, { repeat: false, aniso: 4 });
}
function frondTex() {
  return canvasTex(512, 160, x => {
    const r = localRand(4040);
    for (let i = 0; i < 74; i++) {
      const t = i / 74, px = 8 + t * 490, len = 76 * Math.sin(Math.PI * (0.1 + t * 0.86));
      for (const sg of [-1, 1]) {
        x.fillStyle = `hsl(${96 + r() * 22},${40 + r() * 16}%,${22 + r() * 16}%)`;
        x.beginPath(); x.moveTo(px - 4, 80); x.quadraticCurveTo(px + 20, 80 + sg * len * 0.6, px + 34 + r() * 14, 80 + sg * len); x.quadraticCurveTo(px + 10, 80 + sg * len * 0.45, px + 5, 80); x.fill();
      }
    }
    x.strokeStyle = '#6d6a30'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, 80); x.lineTo(500, 80); x.stroke();
  }, { repeat: false, aniso: 8 });
}
function barkTex(palm) {
  return canvasTex(128, 256, (x, w, h) => {
    const r = localRand(palm ? 7 : 8);
    x.fillStyle = palm ? '#7b6449' : '#5a4a3c'; x.fillRect(0, 0, w, h);
    if (palm) for (let y = 0; y < h; y += 13) { x.fillStyle = 'rgba(35,22,12,.55)'; x.fillRect(0, y + r() * 3, w, 3); x.fillStyle = 'rgba(210,180,130,.25)'; x.fillRect(0, y + 4, w, 3); }
    for (let i = 0; i < 700; i++) { x.fillStyle = r() < 0.55 ? 'rgba(24,17,12,.4)' : 'rgba(180,165,145,.22)'; x.fillRect(r() * w, r() * h, 1 + r() * 3, 4 + r() * (palm ? 8 : 26)); }
    if (!palm) for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(160,160,130,.35)'; x.beginPath(); x.ellipse(r() * w, r() * h, 4 + r() * 9, 6 + r() * 16, 0, 0, TAU); x.fill(); }
  });
}

// buffer helpers: everything carries position, normal, uv and colour
function geoFrom(P, N, U, Cc) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  return g;
}
function limb(out, a, b, ra, rb, sides = 7) {
  const [P, N, U, Cc] = out, d = b.clone().sub(a).normalize(), s = new THREE.Vector3(1, 0, 0).cross(d).lengthSq() < 0.01 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const u = s.clone().cross(d).normalize(), v = d.clone().cross(u), len = a.distanceTo(b);
  const ring = (c, rad, i) => { const t = i / sides * TAU, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); return [c.clone().addScaledVector(n, rad), n, i / sides]; };
  for (let i = 0; i < sides; i++) {
    const q = [ring(a, ra, i), ring(a, ra, i + 1), ring(b, rb, i + 1), ring(b, rb, i)];
    for (const k of [0, 1, 2, 0, 2, 3]) { const [p, n, uu] = q[k]; P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(uu, k >= 2 ? len / 3 : 0); Cc.push(1, 1, 1); }
  }
}

function broadleaf(seed, spec, far) {
  const r = localRand(seed), wood = [[], [], [], []], leaf = [[], [], [], []];
  const fork = V3((r() - 0.5) * 0.3, spec.fork, (r() - 0.5) * 0.3);
  limb(wood, V3(0, 0, 0), V3(0, 0.35, 0), 0.34, 0.2); // root flare
  limb(wood, V3(0, 0.35, 0), fork, 0.2, 0.15);
  const clumps = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + r() * 0.6, out = (i === 6 ? 0.2 : 0.55 + r() * 0.45) * spec.rx;
    const end = V3(Math.cos(a) * out, spec.cy + (r() - 0.4) * spec.ry * 1.1 + (i === 6 ? spec.ry * 0.7 : 0), Math.sin(a) * out);
    const mid = fork.clone().lerp(end, 0.5).add(V3(0, 0.35, 0));
    if (far) limb(wood, fork, end, 0.1, 0.03, 3); else { limb(wood, fork, mid, 0.11, 0.07, 5); limb(wood, mid, end, 0.07, 0.025, 4); }
    clumps.push(end);
  }
  const centre = V3(0, spec.cy, 0), q = new THREE.Quaternion(), e = new THREE.Euler(), corner = [V3(-1, -1, 0), V3(1, -1, 0), V3(1, 1, 0), V3(-1, 1, 0)], uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const cards = Math.round(spec.cards * (far ? 0.34 : 1)), grow = far ? 1.6 : 1;
  for (const c of clumps) for (let k = 0; k < cards; k++) {
    const dir = V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), at = c.clone().addScaledVector(dir, Math.cbrt(r()) * spec.clump);
    const n = at.clone().sub(centre); n.y += spec.ry * 0.45; n.normalize();
    const size = spec.size * grow * (0.75 + r() * 0.55), warm = (r() - 0.5) * 0.22;
    q.setFromEuler(e.set((r() - 0.5) * 2.2, r() * TAU, (r() - 0.5) * 2.2));
    // shaded toward the heart and underside of the crown
    const out = clamp(at.clone().sub(centre).length() / spec.rx, 0, 1), up = clamp((at.y - spec.cy) / spec.ry * 0.5 + 0.55, 0, 1), ao = 0.32 + 0.68 * out * 0.5 + 0.34 * up;
    const vs = corner.map(v => v.clone().multiplyScalar(size / 2).applyQuaternion(q).add(at));
    for (const i of [0, 1, 2, 0, 2, 3]) { const p = vs[i]; leaf[0].push(p.x, p.y, p.z); leaf[1].push(n.x, n.y, n.z); leaf[2].push(...uvs[i]); leaf[3].push(ao * (1 + warm), ao, ao * (1 - warm)); }
  }
  return [{ geo: geoFrom(...wood), mat: 'bark' }, { geo: geoFrom(...leaf), mat: spec.leaf }];
}

function palmTree(seed, spec, far) {
  const r = localRand(seed), wood = [[], [], [], []], leaf = [[], [], [], []];
  const H = 8.4 + r() * 1.6, lean = 0.8 + r() * 0.8, trunkAt = t => V3(t * t * lean, t * H, 0);
  const stem = far ? 4 : 9;
  for (let i = 0; i < stem; i++) limb(wood, trunkAt(i / stem), trunkAt((i + 1) / stem), 0.26 - 0.1 * (i / stem) + 0.025, 0.26 - 0.1 * ((i + 1) / stem), far ? 5 : 9);
  const top = trunkAt(1);
  limb(wood, top, top.clone().add(V3(0, 0.7, 0)), 0.3, 0.09, 8);
  for (let f = 0; f < 17; f++) {
    const a = f * 2.4 + r() * 0.3, lift = f < 5 ? 0.95 : f < 12 ? 0.4 : -0.12, len = 3.4 + r() * 1.2, seg = far ? 3 : 7, pts = [];
    const dir = V3(Math.cos(a), 0, Math.sin(a)), side = V3(-dir.z, 0, dir.x);
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, p = top.clone().add(V3(0, 0.45, 0)).addScaledVector(dir, len * t * (1 - 0.12 * t));
      p.y += len * (lift * t - (0.55 + (f >= 12 ? 0.25 : 0)) * t * t);
      pts.push(p);
    }
    const shade = f < 5 ? 1.15 : f < 12 ? 0.95 : 0.7;
    for (let k = 0; k < seg; k++) for (const sg of [-1, 1]) {
      // two halves folded along the spine, so fronds catch light like a shallow V
      const edge = (i) => pts[i].clone().addScaledVector(side, sg * 0.66).add(V3(0, -0.22, 0));
      const quad = [[pts[k], k / seg, 0.5], [pts[k + 1], (k + 1) / seg, 0.5], [edge(k + 1), (k + 1) / seg, sg > 0 ? 1 : 0], [edge(k), k / seg, sg > 0 ? 1 : 0]];
      const n = V3(0, 1, 0).addScaledVector(side, sg * 0.45).addScaledVector(dir, 0.35).normalize();
      for (const i of [0, 1, 2, 0, 2, 3]) { const [p, u, v] = quad[i]; leaf[0].push(p.x, p.y, p.z); leaf[1].push(n.x, n.y, n.z); leaf[2].push(u, v); leaf[3].push(shade, shade, shade); }
    }
  }
  return [{ geo: geoFrom(...wood), mat: 'palmbark' }, { geo: geoFrom(...leaf), mat: 'frond' }];
}

const TREE_KINDS = {
  plane: (s, far) => broadleaf(s, { leaf: 'plane', fork: 3.1, cy: 5.7, rx: 2.3, ry: 1.7, clump: 1.05, cards: 30, size: 1.0 }),
  lime: (s, far) => broadleaf(s, { leaf: 'lime', fork: 2.6, cy: 4.9, rx: 1.6, ry: 1.9, clump: 0.95, cards: 24, size: 0.9 }),
  deep: (s, far) => broadleaf(s, { leaf: 'deep', fork: 2.9, cy: 5.2, rx: 2.6, ry: 1.3, clump: 1.0, cards: 28, size: 1.05 }),
  maple: (s, far) => broadleaf(s, { leaf: 'maple', fork: 2.6, cy: 4.8, rx: 1.9, ry: 1.5, clump: 0.95, cards: 24, size: 0.9 }),
  sakura: (s, far) => broadleaf(s, { leaf: 'sakura', fork: 2.3, cy: 4.6, rx: 2.5, ry: 1.25, clump: 1.0, cards: 30, size: 0.92 }),
  jacaranda: (s, far) => broadleaf(s, { leaf: 'jacaranda', fork: 3.0, cy: 5.4, rx: 2.4, ry: 1.4, clump: 1.0, cards: 28, size: 0.98 }),
  palm: (s, far) => palmTree(s, null, far),
};
// what grows where: [species, share], and the spacing along the kerb
const CITY_TREES = {
  rio: { mix: ['palm', 'palm', 'deep'], gap: 19 }, miami: { mix: ['palm'], gap: 17 }, dubai: { mix: ['palm'], gap: 22 },
  tokyo: { mix: ['sakura', 'sakura', 'lime'], gap: 21 }, nyc: { mix: ['plane', 'lime', 'maple'], gap: 24 }, sf: { mix: ['lime', 'plane', 'palm'], gap: 25 },
  london: { mix: ['plane', 'plane', 'maple'], gap: 21 }, paris: { mix: ['plane'], gap: 16 }, hongkong: { mix: ['deep', 'lime'], gap: 30 },
  sydney: { mix: ['jacaranda', 'deep', 'palm'], gap: 22 }, rain: { mix: ['lime', 'deep'], gap: 27 },
};

function foliageMaterials() {
  const bark = t => new THREE.MeshStandardMaterial({ map: barkTex(t), vertexColors: true, roughness: 0.93, envMapIntensity: 0.2 });
  const M = { bark: bark(false), palmbark: bark(true) };
  for (const k of ['plane', 'deep', 'lime', 'sakura', 'jacaranda', 'maple', 'frond']) {
    const map = k === 'frond' ? frondTex() : leafTex(k);
    M[k] = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.72, envMapIntensity: 0.25 });
    M[k].userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.42, side: THREE.DoubleSide });
  }
  for (const [name, m] of Object.entries(M)) {
    const leafy = !name.endsWith('bark');
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, TREE_U);
      sh.vertexShader = 'uniform float uTime; varying float vHigh;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vHigh = position.y;
      float gust = uTime * 1.25 + instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.17;
      float bend = max(position.y - 2.5, 0.0) * 0.018;
      transformed.x += sin(gust) * bend ${leafy ? '+ sin(uTime * 4.1 + position.x * 3.0 + position.z * 2.0) * 0.022' : ''};
      transformed.z += cos(gust * 0.8) * bend * 0.6;`);
      if (leafy) sh.fragmentShader = 'uniform float uUp, uNight; uniform vec3 uSunDir, uSun; varying float vHigh;\n' + sh.fragmentShader
        // mipmaps average the alpha away, so a distant crown would thin to bare twigs
        .replace('#include <alphatest_fragment>', 'vec2 texel = vUv * 256.0; float lod = max(0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))), 0.0);\n diffuseColor.a *= 1.0 + lod * 0.22;\n#include <alphatest_fragment>')
        // both faces of a leaf card share the crown's outward normal
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
        // street lamps warm the underside of the crown at night
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.46) * uUp * (1.0 - smoothstep(3.0, 7.5, vHigh));\n float through = pow(max(dot(-normalize(vViewPosition), normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz)), 0.0), 3.0);\n totalEmissiveRadiance += diffuseColor.rgb * uSun * (0.12 + 0.75 * through) * (1.0 - uNight);');
    };
    m.extensions = { derivatives: true };
    m.customProgramCacheKey = () => 'tree-' + leafy;
  }
  return M;
}

// spots: {x, z, a, k, kind, tint}. One instanced draw per species, part, detail level and 130 m block
const BLOCK = 130;
function plantTrees(scene, spots) {
  const M = foliageMaterials(), protos = {}, blocks = new Map(), dm = new THREE.Object3D(), tint = new THREE.Color();
  const sky = W.sky && W.sky.mat.uniforms; if (sky) { TREE_U.uSunDir = sky.uSunDir; TREE_U.uSun = sky.uSun; TREE_U.uNight = sky.uNight; }
  for (const s of spots) {
    const key = `${Math.floor(s.x / BLOCK)},${Math.floor(s.z / BLOCK)}`;
    let b = blocks.get(key); if (!b) blocks.set(key, b = {});
    const variant = s.kind + (s.v || 0);
    (b[variant] || (b[variant] = [])).push(s);
  }
  for (const [key, kinds] of blocks) {
    const [bx, bz] = key.split(',').map(Number), block = { x: (bx + 0.5) * BLOCK, z: (bz + 0.5) * BLOCK, near: [], far: [] };
    for (const [variant, list] of Object.entries(kinds)) for (const lod of ['near', 'far']) {
      const parts = protos[variant + lod] || (protos[variant + lod] = TREE_KINDS[list[0].kind](31 + variant.length * 17 + (list[0].v || 0) * 101, lod === 'far'));
      for (const part of parts) {
        const g = new THREE.BufferGeometry(); // shares the buffers; only the bounds differ per block
        for (const [n, a] of Object.entries(part.geo.attributes)) g.setAttribute(n, a);
        g.boundingSphere = new THREE.Sphere(V3(block.x, 6, block.z), 120);
        const mat = M[part.mat], m = new THREE.InstancedMesh(g, mat, list.length);
        list.forEach((s, i) => {
          dm.position.set(s.x, 0, s.z); dm.rotation.y = s.a; dm.scale.setScalar(s.k); dm.updateMatrix(); m.setMatrixAt(i, dm.matrix);
          m.setColorAt(i, part.mat.endsWith('bark') ? tint.setScalar(1) : tint.setRGB(s.tint, s.tint * (0.97 + (s.a % 0.06)), s.tint * 0.95));
        });
        if (lod === 'near') { m.castShadow = true; if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth; }
        m.receiveShadow = true;
        scene.add(m); block[lod].push(m);
      }
    }
    TREES.blocks.push(block);
  }
}

// iron grates in the pavement, littered with whatever the tree above drops
function buildPits(scene, spots) {
  const litter = { sakura: '#f2b8cc', jacaranda: '#a58ad8', maple: '#b8642a', plane: '#8d7a34', lime: '#7d8438', deep: '#55702c', palm: '#8a7a50' };
  const kinds = [...new Set(spots.map(s => s.kind))], dm = new THREE.Object3D(), quad = new THREE.PlaneGeometry(1.75, 1.75);
  quad.rotateX(-Math.PI / 2);
  for (const kind of kinds) {
    const list = spots.filter(s => s.kind === kind), map = canvasTex(256, 256, x => {
      const r = localRand(kind.length * 31 + 5);
      x.fillStyle = '#2b2119'; x.beginPath(); x.arc(128, 128, 44, 0, TAU); x.fill();
      x.strokeStyle = '#34322f'; x.lineWidth = 7;
      for (const rad of [52, 68, 84]) { x.beginPath(); x.arc(128, 128, rad, 0, TAU); x.stroke(); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; x.beginPath(); x.moveTo(128 + Math.cos(a) * 46, 128 + Math.sin(a) * 46); x.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); x.stroke(); }
      x.lineWidth = 9; x.strokeRect(30, 30, 196, 196);
      x.fillStyle = litter[kind];
      for (let i = 0; i < (kind === 'sakura' || kind === 'jacaranda' ? 520 : 150); i++) {
        const a = r() * TAU, d = Math.pow(r(), 0.7) * 122;
        x.globalAlpha = 0.45 + r() * 0.55; x.beginPath(); x.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2 + r() * 3.4, 1.4 + r() * 2, r() * TAU, 0, TAU); x.fill();
      }
      x.globalAlpha = 1;
    }, { repeat: false, aniso: 8 });
    const m = new THREE.InstancedMesh(quad, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.85, envMapIntensity: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), list.length);
    list.forEach((s, i) => { dm.position.set(s.x, 0.165, s.z); dm.rotation.y = s.yaw; dm.updateMatrix(); m.setMatrixAt(i, dm.matrix); });
    m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
}

// blossom and dry leaves drifting through the street
function buildPetals(scene, hex, size) {
  const n = 260, quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), r = localRand(61), seed = new Float32Array(n * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = r();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: TREE_U.uTime, uCol: { value: C(hex) }, uSize: { value: size } },
    vertexShader: `attribute vec4 seed; uniform float uTime, uSize; varying float vL;
    void main(){ vec3 box=vec3(36.0,7.0,36.0);
      vec3 drift=vec3(0.9+sin(uTime*0.7+seed.w*9.0)*0.8, -0.75-seed.w*0.5, cos(uTime*0.9+seed.w*13.0)*0.7);
      vec3 p=seed.xyz*box+vec3(0.9,-0.75-seed.w*0.5,0.0)*uTime+vec3(sin(uTime*1.3+seed.w*20.0),0.0,cos(uTime+seed.w*31.0))*0.8;
      vec3 c=vec3(mod(p.x-cameraPosition.x,box.x)-box.x*0.5+cameraPosition.x, mod(p.y,box.y)+0.05, mod(p.z-cameraPosition.z,box.z)-box.z*0.5+cameraPosition.z);
      float a=uTime*(2.0+seed.w*3.0)+seed.x*30.0, b=a*0.7;
      vec3 q=position*uSize*(0.7+seed.y*0.6);
      q.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.yz; q.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.xz;
      vL=0.55+0.45*abs(sin(a));
      gl_Position=projectionMatrix*viewMatrix*vec4(c+q,1.0); }`,
    fragmentShader: `uniform vec3 uCol; varying float vL; void main(){ gl_FragColor=vec4(uCol*vL,1.0);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); TREES.petals = mesh;
}

// the park keeps its lawn; its trees join the street planting
centralPark = function (scene, M, from, to) {
  const r = localRand(5959), city = W.map.city;
  for (let s = from; s < to; s += 44) {
    const t = landmark(scene, M, s + 22, -34);
    t.box('grass', 45, 0.3, 40, 0, 0.1);
    t.done();
    for (let i = 0; i < 14; i++) {
      const q = posAt(s + r() * 44, -(17 + r() * 34));
      const kind = city === 'tokyo' && r() < 0.6 ? 'sakura' : ['plane', 'lime', 'deep', 'maple'][r() * 4 | 0];
      TREES.park.push({ x: q.x, z: q.z, a: r() * TAU, k: 0.85 + r() * 0.6, kind, tint: 0.8 + r() * 0.35 });
    }
  }
};

buildDressing = function (scene) {
  CY.dress = { palm: [] }; // replaces the old flat palms
  const plan = CITY_TREES[W.map.theme] || CITY_TREES.rain, r = localRand(808), spots = TREES.park.slice();
  for (const sg of [-1, 1]) for (let s = 14 + (sg > 0 ? plan.gap / 2 : 0); s < W.L - 8; s += plan.gap * (0.85 + r() * 0.3)) {
    if (r() < 0.16 || goldenGate(s, 10)) continue;
    const q = posAt(s, sg * (ROAD_HALF + 1.85)), kind = plan.mix[r() * plan.mix.length | 0];
    spots.push({ yaw: Math.atan2(posAt(s + 1, sg * (ROAD_HALF + 1.85)).x - q.x, posAt(s + 1, sg * (ROAD_HALF + 1.85)).z - q.z), x: q.x, z: q.z, a: r() * TAU, k: 0.82 + r() * 0.34, kind, v: r() < 0.5 ? 1 : 0, tint: 0.82 + r() * 0.34 });
  }
  plantTrees(scene, spots);
  buildPits(scene, spots.filter(s => s.yaw !== undefined));
  const drift = { tokyo: [0xf6b8cc, 0.09], paris: [0xb47a2c, 0.11], london: [0x8a7a2a, 0.11], nyc: [0xb05c24, 0.12], sydney: [0x9a7ad0, 0.08] }[W.map.theme];
  if (drift) buildPetals(scene, ...drift);
};

cullChunks = (base => function (view, far, detail) {
  base(view, far, detail);
  const reach = (far + 40) ** 2, p = new THREE.Vector3().setFromMatrixPosition(view.matrixWorld);
  // mirrors and reflections (short reach) only ever get the light crowns
  for (const b of TREES.blocks) {
    const d = (b.x - p.x) ** 2 + (b.z - p.z) ** 2, on = d < reach + 90 * 90, close = far > 200 && d < 125 * 125;
    for (const m of b.near) m.visible = on && close;
    for (const m of b.far) m.visible = on && !close;
  }
  TREE_U.uTime.value = performance.now() / 1000 % 3600;
  TREE_U.uUp.value = W.tod.lamp * 0.34;
})(cullChunks);
