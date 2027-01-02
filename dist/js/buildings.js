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
  ['喫茶 月光', '#1f1a16', '#e9cf9a', 't'], ['牛丼 二十四時間', '#d8621a', '#fffdf2', 't'], ['ゲームセンター', '#0b1f66', '#6ff0ff', 't'], ['寿司 海', '#0e2a3c', '#ffffff', 't'],
  ['本  BOOKS', '#0f5a4a', '#ffffff', 't'], ['焼肉 炎', '#160c0a', '#ff6a2a', 't'], ['カメラ  CAMERA', '#f2c81e', '#16130a', 't'], ['ホテル  HOTEL', '#111a2a', '#f7e9c6', 'nst'],
  ['VISCERAL GARAGE', '#0d0d10', '#ff2f6d', 'nstrmlpdhy'], ['NIGHT LEAGUE', '#12091c', '#b48aff', 'nstrmlpdhy'], ['STATION CAFE', '#3a2418', '#ffe0a8', 'nstrmlpdhy'], ['MARKET', '#e8e4d8', '#1f5a2c', 'nstmlpdhy'],
  ['PADARIA DO SOL', '#7a3a10', '#fff0c8', 'r'], ['LANCHONETE CARIOCA', '#0a6a3a', '#ffe23a', 'r'], ['FARMÁCIA 24H', '#f4f6f4', '#0a7a3c', 'r'], ['AÇAÍ DA PRAIA', '#3a0f52', '#ffd4ff', 'r'],
  ['CHURRASCARIA BRASA', '#4a0e08', '#ffb45a', 'r'], ['MERCADO ATLÂNTICO', '#0c3a6a', '#ffffff', 'r'], ['CAFÉ IPANEMA', '#1f2a24', '#f3e2bc', 'r'], ['BOSSA NOVA DISCOS', '#141018', '#5fe8d0', 'r'],
  ['THE RED LION', '#3a0c0c', '#f4d488', 'l'], ['FISH & CHIPS', '#0c2a5a', '#ffffff', 'ly'], ['NEWS AGENT', '#c8201c', '#ffffff', 'l'], ['TEA ROOMS', '#1f3a2a', '#f0e6c8', 'l'],
  ['BOULANGERIE', '#3a2410', '#ffe6b0', 'p'], ['CAFÉ MARGUERITE', '#0f3a24', '#f4e8c8', 'p'], ['PHARMACIE', '#eef4ee', '#0a7a3c', 'p'], ['LIBRAIRIE', '#141c3a', '#e8dcc0', 'p'],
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

// How each sign is built and lit: 0 backlit lightbox, 1 neon tube on a backboard, 2 painted board under
// gooseneck lamps, 3 LED dot matrix. Anything not listed is a lightbox.
const SIGN_KINDS = new Map([
  ...['BLUE NOTE BAR', 'カラオケ館', 'ゲームセンター', 'FLAMINGO LOUNGE', 'NIGHT LEAGUE', 'VISCERAL GARAGE', '焼肉 炎', 'BOSSA NOVA DISCOS', 'STONE CRAB BAR',
    'HOTEL', 'BAR', 'JAZZ', 'CINEMA', 'DINER', 'カラオケ', 'ホテル', '夜總會', 'SAMBA', 'MOTEL', 'SURF', 'DECO'].map(t => [t, 1]),
  ...['Hudson Books', 'Kestrel Coffee', 'FERRY STREET OYSTERS', 'GOLDEN STATE CYCLES', 'SHOE REPAIR', 'CORNER DELI & GROCERY', '居酒屋 さくら', '喫茶 月光', '寿司 海', 'STATION CAFE',
    'PADARIA DO SOL', 'CHURRASCARIA BRASA', 'CAFÉ IPANEMA', 'THE RED LION', 'TEA ROOMS', 'BOULANGERIE', 'CAFÉ MARGUERITE', 'LIBRAIRIE', 'SOUK SPICES', 'PEARL JEWELLERS',
    'FLAT WHITE CO', 'MEAT PIES', 'CUBAN COFFEE WINDOW', 'ART DECO GALLERY', 'KEY LIME KITCHEN', 'TABAC', 'BISTRO'].map(t => [t, 2]),
  ...['24H PHARMACY', 'PHARMACIE', 'PALM PHARMACY', 'MOTOR PARTS', '牛丼 二十四時間', 'FARMÁCIA 24H', 'PARKING'].map(t => [t, 3]),
]);
const kindOf = e => SIGN_KINDS.get(e[0]) || 0;

const FASCIA_CELLS = 68, BLADE_CELLS = 32;
const atlasId = (i, n) => new THREE.Color(i / n, 0, 0);
const SIGN_FONT = '"Helvetica Neue", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", Arial, sans-serif';
const SERIF_FONT = 'Didot, "Bodoni 72", Georgia, "Hiragino Mincho ProN", "Songti SC", serif';
const CONDENSED_FONT = '"Avenir Next Condensed", "DIN Condensed", "Helvetica Neue", "Hiragino Sans", Arial, sans-serif';
const mixHex = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), ch = s => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };

// One cell of both atlases. x is the face as seen by day, g what it gives off (neon and LED only).
// place(ctx, fn) lays the lettering out: one line on a fascia, a vertical stack on a blade.
function paintSign(x, g, w, h, e, i, letters) {
  const [text, bg, fg] = e, kind = kindOf(e), r = localRand(900 + i);
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  if (kind === 1) { // dark enamel backboard; the glass is pale and dull until it is switched on
    x.fillStyle = mixHex(bg, '#101012', 0.55); x.fillRect(0, 0, w, h);
    const tube = (ctx, width, style, blur = 0, colour = style) => { ctx.lineJoin = ctx.lineCap = 'round'; ctx.lineWidth = width; ctx.strokeStyle = style; ctx.shadowColor = colour; ctx.shadowBlur = blur; letters(ctx, (c, px, py, mw) => ctx.strokeText(c, px, py, mw), `600 1px ${CONDENSED_FONT}`); ctx.shadowBlur = 0; };
    x.save(); x.translate(2, 4); tube(x, 7, 'rgba(0,0,0,.55)'); x.restore();
    tube(x, 6, mixHex(fg, '#c9ccd0', 0.55)); tube(x, 2, 'rgba(255,255,255,.55)');
    g.globalAlpha = 0.45; tube(g, 10, fg, 22); g.globalAlpha = 1;
    tube(g, 5.5, fg); tube(g, 1.8, mixHex(fg, '#ffffff', 0.45));
  } else if (kind === 3) { // black panel, message in LEDs; the shader cuts it into pixels
    x.fillStyle = '#0b0d0f'; x.fillRect(0, 0, w, h);
    const pale = c => /^#[d-f].[d-f].[d-f]/.test(c), ink = !pale(bg) && bg[1] > 'b' ? bg : !pale(fg) ? fg : /PHARM|FARM|薬|藥/.test(text) ? '#2ee66a' : '#ffa51e';
    g.fillStyle = ink; letters(g, (c, px, py, mw) => g.fillText(c, px, py, mw), `900 1px ${CONDENSED_FONT}`);
    x.globalAlpha = 0.5; x.drawImage(g.canvas, g.sx, g.sy, w / 2, h / 2, 0, 0, w, h); x.globalAlpha = 1;
  } else if (kind === 2) { // signwritten timber: brush grain, plank joints, a raised gilt or cream letter
    x.fillStyle = mixHex(bg, '#5a5148', 0.12); x.fillRect(0, 0, w, h);
    for (let k = 0; k < 220; k++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,240,220,.05)'; x.fillRect(r() * w, r() * h, 30 + r() * 150, 1 + r() * 1.5); }
    x.fillStyle = 'rgba(0,0,0,.35)'; for (let y = h / 3; y < h - 4; y += h / 3) x.fillRect(0, y, w, 1.5);
    const font = `700 1px ${SERIF_FONT}`, ink = (dx, dy, colour) => { x.save(); x.translate(dx, dy); x.fillStyle = colour; letters(x, (c, px, py, mw) => x.fillText(c, px, py, mw), font); x.restore(); };
    ink(2.5, 3, 'rgba(0,0,0,.65)'); ink(0, 0, fg); ink(-0.6, -0.9, 'rgba(255,250,235,.18)');
  } else { // printed acrylic
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.fillStyle = fg; const heavy = i % 3;
    letters(x, (c, px, py, mw) => x.fillText(c, px, py, mw), `${heavy === 2 && w > h ? 'italic ' : ''}${heavy === 1 ? 700 : 900} 1px ${heavy === 1 ? CONDENSED_FONT : SIGN_FONT}`);
  }
  // weather: rain streaks from the top edge, grime settled along the bottom, a few chips
  for (let k = 0; k < (kind === 2 ? 26 : 12); k++) { const px = r() * w, len = h * (0.15 + r() * 0.5), s = x.createLinearGradient(0, 0, 0, len); s.addColorStop(0, 'rgba(30,24,18,.22)'); s.addColorStop(1, 'rgba(30,24,18,0)'); x.fillStyle = s; x.fillRect(px, 0, 1 + r() * 3, len); }
  const dirt = x.createLinearGradient(0, h * 0.72, 0, h); dirt.addColorStop(0, 'rgba(40,32,22,0)'); dirt.addColorStop(1, 'rgba(40,32,22,.34)'); x.fillStyle = dirt; x.fillRect(0, h * 0.72, w, h * 0.28);
  if (kind === 2) for (let k = 0; k < 46; k++) { x.fillStyle = r() < 0.6 ? 'rgba(180,165,140,.35)' : 'rgba(20,14,10,.4)'; x.fillRect(r() * w, r() < 0.5 ? r() * 8 : h - r() * 10, 1 + r() * 4, 1 + r() * 2); }
}
const sized = (font, px) => font.replace(' 1px ', ` ${px | 0}px `);
function signAtlases(list, cols, rows, cw, ch, letters) {
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const face = make(cols * cw, rows * ch), glow = make(cols * cw / 2, rows * ch / 2), x = face.getContext('2d'), g = glow.getContext('2d'), cell = make(cw, ch).getContext('2d');
  list.forEach((e, i) => {
    const cx = (i % cols) * cw, cy = (i / cols | 0) * ch;
    const half = make(cw / 2, ch / 2).getContext('2d'); half.scale(0.5, 0.5); half.sx = 0; half.sy = 0;
    cell.save(); cell.textAlign = half.textAlign = 'center'; cell.textBaseline = half.textBaseline = 'middle';
    paintSign(cell, half, cw, ch, e, i, letters(e));
    cell.restore(); x.drawImage(cell.canvas, cx, cy); g.drawImage(half.canvas, cx / 2, cy / 2);
  });
  const tex = c => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
  const out = [tex(face), tex(glow)];
  // photographed plaster (Poly Haven, CC0) breaks up the flat paint once it has decoded
  const img = new Image();
  img.onload = () => { x.save(); x.globalCompositeOperation = 'multiply'; list.forEach((e, i) => { if (kindOf(e) === 1 || kindOf(e) === 3) return; x.globalAlpha = kindOf(e) === 2 ? 0.55 : 0.22; x.drawImage(img, (i * 37) % 256, (i * 91) % 256, 256, 256, (i % cols) * cw, (i / cols | 0) * ch, cw, ch); }); x.restore(); out[0].needsUpdate = true; };
  img.src = PHOTO.plaster.map;
  return out;
}
const fasciaAtlas = () => signAtlases(FASCIAS, 4, 17, 512, 96, e => (ctx, draw, font) => { // one line, fitted
  const kind = kindOf(e); ctx.font = sized(font, kind === 2 ? 56 : kind === 1 ? 62 : 60); draw(e[0], 256, 50, 404);
});
const bladeAtlas = () => signAtlases(BLADES, 8, 4, 128, 512, e => (ctx, draw, font) => { // stacked; joined scripts run sideways instead
  if (/[؀-ۿ]/.test(e[0])) { ctx.save(); ctx.translate(64, 256); ctx.rotate(Math.PI / 2); ctx.font = sized(font, 82); draw(e[0], 0, 0, 440); ctx.restore(); return; }
  const chars = [...e[0]], step = Math.min(118, 450 / chars.length); ctx.font = sized(font, Math.min(92, step * 0.9));
  chars.forEach((c, k) => draw(c, 64, 256 + (k - (chars.length - 1) / 2) * step, 92));
});

// ---------- the sign as an object ----------
// Every box corner is [fraction of the face, extra metres], so rims, lamps and brackets keep their real size
// whatever the instance is scaled to. aPart: 0 printed face, 1 painted steel, 2 lamp hood, 3 lamp lens, 5 neon layer.
function signGeo(blade) {
  const P = [], O = [], N = [], U = [], A = [], I = [], drop = blade ? 0 : 0.085; // a fascia hangs just clear of the ledge above it
  const vert = (p, o, n, uv, part) => { P.push(p[0], p[1], p[2]); O.push(o[0], o[1] - drop); N.push(...n); U.push(...uv); A.push(part); };
  const quad = (c, n, part, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => { const at = A.length; I.push(at, at + 1, at + 2, at, at + 2, at + 3); for (let k = 0; k < 4; k++) vert([c[k][0][0], c[k][1][0], c[k][2]], [c[k][0][1], c[k][1][1]], n, uv[k], part); };
  const box = ([x0, x1], [y0, y1], z0, z1, part) => { // corners counter-clockwise from outside
    quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], part); if (blade) quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], part); // a fascia's backs face its wall
    quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], part); quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], part);
    quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], part); quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], part);
  };
  const L = [-0.5, 0], R = [0.5, 0], face = (z, flip, part) => { const l = flip ? R : L, r = flip ? L : R; quad([[l, L, z], [r, L, z], [r, R, z], [l, R, z]], [0, 0, flip ? -1 : 1], part); };
  const rim = blade ? 0.06 : 0.045, deep = blade ? 0.085 : -0.085, front = blade ? 0.125 : 0.07;
  const sides = blade ? [1, -1] : [1];
  face(blade ? 0.085 : 0.012, false, 0); if (blade) face(-0.085, true, 0);
  face(blade ? 0.108 : 0.04, false, 5); if (blade) face(-0.108, true, 5);
  for (const f of sides) { // the raised bezel that holds each face
    const z0 = f > 0 ? (blade ? 0.08 : deep) : -front, z1 = f > 0 ? front : -0.08;
    box([[-0.5, -rim], [0.5, rim]], [[0.5, 0], [0.5, rim]], z0, z1, 1); box([[-0.5, -rim], [0.5, rim]], [[-0.5, -rim], [-0.5, 0]], z0, z1, 1);
    box([[-0.5, -rim], [-0.5, 0]], [L, R], z0, z1, 1); box([[0.5, 0], [0.5, rim]], [L, R], z0, z1, 1);
  }
  if (blade) { // folded steel sides, bolt heads and a drip cap
    box([[-0.5, -rim * 0.7], [-0.5, 0]], [L, R], -0.08, 0.08, 1); box([[0.5, 0], [0.5, rim * 0.7]], [L, R], -0.08, 0.08, 1);
    box([[-0.5, -rim * 0.7], [0.5, rim * 0.7]], [[0.5, 0], [0.5, rim * 0.7]], -0.08, 0.08, 1); box([[-0.5, -rim * 0.7], [0.5, rim * 0.7]], [[-0.5, -rim * 0.7], [-0.5, 0]], -0.08, 0.08, 1);
    box([[-0.5, -0.09], [0.5, 0.09]], [[0.5, rim], [0.5, rim + 0.025]], -0.15, 0.15, 1);
    for (const s of [-0.3, 0.3]) box([[s, -0.02], [s, 0.02]], [[0.5, rim + 0.025], [0.5, rim + 0.09]], -0.02, 0.02, 1);
  } else {
    face(-0.084, true, 1); // back pan
    for (const s of [-0.34, 0.34]) box([[s, -0.03], [s, 0.03]], [[0, -0.03], [0, 0.03]], -0.56, -0.08, 1); // wall brackets
    for (const s of [-0.3, 0, 0.3]) { // three gooseneck lamps, shown on painted boards only
      box([[s, -0.014], [s, 0.014]], [[0.5, -0.002], [0.5, 0.024]], 0.05, 0.25, 2);
      box([[s, -0.09], [s, 0.09]], [[0.5, -0.062], [0.5, 0.018]], 0.18, 0.29, 2);
      box([[s, -0.07], [s, 0.07]], [[0.5, -0.08], [0.5, -0.062]], 0.195, 0.275, 3);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data, n] of [['position', P, 3], ['aOff', O, 2], ['normal', N, 3], ['uv', U, 2], ['aPart', A, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n));
  g.setIndex(I);
  return g;
}

const SIGN_NIGHT = { value: 1 }; // how much the electric signs count against the sky (signs.js)
function atlasMaterial([map, glow], list, cols, rows) { // instance colour red channel carries the atlas cell
  const cells = cols * rows, cellAspect = map.image.width / cols / (map.image.height / rows);
  const kinds = Array.from({ length: cells }, (_, i) => (list[i] ? kindOf(list[i]) : 0));
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, roughness: 0.5, metalness: 0, envMapIntensity: 0.7 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uSignNight = SIGN_NIGHT; sh.uniforms.uKind = { value: kinds };
    const vary = 'varying vec2 vCell, vAt, vM, vSize; varying float vPart, vKind, vSeed;\n';
    sh.vertexShader = vary + `attribute vec2 aOff; attribute float aPart; uniform float uKind[${cells}];\n` + sh.vertexShader
      .replace('#include <uv_vertex>', `
  { float id = floor(instanceColor.r * ${cells}.0 + 0.5); vKind = uKind[int(id)]; vPart = aPart;
    vSize = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
    vM = position.xy * vSize + aOff + vec2(0.0, ${map.image.height === 2048 ? '0.0' : '0.085'}); vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.545);
    // lettering keeps its proportions: a long board gets more field either side, not wider letters
    float fit = max(vSize.x / vSize.y / ${cellAspect.toFixed(5)}, 0.86);
    vCell = vec2((uv.x - 0.5) * fit + 0.5, uv.y);
    vAt = vec2(mod(id, ${cols}.0), ${rows - 1}.0 - floor(id / ${cols}.0)); }`)
      .replace('#include <color_vertex>', 'vColor = vec3(1.0);')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position.xy + aOff / vSize, position.z);
  if ((aPart > 1.5 && aPart < 3.5 && abs(vKind - 2.0) > 0.5) || (aPart > 4.5 && abs(vKind - 1.0) > 0.5)) transformed = vec3(0.0);`);
    sh.fragmentShader = vary + 'uniform float uSignNight;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
  vec2 cuv = (clamp(vCell, 0.012, 0.988) + vAt) / vec2(${cols}.0, ${rows}.0);
  vec3 art = mapTexelToLinear(texture2D(map, cuv)).rgb, lit = emissiveMapTexelToLinear(texture2D(emissiveMap, cuv)).rgb;
  diffuseColor.rgb = art;
  vec3 give = vec3(0.0); float rough = 0.55, metal = 0.0;
  float n = uSignNight * (0.86 + 0.28 * vSeed);
  if (vPart < 0.5) {
    if (vKind < 0.5) { // tubes behind the acrylic show through as soft bands, dimming into the corners
      float tubes = 0.86 + 0.14 * cos((vM.y / vSize.y) * 12.566);
      vec2 e = vSize * 0.5 - abs(vM); tubes *= mix(0.62, 1.0, smoothstep(0.0, 0.22, min(e.x, e.y)));
      if (vSeed > 0.86) tubes *= 1.0 - 0.5 * smoothstep(0.3, 0.0, abs(vM.x / vSize.x - (vSeed - 0.93) * 5.0)); // one failing tube
      float luma = dot(art, vec3(0.299, 0.587, 0.114));
      give = art * tubes * mix(0.85, 0.46, smoothstep(0.1, 0.7, luma)) * max(n, 0.06);
      diffuseColor.rgb *= 0.66; rough = 0.42;
    } else if (vKind < 1.5) {
      give = lit * 0.34 * max(n, 0.03) + lit * lit * 0.12 * n;
      rough = 0.5;
    } else if (vKind < 2.5) { // scallops from the three lamps, multiplied by the paint
      float down = clamp((vSize.y * 0.5 - vM.y) / 0.62, 0.0, 1.0), pool = 0.0;
      for (int k = -1; k <= 1; k++) { float dx = (vM.x - float(k) * 0.3 * vSize.x) / (0.24 + 0.75 * down); pool += exp(-dx * dx); }
      give = art * vec3(1.0, 0.76, 0.46) * pool * (1.05 - 0.7 * down) * 2.4 * n + art * vec3(0.06, 0.055, 0.05) * n;
      rough = 0.62;
    } else { // a diode every 22 mm, each a round dot in a black mask, averaged out once they are too small to see
      vec2 q = vM / 0.022; float far = smoothstep(0.3, 0.75, length(fwidth(q)));
      float dot1 = 1.0 - smoothstep(0.28, 0.5, length(fract(q) - 0.5));
      float led = mix(dot1 * 1.7, 0.75, far);
      give = (lit * 0.85 + vec3(0.002)) * led * mix(0.6, 1.0, n);
      diffuseColor.rgb *= mix(0.35 + dot1, 0.75, far); rough = 0.5;
    }
  } else if (vPart < 1.5) { diffuseColor.rgb = mix(vec3(0.022, 0.024, 0.027), vec3(0.13, 0.135, 0.14), step(0.5, vSeed)); rough = 0.38; metal = 0.6; }
  else if (vPart < 2.5) { diffuseColor.rgb = vec3(0.012, 0.016, 0.014); rough = 0.34; metal = 0.7; }
  else if (vPart < 3.5) { diffuseColor.rgb = vec3(0.35, 0.33, 0.28); give = vec3(3.2, 2.3, 1.2) * n; rough = 0.2; }
  else { // the glass tube itself, standing off its board
    float core = max(lit.r, max(lit.g, lit.b));
    if (core < 0.2) discard;
    give = lit * (1.15 * n + 0.04); diffuseColor.rgb = art * 1.2; rough = 0.12;
  }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = give;');
  };
  m.customProgramCacheKey = () => 'sign' + cols + 'x' + rows;
  return m;
}

// ---------- shop windows: each pane looks into a photographed room as wide as the whole shop ----------
// Instance colour: r = which interior (0-7) plus how brightly it is lit, g = this pane's offset from the middle of the
// shop (+32 m), b = the shop's width. Without one a pane picks its own room.
const ROOM_LIT = { value: 1 }; // shop lamps, turned down under a daytime sky (signs.js)
const shopRoom = (idx, lit, offset, width) => new THREE.Color(1 + idx + clamp(lit, 0, 0.98), offset + 32, width);
function shopGlass() {
  const m = new THREE.MeshStandardMaterial({ color: C(0x0a0d10), roughness: 0.08, metalness: 0.2, envMapIntensity: 0.3 });
  m.extensions = { derivatives: true, shaderTextureLOD: true };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uRoomLit: ROOM_LIT, tShops: ROOM_U.tShops, uSkyHor: FAC_U.uSkyHor, uSkyMid: FAC_U.uSkyMid, uNight: FAC_U.uNight });
    sh.vertexShader = 'varying vec3 vSW, vST, vSN, vSC, vShop; varying vec2 vSS, vSU;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  mat4 im = modelMatrix * instanceMatrix;
  vSW = (im * vec4(position, 1.0)).xyz; vSC = im[3].xyz; vST = normalize(im[0].xyz); vSN = normalize(im[2].xyz); vSS = vec2(length(im[0].xyz), length(im[1].xyz)); vSU = uv; vShop = vec3(0.0);
  #ifdef USE_INSTANCING_COLOR
    vShop = instanceColor; vColor = vec3(1.0);
  #endif`);
    sh.fragmentShader = `uniform float uRoomLit, uNight; uniform sampler2D tShops; uniform vec3 uSkyHor, uSkyMid; varying vec3 vSW, vST, vSN, vSC, vShop; varying vec2 vSS, vSU;
float sh2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.545); }
${ROOM_GLSL}
` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    vec3 v = vSW - cameraPosition, view = normalize(v), d = vec3(dot(view, vST), view.y, -dot(view, vSN)); d.z = max(d.z, 0.05);
    float own = step(0.9, vShop.r), id = sh2(floor(vSC.xz * 2.0 + 0.5)), which = own > 0.5 ? floor(vShop.r + 0.01) - 1.0 : floor(id * 8.0);
    float lit = own > 0.5 ? fract(vShop.r) : 0.35 + 0.5 * fract(id * 7.0), wide = own > 0.5 ? vShop.b : vSS.x;
    float x = (vSU.x - 0.5) * vSS.x + (own > 0.5 ? vShop.g - 32.0 : 0.0), seed = sh2(vec2(which, floor(wide * 8.0)) + floor((vSC.xz - vST.xz * (own > 0.5 ? vShop.g - 32.0 : 0.0)) * 0.5 + 0.5));
    vec3 size = vec3(wide * 0.5 + 0.9, 1.75, 5.5 + 2.5 * seed), q = vec3(x, vSW.y - 1.85, 0.0);
    vec3 tt = (vec3(sign(d.x), sign(d.y), 1.0) * size - q) / (d + vec3(1e-4));
    float t = min(min(abs(tt.x), abs(tt.y)), abs(tt.z)); vec3 h = q + d * t;
    vec3 c = roomPhoto(tShops, vec2(2.0, 4.0), which, h, size, floor(seed * 2.0) * 0.5, seed > 0.5 ? 1.0 : -1.0, max(fwidth(x), fwidth(vSW.y)) / max(d.z, 0.3) * 75.0);
    float grey = dot(c, vec3(0.3, 0.55, 0.15));
    vec3 lamp = mix(vec3(1.0, 0.76, 0.5), mix(vec3(1.0, 0.9, 0.76), vec3(0.86, 0.95, 1.0), step(0.85, seed)), step(0.55, fract(seed * 5.0)));
    c = mix(c, vec3(grey), 0.12) * lamp * (0.95 + 2.0 * grey * grey); // lamps in the picture stay bright
    c += c * vec3(1.0, 0.78, 0.5) * 0.7 * exp(-max(h.z, 0.0) * 1.1); // spots over the window display
    // goods in the window: a low plinth with its stock standing just behind the glass
    vec2 w = q.xy + d.xy / d.z * 0.55; float foot = w.y + 1.75, slot = floor(w.x / 0.34 + seed * 9.0), kind = sh2(vec2(slot, which)), tall = 0.52 + 0.75 * kind * step(0.35, kind);
    float across = abs(fract(w.x / 0.34 + seed * 9.0) - 0.5) * 0.34, body = step(across, mix(0.15, 0.05 + 0.08 * smoothstep(tall, tall - 0.3, foot), step(0.6, sh2(vec2(slot, 7.0))))) * step(foot, tall) * step(0.45, foot);
    float fog = smoothstep(0.03, 0.09, fwidth(w.x));
    vec3 stock = mix(vec3(0.16, 0.12, 0.09), 0.25 + 0.3 * cos(6.283 * (kind * 3.0 + vec3(0.0, 0.1, 0.22))), 0.6) * (0.5 + 0.9 * smoothstep(0.4, 1.3, foot));
    c = mix(c, stock * 1.3, max(step(foot, 0.45) * 0.9, body * (1.0 - fog)) * step(0.4, seed));
    totalEmissiveRadiance += c * (0.25 + 1.1 * lit) * uRoomLit * (lit > 0.12 ? 1.0 : 0.12);
    vec3 n = normalize(vSN), r = reflect(view, normalize(n + vST * ((vSU.x - 0.5) * 0.03 + 0.01 * sin(vSW.y * 2.1 + id * 9.0))));
    float az = atan(r.z, r.x), line = 0.12 + 0.3 * sh2(vec2(floor(az * 9.0), 3.0));
    vec3 env = mix((uSkyHor * 0.16 + 0.012) * (0.6 + 0.8 * sh2(vec2(floor(az * 9.0), 7.0))), mix(uSkyHor * 1.4, uSkyMid, smoothstep(0.15, 0.85, r.y)), smoothstep(line - 0.01, line + 0.01, r.y));
    env += uNight * vec3(1.0, 0.66, 0.36) * 0.2 * exp(-abs(r.y) * 9.0);
    totalEmissiveRadiance += env * (0.07 + 0.93 * pow(1.0 - clamp(-dot(view, n), 0.0, 1.0), 4.0)) * 0.9;
  }`);
  };
  m.customProgramCacheKey = () => 'shopglass';
  return m;
}

// stone and painted trim: one box and one crown moulding, each coloured per instance, so a street of different buildings
// stays one draw per block. The moulding runs along x, rises 0..1 and projects 0..1.
function mouldingGeo() {
  const s = new THREE.Shape([[0, 0], [0.1, 0], [0.1, 0.1], [0.17, 0.13], [0.2, 0.26], [0.3, 0.4], [0.34, 0.42], [0.34, 0.5], [0.66, 0.53], [0.66, 0.66], [0.72, 0.68], [0.78, 0.78], [0.94, 0.88], [1, 0.9], [1, 1], [0, 1]].map(p => new THREE.Vector2(p[0], p[1])));
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(-Math.PI / 2);
}
// a fluted cast-iron column, 1 m tall and 1 m across its base
function ironColumnGeo() {
  const parts = [], drum = (r0, r1, h, y, n = 12) => parts.push(new THREE.CylinderGeometry(r0, r1, h, n).translate(0, y, 0));
  drum(0.5, 0.5, 0.05, 0.025, 4); drum(0.42, 0.5, 0.05, 0.075); drum(0.3, 0.36, 0.72, 0.46); drum(0.4, 0.3, 0.04, 0.84); drum(0.52, 0.32, 0.08, 0.9); drum(0.6, 0.6, 0.06, 0.97, 4);
  return mergeSurf(parts);
}
// wrought-iron balusters cut out of one card: a bar every 13 cm with a scroll between, whatever the length
function railingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: C(0x17191b), roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide });
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec2 vBar;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vBar = vec2(position.x * length(instanceMatrix[0].xyz), (position.y + 0.5) * length(instanceMatrix[1].xyz));`);
    sh.fragmentShader = 'varying vec2 vBar;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float gap = abs(mod(vBar.x, 0.13) - 0.065), blur = fwidth(vBar.x), cut = abs(length(vec2(gap, (vBar.y - 0.3) * 0.5)) - 0.045);
  float iron = max(step(0.055, gap), step(cut, 0.008));
  if (blur > 0.05) iron = step(fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5), 0.24); // far off: a veil of the same density
  if (iron < 0.5) discard;`);
  };
  m.customProgramCacheKey = () => 'railing';
  return m;
}
// ribbed roller shutter: folds, a tide-line of grime and a dull sheen, over the metal scan
function shutterMaterial() {
  const m = weathered(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.6 }), 'metal', { scale: 1.1, strength: 0.7 }), base = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    base(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '').replace('float roughnessFactor', `float rib = sin(vGp.y * 78.0), ribFade = 1.0 - smoothstep(0.02, 0.06, fwidth(vGp.y));
  diffuseColor.rgb *= mix(0.8, 0.62 + 0.38 * smoothstep(-0.9, 0.7, rib), ribFade) * (0.55 + 0.45 * smoothstep(0.0, 1.1, vGp.y));
  float roughnessFactor`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>`)
      .replace('normal = normalize(normal + (mat3(viewMatrix) * gT', 'normal = normalize(normal + mat3(viewMatrix) * vec3(0.0, cos(vGp.y * 78.0) * 0.7 * (1.0 - smoothstep(0.02, 0.06, fwidth(vGp.y))), 0.0) + (mat3(viewMatrix) * gT');
  };
  m.customProgramCacheKey = () => 'shutter';
  return m;
}

function defBuildingKit(b, box, plane) {
  for (const key of new Set(CITY_FACADES[cityAt()])) b.def(key, box, facadeMaterial(key), { recv: true });
  const trim = (hex, set, o = {}) => weathered(new THREE.MeshStandardMaterial({ color: C(hex), roughness: 0.8, envMapIntensity: 0.5 }), set, o);
  const stone = trim(0xffffff, 'stone', { scale: 2.6, strength: 0.75 }); // tinted per instance: dressed stone, painted wood, cast iron
  b.def('stonework', box, stone, { recv: true });
  b.def('moulding', mouldingGeo(), stone, { recv: true });
  b.def('ironcol', ironColumnGeo(), weathered(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.4 }), 'plaster', { scale: 1.1, bump: 0.3 }), { fx: true });
  b.def('shutter', plane, shutterMaterial(), { recv: true });
  b.def('neon', box, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.4) }), { fx: true }); // glass tube, its gas given by the instance colour
  b.def('railing', plane, railingMaterial(), { fx: true });
  b.def('lantern', box, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.8) }), { fx: true });
  b.def('trimDark', box, weathered(new THREE.MeshStandardMaterial({ color: C(0x2a2e33), roughness: 0.45, metalness: 0.7, envMapIntensity: 1.1 }), 'metal'), { recv: true });
  const pad = canvasTex(512, 512, x => { x.scale(2, 2); x.fillStyle = '#3a3d40'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#ffd23a'; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 96, 0, TAU); x.stroke(); x.fillStyle = '#f2f2ee'; for (const [l, t, w, h] of [[80, 72, 24, 112], [152, 72, 24, 112], [80, 116, 96, 24]]) x.fillRect(l, t, w, h); }, { repeat: false, aniso: 4 });
  b.def('helipad', box, new THREE.MeshStandardMaterial({ map: pad, roughness: 0.7, emissive: 0xffffff, emissiveMap: pad, emissiveIntensity: 0.25 }));
  DR = localRand(2718);
  b.def('kit', box, weathered(new THREE.MeshStandardMaterial({ roughness: 0.66, metalness: 0.12 }), 'plaster', { scale: 1.3, bump: 0.5 }), { fx: true, recv: true });
  b.def('fascia', signGeo(false), atlasMaterial(fasciaAtlas(), FASCIAS, 4, 17), { recv: true });
  b.def('blade', signGeo(true), atlasMaterial(bladeAtlas(), BLADES, 8, 4), { recv: true });
  hangBlades(b);
  b.def('storefront', plane, shopGlass());
  // timber water tank with a conical lid on a steel frame
  { const parts = [new THREE.CylinderGeometry(1.5, 1.5, 3, 16).translate(0, 4, 0), new THREE.ConeGeometry(1.75, 1.1, 16).translate(0, 6.05, 0)];
    for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(new THREE.BoxGeometry(0.16, 2.5, 0.16).translate(x, 1.25, z));
    for (const y of [2.9, 4, 5.1]) parts.push(new THREE.TorusGeometry(1.52, 0.04, 5, 20).rotateX(Math.PI / 2).translate(0, y, 0));
    b.def('waterTank', mergeSurf(parts), trim(0x7a5a42, 'plaster', { scale: 1.2 })); }
}
const cityAt = () => W.map.city || 'any';
let SIGN_SPILL = null; // additive glow on walls and pavement around anything lit; canyon.js fades it with the daylight
const signColor = e => { // what a sign throws on the wall and pavement around it
  const kind = kindOf(e), bg = C(e[1]), hsl = {}; bg.getHSL(hsl);
  if (kind === 2) return C('#ffb56a').multiplyScalar(0.4);
  return (kind === 0 && hsl.s > 0.5 && hsl.l > 0.2 ? bg : C(e[2])).multiplyScalar(kind === 1 ? 0.95 : kind === 3 ? 0.55 : 0.75);
};
// A sign hung out over the pavement is followed by its top arm: give it a foot arm and a diagonal stay as well.
function hangBlades(b) {
  const put = b.put.bind(b), q = new THREE.Quaternion(), out = new THREE.Vector3();
  let last = null;
  b.put = (s, key, x, y, z, ry, sx, sy, sz, color, fallback) => { // fallback must reach the kit: without it the stand-in frontages stay drawn through the imported buildings
    put(s, key, x, y, z, ry, sx, sy, sz, color, fallback);
    if (key === 'metal' && last && sx === 0.08 && sz === 1.2) {
      put(s, 'metal', x, y - last - 0.16, z, ry, 0.06, 0.06, 1.2);
      q.setFromAxisAngle(out.set(0, 1, 0), ry); out.set(0, 0, 1).applyQuaternion(q);
      put(s, 'metal', x - out.x * 0.28, y + 0.36, z - out.z * 0.28, new THREE.Euler(0.86, ry, 0, 'YXZ'), 0.035, 0.035, 0.94);
    }
    last = key === 'blade' ? sy : null;
  };
}
const mergeSurfUV = list => { // mergeSurf projects uvs from position; keep each quad's own 0..1 instead
  const out = mergeSurf(list), uv = out.attributes.uv; let n = 0;
  for (const g of list) { const q = g.toNonIndexed().attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(n++, q.getX(i), q.getY(i)); }
  return out;
};
function defStreetDetail(b, plane) {
  const soft = canvasTex(128, 128, (x, w, h) => { // inverse-square-ish falloff, dithered so the dark end does not band
    const im = x.createImageData(w, h), d = im.data, r = localRand(5);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w * 2 - 1, v = (j + 0.5) / h * 2 - 1, q = u * u * 0.85 + v * v, f = Math.max(0, (1 / (1 + 7 * q) - 0.125) / 0.875), o = (j * w + i) * 4;
      d[o] = d[o + 1] = d[o + 2] = f * 255 + r() - 0.5; d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  }, { repeat: false });
  SIGN_SPILL = new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
  b.def('glowWall', plane, SIGN_SPILL, { order: 3 });
  // the pool under a sign, and a narrower tongue of it drawn out toward the road, as wet paving smears a light
  const floor = (w, d, z) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0, z);
  b.def('glowFloor', mergeSurfUV([floor(1, 1, 0), floor(0.72, 0.8, -0.08), floor(0.46, 1.5, 0.3)]), SIGN_SPILL, { order: 3 });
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
    put('stonework', u, top, z, 1.3, 1.6, 0.6, kitTone('#6a4436')); put('stonework', u, top + 0.86, z, 1.5, 0.14, 0.8, kitTone('#8c857a'));
    for (const d of [-0.35, 0.35]) put('pipe', u + d, top + 1.2, z, 0.26, 0.55, 0.26);
  }
  if (city === 'paris') {
    put('mansard', 0, y + 1.55, -inset - 4.6, width - 0.1, 2.5, 9.6);
    for (let x = -half + 1.6; x < half - 1; x += f.bw) { put('stonework', x, y + 1.3, -inset - 0.55, 1.15, 1.5, 0.9, kitTone('#c2b596')); put('trimDark', x, y + 1.25, -inset - 0.08, 0.72, 1.05, 0.06); put('mansard', x, y + 2.2, -inset - 0.55, 1.4, 0.34, 1.1); }
  }
  if (!f.wall && floors > 8) { r(); put('trimDark', 0, y + 2.2, -inset - 4, width * 0.66, 3.4, 0.2); } // plant screen; the draw is the street's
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
  rio: { door: ['#24584e', '#8a5a26', '#2c4472', '#7c2c34'], awn: ['#24684c', '#b0802c', '#98402f'], trimc: ['#4f7f76', '#b89258', '#5a6f94', '#a8685a'], pipe: '#b8b4a8' },
  miami: { door: ['#2f6a70', '#a8574f', '#d8cfbc'], awn: ['#2f7f80', '#b4574f', '#c89a4a'], trimc: ['#8fb8b0', '#d8aba0', '#dfd9ca', '#d6bf94'], pipe: '#b8b2a4' },
  sydney: { door: ['#1a4a6a', '#2a3a30', '#e8e4da'], awn: ['#14506a', '#2a5a3a'], trimc: ['#e8e4da', '#2a3a44'], pipe: '#5a6064' },
  dubai: { door: ['#3a2614', '#14303a', '#1a1a1e'], awn: ['#14505a', '#6a4a18'], trimc: ['#a8824a', '#5a4020'], pipe: '#8a7a5a' },
  any: { door: ['#2a2a2e', '#4a2a1a'], awn: ['#7a2a20', '#1f4a46'], trimc: ['#8a8d90'], pipe: '#3a3e42' },
};
const CLOTHES = ['#d8d4cc', '#b83a30', '#2a5a8a', '#e0b040', '#3a7a58', '#8a8a92', '#d87a9a'];
const pickD = a => a[(DR() * a.length) | 0];

function detailAwnings(put, o, S, door) { // striped cloth with a hanging valance over some shop bays
  const { city, width } = o, BW = 3.2, n = Math.floor((width + 0.2) / BW);
  const share = { paris: 0.5, london: 0.3, rio: 0.45, miami: 0.45, nyc: 0.22, sf: 0.3, sydney: 0.35, tokyo: 0.2, hongkong: 0.25, dubai: 0.2 }[city] || 0.2;
  const a = kitTone(pickD(S.awn)), b = kitTone(DR() < 0.6 ? '#e8e0cc' : pickD(S.awn));
  for (let i = 0; i < n; i++) {
    if (DR() > share || i === door) continue;
    const v = localRand(((o.B ? o.B.seed : 0.5) * 6e8 + i * 131 + 3) | 0); // its own dice: the shared streams stay where they were
    const u = -width / 2 + BW * (i + 0.5), cut = (v() * 4) | 0, w = BW - 0.3 - (cut === 3 ? 0.7 : 0), slats = [7, 1, 3, 11][cut], deep = 0.85 + 0.35 * v();
    const first = v() < 0.35 ? kitTone(S.awn[(v() * S.awn.length) | 0]) : a;
    for (let k = 0; k < slats; k++) { const x = u + (k + 0.5 - slats / 2) * w / slats, c = k % 2 ? b : first;
      put('awning', x, 2.81, 0.04 + 0.62 * deep, w / slats + 0.004, 1, 1.24 * deep, c); put('kit', x, cut === 1 ? 2.56 : 2.5, 0.01 + 1.24 * deep, w / slats - (slats > 1 ? 0.03 : 0), cut === 1 ? 0.13 : k % 2 ? 0.2 : 0.3, 0.025, c); }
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

function detailFrontage(put, o, f, bays) { // o as in dressBuilding, plus base
  const { city, width, base, front } = o, S = FRONT_STYLE[city] || FRONT_STYLE.any, half = width / 2;
  LAST_FRONT = o.B;
  detailAwnings(put, o, S, detailEntrance(put, o, S));
  if (f.wall) detailWindows(put, o, S, f, bays);
  // downpipes with hoppers and straps at the party walls
  const pipe = kitTone(S.pipe), run = Math.min(front - 0.1, 32), x = (DR() < 0.5 ? -1 : 1) * (half - 0.11);
  if (f.wall) {
    put('kit', x, run / 2, 0.24, 0.11, run, 0.11, pipe); put('kit', x, run + 0.12, 0.26, 0.34, 0.3, 0.26, pipe);
    for (let y = 1.2; y < run; y += 2.6) put('kit', x, y, 0.22, 0.2, 0.07, 0.16, pipe);
    // quoins up the corners of stone and London fronts
    if (city === 'london' || city === 'paris' || city === 'sydney') for (const d of [-1, 1]) for (let y = base + 0.3, j = 0; y < Math.min(front - 0.4, base + 20); y += 0.46, j++) put('stonework', d * (half - (j % 2 ? 0.22 : 0.34)), y, 0.06, j % 2 ? 0.44 : 0.68, 0.43, 0.2, o.B.stone);
  }
  // meter boxes, a vent and an intercom at street level
  const mx = -x * 0.985; put('kit', mx, 1.35, 0.2, 0.22, 0.5, 0.14, kitTone('#7a7e7c')); put('kit', mx, 2.0, 0.19, 0.18, 0.28, 0.12, kitTone('#5a5e60')); put('kit', mx, 2.62, 0.17, 0.035, 1.0, 0.035, pipe);
}
function pickFacade(city, r) { return CITY_FACADES[city][(r() * CITY_FACADES[city].length) | 0]; }

// dark woods, old bronze and painted iron for shopfronts and joinery; each city leans its own way
const SHOP_PAINT = {
  nyc: [0x16191b, 0x1f2a24, 0x2b1c17, 0x23262b, 0x3a322a, 0x14202c], london: [0x101312, 0x16301f, 0x3c1416, 0x15233c, 0x2b2b2a], paris: [0x1b3a2c, 0x3f161c, 0x1c2740, 0x8a8069, 0x24211d],
  tokyo: [0x2c241c, 0x8c887c, 0x1a1e26, 0x3a3a3a], hongkong: [0x6a6c68, 0x1c3a33, 0x4a1a16, 0x2a2c2e], dubai: [0x6a5232, 0x2b2620, 0x9a8a68], sf: [0x24343a, 0x8c8574, 0x4a2b20, 0x2a2a26],
  miami: [0xd8d2c4, 0x22302f, 0xbfae94, 0x2a2624, 0x5f8480], rio: [0xc4b899, 0x1f4a38, 0x24405c, 0x7c4a26], sydney: [0x1f352f, 0xb0a88e, 0x46231a, 0x23292c], any: [0x1c2023, 0x332b24, 0x26302c],
};
const mixC = (a, b, t) => a.clone().lerp(b, t);
const WHITE = new THREE.Color(1, 1, 1);

// The street's shared dice decide height and setbacks; everything about how a building looks comes from its own (q).
// Returns the height of the front wall.
function raiseFacade(put, key, o) { // o: { width, base, city, r, tint }
  const { width, base, city, r } = o, f = FACADES[key], floorH = f.fh, R = (a, c) => a + (c - a) * r();
  const range = { nyc: [8, 30], tokyo: [6, 18], sf: [4, 13], rio: [4, 14], miami: [3, 12], london: [4, 12], paris: [5, 7], dubai: [10, 36], hongkong: [12, 34], sydney: [5, 22], any: [6, 24] }[city];
  const glass = !f.wall, seed = DR(), q = localRand((seed * 1e9) | 0);
  const floors = Math.round(range[0] + (range[1] - range[0]) * Math.pow(r(), 1.5)) + (glass ? 3 : 0), depth = 12;
  const stepped = city !== 'paris' && floors > 9 && (city === 'nyc' || r() < 0.4);
  const tiers = stepped ? [[Math.max(4, Math.round(floors * R(0.35, 0.55))), 0], [0, R(1.4, 2.6)]] : [[floors, 0]];
  if (stepped) { tiers[1][0] = floors - tiers[0][0]; if (tiers[1][0] > 12) { const n = Math.round(tiers[1][0] * R(0.55, 0.75)); tiers.push([tiers[1][0] - n, tiers[1][1] + R(1.4, 2.4)]); tiers[1][0] = n; } }
  const B = { put, key, f, city, width, base, seed, q, paint: C(f.paints[(q() * f.paints.length) | 0]).multiplyScalar(0.82 + 0.36 * q()) };
  B.stone = f.wall ? C(f.sill).lerp(B.paint, 0.3).multiplyScalar(0.85 + 0.3 * q()) : C(0x2a2d31);
  B.iron = C([0x17191b, 0x1d2420, 0x2a2018, 0x3a3c3d][(q() * 4) | 0]);
  let y = base, front = base;
  tiers.forEach(([n, inset], k) => {
    const h = n * floorH, w = Math.max(f.bw * 2, width - inset * 2), d = depth - inset * 0.6, bays = Math.max(1, Math.floor((w - 0.5) / f.bw));
    (glass ? glassTier : masonryTier)(B, { n, inset, k, h, w, d, bays, y, last: k === tiers.length - 1 });
    // draws the street's dice make for each style, kept so that no building further along changes
    if (f.extra === 'balcony') for (let i = 0; i < bays; i++) { if (r() < 0.45) for (let j = 1; j < Math.min(n, 9); j++) put('balcony', (i + 0.5 - bays / 2) * f.bw, y + j * floorH + 0.12, 0.04, (f.bw - 0.3) / 2.7, 1, 0.85); }
    if (f.extra === 'ac') for (let i = 0, m = bays * 2; i < m; i++) { const x = ((r() * bays | 0) + 0.5 - bays / 2) * f.bw + R(-0.4, 0.4), at = y + ((r() * (k ? 0 : Math.min(n, 9)) | 0) + 0.5) * floorH + f.cy - f.wh / 2 - 0.34; if (!glass && !k) { put('ac', x, at, 0.22, 0.8, 0.5, 0.45); put('fan', x + 0.14, at, 0.455, 0.9, 0.9, 1); } }
    if (f.extra === 'escape' && !k && bays > 2 && r() < 0.6) { const u = ((r() * (bays - 1) | 0) + 1 - bays / 2) * f.bw; if (!B.broken) fireEscape(B, u, y, n); }
    y += h; if (!k) front = y;
  });
  // roof: plant room, tank or mast
  const inset = tiers[tiers.length - 1][1];
  put('stonework', R(-width / 6, width / 6), y + 1.9, -inset - 6, R(3.5, 6), 3, 4, mixC(B.paint, B.iron, 0.4));
  if (city !== 'paris') { if (floors > 12 && r() < 0.4) { put('helipad', 0, y + 0.85, -6, 8, 0.3, 8); for (const u of [-3.7, 3.7]) put('beacon', u, y + 1.1, -2.4, 0.3, 0.3, 0.3); }
  else if (city === 'nyc' ? r() < 0.75 : r() < 0.25) put('waterTank', R(-width / 5, width / 5), y + 0.6, -inset - R(2.4, 4), 1, R(0.9, 1.15), 1); }
  if (floors > 16 && r() < 0.6) { const h = R(8, 20); put('pipe', 0, y + 3 + h / 2, -inset - 6, 0.3, h, 0.3); put('beacon', 0, y + 3 + h, -inset - 6, 0.4, 0.4, 0.4); }
  dressBuilding(put, { key, width, city, r, y, inset, floors, front, base });
  detailFrontage(put, { city, width, base, front, floors: tiers[0][0], B }, f, Math.max(1, Math.floor((width - 0.5) / f.bw)));
  return front;
}

const facLit = (city, q) => ({ nyc: 0.85, miami: 1.2, tokyo: 1.3, hongkong: 1.4, dubai: 1.1, paris: 0.9, london: 0.9 }[city] || 1) * (0.45 + 1.2 * q() * q() + 0.2 * q());
// one block of wall with windows: z is its front face
const wallBox = (B, u, w, z, d, y0, y1, flags, lit = B.lit) => B.put(B.key, u, (y0 + y1) / 2, z - d / 2, w, y1 - y0, d, packFacade(B.paint, B.seed, flags, lit));

function fireEscape(B, u, y, n) {
  const fh = B.f.fh, wide = B.f.bw * 2 / 6.2;
  for (let j = 1; j < Math.min(n, 12); j++) B.put('escape', u, y + j * fh + 0.05, 0.08, wide, fh / 3.4, 1);
  B.put('metal', u - B.f.bw * 0.86, y - 0.4 + fh / 2, 1.05, 0.04, fh + 1.1, 0.04); B.put('metal', u - B.f.bw * 0.72, y - 0.4 + fh / 2, 1.05, 0.04, fh + 1.1, 0.04); // drop ladder
  for (let k = 0; k < 9; k++) B.put('metal', u - B.f.bw * 0.79, y - 0.7 + k * 0.4, 1.05, 0.3, 0.03, 0.03);
}

// projecting cornice with brackets, blocking course and coping across one wall
function corniceRun(B, u, w, z, top, big) {
  const { put, stone, q } = B, h = big ? 0.95 : 0.5, out = big ? 0.85 : 0.42, col = big ? mixC(stone, B.paint, 0.15) : stone;
  put('moulding', u, top - h * 0.55, z, w + out * 1.6, h, out, col);
  put('stonework', u, top + h * 0.45 + 0.32, z - 0.16, w, 0.72, 0.34, B.paint); put('stonework', u, top + h * 0.45 + 0.72, z - 0.14, w + 0.16, 0.12, 0.48, stone); // parapet and coping
  if (!big) return;
  const step = B.f.bw / (B.brackets || 2), n = Math.max(2, Math.round((w - 0.5) / step));
  for (let i = 0; i <= n; i++) put('stonework', u + (i / n - 0.5) * (w - 0.4), top - h * 0.5, z + 0.2, 0.17, 0.5, 0.4, col);
  put('stonework', u, top - h * 0.55 - 0.16, z + 0.04, w + 0.1, 0.16, 0.16, stone);
}

// Masonry: a composed front (plain, piers, bay windows, or two wings round a light court) on a stone base, with belts and cornice
function masonryTier(B, T) {
  const { put, f, q, width, stone, city } = B, { n, inset, k, h, w, d, bays, y, last } = T, top = y + h, z = -inset, at = i => (i + 0.5 - bays / 2) * f.bw;
  const deco = f.extra === 'eyebrow' || city === 'miami' || city === 'rio', modern = f.wall === 'concrete' || f.wall === 'metal';
  if (!k) {
    B.lit = facLit(city, q); B.brackets = q() < 0.5 ? 2 : 1;
    B.flags = (q() < 0.34 ? FAC_FLAGS.pair : q() < 0.5 ? FAC_FLAGS.centre : 0) | (!modern && !deco && q() < 0.45 ? FAC_FLAGS.surround : 0) | (!modern && !deco && q() < 0.5 ? FAC_FLAGS.keys : 0) | (!modern && !deco && q() < 0.35 ? FAC_FLAGS.six : 0);
    const r1 = q(); B.comp = deco || modern ? (r1 < 0.45 ? 'plain' : 'bay') : bays > 4 && n > 5 && r1 < 0.3 && f.extra !== 'rails' ? 'court' : r1 < 0.6 ? 'piers' : r1 < 0.82 && city !== 'paris' ? 'bay' : 'plain';
    B.rows = !modern && !deco && q() < (f.wall === 'brick2' ? 0.55 : 0.8) ? (n > 8 && q() < 0.5 ? 2 : 1) : 0; B.broken = false;
  }
  const arch = last && !modern && !deco && q() < 0.5 ? FAC_FLAGS.archTop : 0, base = k ? 0 : B.rows, flags = B.flags | arch | (base ? FAC_FLAGS.stoneBase + FAC_FLAGS.rows * base : 0);
  const big = last || q() < 0.3, belt = (u, wide, zz, yy, s = 1) => put('moulding', u, yy - 0.2 * s, zz, wide + 0.16, 0.34 * s, 0.24 * s, stone);
  const comp = k && B.comp === 'court' ? 'piers' : B.comp;
  if (comp === 'court') { // the lowest storeys run through; above them two wings stand forward of a recessed court
    const low = Math.max(1, base), yc = y + low * f.fh, wing = (Math.floor(bays * 0.4)) * f.bw + 0.5, off = (w - wing) / 2, gap = w - wing * 2;
    B.broken = true;
    wallBox(B, 0, w, z, d, y, yc, B.flags | (base ? FAC_FLAGS.stoneBase + FAC_FLAGS.rows * base : 0)); belt(0, w, z, yc + 0.1, 1.3);
    wallBox(B, 0, gap + 0.4, z - 3.2, d - 3.2, yc, top, B.flags | arch); put('stonework', 0, yc + 0.35, z - 0.1, gap, 0.7, 0.2, stone);
    for (const s of [-1, 1]) { wallBox(B, s * off, wing, z, d, yc, top, B.flags | arch); corniceRun(B, s * off, wing, z, top, big); if (n > low + 3) belt(s * off, wing, z, top - f.fh); }
    corniceRun(B, 0, gap, z - 3.2, top, false);
    if (!k) for (const s of [-1, 1]) for (let j = 1; j < Math.min(n - low, 7); j++) if (q() < 0.3) put('ac', s * (gap / 2 - 0.2), yc + j * f.fh - 0.4, z - 1.6, 0.4, 0.45, 0.7);
  } else {
    wallBox(B, 0, w, z, d, y, top, flags);
    corniceRun(B, 0, w, z, top, big);
    if (base) belt(0, w, z, y + base * f.fh + 0.1, 1.2);
    if (n > base + 3 && !deco && !modern) belt(0, w, z, top - f.fh, 0.9);
    if (comp === 'piers') {
      const every = bays > 4 && q() < 0.5 ? 2 : 1, y0 = y + base * f.fh + 0.25, y1 = top - f.fh - 0.1, tall = y1 - y0;
      if (tall > f.fh) for (let i = 0; i <= bays; i += every) { const u = (i - bays / 2) * f.bw; if (Math.abs(u) > w / 2) continue; put('stonework', u, y0 + tall / 2, z + 0.03, 0.42, tall, 0.3, f.wall === 'brick2' ? B.paint : stone); put('stonework', u, y1 - 0.16, z + 0.05, 0.56, 0.34, 0.4, stone); put('stonework', u, y0 + 0.2, z + 0.05, 0.54, 0.4, 0.38, stone); }
    } else if (comp === 'bay' && !k && n > 3) { // stacked bays on corbels, each with its own little roof
      const spots = bays > 4 ? [1, bays - 2] : [(bays / 2) | 0], y0 = y + Math.max(1, base) * f.fh - 0.05, y1 = top - (n > 6 ? f.fh : 0) - 0.3, out = 0.62;
      B.broken = true;
      for (const i of spots) {
        const u = at(i), bw = f.bw * 0.94 + 0.2;
        B.put(B.key, u, (y0 + y1) / 2, z + out / 2 - 0.1, bw, y1 - y0, out + 0.2, packFacade(mixC(B.paint, stone, deco ? 0.5 : 0.1), B.seed, flags & ~(FAC_FLAGS.stoneBase | FAC_FLAGS.archTop | FAC_FLAGS.pair | FAC_FLAGS.centre), B.lit * 1.3));
        put('moulding', u, y1 - 0.1, z + out - 0.2, bw + 0.3, 0.42, 0.42, stone); put('stonework', u, y1 + 0.24, z + out / 2, bw + 0.3, 0.14, out + 0.5, stone);
        put('stonework', u, y0 - 0.08, z + out / 2, bw + 0.1, 0.2, out + 0.1, stone); put('stonework', u, y0 - 0.3, z + out * 0.3, bw * 0.8, 0.28, out * 0.6, stone);
      }
    }
    if (deco) decoTier(B, T);
  }
  // cut stone that stands proud of the lower windows, where it can be seen in the round
  if (!k && comp !== 'court' && !deco) {
    const wide = B.flags & FAC_FLAGS.pair ? i => (i % 2 ? 0.8 : 1.12) : B.flags & FAC_FLAGS.centre ? i => (Math.abs(i - (bays - 1) / 2) < 0.8 ? 1.25 : 0.9) : () => 1;
    for (let j = base; j < Math.min(n - 1, 6); j++) for (let i = 0; i < bays; i++) {
      const ww = Math.min(f.ww * wide(i), f.bw * 0.86), mid = y + (j + 0.5) * f.fh + f.cy, u = at(i);
      put('stonework', u, mid - f.wh / 2 - 0.07, z + 0.09, ww + 0.28, 0.13, 0.24, stone);
      if (!(B.flags & FAC_FLAGS.surround)) put('stonework', u, mid + f.wh / 2 + 0.12, z + 0.04, ww + 0.26, 0.22, 0.13, stone);
      else if (j === base) { put('moulding', u, mid + f.wh / 2 + 0.14, z, ww + 0.5, 0.24, 0.34, stone); for (const s of [-1, 1]) put('stonework', u + s * (ww / 2 + 0.1), mid + f.wh / 2, z + 0.1, 0.14, 0.34, 0.22, stone); }
    }
  }
  if (f.extra === 'rails') for (let j = 1; j < n; j++) { const long = j === 1 || j === n - 2, sill = y + (j + 0.5) * f.fh + f.cy - f.wh / 2;
    if (long) { put('moulding', 0, sill - 0.34, z, w, 0.34, 0.66, stone); put('metal', 0, sill + 0.92, z + 0.62, w, 0.05, 0.05); put('metal', 0, sill + 0.12, z + 0.62, w, 0.03, 0.03); put('railing', 0, sill + 0.48, z + 0.62, w - 0.1, 0.86, 1); }
    else if (j < 7) for (let i = 0; i < bays; i++) { put('metal', at(i), sill + 0.62, z + 0.12, f.ww + 0.1, 0.045, 0.045); put('railing', at(i), sill + 0.34, z + 0.12, f.ww + 0.06, 0.6, 1); } }
}

// Miami and Rio: shaded eyebrows, a fluted centre pylon through the parapet, and painted bands
function decoTier(B, T) {
  const { put, f, q, stone } = B, { n, k, w, bays, y, h, inset } = T, z = -inset, top = y + h, white = mixC(stone, C(0xbdb4a2), 0.4), accent = mixC(B.paint, C([0x6fa39c, 0xc98a7c, 0xc4a468, 0x7f9cae][(B.seed * 4) | 0]), 0.55);
  const every = B.comp === 'plain' ? 1 : 2, gap = w > 11 && !k ? f.bw * 0.5 : 0;
  // on South Beach some fronts carry tubing under their eyebrows and up the pylon, and it colours the plaster round it
  const gas = B.city === 'miami' && !k && q() < 0.5 ? [[1, 0.16, 0.5], [0.1, 0.85, 0.82], [1, 0.46, 0.12], [0.45, 0.28, 1]][(q() * 4) | 0] : null, tube = gas && new THREE.Color(...gas).multiplyScalar(0.6), wash = gas && new THREE.Color(...gas).multiplyScalar(0.55);
  for (let j = 0; j < n; j += every) { const yy = y + (j + 0.5) * f.fh + f.cy + f.wh / 2 + 0.16; for (const s of gap ? [-1, 1] : [0]) { const ww = gap ? w / 2 - gap : w + 0.1, u = s * (gap + ww / 2); put('joinery', u, yy, z + 0.34, ww, 0.13, 0.72, white); put('joinery', u, yy - 0.5 * f.wh - 0.16, z + 0.03, ww, 0.05, 0.1, accent); if (gas && j < 5) { put('neon', u, yy - 0.09, z + 0.66, ww - 0.1, 0.03, 0.03, tube); put('glowWall', u, yy - 0.15, z + 0.06, ww * 1.15, 2.2, 1, wash); } } }
  if (gap) { // pylon with three flutes, rising past the roof in steps
    put('joinery', 0, (y + top) / 2 + 1, z + 0.22, gap * 1.7, h + 2, 0.5, B.paint);
    if (gas) for (const s of [-1, 1]) { put('neon', s * gap * 0.82, (y + top) / 2 + 0.9, z + 0.5, 0.03, h + 1.6, 0.03, tube); put('glowWall', s * gap * 0.8, (y + top) / 2 + 0.9, z + 0.49, 1.8, h * 1.1, 1, wash); }
    for (const s of [-0.5, 0, 0.5]) put('joinery', s * gap * 0.9, (y + top) / 2 + 1.5, z + 0.52, 0.2, h + 1, 0.2, white);
    for (const [s, up] of [[1.25, 2.3], [0.85, 2.9], [0.45, 3.5]]) put('joinery', 0, top + up, z + 0.2, gap * s, 0.62, 0.46, white);
  }
}

// Curtain walls: a shaft with a slipped second volume, a stone or metal podium, fins, and a plant screen on the roof
function glassTier(B, T) {
  const { put, f, q } = B, { n, inset, k, h, w, d, bays, y, last } = T, top = y + h, z = -inset;
  if (!k) { B.lit = facLit(B.city, q); B.comp = q(); B.pod = C([0x6b665c, 0x2a2c2e, 0x8a8272, 0x3c3630][(q() * 4) | 0]); }
  wallBox(B, 0, w, z, d, y, top, 0);
  const fin = (u, zz, y0, y1) => put('metal', u, (y0 + y1) / 2, zz + 0.12, 0.09, y1 - y0, 0.3);
  if (B.comp < 0.55 && bays > 3 && n > 4) { // the slipped volume: part of the front steps forward and stops short or runs on
    const wide = Math.max(2, Math.round(bays * (0.35 + 0.25 * q()))) * f.bw + 0.5, side = q() < 0.5 ? -1 : 1, hi = last && q() < 0.5 ? top + f.fh : top - f.fh * (1 + (q() * 3 | 0)), lo = y + f.fh * (k ? 0 : 1 + (q() * 2 | 0));
    wallBox(B, side * (w - wide) / 2, wide, z + 0.6, 6, lo, hi, 0); put('trimDark', side * (w - wide) / 2, lo - 0.1, z + 0.3, wide + 0.06, 0.2, 0.68); put('trimDark', side * (w - wide) / 2, hi + 0.35, z + 0.3, wide + 0.06, 0.7, 0.68);
    for (let i = 0, m = Math.round((wide - 0.5) / f.bw); i <= m; i += 2) fin(side * (w - wide) / 2 + (i - m / 2) * f.bw, z + 0.6, lo, hi);
  } else if (B.comp < 0.8) for (let i = 0; i <= bays; i += B.comp < 0.68 ? 1 : 2) fin((i - bays / 2) * f.bw, z, y, top);
  else for (let j = 2; j < n; j += 1) put('trimDark', 0, y + j * f.fh, z + 0.1, w + 0.1, 0.16, 0.34); // ledged slab edges
  if (!k) { // podium frame in stone round the first two storeys
    const ph = Math.min(2, n) * f.fh; for (let i = 0; i <= bays; i += 2) { const u = (i - bays / 2) * f.bw; put('stonework', clamp(u, -w / 2 + 0.3, w / 2 - 0.3), y + ph / 2, z + 0.12, 0.55, ph, 0.5, B.pod); }
    put('stonework', 0, y + ph, z + 0.14, w, 0.6, 0.56, B.pod); put('stonework', 0, y + ph + 0.36, z + 0.2, w + 0.1, 0.12, 0.72, B.pod);
  }
  put('trimDark', 0, top + 0.16, z - d / 2 + 0.1, w + 0.24, 0.36, d + 0.3);
  put('trimDark', 0, top + 0.9, z - 0.06, w, 1.1, 0.1); put('metal', 0, top + 1.46, z - 0.04, w + 0.06, 0.07, 0.16);
}

// A tower standing behind the street: the same walls, stepped back as it climbs, with a dark plant crown
function backTower(put, key, u, h, out, w, d) {
  const seed = DR(), q = localRand((seed * 1e9) | 0), f = FACADES[key], B = { put, key, f, seed, paint: C(f.paints[(q() * f.paints.length) | 0]).multiplyScalar(0.8 + 0.3 * q()), lit: facLit(cityAt(), q) * 0.9 };
  const stone = f.wall ? C(f.sill).lerp(B.paint, 0.35) : C(0x24272a), flags = f.wall && q() < 0.5 ? FAC_FLAGS.pair : 0, steps = h > 60 ? 3 : 2, snap = y => 3.8 + Math.round((y - 3.8) / f.fh) * f.fh;
  let y = 0, ww = w, dd = d;
  for (let k = 0; k < steps; k++) {
    const y1 = k === steps - 1 ? snap(h) : snap(h * (k ? 0.84 : 0.55 + 0.15 * q()));
    put(key, u, (y + y1) / 2, out, ww, y1 - y, dd, packFacade(B.paint, seed, flags, B.lit));
    put('stonework', u, y1 + 0.5, out, ww + 0.5, 1.5, dd + 0.5, stone);
    if (f.wall) for (const s of [-1, 1]) put('stonework', u + s * (ww / 2 - 0.5), (y + y1) / 2, out + dd / 2 - 0.3, 1.1, y1 - y, 1, B.paint);
    y = y1; ww *= 0.78; dd *= 0.8;
  }
  put('stonework', u, y + 2.6, out, ww * 0.7, 4, dd * 0.7, mixC(stone, C(0x202224), 0.5)); put('pipe', u + ww * 0.1, y + 9, out, 0.25, 10, 0.25);
  if (h > 80) put('beacon', u + ww * 0.1, y + 14, out, 0.4, 0.4, 0.4);
}

// ---------- the ground floor ----------
// Shops two or three bays wide between masonry piers: bulkhead, recessed entrance, transom lights, painted fascia and a
// moulded cornice, so a front is complete with or without a sign on it. Everything stays within 0.55 m of the wall.
// What runs over a shop window. No signs (they are billboards now), so each shop gets its own piece of joinery:
// a panelled board, high lights, a dentilled frieze, a canvas blind or a steel canopy.
const FRIEZE_CLOTH = ['#7a2b22', '#1f4a3a', '#233457', '#8a6a24', '#d8cdb2', '#3a3c40', '#5a2a4a'];
function shopFrieze(put, B, city, n0) {
  return (mid, w, paint, pale, i) => {
    const v = localRand((B.seed * 9e8 + i * 977 + n0) | 0), style = (v() * 5) | 0, joint = (u, y, out, sx, sy, sz, c) => put('joinery', u, y, out, sx, sy, sz, c);
    const board = mixC(paint, C(['#6a2a1e', '#20483c', '#2a3658', '#b7a88a', '#7a5a2a', '#44474c'][(v() * 6) | 0]), 0.3 + 0.5 * v()), crown = city === 'miami' || city === 'rio' ? B.f.wall ? B.stone : B.pod : board;
    joint(mid, 3.42, 0.06, w + 0.1, 0.74, 0.24, board); joint(mid, 3.05, 0.1, w + 0.1, 0.09, 0.3, paint);
    if (style === 1) { // high lights between thin mullions, lit from the shop
      const m = Math.max(3, Math.round(w / (0.5 + 0.5 * v())));
      put('storefront', mid, 3.42, 0.19, w - 0.16, 0.52, 1, shopRoom((v() * 8) | 0, 0.45 + 0.4 * v(), 0, w));
      for (let k = 0; k <= m; k++) joint(mid - (w - 0.16) / 2 + k * (w - 0.16) / m, 3.42, 0.21, 0.05, 0.56, 0.04, board);
    } else if (style === 2) { // raised panels under a row of blocks
      const m = Math.max(2, Math.round(w / (1.1 + v())));
      for (let k = 0; k < m; k++) joint(mid + (k + 0.5 - m / 2) * w / m, 3.36, 0.19, w / m - 0.24, 0.4, 0.04, pale);
      for (let x = -w / 2 + 0.14; x < w / 2; x += 0.28) joint(mid + x, 3.64, 0.23, 0.13, 0.14, 0.12, pale);
    } else if (style === 3) { // a canvas blind drawn out over the whole shop
      const a = kitTone(FRIEZE_CLOTH[(v() * FRIEZE_CLOTH.length) | 0]), b = v() < 0.5 ? a : kitTone('#d8d0bc'), m = Math.max(2, Math.round(w / (0.35 + 0.5 * v())));
      for (let k = 0; k < m; k++) { const x = mid + (k + 0.5 - m / 2) * w / m, c = k % 2 ? b : a; put('awning', x, 3.2, 0.62, w / m + 0.004, 1, 1.1, c); put('kit', x, 2.9, 1.16, w / m, 0.22, 0.025, c); }
    } else if (style === 4) { // steel canopy on tie rods, lamps under its lip
      const steel = C(0x2a2e33);
      joint(mid, 3.14, 0.6, w + 0.06, 0.09, 1.16, steel); joint(mid, 3.18, 1.17, w + 0.1, 0.18, 0.05, pale);
      for (let x = -w / 2 + 0.4; x < w / 2; x += 1.5) { put('lantern', mid + x, 3.08, 0.95, 0.16, 0.03, 0.16); put('metal', mid + x, 3.44, 0.62, 0.025, 0.025, 1.22); }
    } else joint(mid, 3.42, 0.19, w - 0.2, 0.34 + 0.2 * v(), 0.03, pale);
    put('moulding', mid, 3.74, 0, w + 0.46, 0.26 + 0.18 * v(), 0.34 + 0.24 * v(), crown);
  };
}
function shopFronts(put, o) { // o: { width, bays, bw, span, city, blocked, door }
  const { width, bays, bw, span, city, blocked, door } = o, B = LAST_FRONT, q = localRand((B.seed * 7e8 + 77) | 0), paints = SHOP_PAINT[city] || SHOP_PAINT.any;
  const frieze = shopFrieze(put, B, city, paints.length);
  const stone = B.f.wall ? B.stone : B.pod, pier = B.f.wall === 'brick2' && !B.rows ? mixC(B.paint, stone, 0.3) : stone, n0 = paints.length;
  const plate = (w, h, u, y, out, turn, room) => put('storefront', u, y, out, w, h, 1, room, turn);
  for (let i = 0; i < bays; i += span) {
    const n = Math.min(span, bays - i), left = -width / 2 + bw * i, w = bw * n - 0.5, mid = left + bw * n / 2, paint = C(paints[(q() * n0) | 0]), pale = mixC(paint, C(0xb8b0a0), 0.18);
    const joint = (u, y, out, sx, sy, sz, c = paint) => put('joinery', u, y, out, sx, sy, sz, c);
    // piers with plinth and capital
    for (const u of i ? [left] : [left + 0.16]) { put('stonework', u, 1.9, 0, 0.5, 3.8, 0.42, pier); put('stonework', u, 0.28, 0.03, 0.6, 0.56, 0.46, stone); put('stonework', u, 3.0, 0.03, 0.58, 0.18, 0.46, stone); }
    if (i + n >= bays) { const u = width / 2 - 0.16; put('stonework', u, 1.9, 0, 0.5, 3.8, 0.42, pier); put('stonework', u, 0.28, 0.03, 0.6, 0.56, 0.46, stone); put('stonework', u, 3.0, 0.03, 0.58, 0.18, 0.46, stone); }
    frieze(mid, w, paint, pale, i);
    const kind = q(), closed = q() < ({ miami: 0.1, tokyo: 0.1, hongkong: 0.14 }[city] || 0.2), idx = (q() * 8) | 0, lit = q() < 0.1 ? 0.04 : 0.3 + 0.65 * q(), room = u => shopRoom(idx, lit, u - mid, w);
    const hall = door && door[0] < mid + w / 2 && door[1] > mid - w / 2 ? (door[0] + door[1]) / 2 : null; // the building's own front door stands in this shop
    if (closed && hall === null) { // rolled down for the night, with its housing and a padlock bar
      const c = mixC(C([0x8a8d8c, 0x6f7472, 0x4c5250, 0x7a7466][(q() * 4) | 0]), paint, 0.15);
      put('shutter', mid, 1.5, -0.06, w, 3.0, 1, c); joint(mid, 2.9, 0.06, w, 0.26, 0.26, mixC(c, paint, 0.5)); joint(mid, 0.05, -0.02, w, 0.1, 0.1, C(0x1a1a1a));
      for (let u = mid - w / 2 + bw - 0.25; u < mid + w / 2 - 0.3; u += bw) joint(u, 1.5, 0, 0.1, 3.0, 0.16);
      continue;
    }
    const doorW = 1.15, deep = 0.95, spot = n === 1 ? (q() < 0.5 ? -0.3 : 0.3) : q() < 0.6 ? 0 : q() < 0.5 ? -0.3 : 0.3;
    const du = hall === null ? mid + spot * (w - 1.6) : hall, shut = hall !== null || blocked(du - 0.7, du + 0.7), hole = hall !== null ? 1.14 : doorW / 2 + 0.35;
    const sill = kind < 0.5 ? 0.62 : kind < 0.75 ? 0.3 : 0.1, trans = kind < 0.75 ? 2.34 : 2.62, parts = shut && hall === null ? [[mid - w / 2, mid + w / 2]] : [[mid - w / 2, du - hole], [du + hole, mid + w / 2]];
    for (const [a, c] of parts) {
      const ww = c - a, u = (a + c) / 2; if (ww < 0.5) { if (ww > 0.02) joint(u, 1.5, -0.05, Math.max(ww, 0.05), 3, 0.16); continue; }
      plate(ww, 2.96 - sill, u, sill + (2.96 - sill) / 2, -0.06, 0, room(u));
      joint(u, sill / 2, 0, ww, sill, 0.22); joint(u, sill + 0.03, 0.05, ww + 0.04, 0.07, 0.34, pale); // stall riser and sill
      if (sill > 0.5) { const m = Math.max(1, Math.round(ww / 0.9)); for (let k = 0; k < m; k++) joint(a + (k + 0.5) * ww / m, sill / 2 + 0.01, 0.115, ww / m - 0.2, sill - 0.26, 0.03, pale); }
      joint(u, trans, -0.02, ww, 0.07, 0.13); for (const s of [a + 0.035, c - 0.035]) joint(s, 1.55, -0.01, 0.075, 2.95, 0.16);
      const m = Math.max(1, Math.round(ww / (kind < 0.5 ? 1.25 : 1.9))); for (let k = 1; k < m; k++) joint(a + k * ww / m, (sill + 2.98) / 2, -0.03, 0.045, 2.98 - sill, 0.1);
      if (kind < 0.35) for (let x = a + 0.3; x < c - 0.1; x += 0.3) joint(x, (trans + 2.98) / 2, -0.035, 0.022, 2.98 - trans, 0.06); // leaded transom lights
    }
    if (!shut) { // entrance set back between splayed panes, tiled floor and a soffit lamp
      const s0 = doorW / 2 + 0.35, run = Math.hypot(deep, 0.35), turn = Math.atan2(deep, 0.35);
      for (const s of [-1, 1]) { const u = du + s * (doorW / 2 + 0.175); plate(run, 2.96 - sill, u, sill + (2.96 - sill) / 2, -0.06 - deep / 2, -s * turn, room(u)); put('joinery', u, sill / 2, -0.06 - deep / 2, run, sill, 0.1, paint, -s * turn); put('joinery', u, trans, -0.06 - deep / 2, run, 0.06, 0.07, paint, -s * turn); joint(du + s * doorW / 2, 1.5, -deep - 0.02, 0.09, 3, 0.12); }
      plate(doorW, 2.9, du, 1.5, -deep - 0.08, 0, room(du));
      joint(du, 2.3, -deep - 0.03, doorW, 0.08, 0.1); joint(du, 0.2, -deep - 0.02, doorW - 0.1, 0.36, 0.07); for (const s of [-1, 1]) joint(du + s * (doorW / 2 - 0.1), 1.2, -deep - 0.02, 0.1, 2.2, 0.07); if (kind < 0.75) joint(du, 1.05, -deep - 0.02, doorW - 0.1, 0.12, 0.07);
      put('kit', du + doorW / 2 - 0.2, 1.15, -deep + 0.05, 0.03, 0.5, 0.03, kitTone('#a8884c'));
      put('stonework', du, 0.05, -deep / 2, s0 * 2, 0.1, deep + 0.1, mixC(stone, C(0x8a8478), 0.4)); joint(du, 3.02, -deep / 2, s0 * 2, 0.08, deep, C(0x8a8478)); put('kit', du, 2.96, -deep * 0.45, 0.22, 0.04, 0.22, kitTone('#fff0d0'));
      if (kind < 0.35) for (const s of [-1, 1]) put('ironcol', du + s * (s0 - 0.02), 0, 0.02, 0.2, 2.98, 0.2, paint);
    }
  }
}
let LAST_FRONT = null;

// the way up to the floors above: panelled double doors in a moulded stone surround under a small hood, two lanterns
function detailEntrance(put, o, S) {
  const { city, base, width, B } = o, kit = (u, y, out, sx, sy, sz, c, turn) => put('kit', u, y, out, sx, sy, sz, kitTone(c), turn);
  const BW = 3.2, n = Math.floor((width + 0.2) / BW); if (n < 2) return -1;
  const v = localRand((B.seed * 4e8 + 19) | 0), own = B.f.wall ? B.stone : B.pod, tone = (v() * 4) | 0, crest = (v() * 3) | 0; // surrounds differ: stone, painted, dark or brick
  const at = 1 + 2 * (DR() * (n >> 1) | 0), u = -width / 2 + BW * (at + 0.5), door = pickD(S.door), stone = tone === 0 ? own : tone === 1 ? mixC(own, C(0xd8d0c0), 0.55) : tone === 2 ? mixC(own, C(0x2a2826), 0.6) : mixC(B.paint, own, 0.25), ps = (x, y, out, sx, sy, sz, c = stone) => put('stonework', x, y, out, sx, sy, sz, c);
  const post = 0.3 + 0.2 * v();
  for (const s of [-1, 1]) { ps(u + s * 0.92, 1.5, 0.08, post, 3.0, 0.44); ps(u + s * 0.92, 0.25, 0.1, post + 0.08, 0.5, 0.5); ps(u + s * 0.92, 2.86, 0.1, post + 0.08, 0.22, 0.5); }
  ps(u, 2.98, 0.1, 2.3, 0.3, 0.46);
  if (crest === 1) for (const [w, y] of [[1.9, 3.22], [1.2, 3.4], [0.5, 3.58]]) ps(u, y, 0.1, w, 0.19, 0.4); // stepped head
  else if (crest === 2) { ps(u, 3.34, 0.05, 2.0, 0.42, 0.3); ps(u, 3.6, 0.1, 2.5, 0.12, 0.52); } // tall blocking course
  else put('moulding', u, 3.1, 0.1, 2.6, 0.3, 0.55, stone);
  put('joinery', u, 1.5, -0.12, 1.5, 3, 0.1, C(0x0e0f10)); // dark reveal behind the leaves
  const leaf = mixC(C(door), C(0x2a2420), 0.35);
  for (const s of [-1, 1]) { put('joinery', u + s * 0.35, 1.2, -0.03, 0.67, 2.26, 0.08, leaf); put('storefront', u + s * 0.35, 1.5, 0.02, 0.4, 1.3, 1, shopRoom(6, 0.5, s * 0.35, 2.6)); put('joinery', u + s * 0.35, 0.5, 0.02, 0.46, 0.5, 0.03, mixC(leaf, C(0xffffff), 0.05)); put('kit', u + s * 0.08, 1.1, 0.06, 0.035, 0.34, 0.05, kitTone('#a88a50')); }
  put('storefront', u, 2.58, -0.02, 1.36, 0.42, 1, shopRoom(6, 0.6, 0, 2.6)); put('joinery', u, 2.35, 0, 1.5, 0.08, 0.14, leaf); // fanlight
  kit(u, 0.08, 0.34, 1.6, 0.16, 0.6, '#7c7871'); kit(u, 0.21, 0.18, 1.35, 0.1, 0.3, '#86827a'); // steps
  for (const d of [-0.94, 0.94]) { // lanterns on the jambs
    kit(u + d, 2.3, 0.34, 0.05, 0.05, 0.16, '#18181a'); kit(u + d, 2.3, 0.46, 0.17, 0.04, 0.17, '#18181a'); kit(u + d, 1.98, 0.46, 0.13, 0.04, 0.13, '#18181a');
    put('lantern', u + d, 2.14, 0.46, 0.11, 0.28, 0.11);
  }
  put('glowWall', u, 2.0, 0.42, 2.6, 2.6, 1, kitTone('#5a3c1e'));
  if (city === 'nyc' && DR() < 0.5 || city === 'london' && DR() < 0.25) { // canopy out to the kerb
    const c = pickD(S.awn); kit(u, 2.98, 1.05, 1.5, 0.1, 2.0, c); kit(u, 2.86, 2.06, 1.52, 0.24, 0.04, c);
    for (const d of [-0.7, 0.7]) put('metal', u + d, 1.47, 2.0, 0.045, 2.94, 0.045);
  } else if (city === 'tokyo' || city === 'hongkong') { // short split curtain
    const c = pickD(S.awn); for (let k = -1.5; k <= 1.5; k++) kit(u + k * 0.28, 2.31, 0.2, 0.26, 0.46, 0.02, c);
  }
  return at;
}
