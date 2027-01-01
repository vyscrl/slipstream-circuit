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
const ROOM_LIT = { value: 1 }; // shop lamps, turned down under a daytime sky (signs.js)
function shopGlass() {
  const m = new THREE.MeshStandardMaterial({ color: C(0x080c10), roughness: 0.06, metalness: 0.5, envMapIntensity: 1.0 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uRoomLit = ROOM_LIT;
    sh.vertexShader = 'varying vec3 vSW, vST, vSN, vSC; varying vec2 vSS, vSU;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  mat4 im = modelMatrix * instanceMatrix;
  vSW = (im * vec4(position, 1.0)).xyz; vSC = im[3].xyz; vST = normalize(im[0].xyz); vSN = normalize(im[2].xyz); vSS = vec2(length(im[0].xyz), length(im[1].xyz)); vSU = uv;`);
    sh.fragmentShader = `uniform float uRoomLit; varying vec3 vSW, vST, vSN, vSC; varying vec2 vSS, vSU;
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
    totalEmissiveRadiance += mix(shut, c*(0.5+0.55*id2)*mix(0.35,1.0,curb), open) * uRoomLit;
  }`);
  };
  m.customProgramCacheKey = () => 'shopglass';
  return m;
}

function defBuildingKit(b, box, plane) {
  for (const key of new Set(CITY_FACADES[cityAt()])) b.def(key, box, facadeMaterial(key), { recv: true });
  const trim = (hex, set, o = {}) => weathered(new THREE.MeshStandardMaterial({ color: C(hex), roughness: 0.8, envMapIntensity: 0.5 }), set, o);
  b.def('trimBrick', box, trim(0xb07460, 'brick', { scale: 1.6 }), { recv: true });
  b.def('trimLime', box, trim(0xe4d8bc, 'stone', { strength: 0.5, scale: 2.2 }), { recv: true });
  b.def('trimStone', box, trim(0xb4b6b4, 'concrete'), { recv: true });
  b.def('trimDark', box, weathered(new THREE.MeshStandardMaterial({ color: C(0x2a2e33), roughness: 0.45, metalness: 0.7, envMapIntensity: 1.1 }), 'metal'), { recv: true });
  const pad = canvasTex(256, 256, x => { x.fillStyle = '#3a3d40'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#ffd23a'; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 96, 0, TAU); x.stroke(); x.fillStyle = '#f2f2ee'; for (const [l, t, w, h] of [[80, 72, 24, 112], [152, 72, 24, 112], [80, 116, 96, 24]]) x.fillRect(l, t, w, h); }, { repeat: false });
  b.def('helipad', box, new THREE.MeshStandardMaterial({ map: pad, roughness: 0.7, emissive: 0xffffff, emissiveMap: pad, emissiveIntensity: 0.25 }));
  DR = localRand(2718);
  b.def('kit', box, weathered(new THREE.MeshStandardMaterial({ roughness: 0.66, metalness: 0.12 }), 'plaster', { scale: 1.3, bump: 0.5 }), { fx: true, recv: true });
  b.def('fascia', plane, atlasMaterial(fasciaAtlas(), 4, 17, 1.3));
  b.def('blade', plane, atlasMaterial(bladeAtlas(), 8, 4, 1.7));
  b.def('storefront', plane, shopGlass());
  // timber water tank with a conical lid on a steel frame
  { const parts = [new THREE.CylinderGeometry(1.5, 1.5, 3, 16).translate(0, 4, 0), new THREE.ConeGeometry(1.75, 1.1, 16).translate(0, 6.05, 0)];
    for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(new THREE.BoxGeometry(0.16, 2.5, 0.16).translate(x, 1.25, z));
    for (const y of [2.9, 4, 5.1]) parts.push(new THREE.TorusGeometry(1.52, 0.04, 5, 20).rotateX(Math.PI / 2).translate(0, y, 0));
    b.def('waterTank', mergeSurf(parts), trim(0x7a5a42, 'plaster', { scale: 1.2 })); }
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
  b.def('mansard', roof, weathered(new THREE.MeshStandardMaterial({ color: C(0x465062), roughness: 0.5, metalness: 0.5, envMapIntensity: 1.1 }), 'stone', { scale: 0.9, strength: 0.6 }));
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
// ---------- close-range frontage detail: doors, awnings, pipes, shutters, AC, laundry, parapets ----------
// Everything here is an instance in an existing batch or in the one coloured 'kit' box, so it adds at most one draw call a block.
let DR = localRand(2718); // its own dice: the street layout in canyon.js does not shift when detail changes
const KIT_TONES = {};
const kitTone = hex => KIT_TONES[hex] || (KIT_TONES[hex] = C(hex));
const FRONT_STYLE = { // door leaves, awning stripes, shutters or balcony faces, drainpipes
  nyc: { door: ['#2a3a30', '#4a1c18', '#1c1c20', '#6a4a2c'], awn: ['#1f4a32', '#7a1f1a', '#20304e'], trimc: ['#2a2d31'], pipe: '#24272a' },
  london: { door: ['#101012', '#8a1712', '#12306a', '#1c4a2e'], awn: ['#14382a', '#6a1418', '#1a2650'], trimc: ['#e8e4da'], pipe: '#141416' },
  paris: { door: ['#14382e', '#1c2c4a', '#4a1a1c', '#2e2a26'], awn: ['#9a1c1c', '#14503a', '#1c3060'], trimc: ['#8fa4ac', '#b9bfb4', '#6e8290', '#d8d4c8'], pipe: '#7c848a' },
  sf: { door: ['#8a2a1e', '#1e4a5a', '#e0c060', '#3a2a50'], awn: ['#1c4a5a', '#8a5a1a'], trimc: ['#f0e8d8', '#3a5a6a', '#7a3a3a'], pipe: '#8a8780' },
  tokyo: { door: ['#3a2a1e', '#22262a', '#5a3a22'], awn: ['#8a1a1e', '#16284a', '#3a3a3e'], trimc: ['#c8c8c0', '#6a6e72'], pipe: '#9a9c98' },
  hongkong: { door: ['#8c1a16', '#1c3a34', '#2a2a2e'], awn: ['#8c1a16', '#0c4a3a', '#b08a20'], trimc: ['#5a8a80', '#b4b0a4', '#8a5a4a'], pipe: '#6a6e68' },
  rio: { door: ['#1a6a5a', '#c87a1a', '#2a4a9a', '#9a2a3a'], awn: ['#108a5a', '#e09a18', '#c83a2a'], trimc: ['#2a8a7a', '#e0a030', '#3a62a8', '#c85a48'], pipe: '#b8b4a8' },
  miami: { door: ['#2a8a94', '#e06a8a', '#f0e8d8'], awn: ['#20a8a8', '#e8608c', '#f0b030'], trimc: ['#4ac0c0', '#f08aa8', '#f4efe2', '#f4c060'], pipe: '#e8e2d4' },
  sydney: { door: ['#1a4a6a', '#2a3a30', '#e8e4da'], awn: ['#14506a', '#2a5a3a'], trimc: ['#e8e4da', '#2a3a44'], pipe: '#5a6064' },
  dubai: { door: ['#3a2614', '#14303a', '#1a1a1e'], awn: ['#14505a', '#6a4a18'], trimc: ['#a8824a', '#5a4020'], pipe: '#8a7a5a' },
  any: { door: ['#2a2a2e', '#4a2a1a'], awn: ['#7a2a20', '#1f4a46'], trimc: ['#8a8d90'], pipe: '#3a3e42' },
};
const CLOTHES = ['#d8d4cc', '#b83a30', '#2a5a8a', '#e0b040', '#3a7a58', '#8a8a92', '#d87a9a'];
const pickD = a => a[(DR() * a.length) | 0];

function detailEntrance(put, o, S) { // a door with its step, lamp and canopy, in front of one shop bay
  const { city, base, width } = o, kit = (u, y, out, sx, sy, sz, c, turn) => put('kit', u, y, out, sx, sy, sz, kitTone(c), turn);
  const BW = 3.2, n = Math.floor((width + 0.2) / BW); if (n < 2) return -1;
  const at = 1 + 2 * (DR() * (n >> 1) | 0), u = -width / 2 + BW * (at + 0.5), door = pickD(S.door), stone = ['dubai', 'paris', 'london'].includes(city) ? '#c8bc9c' : '#6e6c68';
  kit(u, 1.45, -0.05, 1.5, 2.9, 0.08, stone); // surround
  kit(u, 1.28, 0, 1.06, 2.4, 0.06, door);
  kit(u, 2.62, 0.01, 1.06, 0.2, 0.05, '#ffd9a0'); // fanlight
  for (const y of [0.62, 1.55]) for (const d of [-0.23, 0.23]) { kit(u + d, y, 0.035, 0.34, y > 1 ? 0.8 : 0.62, 0.02, '#141210'); kit(u + d, y, 0.042, 0.27, y > 1 ? 0.72 : 0.54, 0.02, door); }
  kit(u + 0.36, 1.18, 0.07, 0.05, 0.22, 0.05, '#c8a050'); // handle
  kit(u, 0.08, 0.34, 1.6, 0.16, 0.6, stone); kit(u, 0.21, 0.18, 1.35, 0.1, 0.3, stone); // steps
  for (const d of [-0.94, 0.94]) { // lamps either side
    kit(u + d, 2.2, 0.16, 0.05, 0.05, 0.28, '#18181a'); kit(u + d, 2.36, 0.3, 0.2, 0.05, 0.2, '#18181a'); kit(u + d, 2.02, 0.3, 0.15, 0.04, 0.15, '#18181a');
    put('tubeA', u + d, 2.19, 0.3, 0.11, 0.27, 0.11);
  }
  put('glowWall', u, 2.0, 0.4, 3.0, 2.4, 1, kitTone('#6a4a22'));
  if (city === 'nyc' || city === 'london' && DR() < 0.4) { // canopy out to the kerb
    const c = pickD(S.awn); kit(u, 2.98, 1.05, 1.5, 0.1, 2.0, c); kit(u, 2.86, 2.06, 1.52, 0.24, 0.04, c); kit(u, 2.86, 2.09, 1.5, 0.035, 0.02, '#d8c480');
    for (const d of [-0.7, 0.7]) put('metal', u + d, 1.47, 2.0, 0.045, 2.94, 0.045);
  } else if (city === 'tokyo' || city === 'hongkong') { // short split curtain
    const c = pickD(S.awn); kit(u, 2.56, 0.14, 1.2, 0.05, 0.05, '#2a1c10'); for (let k = -1.5; k <= 1.5; k++) { kit(u + k * 0.28, 2.31, 0.14, 0.26, 0.46, 0.02, c); kit(u + k * 0.28, 2.33, 0.155, 0.09, 0.14, 0.01, '#e8e0cc'); }
  } else if (city === 'dubai') { kit(u, 3.0, 0.14, 1.7, 0.16, 0.36, '#a8824a'); for (const d of [-0.8, 0.8]) kit(u + d, 1.5, 0.08, 0.16, 3.0, 0.2, '#a8824a'); }
  return at;
}

function detailAwnings(put, o, S, door) { // striped cloth with a hanging valance over some shop bays
  const { city, width } = o, BW = 3.2, n = Math.floor((width + 0.2) / BW);
  const share = { paris: 0.5, london: 0.3, rio: 0.45, miami: 0.45, nyc: 0.22, sf: 0.3, sydney: 0.35, tokyo: 0.2, hongkong: 0.25, dubai: 0.2 }[city] || 0.2;
  const a = kitTone(pickD(S.awn)), b = kitTone(DR() < 0.6 ? '#e8e0cc' : pickD(S.awn));
  for (let i = 0; i < n; i++) {
    if (DR() > share || i === door) continue;
    const u = -width / 2 + BW * (i + 0.5), w = BW - 0.3, slats = 7;
    for (let k = 0; k < slats; k++) { const x = u + (k + 0.5 - slats / 2) * w / slats, c = k % 2 ? b : a;
      put('awning', x, 2.81, 0.66, w / slats + 0.004, 1, 1.24, c); put('kit', x, 2.5, 1.25, w / slats - 0.03, k % 2 ? 0.2 : 0.26, 0.025, c); }
  }
}

function detailWindows(put, o, S, f, bays) { // what hangs off the lower floors' windows
  const { city, base, floors } = o, kit = (u, y, out, sx, sy, sz, c) => put('kit', u, y, out, sx, sy, sz, kitTone(c));
  const hw = f.ww / 2, gap = f.bw - f.ww, shut = pickD(S.trimc), flats = DR();
  for (let j = 0; j < Math.min(floors, 7); j++) for (let i = 0; i < bays; i++) {
    const u = (i + 0.5 - bays / 2) * f.bw, mid = base + (j + 0.5) * f.fh + f.cy, sill = mid - f.wh / 2, q = DR();
    if (city === 'paris' || city === 'miami' || city === 'rio') {
      if (q < 0.32 && gap > 0.8) for (const d of [-1, 1]) { const x = u + d * (hw + 0.2), w = Math.min(0.36, gap / 2 - 0.08); kit(x, mid, 0.05, w, f.wh, 0.05, shut); for (let y = sill + 0.2; y < mid + f.wh / 2 - 0.1; y += 0.24) kit(x, y, 0.082, w - 0.08, 0.05, 0.02, '#20242a'); }
      else if (q < 0.5 && city !== 'paris') { kit(u, sill - 0.12, 0.42, f.ww + 0.4, 0.12, 0.84, '#e8e2d4'); kit(u, sill + 0.34, 0.83, f.ww + 0.4, 0.78, 0.06, shut); kit(u, sill + 0.77, 0.83, f.ww + 0.46, 0.06, 0.1, '#e8e2d4'); }
    }
    if (city === 'london' || city === 'paris' || city === 'sf' || city === 'sydney') {
      if (q > 0.8) { kit(u, sill - 0.02, 0.26, hw * 1.6, 0.2, 0.26, city === 'london' ? '#1c1c1e' : '#7a4a2a'); for (let k = -2; k <= 2; k++) { kit(u + k * hw * 0.3, sill + 0.13 + DR() * 0.06, 0.26, hw * 0.3, 0.14, 0.2, '#2c5a26'); if (DR() < 0.6) kit(u + k * hw * 0.3, sill + 0.24, 0.3, 0.11, 0.09, 0.1, pickD(['#d8303a', '#f0c030', '#e870a0', '#f4f0e8'])); } }
    }
    if (city === 'nyc' && q < 0.2) { const x = u + (DR() < 0.5 ? -0.26 : 0.26); kit(x, sill + 0.24, 0.16, 0.62, 0.4, 0.4, '#b4b4ac'); for (let k = 0; k < 4; k++) kit(x, sill + 0.13 + k * 0.08, 0.365, 0.52, 0.025, 0.01, '#3a3c3c'); }
    if (city === 'tokyo' || city === 'hongkong' || city === 'dubai' && f.wall || city === 'rio' && q > 0.8) {
      if (q > 0.68) { const x = u + (DR() - 0.5) * hw; kit(x, sill - 0.32, 0.22, 0.82, 0.5, 0.36, pickD(['#c4c4bc', '#a8aaa4', '#d8d4c8'])); put('fan', x + 0.15, sill - 0.32, 0.41, 0.95, 0.95, 1); kit(x, sill - 0.6, 0.22, 0.9, 0.05, 0.4, '#2a2c2e'); kit(x + 0.46, sill - 0.9, 0.04, 0.035, 0.6, 0.035, '#d0ccc0'); }
    }
    if ((city === 'hongkong' || city === 'rio' && flats < 0.4 || city === 'tokyo' && flats < 0.5) && q < 0.14 && j > 0) { // washing on a pole
      const y = sill + 0.02; kit(u, y, 0.62, f.ww + 0.3, 0.035, 0.035, '#8a8d90'); for (const d of [-1, 1]) kit(u + d * hw, y, 0.32, 0.035, 0.035, 0.62, '#8a8d90');
      for (let x = -hw; x < hw - 0.3; x += 0.42) { const h = 0.3 + DR() * 0.45; if (DR() < 0.8) kit(u + x + 0.2, y - h / 2, 0.62, 0.34, h, 0.02, pickD(CLOTHES)); }
    }
    if (city === 'hongkong' && q > 0.44 && q < 0.56) { for (let x = -hw; x <= hw + 0.01; x += f.ww / 6) kit(u + x, mid - 0.1, 0.2, 0.03, f.wh - 0.3, 0.03, shut); for (const y of [sill + 0.02, mid + f.wh / 2 - 0.24]) { kit(u, y, 0.2, f.ww + 0.08, 0.05, 0.05, shut); } kit(u, sill + 0.02, 0.1, f.ww + 0.06, 0.04, 0.22, shut); }
    if (city === 'dubai' && f.wall && q < 0.22) { for (let x = -hw; x <= hw + 0.01; x += f.ww / 7) kit(u + x, mid, 0.14, 0.035, f.wh, 0.035, shut); for (let y = sill; y <= mid + f.wh / 2 + 0.01; y += f.wh / 8) kit(u, y, 0.14, f.ww, 0.035, 0.035, shut); }
  }
}

// roofline of one tier: parapet with coping and piers, brackets under the cornice, and a city crest
function detailRoofline(put, o, f, k, w, y, h, inset) {
  const { city } = o, top = y + h, z = -inset;
  if (!f.wall) { // curtain wall: a thin crown of fins and a rail
    for (let x = -w / 2 + 0.2; x <= w / 2 - 0.1; x += 1.6) put('metal', x, top + 0.95, z + 0.2, 0.07, 1.1, 0.14);
    put('trimDark', 0, top + 1.5, z + 0.2, w + 0.3, 0.1, 0.3); return;
  }
  put(f.trim, 0, top + 0.66, z + 0.24, w + 0.66, 0.16, 0.5); // corona
  put(f.trim, 0, top + 0.94, z - 0.02, w - 0.1, 0.42, 0.22); put(f.trim, 0, top + 1.2, z, w + 0.1, 0.1, 0.34); // parapet and coping
  for (let x = -w / 2 + 0.2; x <= w / 2 - 0.1; x += Math.max(1.6, (w - 0.4) / Math.round(w / f.bw))) { put(f.trim, x, top + 1.02, z + 0.04, 0.34, 0.6, 0.36); put(f.trim, x, top + 1.38, z + 0.04, 0.44, 0.12, 0.46); }
  for (let x = -w / 2 + 0.35; x < w / 2 - 0.2; x += f.bw / 2) put(f.trim, x, top - 0.02, z + 0.3, 0.16, 0.4, 0.34); // brackets
  if (city === 'miami' || city === 'rio') { // stepped deco crest
    const c = pickD(FRONT_STYLE[city].trimc);
    for (const [cw, ch, at] of [[0.5, 0.5, 1.45], [0.32, 0.5, 1.95], [0.14, 0.6, 2.5]]) put('kit', 0, top + at, z + 0.04, w * cw, ch, 0.34, kitTone('#ece4d4'));
    for (const d of [-0.5, 0, 0.5]) put('kit', d, top + 1.9, z + 0.24, 0.16, 1.9, 0.1, kitTone(c));
  } else if (!k && (city === 'nyc' || city === 'sf' || city === 'london' || city === 'sydney') && DR() < 0.45) { // raised centre with a date stone
    const pw = Math.min(w * 0.42, 4.6);
    put(f.trim, 0, top + 1.55, z + 0.06, pw, 0.7, 0.32); put(f.trim, 0, top + 1.98, z + 0.08, pw + 0.3, 0.16, 0.44); put(f.trim, 0, top + 2.24, z + 0.06, pw * 0.4, 0.38, 0.3);
    put('trimDark', 0, top + 1.55, z + 0.23, pw * 0.5, 0.36, 0.03);
  } else if (city === 'dubai') for (let x = -w / 2 + 0.4; x < w / 2; x += 0.9) { put(f.trim, x, top + 1.45, z, 0.45, 0.42, 0.24); put(f.trim, x, top + 1.74, z, 0.2, 0.18, 0.2); }
}

function detailFrontage(put, o, f, bays) { // o as in dressBuilding, plus base
  const { city, width, base, front } = o, S = FRONT_STYLE[city] || FRONT_STYLE.any, half = width / 2;
  detailAwnings(put, o, S, detailEntrance(put, o, S));
  if (f.wall) detailWindows(put, o, S, f, bays);
  // downpipes with hoppers and straps at the party walls
  const pipe = kitTone(S.pipe), run = Math.min(front - 0.1, 32), x = (DR() < 0.5 ? -1 : 1) * (half - 0.11);
  if (f.wall) {
    put('kit', x, run / 2, 0.24, 0.11, run, 0.11, pipe); put('kit', x, run + 0.12, 0.26, 0.34, 0.3, 0.26, pipe);
    for (let y = 1.2; y < run; y += 2.6) put('kit', x, y, 0.22, 0.2, 0.07, 0.16, pipe);
    // quoins up the corners of stone and London fronts
    if (city === 'london' || city === 'paris' || city === 'sydney') for (const d of [-1, 1]) for (let y = base + 0.3, j = 0; y < Math.min(front - 0.4, base + 20); y += 0.46, j++) put('trimLime', d * (half - (j % 2 ? 0.22 : 0.34)), y, 0.1, j % 2 ? 0.44 : 0.68, 0.4, 0.14);
  }
  // meter boxes, a vent and an intercom at street level
  const mx = -x * 0.985; put('kit', mx, 1.35, 0.2, 0.22, 0.5, 0.14, kitTone('#7a7e7c')); put('kit', mx, 2.0, 0.19, 0.18, 0.28, 0.12, kitTone('#5a5e60')); put('kit', mx, 2.62, 0.17, 0.035, 1.0, 0.035, pipe);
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
    detailRoofline(put, o, f, k, w, y, h, inset);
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
  detailFrontage(put, { city, width, base, front, floors: tiers[0][0] }, f, Math.max(1, Math.floor((width - 0.5) / f.bw)));
  return front;
}
