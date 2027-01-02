'use strict';
// ---------- Rain Canyon: instanced street kit, PBR bays, planar reflections, light beams, parked cars ----------
const CY = { chunks: [], flyers: [], time: 0, lights: [] };

// albedo + height + roughness canvases -> map, normalMap, roughnessMap
function pbrSet(w, h, seed, draw, strength = 2.2) {
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const a = mk(), ht = mk(), ro = mk(), r = localRand(seed);
  draw(a.getContext('2d'), ht.getContext('2d'), ro.getContext('2d'), w, h, r);
  const src = ht.getContext('2d').getImageData(0, 0, w, h).data, n = mk(), nx = n.getContext('2d'), im = nx.createImageData(w, h);
  const H = (i, j) => src[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = (H(i + 1, j) - H(i - 1, j)) * strength, dy = (H(i, j - 1) - H(i, j + 1)) * strength, l = Math.hypot(dx, dy, 1), o = (j * w + i) * 4;
    im.data[o] = (-dx / l * 0.5 + 0.5) * 255; im.data[o + 1] = (-dy / l * 0.5 + 0.5) * 255; im.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[o + 3] = 255;
  }
  nx.putImageData(im, 0, 0);
  const tex = (c, linear) => { const t = new THREE.CanvasTexture(c); t.encoding = linear ? THREE.LinearEncoding : THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  return { map: tex(a), normalMap: tex(n, true), roughnessMap: tex(ro, true) };
}
const grey = v => `rgb(${v},${v},${v})`;
function speckle(x, w, h, r, count, rgb, amax, size = 3) { for (let i = 0; i < count; i++) { x.fillStyle = `rgba(${rgb},${r() * amax})`; x.fillRect(r() * w, r() * h, 1 + r() * size, 1 + r() * size); } }
function streaks(x, w, h, r, count, rgb, amax) { for (let i = 0; i < count; i++) { const px = r() * w, py = r() * h, l = 14 + r() * 70; const g = x.createLinearGradient(0, py, 0, py + l); g.addColorStop(0, `rgba(${rgb},${r() * amax})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(px, py, 1 + r() * 4, l); } }

const PHOTO_CACHE = {};
function photoTex(key, slot, rep = 1) {
  const id = key + slot + rep; if (PHOTO_CACHE[id]) return PHOTO_CACHE[id];
  const t = new THREE.TextureLoader().load((PHOTO[key][slot] || PHOTO[key].map));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; if (slot === 'map') t.encoding = THREE.sRGBEncoding;
  return (PHOTO_CACHE[id] = t);
}
const photoMat = (key, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ map: photoTex(key, 'map'), normalMap: photoTex(key, 'nor'), roughnessMap: photoTex(key, 'rough'), roughness: 1, envMapIntensity: 0.55 }, o));

// window openings per wall style, metres inside a 3.2 x 3.4 bay: [x0, x1, y0, y1]
const OPEN = { brick: [-0.7, 0.7, -0.9, 1.05], concrete: [-1.15, 1.15, -0.75, 0.95], plaster: [-0.55, 0.55, -1.1, 1.1], metal: [-1.45, 1.45, -0.55, 1.0] };
const DEPTH = 0.3;
function quads(list) { // [[a,b,c,d,uvScaleAxes]] -> geometry with uv in metres
  const pos = [], uv = [];
  for (const [q, ax] of list) for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); uv.push(q[i][ax[0]] / 2.6, q[i][ax[1]] / 2.6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function wallGeo(o) {
  const [x0, x1, y0, y1] = o, W2 = 1.6, H2 = 1.7, d = -DEPTH;
  const face = (a, b, c, e) => [[[a, c, 0], [b, c, 0], [b, e, 0], [a, e, 0]], [0, 1]];
  return quads([face(-W2, W2, -H2, y0), face(-W2, W2, y1, H2), face(-W2, x0, y0, y1), face(x1, W2, y0, y1),
    [[[x0, y0, 0], [x0, y0, d], [x0, y1, d], [x0, y1, 0]].reverse(), [2, 1]], [[[x1, y0, d], [x1, y0, 0], [x1, y1, 0], [x1, y1, d]].reverse(), [2, 1]],
    [[[x0, y0, d], [x0, y0, 0], [x1, y0, 0], [x1, y0, d]].reverse(), [0, 2]], [[[x0, y1, 0], [x0, y1, d], [x1, y1, d], [x1, y1, 0]].reverse(), [0, 2]]]);
}
function frameGeo(o) {
  const [x0, x1, y0, y1] = o, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, b = (bw, bh, bd, x, y, z) => new THREE.BoxGeometry(bw, bh, bd).translate(x, y, z);
  const list = [b(w, 0.07, 0.09, cx, y0 + 0.035, -0.24), b(w, 0.07, 0.09, cx, y1 - 0.035, -0.24), b(0.07, h, 0.09, x0 + 0.035, cy, -0.24), b(0.07, h, 0.09, x1 - 0.035, cy, -0.24),
    b(w, 0.05, 0.07, cx, y0 + h * 0.68, -0.25), b(w + 0.28, 0.1, 0.24, cx, y0 - 0.05, 0.03), b(w + 0.22, 0.16, 0.14, cx, y1 + 0.1, 0.04)];
  for (let k = 1, n = Math.max(2, Math.round(w / 0.75)); k < n; k++) list.push(b(0.05, h, 0.07, x0 + w * k / n, cy, -0.25));
  return mergeSurf(list);
}
// The panes use the same photographic interiors in the street kit and the imported New York block.
function roomGlass(litShare, shop) {
  const m = new THREE.MeshStandardMaterial({
    color: shop ? 0x26333a : 0x222e39, roughness: shop ? 0.19 : 0.26,
    metalness: 0.42, envMapIntensity: 1.25,
  });
  m.onBeforeCompile = sh => {
    sh.uniforms.tInterior = { value: coastTexture(shop ? 'shop' : 'room') };
    sh.uniforms.uPaneNight = W.sky.mat.uniforms.uNight;
    const vary = 'varying vec3 vPaneEye; varying vec2 vPaneUV, vPaneVariation;\n';
    sh.vertexShader = vary + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      mat4 paneMatrix = modelMatrix * instanceMatrix;
      vec3 bay = paneMatrix[3].xyz;
      vec3 viewRay = cameraPosition - (paneMatrix * vec4(position, 1.0)).xyz;
      vPaneEye = vec3(dot(viewRay, normalize(paneMatrix[0].xyz)),
        dot(viewRay, normalize(paneMatrix[1].xyz)), dot(viewRay, normalize(paneMatrix[2].xyz)));
      vPaneUV = uv;
      vPaneVariation = fract(sin(vec2(dot(bay, vec3(12.9898, 63.37, 78.233)),
        dot(bay, vec3(41.73, 7.11, 17.13)))) * 43758.5453);
    `);
    sh.fragmentShader = vary + 'uniform sampler2D tInterior; uniform float uPaneNight;\n' +
      WINDOW_PHOTO_GLSL + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 paneRay = normalize(vPaneEye);
      float face = clamp(paneRay.z, 0.0, 1.0);
      vec2 interiorUV = vPaneUV * 0.65 + 0.175 - clamp(paneRay.xy / max(face, 0.25), -1.4, 1.4) * 0.15;
      vec3 interior = windowPhoto(tInterior, interiorUV, vPaneVariation.x);
      float lit = step(vPaneVariation.y, ${litShare.toFixed(2)});
      float interiorLight = mix(${shop ? '0.085, 0.48' : '0.065, 0.38'}, lit);
      interiorLight *= mix(0.42, 1.0, uPaneNight);
      float reveal = smoothstep(0.13, 0.76, face);
      totalEmissiveRadiance += interior * interiorLight * reveal;
    `);
  };
  m.customProgramCacheKey = () => 'photographicPane' + litShare + shop;
  return m;
}
function boardTexture(k) { // horizontal shop boards, same invented glyphs
  const r = localRand(7000 + k * 31), col = ['#ffb13d', '#37e6d0', '#ff4a3a', '#efe9da'][k % 4], solid = k % 2 === 1;
  return canvasTex(512, 128, (x, w, h) => {
    x.fillStyle = solid ? col : '#0a0d10'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = solid ? '#17110d' : col; x.lineWidth = 9;
    for (let c = 0, n = 3 + (r() * 3 | 0); c < n; c++) { const x0 = 34 + c * 90; for (let s = 0; s < 5; s++) { const ax = x0 + (r() * 3 | 0) * 26, ay = 28 + (r() * 3 | 0) * 36; x.beginPath(); x.moveTo(ax, ay); if (r() < 0.5) x.lineTo(x0 + (r() * 3 | 0) * 26, ay); else x.lineTo(ax, 28 + (r() * 3 | 0) * 36); x.stroke(); } }
    x.fillRect(24, h - 18, w * (0.3 + r() * 0.5), 5);
  }, { repeat: false });
}
function signTexture(k) { // invented glyphs, not any real script
  const r = localRand(5000 + k * 17), col = ['#ff3b30', '#ffb13d', '#37e6d0', '#f4f1e6', '#ff4f9a', '#7fd0ff'][k % 6], solid = k % 3 === 0;
  return canvasTex(128, 512, (x, w, h) => {
    x.fillStyle = solid ? col : '#0a0d10'; x.fillRect(0, 0, w, h);
    x.strokeStyle = solid ? '#16100c' : col; x.fillStyle = x.strokeStyle; x.lineCap = 'square'; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16);
    for (let c = 0; c < 4; c++) { const y0 = 30 + c * 118; x.lineWidth = 9;
      for (let s = 0; s < 6; s++) { const ax = 28 + (r() * 3 | 0) * 36, ay = y0 + (r() * 3 | 0) * 40; x.beginPath(); x.moveTo(ax, ay); if (r() < 0.5) x.lineTo(28 + (r() * 3 | 0) * 36, ay); else x.lineTo(ax, y0 + (r() * 3 | 0) * 40); x.stroke(); }
      x.fillRect(28, y0 + r() * 70, 72, 8); }
  }, { repeat: false });
}

// ---------- instancing by road chunk ----------
const CHUNK = 110;
function kitBuilder(scene) {
  const kit = {}, chunks = new Map(), o = new THREE.Object3D();
  return {
    def(key, geo, mat, opts = {}) { kit[key] = { geo, mat, opts }; },
    mat: key => kit[key].mat,
    put(s, key, x, y, z, ry, sx, sy, sz, color, fallback = false) {
      const c = Math.floor((((s % W.L) + W.L) % W.L) / CHUNK);
      let ch = chunks.get(c);
      if (!ch) chunks.set(c, ch = { street: {}, fallback: {} });
      const batch = fallback ? ch.fallback : ch.street;
      o.position.set(x, y, z);
      if (ry instanceof THREE.Euler) o.rotation.copy(ry); else o.rotation.set(0, ry, 0);
      o.scale.set(sx, sy, sz); o.updateMatrix();
      (batch[key] || (batch[key] = [])).push({ m: o.matrix.clone(), c: color });
    },
    finish(fallbacks) {
      let total = 0;
      const addBatches = (g, batch) => {
        for (const [key, list] of Object.entries(batch)) {
          const k = kit[key], m = new THREE.InstancedMesh(k.geo, k.mat, list.length);
          const tinted = list.some(e => e.c);
          list.forEach((e, i) => { m.setMatrixAt(i, e.m); if (tinted) m.setColorAt(i, e.c || WHITE); });
          m.frustumCulled = false; m.receiveShadow = !!k.opts.recv;
          if (k.opts.order) m.renderOrder = k.opts.order;
          if (k.opts.fx) m.userData.fx = true;
          g.add(m); total += list.length;
        }
      };
      for (const [c, ch] of chunks) {
        const g = new THREE.Group(), q = posAt((c + 0.5) * CHUNK, 0);
        addBatches(g, ch.street);
        if (fallbacks && Object.keys(ch.fallback).length) {
          const fallback = new THREE.Group();
          addBatches(fallback, ch.fallback);
          g.add(fallback);
          fallbacks.set(c, fallback);
        }
        scene.add(g); CY.chunks.push({ g, x: q.x, z: q.z });
      }
      CY.instances = total;
    },
  };
}

const BEAM_VS = `varying float vY; varying vec3 vN; varying vec3 vV;
void main(){ vec4 p=vec4(position,1.0); vec3 n=normal;
#ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
  vec4 mv=modelViewMatrix*p; vY=uv.y; vN=normalize(normalMatrix*n); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`;
const BEAM_FS = `varying float vY; varying vec3 vN; varying vec3 vV; uniform vec3 uCol; uniform float uInt;
void main(){ float d=length(vV); float edge=pow(abs(dot(normalize(vN),vV/d)),2.2);
  float a=edge*smoothstep(0.0,0.75,vY)*(0.35+0.65*vY)*smoothstep(3.0,16.0,d)*exp(-d*0.006);
  gl_FragColor=vec4(uCol*a*uInt,1.0); }`;

// ---------- one street, ten cities: facade mix, heights, shopfronts, furniture and paving per map ----------
// Extra wall styles (same shader as architecture.js, different proportions and paint).
Object.assign(FACADES, {
  tokyoWhite: Object.assign({}, FACADES.tile, { base: 0xc9c6bd, frame: 0x2a3440, ww: 2.35, wh: 1.45, lit: 0.4, paints: [0xc9c6bd, 0xb5b2aa, 0xbfb7a6, 0x9fa09c] }),
  londonRed: Object.assign({}, FACADES.brownstone, { wall: 'brick', base: 0x84402f, frame: 0xd9d5c9, sill: 0xc4bba6, mx: 2, paints: [0x84402f, 0x73382b, 0x8f5238, 0x9a8460] }),
  stucco: Object.assign({}, FACADES.limestone, { wall: 'plaster', base: 0xcfc8b6, frame: 0x17191c, sill: 0xc2b9a2, paints: [0xcfc8b6, 0xd6d0c2, 0xbdb39c, 0xc8bda6] }),
  sand: Object.assign({}, FACADES.limestone, { base: 0xc8ac7c, frame: 0x4a3620, sill: 0xd0b88c, ww: 1.25, wh: 2.6, paints: [0xc8ac7c, 0xb89a6c, 0xd2ba92] }),
  hkMint: Object.assign({}, FACADES.tile, { base: 0x8ea397, lit: 0.42, extra: 'ac', paints: [0x8ea397, 0xa39e90, 0x7f8f8a] }),
  hkRose: Object.assign({}, FACADES.tile, { base: 0xb08c82, lit: 0.42, extra: 'balcony', paints: [0xb08c82, 0xa89c88, 0x94786c] }),
  sfSage: Object.assign({}, FACADES.pastel, { base: 0x9cab98, extra: 'sills', paints: [0x9cab98, 0x8a9a8c, 0xb4b8a4] }),
  sfBlue: Object.assign({}, FACADES.pastel, { base: 0x92a4b4, extra: 'sills', paints: [0x92a4b4, 0x7c8c9a, 0xa9b4ba] }),
  sfButter: Object.assign({}, FACADES.pastel, { base: 0xd6c492, extra: 'sills', paints: [0xd6c492, 0xcbb488, 0xded2ac] }),
  decoPink: Object.assign({}, FACADES.deco, { base: 0xe0b6ac, frame: 0xe6e2d8, paints: [0xe0b6ac, 0xe3c3b2, 0xd9a89c, 0xe6ddd0] }),
  decoAqua: Object.assign({}, FACADES.deco, { base: 0xa9cdc4, frame: 0xe6e2d8, paints: [0xa9cdc4, 0xbcd6d2, 0xc9dccb, 0xe2dccb] }),
  rioSun: Object.assign({}, FACADES.pastel, { base: 0xd6b060, paints: [0xd6b060, 0xd9c08a, 0xcaa35a] }),
  rioCoral: Object.assign({}, FACADES.pastel, { base: 0xc27c62, paints: [0xc27c62, 0xcc9478, 0xb56c56] }),
  rioTeal: Object.assign({}, FACADES.pastel, { base: 0x6c9c94, paints: [0x6c9c94, 0x8cb0a6, 0x5d8a8c] }),
  sandstone: Object.assign({}, FACADES.limestone, { base: 0xb88e5c, frame: 0xd2ccbc, sill: 0xbf9868, paints: [0xb88e5c, 0xa87f50, 0xc49f6e] }),
});
Object.assign(CITY_FACADES, {
  tokyo: ['tokyoWhite', 'tile', 'glassDark', 'glassDark', 'office', 'tokyoWhite'],
  nyc: ['brick', 'brownstone', 'glassDark', 'limestone', 'glassBlue', 'brick'],
  london: ['londonRed', 'londonRed', 'stucco', 'brick', 'glassBlue', 'stucco'],
  paris: ['haussmann', 'haussmann', 'haussmann', 'limestone', 'stucco'],
  dubai: ['glassGold', 'sand', 'glassBlue', 'glassGold', 'sand', 'glassTeal'],
  hongkong: ['hkMint', 'hkRose', 'tile', 'glassDark', 'concrete', 'glassTeal'],
  sf: ['sfSage', 'sfBlue', 'sfButter', 'pastel', 'brick'],
  miami: ['decoPink', 'decoAqua', 'deco', 'pastel', 'glassTeal'],
  rio: ['rioSun', 'rioCoral', 'rioTeal', 'pastel', 'deco'],
  sydney: ['sandstone', 'glassBlue', 'sandstone', 'glassTeal', 'brick'],
});
// set: metres the frontage stands back; tall: <1 pushes towers higher; blade: [min, extra] hanging signs;
// bands: lit floor lines; holo/ticker/screen: how often; walk: pavement brightness
const LOOK = {
  any: { set: 0, tall: 1, blade: [1, 3], bands: 0, screen: 0.24, walk: 0.43 },
  tokyo: { join: ['#3a2a1e', '#d8d4c8', '#1c2430'], set: 0, tall: 0.8, blade: [4, 4], bands: 0.65, holo: 0.3, ticker: 0.22, screen: 0.5, walk: 0.5, tints: ['#ffffff', '#dfe4ee', '#c8ccd8', '#f0e8e0'] },
  nyc: { join: ['#14171a', '#5a1a14', '#1c3428'], set: 0, tall: 0.55, blade: [0, 3], bands: 0.2, holo: 0.1, ticker: 0.3, screen: 0.4, walk: 0.55, tints: ['#ffffff', '#e8d8c8', '#c8c4c0', '#d8b8a0'] },
  london: { join: ['#0c0e0e', '#0e3a24', '#5a0e12', '#14244a'], set: 0, tall: 1, blade: [0, 2], bands: 0.08, screen: 0.05, walk: 0.55, tints: ['#ffffff', '#f0e4d8', '#e0d8d0'] },
  paris: { join: ['#0f4a34', '#6a1420', '#1c2e62', '#e8dcc0'], set: 0, tall: 1, blade: [0, 1], bands: 0, screen: 0, walk: 0.55, tints: ['#ffffff', '#fbf0da', '#f0e6d4'] },
  dubai: { join: ['#a8803c', '#e8d4a8'], set: 2.6, tall: 0.6, blade: [0, 1], bands: 0.35, holo: 0.16, screen: 0.14, walk: 0.72, tints: ['#ffffff', '#fff2d8', '#e8dcc8'] },
  hongkong: { join: ['#8a1a14', '#0e5a4a', '#b0b4b0'], set: 0, tall: 0.7, blade: [2, 4], bands: 0.25, holo: 0.18, ticker: 0.12, screen: 0.34, walk: 0.48, tints: ['#ffffff', '#d8e4dc', '#e8dcd4', '#c8ccd0'] },
  sf: { join: ['#e8e2d4', '#2c4a5a', '#6a3020'], set: 0.5, tall: 1.5, blade: [0, 2], bands: 0, screen: 0.06, walk: 0.55, tints: ['#ffffff', '#fff4e8', '#e8f0f4'] },
  miami: { join: ['#f4f0ea', '#2cb4ac', '#f07a98'], set: 2.4, tall: 1.2, blade: [0, 2], bands: 0.7, holo: 0.06, screen: 0.1, walk: 0.68, tints: ['#ffffff', '#fff6ee', '#f4fbff'] },
  rio: { join: ['#f4ecd8', '#0a7a48', '#1464a8', '#d8701c'], set: 0.8, tall: 1, blade: [0, 2], bands: 0, screen: 0.12, walk: 0.62, tints: ['#ffffff', '#fff4e0', '#f0f8f0'] },
  sydney: { join: ['#1f4a40', '#e8e0c8', '#6a2a1c'], set: 0.3, tall: 1, blade: [0, 2], bands: 0.15, holo: 0.08, screen: 0.14, walk: 0.55, tints: ['#ffffff', '#f4ecdc', '#e8f0f8'] },
};
const lookFor = () => LOOK[W.map.city] || LOOK.any;

// paving: each city walks on its own stone (the uv tile is 2.85 m square)
function pavingTex(id) {
  if (!LOOK[id] || id === 'any') return null;
  return canvasTex(512, 512, (x, w, h) => {
    const r = localRand(id.length * 53 + id.charCodeAt(0)), grey = (l, s = 0, hue = 0) => `hsl(${hue},${s}%,${l + (r() - 0.5) * 9}%)`;
    const slabs = (cols, rows, l, s, hue, joint, stagger) => {
      x.fillStyle = joint; x.fillRect(0, 0, w, h);
      const sw = w / cols, sh = h / rows;
      for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
        const px = i * sw + (stagger && j % 2 ? sw / 2 : 0), fill = grey(l, s, hue);
        x.fillStyle = fill; x.fillRect(px + 2, j * sh + 2, sw - 4, sh - 4);
        if (px + sw > w) x.fillRect(px - w + 2, j * sh + 2, sw - 4, sh - 4); // wrap the staggered course
        x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(px + 2, j * sh + 2, sw - 4, 3); // worn arris
        x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(px + 2, (j + 1) * sh - 5, sw - 4, 3);
      }
    };
    if (id === 'rio') { // Copacabana wave mosaic
      x.fillStyle = '#b7b0a2'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a3631'; x.lineWidth = 64;
      for (let k = -1; k < 5; k++) { x.beginPath(); for (let py = 0; py <= h; py += 8) x[py ? 'lineTo' : 'moveTo'](k * 128 + 40 + Math.sin(py / h * TAU * 2) * 38, py); x.stroke(); }
      const cell = w / 48; // hand-set tesserae: each stone its own tone, joints broken row by row
      for (let j = 0; j < 48; j++) {
        const y = j * cell, off = r() * cell;
        x.fillStyle = 'rgba(60,50,40,.35)'; x.fillRect(0, y, w, 1.2);
        for (let i = -1; i < 48; i++) {
          const px = i * cell + off + (r() - 0.5) * 3;
          x.fillStyle = r() < 0.5 ? `rgba(30,22,14,${r() * 0.2})` : `rgba(255,248,232,${r() * 0.18})`; x.fillRect(px, y + 1.2, cell, cell - 1.2);
          x.fillStyle = 'rgba(60,50,40,.35)'; x.fillRect(px, y, 1.2, cell);
        }
      }
      for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(70,56,40,${0.05 + r() * 0.07})`; x.beginPath(); x.ellipse(r() * w, r() * h, 20 + r() * 60, 14 + r() * 40, r() * TAU, 0, TAU); x.fill(); } // dirt and wear
    } else if (id === 'nyc') slabs(2, 2, 52, 3, 40, '#22201e');
    else if (id === 'tokyo') { slabs(8, 8, 46, 6, 220, '#1c1e24'); x.fillStyle = '#c8a018'; x.fillRect(96, 0, 58, h); x.fillStyle = 'rgba(60,44,0,.45)'; for (let k = 0; k < 4; k++) x.fillRect(102 + k * 13, 0, 5, h); }
    else if (id === 'london') slabs(3, 5, 55, 9, 38, '#2a2823', true);
    else if (id === 'paris') slabs(5, 5, 56, 5, 24, '#35302c', true);
    else if (id === 'dubai') { slabs(4, 4, 74, 34, 36, '#8a6c44'); x.strokeStyle = 'rgba(122,82,34,.75)'; x.lineWidth = 9; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const cx = 128 + i * 256, cy = 128 + j * 256; x.save(); x.translate(cx, cy); x.strokeRect(-42, -42, 84, 84); x.rotate(Math.PI / 4); x.strokeRect(-42, -42, 84, 84); x.restore(); } }
    else if (id === 'hongkong') slabs(6, 10, 48, 14, 355, '#1f1b1b', true);
    else if (id === 'sf') slabs(3, 3, 58, 4, 60, '#33312c');
    else if (id === 'miami') { slabs(2, 2, 74, 34, 14, '#8a6a62'); for (let i = 0; i < 2400; i++) { x.fillStyle = ['#e8607a', '#30a8a0', '#f4f0e8', '#5a5050'][r() * 4 | 0]; x.globalAlpha = 0.55; x.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6); } x.globalAlpha = 1; }
    else slabs(4, 7, 44, 10, 215, '#17191d', true); // sydney bluestone
    for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(20,16,12,${0.08 + r() * 0.2})`; x.beginPath(); x.arc(r() * w, r() * h, 2 + r() * r() * 14, 0, TAU); x.fill(); } // gum, oil, grime
  }, { aniso: 16 });
}

// ---------- street furniture: each cluster is one vertex-coloured mesh, so it costs one draw call per block ----------
// local frame: x along the frontage, +z toward the road, origin on the pavement
function partList() {
  const geos = [], cols = [];
  const add = (g, hex, gain = 1) => { geos.push(g); cols.push(C(hex).multiplyScalar(gain)); return g; };
  return {
    add,
    box: (w, h, d, x, y, z, hex, gain) => add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, gain),
    cyl: (r0, r1, h, x, y, z, hex, n = 10, gain) => add(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), hex, gain),
    ball: (r, x, y, z, hex, sy = 1, gain) => add(new THREE.IcosahedronGeometry(r, r < 0.1 ? 0 : 1).scale(1, sy, 1).translate(x, y, z), hex, gain), // finials and stall fruit need no 80 faces
    geo: () => mergeGeos(geos, cols),
  };
}
function cityProps(id) { // -> { name: partList }, plus 'glow' lists drawn unlit
  const out = {}, make = () => partList(), r = localRand(4711);
  if (id === 'tokyo') {
    const rail = out.rail = make(); // white kerb guard rail
    for (let x = -1.5; x <= 1.5; x += 1) rail.box(0.08, 0.9, 0.08, x, 0.45, 0, '#dfe3e6');
    for (const y of [0.55, 0.88]) rail.box(3.1, 0.07, 0.07, 0, y, 0, '#eef1f3');
    const lan = out.lanterns = make(), lg = out.lanternsGlow = make(); // a string of red paper lanterns
    lan.box(3.0, 0.03, 0.03, 0, 3.12, 0, '#141414');
    for (let i = 0; i < 5; i++) { const x = -1.2 + i * 0.6; lg.ball(0.2, x, 2.85, 0, i % 2 ? '#ff5a2a' : '#ff2418', 1.3, 1.15); for (const [y, r] of [[2.72, 0.184], [2.85, 0.204], [2.98, 0.184]]) lan.add(new THREE.CylinderGeometry(r, r, 0.016, 8, 1, true).translate(x, y, 0), '#3a0c08');  /* paper ribs; brighter than this the string reads as a red neon bar */ for (const y of [2.58, 3.11]) lan.box(0.18, 0.06, 0.18, x, y, 0, '#141414'); }
    const nb = out.noren = make(); // split shop curtain
    for (let i = 0; i < 4; i++) nb.box(0.42, 0.62, 0.03, -0.69 + i * 0.46, 2.28, 0, i % 2 ? '#173a6a' : '#1c467c');
    nb.box(1.9, 0.05, 0.05, 0, 2.62, 0, '#3a2a1a');
  } else if (id === 'nyc') {
    const sh = out.shed = make(), sg = out.shedGlow = make(); // sidewalk scaffolding shed
    for (const x of [-3, -1, 1, 3]) for (const z of [-1.5, 1.5]) { sh.box(0.1, 2.9, 0.1, x, 1.45, z, '#8c949a'); sh.box(0.16, 0.5, 0.16, x, 0.25, z, '#d8a41c'); }
    sh.box(6.4, 0.14, 3.3, 0, 2.95, 0, '#2a2c2e'); sh.box(6.4, 1.0, 0.08, 0, 3.5, 1.66, '#1f5a38'); sh.box(6.4, 0.06, 0.1, 0, 4.03, 1.66, '#2c7048');
    for (const x of [-3, -1, 1]) sh.add(new THREE.BoxGeometry(0.05, 2.3, 0.05).rotateZ(0.72).translate(x + 1, 2.0, 1.5), '#8c949a');
    for (const x of [-2, 0, 2]) sg.box(0.9, 0.06, 0.16, x, 2.85, 0, '#fff2d0', 2.2);
    const hy = out.hydrant = make(); hy.cyl(0.15, 0.19, 0.55, 0, 0.28, 0, '#c8281c'); hy.ball(0.17, 0, 0.6, 0, '#d8341f'); hy.box(0.46, 0.13, 0.13, 0, 0.42, 0, '#a82016');
    const nw = out.news = make(); // newsstand boxes and a wire bin
    for (const [x, c] of [[-0.75, '#e8b818'], [-0.15, '#1c5ab0'], [0.45, '#c02a20']]) { nw.box(0.5, 0.85, 0.42, x, 0.72, 0, c); nw.box(0.36, 0.3, 0.02, x, 0.86, 0.22, '#1a2026'); nw.box(0.08, 0.3, 0.08, x, 0.15, 0, '#2a2a2a'); }
    nw.cyl(0.32, 0.25, 0.85, 1.25, 0.43, 0, '#2c4434', 12); nw.cyl(0.34, 0.34, 0.06, 1.25, 0.88, 0, '#0e1410', 12);
    const st = out.stoop = make(); // brownstone stoop with iron rails
    for (let i = 0; i < 4; i++) st.box(1.7, 0.18, 0.3, 0, 0.09 + i * 0.18, 0.95 - i * 0.28, '#8a6452');
    for (const x of [-0.9, 0.9]) { st.add(new THREE.BoxGeometry(0.06, 0.06, 1.35).rotateX(0.55).translate(x, 1.25, 0.5), '#121416'); for (let i = 0; i < 4; i++) st.box(0.04, 0.85, 0.04, x, 0.55 + i * 0.18, 0.95 - i * 0.28, '#121416'); }
  } else if (id === 'london') {
    const ph = out.phone = make(), pg = out.phoneGlow = make(); // red kiosk
    ph.box(1.0, 0.2, 1.0, 0, 0.1, 0, '#8c1012'); for (const x of [-0.44, 0.44]) for (const z of [-0.44, 0.44]) ph.box(0.14, 2.3, 0.14, x, 1.35, z, '#c4141c');
    for (const y of [0.55, 1.1, 1.6, 2.1]) { ph.box(1.0, 0.05, 0.96, 0, y, 0, '#c4141c'); } ph.box(1.04, 0.34, 1.04, 0, 2.6, 0, '#c4141c'); ph.ball(0.55, 0, 2.74, 0, '#b01018', 0.38); pg.box(0.7, 0.14, 1.06, 0, 2.6, 0, '#fff4d0', 1.6); pg.box(0.7, 1.7, 0.7, 0, 1.4, 0, '#c89850', 0.38);
    for (const o of [-0.12, 0.12]) for (const f of [-0.365, 0.365]) { ph.box(0.035, 1.75, 0.035, o, 1.4, f, '#c4141c'); ph.box(0.035, 1.75, 0.035, f, 1.4, o, '#c4141c'); } // glazing bars
    for (const y of [0.82, 1.35, 1.85]) ph.box(0.76, 0.028, 0.76, 0, y, 0, '#c4141c');
    const po = out.pillar = make(); po.cyl(0.27, 0.3, 1.35, 0, 0.68, 0, '#c4141c', 14); po.cyl(0.34, 0.34, 0.14, 0, 1.4, 0, '#a81018', 14); po.ball(0.3, 0, 1.45, 0, '#c4141c', 0.45); po.box(0.3, 0.05, 0.05, 0, 1.14, 0.28, '#0a0a0a'); po.cyl(0.31, 0.31, 0.2, 0, 0.1, 0, '#141414', 14);
    const ir = out.rail = make(); for (let x = -1.55; x <= 1.56; x += 0.2) { ir.box(0.035, 1.05, 0.035, x, 0.55, 0, '#0c0e10'); ir.ball(0.045, x, 1.11, 0, '#c8a850'); } for (const y of [0.2, 0.95]) ir.box(3.2, 0.05, 0.05, 0, y, 0, '#0c0e10');
  } else if (id === 'paris') {
    const cf = out.cafe = make(); // two tables, chairs and a parasol
    for (const x of [-0.85, 0.85]) {
      cf.cyl(0.36, 0.36, 0.04, x, 0.74, 0, '#d8d4c8', 14); cf.cyl(0.03, 0.03, 0.74, x, 0.37, 0, '#24262a', 6); cf.cyl(0.2, 0.22, 0.04, x, 0.02, 0, '#24262a', 10);
      for (const s of [-1, 1]) { const cx = x + s * 0.55; cf.cyl(0.2, 0.2, 0.05, cx, 0.46, 0, '#a86c30', 10); cf.box(0.04, 0.5, 0.36, cx + s * 0.18, 0.75, 0, '#8a5424'); for (const z of [-0.13, 0.13]) cf.box(0.035, 0.46, 0.035, cx, 0.23, z, '#2a2c30'); }
    }
    cf.cyl(0.03, 0.03, 2.3, 0, 1.15, -0.3, '#3a3a3a', 6); cf.add(new THREE.ConeGeometry(1.25, 0.45, 10, 1, true).translate(0, 2.45, -0.3), '#a81c24'); cf.cyl(1.25, 1.25, 0.12, 0, 2.18, -0.3, '#e8dcc0', 10);
    const mo = out.morris = make(), mg = out.morrisGlow = make(); // poster column
    mo.cyl(0.58, 0.62, 0.45, 0, 0.23, 0, '#1c4a34', 16); mo.cyl(0.66, 0.6, 0.18, 0, 2.85, 0, '#1c4a34', 16); mo.add(new THREE.ConeGeometry(0.72, 0.5, 16).translate(0, 3.19, 0), '#235a40'); mo.ball(0.14, 0, 3.55, 0, '#1c4a34');
    ['#e8c060', '#c83a40', '#3a70b0', '#e8e0cc', '#d87830', '#4a9a80'].forEach((c, i) => mg.add(new THREE.CylinderGeometry(0.53, 0.53, 2.3, 4, 1, true, i / 6 * TAU, TAU / 6 - 0.06).translate(0, 1.6, 0), c, 0.55));
    const fl = out.flowers = make(); // florist's stepped stand
    for (let row = 0; row < 3; row++) { fl.box(2.4, 0.06, 0.34, 0, 0.3 + row * 0.3, 0.3 - row * 0.3, '#2a4434'); for (let i = 0; i < 8; i++) { const x = -1.05 + i * 0.3; fl.cyl(0.1, 0.08, 0.2, x, 0.42 + row * 0.3, 0.3 - row * 0.3, '#6a6e72', 8); fl.ball(0.14, x, 0.6 + row * 0.3, 0.3 - row * 0.3, ['#e83a5a', '#f4d040', '#c060d0', '#f4f0f0', '#f07830', '#3f7a30'][(i + row * 2) % 6]); } }
  } else if (id === 'dubai') {
    const ar = out.arcade = make(), ag = out.arcadeGlow = make(); // sandstone colonnade
    for (const x of [-1.6, 1.6]) { ar.cyl(0.19, 0.22, 3.0, x, 1.5, 0, '#c2ae8a', 12); ar.box(0.55, 0.22, 0.55, x, 3.08, 0, '#cdbc98'); ar.box(0.55, 0.3, 0.55, x, 0.15, 0, '#9a8868'); }
    ar.add(new THREE.TorusGeometry(1.42, 0.16, 6, 28, Math.PI).scale(1, 0.82, 1).translate(0, 3.1, 0), '#c9b692'); ar.box(3.6, 0.3, 0.6, 0, 4.5, 0, '#c2ae8a');
    ag.add(new THREE.TorusGeometry(1.22, 0.025, 5, 28, Math.PI).scale(1, 0.82, 1).translate(0, 3.1, 0.05), '#ffd9a0', 1.1);
    const pl = out.planter = make(); pl.box(2.4, 0.6, 0.7, 0, 0.3, 0, '#d8b880'); pl.box(2.52, 0.08, 0.82, 0, 0.64, 0, '#b08c54'); for (let i = 0; i < 22; i++) pl.ball(0.16 + r() * 0.14, -1.0 + r() * 2, 0.76 + r() * 0.2, (r() - 0.5) * 0.35, ['#3c6a34', '#4c7c3a', '#2e5a30', '#d84878'][i % 7 === 0 ? 3 : i % 3]);
    const bo = out.bollard = make(), bg = out.bollardGlow = make(); bo.cyl(0.1, 0.16, 0.85, 0, 0.43, 0, '#8a6a34', 10); bo.cyl(0.14, 0.14, 0.08, 0, 1.1, 0, '#8a6a34', 10); bg.cyl(0.11, 0.11, 0.2, 0, 0.96, 0, '#ffd080', 10, 2.8);
  } else if (id === 'hongkong') {
    const sc = out.scaffold = make(); // bamboo lattice with green safety mesh edging
    for (let x = -3; x <= 3; x += 1) sc.add(new THREE.CylinderGeometry(0.05, 0.05, 11, 6).translate(x + (r() - 0.5) * 0.1, 5.5 + 3.4, 0), '#c29a54');
    for (let y = 3.6; y < 14.6; y += 1.25) { sc.add(new THREE.CylinderGeometry(0.04, 0.04, 6.4, 6).rotateZ(Math.PI / 2).translate(0, y, 0.07), '#b08a48'); sc.box(6.2, 0.07, 0.5, 0, y - 0.1, -0.2, '#6a5632'); }
    for (const x of [-2, 1]) sc.add(new THREE.CylinderGeometry(0.035, 0.035, 5.4, 5).rotateZ(0.7).translate(x, 7.4, 0.12), '#c8a460');
    sc.box(6.4, 1.3, 0.04, 0, 4.2, 0.14, '#1f6a4a');
    const mk = out.stall = make(), mg = out.stallGlow = make(); // market stall
    mk.box(2.2, 0.8, 0.9, 0, 0.4, 0, '#2c4a44'); for (const x of [-1.1, 1.1]) mk.box(0.07, 2.4, 0.07, x, 1.2, -0.4, '#4a4e50');
    for (let i = 0; i < 6; i++) mk.add(new THREE.BoxGeometry(0.4, 0.05, 1.3).rotateX(0.24).translate(-1.0 + i * 0.4, 2.35, 0.05), i % 2 ? '#e8e0d0' : '#c8201c');
    for (let i = 0; i < 40; i++) mk.ball(0.09, -0.95 + (i % 10) * 0.21, 0.88 + (i / 10 | 0) * 0.02, -0.3 + (i / 10 | 0) * 0.2, ['#f08a18', '#d82818', '#e8c820', '#58a030'][(i / 10 | 0)]);
    for (const x of [-0.7, 0.7]) { mg.ball(0.11, x, 1.95, 0, '#ffb060', 1, 3.2); mk.cyl(0.16, 0.16, 0.08, x, 2.07, 0, '#b01a14', 10); }
  } else if (id === 'sf') {
    const by = out.bay = make(), bp = out.bayPane = make(); // three storeys of projecting bay window, painted trim
    for (let f = 0; f < 3; f++) {
      const y = 4.3 + f * 3.3;
      by.cyl(1.25, 1.25, 0.32, 0, y, 0.02, '#f4f0e6', 8); by.cyl(1.25, 1.25, 0.34, 0, y + 2.75, 0.02, '#f4f0e6', 8);
      bp.cyl(1.08, 1.08, 2.45, 0, y + 1.38, 0.02, '#1c2630', 8);
      for (let k = -2; k <= 2; k++) { const a = k * Math.PI / 4; by.add(new THREE.BoxGeometry(0.13, 2.45, 0.13).translate(Math.sin(a) * 1.1, y + 1.38, Math.cos(a) * 1.1), '#f4f0e6'); }
      for (const dy of [0.62, 1.75]) by.cyl(1.12, 1.12, 0.07, 0, y + dy, 0.02, '#e8e2d4', 8);
    }
    by.add(new THREE.ConeGeometry(1.42, 1.0, 8).translate(0, 14.7, 0.02), '#4a5864'); by.ball(0.12, 0, 15.25, 0.02, '#c8a850');
    const pm = out.meter = make(); pm.cyl(0.04, 0.04, 1.1, 0, 0.55, 0, '#4a5258', 6); pm.box(0.22, 0.34, 0.16, 0, 1.27, 0, '#3a6a78'); pm.box(0.12, 0.1, 0.02, 0, 1.33, 0.09, '#c8e8e0');
    const pt = out.planter = make(); pt.box(1.8, 0.55, 0.6, 0, 0.28, 0, '#6a4428'); for (let i = 0; i < 16; i++) pt.ball(0.14 + r() * 0.12, -0.75 + r() * 1.5, 0.68 + r() * 0.16, (r() - 0.5) * 0.3, ['#4c7c3a', '#3c6a34', '#e8a0b8', '#d8d040'][i % 4]);
  } else if (id === 'miami') {
    const fn = out.fin = make(), fg = out.finGlow = make(); // deco tower fin with neon
    fn.box(0.55, 11, 0.7, 0, 9.3, 0, '#fff0e8'); fn.box(0.95, 8.6, 0.42, 0, 8.1, -0.1, '#dfc4b8'); fn.box(1.35, 6.4, 0.22, 0, 7.0, -0.2, '#b8cec6'); fn.ball(0.32, 0, 15.1, 0, '#fff0e8');
    fg.box(0.035, 10.4, 0.035, 0, 9.3, 0.38, '#ff8fc0', 1.5); // one slim tube up the middle
    const um = out.umbrella = make(); um.cyl(0.4, 0.4, 0.04, 0, 0.74, 0, '#f4f0e8', 14); um.cyl(0.03, 0.03, 2.3, 0, 1.15, 0, '#d8d8d8', 6); for (let i = 0; i < 10; i++) um.add(new THREE.ConeGeometry(1.2, 0.4, 3, 1, true, i / 10 * TAU, TAU / 10).translate(0, 2.4, 0), i % 2 ? '#fff4ee' : '#ff6a8a');
    for (const x of [-0.65, 0.65]) { um.box(0.42, 0.06, 0.42, x, 0.45, 0, '#20b8b0'); um.box(0.05, 0.45, 0.42, x + Math.sign(x) * 0.2, 0.7, 0, '#20b8b0'); um.box(0.36, 0.44, 0.04, x, 0.22, 0, '#d8d8d8'); }
  } else if (id === 'rio') {
    const ki = out.kiosk = make(), kg = out.kioskGlow = make(); // juice kiosk
    ki.cyl(0.95, 0.95, 1.05, 0, 0.53, 0, '#f0b810', 8); ki.cyl(1.08, 1.08, 0.1, 0, 1.1, 0, '#f4ecd8', 8); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; ki.cyl(0.04, 0.04, 1.4, Math.cos(a) * 0.8, 1.8, Math.sin(a) * 0.8, '#e8e4d8', 6); }
    for (let i = 0; i < 8; i++) ki.add(new THREE.ConeGeometry(1.55, 0.7, 2, 1, true, i / 8 * TAU, TAU / 8).translate(0, 2.8, 0), i % 2 ? '#0a8a44' : '#f4ecd8');
    for (let i = 0; i < 12; i++) ki.ball(0.14, Math.cos(i / 12 * TAU) * 0.75, 1.27, Math.sin(i / 12 * TAU) * 0.75, ['#e8d820', '#58a030', '#f08a18'][i % 3]); kg.cyl(0.3, 0.3, 0.12, 0, 2.35, 0, '#ffe0a0', 10, 2.6);
    const pl = out.planter = make(); pl.cyl(0.42, 0.3, 0.6, 0, 0.3, 0, '#b85a30', 10); for (let i = 0; i < 14; i++) pl.add(new THREE.ConeGeometry(0.09, 0.9 + r() * 0.5, 4).translate(0, 0.45, 0).rotateZ((r() - 0.5) * 1.7).rotateY(r() * TAU).translate(0, 0.55, 0), ['#2f7a34', '#3f9040', '#e85020'][i % 7 === 0 ? 2 : i % 2]);
  } else if (id === 'sydney') {
    const ve = out.verandah = make(), vg = out.verandahGlow = make(); // posted verandah with iron lace
    for (const x of [-3, 0, 3]) { ve.cyl(0.065, 0.075, 3.5, x, 1.75, 1.5, '#1f4a40', 8); for (const s of [-1, 1]) ve.add(new THREE.TorusGeometry(0.42, 0.028, 5, 10, Math.PI / 2).rotateZ(s > 0 ? Math.PI / 2 : 0).translate(x + s * 0.42, 2.98, 1.5), '#e8e0c8'); }
    ve.add(new THREE.BoxGeometry(6.4, 0.09, 3.3).rotateX(0.16).translate(0, 3.66, 0), '#8a9298'); for (let x = -3.1; x <= 3.11; x += 0.31) ve.add(new THREE.BoxGeometry(0.05, 0.05, 3.3).rotateX(0.16).translate(x, 3.73, 0), '#b4bcc2');
    ve.box(6.4, 0.09, 0.08, 0, 3.42, 1.56, '#1f4a40'); ve.box(6.4, 0.05, 0.05, 0, 3.12, 1.56, '#e8e0c8'); for (let x = -3.1; x <= 3.11; x += 0.2) ve.box(0.028, 0.28, 0.028, x, 3.27, 1.56, '#e8e0c8');
    for (const x of [-1.5, 1.5]) vg.ball(0.13, x, 3.2, 0.3, '#ffcc88', 1, 2.6);
    const bn = out.bench = make(); for (let i = 0; i < 3; i++) bn.box(1.8, 0.05, 0.13, 0, 0.46, -0.14 + i * 0.16, '#8a5a30'); for (let i = 0; i < 2; i++) bn.box(1.8, 0.12, 0.05, 0, 0.72 + i * 0.18, -0.24, '#8a5a30'); for (const x of [-0.8, 0.8]) bn.box(0.07, 0.95, 0.45, x, 0.45, -0.05, '#14181a');
  }
  return out;
}

const HOLO_CELLS = 6;
function holoTex() { // translucent projected adverts: scan lines, a bold glyph stack, frame ticks
  return canvasTex(128, 512, (x, w, h) => {
    const r = localRand(911);
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(120,200,255,.2)'; x.fillRect(10, 10, w - 20, h - 20);
    x.strokeStyle = '#bfefff'; x.lineWidth = 4; for (const [a, b, c, d] of [[8, 46, 8, 8], [8, 8, 46, 8], [82, 8, 120, 8], [120, 8, 120, 46], [8, 466, 8, 504], [8, 504, 46, 504], [82, 504, 120, 504], [120, 504, 120, 466]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
    x.fillStyle = '#e8faff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 82px ${SIGN_FONT}`; ['未', '来', '都', '市'].forEach((c, i) => x.fillText(c, w / 2, 90 + i * 92));
    for (let i = 0; i < 12; i++) x.fillRect(20, 448 + i * 3.6, 20 + r() * 68, 1.6);
    x.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 0; y < h; y += 7) x.fillRect(0, y, w, 3);
  }, { repeat: false });
}
function tickerTex(id) { // a running LED band of invented headlines
  const text = id === 'nyc' ? 'VCL 482.6 ▲   MERIDIAN AIR ▲ 3.1%   NOVA ▼ 0.4   HARBOR LINE ON TIME   ' : id === 'tokyo' ? '次世代交通 ◆ 東の都 ◆ 夜間走行 ◆ NEO LINE 24H ◆ 未来都市 ◆ ' : '港灣快訊 ◆ NIGHT MARKET OPEN ◆ 金市 ▲ 2.4 ◆ SKYLINE 24H ◆ ';
  return canvasTex(1024, 64, (x, w, h) => {
    x.fillStyle = '#05070a'; x.fillRect(0, 0, w, h); x.fillStyle = id === 'nyc' ? '#ffb020' : '#4ff0ff'; x.textBaseline = 'middle'; x.font = `900 40px ${SIGN_FONT}`; x.fillText(text, 8, h / 2 + 2, w - 16);
    x.fillStyle = 'rgba(0,0,0,.55)'; for (let px = 0; px < w; px += 4) x.fillRect(px, 0, 1.5, h); for (let py = 0; py < h; py += 4) x.fillRect(0, py, w, 1.5);
  });
}
function defStreetscape(b, plane) {
  const look = lookFor(), id = W.map.city || 'any';
  const solid = weathered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.15, envMapIntensity: 0.6 }), 'concrete', { scale: 1.4, strength: 0.75 });
  // lifted above 1 so signs.js treats it like neon and dims it under a daytime sky
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.2, 1.2, 1.2) });
  const names = Object.entries(cityProps(id)), pane = skyGlass();
  const feet = new Map();
  for (const [name, list] of names) {
    const geo = list.geo(), p = geo.attributes.position, f = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 2.2) { f.x0 = Math.min(f.x0, p.getX(i)); f.x1 = Math.max(f.x1, p.getX(i)); f.z0 = Math.min(f.z0, p.getZ(i)); f.z1 = Math.max(f.z1, p.getZ(i)); }
    feet.set(name, f);
    b.def('p_' + name, geo, name.endsWith('Glow') ? glow : name.endsWith('Pane') ? pane : solid, { fx: true });
  }
  if (look.holo) b.def('holo', plane, new THREE.MeshBasicMaterial({ map: holoTex(), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), { order: 6, fx: true });
  if (look.ticker) { CY.ticker = tickerTex(id); b.def('ticker', plane, new THREE.MeshBasicMaterial({ map: CY.ticker, color: new THREE.Color(1.9, 1.9, 1.9) }), { fx: true }); }
  return feet;
}
// does a frontage-local rectangle (u along the wall, out toward the road) cut into a parked car?
function onParked(at, u0, u1, out0, out1) {
  const o = at(0, 0), a = at(1, 0), n = at(0, 1);
  return CY.parked.some(c => {
    const x = c.x - o[0], z = c.z - o[1], u = x * (a[0] - o[0]) + z * (a[1] - o[1]), out = x * (n[0] - o[0]) + z * (n[1] - o[1]);
    return u > u0 - 2.4 && u < u1 + 2.4 && out > out0 - 1.05 && out < out1 + 1.05;
  });
}
// what stands in front of one building. out: metres from the wall toward the road (kerb is at 5.7 + setback)
function dressFront(put, has, o) {
  const { width, bays, bw, floors, top, set, r, at, door } = o, R = (a, c) => a + (c - a) * r(), look = lookFor();
  // nothing is stood inside a car parked on this pavement
  const taken = (name, u, out, sx, sz) => { const f = has.get(name); return f.x0 <= f.x1 && onParked(at, u + f.x0 * sx, u + f.x1 * sx, out + f.z0 * sz, out + f.z1 * sz); };
  // nothing is stood across the front door (the shed, arcade and verandah straddle it on posts)
  const inDoor = (name, u, out, sx, sz) => { const f = has.get(name); return door && !['shed', 'arcade', 'verandah'].includes(name) && u + f.x0 * sx < door[1] && u + f.x1 * sx > door[0] && out + f.z0 * sz < 1.2; };
  let covered = 0; // half-width of frontage where something hung here takes the awnings' place
  const prop = (name, u, y, out, turn, sx = 1, sy = 1, sz = 1) => { if (has.has(name) && !taken(name, u, out, sx, sz) && !inDoor(name, u, out, sx, sz)) { if (name === 'shed') covered = Math.max(covered, 3.3); put('p_' + name, u, y, out, sx, sy, sz, null, turn); for (const extra of [name + 'Glow', name + 'Pane']) if (has.has(extra)) put('p_' + extra, u, y, out, sx, sy, sz, null, turn); } };
  const kerb = 4.9 + set, along = () => R(-width / 2 + 1, width / 2 - 1);
  // repeat a cluster across the frontage without stretching it past its own length
  const run = (name, len, out, y = 0) => { const n = Math.floor(width / len); for (let i = 0; i < n; i++) prop(name, (i - (n - 1) / 2) * len, y, out); };
  if (has.has('rail') && r() < 0.7) run('rail', 3.2, W.map.city === 'london' ? 0.75 : kerb + 0.15);
  if (has.has('lanterns') && r() < 0.6) { run('lanterns', 3.0, R(0.55, 0.9)); covered = Infinity; }
  if (has.has('noren')) for (let i = 0; i < bays; i++) if (r() < 0.45) prop('noren', -width / 2 + bw * (i + 0.5), 0, 0.2);
  if (has.has('shed') && width > 8 && r() < 0.3) prop('shed', 0, 0, 1.75);
  else if (has.has('stoop') && r() < 0.5) along(); // a stoop belongs at a door, and every door here opens at the pavement
  if (has.has('hydrant') && r() < 0.45) prop('hydrant', along(), 0.15, kerb);
  if (has.has('news') && r() < 0.3) prop('news', along(), 0.15, kerb - 0.2);
  if (has.has('phone') && r() < 0.24) prop('phone', along(), 0.15, kerb - 0.3);
  else if (has.has('pillar') && r() < 0.24) prop('pillar', along(), 0.15, kerb);
  if (has.has('cafe') && r() < 0.65) { const n = Math.min(3, Math.floor(width / 3.6)); for (let i = 0; i < n; i++) prop('cafe', (i - (n - 1) / 2) * 3.6, 0.15, 0.85, 0, 1, 0.85); } // parasols, umbrellas and kiosk roofs sit below the awnings
  if (has.has('morris') && r() < 0.22) prop('morris', along(), 0.15, kerb - 0.35);
  if (has.has('flowers') && r() < 0.2) prop('flowers', along(), 0.15, 0.65);
  if (has.has('arcade') && r() < 0.42) { // a colonnade on some frontages, each to its own height, not one run down the whole street
    const [x, z] = at(0, 0), v = localRand((Math.abs(x * 13 + z * 7) | 0) + 31), tall = 0.82 + 0.4 * v(), n = Math.floor(width / 3.2);
    for (let i = 0; i < n; i++) prop('arcade', (i - (n - 1) / 2) * 3.2, 0.1, 0.95, 0, 1, tall);
  }
  if (has.has('bollard')) for (let u = -width / 2 + 1; u < width / 2; u += 3.4) prop('bollard', u, 0.15, kerb + 0.3);
  if (has.has('scaffold') && width > 7 && r() < 0.28) prop('scaffold', R(-width / 2 + 3.3, width / 2 - 3.3), 0.2, 0.62);
  if (has.has('stall') && r() < 0.45) prop('stall', along(), 0.15, 0.8);
  // claimFrontage reads anything set below 0.2 m as pavement furniture. Bays, fins and scaffolds hang on this frontage's
  // own wall, so they sit at MOUNT and leave with it when an imported building takes the lot.
  const MOUNT = 0.2;
  if (has.has('bay')) for (let i = 0; i < bays; i += 2) { const k = clamp((top - 3.8) / 11.5, 0.5, 1); prop('bay', -width / 2 + bw * (i + 0.5), Math.max(MOUNT, 3.8 * (1 - k)), 0.05, 0, 1, k, 0.8); }
  if (has.has('meter') && r() < 0.6) prop('meter', along(), 0.15, kerb + 0.25);
  if (has.has('fin') && r() < 0.6) prop('fin', r() < 0.5 ? 0 : R(-width / 3, width / 3), 0.2, 0.35, 0, 1, clamp(top / 15, 0.75, 1.5));
  if (has.has('umbrella') && r() < 0.55) for (let i = 0, n = 1 + (r() * 2 | 0); i < n; i++) prop('umbrella', along(), 0.15, R(0.9, 1.4), 0, 1, 0.87);
  if (has.has('kiosk') && r() < 0.3) prop('kiosk', along(), 0.15, 1.25, 0, 1, 0.73);
  if (has.has('verandah')) run('verandah', 6.4, 1.6);
  if (has.has('bench') && r() < 0.3) prop('bench', along(), 0.15, kerb - 0.2, Math.PI);
  if (has.has('planter') && r() < 0.55) for (let i = 0, n = 1 + (r() * 2 | 0); i < n; i++) prop('planter', along(), 0.15, set > 1 ? R(set - 0.2, set + 0.6) : 0.55);
  // futuristic layer: lit floor lines, projected hologram adverts, running LED bands
  if (look.bands && r() < look.bands) { r(); r(); } // were lit floor lines
  if (look.holo && r() < look.holo && top > 16) { const h = R(7, 12); put('holo', R(-width / 3, width / 3), R(7, Math.max(8, top - h)) + h / 2, 1.5, h / 4, h, 1, null, r() < 0.5 ? Math.PI / 2 : 0); }
  if (look.ticker && r() < look.ticker && width > 8) { const y = R(7.6, 11); put('metal', 0, y, 0.55, width - 0.2, 1.15, 0.2); put('ticker', 0, y, 0.67, width - 0.4, 0.85, 1); }
  return covered;
}

function buildCanyon(scene) {
  const b = kitBuilder(scene), r = localRand(60606), R = (a, c) => a + (c - a) * r(), pick = a => a[(r() * a.length) | 0], IN = W.inSide;
  const std = o => new THREE.MeshStandardMaterial(o), basic = o => new THREE.MeshBasicMaterial(o);
  const plane = new THREE.PlaneGeometry(1, 1), box = new THREE.BoxGeometry(1, 1, 1);
  const styles = ['brick', 'concrete', 'plaster', 'metal'];
  for (const st of styles) {
    b.def(st + 'Wall', wallGeo(OPEN[st]), photoMat(st, st === 'metal' ? { metalness: 0.7, envMapIntensity: 0.8 } : {}), { recv: true });
    b.def(st + 'Frame', frameGeo(OPEN[st]), new THREE.MeshStandardMaterial({ color: C(st === 'plaster' ? 0x6a655a : 0x1c2023), roughness: 0.45, metalness: 0.6, normalMap: photoTex('rust', 'nor') }), { fx: true });
  }
  b.def('pane', plane, roomGlass(0.24, false));
  b.def('shopPane', plane, roomGlass(0.72, true));
  defBuildingKit(b, box, plane);
  defStreetDetail(b, plane);
  // fire escape landing with posts, rails and ladder
  { const l = [], bx = (w, h, d, x, y, z, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); l.push(g.translate(x, y, z)); };
    for (let k = -3; k <= 3; k++) { bx(0.03, 1.0, 0.03, k, 0.5, 1.1); bx(0.02, 0.04, 1.1, k * 0.93, 0.02, 0.55); }
    for (const y of [0, 0.55, 1.02]) bx(6.1, 0.045, 0.045, 0, y, 1.1); for (const z of [0.25, 0.5, 0.75]) bx(6.1, 0.02, 0.05, 0, 0, z);
    for (const x of [-0.3, 0.3]) bx(0.04, 3.7, 0.04, x + 1.6, 1.7, 0.9, -0.5); for (let k = 0; k < 11; k++) bx(0.6, 0.025, 0.05, 1.6 + (k - 5) * 0.16, 0.25 + k * 0.29, 0.9);
    b.def('escape', mergeSurf(l), new THREE.MeshStandardMaterial({ color: C(0x2a2622), roughness: 0.55, metalness: 0.75 }), { fx: true }); }
  // air conditioner with fan grille; satellite dish
  b.def('fan', mergeSurf([new THREE.TorusGeometry(0.22, 0.025, 3, 12), new THREE.BoxGeometry(0.42, 0.025, 0.02), new THREE.BoxGeometry(0.025, 0.42, 0.02), new THREE.TorusGeometry(0.11, 0.015, 3, 8)]), new THREE.MeshStandardMaterial({ color: C(0x16181a), roughness: 0.5, metalness: 0.6 }), { fx: true });
  b.def('dish', mergeSurf([new THREE.SphereGeometry(0.55, 16, 8, 0, TAU, 0, 0.9).rotateX(-Math.PI / 2).translate(0, 0, 0.55), new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6).translate(0, -0.45, 0)]), new THREE.MeshStandardMaterial({ color: C(0x9a9a92), roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide }), { fx: true });
  b.def('cable', tube([[-13.4, 0, 0], [-6, -0.75, 0], [0, -1.05, 0], [6, -0.75, 0], [13.4, 0, 0]], 0.028, 20), new THREE.MeshStandardMaterial({ color: C(0x08090a), roughness: 0.7 }), { fx: true });
  b.def('crate', rbox(1, 1, 1), photoMat('rust', { metalness: 0.4 }), { fx: true });
  b.def('bag', new THREE.IcosahedronGeometry(0.5, 1).scale(1, 0.75, 1), new THREE.MeshStandardMaterial({ color: C(0x0c0e10), roughness: 0.28, metalness: 0.2, flatShading: true }), { fx: true });
  b.def('vend', plane, basic({ map: canvasTex(256, 384, (x, w, h) => { // a lit drinks cabinet: shelves of bottles behind glass, a header, buttons and the flap
    const q = localRand(8);
    x.fillStyle = '#1c2a33'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#b8402c'; x.fillRect(8, 8, w - 16, 40);
    x.fillStyle = '#f2ead8'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('COLD DRINKS', w / 2, 29);
    const back = x.createLinearGradient(0, 54, 0, 286); back.addColorStop(0, '#dcebe8'); back.addColorStop(1, '#7e9a9c');
    x.fillStyle = back; x.fillRect(14, 54, w - 28, 232);
    for (let j = 0; j < 4; j++) {
      const y = 62 + j * 57;
      for (let i = 0; i < 7; i++) {
        const left = 22 + i * 31, hue = q() * 360 | 0, light = 28 + q() * 22 | 0, can = j === 3;
        x.fillStyle = `hsl(${hue},55%,${light}%)`;
        if (can) x.fillRect(left, y + 14, 20, 30);
        else { x.fillRect(left + 6, y, 8, 12); x.fillRect(left + 1, y + 11, 18, 33); x.fillStyle = '#e8e4d8'; x.fillRect(left + 1, y + 22, 18, 9); }
        x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(left + 4, y + 14, 3, 26);
      }
      x.fillStyle = '#31444c'; x.fillRect(14, y + 45, w - 28, 8);
      x.fillStyle = '#ffd27a'; for (let i = 0; i < 7; i++) x.fillRect(26 + i * 31, y + 47, 10, 3);
    }
    x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.moveTo(40, 54); x.lineTo(92, 54); x.lineTo(44, 286); x.lineTo(14, 286); x.lineTo(14, 160); x.fill(); // glass
    x.fillStyle = '#0c1216'; x.fillRect(36, 318, 150, 42); x.fillStyle = '#5a6a70'; x.fillRect(36, 318, 150, 6); x.fillRect(206, 302, 30, 52);
    x.fillStyle = '#8affc0'; x.fillRect(210, 308, 22, 10);
  }, { repeat: false, aniso: 8 }), color: new THREE.Color(1.15, 1.15, 1.15) }));
  b.def('core', box, std({ color: C(0x14171a), roughness: 0.85 }));
  b.def('ledge', box, weathered(std({ color: C(0xb8b4aa), roughness: 0.78 }), 'concrete'), { recv: true });
  b.def('dentil', box, weathered(std({ color: C(0xbab4a6), roughness: 0.82 }), 'stone', { strength: 0.5 }), { fx: true });
  b.def('metal', box, std({ color: C(0x2a2f33), roughness: 0.42, metalness: 0.75, envMapIntensity: 1.1 }));
  b.def('joinery', box, weathered(std({ color: 0xffffff, roughness: 0.42, metalness: 0.25, envMapIntensity: 0.8 }), 'plaster', { scale: 1.1, bump: 0.35 }), { recv: true });
  b.def('ac', box, weathered(std({ color: C(0x8b8d86), roughness: 0.55, metalness: 0.45 }), 'metal', { strength: 0.6, scale: 1.0 }));
  b.def('pipe', new THREE.CylinderGeometry(0.5, 0.5, 1, 7), std({ color: C(0x3a332c), roughness: 0.5, metalness: 0.7 }));
  for (let k = 0; k < 8; k++) b.def('sign' + k, plane, basic({ map: signTexture(k), color: new THREE.Color(2.1, 2.1, 2.1), side: THREE.DoubleSide }));
  for (let k = 0; k < 6; k++) b.def('board' + k, plane, basic({ map: boardTexture(k), color: new THREE.Color(1.5, 1.5, 1.5) }));
  b.def('awning', new THREE.BoxGeometry(1, 0.08, 1).rotateX(0.32), std({ color: 0xffffff, roughness: 0.6 }));
  b.def('tank', new THREE.CylinderGeometry(0.5, 0.5, 1, 14), std({ color: C(0x3b332a), roughness: 0.6, metalness: 0.5 }));
  b.def('tubeR', box, basic({ color: new THREE.Color(5, 0.35, 0.2) }));
  b.def('tubeC', box, basic({ color: new THREE.Color(0.25, 3.2, 3.0) }));
  b.def('tubeA', box, basic({ color: new THREE.Color(4.5, 2.6, 0.9) }));
  const arrow = canvasTex(128, 128, x => { x.fillStyle = '#03100a'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#5dffb0'; x.beginPath(); [[64, 112], [20, 62], [46, 62], [46, 16], [82, 16], [82, 62], [108, 62]].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.fill(); }, { repeat: false });
  b.def('arrow', plane, basic({ map: arrow, color: new THREE.Color(1.8, 1.8, 1.8), side: THREE.DoubleSide }));
  b.def('edgeA', box, basic({ color: new THREE.Color(4.5, 1.5, 0.45) })); b.def('edgeB', box, basic({ color: new THREE.Color(0.25, 3.2, 3.0) }));
  b.def('beacon', box, basic({ color: new THREE.Color(4, 0.15, 0.1) }));
  { const slab = new THREE.BoxGeometry(2.7, 0.14, 1.0).translate(0, 0, 0.5), bars = [slab, new THREE.BoxGeometry(2.7, 0.06, 0.06).translate(0, 1.0, 0.97)];
    for (let x = -1.3; x <= 1.31; x += 0.325) bars.push(new THREE.BoxGeometry(0.035, 1.0, 0.035).translate(x, 0.5, 0.97));
    b.def('balcony', mergeSurf(bars), std({ color: C(0x2c2f34), roughness: 0.5, metalness: 0.7 }), { fx: true }); }
  adArt().slice(0, 4).forEach((map, k) => b.def('screen' + k, plane, basic({ map, color: new THREE.Color(1.15, 1.15, 1.15) })));
  defBillboardKit(b, box);
  { const grid = canvasTex(256, 512, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); const q = localRand(19); for (let j = 0; j < 40; j++) for (let i = 0; i < 12; i++) { if (q() < 0.62) continue; x.fillStyle = ['#ffd9a0', '#bfe8ff', '#ffffff', '#ff9ad0'][q() * 4 | 0]; x.globalAlpha = 0.25 + q() * 0.75; x.fillRect(i * 21 + 3, j * 12.8 + 2, 16, 8); } x.globalAlpha = 1; }, { repeat: false });
    b.def('glass', box, std({ color: C(0x0c121c), roughness: 0.12, metalness: 0.85, envMapIntensity: 1.3, emissive: 0xffffff, emissiveMap: grid, emissiveIntensity: 0.9 })); }

  const look = lookFor(), has = defStreetscape(b, plane);
  const tints = (look.tints || ['#ffffff', '#d8d2c6', '#aebbc0', '#d6b8a4', '#b4c4b8', '#e6d4b2']).map(c => new THREE.Color(c));
  const BW = 3.2, FH = 3.4, BASE = 3.8;
  CY.parked = [];
  if (W.map.passo) {
    if (typeof buildPassoSera === 'function') buildPassoSera(scene, b);
    const beam = col => new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color(col[0], col[1], col[2]) }, uInt: { value: 0.08 } } });
    b.def('beam', new THREE.CylinderGeometry(0.06, 1, 1, 16, 1, true), beam([1.0, 0.78, 0.44]), { order: 7, fx: true });
    b.def('spill', new THREE.CylinderGeometry(0.1, 1, 1, 12, 1, true), beam([0.65, 0.72, 0.85]), { order: 7, fx: true });
    b.finish(CM.fallback);
    for (const c of CY.chunks) c.g.traverse(o => { if (o.isInstancedMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; o.updateMatrixWorld(true); } });
    CY.neon = { a: [b.mat('tubeR'), b.mat('tubeA')], b: [b.mat('tubeC')], s: [], beamA: b.mat('beam'), beamB: b.mat('spill') };
    CY.neon.s.forEach(m => { m.userData.base = m.color.clone(); });
    CY.key = new THREE.PointLight(0xffcf88, 1.35, 14, 1.4); scene.add(CY.key);
    CY.lights = [0, 1, 2, 3].map(() => { const p = new THREE.PointLight(0xffc070, 0.8, 28, 1.6); scene.add(p); return p; });
    buildHeadBeams(scene);
    const capacity = MAX_SEEN + CY.parked.length;
    CY.moving = new Fleet(scene, capacity, TRAFFIC_TYPES.length, true);
    CY.road = new RoadFleet(scene, capacity);
    buildGlows(scene);
    new THREE.TextureLoader().load(PHOTO.night_env.map, t => {
      t.encoding = THREE.sRGBEncoding; const pm = new THREE.PMREMGenerator(W.renderer); CY.envRT = pm.fromEquirectangular(t); pm.dispose(); t.dispose(); regenEnv();
    });
    CY.refl = new PlanarMirror();
    W.envExtras = [];
    return;
  }
  buildParked(); // first, so street furniture can keep clear of the parked cars
  for (const side of [-1, 1]) {
    let s = 0;
    while (s < W.L - 8) {
      const bays = 3 + (r() * 4 | 0), width = Math.min(bays * BW, W.L - s), mid = s + width / 2;
      if (goldenGate(mid, width / 2) || placeClear(mid, side, width / 2)) { s += width; continue; }
      const set = look.set, q = posAt(mid, side * (WALK + 0.3 + set)), nx = -side * q.tz, nz = side * q.tx, a = Math.atan2(nx, nz), ax = nz, az = -nx;
      const phase = mid / W.L;
      const shibuya = W.map.city === 'tokyo';
      const st = shibuya ? pick(['metal', 'concrete', 'plaster']) : W.map.city === 'nyc' ? pick(['brick', 'concrete', 'brick']) : pick(styles);
      const tint = pick(tints);
      const floors = 5 + (r() * r() * 18 | 0);
      let top = BASE + floors * FH; const depth = 12, city = cityAt(mid), photo = pickFacade(city, r);
      const at = (u, out) => [q.x + ax * u + nx * out, q.z + az * u + nz * out];
      const put = claimFrontage(s, width, side, set, (key, u, y, out, sx, sy, sz, color, turn = 0, fallback = false) => {
        const p = at(u, out);
        b.put(mid, key, p[0], y, p[1], a + turn, sx, sy, sz, color, fallback);
      });
      const bay = (style, u, y, out, color) => {
        const o = OPEN[style]; put(style + 'Wall', u, y, out, 1, 1, 1, color); put(style + 'Frame', u, y, out, 1, 1, 1);
        put('pane', u + (o[0] + o[1]) / 2, y + (o[2] + o[3]) / 2, out - DEPTH, o[1] - o[0], o[3] - o[2], 1);
      };
      // raiseFacade's first draw is the floor count: bend it so each city has its own skyline
      let first = true; const height = () => (first ? (first = false, Math.pow(r(), look.tall)) : r());
      // held back until the furniture is placed: a scaffolding shed or lantern string replaces the awnings and canopy under it
      const front = [];
      if (photo) { top = raiseFacade((...p) => front.push(p), photo, { width, base: BASE, city, r: height, tint }); put('core', 0, BASE / 2, -depth / 2 - 0.8, width, BASE, depth - 1.7); }
      else put('core', 0, top / 2, -depth / 2 - 0.45, width, top, depth - 0.2);
      // what already stands on the ground floor: [key, u, y, out, sx, sy, sz]
      const low = front.filter(([key, , y, out, , sy, sz]) => key !== 'glowWall' && y - sy / 2 < 2.2 && out + sz / 2 > 0.1);
      const blocked = (u0, u1) => low.some(([, u, , , sx]) => u - sx / 2 < u1 - 0.05 && u + sx / 2 > u0 + 0.05);
      const entry = low.filter(([key, , , , sx]) => key === 'kit' && sx >= 1);
      const door = entry.length ? [Math.min(...entry.map(p => p[1] - p[4] / 2)), Math.max(...entry.map(p => p[1] + p[4] / 2))] : null;
      // each frontage gets its own mix: neon corner strips, balconies, giant screens, roof masts, a glass tower behind
      if (r() < 0.4) r(); else if (r() < 0.3) { r(); r(); } // were light strips; the street's dice still count them
      if (!photo && r() < 0.32) { const col = r() * bays | 0; for (let f = 1; f < Math.min(floors, 9); f++) if (r() < 0.7) put('balcony', -width / 2 + BW * (col + 0.5), BASE + FH * f + 0.02, 0.1, 1, 1, 1); }
      if (r() < look.screen && floors > 5 && width > 8) { const sw = Math.min(width - 1, R(7, 11)); wallBillboard(put, 'screen' + (r() * 4 | 0), R(10, Math.max(10.5, Math.min(top - 4, 20))), sw); }
      if (r() < 0.5) { const u = R(-width / 3, width / 3), h = R(3, 9); put('pipe', u, top + h / 2, -1.2, 0.14, h, 0.14); put('beacon', u, top + h, -1.2, 0.28, 0.28, 0.28); }
      if (r() < 0.45) { const th = R(46, 120), tw = R(9, 18); const k = pick(CITY_FACADES[city]), u = R(-3, 3), back = -depth - R(12, 26); backTower(put, k, u, th, back, tw, tw * 0.8); if (r() < 0.5) r(); }
      r(); const bare = r() < 0.3; // two draws the street layout depends on
      const paint = C(look.join ? look.join[Math.floor(mid / 7) % look.join.length] : '#2a2f33');
      colliderAdd({ kind: 'box', x: q.x - nx * depth / 2, z: q.z - nz * depth / 2, hw: width / 2, hd: depth / 2, c: Math.cos(a), s: Math.sin(a) });
      if (!photo) for (let f = 0; f < floors; f++) {
        for (let i = 0; i < bays; i++) bay(st, -width / 2 + BW * (i + 0.5), BASE + FH * (f + 0.5), 0, tint);
        if (f % (st === 'panel' ? 5 : 3) === 0) put('ledge', 0, BASE + FH * f, 0.22, width, 0.24, 0.5);
      }
      if (!photo) put('ledge', 0, top + 0.25, 0.25, width + 0.3, 0.5, 0.7);
      const shopSpan = bays > 4 ? 2 : bays, names = FASCIA_POOL[city]; // one name per shop, two or three bays wide
      for (let i = 0; i < bays; i += shopSpan) { const n = Math.min(shopSpan, bays - i), id = pick(names); put('glowWall', -width / 2 + BW * (i + n / 2), 3.6, 0.42, BW * n + 1.4, 2.6, 1, signColor(FASCIAS[id])); put('glowFloor', -width / 2 + BW * (i + n / 2), 0.06, 1.5, BW * n + 1.6, 1, 3.6, signColor(FASCIAS[id])); put('fascia', -width / 2 + BW * (i + n / 2), 3.42, 0.325, BW * n - 0.4, 0.66, 1, atlasId(id, FASCIA_CELLS)); }
      shopFronts(put, { width, bays, bw: BW, span: shopSpan, city, blocked, door });
      for (let i = 0; i < bays; i++) { // what stands in front of them
        const u = -width / 2 + BW * (i + 0.5);
        if (r() < 0.14) { if (!blocked(u + 0.1, u + 1.1) && !onParked(at, u + 0.1, u + 1.1, 0.1, 0.82)) { put('metal', u + 0.6, 1.0, 0.45, 1.0, 2.0, 0.7); put('vend', u + 0.6, 1.05, 0.81, 0.86, 1.75, 1); } }
        else if (r() < 0.3) for (let c = 0, n = 1 + (r() * 4 | 0); c < n; c++) { const sz = R(0.35, 0.75), crate = r() < 0.55, cu = u + R(-1.2, 1.2), out = R(0.35, 0.9), turn = crate ? R(-0.5, 0.5) : R(0, 3); if (!blocked(cu - sz / 2, cu + sz / 2) && !onParked(at, cu - sz / 2, cu + sz / 2, out - sz / 2, out + sz / 2)) put(crate ? 'crate' : 'bag', cu, sz * (crate ? 0.5 : 0.34), out, sz, sz, sz, null, turn); }
        r(); if (!bare) r(); // were this file's canopy slab and awning; raiseFacade draws both now
        if (r() < 0.12) r(); // was a tube lamp
      }
      if (!photo) for (let i = 0, n = bays * 2; i < n; i++) { const f = r() * floors | 0; const u = -width / 2 + BW * ((r() * bays | 0) + 0.5) + R(-0.6, 0.6), y = BASE + FH * f + 0.45; put('ac', u, y, 0.3, 0.9, 0.6, 0.55); put('fan', u + 0.14, y, 0.585, 1, 1, 1); put('metal', u, y - 0.36, 0.3, 1.0, 0.05, 0.6); }
      if (!photo) for (let x = -width / 2 + 0.2; x < width / 2; x += 0.55) put('dentil', x, top - 0.12, 0.3, 0.22, 0.24, 0.45);
      if (!photo && bays > 3 && r() < 0.5) { const u = R(-width / 6, width / 6); for (let f = 1; f < Math.min(floors, 8); f++) put('escape', u, BASE + FH * f + 0.05, 0.1, 1, 1, 1); }
      if (!photo) for (let i = 0, n = r() * 3 | 0; i < n; i++) put('dish', R(-width / 2, width / 2), BASE + FH * (r() * floors | 0) + R(0, 2), 0.35, 1, 1, 1, null, R(-0.6, 0.6))
      if (!photo) for (const u of [-width / 2 + 0.25, R(-width / 3, width / 3)]) put('pipe', u, top / 2, 0.2, 0.2, top, 0.2);
      if (!photo && r() < 0.4) for (let f = 1; f < Math.min(floors, 7); f++) { put('metal', 0, BASE + FH * f + 0.1, 0.6, BW * 2, 0.08, 1.2); put('metal', 0, BASE + FH * f + 1.0, 1.18, BW * 2, 0.06, 0.06); }
      for (let i = 0, n = look.blade[0] + (r() * look.blade[1] | 0); i < n; i++) { // blade signs, facing traffic
        const hgt = R(3, 6.5), y = R(5.5, 15), u = R(-width / 2 + 0.5, width / 2 - 0.5), k = pick(BLADE_POOL[city]);
        put('blade', u, y, 1.05, hgt / 4, hgt, 1, atlasId(k, BLADE_CELLS), Math.PI / 2); put('metal', u, y + hgt / 2 + 0.05, 0.6, 0.08, 0.08, 1.2);
        put('glowWall', u, y, 0.45, hgt * 0.85, hgt * 1.5, 1, signColor(BLADES[k]));
      }
      if (city === 'tokyo' || city === 'any') for (let i = 0, n = r() * 3 | 0; i < n; i++) put('fascia', R(-width / 3, width / 3), BASE + FH * (1 + (r() * Math.min(5, floors - 1) | 0)), 0.56, R(3.4, 5.4), R(0.7, 1.0), 1, atlasId(pick(names), FASCIA_CELLS));
      if (!photo && r() < 0.2) for (let i = 1; i < bays; i += 2) put('metal', -width / 2 + BW * i, BASE + floors * FH / 2, 0.3, 0.16, floors * FH, 0.6);
      if (!photo && r() < 0.45) { const u = R(-width / 3, width / 3), h = R(2, 3.6); put('tank', u, top + 1 + h / 2, -2.5, R(2, 3.4), h, R(2, 3.4)); put('metal', u, top + 0.9, -2.5, 1.8, 1, 1.8); }
      if (look.blade[1] > 2 && r() < 0.12 && top > 24) put('blade', R(-width / 4, width / 4), R(14, top - 7), 0.5, R(2, 2.8), R(7, 11), 1, atlasId(pick(BLADE_POOL[city]), BLADE_CELLS));
      if (!photo && r() < 0.4) { // setback tower
        const th = top + R(14, 55), tw = width * 0.65;
        put('core', 0, th / 2, -depth - 3.3, tw, th, 8);
        for (let y = top + FH; y < th - FH; y += FH) for (let i = 0; i < Math.floor(tw / BW); i++) bay(st, -tw / 2 + BW * (i + 0.5), y, -depth + 1.05, tint);
        if (r() < 0.5) put('tubeR', 0, th + 0.3, -depth - 3, 0.5, 0.5, 0.5);
      }
      const covered = dressFront(put, has, { width, bays, bw: BW, floors, top, set, r, at, door });
      for (const p of front) {
        const [, u, y, out, , sy] = p;
        if (!(Math.abs(u) < covered && out > 0.5 && y + sy / 2 > 2.2 && y - sy / 2 < 3.3)) put(...p);
      }
      // where the frontage stands back, its forecourt is paved up to the door
      if (set > 0.4) put('ledge', 0, 0.075, set / 2 + 0.2, width + 0.1, 0.15, set + 0.3);
      if (r() < 0.3) for (const u of [-width / 3, width / 3]) { put('metal', u, BASE + 0.3, 0.75, 0.35, 0.18, 0.3); put('glowWall', u, BASE + 4.6, 0.5, 3.2, 10, 1, C('#ffc98a')); } // architectural floodlights
      s += width + (r() < 0.12 ? R(3, 6) : 0.1);
    }
  }
  const across = (s, y, fn) => { if (goldenGate(s)) return; const q = posAt(s, 0); fn(q, Math.atan2(q.tx, q.tz)); };
  const rx = q => q.tz, rz = q => -q.tx;
  for (let s = 190; s < W.L - 80 && !W.map.landmarks; s += R(230, 340)) across(s, 0, (q, a) => { // skybridges
    const y = R(13, 19); b.put(s, 'metal', q.x, y - 1.7, q.z, a, 27.4, 0.3, 4.2); b.put(s, 'metal', q.x, y + 1.7, q.z, a, 27.4, 0.3, 4.2);
    b.put(s, 'core', q.x, y, q.z, a, 27.4, 3, 3.6);
    for (let u = -11.2; u <= 11.3; u += BW) for (const f of [-1, 1]) b.put(s, 'shopPane', q.x + rx(q) * u + q.tx * f * 1.83, y, q.z + rz(q) * u + q.tz * f * 1.83, a + (f < 0 ? Math.PI : 0), BW - 0.3, 2.3, 1);
  });
  for (let s = 95; s < W.L - 40 && W.map.city !== 'rio'; s += 165) across(s, 0, (q, a) => { // signal gantries
    for (const u of [-8.3, 8.3]) { b.put(s, 'metal', q.x + rx(q) * u, 4.1, q.z + rz(q) * u, a, 0.28, 8.2, 0.28); colliderAdd({ kind: 'circle', x: q.x + rx(q) * u, z: q.z + rz(q) * u, r: 0.2 }); }
    b.put(s, 'metal', q.x, 8.05, q.z, a, 17, 0.2, 0.25); b.put(s, 'metal', q.x, 8.65, q.z, a, 17, 0.1, 0.14);
    for (const u of [-5.25, -1.8, 1.8, 5.25]) { const x = q.x + rx(q) * u, z = q.z + rz(q) * u; b.put(s, 'metal', x, 7.5, z, a, 0.95, 0.95, 0.3); b.put(s, 'arrow', x - q.tx * 0.17, 7.5, z - q.tz * 0.17, a + Math.PI, 0.82, 0.82, 1); }
  });
  for (let s = 20; s < W.L; s += R(16, 34)) across(s, 0, (q, a) => { if (!W.map.landmarks || placeZone(s).city === 'tokyo') b.put(s, 'pipe', q.x, R(9, 16), q.z, a, 0.05, 0.05, 0.05); }); // cable ties
  for (let s = 20; s < W.L; s += R(7, 18)) across(s, 0, (q, a) => { if (!W.map.landmarks || placeZone(s).city === 'tokyo') b.put(s, 'cable', q.x, R(9, 19), q.z, a + R(-0.3, 0.3), 1, R(0.6, 1.5), 1); });
  for (let s = 8; s < W.L; s += 7) for (const sg of [-1, 1]) { const q = posAt(s, sg * (ROAD_HALF + 1.0)); b.put(s, 'pipe', q.x, 0.55, q.z, 0, 0.16, 0.8, 0.16); b.put(s, 'tubeA', q.x, 0.9, q.z, 0, 0.19, 0.07, 0.19); }

  // volumetric cones under every lamp and at storefront height
  const beam = col => new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color(col[0], col[1], col[2]) }, uInt: { value: 0.16 } } });
  b.def('beam', new THREE.CylinderGeometry(0.06, 1, 1, 20, 1, true), beam([1.0, 0.72, 0.38]), { order: 7, fx: true });
  b.def('spill', new THREE.CylinderGeometry(0.1, 1, 1, 14, 1, true), beam([0.45, 0.85, 0.8]), { order: 7, fx: true });
  W.lamps.forEach((l, i) => { const s = 10 + i * 42; b.put(s, 'beam', l.hx, 4.45, l.hz, 0, 4.8, 9, 4.8); b.put(s, 'tubeA', l.hx, 8.85, l.hz, Math.atan2(l.tx, l.tz), 0.74, 0.05, 0.46); if (i % 3 === 1) { const q = posAt(s + 20, -l.side * 11.5); b.put(s, 'spill', q.x, 6, q.z, 0, 3.6, 12, 3.6); } });
  if (W.map.city) buildPlaces(scene);
  buildBillboards(scene);
  b.finish(CM.fallback);
  // the street never moves: do not recompose thousands of matrices every frame
  for (const c of CY.chunks) c.g.traverse(o => { if (o.isInstancedMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; o.updateMatrixWorld(true); } });
  CY.neon = { a: [b.mat('tubeR'), b.mat('tubeA')], b: [b.mat('tubeC')], s: [], beamA: b.mat('beam'), beamB: b.mat('spill') };
  for (let k = 0; k < 8; k++) CY.neon.s.push(b.mat('sign' + k));
  for (let k = 0; k < 6; k++) CY.neon.s.push(b.mat('board' + k));
  for (let k = 0; k < 4; k++) CY.neon.s.push(b.mat('screen' + k));
  CY.neon.s.push(b.mat('fascia'), b.mat('blade'));
  CY.neon.a.push(b.mat('edgeA')); CY.neon.b.push(b.mat('edgeB'));
  CY.neon.s.forEach(m => { m.userData.base = m.color.clone(); });

  CY.key = new THREE.PointLight(0xffd9a0, 1.5, 11, 1.4); scene.add(CY.key);
  CY.lights = [0, 1, 2, 3].map(() => { const p = new THREE.PointLight(0xffb86a, 1.3, 26, 1.6); scene.add(p); return p; });
  // Keep the airborne fleet on the futuristic routes. Ordinary traffic shares one
  // set of road batches between moving cars and the vehicles along the kerb.
  buildHeadBeams(scene);
  const capacity = MAX_SEEN + CY.parked.length;
  CY.moving = new Fleet(scene, capacity, TRAFFIC_TYPES.length, true);
  CY.road = new RoadFleet(scene, capacity);
  buildGlows(scene);
  new THREE.TextureLoader().load(PHOTO.night_env.map, t => {
    t.encoding = THREE.sRGBEncoding; const pm = new THREE.PMREMGenerator(W.renderer); CY.envRT = pm.fromEquirectangular(t); pm.dispose(); t.dispose(); regenEnv();
  });
  CY.refl = new PlanarMirror();
  buildDressing(scene);
  buildScenery(scene);
  // glowing panels for the car's environment reflections
  W.envExtras = [[[5, 3, 1.4], 30, 8, -20], [[0.4, 2.6, 2.4], -30, 12, 5], [[1.3, 0.35, 0.2], 18, 3, 28], [[3, 2.4, 1.6], -8, 30, -12]].map(([c, x, y, z]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); return m; });
}

// ---------- themes: one street kit, four nights, and a slow fade between them ----------
const THEMES = {
  rain: { tod: 4, a: [4.5, 1.5, 0.45], b: [0.25, 3.2, 3.0], s: [1, 1, 1], grade: 1 },
  rio: { tod: 12, a: [4.8, 2.0, 0.4], b: [0.3, 3.4, 1.8], s: [1.3, 1.1, 0.8], grade: 0.25 },
  tokyo: { tod: 13, a: [4.8, 0.35, 2.2], b: [0.2, 2.6, 4.8], s: [1.15, 0.85, 1.4], grade: 0.45 },
  nyc: { tod: 14, a: [4.6, 2.2, 0.6], b: [0.35, 2.2, 4.4], s: [1.05, 1.0, 1.1], grade: 0.35 },
  sf: { tod: 15, a: [4.8, 1.4, 0.35], b: [0.4, 2.6, 3.4], s: [1.2, 0.95, 0.8], grade: 0.2 },
  london: { tod: 8, a: [4.2, 2.0, 0.7], b: [0.5, 1.8, 3.6], s: [1, 1, 1.05], grade: 0.3 },
  paris: { tod: 6, a: [4.8, 2.4, 0.6], b: [0.6, 1.8, 3.2], s: [1.2, 1.0, 0.82], grade: 0.15 },
  dubai: { tod: 2, a: [5.0, 2.2, 0.35], b: [0.2, 3.0, 3.6], s: [1.2, 1.0, 0.8], grade: 0.2 },
  hongkong: { tod: 10, a: [4.8, 0.3, 1.4], b: [0.2, 3.8, 3.0], s: [1.2, 0.9, 1.3], grade: 0.4 },
  sydney: { tod: 5, a: [4.6, 1.8, 0.7], b: [0.3, 2.8, 4.0], s: [1.05, 1.0, 1.1], grade: 0.15 },
  miami: { tod: 16, a: [5.0, 0.35, 1.9], b: [0.2, 3.8, 3.8], s: [1.2, 0.95, 1.2], grade: 0.15 },
  passosera: { tod: 18, a: [3.2, 2.2, 1.1], b: [1.1, 1.4, 1.9], s: [1.05, 0.98, 0.88], grade: 0.12 },
};
const _ca = new THREE.Color(), _cb = new THREE.Color();
// street planting: trees.js supplies this; signs.js, citylife.js and skyline.js wrap it
let buildDressing = () => {};
function setTheme(from, to, t) {
  const A = THEMES[from], Bt = THEMES[to], N = CY.neon;
  const mix = (key, out) => out.setRGB(lerp(A[key][0], Bt[key][0], t), lerp(A[key][1], Bt[key][1], t), lerp(A[key][2], Bt[key][2], t));
  mix('a', _ca); mix('b', _cb);
  N.a.forEach(m => m.color.copy(_ca)); N.b.forEach(m => m.color.copy(_cb));
  N.beamA.uniforms.uCol.value.copy(_ca).multiplyScalar(0.22); N.beamB.uniforms.uCol.value.copy(_cb).multiplyScalar(0.26);
  CY.lights.forEach(p => p.color.copy(_ca).multiplyScalar(1 / Math.max(_ca.r, _ca.g, _ca.b)));
  mix('s', _ca); N.s.forEach(m => m.color.copy(m.userData.base).multiply(_ca));
  CY.grade = lerp(A.grade, Bt.grade, t);
}
let themeDone = false;
function updateTheme() { if (!themeDone) { setTheme(W.map.theme, W.map.theme, 0); themeDone = true; } }

// ---------- parked and moving road vehicles ----------
const FLEET_COLORS = ['#c8930f', '#7e221a', '#1f4452', '#a9adb0', '#17191d', '#33493a', '#8a5a2c', '#d8d4c8'];
const _fo = new THREE.Object3D();
function buildParked() { // set down on the kerbs, both sides
  const r = localRand(555); CY.parked = [];
  for (let s = 30; s < W.L; s += 9 + r() * 22) {
    if (goldenGate(s, 5)) continue;
    const side = r() < 0.5 ? -1 : 1, q = posAt(s, side * 11.6), yaw = Math.atan2(q.tx * side, q.tz * side) + (r() - 0.5) * 0.08, ti = r() * 6 | 0;
    _fo.position.set(q.x, 0.15, q.z); _fo.rotation.set(0, yaw, 0); _fo.scale.setScalar(0.92); _fo.updateMatrix();
    CY.parked.push({ x: q.x, z: q.z, ti, m: _fo.matrix.clone(), color: C(FLEET_COLORS[r() * FLEET_COLORS.length | 0]) });
    colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 1.1 });
  }
}
const MAX_SEEN = 240;
function buildGlows(scene) {
  const g = new THREE.BufferGeometry(), count = MAX_SEEN * 3;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(count), 1));
  CY.halo = new THREE.Points(g, W.glowMat);
  CY.halo.frustumCulled = false;
  CY.halo.renderOrder = 6;
  scene.add(CY.halo);
  const mat = new THREE.MeshBasicMaterial({ map: W.tex.glowTex, color: 0xffffff,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  CY.spill = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, MAX_SEEN * 2);
  CY.spill.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SEEN * 6), 3);
  CY.spill.count = 0;
  CY.spill.frustumCulled = false;
  CY.spill.renderOrder = 3;
  scene.add(CY.spill);
  CY.moving.extras = [CY.halo, CY.spill, CY.road.shadows];
}

const _rearSpill = new THREE.Color(), _frontSpill = new THREE.Color();
const _flashSpill = new THREE.Color(0.75, 0.8, 0.9);
// feed the wall shader the lamps nearest the camera: our own beam first, then heads and tails of close traffic
function wallLights(cars, eye, night) {
  const P = FAC_U.uCarP.value, C3 = FAC_U.uCarC.value, e = camera.matrixWorld.elements, k = 0.25 + 0.75 * night;
  let n = 0, left = Infinity, right = -Infinity, near = Infinity, far = -Infinity;
  const put = (x, y, z, r, g, b) => {
    P[n].set(x, y, z);
    C3[n++].set(r * k, g * k, b * k);
    left = Math.min(left, x); right = Math.max(right, x);
    near = Math.min(near, z); far = Math.max(far, z);
  };
  put(eye.x - e[8] * 14, 0.9, eye.z - e[10] * 14, 0.55, 0.6, 0.72);
  const close = [];
  cars.forEach(c => { const d = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2; if (d < 90 * 90) close.push([d, c]); });
  close.sort((a, b) => a[0] - b[0]);
  for (const [, c] of close) {
    if (n > CAR_LIGHTS - 2) break;
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), L = c.type.len / 2 + 2, hi = c.flash > 0 ? 2.6 : 1, red = c.braking ? 1.8 : 0.6;
    put(c.x + sy * L, 0.8, c.z + cy * L, 0.7 * hi, 0.76 * hi, 0.9 * hi);
    put(c.x - sy * L, 0.9, c.z - cy * L, red, red * 0.04, red * 0.02);
  }
  FAC_U.uCarCount.value = n;
  FAC_U.uCarBounds.value.set(left - 40, near - 40, right + 40, far + 40);
}
function drawHoverTraffic(cars, now, night) {
  const F = CY.moving, road = CY.road;
  F.begin();
  F.strobe(now);
  road.begin();
  const e = camera.matrixWorld.elements, near = camMode === 0 ? 120 : 45;
  const eye = camera.position;
  for (let i = 0; i < CY.parked.length; i++) {
    const c = CY.parked[i], dx = c.x - eye.x, dz = c.z - eye.z, d2 = dx * dx + dz * dz;
    if (d2 > 185 * 185 || (-dx * e[8] - dz * e[10] < -15 && d2 > near * near)) continue;
    road.add(c, c.m, d2, i, true, false, night);
    F.add(c.ti, c.m, c.color, true);
  }
  const attrs = CY.halo.geometry.attributes;
  let k = 0, u = 0;
  const halo = (x, y, z, r, g, b, size) => {
    attrs.position.setXYZ(k, x, y, z);
    attrs.color.setXYZ(k, r, g, b);
    attrs.size.setX(k++, size);
  };
  _frontSpill.setRGB(0.24, 0.27, 0.31).multiplyScalar(night);
  cars.forEach((c, n) => {
    const d2 = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2;
    if (d2 > 320 * 320 || n >= MAX_SEEN) return;
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), L = c.type.len / 2;
    if (c.braking || c.lastDrawSpeed - c.v > 0.025) c.brakeUntil = now + 0.36;
    c.lastDrawSpeed = c.v;
    const braking = now < c.brakeUntil || c.crash > 0;
    _fo.position.set(c.x, 0, c.z);
    _fo.rotation.set(0, c.yaw, 0);
    _fo.scale.setScalar(1);
    _fo.updateMatrix();
    road.add(c, _fo.matrix, d2, n, false, braking, night);
    F.add(c.ti, _fo.matrix, c.color, false, braking, night);
    if (d2 < 85 * 85) {
      // Short red brake spill behind the bumper and a longer pool ahead.
      _rearSpill.setRGB(0.98, 0.018, 0.005).multiplyScalar(braking ? 0.75 : 0.18 * night);
      for (const sign of [-1, 1]) {
        const dz = sign > 0 ? L + 2.15 : -L - 0.56;
        _fo.position.set(c.x + sy * dz, 0.021, c.z + cy * dz);
        _fo.scale.set(c.type.wid * 1.85, 1, sign > 0 ? 7.5 : 3.1);
        _fo.updateMatrix();
        CY.spill.setColorAt(u, sign > 0 ? (c.flash > 0 ? _flashSpill : _frontSpill) : _rearSpill);
        CY.spill.setMatrixAt(u++, _fo.matrix);
      }
    }
    if (d2 < 8 * 8) return;
    const along = (eye.x - c.x) * sy + (eye.z - c.z) * cy;
    const rear = along < -L;
    if (rear || along > L) {
      const offset = (rear ? -1 : 1) * (L + 0.055);
      const bike = c.type.name === 'bike';
      const y = bike ? (rear ? 0.8 : 1.05) : c.type.name === 'suv' ? 1.04 : c.type.slow ? 0.93 : 0.74;
      for (const side of bike ? [0] : [-1, 1]) { // a motorcycle has one lamp at each end
        const x = c.x + sy * offset + cy * side * c.type.wid * 0.32;
        const z = c.z + cy * offset - sy * side * c.type.wid * 0.32;
        if (rear) halo(x, y, z, braking ? 1.9 : 0.8, 0.035, 0.013, braking ? 19 : 9);
        else halo(x, y - 0.1, z, 0.8, 0.88, 1, c.flash > 0 && (now * 4) % 1 < 0.6 ? (bike ? 30 : 46) : bike ? 9 : 14);
      }
    }
    if (c.blink && (now * 1.8) % 1 < 0.55) { // amber indicator, front and rear corners
      for (const end of [-L - 0.06, L + 0.06]) halo(c.x + sy * end + cy * c.blink * c.type.wid * 0.46, 0.86, c.z + cy * end - sy * c.blink * c.type.wid * 0.46, 1.5, 0.62, 0.02, 17);
    }
    if (c.type.name === 'police' || c.type.name === 'ambulance') {
      const blue = Math.floor(now * 5) % 2;
      halo(c.x, c.type.name === 'police' ? 1.55 : 2.6, c.z, blue ? 0.1 : 1, 0.12, blue ? 1 : 0.08, 38);
    }
  });
  road.end();
  F.end();
  wallLights(cars, eye, night);
  CY.spill.count = u;
  if (u) {
    CY.spill.instanceMatrix.needsUpdate = true;
    CY.spill.instanceColor.needsUpdate = true;
  }
  CY.halo.geometry.setDrawRange(0, k);
  attrs.position.needsUpdate = attrs.color.needsUpdate = attrs.size.needsUpdate = true;
}

// ---------- planar reflection ----------
class PlanarMirror {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
    this.cam = new THREE.PerspectiveCamera(); this.mat = new THREE.Matrix4();
    this.wet = { value: 0 };
    this.u = { tRefl: { value: this.rt.texture }, uReflMat: { value: this.mat }, uReflT: { value: 0 } };
    this.plane = new THREE.Plane(); this.clip = new THREE.Vector4(); this.q = new THREE.Vector4(); this.look = new THREE.Vector3(); this.up = new THREE.Vector3(); this.on = true;
  }
  size(w, h) { const k = Math.min(0.5, 640 / w); this.rt.setSize(Math.max(64, w * k | 0), Math.max(64, h * k | 0)); } // ripples hide the detail past this
  apply(mat, strength, grain) {
    const road = grain === 'asphalt';
    const wet = this.wet;
    const own = !road && grain === 'paving' && pavingTex(W.map.city);
      // a city's own paving must not have the brick scan's joints laid over it
      const albedo = photoTex(road ? 'road_track' : own ? 'concrete' : grain, 'map');
    const roughness = road ? photoTex('road_track', 'rough') : null;
    if (own) { mat.map = own; mat.color.setScalar(lookFor().walk); }
    if (road) {
      // The standard shader provides the tangent frame. Sample the scan in metres below.
      mat.normalMap = photoTex('road_track', 'nor');
    }
    mat.customProgramCacheKey = () => 'planar-' + grain;
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.u, {
        uReflK: { value: strength }, uSurfaceWet: wet,
        tGrain: { value: albedo }, tGrainR: { value: roughness }
      });
      sh.vertexShader = 'uniform mat4 uReflMat; varying vec4 vRefl; varying vec3 vRW;\n' +
        sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 rw = modelMatrix * vec4(transformed,1.0); vRW = rw.xyz; vRefl = uReflMat * rw;');
      sh.fragmentShader = `uniform sampler2D tRefl, tGrain, tGrainR;
uniform float uReflK, uReflT, uSurfaceWet;
varying vec4 vRefl; varying vec3 vRW;
float rn(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vnz(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(rn(i),rn(i+vec2(1,0)),f.x), mix(rn(i+vec2(0,1)),rn(i+vec2(1,1)),f.x), f.y); }
` + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
  ${road ? `
  // One photo tile covers roughly two metres. The authored road map still supplies tyre wear.
  vec2 grainUV = vUv * vec2(${ROAD_HALF},20.0);
  vec3 aggregate = pow(texture2D(tGrain, grainUV).rgb, vec3(2.2));
  float edge = smoothstep(0.41, 0.50, abs(vUv.x - 0.5));
  float wear = vnz(vec2(vUv.x * 6.0, vUv.y * 9.0));
  diffuseColor.rgb *= (0.65 + aggregate * 3.0) * mix(0.85, 1.14, wear);
  diffuseColor.rgb *= mix(1.0, mix(0.73, 1.15, wear), edge);
  // two wheel paths a lane, rubbered dark and polished
  float lat = abs(vUv.x - 0.5) * ${(ROAD_HALF * 2).toFixed(2)};
  float track = (1.0 - smoothstep(0.1, 0.46, abs(abs(mod(lat, 3.6) - 1.8) - 0.8))) * step(lat, 7.2) * (0.55 + 0.45 * vnz(vec2(vRW.x * 0.07, vRW.z * 0.07)));
  diffuseColor.rgb *= 1.0 - 0.17 * track;
  ` : `
  vec2 grainUV = vRW.xz * 0.28;
  diffuseColor.rgb *= pow(texture2D(tGrain, grainUV).rgb, vec3(2.2)) * 4.5;
  `}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  float water = 0.0;
  ${road ? `
  float dip = vnz(vRW.xz * 0.15) * 0.72 + vnz(vRW.xz * 0.58) * 0.28;
  float pool = smoothstep(0.64, 0.74, dip + edge * 0.19 - (1.0 - uSurfaceWet) * 0.38);
  water = pool * uSurfaceWet * (1.0 - 0.55 * track);
  float scanRough = texture2D(tGrainR, grainUV).r;
  float dryRough = clamp(0.33 + scanRough * 0.45 + roughnessFactor * 0.14, 0.62, 0.96);
  roughnessFactor = mix(mix(dryRough - 0.1 * track, 0.62 + 0.22 * scanRough - 0.24 * track, uSurfaceWet), 0.065, water);
  diffuseColor.rgb *= mix(1.0, 0.68, uSurfaceWet) * mix(1.0, 0.70, water);
  ` : `
  water = uSurfaceWet * 0.28;
  roughnessFactor = mix(roughnessFactor, 0.32, water);
  `}`)
        .replace('#include <normal_fragment_maps>', road ?
          THREE.ShaderChunk.normal_fragment_maps
            .replace('vec3 mapN = texture2D( normalMap, vUv )', 'vec3 mapN = texture2D( normalMap, grainUV )')
            .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - water * 0.92);') :
          '#include <normal_fragment_maps>')
        .replace('#include <tonemapping_fragment>', `{
  if (uSurfaceWet > 0.01 && vRefl.w > 0.0) {
    vec2 p = vRW.xz * 2.3;
    vec2 ripple = vec2(sin(p.x + p.y * 0.4 + uReflT * 3.2), cos(p.y - p.x * 0.6 - uReflT * 2.8));
    vec2 ruv = vRefl.xy / vRefl.w + ripple * (0.0012 * water);
    float border = min(min(ruv.x, 1.0-ruv.x), min(ruv.y, 1.0-ruv.y));
    float bias = roughnessFactor * 5.5;
    // wet tarmac draws lamps and neon out toward the driver; puddles hold them sharp
    float drag = 0.008 + roughnessFactor * 0.06;
    vec3 rf = texture2D(tRefl, clamp(ruv, vec2(0.0), vec2(1.0)), bias).rgb * 0.46
      + texture2D(tRefl, clamp(ruv + vec2(0.0, drag), vec2(0.0), vec2(1.0)), bias).rgb * 0.3
      + texture2D(tRefl, clamp(ruv + vec2(0.0, drag * 2.4), vec2(0.0), vec2(1.0)), bias).rgb * 0.24;
    float cosv = clamp(normalize(cameraPosition - vRW).y, 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - cosv, 5.0);
    float strength = ${road ? 'mix(0.095 * uSurfaceWet, 0.92, water)' : 'water'};
    gl_FragColor.rgb += min(rf, vec3(5.0)) * fresnel * strength * uReflK * smoothstep(0.0, 0.035, border);
  }
}
#include <tonemapping_fragment>`);
    };
    mat.needsUpdate = true;
  }
  // mirror the camera below y=0, with an oblique near plane so nothing under the road leaks in
  render(renderer, scene, camera, hide) {
    if (!this.on) return;
    const v = this.cam; camera.updateMatrixWorld();
    v.position.copy(camera.position); v.position.y = -v.position.y;
    this.look.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position); this.look.y = -this.look.y;
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion); this.up.y = -this.up.y; v.up.copy(this.up); v.lookAt(this.look);
    v.far = camera.far; v.updateMatrixWorld(); v.projectionMatrix.copy(camera.projectionMatrix);
    this.mat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    this.plane.set(this.up.set(0, 1, 0), -0.03).applyMatrix4(v.matrixWorldInverse);
    const c = this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), e = v.projectionMatrix.elements, q = this.q;
    q.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w;
    const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; });
    const old = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, v); renderer.setRenderTarget(old);
    hide.forEach((o, i) => { o.visible = was[i]; });
  }
}

const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(new THREE.Vector3(), 100);
function cullChunks(view, far, detail) { // only the blocks this camera can see; small hardware only nearby
  view.updateMatrixWorld(); _fr.setFromProjectionMatrix(_pm.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse));
  const p = _sph.center.setFromMatrixPosition(view.matrixWorld).clone(); // a reflection face sits at (0,0,0) inside its cube camera
  for (const c of CY.chunks) {
    const d2 = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; _sph.center.set(c.x, 30, c.z); c.g.visible = d2 < far * far && (d2 < 90 * 90 || _fr.intersectsSphere(_sph));
    if (c.g.visible) for (const m of c.g.children) if (m.userData.fx && m.material.type !== 'ShaderMaterial') m.visible = d2 < detail * detail;
  }
}
function updateCanyon(dt, view, ps) {
  CY.time += dt; CY.refl.u.uReflT.value = CY.time;
  SIGN_SPILL.opacity = 0.05 + 0.45 * (W.tod ? W.tod.night : 1);
  FAC_U.uTime.value = CY.time; if (W.sun) FAC_U.uSunV.value.copy(W.sun.position).sub(W.sun.target.position).normalize(); FAC_U.uWin.value = 0.12 + (W.tod ? W.tod.win : 1) * 0.95;
  const cam = view.position; cullChunks(view, 310, 130); cullPlaces(cam.x, cam.z); updateScenery(dt, view, ps);
  W.camX = cam.x; W.camZ = cam.z; updateBillboards(dt); updateHeadBeams();
  if (CY.ticker) CY.ticker.offset.x = (CY.time * 0.045) % 1;
  CY.key.position.set(cam.x, cam.y + 0.7, cam.z); CY.key.intensity = cam.y < 1.9 ? 0.12 : 1.5;
  const i = Math.floor((((ps - 10) % W.L) + W.L) % W.L / 42);
  CY.lights.forEach((p, k) => { const l = W.lamps[(i + k + W.lamps.length) % W.lamps.length]; p.position.set(l.hx, 7.5, l.hz); });
}
