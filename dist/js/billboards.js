'use strict';
// ---------- billboards: photographed-looking campaigns for invented brands, on real steelwork ----------
// Loaded before canyon.js. Car campaigns use the game's own showroom renders (adphotos.js, embedded so file:// works).
const AD_W = 1024, AD_H = 512;
const AD_FONT = '"Helvetica Neue", "Avenir Next", Arial, sans-serif';
let AD_ART = null;

function adBase(x, top, bottom, glowX, glowY, glow) { // studio sweep with a soft key light
  const g = x.createLinearGradient(0, 0, 0, AD_H); g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, AD_W, AD_H);
  const k = x.createRadialGradient(glowX, glowY, 0, glowX, glowY, 420); k.addColorStop(0, glow); k.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = k; x.fillRect(0, 0, AD_W, AD_H);
}
function adType(x, lines, left, color) { // [text, size, baseline, weight, tracking]
  x.fillStyle = color; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  for (const [text, size, y, weight = '800', track = 0] of lines) {
    x.font = `${weight} ${size}px ${AD_FONT}`;
    let px = left;
    if (!track) x.fillText(text, left, y, AD_W - left - 30);
    else for (const c of text) { x.fillText(c, px, y); px += x.measureText(c).width + track; }
  }
}
const floorShadow = (x, cx, y, w, a = 0.55) => { x.save(); x.translate(cx, y); x.scale(1, 0.12); const g = x.createRadialGradient(0, 0, 0, 0, 0, w); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, w, 0, TAU); x.fill(); x.restore(); };
const gloss = (x, left, right, stops) => { const g = x.createLinearGradient(left, 0, right, 0); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; };
function roundRect(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }

const CAMPAIGNS = [
  x => { // soft drink can with condensation
    adBase(x, '#c5121f', '#4a0208', 780, 220, 'rgba(255,170,120,.55)');
    floorShadow(x, 790, 452, 180);
    x.fillStyle = gloss(x, 690, 890, [[0, '#57060c'], [0.18, '#e2202c'], [0.32, '#ffd7d7'], [0.42, '#d8131f'], [0.78, '#a50d17'], [1, '#3c0308']]); roundRect(x, 690, 76, 200, 372, 26); x.fill();
    x.fillStyle = gloss(x, 700, 880, [[0, '#4a4f55'], [0.35, '#f4f6f8'], [0.7, '#8b9298'], [1, '#3a3e43']]); roundRect(x, 700, 60, 180, 24, 9); x.fill(); roundRect(x, 700, 442, 180, 14, 6); x.fill();
    x.save(); x.translate(790, 270); x.rotate(-Math.PI / 2); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `italic 900 92px ${AD_FONT}`; x.fillText('NOVA', 0, 8); x.font = `700 30px ${AD_FONT}`; x.fillText('C  O  L  A', 0, 58); x.restore();
    const r = localRand(31); for (let i = 0; i < 260; i++) { const px = 696 + r() * 188, py = 92 + r() * 340, s = 0.8 + r() * r() * 4.5; x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.arc(px + 1, py + 1.5, s, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(px - s * 0.3, py - s * 0.3, s * 0.45, 0, TAU); x.fill(); }
    adType(x, [['ICE COLD.', 108, 224, '900'], ['ZERO GRAVITY.', 72, 312, '300'], ['ZERO SUGAR  ·  330 ml', 24, 430, '500', 4]], 56, '#fff');
  },
  x => { // wristwatch
    adBase(x, '#0b1622', '#020408', 250, 230, 'rgba(90,140,200,.4)');
    floorShadow(x, 268, 462, 190, 0.7);
    x.fillStyle = gloss(x, 210, 330, [[0, '#14100c'], [0.45, '#5a3a24'], [1, '#160e08']]); roundRect(x, 214, -30, 108, 570, 26); x.fill();
    x.strokeStyle = 'rgba(230,200,160,.45)'; x.setLineDash([7, 7]); x.lineWidth = 2; for (const l of [226, 310]) { x.beginPath(); x.moveTo(l, 0); x.lineTo(l, 512); x.stroke(); } x.setLineDash([]);
    const ring = (rad, fill) => { x.fillStyle = fill; x.beginPath(); x.arc(268, 256, rad, 0, TAU); x.fill(); };
    ring(150, gloss(x, 118, 418, [[0, '#6c6458'], [0.25, '#fbf3df'], [0.5, '#8d8270'], [0.75, '#e9dcc0'], [1, '#4c463c']])); ring(132, '#20242c'); ring(124, '#0a1a30');
    x.save(); x.translate(268, 256); for (let i = 0; i < 60; i++) { x.rotate(TAU / 60); x.fillStyle = '#e8e2d0'; x.fillRect(-1, -118, 2, i % 5 === 4 ? 20 : 8); }
    for (const [a, len, w] of [[-1.05, 68, 9], [1.05, 102, 6], [3.5, 106, 2]]) { x.save(); x.rotate(a); x.fillStyle = w === 2 ? '#e8502c' : '#f4efe2'; x.fillRect(-w / 2, -len, w, len + 18); x.restore(); }
    x.restore(); ring(8, '#d8c9a4');
    x.fillStyle = '#d9cfb6'; x.textAlign = 'center'; x.font = `600 17px ${AD_FONT}`; x.fillText('AURELIAN', 268, 208); x.font = `400 12px ${AD_FONT}`; x.fillText('AUTOMATIC · 300 m', 268, 316);
    x.save(); x.globalAlpha = 0.16; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(228, 200, 74, 34, -0.7, 0, TAU); x.fill(); x.restore();
    adType(x, [['AURELIAN', 76, 226, '300', 12], ['Time, engineered.', 40, 292, '300'], ['GENEVA  ·  SINCE 1911', 20, 420, '500', 6]], 500, '#efe6d2');
  },
  x => { // headphones
    adBase(x, '#f2b21c', '#b4560a', 740, 250, 'rgba(255,240,190,.75)');
    floorShadow(x, 750, 450, 210, 0.45);
    x.lineCap = 'round'; x.strokeStyle = gloss(x, 600, 900, [[0, '#0c0c0e'], [0.4, '#6b6b72'], [1, '#101012']]); x.lineWidth = 34; x.beginPath(); x.arc(750, 252, 146, Math.PI, 0); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 5; x.beginPath(); x.arc(750, 252, 158, Math.PI * 1.08, Math.PI * 1.6); x.stroke();
    for (const [cx, flip] of [[604, 1], [896, -1]]) { x.fillStyle = gloss(x, cx - 58, cx + 58, [[0, '#111114'], [0.35, '#55555e'], [1, '#0a0a0c']]); roundRect(x, cx - 56, 236, 112, 180, 52); x.fill(); x.fillStyle = '#1b1b1f'; roundRect(x, cx - 56 + flip * 42, 252, 70, 148, 32); x.fill(); x.strokeStyle = '#d9a25a'; x.lineWidth = 4; x.beginPath(); x.arc(cx - flip * 14, 326, 26, 0, TAU); x.stroke(); }
    adType(x, [['HEAR', 132, 210, '900'], ['NOTHING ELSE.', 58, 280, '800'], ['SONARA  QX-9  ·  60 h', 24, 424, '600', 3]], 58, '#1a0f04');
  },
  x => { // fragrance
    adBase(x, '#2a0f3c', '#050208', 700, 260, 'rgba(230,120,200,.55)');
    floorShadow(x, 730, 456, 190, 0.6);
    x.fillStyle = gloss(x, 640, 820, [[0, 'rgba(120,50,140,.9)'], [0.2, 'rgba(255,215,245,.95)'], [0.34, 'rgba(180,70,170,.85)'], [0.8, 'rgba(90,30,120,.9)'], [1, 'rgba(230,170,240,.9)']]); roundRect(x, 640, 168, 180, 282, 30); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; roundRect(x, 650, 178, 160, 262, 24); x.stroke();
    x.fillStyle = gloss(x, 690, 770, [[0, '#7a5a20'], [0.3, '#fff0bc'], [0.65, '#b8903c'], [1, '#5a4014']]); roundRect(x, 692, 90, 76, 70, 8); x.fill(); x.fillRect(712, 156, 36, 16);
    x.fillStyle = '#fbeaf6'; x.textAlign = 'center'; x.font = `300 34px ${AD_FONT}`; x.fillText('L U M E', 730, 316); x.font = `400 14px ${AD_FONT}`; x.fillText('EAU DE PARFUM', 730, 346);
    adType(x, [['after', 100, 224, 'italic 200'], ['midnight', 100, 314, 'italic 200'], ['THE NEW FRAGRANCE BY LUME', 21, 420, '500', 5]], 70, '#f6dcef');
  },
  x => { // airline
    adBase(x, '#0a2a66', '#e8906a', 800, 420, 'rgba(255,200,140,.7)');
    const r = localRand(77); for (let i = 0; i < 90; i++) { const px = r() * AD_W, py = 330 + r() * 180, s = 20 + r() * 80; const g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(255,230,215,.28)'); g.addColorStop(1, 'rgba(255,230,215,0)'); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); }
    x.save(); x.translate(700, 180); x.rotate(-0.16);
    x.fillStyle = '#aab6c8'; x.beginPath(); x.moveTo(-30, 0); x.lineTo(-150, 116); x.lineTo(-104, 120); x.lineTo(80, 6); x.fill();
    const body = x.createLinearGradient(0, -34, 0, 34); body.addColorStop(0, '#ffffff'); body.addColorStop(0.55, '#e4e9f2'); body.addColorStop(1, '#6d7b92'); x.fillStyle = body;
    x.beginPath(); x.moveTo(-230, -8); x.quadraticCurveTo(-60, -40, 150, -30); x.quadraticCurveTo(250, -18, 256, 2); x.quadraticCurveTo(230, 26, 120, 30); x.quadraticCurveTo(-80, 34, -230, 6); x.fill();
    x.fillStyle = '#c4123c'; x.beginPath(); x.moveTo(-190, -10); x.lineTo(-250, -112); x.lineTo(-206, -112); x.lineTo(-118, -20); x.fill();
    x.fillStyle = '#12284a'; for (let i = -12; i < 14; i++) x.fillRect(i * 12, -10, 5, 8);
    x.restore();
    adType(x, [['MERIDIAN', 84, 130, '800'], ['Tomorrow, today.', 44, 190, '300'], ['RIO · TOKYO · NEW YORK · SAN FRANCISCO · MIAMI', 22, 470, '600', 2]], 56, '#fff');
  },
  x => { // ramen
    adBase(x, '#14100c', '#050302', 740, 280, 'rgba(255,150,60,.5)');
    floorShadow(x, 740, 440, 260, 0.8);
    x.fillStyle = gloss(x, 540, 940, [[0, '#2a0604'], [0.3, '#c22718'], [0.45, '#ff8a6a'], [0.6, '#a81a10'], [1, '#1c0302']]); x.beginPath(); x.moveTo(540, 256); x.bezierCurveTo(560, 470, 920, 470, 940, 256); x.fill();
    x.fillStyle = '#e8c27a'; x.beginPath(); x.ellipse(740, 256, 200, 62, 0, 0, TAU); x.fill();
    const r = localRand(5); x.lineWidth = 6; x.strokeStyle = '#f7e3a4'; for (let i = 0; i < 46; i++) { const px = 600 + r() * 260, py = 232 + r() * 44; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + 20, py - 24, px + 40, py + 24, px + 70, py - 4); x.stroke(); }
    for (const [ex, ey] of [[660, 238], [824, 266]]) { x.fillStyle = '#fffaf0'; x.beginPath(); x.ellipse(ex, ey, 42, 25, 0.2, 0, TAU); x.fill(); x.fillStyle = '#ffa31a'; x.beginPath(); x.ellipse(ex, ey, 20, 13, 0.2, 0, TAU); x.fill(); }
    x.fillStyle = '#2f7a2a'; for (let i = 0; i < 90; i++) x.fillRect(690 + r() * 130, 218 + r() * 60, 7, 4);
    x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 16; for (let i = 0; i < 4; i++) { const px = 650 + i * 62; x.beginPath(); x.moveTo(px, 190); x.bezierCurveTo(px - 46, 140, px + 46, 100, px, 40); x.stroke(); }
    adType(x, [['一番ラーメン', 80, 200, '900'], ['ICHIBAN RAMEN', 50, 276, '800'], ['OPEN ALL NIGHT  ·  24時間営業', 26, 420, '600']], 52, '#ffe9c4');
  },
];
function carCampaign(shot, maker, model, line, tone, specs) {
  return x => {
    adBase(x, tone, '#05060b', 690, 260, 'rgba(255,255,255,.2)');
    // Subtle dark architectural carbon grid sweep behind the car
    x.save(); x.strokeStyle = 'rgba(255,255,255,.045)'; x.lineWidth = 1;
    for (let px = -AD_H; px < AD_W + AD_H; px += 48) { x.beginPath(); x.moveTo(px, AD_H); x.lineTo(px + AD_H * 0.85, 0); x.stroke(); }
    x.restore();
    // Crisp horizon light bar
    const bar = x.createLinearGradient(0, 0, AD_W, 0);
    bar.addColorStop(0, 'rgba(255,255,255,0)'); bar.addColorStop(0.55, 'rgba(255,255,255,.32)'); bar.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = bar; x.fillRect(0, 344, AD_W, 2);
    if (shot) {
      const { img, cols, rows, i } = shot, w = img.width / cols, h = img.height / rows;
      x.save(); x.globalCompositeOperation = 'lighten'; x.drawImage(img, (i % cols) * w, Math.floor(i / cols) * h, w, h, 275, 16, 790, 790 * h / w); x.restore();
    }
    const fade = x.createLinearGradient(0, 0, 560, 0); fade.addColorStop(0, 'rgba(4,5,10,.88)'); fade.addColorStop(0.65, 'rgba(4,5,10,.45)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = fade; x.fillRect(0, 0, 560, AD_H);
    // Anamorphic glint streak
    const fl = x.createRadialGradient(690, 210, 0, 690, 210, 140);
    fl.addColorStop(0, 'rgba(255,245,225,.28)'); fl.addColorStop(1, 'rgba(255,245,225,0)');
    x.fillStyle = fl; x.fillRect(520, 198, 340, 24);
    x.fillStyle = '#fff'; x.fillRect(52, 86, 36, 3);
    x.save(); x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 12;
    adType(x, [[maker, 26, 128, '600', 10], [model, 82, 210, '900'], [line, 30, 262, '300']], 52, '#fff');
    x.restore();
    // Editorial spec strip along bottom left
    x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(52, 392, 360, 1.5);
    adType(x, [[specs || 'TWIN-TURBO  ·  LAUNCH EDITION', 19, 430, '600', 4], ['VISCERAL MOTORS  ·  FLAGSHIP SHOWROOM', 16, 464, '500', 3]], 52, 'rgba(240,244,255,.84)');
  };
}
// Shared crisp scrolling LED marquee texture matched to the active city
let _tickerTex = null, _tickerCity = '';
function makeTickerTex() {
  const city = (typeof W !== 'undefined' && W.map && W.map.city) || 'nyc';
  if (_tickerTex && _tickerCity === city) return _tickerTex;
  _tickerCity = city;
  const FEEDS = {
    miami:    [['MIAMI', '79°F PURPLE DUSK', 'OCEAN DRIVE', '#38f2e6'], ['BRICKELL', 'BISCAYNE BAY', 'CLEAR', '#ff6ca8'], ['SOUTH BEACH', 'ART DECO WEEK', 'TONIGHT', '#ffd15c'], ['A1A CAUSEWAY', 'FLOWING', 'OPEN', '#38e890'], ['MERIDIAN', 'MIA→JFK', 'ON TIME', '#5ce0ff'], ['NASDAQ', '21,484.20', '▲ +1.42%', '#38e890']],
    tokyo:    [['TOKYO', '62°F RAIN', 'SHINJUKU', '#5ce0ff'], ['SHIBUYA', 'CROSSING LIVE', '24H', '#ff6ca8'], ['SHUTO EXPWY', 'RING ROAD', 'WET', '#ffd15c'], ['NIKKEI', '41,280.50', '▲ +0.91%', '#38e890'], ['GINZA', 'OPEN LATE', 'TONIGHT', '#38f2e6'], ['HANEDA', 'HND→LAX', 'ON TIME', '#5ce0ff']],
    hongkong: [['HONG KONG', '74°F HUMID', 'CENTRAL', '#38f2e6'], ['HANG SENG', '22,190.10', '▲ +1.18%', '#38e890'], ['VICTORIA', 'HARBOUR FERRY', '5 MIN', '#ffd15c'], ['KOWLOON', 'NIGHT MARKET', 'OPEN', '#ff6ca8'], ['MONG KOK', 'NEON DIST.', '24H', '#5ce0ff'], ['HKIA', 'HKG→NRT', 'ON TIME', '#38e890']],
    rio:      [['RIO', '82°F CLEAR', 'COPACABANA', '#ffd15c'], ['SUGARLOAF', 'CABLE CAR', 'OPEN', '#38f2e6'], ['LAPA', 'SAMBA LIVE', '9PM', '#ff6ca8'], ['IBOVESPA', '134,820', '▲ +0.64%', '#38e890'], ['IPANEMA', 'SWELL 1.2M', 'CALM', '#5ce0ff'], ['GALEÃO', 'GIG→JFK', 'ON TIME', '#38e890']],
    london:   [['LONDON', '54°F CLEAR', 'PICCADILLY', '#ff6ca8'], ['FTSE 100', '8,642.10', '▲ +0.52%', '#38e890'], ['WEST END', 'CURTAIN 7:30PM', 'LIVE', '#ffd15c'], ['THAMES', 'TOWER BRIDGE', 'OPEN', '#5ce0ff'], ['FX GBP/USD', '1.2940', '▲ +0.18%', '#38e890'], ['HEATHROW', 'LHR→JFK', 'ON TIME', '#5ce0ff']],
    paris:    [['PARIS', '59°F DUSK', 'CHAMPS-ÉLYSÉES', '#ffd15c'], ['CAC 40', '8,112.40', '▲ +0.44%', '#38e890'], ['LOUVRE', 'LATE ENTRY', '9:45PM', '#5ce0ff'], ['SEINE', 'PONT NEUF', 'CLEAR', '#38f2e6'], ['FX EUR/USD', '1.0842', '▼ -0.11%', '#ff5a6c'], ['CDG', 'CDG→MIA', 'ON TIME', '#5ce0ff']],
    dubai:    [['DUBAI', '88°F CLEAR', 'DOWNTOWN', '#ffd15c'], ['BURJ', 'LIGHT SHOW', '8PM', '#38f2e6'], ['SHEIKH ZAYED', 'FLOWING', 'OPEN', '#38e890'], ['DFM', '4,982.30', '▲ +1.05%', '#38e890'], ['MARINA', 'YACHT CLUB', 'OPEN', '#5ce0ff'], ['DXB', 'DXB→LHR', 'ON TIME', '#ff6ca8']],
    sydney:   [['SYDNEY', '71°F BREEZE', 'CIRCULAR QUAY', '#38f2e6'], ['ASX 200', '8,318.90', '▲ +0.72%', '#38e890'], ['OPERA HOUSE', 'TONIGHT 8PM', 'CONCERT', '#ffd15c'], ['HARBOUR', 'BRIDGE LANE', 'CLEAR', '#5ce0ff'], ['BONDI', 'SURF 1.4M', 'GOOD', '#38e890'], ['SYD', 'SYD→HND', 'ON TIME', '#5ce0ff']],
    sf:       [['SAN FRANCISCO', '57°F BAY FOG', 'EMBARCADERO', '#5ce0ff'], ['NASDAQ', '21,484.20', '▲ +1.42%', '#38e890'], ['GOLDEN GATE', 'US-101 N', 'OPEN', '#ffd15c'], ['MARKET ST', 'DOWNTOWN', 'FLOWING', '#38f2e6'], ['S&P 500', '6,128.45', '▲ +0.84%', '#38e890'], ['SFO', 'SFO→MIA', 'ON TIME', '#ff6ca8']],
  };
  const items = FEEDS[city] || [
    ['NASDAQ', '21,484.20', '▲ +1.42%', '#38e890'],
    ['S&P 500', '6,128.45', '▲ +0.84%', '#38e890'],
    ['NYC', '58°F CLEAR', 'MIDTOWN', '#5ce0ff'],
    ['BROADWAY', 'TONIGHT 8PM', 'THE GILDED HOUR', '#ffd15c'],
    ['FX EUR/USD', '1.0842', '▼ -0.11%', '#ff5a6c'],
    ['MERIDIAN', 'M804 RIO→JFK', 'ON TIME', '#5ce0ff'],
  ];
  _tickerTex = canvasTex(2048, 128, (x, w, h) => {
    x.fillStyle = '#07090f'; x.fillRect(0, 0, w, h);
    const lit = (text, col, px) => { x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 4; x.fillText(text, px, h * 0.48); x.shadowBlur = 0; };
    x.textBaseline = 'middle'; x.textAlign = 'left';
    let px = 28;
    for (const [k, v, d, col] of items) {
      x.font = `900 32px ${AD_FONT}`; lit(k, '#ffffff', px); px += x.measureText(k).width + 16;
      x.font = `700 30px ${AD_FONT}`; lit(v, '#ffe5a8', px); px += x.measureText(v).width + 14;
      x.font = `800 26px ${AD_FONT}`; lit(d, col, px); px += x.measureText(d).width + 26;
      x.fillStyle = 'rgba(255,209,92,.45)'; x.fillRect(px, 28, 3, h - 56); px += 28;
    }
    // LED pitch: dark gaps between the diodes
    x.fillStyle = 'rgba(0,0,0,.72)';
    for (let i = 0; i < w; i += 5) x.fillRect(i, 0, 2, h);
    for (let i = 0; i < h; i += 5) x.fillRect(0, i, w, 2);
  }, { repeat: true, aniso: 16 });
  return _tickerTex;
}
// the renders are the game's own; the makers named on the boards are invented
const CAR_ADS = [
  ['amggt',     'HALVORSEN', 'GT-R',     'Built for the long way home.', '#2d3544', '577 HP  ·  0–60 3.2S  ·  BITURBO V8'],
  ['f458',      'ROSSARA',   'V8 CORSA', 'Red is a feeling.',            '#4e0c12', '562 HP  ·  9,000 RPM  ·  MID-V8'],
  ['aventador', 'VANTARO',   'TEMPESTA', 'Wake the city.',               '#42320a', '730 HP  ·  0–60 2.8S  ·  NAT. V12'],
  ['p911',      'KESSEL',    'NINE',     'Still the one.',               '#122c36', '443 HP  ·  0–60 3.4S  ·  FLAT-6'],
];

function paintAd(t, draw, isVinyl = false) { // clean LED face (no faux brown vinyl stripes on digital screens)
  const x = t.image.getContext('2d');
  x.clearRect(0, 0, AD_W, AD_H); draw(x);
  if (isVinyl) {
    const r = localRand(9);
    x.fillStyle = 'rgba(0,0,0,.14)'; for (let px = AD_W / 4; px < AD_W; px += AD_W / 4) x.fillRect(px, 0, 1.5, AD_H);
    for (let i = 0; i < 1600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; x.fillRect(r() * AD_W, r() * AD_H, 2, 2); }
  }
  faceColour(t);
  t.needsUpdate = true;
}
// the light a lit face throws: its saturated colours, averaged once per repaint (linear, brightest channel 1)
let _avgCtx = null;
function faceColour(t) {
  if (!_avgCtx) { const c = document.createElement('canvas'); c.width = 32; c.height = 16; _avgCtx = c.getContext('2d', { willReadFrequently: true }); }
  _avgCtx.drawImage(t.image, 0, 0, 32, 16);
  const d = _avgCtx.getImageData(0, 0, 32, 16).data;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) {
    const hi = Math.max(d[i], d[i + 1], d[i + 2]), w = (hi - Math.min(d[i], d[i + 1], d[i + 2])) * hi / 65025 + 0.02;
    r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w;
  }
  const floor = Math.min(r, g, b) * 0.6, span = Math.max(r, g, b) - floor || 1;
  (t.userData || (t.userData = {})).avg = new THREE.Color((r - floor) / span, (g - floor) / span, (b - floor) / span).convertSRGBToLinear();
}

// ten faces: four car campaigns (finished once the renders arrive) and six products,
// upgraded with photorealistic campaign photography from adboards.js as soon as it loads.
const PHOTO_AD_SPECS = [
  ['cola',       '#2a0308', [['ICE COLD.', 102, 212, '900', 0, '#fff'], ['ZERO GRAVITY.', 62, 290, '300', 0, '#ffd8c8'], ['NOVA COLA  ·  ZERO SUGAR  ·  330 ML', 22, 428, '600', 4, 'rgba(255,235,230,.88)']]],
  ['watch',      '#06101c', [['AURELIAN', 74, 218, '300', 11, '#f3ebd8'], ['Time, engineered.', 38, 282, '300', 0, '#c8d6e8'], ['GENEVA  ·  AUTOMATIC  ·  300 M', 20, 424, '600', 5, 'rgba(220,210,185,.85)']], '60,130,255'],
  ['headphones', '#120d08', [['HEAR', 124, 206, '900', 0, '#fff6e4'], ['NOTHING ELSE.', 54, 276, '800', 0, '#f4c56a'], ['SONARA QX-9  ·  60 H STUDIO', 22, 426, '600', 4, 'rgba(245,220,175,.85)']], '255,160,50'],
  ['perfume',    '#120618', [['after', 102, 214, 'italic 200', 0, '#fff0e0'], ['midnight', 102, 304, 'italic 200', 0, '#f3c68e'], ['LUME  ·  EAU DE PARFUM  ·  PARIS', 20, 426, '500', 5, 'rgba(248,225,205,.84)']], '230,60,190'],
  ['airline',    '#071b3d', [['MERIDIAN', 82, 168, '800', 6, '#ffffff'], ['Tomorrow, today.', 42, 232, '300', 0, '#ffd8b0'], ['RIO · TOKYO · NEW YORK · MIAMI · SYDNEY', 20, 444, '600', 2, 'rgba(255,244,230,.9)']]],
  ['ramen',      '#0a0807', [['一番ラーメン', 76, 198, '900', 0, '#ffe8bf'], ['ICHIBAN RAMEN', 48, 268, '800', 2, '#ffffff'], ['OPEN ALL NIGHT  ·  24時間営業', 24, 424, '600', 2, 'rgba(255,220,170,.88)']]],
  ['broadway',   '#090b1a', [['BROADWAY', 76, 198, '800', 6, '#ffe5a8'], ['THE GILDED HOUR', 42, 262, '300', 4, '#ffffff'], ['MUSIC BOX THEATRE  ·  TONIGHT 8 PM', 20, 426, '600', 4, 'rgba(255,225,165,.88)']]],
  ['fashion',    '#071328', [['MAISON VÉRA', 66, 206, '300', 9, '#f6f8ff'], ['AUTUMN / NIGHT', 34, 266, '600', 5, '#68d8b0'], ['FIFTH AVENUE  ·  NEW YORK', 20, 426, '500', 5, 'rgba(220,234,255,.84)']]],
];
const AD_BOARD_WAIT = [];
let AD_BOARD_READY = false, AD_BOARD_LOADING = false;
function loadAdBoards(cb) {
  if (AD_BOARD_READY) { cb && cb(window.AD_BOARDS); return; }
  if (cb) AD_BOARD_WAIT.push(cb);
  if (AD_BOARD_LOADING) return;
  AD_BOARD_LOADING = true;
  const tag = document.createElement('script');
  tag.src = 'js/adboards.js';
  tag.onload = () => {
    AD_BOARD_READY = true;
    const data = window.AD_BOARDS || {};
    while (AD_BOARD_WAIT.length) AD_BOARD_WAIT.shift()(data);
  };
  tag.onerror = () => { AD_BOARD_LOADING = false; };
  document.head.appendChild(tag);
}
function paintPhotoAd(tex, img, tint, lines, backlight) {
  const x = tex.image.getContext('2d');
  x.clearRect(0, 0, AD_W, AD_H);
  // Cover-fit 1024x512 cleanly
  const scale = Math.max(AD_W / img.width, AD_H / img.height);
  const dw = img.width * scale, dh = img.height * scale;
  x.drawImage(img, (AD_W - dw) / 2, (AD_H - dh) / 2, dw, dh);
  // gentle backlit lift without blowing out skies or highlights under the bloom/sharpening grade
  x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.24;
  x.drawImage(img, (AD_W - dw) / 2, (AD_H - dh) / 2, dw, dh);
  if (backlight) {
    x.globalAlpha = 1;
    const glow = x.createRadialGradient(AD_W * 0.7, AD_H * 0.5, 0, AD_W * 0.7, AD_H * 0.5, AD_W * 0.48);
    glow.addColorStop(0, `rgba(${backlight},.32)`); glow.addColorStop(0.5, `rgba(${backlight},.16)`); glow.addColorStop(1, `rgba(${backlight},0)`);
    x.fillStyle = glow; x.fillRect(0, 0, AD_W, AD_H);
  }
  x.restore();
  // Smooth left-side scrim for razor-sharp typography without darkening the hero subject
  const scrim = x.createLinearGradient(0, 0, AD_W * 0.56, 0);
  scrim.addColorStop(0, tint + 'b8');
  scrim.addColorStop(0.52, tint + '52');
  scrim.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = scrim; x.fillRect(0, 0, AD_W, AD_H);
  // Subtle vignette along top & bottom edges
  const tb = x.createLinearGradient(0, 0, 0, AD_H);
  tb.addColorStop(0, 'rgba(0,0,0,.22)'); tb.addColorStop(0.18, 'rgba(0,0,0,0)');
  tb.addColorStop(0.82, 'rgba(0,0,0,0)'); tb.addColorStop(1, 'rgba(0,0,0,.15)');
  x.fillStyle = tb; x.fillRect(0, 0, AD_W, AD_H);
  // Thin hairline accent bar above metadata
  x.fillStyle = 'rgba(255,255,255,.38)'; x.fillRect(56, 386, 120, 2);
  x.save(); x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = 14;
  for (const [text, size, y, weight, track, color] of lines) adType(x, [[text, size, y, weight, track]], 56, color);
  x.restore();
  faceColour(tex);
  tex.needsUpdate = true;
}
function adArt() {
  if (AD_ART) return AD_ART;
  const make = draw => { const t = canvasTex(AD_W, AD_H, () => {}, { repeat: false, aniso: 16 }); paintAd(t, draw); return t; };
  const cars = CAR_ADS.map(([, maker, model, line, tone, specs]) => make(carCampaign(null, maker, model, line, tone, specs)));
  const goods = CAMPAIGNS.map(make);
  const extras = [
    make(x => { adBase(x, '#0c1026', '#04050c', 740, 260, 'rgba(255,190,90,.42)'); adType(x, [['BROADWAY', 76, 200, '800', 5], ['THE GILDED HOUR', 40, 268, '300', 4], ['MUSIC BOX THEATRE', 22, 424, '600', 4]], 56, '#ffe5a8'); }),
    make(x => { adBase(x, '#0b1830', '#040812', 740, 260, 'rgba(70,210,170,.35)'); adType(x, [['MAISON VÉRA', 66, 206, '300', 8], ['AUTUMN / NIGHT', 34, 268, '600', 4], ['FIFTH AVENUE · NY', 22, 424, '500', 4]], 56, '#eef4ff'); }),
  ];
  AD_ART = [cars[0], goods[0], goods[1], cars[1], goods[2], goods[3], cars[2], goods[4], goods[5], cars[3], extras[0], extras[1]];
  const tag = document.createElement('script');
  tag.src = 'adphotos.js';
  tag.onload = () => {
    const img = new Image();
    img.onload = () => {
      const T = window.AD_PHOTOS, rows = Math.ceil(T.ids.length / T.cols);
      CAR_ADS.forEach(([id, maker, model, line, tone, specs], k) => {
        const i = T.ids.indexOf(id);
        if (i >= 0) paintAd(cars[k], carCampaign({ img, cols: T.cols, rows, i }, maker, model, line, tone, specs));
      });
    };
    img.src = window.AD_PHOTOS.src;
  };
  document.head.appendChild(tag);
  // Swap all product & editorial faces to crisp generated photography as soon as adboards.js decodes
  const targetTex = [goods[0], goods[1], goods[2], goods[3], goods[4], goods[5], extras[0], extras[1]];
  loadAdBoards(data => {
    PHOTO_AD_SPECS.forEach(([key, tint, lines, backlight], idx) => {
      const uri = data[key];
      if (!uri || !targetTex[idx]) return;
      const img = new Image();
      img.onload = () => paintPhotoAd(targetTex[idx], img, tint, lines, backlight);
      img.src = uri;
    });
  });
  return AD_ART;
}

// steelwork for wall-mounted faces, placed by canyon.js through its instanced kit
function defBillboardKit(b, box) {
  b.def('adFrame', box, new THREE.MeshStandardMaterial({ color: C(0x15171a), roughness: 0.4, metalness: 0.8 }));
  b.def('adLamp', box, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.85, 1.35) }), { fx: true });
}
function wallBillboard(put, key, y, w) {
  const h = w / 2;
  put('adFrame', 0, y, 0.78, w + 0.42, h + 0.42, 0.22);
  put(key, 0, y, 0.93, w, h, 1);
  put('adFrame', 0, y - h / 2 - 0.42, 1.25, w + 0.6, 0.07, 0.7); // service catwalk
  for (const u of [-w / 3, 0, w / 3]) { put('adFrame', u, y + h / 2 + 0.34, 1.35, 0.06, 0.06, 0.9); put('adLamp', u, y + h / 2 + 0.3, 1.78, 0.34, 0.09, 0.16); }
}

// roadside units on open stretches, and large digital spectaculars that change campaign
const BOARDS = { digital: [], clock: 0 };
function buildBillboards(scene) {
  const art = adArt(), r = localRand(515);
  const steel = new THREE.MeshStandardMaterial({ color: C(0x23262b), roughness: 0.45, metalness: 0.8 });
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.85, 1.35) });
  const faces = art.map(map => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.08, 1.08, 1.08) }));
  const unit = new THREE.BoxGeometry(1, 1, 1), plane = new THREE.PlaneGeometry(1, 1);
  const steelMats = [], lampMats = [], faceBuckets = art.map(() => []);
  const parentMat = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), euler = new THREE.Euler();
  const pushWorld = (arr, w, h, d, x, y, z) => {
    pos.set(x, y, z); euler.set(0, 0, 0); quat.setFromEuler(euler); scl.set(w, h, d);
    arr.push(new THREE.Matrix4().multiplyMatrices(parentMat, tmp.compose(pos, quat, scl)));
  };
  let k = 0;
  const board = (s, lat, w, y, digital) => {
    const q = posAt(s, lat), side = Math.sign(lat), h = w / 2;
    // face the oncoming driver, angled toward the road
    const yaw = Math.atan2(-q.tx - side * -q.tz * 0.55, -q.tz - side * q.tx * 0.55);
    pos.set(q.x, 0, q.z); euler.set(0, yaw, 0); quat.setFromEuler(euler); scl.set(1, 1, 1);
    parentMat.compose(pos, quat, scl);
    pushWorld(steelMats, 0.55, y, 0.55, 0, y / 2, -0.45);
    pushWorld(steelMats, w + 0.5, h + 0.5, 0.4, 0, y + h / 2, -0.25);
    pushWorld(steelMats, w + 1, 0.1, 0.9, 0, y - 0.35, 0.2);
    for (let u = -w / 3; u <= w / 3 + 0.1; u += w / 3) {
      pushWorld(steelMats, 0.07, 0.07, 1.3, u, y + h + 0.45, 0.4);
      pushWorld(lampMats, 0.42, 0.1, 0.18, u, y + h + 0.4, 1.02);
    }
    if (digital) {
      const face = new THREE.Mesh(plane, faces[k % faces.length].clone());
      face.matrixAutoUpdate = false;
      face.matrix.multiplyMatrices(parentMat, tmp.compose(pos.set(0, y + h / 2, 0), quat.identity(), scl.set(w, h, 1)));
      scene.add(face);
      BOARDS.digital.push({ face, k: k % faces.length });
    } else {
      pushWorld(faceBuckets[k % faces.length], w, h, 1, 0, y + h / 2, 0);
    }
    colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 0.4 });
    k++;
  };
  const city = W.map.city && CITIES[W.map.city];
  if (!city) return;
  for (const [a, b, side] of city.open) {
    for (let s = a * W.L + 70; s < b * W.L - 40; s += 150 + r() * 60) if (!goldenGate(s, 20)) board(s, side * (WALK + 2.6), 10, 5.5, r() < 0.3);
  }
  // one spectacular every few hundred metres, high above the frontage line
  for (let s = 130; s < W.L - 100; s += 390) {
    const side = (s / 390 | 0) % 2 ? 1 : -1;
    if (!goldenGate(s, 60)) board(s, side * (WALK + 0.6), 13, 19 + r() * 5, true);
  }
  const addInst = (arr, geo, mat) => {
    if (!arr.length) return;
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    for (let i = 0; i < arr.length; i++) im.setMatrixAt(i, arr[i]);
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
    scene.add(im);
  };
  addInst(steelMats, unit, steel);
  addInst(lampMats, unit, lamp);
  faceBuckets.forEach((arr, i) => addInst(arr, plane, faces[i]));
}
function updateBillboards(dt) { // digital faces rotate their campaigns
  if ((BOARDS.clock += dt) < 7) return;
  BOARDS.clock = 0;
  for (const b of BOARDS.digital) { b.k = (b.k + 1) % AD_ART.length; b.face.material.map = AD_ART[b.k]; }
}
