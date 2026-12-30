'use strict';
// ---------- buildings: towers, readable shopfronts, lit interiors (walls and windows: architecture.js) ----------
// Loaded before canyon.js. canyon.js calls defBuildingKit() once, then pickFacade()/raiseFacade() per frontage.

// ---------- shop signs: real words, one texture atlas, one draw call per block ----------
const FASCIAS = [
  ['LUCKY NOODLE HOUSE', '#7a0f14', '#ffe2a0', 'nt'], ['24H PHARMACY', '#0c5a3a', '#eafff4', 'nst'], ['CORNER DELI & GROCERY', '#114a22', '#ffe95a', 'n'], ['Hudson Books', '#221a14', '#f3dcb0', 'ns'],
  ['PAWN  ·  GOLD  ·  LOANS', '#151515', '#ffc83a', 'n'], ['SAL’S PIZZA', '#b3161c', '#fffaf0', 'ns'], ['BLUE NOTE BAR', '#0a1230', '#7fc4ff', 'nst'], ['Kestrel Coffee', '#20302c', '#f0e6d2', 'nst'],
  ['SHOE REPAIR', '#2b2b30', '#ffffff', 'n'], ['BAY CITY RECORDS', '#141414', '#ff8a3a', 's'], ['FERRY STREET OYSTERS', '#123a4a', '#f4efe0', 's'], ['MISSION TAQUERIA', '#b84a12', '#fff3c4', 's'],
  ['GOLDEN STATE CYCLES', '#1b2f52', '#ffd24a', 's'], ['NAILS & SPA', '#5a1a46', '#ffd6ee', 'ns'], ['LAUNDROMAT', '#dfe8ec', '#1554a0', 'ns'], ['MOTOR PARTS', '#c8201c', '#ffffff', 'ns'],
  ['ラーメン 横丁', '#8c1016', '#fff2d0', 't'], ['居酒屋 さくら', '#2a1610', '#ffcf7a', 't'], ['薬局  DRUG', '#f4f4ee', '#c4151c', 't'], ['カラオケ館', '#35106a', '#ffec5a', 't'],
  ['喫茶 ルノワール街', '#1f1a16', '#e9cf9a', 't'], ['牛丼 二十四時間', '#d8621a', '#fffdf2', 't'], ['ゲームセンター', '#0b1f66', '#6ff0ff', 't'], ['寿司 海', '#0e2a3c', '#ffffff', 't'],
  ['本  BOOKS', '#0f5a4a', '#ffffff', 't'], ['焼肉 炎', '#160c0a', '#ff6a2a', 't'], ['カメラ  CAMERA', '#f2c81e', '#16130a', 't'], ['ホテル  HOTEL', '#111a2a', '#f7e9c6', 'nst'],
  ['VISCERAL GARAGE', '#0d0d10', '#ff2f6d', 'nstrmlpdhy'], ['NIGHT LEAGUE', '#12091c', '#b48aff', 'nstrmlpdhy'], ['STATION CAFE', '#3a2418', '#ffe0a8', 'nstrmlpdhy'], ['MARKET', '#e8e4d8', '#1f5a2c', 'nstmlpdhy'],
  ['PADARIA DO SOL', '#7a3a10', '#fff0c8', 'r'], ['LANCHONETE CARIOCA', '#0a6a3a', '#ffe23a', 'r'], ['FARMÁCIA 24H', '#f4f6f4', '#0a7a3c', 'r'], ['AÇAÍ DA PRAIA', '#3a0f52', '#ffd4ff', 'r'],
  ['CHURRASCARIA BRASA', '#4a0e08', '#ffb45a', 'r'], ['MERCADO ATLÂNTICO', '#0c3a6a', '#ffffff', 'r'], ['CAFÉ IPANEMA', '#1f2a24', '#f3e2bc', 'r'], ['BOSSA NOVA DISCOS', '#141018', '#5fe8d0', 'r'],
  ['THE RED LION', '#3a0c0c', '#f4d488', 'l'], ['FISH & CHIPS', '#0c2a5a', '#ffffff', 'ly'], ['NEWS AGENT', '#c8201c', '#ffffff', 'l'], ['TEA ROOMS', '#1f3a2a', '#f0e6c8', 'l'],
  ['BOULANGERIE', '#3a2410', '#ffe6b0', 'p'], ['CAFÉ DE FLORE', '#0f3a24', '#f4e8c8', 'p'], ['PHARMACIE', '#eef4ee', '#0a7a3c', 'p'], ['LIBRAIRIE', '#141c3a', '#e8dcc0', 'p'],
  ['مقهى  GOLD CAFE', '#2a1c08', '#ffd46a', 'd'], ['صيدلية  PHARMACY', '#0c4a3a', '#ffffff', 'd'], ['SOUK SPICES', '#6a2a0c', '#ffe0b0', 'd'], ['PEARL JEWELLERS', '#101828', '#ffe9a8', 'd'],
  ['茶餐廳', '#0c4a34', '#fff4d8', 'h'], ['藥房  DISPENSARY', '#f4f4ee', '#c4151c', 'h'], ['金行  GOLD', '#8c1016', '#ffd86a', 'h'], ['點心  DIM SUM', '#2a1208', '#ffb45a', 'h'],
  ['FLAT WHITE CO', '#2a2018', '#f4e4c8', 'y'], ['HARBOUR SURF', '#06304a', '#aef4ff', 'y'], ['THE BOTTLE SHOP', '#14241a', '#ffd23a', 'y'], ['MEAT PIES', '#7a3008', '#fff0d0', 'y'],
  ['CUBAN COFFEE WINDOW', '#8a1a14', '#fff2d8', 'm'], ['OCEAN DRIVE SURF CO', '#0a4a63', '#aef4ff', 'm'], ['FLAMINGO LOUNGE', '#3a0a3a', '#ff8ad0', 'm'], ['KEY LIME KITCHEN', '#2a5a1a', '#f4ffd0', 'm'],
  ['ART DECO GALLERY', '#101418', '#ffd9a0', 'm'], ['SUNGLASS HOUSE', '#f2ead8', '#1a5a7a', 'm'], ['STONE CRAB BAR', '#7a2a1a', '#ffe8d0', 'm'], ['PALM PHARMACY', '#0c5a52', '#eafffb', 'm'],
];
const BLADES = [
  ['HOTEL', '#12060a', '#ff4a3a', 'nslyd'], ['BAR', '#0a0d14', '#54e0ff', 'nstlydp'], ['PARKING', '#0c2a6a', '#ffffff', 'nslyd'], ['DINER', '#101010', '#ffb13d', 'nslyd'], ['PIZZA', '#b3161c', '#ffffff', 'n'], ['JAZZ', '#0c0a18', '#ff5ab0', 'nslyd'], ['LOANS', '#0f0f0f', '#ffd23a', 'n'], ['CINEMA', '#14060c', '#ffdf8a', 'nslyd'],
  ['居酒屋', '#8c1016', '#fff4d8', 't'], ['カラオケ', '#2a0c5a', '#ffe85a', 't'], ['ラーメン', '#f2ecdc', '#c0141a', 't'], ['薬', '#0d6a44', '#ffffff', 't'], ['ホテル', '#0a0d14', '#ff5ab0', 't'], ['焼鳥', '#1a0c08', '#ff9a3a', 't'], ['麻雀', '#0d3a2a', '#d8ffe8', 't'], ['喫茶', '#17120e', '#ffcf8a', 't'],
  ['TABAC', '#7a0a10', '#ffffff', 'p'], ['BISTRO', '#0c1c14', '#ffd9a0', 'p'], ['مطعم', '#0a2a3a', '#ffd46a', 'd'], ['فندق', '#1a0a2a', '#8ff0ff', 'd'],
  ['大酒店', '#8c1016', '#ffe08a', 'h'], ['麵家', '#0a3a2a', '#f4ffe0', 'h'], ['押', '#c4151c', '#fff6d0', 'h'], ['夜總會', '#2a0650', '#ff7ae0', 'h'],
  ['PRAIA', '#0a4a63', '#aef4ff', 'r'], ['SAMBA', '#5a0a3a', '#ffd23a', 'r'], ['HOTEL', '#0a3a22', '#f4ffd8', 'r'], ['SUCOS', '#a84a08', '#ffffff', 'r'],
  ['SURF', '#0a2a4a', '#54f0e0', 'm'], ['MOTEL', '#2a0a2a', '#ff7ac8', 'm'], ['CUBANO', '#7a120c', '#ffe6a0', 'm'], ['DECO', '#101014', '#7fd8ff', 'm'],
];
const CITY_KEY = { nyc: 'n', tokyo: 't', sf: 's', rio: 'r', miami: 'm', london: 'l', paris: 'p', dubai: 'd', hongkong: 'h', sydney: 'y' };
const poolFor = (list, city) => list.map((e, i) => (city === 'any' || e[3].includes(CITY_KEY[city]) ? i : -1)).filter(i => i >= 0);
const FASCIA_POOL = {}, BLADE_POOL = {};
for (const c of [...Object.keys(CITY_KEY), 'any']) { FASCIA_POOL[c] = poolFor(FASCIAS, c); BLADE_POOL[c] = poolFor(BLADES, c); }

function atlasMaterial(map, cols, rows, gain) { // instance colour red channel carries the atlas cell
  const m = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(gain, gain, gain), side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `
  { float id = floor(instanceColor.r * ${cols * rows}.0 + 0.5); vUv = (uv + vec2(mod(id, ${cols}.0), ${rows - 1}.0 - floor(id / ${cols}.0))) / vec2(${cols}.0, ${rows}.0); }`)
      .replace('#include <color_vertex>', 'vColor = vec3(1.0);');
    // the back of a sign shows the same text the right way round
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
  { vec2 k = vUv * vec2(${cols}.0, ${rows}.0); if (!gl_FrontFacing) k.x = 2.0 * floor(k.x) + 1.0 - k.x;
    diffuseColor *= mapTexelToLinear(texture2D(map, k / vec2(${cols}.0, ${rows}.0), 0.0)); }`);
  };
  m.customProgramCacheKey = () => 'atlas' + cols + 'x' + rows;
  return m;
}
const FASCIA_CELLS = 68, BLADE_CELLS = 32;
const atlasId = (i, n) => new THREE.Color(i / n, 0, 0);
const SIGN_FONT = '"Helvetica Neue", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", Arial, sans-serif';
function fasciaAtlas() { // 4 x 8 cells of 512 x 96
  return canvasTex(2048, 1632, x => {
    FASCIAS.forEach(([text, bg, fg], i) => {
      const cx = (i % 4) * 512, cy = (i / 4 | 0) * 96;
      x.save(); x.beginPath(); x.rect(cx, cy, 512, 96); x.clip();
      const g = x.createLinearGradient(0, cy, 0, cy + 96); g.addColorStop(0, bg); g.addColorStop(1, '#000'); x.fillStyle = bg; x.fillRect(cx, cy, 512, 96); x.globalAlpha = 0.35; x.fillStyle = g; x.fillRect(cx, cy, 512, 96); x.globalAlpha = 1;
      x.strokeStyle = fg; x.globalAlpha = 0.55; x.lineWidth = 3; x.strokeRect(cx + 7, cy + 7, 498, 82); x.globalAlpha = 1;
      x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${i % 3 === 0 ? '900' : i % 3 === 1 ? '700' : 'italic 700'} 50px ${SIGN_FONT}`; x.fillText(text, cx + 256, cy + 51, 460);
      x.restore();
    });
  }, { repeat: false, aniso: 8 });
}
function bladeAtlas() { // 8 x 2 cells of 128 x 512, letters stacked
  return canvasTex(1024, 2048, x => {
    BLADES.forEach(([text, bg, fg], i) => {
      const cx = (i % 8) * 128, cy = (i / 8 | 0) * 512, ch = [...text], step = Math.min(118, 450 / ch.length);
      x.fillStyle = bg; x.fillRect(cx, cy, 128, 512); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(cx + 9, cy + 9, 110, 494);
      x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${Math.min(88, step * 0.86) | 0}px ${SIGN_FONT}`;
      ch.forEach((c, k) => x.fillText(c, cx + 64, cy + 256 + (k - (ch.length - 1) / 2) * step, 96));
    });
  }, { repeat: false, aniso: 8 });
}

// ---------- shop windows: each pane looks into a lit room with stock, counters and customers ----------
function shopGlass() {
  const m = new THREE.MeshStandardMaterial({ color: C(0x080c10), roughness: 0.06, metalness: 0.5, envMapIntensity: 1.0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vSW, vST, vSN, vSC; varying vec2 vSS, vSU;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  mat4 im = modelMatrix * instanceMatrix;
  vSW = (im * vec4(position, 1.0)).xyz; vSC = im[3].xyz; vST = normalize(im[0].xyz); vSN = normalize(im[2].xyz); vSS = vec2(length(im[0].xyz), length(im[1].xyz)); vSU = uv;`);
    sh.fragmentShader = `varying vec3 vSW, vST, vSN, vSC; varying vec2 vSS, vSU;
float sh1(vec3 p){ return fract(sin(dot(floor(p*3.0+0.5), vec3(12.989,78.233,37.719)))*43758.545); }
float sh2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.545); }
vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.0,0.667,0.333))*6.0-3.0)-1.0, 0.0, 1.0); }
` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    float id = sh1(vSC), id2 = sh1(vSC.zxy+7.0), id3 = sh1(vSC.yzx+3.0);
    vec3 v = vSW - cameraPosition;
    vec3 d = normalize(vec3(dot(v,vST), v.y, -dot(v,vSN))); d.z = max(d.z, 0.03);
    d.x = abs(d.x) < 1e-3 ? 1e-3 : d.x; d.y = abs(d.y) < 1e-3 ? 1e-3 : d.y;
    vec3 size = vec3(vSS.x*1.25, vSS.y*1.12, 4.0 + 2.5*id2);
    vec3 p = vec3((vSU.x-0.5)*vSS.x, (vSU.y-0.5)*vSS.y, 0.0);
    vec3 tt = (vec3(sign(d.x), sign(d.y), 1.0)*size*vec3(0.5,0.5,1.0) - p)/d;
    float t = min(min(tt.x, tt.y), tt.z);
    vec3 q = p + d*t, n = q/size;
    vec3 warm = mix(vec3(1.0,0.72,0.42), vec3(0.82,0.95,1.0), step(0.55,id2));
    vec3 paint = mix(vec3(0.72,0.66,0.56), 0.35+0.5*hue(id3), 0.45);
    vec3 c = paint*0.55;
    if (n.y > 0.49) { // ceiling with light panels
      vec2 g = abs(fract(vec2(q.x*0.75, q.z*0.6))-0.5); c = mix(paint*0.35, vec3(2.6), step(max(g.x*1.0, g.y*2.6), 0.24));
    } else if (n.y < -0.49) { // tiled floor
      vec2 g = floor(q.xz*1.6); c = mix(vec3(0.12), vec3(0.3), mod(g.x+g.y, 2.0));
    } else if (id3 < 0.42) { // cafe, salon or office: panelled wall, picture lights, framed prints
      vec2 w = abs(n.x) > 0.49 ? vec2(q.z, q.y) : vec2(q.x, q.y);
      vec2 f = vec2(fract(w.x*0.8)-0.5, w.y-0.15); float frame = step(abs(f.x), 0.26)*step(abs(f.y), 0.32), art = step(abs(f.x), 0.22)*step(abs(f.y), 0.28);
      c = paint*(0.55+0.75*exp(-3.5*length(vec2(f.x, w.y-0.75)))); c = mix(c, vec3(0.05), frame);
      c = mix(c, 0.12+0.5*mix(vec3(0.5), hue(sh2(vec2(floor(w.x*0.8), id))), 0.4), art); c *= mix(0.55, 1.0, step(-size.y*0.14, w.y));
    } else { // shelves of stock on the walls
      vec2 w = abs(n.x) > 0.49 ? vec2(q.z, q.y) : vec2(q.x, q.y);
      vec2 s = vec2(w.x*(3.0+6.0*id2), (w.y+size.y*0.5)*(2.0+1.4*id)); vec2 cell = floor(s), f = fract(s);
      float h = sh2(cell+floor(id*90.0)), stock = step(h, 0.82)*step(0.12, f.x)*step(f.x, 0.88)*step(f.y, 0.45+0.4*h);
      c = mix(paint*0.3, mix(vec3(0.55), hue(sh2(cell+3.0)), 0.12+0.3*id)*(0.22+0.62*h), stock);
      c = mix(c, vec3(0.62), step(0.94, f.y));
      if (id3 > 0.62 && n.z > 0.98) c = mix(paint*0.7, vec3(1.5), step(length(vec2(n.x*1.6, n.y-0.12)), 0.18)); // plain back wall with a lit emblem
    }
    // a counter and one or two people stand part-way in
    float zc = size.z*0.45, tc = zc/d.z;
    if (tc < t) {
      vec2 a = p.xy + d.xy*tc; float foot = a.y + size.y*0.5;
      if (foot < 0.95 && a.x*(id > 0.5 ? 1.0 : -1.0) > -0.1) { c = paint*0.4 + 0.12*step(0.88, foot); t = tc; }
      for (int k = 0; k < 2; k++) {
        float fk = float(k); if (sh1(vSC+fk*5.0+1.0) > 0.6) continue;
        float px = (sh1(vSC+fk*3.0)-0.5)*size.x*0.7; vec2 b = vec2(a.x-px, foot);
        float body = step(abs(b.x), 0.2+0.05*step(b.y,1.4)-0.12*smoothstep(1.35,1.5,b.y))*step(b.y,1.5), head = step(length(b-vec2(0.0,1.62)), 0.115);
        if (body+head > 0.0) { c = mix(0.10+0.35*hue(sh1(vSC+fk+9.0)), vec3(0.42,0.28,0.2), head); t = tc; }
      }
    }
    c *= warm*(1.05 - 0.42*clamp(t/8.0, 0.0, 1.0));
    float open = step(id, 0.8);
    float slat = 0.5 + 0.5*smoothstep(0.2, 0.5, abs(fract(vSU.y*vSS.y*7.0)-0.5)*2.0);
    vec3 shut = vec3(0.045,0.05,0.055)*slat;
    float curb = smoothstep(0.0, 0.1, vSU.y); // stall riser shadow
    totalEmissiveRadiance += mix(shut, c*(0.5+0.55*id2)*mix(0.35,1.0,curb), open);
  }`);
  };
  m.customProgramCacheKey = () => 'shopglass';
  return m;
}

function defBuildingKit(b, box, plane) {
  for (const key of new Set(CITY_FACADES[cityAt()])) b.def(key, box, facadeMaterial(key), { recv: true });
  const trim = (hex, photo, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: C(hex), map: photoTex(photo, 'map'), normalMap: photoTex(photo, 'nor'), roughness: 0.75 }, o));
  b.def('trimBrick', box, trim(0xc9a08c, 'concrete'), { recv: true });
  b.def('trimLime', box, trim(0xf2e6c8, 'concrete'), { recv: true });
  b.def('trimStone', box, trim(0xb9bdc0, 'concrete'), { recv: true });
  b.def('trimDark', box, new THREE.MeshStandardMaterial({ color: C(0x23272c), roughness: 0.36, metalness: 0.7, envMapIntensity: 1.1 }), { recv: true });
  const pad = canvasTex(256, 256, x => { x.fillStyle = '#3a3d40'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#ffd23a'; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 96, 0, TAU); x.stroke(); x.fillStyle = '#f2f2ee'; for (const [l, t, w, h] of [[80, 72, 24, 112], [152, 72, 24, 112], [80, 116, 96, 24]]) x.fillRect(l, t, w, h); }, { repeat: false });
  b.def('helipad', box, new THREE.MeshStandardMaterial({ map: pad, roughness: 0.7, emissive: 0xffffff, emissiveMap: pad, emissiveIntensity: 0.25 }));
  b.def('fascia', plane, atlasMaterial(fasciaAtlas(), 4, 17, 1.3));
  b.def('blade', plane, atlasMaterial(bladeAtlas(), 8, 4, 1.7));
  b.def('storefront', plane, shopGlass());
  // timber water tank with a conical lid on a steel frame
  { const parts = [new THREE.CylinderGeometry(1.5, 1.5, 3, 16).translate(0, 4, 0), new THREE.ConeGeometry(1.75, 1.1, 16).translate(0, 6.05, 0)];
    for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(new THREE.BoxGeometry(0.16, 2.5, 0.16).translate(x, 1.25, z));
    for (const y of [2.9, 4, 5.1]) parts.push(new THREE.TorusGeometry(1.52, 0.04, 5, 20).rotateX(Math.PI / 2).translate(0, y, 0));
    b.def('waterTank', mergeSurf(parts), trim(0x6a4c36, 'rust')); }
}
const cityAt = () => W.map.city || 'any';
let SIGN_SPILL = null; // additive glow on walls and pavement around anything lit; canyon.js fades it with the daylight
const signColor = e => { const bg = C(e[1]), hsl = {}; bg.getHSL(hsl); return hsl.s > 0.5 && hsl.l > 0.2 ? bg : C(e[2]); };
function defStreetDetail(b, plane) {
  const soft = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 63); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#777'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { repeat: false });
  SIGN_SPILL = new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
  b.def('glowWall', plane, SIGN_SPILL, { order: 3 });
  b.def('glowFloor', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), SIGN_SPILL, { order: 3 });
  // a slate roof with sloped sides
  const roof = new THREE.BoxGeometry(1, 1, 1), p = roof.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.9); p.setZ(i, p.getZ(i) * 0.74); }
  roof.computeVertexNormals();
  b.def('mansard', roof, new THREE.MeshStandardMaterial({ color: C(0x3d4654), roughness: 0.42, metalness: 0.55, envMapIntensity: 1.1 }));
}

// what a roof and a wall collect: plant, ducts, chimneys, dormers, crowns, conduit and cameras
function dressBuilding(put, o) { // { key, width, city, r, y, inset, floors, front, base }
  const { key, width, city, r, y, inset, floors, front, base } = o, f = FACADES[key], R = (a, c) => a + (c - a) * r(), half = width / 2;
  for (let i = 0, n = 1 + (r() * 3 | 0); i < n; i++) { // roof plant and its duct
    const u = R(-half + 1.2, half - 1.2), z = -inset - R(1.6, 8), w = R(1.2, 2.6);
    put('ac', u, y + 0.95, z, w, 0.9, 1.4); put('trimDark', u, y + 1.5, z, w * 0.7, 0.2, 1); put('pipe', u + w * 0.6, y + 1.1, z, 0.35, 1.2, 0.35);
  }
  if (!inset) for (let x = -half + 0.2; x < half; x += 1.6) put('metal', x, y + 1.1, -0.1, 0.05, 1.0, 0.05); // roof rail
  if (!inset) put('metal', 0, y + 1.6, -0.1, width - 0.3, 0.05, 0.05);
  if (['london', 'paris', 'nyc', 'sydney', 'sf'].includes(city) && f.wall) for (let i = 0, n = 1 + (r() * 3 | 0); i < n; i++) {
    const u = R(-half + 0.8, half - 0.8), z = -inset - R(2, 7), top = y + (city === 'paris' ? 2.6 : 1.4);
    put('trimBrick', u, top, z, 1.3, 1.6, 0.6); put('trimStone', u, top + 0.86, z, 1.5, 0.14, 0.8);
    for (const d of [-0.35, 0.35]) put('pipe', u + d, top + 1.2, z, 0.26, 0.55, 0.26);
  }
  if (city === 'paris') {
    put('mansard', 0, y + 1.55, -inset - 4.6, width - 0.1, 2.5, 9.6);
    for (let x = -half + 1.6; x < half - 1; x += f.bw) { put('trimLime', x, y + 1.3, -inset - 0.55, 1.15, 1.5, 0.9); put('trimDark', x, y + 1.25, -inset - 0.08, 0.72, 1.05, 0.06); put('mansard', x, y + 2.2, -inset - 0.55, 1.4, 0.34, 1.1); }
  }
  if (!f.wall && floors > 8) { // lit crown on a glass tower
    const c = r() < 0.5 ? 'tubeC' : 'tubeA';
    put('metal', 0, y + 2.2, -inset - 4, width * 0.66, 3.4, 0.2); put(c, 0, y + 3.95, -inset - 3.85, width * 0.66, 0.12, 0.12); put(c, 0, y + 0.55, -inset + 0.3, width, 0.09, 0.09);
  }
  if ((city === 'hongkong' || city === 'tokyo') && r() < 0.4) { // rooftop neon on a frame
    const h = R(5, 8), u = R(-half / 2, half / 2);
    put('blade', u, y + h / 2 + 1, -inset - 0.6, h / 4, h, 1, atlasId(BLADE_POOL[city][(r() * BLADE_POOL[city].length) | 0], BLADE_CELLS));
    for (const d of [-h / 9, h / 9]) put('metal', u + d, y + h / 2, -inset - 0.75, 0.1, h + 1, 0.1);
  }
  const run = Math.min(front - base, 30); // conduit up the wall with its junction boxes, and a camera over the door
  if (r() < 0.7) { const x = (r() < 0.5 ? -1 : 1) * (half - R(0.45, 0.7)); put('pipe', x, base + run / 2, 0.09, 0.09, run, 0.09); put('pipe', x + 0.16, base + run * 0.3, 0.09, 0.06, run * 0.6, 0.06); for (let h = 1.6; h < run; h += R(5, 9)) put('ac', x, base + h, 0.12, 0.34, 0.44, 0.16); }
  if (r() < 0.6) { const x = R(-half + 0.6, half - 0.6); put('metal', x, base - 0.12, 0.62, 0.07, 0.07, 0.5); put('trimDark', x, base - 0.26, 0.9, 0.2, 0.18, 0.32); put('beacon', x + 0.05, base - 0.24, 1.07, 0.04, 0.04, 0.02); }
}
function pickFacade(city, r) { return CITY_FACADES[city][(r() * CITY_FACADES[city].length) | 0]; }

// A tower in one to three stepped tiers, dressed for its style. Returns the height of the front wall.
function raiseFacade(put, key, o) { // o: { width, base, city, r, tint }
  const { width, base, city, r, tint } = o, f = FACADES[key], floorH = f.fh, R = (a, c) => a + (c - a) * r();
  const range = { nyc: [8, 30], tokyo: [6, 18], sf: [4, 13], rio: [4, 14], miami: [3, 12], london: [4, 12], paris: [5, 7], dubai: [10, 36], hongkong: [12, 34], sydney: [5, 22], any: [6, 24] }[city];
  const glass = !f.wall;
  const floors = Math.round(range[0] + (range[1] - range[0]) * Math.pow(r(), 1.5)) + (glass ? 3 : 0), depth = 12;
  const stepped = city !== 'paris' && floors > 9 && (city === 'nyc' || r() < 0.4);
  const tiers = stepped ? [[Math.max(4, Math.round(floors * R(0.35, 0.55))), 0], [0, R(1.4, 2.6)]] : [[floors, 0]];
  if (stepped) { tiers[1][0] = floors - tiers[0][0]; if (tiers[1][0] > 12) { const n = Math.round(tiers[1][0] * R(0.55, 0.75)); tiers.push([tiers[1][0] - n, tiers[1][1] + R(1.4, 2.4)]); tiers[1][0] = n; } }
  let y = base, front = base;
  tiers.forEach(([n, inset], k) => {
    const h = n * floorH, w = Math.max(f.bw * 2, width - inset * 2), d = depth - inset * 0.6, bays = Math.max(1, Math.floor((w - 0.5) / f.bw));
    const bayAt = i => (i + 0.5 - bays / 2) * f.bw, floorAt = j => y + j * floorH;
    put(key, 0, y + h / 2, -inset - d / 2, w, h, d, tint);
    if (!glass) for (const u of [-1, 1]) put(f.trim, u * (w / 2 - 0.14), y + h / 2, -inset + 0.02, 0.3, h, 0.24);
    put(f.trim, 0, y + h + 0.22, -inset - d / 2 + 0.15, w + 0.5, glass ? 0.45 : 0.7, d + 0.5); // cornice and parapet
    if (!glass) { put(f.trim, 0, y + h - 0.12, -inset + 0.22, w + 0.2, 0.22, 0.66); for (let x = -w / 2 + 0.3; x < w / 2; x += 0.62) put('dentil', x, y + h - 0.34, -inset + 0.16, 0.2, 0.22, 0.32); }
    // relief that stands proud of the wall, so the windows sit in real depth
    const shown = k ? 0 : Math.min(n, 9);
    if (f.extra === 'sills') for (let j = 0; j < shown; j++) for (let i = 0; i < bays; i++) { put(f.trim, bayAt(i), floorAt(j + 0.5) + f.cy - f.wh / 2 - 0.08, 0.11, f.ww + 0.3, 0.13, 0.24); put(f.trim, bayAt(i), floorAt(j + 0.5) + f.cy + f.wh / 2 + 0.16, 0.08, f.ww + 0.24, 0.2, 0.18); }
    if (f.extra === 'rails') for (let j = 1; j < n; j++) { const long = j === 1 || j === n - 2, sill = floorAt(j + 0.5) + f.cy - f.wh / 2;
      if (long) { put(f.trim, 0, sill - 0.08, 0.34, w, 0.14, 0.68); put('metal', 0, sill + 0.92, 0.64, w, 0.06, 0.05); for (let x = -w / 2 + 0.1; x < w / 2; x += 0.34) put('metal', x, sill + 0.45, 0.64, 0.025, 0.92, 0.025); }
      else if (j < 9) for (let i = 0; i < bays; i++) { put('metal', bayAt(i), sill + 0.6, 0.14, f.ww + 0.1, 0.05, 0.05); for (let q = -2; q <= 2; q++) put('metal', bayAt(i) + q * f.ww / 4.4, sill + 0.3, 0.14, 0.025, 0.6, 0.025); } }
    if (f.extra === 'balcony') for (let i = 0; i < bays; i++) if (r() < 0.45) for (let j = 1; j < Math.min(n, 9); j++) put('balcony', bayAt(i), floorAt(j) + 0.12, 0.04, (f.bw - 0.3) / 2.7, 1, 0.85);
    if (f.extra === 'eyebrow') for (let j = 0; j < n; j++) put(f.trim, 0, floorAt(j + 0.5) + f.cy + f.wh / 2 + 0.14, 0.34, w + 0.1, 0.12, 0.72);
    if (f.extra === 'ac') for (let i = 0, m = bays * 2; i < m; i++) { const x = bayAt(r() * bays | 0) + R(-0.4, 0.4), at = floorAt((r() * shown | 0) + 0.5) + f.cy - f.wh / 2 - 0.34; put('ac', x, at, 0.22, 0.8, 0.5, 0.45); put('fan', x + 0.14, at, 0.455, 0.9, 0.9, 1); }
    if (f.extra === 'fins') for (let i = 0; i <= bays; i += glass ? 4 : 2) put('metal', (i - bays / 2) * f.bw, y + h / 2, -inset + 0.14, 0.09, h, 0.3);
    if (f.extra === 'escape' && !k && bays > 2 && r() < 0.6) { const u = bayAt((r() * (bays - 1) | 0)) + f.bw / 2; for (let j = 1; j < Math.min(n, 8); j++) put('escape', u, floorAt(j) + 0.05, 0.08, (f.bw * 2) / 6.2, floorH / 3.4, 1); }
    y += h; if (!k) front = y;
  });
  // roof: plant room, tank or mast
  const inset = tiers[tiers.length - 1][1];
  put('trimDark', R(-width / 6, width / 6), y + 1.9, -inset - 6, R(3.5, 6), 3, 4);
  if (city !== 'paris') { if (floors > 12 && r() < 0.4) { put('helipad', 0, y + 0.85, -6, 8, 0.3, 8); for (const u of [-3.7, 3.7]) put('beacon', u, y + 1.1, -2.4, 0.3, 0.3, 0.3); }
  else if (city === 'nyc' ? r() < 0.75 : r() < 0.25) put('waterTank', R(-width / 5, width / 5), y + 0.6, -inset - R(2.4, 4), 1, R(0.9, 1.15), 1); }
  if (floors > 16 && r() < 0.6) { const h = R(8, 20); put('pipe', 0, y + 3 + h / 2, -inset - 6, 0.3, h, 0.3); put('beacon', 0, y + 3 + h, -inset - 6, 0.4, 0.4, 0.4); }
  dressBuilding(put, { key, width, city, r, y, inset, floors, front, base });
  return front;
}

// ---------- pedestrians: tapered bodies in coats, with skin, hair, trousers and shoes, and a real walking gait ----------
const PED_MAX = 260;
function pedestrianGeometry() {
  // part: 0 coat (tinted per person), 1 skin, 2 hair, 3 trousers, 4 shoes, 5 bag, 6 hat, 7 backpack, 8 phone, 9 long coat hem
  // swing: ±1 upper limb, ±2 forearm or shin (bends at elbow or knee); then the hip or shoulder height
  const list = [], P = [], N = [], A = [];
  const add = (geo, part, swing = 0, pivot = 0) => list.push([geo.index ? geo.toNonIndexed() : geo, part, swing, pivot]);
  const lathe = (pts, sx, sz, seg = 10) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg).scale(sx, 1, sz); return g; };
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
  for (const [g, part, swing, pivot] of list) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) A.push(part, swing, pivot); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 3));
  out.setAttribute('aWalk', new THREE.InstancedBufferAttribute(new Float32Array(PED_MAX * 3), 3)); // phase, stride, look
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
    vColor = p < 0.5 || p > 8.5 ? instanceColor : p < 1.5 ? skin : p < 2.5 ? hair : p < 3.5 ? trousers : p < 4.5 ? vec3(0.015) : p < 5.5 ? vec3(0.09,0.05,0.03) : p < 7.5 ? extra * 0.6 : vec3(0.5,0.65,0.9); }`)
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
      || (p > 7.5 && p < 8.5 && !phone) || (p > 8.5 && fract(look * 19.0) > 0.35);
    if (hide) transformed = vec3(0.0, 1.0, 0.0); }`);
  };
  m.customProgramCacheKey = () => 'pedestrian';
  return m;
}
