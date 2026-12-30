'use strict';
// ---------- buildings: photo-scanned facade towers, readable shopfronts, lit interiors ----------
// Loaded before canyon.js. canyon.js calls defBuildingKit() once, then pickFacade()/raiseFacade() per frontage.

// tile: metres covered by one texture; nx, ny: windows across and up; z: where window row 0 starts (fraction of a floor)
const FACADES = {
  f018: { tile: 20.4, nx: 6, ny: 6, trim: 'trimBrick', glow: 1.0 },
  f019: { tile: 20.4, nx: 6, ny: 6, trim: 'trimStone', glow: 0.9 },
  f020: { tile: 20.4, nx: 6, ny: 6, trim: 'trimBrick', glow: 1.0 },
  f021: { tile: 40.8, nx: 16, ny: 12, trim: 'trimLime', glow: 1.7 },
  f022: { tile: 40.8, nx: 12, ny: 12, trim: 'trimBrick', glow: 1.7 },
  f023: { tile: 27.2, nx: 8, ny: 8, trim: 'trimDark', glow: 1.5 },
  f024: { tile: 40.8, nx: 8, ny: 12, trim: 'trimDark', glow: 1.7 },
  f025: { tile: 40.8, nx: 12, ny: 12, trim: 'trimStone', glow: 1.7 },
  f002: { tile: 34, nx: 16, ny: 10, trim: 'trimDark', glow: 1.4, metal: 0.55 },
};
const CITY_FACADES = {
  nyc: ['f018', 'f020', 'f022', 'f021', 'f021', 'f025', 'f002'],
  tokyo: ['f023', 'f023', 'f024', 'f019', 'f025', 'f002'],
  sf: ['f018', 'f021', 'f019', 'f002', 'f022'],
  rio: ['f019', 'f019', 'f018', 'f020', 'f002'],
  miami: ['f019', 'f019', 'f002', 'f025'],
  london: ['f018', 'f018', 'f020', 'f022', 'f019'],
  paris: ['f019', 'f019', 'f021', 'f018'],
  dubai: ['f002', 'f024', 'f023', 'f025'],
  hongkong: ['f023', 'f024', 'f025', 'f019', 'f002'],
  sydney: ['f002', 'f021', 'f025', 'f019'],
  any: ['f018', 'f019', 'f020', 'f021', 'f022', 'f023', 'f024', 'f025', 'f002'],
};

const FACADE_WAIT = {}; // one script per facade, fetched only for the city being driven
function facadeData(key) {
  return FACADE_WAIT[key] || (FACADE_WAIT[key] = new Promise((resolve, reject) => {
    const tag = document.createElement('script'); tag.src = `models/facades/${key}.js`;
    tag.onload = () => resolve(window.FACADE_TEX[key]); tag.onerror = reject; document.head.appendChild(tag);
  }));
}
function facadeTex(key, slot) {
  const t = new THREE.Texture();
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = slot === 'map' || slot === 'emi' ? 8 : 4;
  if (slot === 'map' || slot === 'emi') t.encoding = THREE.sRGBEncoding;
  facadeData(key).then(d => { const img = new Image(); img.onload = () => { t.image = img; t.needsUpdate = true; }; img.src = d[slot]; });
  return t;
}
// one unit box, scaled per instance; texture coordinates are rebuilt in metres so windows keep their real size
function facadeMaterial(key) {
  const f = FACADES[key];
  const m = new THREE.MeshStandardMaterial({ map: facadeTex(key, 'map'), normalMap: facadeTex(key, 'nor'), roughnessMap: facadeTex(key, 'rough'), emissiveMap: facadeTex(key, 'emi'),
    emissive: 0xffffff, emissiveIntensity: f.glow, roughness: 1, metalness: f.metal || 0.05, envMapIntensity: 0.8, normalScale: new THREE.Vector2(1.3, 1.3) });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying float vId; varying float vRoof; varying vec2 vCell; varying vec3 vEye, vFace;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { mat4 im = modelMatrix * instanceMatrix; vEye = (im * vec4(position, 1.0)).xyz - cameraPosition; vFace = normalize(mat3(im) * normal); }`).replace('#include <uv_vertex>', `
  { vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vec3 o = instanceMatrix[3].xyz;
    vId = fract(sin(dot(floor(o.xz * 2.0), vec2(12.9898, 78.233))) * 43758.5453);
    vRoof = step(0.5, abs(normal.y));
    vec2 cells = vec2(${f.nx}.0, ${f.ny}.0);
    float along = abs(normal.x) > 0.5 ? position.z * sc.z * -sign(normal.x) : position.x * sc.x * sign(normal.z + 0.001);
    vec2 metres = vec2(along, position.y * sc.y + o.y);
    vUv = metres / ${f.tile.toFixed(1)} + floor(vec2(vId * 97.0, fract(vId * 13.7) * 61.0)) / cells;
    vCell = vUv * cells; }`);
    sh.fragmentShader = 'varying float vId; varying float vRoof; varying vec2 vCell; varying vec3 vEye, vFace;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.82 + 0.3 * fract(vId * 7.1), 0.84 + 0.22 * fract(vId * 5.3), 0.82 + 0.3 * fract(vId * 3.7)), 0.8);
  diffuseColor.rgb *= ${key === 'f023' || key === 'f024' || key === 'f025' ? '1.9' : '1.0'};
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035), vRoof);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec2 cell = floor(vCell); float h = fract(sin(dot(cell + floor(vId * 50.0), vec2(41.3, 289.1))) * 43758.5453);
    float awake = step(h, 0.34 + 0.4 * fract(vId * 9.7));
    totalEmissiveRadiance *= awake * (0.45 + 0.75 * fract(h * 17.0)) * (1.0 - vRoof);
    // interior mapping: march the view ray into a box behind the glass
    vec3 rn = normalize(vFace), rt = normalize(vec3(rn.z, 0.0, -rn.x) + vec3(1e-4, 0.0, 0.0)), v = normalize(vEye);
    vec3 d = vec3(dot(v, rt), v.y, max(-dot(v, rn), 0.05));
    vec3 p = vec3(fract(vCell) * 2.0 - 1.0, 0.0);
    vec3 tt = (vec3(sign(d.x), sign(d.y), 1.0) * vec3(1.0, 1.0, 1.6) - p) / (d + vec3(1e-4));
    float t = min(min(abs(tt.x), abs(tt.y)), abs(tt.z));
    vec3 q = p + d * t;
    float room = q.y > 0.98 ? 1.55 : q.y < -0.98 ? 0.4 : abs(q.x) > 0.98 ? 0.62 : mix(0.9, 0.3, step(q.y, -0.25) * step(abs(q.x - (h - 0.5)), 0.45));
    totalEmissiveRadiance *= mix(1.0, room * (1.15 - 0.3 * clamp(t * 0.4, 0.0, 1.0)), 0.75 * (1.0 - vRoof)); }`);
  };
  m.customProgramCacheKey = () => 'facade' + key;
  return m;
}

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
function pickFacade(city, r) { return r() < (city === 'tokyo' ? 0.62 : 0.72) ? CITY_FACADES[city][(r() * CITY_FACADES[city].length) | 0] : null; }

// A tower in one to three stepped tiers. Returns the height of the front wall.
function raiseFacade(put, key, o) { // o: { width, base, city, r }
  const { width, base, city, r } = o, f = FACADES[key], floorH = f.tile / f.ny, bayW = f.tile / f.nx, R = (a, c) => a + (c - a) * r();
  const range = { nyc: [9, 34], tokyo: [6, 17], sf: [5, 15], rio: [4, 14], miami: [3, 13], london: [5, 16], paris: [5, 8], dubai: [10, 36], hongkong: [12, 34], sydney: [5, 22], any: [6, 24] }[city];
  const floors = Math.round(range[0] + (range[1] - range[0]) * Math.pow(r(), 1.5)), depth = 12;
  const stepped = floors > 9 && (city === 'nyc' || r() < 0.45);
  const tiers = stepped ? [[Math.max(4, Math.round(floors * R(0.35, 0.55))), 0], [0, R(1.4, 2.6)]] : [[floors, 0]];
  if (stepped) { tiers[1][0] = floors - tiers[0][0]; if (tiers[1][0] > 12) { const n = Math.round(tiers[1][0] * R(0.55, 0.75)); tiers.push([tiers[1][0] - n, tiers[1][1] + R(1.4, 2.4)]); tiers[1][0] = n; } }
  let y = base, front = base;
  tiers.forEach(([n, inset], k) => {
    const h = n * floorH, w = Math.max(bayW * 2, width - inset * 2), d = depth - inset * 0.6;
    put(key, 0, y + h / 2, -inset - d / 2, w, h, d);
    for (const u of [-1, 1]) put(f.trim, u * (w / 2 - 0.3), y + h / 2, -inset + 0.02, 0.62, h, 0.5); // corner piers
    if (f.trim !== 'trimDark') for (let j = 4; j < n - 1; j += 5) put(f.trim, 0, y + j * floorH, -inset + 0.06, w, 0.26, 0.4); // string courses
    put(f.trim, 0, y + h + 0.3, -inset - d / 2 + 0.15, w + 0.5, 0.75, d + 0.5); // cornice and parapet
    if (f.trim !== 'trimDark') put(f.trim, 0, y + h - 0.35, -inset + 0.2, w + 0.2, 0.3, 0.7);
    y += h; if (!k) front = y;
  });
  // roof: plant room, tank or mast
  const inset = tiers[tiers.length - 1][1];
  put('trimDark', R(-width / 6, width / 6), y + 1.9, -inset - 6, R(3.5, 6), 3, 4);
  if (floors > 12 && r() < 0.4) { put('helipad', 0, y + 0.85, -6, 8, 0.3, 8); for (const u of [-3.7, 3.7]) put('beacon', u, y + 1.1, -2.4, 0.3, 0.3, 0.3); }
  else if (city === 'nyc' ? r() < 0.75 : r() < 0.25) put('waterTank', R(-width / 5, width / 5), y + 0.6, -inset - R(2.4, 4), 1, R(0.9, 1.15), 1);
  if (floors > 16 && r() < 0.6) { const h = R(8, 20); put('pipe', 0, y + 3 + h / 2, -inset - 6, 0.3, h, 0.3); put('beacon', 0, y + 3 + h, -inset - 6, 0.4, 0.4, 0.4); }
  return front;
}

// ---------- pedestrians: tapered bodies in coats, with skin, hair, trousers and shoes, and a real walking gait ----------
const PED_MAX = 260;
function pedestrianGeometry() {
  // part: 0 coat (tinted per person), 1 skin, 2 hair, 3 trousers, 4 shoes, 5 bag; swing: -1 / +1 for limbs, pivot height
  const list = [], P = [], N = [], A = [];
  const add = (geo, part, swing = 0, pivot = 0) => list.push([geo.index ? geo.toNonIndexed() : geo, part, swing, pivot]);
  const lathe = (pts, sx, sz, seg = 10) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg).scale(sx, 1, sz); return g; };
  add(lathe([[0.001, 0.62], [0.235, 0.62], [0.215, 0.8], [0.185, 1.02], [0.205, 1.2], [0.225, 1.36], [0.18, 1.46], [0.075, 1.5], [0.001, 1.5]], 1, 0.66), 0); // coat
  add(lathe([[0.085, 1.44], [0.095, 1.5], [0.07, 1.54]], 1, 0.9, 8), 0); // collar
  add(new THREE.CylinderGeometry(0.052, 0.058, 0.1, 8).translate(0, 1.53, 0.005), 1);
  add(new THREE.SphereGeometry(0.1, 10, 8).scale(0.92, 1.2, 1.02).translate(0, 1.66, 0.012), 1);
  add(new THREE.SphereGeometry(0.108, 10, 6, 0, TAU, 0, 1.75).scale(0.97, 1.16, 1.06).rotateX(-0.42).translate(0, 1.675, -0.006), 2);
  for (const x of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.082, 0.058, 0.68, 8).translate(x * 0.092, 0.42, 0), 3, x, 0.78);
    add(new THREE.BoxGeometry(0.095, 0.075, 0.25).translate(x * 0.092, 0.045, 0.045), 4, x, 0.78);
    add(new THREE.CylinderGeometry(0.058, 0.043, 0.56, 7).rotateZ(x * 0.09).translate(x * 0.255, 1.13, 0), 0, -x, 1.4);
    add(new THREE.SphereGeometry(0.044, 6, 5).translate(x * 0.283, 0.83, 0.005), 1, -x, 1.4);
  }
  add(new THREE.BoxGeometry(0.1, 0.24, 0.3).translate(0.27, 0.93, -0.03), 5);
  for (const [g, part, swing, pivot] of list) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) A.push(part, swing, pivot); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 3));
  out.setAttribute('aWalk', new THREE.InstancedBufferAttribute(new Float32Array(PED_MAX * 3), 3)); // phase, stride, look
  return out;
}
function pedestrianMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, emissive: C(0x10131a) });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec3 aPart, aWalk;\n' + sh.vertexShader
      .replace('#include <color_vertex>', `
  { float look = aWalk.z, p = aPart.x;
    vec3 skin = mix(vec3(0.62,0.38,0.26), vec3(0.13,0.065,0.04), fract(look*3.7)), hair = mix(vec3(0.012,0.01,0.01), vec3(0.24,0.13,0.05), step(0.72, fract(look*5.1)));
    vec3 trousers = fract(look*7.3) < 0.5 ? vec3(0.02,0.028,0.05) : vec3(0.05,0.045,0.04);
    vColor = p < 0.5 ? instanceColor : p < 1.5 ? skin : p < 2.5 ? hair : p < 3.5 ? trousers : p < 4.5 ? vec3(0.015) : vec3(0.09,0.05,0.03); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float a = sin(aWalk.x) * aWalk.y * aPart.y, k = aPart.z - transformed.y; // limbs swing from hip and shoulder
    if (aPart.y != 0.0) { transformed.z += sin(a) * k; transformed.y += (1.0 - cos(a)) * k; }
    if (aPart.x > 4.5 && aWalk.z < 0.55) transformed = vec3(0.0, 1.0, 0.0); }`);
  };
  m.customProgramCacheKey = () => 'pedestrian';
  return m;
}
