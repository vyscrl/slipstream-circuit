'use strict';
// ---------- world: road loop, city, beach, sky, lighting ----------
const W = { N: 0, P: [], T: [], R: [], S: [], L: 0, ds: 3, inSide: 1, colliders: [], grid: new Map(), GS: 64, glow: null, tod: null, night: 0 };
const ROAD_HALF = 7.5, WALK = 13.2;

// ---------- maps ----------
const MAPS = [
  { id: 'coast', name: 'Sunset Coast', blurb: 'Palm boulevard along the bay', tod: 2, ground: '#66704e', lake: true, tree: 'palm', k: 18,
    shape: th => [900 * (1 + 0.09 * Math.sin(3 * th + 1) + 0.05 * Math.sin(5 * th)), 620 * (1 + 0.1 * Math.sin(2 * th + 0.5) + 0.05 * Math.cos(4 * th))],
    pal: ['#cbb7a6', '#93aaa6', '#d8cbae', '#a98a7c', '#d9d5cc', '#a7a9ac', '#bd8a70', '#94a5b2'], inH: [6, 16], outH: [14, 40], tall: 140, skip: 0.55, skyline: 1, hillH: 1, hill: 0x3a4a5c,
    bill: [['SUNSET BLVD', '#ff3d9a'], ['NEON PALM', '#2ee6ff'], ['OCEAN DRIVE-IN', '#ffd23d'], ['APEX MOTORS', '#ff6a2e'], ['LAST CALL', '#b36bff'], ['SALT & SURF', '#3dffb0']] },
  { id: 'desert', name: 'Mirage Highway', blurb: 'Endless sun-baked desert straights', tod: 2, ground: '#9c7a52', lake: false, tree: 'cactus', k: 16, treeGap: [14, 40],
    shape: th => [1250 * (1 + 0.05 * Math.sin(2 * th + 0.3) + 0.03 * Math.sin(5 * th)), 520 * (1 + 0.07 * Math.sin(3 * th) + 0.03 * Math.cos(4 * th))],
    pal: ['#cdb391', '#b98f6c', '#d6c6ab', '#a9785a', '#cebb96', '#977158'], inH: [3, 6], outH: [4, 11], tall: 4, skip: 0.8, skyline: 0, hillH: 2.4, hill: 0xc0592c,
    bill: [['DUSTY DINER', '#ff9a3d'], ['GAS 24H', '#ffe23d'], ['MIRAGE MOTEL', '#ff4f8a'], ['NO SERVICE 90 MI', '#3de0ff'], ['COLD BEER', '#6dff9a'], ['AREA 52 TOURS', '#b36bff']] },
  { id: 'alpine', name: 'Frostline Pass', blurb: 'Twisting snowy pine mountain road', tod: 0, precip: 'snow', ground: '#cfd8de', lake: false, tree: 'pine', k: 26, treeGap: [3, 38],
    shape: th => [820 * (1 + 0.15 * Math.sin(4 * th + 1) + 0.08 * Math.sin(7 * th)), 600 * (1 + 0.13 * Math.sin(3 * th + 0.5) + 0.07 * Math.cos(6 * th))],
    pal: ['#8a6a4a', '#a37c55', '#c9b79a', '#6f5a44', '#b0a090', '#7d5b3c'], inH: [4, 7], outH: [5, 9], tall: 0, skip: 0.85, skyline: 0, hillH: 2.2, hill: 0xdfe8f2,
    bill: [['SKI LODGE', '#3de0ff'], ['HOT COCOA', '#ff8a3d'], ['AVALANCHE ZONE', '#ff3d4a'], ['SUMMIT 2400M', '#ffffff'], ['SNOW CHAINS', '#ffe23d'], ['CABIN RENTALS', '#6dff9a']] },
  { id: 'neon', name: 'Neon District', blurb: 'Rain-black megacity grid at night', tod: 3, precip: 'rain', wet: 1, ground: '#2a2d36', lake: false, tree: 'none', k: 24,
    shape: th => { const c = Math.cos(th), s = Math.sin(th), r = 1 / Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), 0.25); return [780 * r * (1 + 0.04 * Math.sin(5 * th)), 700 * r * (1 + 0.04 * Math.cos(4 * th))]; },
    pal: ['#665a86', '#3d4f70', '#80848c', '#85566c', '#4a6f7a', '#5b5e68', '#736690'], inH: [30, 110], outH: [40, 190], tall: 170, skip: 0.0, skyline: 1.4, hillH: 0.2, hill: 0x151826,
    bill: [['RAMEN 24', '#ff3d9a'], ['CYBER CAFE', '#2ee6ff'], ['ARCADE', '#ffd23d'], ['NIGHT MARKET', '#ff6a2e'], ['HOLO BAR', '#b36bff'], ['SKYLINE', '#3dffb0']] },
  { id: 'canyon', name: 'Rain Canyon', blurb: 'Hover lanes between wet neon towers', tod: 4, canyon: 1, precip: 'rain', wet: 1, ground: '#1b1e20', lake: false, tree: 'none', k: 24,
    shape: th => { const c = Math.cos(th), s = Math.sin(th), r = 1 / Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), 0.25); return [760 * r, 660 * r]; },
    pal: ['#3a3f44'], inH: [8, 12], outH: [8, 12], tall: 0, skip: 2, skyline: 1.4, hillH: 0.1, hill: 0x10161a, bill: [] },
  { id: 'highway', name: 'Interstate 9', blurb: 'Open highway, guard rails and green signs', tod: 1, highway: 1, ground: '#66744a', lake: false, tree: 'pine', k: 12, treeGap: [8, 55],
    shape: th => [1500 * (1 + 0.04 * Math.sin(2 * th + 1) + 0.025 * Math.sin(3 * th)), 850 * (1 + 0.05 * Math.sin(2 * th) + 0.03 * Math.cos(3 * th))],
    pal: ['#b9b2a4', '#8d949a', '#a58a74'], inH: [4, 7], outH: [5, 9], tall: 0, skip: 0.96, skyline: 0.5, hillH: 1.5, hill: 0x3f5a44,
    bill: [['EXIT 14 · FUEL', '#ffffff'], ['REST AREA 2 KM', '#3de0ff'], ['MOTEL', '#ff6a2e'], ['DRIVE SAFE', '#ffe23d']] },
  { id: 'future', name: 'Neo Skyway 2099', blurb: 'Light arches and sky traffic', tod: 7, future: 1, wet: 1, ground: '#10141f', lake: false, tree: 'none', k: 20,
    shape: th => [950 * (1 + 0.1 * Math.sin(3 * th) + 0.04 * Math.sin(5 * th + 1)), 720 * (1 + 0.09 * Math.sin(2 * th + 0.7))],
    pal: ['#27345c', '#1d4a5e', '#3b2a5e', '#22303f'], inH: [50, 160], outH: [60, 240], tall: 260, skip: 0.15, skyline: 1.8, hillH: 0.2, hill: 0x0c1022,
    bill: [['ORBITAL', '#2ee6ff'], ['SYNTH', '#ff3d9a'], ['LEVEL 90', '#b36bff'], ['AERO DOCK', '#3dffb0']] },
];
const MAP_IDX = (() => { try { const q = new URLSearchParams(location.search); if (q.has('map')) return Math.max(0, Math.min(MAPS.length - 1, (+q.get('map')) | 0)); const saved = localStorage.getItem('slipstreamMap2'); return saved === null ? MAPS.findIndex(m => m.id === 'canyon') : Math.max(0, Math.min(MAPS.length - 1, (+saved) | 0)); } catch (e) { return MAPS.findIndex(m => m.id === 'canyon'); } })();
W.map = MAPS[MAP_IDX];


function colliderAdd(c) {
  const r = c.kind === 'box' ? Math.hypot(c.hw, c.hd) : c.r;
  const x0 = Math.floor((c.x - r) / W.GS), x1 = Math.floor((c.x + r) / W.GS), z0 = Math.floor((c.z - r) / W.GS), z1 = Math.floor((c.z + r) / W.GS);
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i + ',' + j; let a = W.grid.get(k); if (!a) W.grid.set(k, a = []); a.push(c); }
}
function collidersNear(x, z) { return W.grid.get(Math.floor(x / W.GS) + ',' + Math.floor(z / W.GS)) || []; }

function buildSpline() {
  const pts = [];
  const K = W.map.k;
  for (let k = 0; k < K; k++) {
    const th = TAU * k / K, q = W.map.shape(th);
    pts.push(V3(q[0] * Math.cos(th), 0, q[1] * Math.sin(th)));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const L = curve.getLength(), N = Math.ceil(L / 3);
  W.N = N; W.L = L; W.ds = L / N;
  const sp = curve.getSpacedPoints(N);
  for (let i = 0; i < N; i++) {
    W.P.push([sp[i].x, sp[i].z]); W.S.push(i * W.ds);
  }
  for (let i = 0; i < N; i++) {
    const a = W.P[(i + N - 1) % N], b = W.P[(i + 1) % N]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    W.T.push([tx, tz]); W.R.push([tz, -tx]);
  }
  const p0 = W.P[0], r0 = W.R[0];
  W.inSide = ((0 - p0[0]) * r0[0] + (0 - p0[1]) * r0[1]) > 0 ? 1 : -1;
  // curvature radius (for lake offset)
  W.rad = W.P.map((p, i) => { const a = W.T[i], b = W.T[(i + 4) % N]; const da = Math.abs(angDiff(Math.atan2(a[0], a[1]), Math.atan2(b[0], b[1]))); return (4 * W.ds) / Math.max(da, 1e-4); });
}
const wrapI = i => ((i % W.N) + W.N) % W.N;
function posAt(s, lat) { // world pos at arc length s with lateral offset
  const f = ((s % W.L) + W.L) % W.L / W.ds, i = Math.floor(f), t = f - i, a = wrapI(i), b = wrapI(i + 1);
  const x = lerp(W.P[a][0], W.P[b][0], t), z = lerp(W.P[a][1], W.P[b][1], t);
  let tx = lerp(W.T[a][0], W.T[b][0], t), tz = lerp(W.T[a][1], W.T[b][1], t); const l = Math.hypot(tx, tz); tx /= l; tz /= l;
  return { x: x + tz * lat, z: z - tx * lat, tx, tz };
}
// project point on road (hint index speeds up)
function roadQuery(x, z, hint, out) {
  let best = 1e18, bi = hint | 0;
  const scan = (from, to) => { for (let k = from; k <= to; k++) { const i = wrapI(k), dx = x - W.P[i][0], dz = z - W.P[i][1], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } } };
  if (hint == null || hint < 0) scan(0, W.N - 1); else { scan(hint - 14, hint + 14); if (best > 40 * 40) { best = 1e18; scan(0, W.N - 1); } }
  const dx = x - W.P[bi][0], dz = z - W.P[bi][1];
  out.i = bi; out.lat = dx * W.R[bi][0] + dz * W.R[bi][1]; out.along = dx * W.T[bi][0] + dz * W.T[bi][1];
  out.s = W.S[bi] + out.along; out.dist = Math.sqrt(best);
  return out;
}

// ---------- textures ----------
// textures use their own generator; the shared rnd() is then advanced by the amount the layout expects
const TEX_RND = 1983994;
function localRand(seed) { let v = seed >>> 0; return () => { v = (v * 1664525 + 1013904223) >>> 0; return v / 4294967296; }; }
function grain(x, w, h, base, amp, r) { // per-pixel aggregate noise
  const n = parseInt(base.slice(1), 16), R = n >> 16, G = (n >> 8) & 255, B = n & 255, im = x.createImageData(w, h), d = im.data;
  for (let o = 0; o < d.length; o += 4) { const v = (r() - 0.5) * amp + (r() < 0.025 ? amp * 0.7 : 0); d[o] = R + v; d[o + 1] = G + v; d[o + 2] = B + v; d[o + 3] = 255; }
  x.putImageData(im, 0, 0);
}
function blot(x, w, h, cx, cy, rad, rgb, a) { // soft stain, wrapped so the tile stays seamless
  for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
    const px = cx + ox, py = cy + oy; if (px + rad < 0 || px - rad > w || py + rad < 0 || py - rad > h) continue;
    const g = x.createRadialGradient(px, py, 0, px, py, rad); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
}
function band(x, w, h, u, half, rgb, a) { // soft lengthwise streak (wheel paths, road-edge dust)
  const g = x.createLinearGradient(u - half, 0, u + half, 0); g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.5, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(u - half, 0, half * 2, h);
}
const WHEELS = [0.125, 0.375, 0.625, 0.875]; // two wheel paths either side of the centre line
function makeWorldTextures() {
  const T = {}, r = localRand(7411), MP = W.map, urban = MP.id === 'coast' || MP.id === 'neon' || !!MP.canyon;
  const dust = MP.id === 'desert' ? '176,138,94' : MP.id === 'alpine' ? '226,234,240' : '118,108,90';
  T.road = canvasTex(512, 2048, (x, w, h) => {
    grain(x, w, h, '#3b3a39', 34, r);
    for (let i = 0; i < 120; i++) blot(x, w, h, r() * w, r() * h, 20 + r() * 70, r() < 0.55 ? '0,0,0' : '150,142,128', 0.05 + r() * 0.07);
    for (const u of WHEELS) band(x, w, h, u * w, 30, '12,11,10', 0.26);
    for (const u of [0.25, 0.75]) band(x, w, h, u * w, 20, '8,7,6', 0.2); // oil drip line
    for (let i = 0; i < 5; i++) { const pw = 40 + r() * 80, ph = 60 + r() * 190, px = 20 + r() * (w - 40 - pw), py = r() * (h - ph);
      x.fillStyle = `rgba(16,16,17,${0.22 + r() * 0.16})`; x.fillRect(px, py, pw, ph); x.strokeStyle = 'rgba(8,8,8,.45)'; x.lineWidth = 2; x.strokeRect(px, py, pw, ph); }
    x.strokeStyle = 'rgba(9,9,10,.6)'; // tar-sealed cracks
    for (let i = 0; i < 26; i++) { let px = r() * w, py = r() * h; const across = r() < 0.45; x.lineWidth = 1 + r() * 2; x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 14; k++) { px += across ? 4 + r() * 12 : (r() - 0.5) * 9; py += across ? (r() - 0.5) * 12 : 8 + r() * 22; x.lineTo(px, py); } x.stroke(); }
    const paint = (color, u, pw, y, ph) => { x.fillStyle = color; x.fillRect(u, y, pw, ph);
      for (let i = 0, n = pw * ph / 26; i < n; i++) { x.fillStyle = `rgba(59,58,57,${0.3 + r() * 0.55})`; x.fillRect(u + r() * pw, y + r() * ph, 1 + r() * 2.5, 1 + r() * 5); } };
    paint('#c9c7bd', w * 0.025, 6, 0, h); paint('#c9c7bd', w * 0.975 - 6, 6, 0, h);
    paint('#bf9a38', w * 0.5 - 9, 5, 0, h); paint('#bf9a38', w * 0.5 + 4, 5, 0, h);
    for (const u of [0.25, 0.75]) for (let k = 0; k < 4; k++) paint('#c4c2b9', w * u - 3, 6, k * h / 4, h / 4 * 0.3);
    for (const u of [0, 1]) band(x, w, h, u * w, 52, dust, MP.id === 'neon' ? 0.2 : 0.55);
    for (let i = 0; i < 2600; i++) { const off = r() * r() * 46; x.fillStyle = `rgba(${dust},${0.25 + r() * 0.45})`; x.fillRect(r() < 0.5 ? off : w - off, r() * h, 1 + r() * 2, 1 + r() * 3); }
  }, { aniso: 8 });
  // roughness (green channel): tyres polish the wheel paths, wet maps collect puddles
  T.roadR = canvasTex(128, 512, (x, w, h) => {
    const wet = !!MP.wet, grey = v => { const c = v * 255 | 0; return `rgb(${c},${c},${c})`; };
    grain(x, w, h, wet ? '#3c3c3c' : '#d6d6d6', 26, r);
    for (const u of WHEELS) band(x, w, h, u * w, 8, wet ? '20,20,20' : '150,150,150', 0.7);
    x.fillStyle = grey(wet ? 0.3 : 0.62); for (const u of [0.025, 0.5, 0.975]) x.fillRect(u * w - 2, 0, 3, h);
    if (wet) for (let i = 0; i < 46; i++) blot(x, w, h, r() * w, r() * h, 6 + r() * 26, '8,8,8', 0.9);
  }, { aniso: 8, linear: true });
  T.walk = canvasTex(256, 256, (x, w, h) => {
    if (urban) { // 2x2 poured slabs
      grain(x, w, h, '#8b877f', 26, r);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.1})` : `rgba(255,244,224,${r() * 0.09})`; x.fillRect(i * 128, j * 128, 128, 128); }
      for (let i = 0; i < 14; i++) blot(x, w, h, r() * w, r() * h, 8 + r() * 36, '45,40,32', 0.08 + r() * 0.12);
      for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(35,33,30,.4)'; x.beginPath(); x.arc(r() * w, r() * h, 0.8 + r() * 1.8, 0, TAU); x.fill(); }
      for (const q of [0, 128]) { x.fillStyle = 'rgba(30,28,25,.6)'; x.fillRect(q, 0, 3, h); x.fillRect(0, q, w, 3); x.fillStyle = 'rgba(255,250,235,.16)'; x.fillRect(q + 3, 0, 2, h); x.fillRect(0, q + 3, w, 2); }
    } else { // compacted gravel / snow shoulder
      const base = MP.id === 'desert' ? '#9a7d5c' : '#b9c2c8';
      grain(x, w, h, base, 40, r);
      for (let i = 0; i < 40; i++) blot(x, w, h, r() * w, r() * h, 10 + r() * 34, r() < 0.5 ? '60,48,36' : '225,218,205', 0.1 + r() * 0.12);
      for (let i = 0; i < 900; i++) { const v = 70 + r() * 120 | 0; x.fillStyle = `rgba(${v + 10},${v},${v - 8},.7)`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
    }
  });
  T.curb = canvasTex(64, 256, (x, w, h) => { grain(x, w, h, '#a5a198', 28, r);
    for (let i = 0; i < 16; i++) blot(x, w, h, r() * w, r() * h, 8 + r() * 24, '50,44,34', 0.1 + r() * 0.14);
    for (let k = 0; k < 4; k++) { x.fillStyle = 'rgba(28,26,23,.65)'; x.fillRect(0, k * 64, w, 2); } });
  T.ground = canvasTex(512, 512, (x, w, h) => {
    grain(x, w, h, MP.ground, 36, r);
    for (let i = 0; i < 220; i++) blot(x, w, h, r() * w, r() * h, 10 + r() * 60, r() < 0.55 ? '40,34,22' : '190,172,130', 0.05 + r() * 0.1);
    for (let i = 0; i < 2200; i++) { x.fillStyle = r() < 0.5 ? 'rgba(30,28,18,.22)' : 'rgba(205,195,160,.2)'; x.fillRect(r() * w, r() * h, 1 + r() * 3, 2 + r() * 4); }
  });
  T.sand = canvasTex(256, 256, (x, w, h) => { grain(x, w, h, '#c7b58c', 32, r); for (let i = 0; i < 50; i++) blot(x, w, h, r() * w, r() * h, 10 + r() * 40, '110,92,62', 0.06 + r() * 0.08); });
  // 8 bays x 8 floors = 24 m x 26 m
  T.facade = canvasTex(256, 256, (x, w, h) => {
    grain(x, w, h, '#bdb8ae', 18, r);
    for (let i = 0; i < 90; i++) blot(x, w, h, r() * w, r() * h, 6 + r() * 30, '70,60,46', 0.05 + r() * 0.09);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const l = i * 32 + 7, t = j * 32 + 6;
      x.fillStyle = 'rgba(40,36,30,.5)'; x.fillRect(l - 2, t - 2, 22, 23); // reveal
      const g = x.createLinearGradient(0, t, 0, t + 20); g.addColorStop(0, '#5c7080'); g.addColorStop(0.5, '#2b3740'); g.addColorStop(1, '#1c242b'); x.fillStyle = g; x.fillRect(l, t, 18, 19);
      if (r() < 0.3) { x.fillStyle = 'rgba(196,184,160,.55)'; x.fillRect(l, t, 18, 4 + r() * 9); } // blind
      x.fillStyle = '#4a4a46'; x.fillRect(l + 8, t, 2, 19);
      x.fillStyle = 'rgba(255,250,238,.4)'; x.fillRect(l - 3, t + 20, 24, 2); // sill
      x.fillStyle = 'rgba(40,34,26,.2)'; x.fillRect(l - 3 + r() * 18, t + 22, 2 + r() * 3, 4 + r() * 6); // drip stain
    }
    for (let j = 0; j < 8; j++) { x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, j * 32 + 30, w, 2); }
  }, { aniso: 8 });
  T.lit = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      if (r() >= 0.38) continue;
      const color = r() < 0.75 ? `rgb(255,${188 + r() * 36 | 0},${118 + r() * 44 | 0})` : 'rgb(182,214,240)';
      const left = i * 32 + 7, top = j * 32 + 6;
      const light = x.createLinearGradient(0, top, 0, top + 19);
      light.addColorStop(0, '#10151f'); light.addColorStop(0.45, color); light.addColorStop(1, '#36302b');
      x.globalAlpha = 0.4 + ((i * 7 + j * 11) % 9) * 0.06; x.fillStyle = light; x.fillRect(left, top, 18, 19); x.globalAlpha = 1;
      x.fillStyle = '#1b202a'; x.fillRect(left + 8, top, 2, 19);
    }
  }, { aniso: 8 });
  // street level, one tile = 12 m x 3.4 m; pale base so the building tint carries through
  const bays = draw => (x, w, h) => { for (let i = 0; i < 3; i++) draw(x, i * w / 3, w / 3, h, i); };
  T.shop = canvasTex(512, 144, (x, w, h) => {
    grain(x, w, h, '#b9b4aa', 18, r);
    bays((x, l, bw, h, i) => {
      if (urban) {
        x.fillStyle = '#23282b'; x.fillRect(l + 12, 42, bw - 24, h - 52);
        const g = x.createLinearGradient(l, 46, l + bw, h); g.addColorStop(0, '#4a5c66'); g.addColorStop(0.45, '#222c33'); g.addColorStop(0.55, '#3a474f'); g.addColorStop(1, '#161c21'); x.fillStyle = g; x.fillRect(l + 16, 46, bw - 32, h - 60);
        x.fillStyle = '#6c6a64'; x.fillRect(l + bw * 0.36, 46, 3, h - 60); x.fillRect(l + bw * 0.64, 46, 3, h - 56); x.fillRect(l + 16, 64, bw - 32, 2);
        x.fillStyle = ['#5c3a34', '#33483f', '#39435a'][i]; x.fillRect(l + 8, 12, bw - 16, 24); // signboard
        x.fillStyle = 'rgba(226,214,188,.75)'; for (let k = 0, px = l + 30; k < 9; k++) { const lw = 5 + r() * 7; x.fillRect(px, 19, lw, 10); px += lw + 3; }
      } else {
        x.fillStyle = 'rgba(50,38,26,.75)'; x.fillRect(l + 18, 42, 38, h - 42); x.fillRect(l + 78, 46, 66, 50);
        x.fillStyle = '#6a5138'; x.fillRect(l + 22, 46, 30, h - 46); x.fillStyle = 'rgba(0,0,0,.3)'; for (let k = 1; k < 4; k++) x.fillRect(l + 22 + k * 7.5, 46, 1, h - 46);
        x.fillStyle = '#26333b'; x.fillRect(l + 82, 50, 58, 42); x.fillStyle = '#8a7a62'; x.fillRect(l + 110, 50, 3, 42); x.fillRect(l + 82, 70, 58, 3);
        x.fillStyle = 'rgba(70,48,30,.6)'; x.fillRect(l, 24, bw, 8); // porch beam
      }
      x.fillStyle = 'rgba(60,54,46,.35)'; x.fillRect(l, 0, 7, h);
    })(x, w, h);
    x.fillStyle = 'rgba(52,44,34,.45)'; x.fillRect(0, h - 10, w, 10); x.fillStyle = 'rgba(255,248,235,.3)'; x.fillRect(0, 0, w, 6);
  }, { aniso: 8 });
  T.shopLit = canvasTex(512, 144, (x, w, h) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    bays((x, l, bw, h) => {
      if (r() < (urban ? 0.3 : 0.45)) return;
      const g = x.createLinearGradient(0, 46, 0, h); g.addColorStop(0, '#d9a866'); g.addColorStop(1, '#3a2a18'); x.fillStyle = g;
      if (urban) x.fillRect(l + 16, 46, bw - 32, h - 60); else x.fillRect(l + 82, 50, 58, 42);
    })(x, w, h);
  });
  T.cross = canvasTex(512, 128, (x, w, h) => { x.clearRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(204,201,190,.82)'; x.fillRect(22 + i * 34, 14, 19, h - 28); }
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.6})`; x.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } x.globalCompositeOperation = 'source-over';
  }, { repeat: false, aniso: 8 });
  T.manhole = canvasTex(64, 64, (x) => { x.clearRect(0, 0, 64, 64);
    const ring = (rad, c) => { x.fillStyle = c; x.beginPath(); x.arc(32, 32, rad, 0, TAU); x.fill(); };
    ring(31, '#1b1a19'); ring(28, '#4b4640'); ring(24, '#2c2a27');
    x.fillStyle = '#48433c'; for (let j = 14; j < 52; j += 9) for (let i = 14; i < 52; i += 9) x.fillRect(i, j, 5, 5);
  }, { repeat: false });
  T.drain = canvasTex(32, 64, (x, w, h) => { x.fillStyle = '#48443d'; x.fillRect(0, 0, w, h); x.fillStyle = '#0d0d0d'; for (let j = 5; j < h - 6; j += 8) x.fillRect(4, j, w - 8, 4); }, { repeat: false });
  T.glowTex = canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, { repeat: false });
  // water normal map from sum of waves
  const hN = 128, hf = new Float32Array(hN * hN);
  for (let j = 0; j < hN; j++) for (let i = 0; i < hN; i++) { let v = 0; for (let k = 1; k <= 5; k++) v += Math.sin((i * (k * 0.9 + 1) + j * (k * 0.5)) * TAU / hN * k + k * 1.3) * Math.cos((j * (k + 0.3) - i * k * 0.4) * TAU / hN * k) / k; hf[j * hN + i] = v; }
  T.waterN = canvasTex(hN, hN, (x, w, h) => {
    const im = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const dx = hf[j * w + (i + 1) % w] - hf[j * w + (i + w - 1) % w], dy = hf[((j + 1) % h) * w + i] - hf[((j + h - 1) % h) * w + i], o = (j * w + i) * 4;
      let nx = -dx * 0.9, ny = -dy * 0.9, nz = 1, l = Math.hypot(nx, ny, nz); im.data[o] = (nx / l * 0.5 + 0.5) * 255; im.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; im.data[o + 2] = (nz / l * 0.5 + 0.5) * 255; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  }, { linear: true });
  for (let i = 0; i < TEX_RND; i++) rnd();
  return T;
}

// ---------- sky ----------
const SKY_VS = 'varying vec3 vP; void main(){ vP=position; vec4 p=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*p; }';
const SKY_FS = `varying vec3 vP; uniform vec3 uTop,uMid,uHor,uSun,uSunDir; uniform float uNight,uTime;
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec3 d=normalize(vP); float h=d.y;
  vec3 c=mix(uHor,uMid,smoothstep(0.0,0.28,h)); c=mix(c,uTop,smoothstep(0.2,0.85,h));
  if(h<0.0) c=mix(uHor,uHor*0.35,smoothstep(0.0,-0.3,h));
  float sd=max(dot(d,uSunDir),0.0);
  c+=uSun*(pow(sd,900.0)*18.0+pow(sd,24.0)*0.35+pow(sd,6.0)*0.18);
  if(h>0.0){
    vec2 uv=d.xz/(h+0.22)*1.4+uTime*0.004; float n=vn(uv*2.0)*0.55+vn(uv*4.3)*0.3+vn(uv*9.0)*0.15; float cl=smoothstep(0.52,0.85,n)*smoothstep(0.0,0.2,h);
    vec3 cc=mix(uHor*1.15+uSun*0.25,uMid*1.1,0.35)*(0.55+0.6*pow(sd,2.0)); c=mix(c,cc,cl*0.75*(1.0-uNight*0.8));
    vec2 sg=floor(d.xz/(h+0.05)*60.0); float st=step(0.9965,h21(sg))*smoothstep(0.05,0.3,h); c+=vec3(st)*uNight*(0.6+0.4*h21(sg+3.));
  }
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
const TODS = [
  { name: 'Morning', tr: 1.05, tg: 1.0, tb: 0.93, lr: 0, lg: 0.002, lb: 0.006, con: 1.06, el: 0.32, az: 0.9, top: '#2f68c0', mid: '#7fb0e0', hor: '#f4cfa8', sun: '#ffe6c0', sunI: 2.8, hemiS: '#bcd4ff', hemiG: '#6a6a58', hemiI: 0.55, fog: '#d4c4b0', fogD: 0.00095, night: 0, win: 0.0, lamp: 0, exp: 0.82 },
  { name: 'Midday', tr: 1.0, tg: 1.0, tb: 1.0, lr: 0, lg: 0, lb: 0.004, con: 1.1, el: 0.95, az: 0.4, top: '#3069b4', mid: '#7ba9d6', hor: '#c9dbe8', sun: '#fff6e8', sunI: 3.4, hemiS: '#cfe3ff', hemiG: '#80806a', hemiI: 0.65, fog: '#bfd1de', fogD: 0.0008, night: 0, win: 0.0, lamp: 0, exp: 0.7 },
  { name: 'Sunset', tr: 1.06, tg: 0.98, tb: 0.9, lr: 0.012, lg: 0.01, lb: 0.02, con: 1.03, el: 0.085, az: 2.6, top: '#33396a', mid: '#a9667e', hor: '#ee925c', sun: '#ffac6c', sunI: 3.0, hemiS: '#dfaab4', hemiG: '#5c5054', hemiI: 0.6, fog: '#cc8a72', fogD: 0.0011, night: 0.2, win: 0.55, lamp: 0.45, exp: 1.05 },
  { name: 'Night', tr: 0.94, tg: 0.99, tb: 1.08, lr: 0.014, lg: 0.018, lb: 0.028, con: 1.04, el: 0.55, az: 3.6, top: '#03040e', mid: '#0a0f28', hor: '#18204a', sun: '#8fa8ff', sunI: 0.42, hemiS: '#3c4c96', hemiG: '#303649', hemiI: 0.53, fog: '#0f1633', fogD: 0.0012, night: 1, win: 1.5, lamp: 1, exp: 1.25 },
  { name: 'Downpour', tr: 1.03, tg: 1.0, tb: 0.96, lr: 0.004, lg: 0.01, lb: 0.012, con: 1.05, el: 0.6, az: 3.6, top: '#0b1c27', mid: '#213c46', hor: '#8c7c60', sun: '#9fc4d8', sunI: 0.35, hemiS: '#5f8796', hemiG: '#3c2e20', hemiI: 0.55, fog: '#6b604a', fogD: 0.0068, night: 0.9, win: 1.1, lamp: 0.55, exp: 0.82 },
  { name: 'Dawn', tr: 1.04, tg: 0.98, tb: 1.0, lr: 0.01, lg: 0.008, lb: 0.022, con: 1.02, el: 0.07, az: 1.1, top: '#27457e', mid: '#8a86b4', hor: '#f2b4a0', sun: '#ffc3a0', sunI: 2.2, hemiS: '#c4c0ee', hemiG: '#544c50', hemiI: 0.62, fog: '#bda2aa', fogD: 0.0017, night: 0.25, win: 0.4, lamp: 0.35, exp: 0.98 },
  { name: 'Golden Hour', tr: 1.1, tg: 1.0, tb: 0.86, lr: 0.008, lg: 0.005, lb: 0.008, con: 1.07, el: 0.3, az: 2.2, top: '#3560a8', mid: '#96a8c4', hor: '#ffc47a', sun: '#ffc070', sunI: 3.5, hemiS: '#e8ccaa', hemiG: '#6c5a44', hemiI: 0.8, fog: '#d9ad7c', fogD: 0.00085, night: 0.05, win: 0.15, lamp: 0.1, exp: 1.0 },
  { name: 'Blue Hour', tr: 0.95, tg: 0.99, tb: 1.1, lr: 0.01, lg: 0.016, lb: 0.035, con: 1.06, el: 0.05, az: 3.9, top: '#0b1540', mid: '#27408a', hor: '#8a6ab0', sun: '#90a8f0', sunI: 0.9, hemiS: '#6a82d8', hemiG: '#2c3048', hemiI: 0.68, fog: '#2c3a70', fogD: 0.0013, night: 0.8, win: 1.3, lamp: 0.9, exp: 1.15 },
  { name: 'Overcast', tr: 0.99, tg: 1.0, tb: 1.02, lr: 0.006, lg: 0.008, lb: 0.012, con: 1.0, el: 0.7, az: 1.8, top: '#8b97a6', mid: '#aab4be', hor: '#c6ccd0', sun: '#dfe4ea', sunI: 1.2, hemiS: '#d6dee8', hemiG: '#6a6c68', hemiI: 0.95, fog: '#b4bcc2', fogD: 0.0017, night: 0, win: 0.1, lamp: 0, exp: 0.8 },
  { name: 'Fog', tr: 1.0, tg: 1.0, tb: 0.99, lr: 0.012, lg: 0.014, lb: 0.016, con: 0.98, el: 0.3, az: 0.9, top: '#98a6ae', mid: '#b6c0c4', hor: '#cdd2d2', sun: '#fff0d8', sunI: 1.3, hemiS: '#d0dae0', hemiG: '#666a62', hemiI: 0.85, fog: '#c2c9c9', fogD: 0.0065, night: 0.15, win: 0.3, lamp: 0.5, exp: 0.78 },
];
function todCopy(t) {
  const c = {}; for (const k in t) c[k] = t[k]; ['top', 'mid', 'hor', 'sun', 'hemiS', 'hemiG', 'fog'].forEach(k => c[k] = C(t[k])); return c;
}

function buildSky(scene) {
  const mat = new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: V3(0, 1, 0) }, uNight: { value: 0 }, uTime: { value: 0 } } });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat); mesh.scale.setScalar(3000); mesh.renderOrder = -20; mesh.frustumCulled = false; scene.add(mesh);
  W.sky = { mat, mesh };
}

// ---------- ribbons ----------
function ribbon(a, b, ya, yb, uA, uB, vT, flip) {
  const N = W.N, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const k = i % N, p = W.P[k], r = W.R[k], v = (i * W.ds) / vT;
    pos.push(p[0] + r[0] * a, ya, p[1] + r[1] * a, p[0] + r[0] * b, yb, p[1] + r[1] * b); uv.push(uA, v, uB, v);
  }
  for (let i = 0; i < N; i++) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function buildWorld(scene, renderer, quality) {
  buildSpline();
  const T = makeWorldTextures(); W.tex = T;
  buildSky(scene);
  const maxA = renderer.capabilities.getMaxAnisotropy();
  [T.road, T.roadR, T.facade, T.lit, T.shop].forEach(t => t.anisotropy = Math.min(8, maxA));
  const addMesh = (geo, mat, o = {}) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = o.recv !== false; m.castShadow = !!o.cast; m.frustumCulled = o.cull !== false; scene.add(m); return m; };

  // ground, with broad vertex tint patches to break up texture tiling
  const MP = W.map, urban = MP.id === 'coast' || MP.id === 'neon' || !!MP.canyon;
  const gg = new THREE.PlaneGeometry(9000, 9000, 120, 120).rotateX(-Math.PI / 2);
  { const a = gg.attributes.position, col = [];
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), v = 0.55 * Math.sin(x / 173 + Math.sin(z / 241)) * Math.cos(z / 139) + 0.45 * Math.sin((x + z) / 97) * Math.sin((x - z) / 211), k = 1 + v * (MP.id === 'alpine' ? 0.07 : 0.17); col.push(k * (1 + v * 0.04), k, k * (1 - v * 0.04)); }
    gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  const gmat = new THREE.MeshStandardMaterial({ map: T.ground, roughness: 1, depthWrite: false, vertexColors: true });
  const gm = new THREE.Mesh(gg, gmat); gm.renderOrder = -10; gm.receiveShadow = true; scene.add(gm); W.ground = gm;
  T.ground.repeat.set(600, 600);

  // road + curbs + sidewalks
  T.road.repeat.set(1, 1);
  const roadMat = new THREE.MeshStandardMaterial({ map: T.road, roughnessMap: T.roadR, roughness: 1, metalness: MP.wet ? 0.28 : 0.0, envMapIntensity: MP.wet ? 1.5 : 0.55 });
  addMesh(ribbon(-ROAD_HALF, ROAD_HALF, 0.0, 0.0, 0, 1, W.L / Math.round(W.L / 48)), roadMat);
  const walkMat = new THREE.MeshStandardMaterial({ map: T.walk, roughness: 0.94 }); T.walk.repeat.set(1, 1);
  const curbMat = new THREE.MeshStandardMaterial({ map: urban ? T.curb : T.walk, roughness: 0.9, side: THREE.DoubleSide });
  for (const sg of [-1, 1]) {
    const lo = Math.min(sg * ROAD_HALF, sg * (ROAD_HALF + 0.01));
    addMesh(ribbon(lo, lo + 0.0001, 0, 0.15, 0, 1, 6), curbMat);
    addMesh(sg > 0 ? ribbon(ROAD_HALF, WALK, 0.15, 0.15, 0, 2, 2.85) : ribbon(-WALK, -ROAD_HALF, 0.15, 0.15, 0, 2, 2.85), walkMat);
    if (urban) addMesh(sg > 0 ? ribbon(ROAD_HALF, ROAD_HALF + 0.3, 0.154, 0.154, 0, 1, 6) : ribbon(-ROAD_HALF - 0.3, -ROAD_HALF, 0.154, 0.154, 0, 1, 6), curbMat);
  }
  // beach slope + lake on interior side
  const IN = W.inSide;
  const sandMat = new THREE.MeshStandardMaterial({ map: T.sand, roughness: 1 });
  const beachA = IN > 0 ? ribbon(WALK, 80, 0.15, 0.0, 0, 20, 8) : ribbon(-80, -WALK, 0.0, 0.15, 0, 20, 8); T.sand.repeat.set(1, 1);
  if (W.map.lake) addMesh(beachA, sandMat);
  const slope = IN > 0 ? ribbon(80, 124, 0.0, -0.7, 0, 5, 8) : ribbon(-124, -80, -0.7, 0.0, 0, 5, 8);
  if (W.map.lake) addMesh(slope, sandMat);
  // lake polygon
  {
    const pts = [], step = 6;
    for (let i = 0; i < W.N; i += step) { const off = Math.min(118, W.rad[i] * 0.82); const r = W.R[i], p = W.P[i]; pts.push(new THREE.Vector2(p[0] + r[0] * IN * off, -(p[1] + r[1] * IN * off))); }
    const shape = new THREE.Shape(pts); const wg = new THREE.ShapeGeometry(shape); wg.rotateX(-Math.PI / 2);
    const nm = T.waterN; nm.repeat.set(0.05, 0.05);
    W.waterMat = new THREE.MeshStandardMaterial({ color: C(0x0a3a52), roughness: 0.06, metalness: 0.2, normalMap: nm, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.6 });
    const wm = addMesh(wg, W.waterMat, { recv: false }); wm.position.y = -0.6; wm.visible = !!W.map.lake; W.water = wm;
  }

  // ---------- buildings ----------
  const bp = [], bn = [], bu = [], bc = [], bi = [];
  const palette = W.map.pal.map(h => C(h)), trim = C(MP.id === 'neon' ? '#34363f' : '#77736a');
  function addBox(cx, cz, w, d, h, ang, tint, base, opt) { // opt 'trim' draws no rnd() and is untextured
    const ca = Math.cos(ang), sa = Math.sin(ang), hw = w / 2, hd = d / 2, y0 = base || 0;
    const corners = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    const wp = corners.map(c => [cx + c[0] * ca + c[1] * sa, cz - c[0] * sa + c[1] * ca]);
    const flat = opt === 'trim' || h < 3, uo = opt === 'trim' ? 0 : (rnd() * 8 | 0) / 8, vo = opt === 'trim' ? 0 : (rnd() * 8 | 0) / 8;
    const faces = [[0, 1, w, 0, 0, -1], [1, 2, d, 1, 0, 0], [2, 3, w, 0, 0, 1], [3, 0, d, -1, 0, 0]];
    faces.forEach((f, fi) => {
      const A = wp[f[0]], B = wp[f[1]], base0 = bp.length / 3;
      const ex = B[0] - A[0], ez = B[1] - A[1], l = Math.hypot(ex, ez), nX = ez / l, nZ = -ex / l;
      const u1 = f[2] / 24 + uo, v1 = h / 26 + vo, shade = [0.85, 1, 0.78, 0.92][fi];
      bp.push(A[0], y0, A[1], B[0], y0, B[1], B[0], y0 + h, B[1], A[0], y0 + h, A[1]);
      for (let k = 0; k < 4; k++) { bn.push(nX, 0, nZ); bc.push(tint.r * shade, tint.g * shade, tint.b * shade); }
      if (flat) bu.push(0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01); else bu.push(uo, vo, u1, vo, u1, v1, uo, v1); bi.push(base0, base0 + 1, base0 + 2, base0, base0 + 2, base0 + 3);
    });
    const b0 = bp.length / 3;
    for (const c of wp) { bp.push(c[0], y0 + h, c[1]); bn.push(0, 1, 0); bc.push(tint.r * 0.55, tint.g * 0.55, tint.b * 0.55); bu.push(0.01, 0.01); }
    bi.push(b0, b0 + 3, b0 + 2, b0, b0 + 2, b0 + 1);
  }
  // street-level storefronts / doorways, one merged mesh
  const sp = [], sn = [], su = [], fc = [], si = [];
  function addFront(cx, cz, w, d, ang, tint) {
    const ca = Math.cos(ang), sa = Math.sin(ang), hw = w / 2 + 0.12, hd = d / 2 + 0.12;
    const wp = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(c => [cx + c[0] * ca + c[1] * sa, cz - c[0] * sa + c[1] * ca]);
    for (let fi = 0; fi < 4; fi++) {
      const A = wp[fi], B = wp[(fi + 1) % 4], ex = B[0] - A[0], ez = B[1] - A[1], l = Math.hypot(ex, ez), n = sp.length / 3, u1 = Math.max(1, Math.round(l / 4)) / 3;
      sp.push(A[0], 0, A[1], B[0], 0, B[1], B[0], 3.4, B[1], A[0], 3.4, A[1]);
      for (let k = 0; k < 4; k++) { sn.push(ez / l, 0, -ex / l); fc.push(tint.r * 0.9, tint.g * 0.9, tint.b * 0.9); }
      su.push(0, 0, u1, 0, u1, 1, 0, 1); si.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  let bCount = 0; const beacons = [];
  const step = 1;
  for (const side of [-1, 1]) {
    let s = 20 + rnd() * 10;
    while (s < W.L - 10) {
      const i = Math.floor(s / W.ds) % W.N, p = W.P[i], r = W.R[i], t = W.T[i];
      const inner = side === IN;
      const w = rng(18, 34), d = rng(16, 30);
      const dn = 0.5 + 0.5 * Math.sin(s / 520 * TAU * 2.3 + 1.1);
      let h = inner ? rng(MP.inH[0], MP.inH[1]) : rng(MP.outH[0], MP.outH[1]) + Math.pow(dn, 2.2) * rng(MP.tall * 0.15, MP.tall);
      const off = inner ? WALK + 5 + d / 2 + rng(0, 3) : WALK + 8 + d / 2 + rng(0, 14);
      if (rnd() < MP.skip * (inner ? 1 : 0.6)) { s += w + 14; continue; }
      const cx = p[0] + r[0] * side * off, cz = p[1] + r[1] * side * off, ang = Math.atan2(t[0], t[1]);
      const tint = palette[(rnd() * palette.length) | 0];
      addBox(cx, cz, w, d, h, ang, tint);
      addBox(cx, cz, w + 0.5, d + 0.5, 0.4, ang, trim, h - 0.15, 'trim'); // cornice / eave
      if (h > 4.2) addFront(cx, cz, w, d, ang, tint);
      colliderAdd({ kind: 'box', x: cx, z: cz, hw: w / 2, hd: d / 2, c: Math.cos(ang), s: Math.sin(ang) });
      if (!inner && rnd() < 0.5 && h > 30 && MP.tall > 20) { addBox(cx, cz, w * 0.6, d * 0.6, 12 + rnd() * 20, ang, palette[(rnd() * palette.length) | 0], h); }
      { // rooftop clutter + aircraft beacons
        const top = h + (!inner && MP.tall > 20 ? 0 : 0), dark = C('#3a3d44'), grey = C('#8a8d94');
        for (let q = 0, n = 1 + (rnd() * 3 | 0); q < n; q++) { const ox = rng(-w * 0.3, w * 0.3), oz = rng(-d * 0.3, d * 0.3), ca2 = Math.cos(ang), sa2 = Math.sin(ang); addBox(cx + ox * ca2 + oz * sa2, cz - ox * sa2 + oz * ca2, rng(1.5, 4), rng(1.5, 4), rng(1, 2.6), ang, rnd() < 0.5 ? dark : grey, top); }
        if (h > 45 && MP.tall > 20) { addBox(cx, cz, 0.5, 0.5, 18, ang, dark, top); beacons.push([cx, top + 18.5, cz]); }
      }
      bCount++; s += w + rng(4, 12);
    }
  }
  // distant skyline
  for (let k = 0; k < Math.round(90 * W.map.skyline); k++) { const th = k / 90 * TAU, r = rng(1700, 2200), h = rng(60, 280) * Math.max(1, W.map.skyline), w = rng(40, 90); addBox(Math.cos(th) * r, Math.sin(th) * r, w, w, h, th, C(W.map.id === 'neon' ? '#4a3f8a' : '#7d86a6')); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); bg.setIndex(bi);
  W.bMat = new THREE.MeshStandardMaterial({ map: T.facade, emissiveMap: T.lit, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.7 });
  const bmesh = addMesh(bg, W.bMat, { cast: true, cull: false }); W.buildings = bmesh;
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); fg.setIndex(si);
  W.shopMat = new THREE.MeshStandardMaterial({ map: T.shop, emissiveMap: T.shopLit, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.62, envMapIntensity: 0.7 });
  addMesh(fg, W.shopMat, { cull: false });

  // ---------- palms ----------
  const palmGeo = W.map.tree === 'pine' ? makePine() : W.map.tree === 'cactus' ? makeCactus() : makePalm();
  const palmPos = [];
  if (W.map.tree === 'palm') {
    for (let s = 6; s < W.L; s += rng(16, 24)) {
      for (const side of [-1, 1]) {
        const inner = side === IN; if (!inner && rnd() < 0.35) continue;
        const q = posAt(s, side * (WALK - 1.2 + rng(-0.4, 0.4))); palmPos.push([q.x, q.z, rng(0.8, 1.25)]);
        if (inner && rnd() < 0.7) { const q2 = posAt(s + rng(-6, 6), side * (WALK + rng(6, 30))); palmPos.push([q2.x, q2.z, rng(0.7, 1.3)]); }
      }
    }
  } else if (W.map.tree !== 'none') {
    const g = W.map.treeGap, pine = W.map.tree === 'pine';
    for (let s = 4; s < W.L; s += rng(pine ? 5 : 22, pine ? 11 : 55)) {
      for (const side of [-1, 1]) {
        if (rnd() < (pine ? 0.15 : 0.45)) continue;
        const q = posAt(s + rng(-3, 3), side * (WALK + rng(g[0], g[1]))); palmPos.push([q.x, q.z, rng(pine ? 0.8 : 0.7, pine ? 1.7 : 1.35)]);
      }
    }
  }
  const palms = new THREE.InstancedMesh(palmGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), palmPos.length);
  const dm = new THREE.Object3D();
  palmPos.forEach((p, i) => { dm.position.set(p[0], 0, p[1]); dm.rotation.y = rnd() * TAU; dm.scale.setScalar(p[2]); dm.updateMatrix(); palms.setMatrixAt(i, dm.matrix); colliderAdd({ kind: 'circle', x: p[0], z: p[1], r: 0.4 }); });
  palms.castShadow = true; palms.frustumCulled = false; scene.add(palms);

  // ---------- street lamps ----------
  const lg = mergeGeos([new THREE.CylinderGeometry(0.07, 0.1, 9, 8).translate(0, 4.5, 0), new THREE.BoxGeometry(2.4, 0.08, 0.08).translate(-1.2, 9, 0), new THREE.BoxGeometry(0.9, 0.12, 0.32).translate(-2.3, 8.93, 0)]);
  const lamps = [], lampMesh = [];
  for (let s = 10, k = 0; s < W.L; s += 42, k++) { const side = k % 2 ? 1 : -1, q = posAt(s, side * (ROAD_HALF + 1.6)); lamps.push({ x: q.x, z: q.z, tx: q.tx, tz: q.tz, side }); }
  const lm = new THREE.InstancedMesh(lg, new THREE.MeshStandardMaterial({ color: C(0x2a2d33), roughness: 0.6, metalness: 0.6 }), lamps.length);
  lamps.forEach((l, i) => { dm.position.set(l.x, 0, l.z); dm.rotation.set(0, Math.atan2(-l.tz, l.tx) + (l.side > 0 ? Math.PI : 0) + 0, 0); dm.scale.setScalar(1); dm.updateMatrix(); lm.setMatrixAt(i, dm.matrix); colliderAdd({ kind: 'circle', x: l.x, z: l.z, r: 0.25 }); });
  // arm points toward road: arm at local -x ; rotate so local -x → toward road (-side*R)
  lamps.forEach((l, i) => { const rx = l.tz, rz = -l.tx; const dirx = -l.side * rx, dirz = -l.side * rz; dm.position.set(l.x, 0, l.z); dm.rotation.set(0, Math.atan2(-dirz, -dirx), 0); dm.updateMatrix(); lm.setMatrixAt(i, dm.matrix); l.hx = l.x + dirx * 2.3; l.hz = l.z + dirz * 2.3; });
  lm.frustumCulled = false; scene.add(lm);
  // roadside delineator posts (speed cues): white posts with reflective cap
  {
    const pg = mergeGeos([new THREE.BoxGeometry(0.14, 1.0, 0.14).translate(0, 0.5, 0), new THREE.BoxGeometry(0.15, 0.22, 0.15).translate(0, 0.86, 0)], [C(0xe8e8e4), C(W.map.id === 'alpine' ? 0x3de0ff : 0xff3d2e)]);
    const posts = [], step = W.map.id === 'neon' ? 14 : 9;
    for (let sp = 3; sp < W.L; sp += step) for (const sg of [-1, 1]) { const q = posAt(sp, sg * (ROAD_HALF + 0.55)); posts.push([q.x, q.z]); }
    const pm = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0x330000, emissiveIntensity: 0.4 }), posts.length);
    posts.forEach((p, i) => { dm.position.set(p[0], 0, p[1]); dm.rotation.set(0, 0, 0); dm.scale.setScalar(1); dm.updateMatrix(); pm.setMatrixAt(i, dm.matrix); });
    pm.frustumCulled = false; pm.castShadow = false; scene.add(pm);
  }
  buildStreetDetail(scene, T, urban);
  // light pools + glow
  const poolMat = new THREE.MeshBasicMaterial({ map: T.glowTex, color: C(0xffc77a), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, lamps.length);
  lamps.forEach((l, i) => { dm.position.set(l.hx, 0.04, l.hz); dm.rotation.set(0, 0, 0); dm.scale.set(24, 1, 24); dm.updateMatrix(); pools.setMatrixAt(i, dm.matrix); });
  pools.frustumCulled = false; pools.renderOrder = 3; scene.add(pools); W.poolMat = poolMat;
  // glow sprites (points)
  const gp = [], gc = [], gs = [];
  for (const b of beacons) { gp.push(b[0], b[1], b[2]); gc.push(1, 0.1, 0.08); gs.push(34); }
  lamps.forEach(l => { gp.push(l.hx, 8.9, l.hz); gc.push(1, 0.72, 0.4); gs.push(60); });
  // neon accents on buildings
  for (let n = 0; n < 160; n++) { const s = rng(0, W.L), side = rnd() < 0.7 ? -IN : IN, q = posAt(s, side * (WALK + 3)); const col = rnd() < 0.5 ? [1, 0.2, 0.65] : [0.1, 0.9, 1]; gp.push(q.x, rng(4, 14), q.z); gc.push(col[0], col[1], col[2]); gs.push(rng(40, 80)); }
  const ggeo = new THREE.BufferGeometry(); ggeo.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); ggeo.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3)); ggeo.setAttribute('size', new THREE.Float32BufferAttribute(gs, 1));
  W.glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uInt: { value: 0 }, uTex: { value: T.glowTex }, uScale: { value: 600 } },
    vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float uScale; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*uScale/(-mv.z); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform sampler2D uTex; uniform float uInt; varying vec3 vC; void main(){ vec4 t=texture2D(uTex,gl_PointCoord); gl_FragColor=vec4(vC*t.a*uInt,t.a*uInt); }' });
  const gpts = new THREE.Points(ggeo, W.glowMat); gpts.frustumCulled = false; gpts.renderOrder = 4; scene.add(gpts);

  // billboards
  const names = W.map.bill;
  names.forEach((nm, k) => {
    const tex = canvasTex(512, 160, (x, w, h) => { x.fillStyle = '#0a0a12'; x.fillRect(0, 0, w, h); x.strokeStyle = nm[1]; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = nm[1]; x.shadowColor = nm[1]; x.shadowBlur = 24; x.font = 'bold 64px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nm[0], w / 2, h / 2 + 4); }, { repeat: false });
    const q = posAt(W.L * (k + 0.5) / names.length + 100, -IN * (WALK + 4.5)), ang = Math.atan2(q.tx, q.tz) + (IN < 0 ? 0 : Math.PI) + Math.PI;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.4), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(q.x, 11, q.z); m.rotation.y = Math.atan2(q.tz, -q.tx) + Math.PI / 2 * (IN < 0 ? 1 : -1) * 0 + (IN > 0 ? Math.PI : 0) + Math.PI / 2; m.rotation.y = Math.atan2(IN * q.tz, -IN * q.tx) ; scene.add(m);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 11, 6), new THREE.MeshStandardMaterial({ color: C(0x222226) })); post.position.set(q.x, 5.5, q.z); scene.add(post);
    gp.length = 0;
  });

  // lights
  W.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6); scene.add(W.hemi);
  W.sun = new THREE.DirectionalLight(0xffffff, 2); W.sun.castShadow = true;
  const sz = quality.shadow; W.sun.shadow.mapSize.set(sz, sz); const sc = W.sun.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 260; W.sun.shadow.bias = -0.0004; W.sun.shadow.normalBias = 0.05;
  scene.add(W.sun); scene.add(W.sun.target);
  scene.fog = new THREE.FogExp2(0xffffff, 0.001);
  // distant hills ring
  {
    const seg = 96, pos = [], idx = [];
    for (let i = 0; i <= seg; i++) { const th = i / seg * TAU, hh = (60 + 90 * Math.abs(Math.sin(th * 3.1 + 1) * Math.cos(th * 1.7)) + 30 * Math.sin(th * 9)) * W.map.hillH; pos.push(Math.cos(th) * 1450, -5, Math.sin(th) * 1450, Math.cos(th) * 2100, hh, Math.sin(th) * 2100); }
    for (let i = 0; i < seg; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    W.hills = addMesh(g, new THREE.MeshStandardMaterial({ color: C(W.map.hill), roughness: 1, side: THREE.DoubleSide }), { recv: false });
  }
  W.lamps = lamps; W.dm = dm;
  if (MP.highway) buildHighway(scene, addMesh);
  if (MP.future) buildFuture(scene, addMesh);
  if (MP.canyon) {
    const asphalt = pbrSet(256, 1024, 99, (a, h, ro, w, hh, r) => { h.fillStyle = grey(128); h.fillRect(0, 0, w, hh); speckle(h, w, hh, r, 14000, '255,255,255', 0.5, 2); speckle(h, w, hh, r, 14000, '0,0,0', 0.5, 2); h.strokeStyle = grey(30); for (let i = 0; i < 30; i++) { let px = r() * w, py = r() * hh; h.lineWidth = 1 + r(); h.beginPath(); h.moveTo(px, py); for (let k = 0; k < 9; k++) { px += (r() - 0.5) * 26; py += 6 + r() * 18; h.lineTo(px, py); } h.stroke(); } }, 1.1);
    roadMat.normalMap = asphalt.normalMap; roadMat.normalScale.set(0.45, 0.45); roadMat.envMapIntensity = 0.25; roadMat.metalness = 0.1; walkMat.roughness = 0.42; walkMat.envMapIntensity = 0.4;
    buildCanyon(scene);
    roadMat.color.setScalar(0.5); walkMat.color.setScalar(0.3);
    CY.refl.apply(roadMat, 0.95, 'asphalt'); CY.refl.apply(walkMat, 0.4, 'paving');
    W.reflective = scene.children.filter(o => o.material === roadMat || o.material === walkMat); // must not sample their own target
  }
}

// ---------- map dressing ----------
function buildHighway(scene, addMesh) {
  const steel = new THREE.MeshStandardMaterial({ color: C(0xaeb4ba), metalness: 0.85, roughness: 0.4, side: THREE.DoubleSide });
  ENV_MATS.push(steel);
  for (const sg of [-1, 1]) {
    const at = sg * (ROAD_HALF + 1.15);
    for (const [lo, hi] of [[0.5, 0.64], [0.7, 0.84]]) addMesh(ribbon(at, at + 0.0001, lo, hi, 0, 1, 4), steel, { cull: false });
  }
  const o = new THREE.Object3D(), place = (geo, mat, list) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => { o.position.set(p.x, p.y || 0, p.z); o.rotation.set(0, p.a, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.frustumCulled = false; m.castShadow = true; scene.add(m);
  };
  const posts = [], gantries = [];
  for (let s = 0; s < W.L; s += 3.8) for (const sg of [-1, 1]) { const q = posAt(s, sg * (ROAD_HALF + 1.25)); posts.push({ x: q.x, z: q.z, a: Math.atan2(q.tx, q.tz) }); }
  place(new THREE.BoxGeometry(0.09, 0.84, 0.09).translate(0, 0.42, 0), steel, posts);
  const signs = [['NORTH  9', 'Harbor City  4'], ['EXIT 14', 'Coast Road  1'], ['SOUTH  9', 'Frostline Pass  38'], ['EXIT 22', 'Neon District  2']];
  const frame = mergeGeos([new THREE.BoxGeometry(0.35, 7.4, 0.35).translate(-(ROAD_HALF + 1.8), 3.7, 0), new THREE.BoxGeometry(0.35, 7.4, 0.35).translate(ROAD_HALF + 1.8, 3.7, 0), new THREE.BoxGeometry(ROAD_HALF * 2 + 3.9, 0.22, 0.22).translate(0, 7.3, 0), new THREE.BoxGeometry(ROAD_HALF * 2 + 3.9, 0.22, 0.22).translate(0, 6.5, 0)], [C(0x7d848a), C(0x7d848a), C(0x7d848a), C(0x7d848a)]);
  const mats = signs.map(t => new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.22, map: canvasTex(512, 192, (x, w, h) => { x.fillStyle = '#0d6b3f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 7; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 62px sans-serif'; x.fillText(t[0], w / 2, 86); x.font = '44px sans-serif'; x.fillText(t[1], w / 2, 150); }, { repeat: false }) }));
  mats.forEach(m => { m.emissiveMap = m.map; });
  for (let s = 180, k = 0; s < W.L - 100; s += 420, k++) {
    const q = posAt(s, 0), a = Math.atan2(q.tx, q.tz); gantries.push({ x: q.x, z: q.z, a });
    for (const lat of [-3.7, 3.7]) { const p = posAt(s - 0.3, lat), m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.1), mats[(k + (lat > 0 ? 1 : 0)) % mats.length]); m.position.set(p.x, 6.9, p.z); m.rotation.y = a + Math.PI; scene.add(m); }
  }
  place(frame, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.45 }), gantries);
}

function buildFuture(scene, addMesh) {
  const bright = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide });
  const cyan = bright(0.1, 1.7, 2.4), pink = bright(2.2, 0.2, 1.3);
  for (const [sg, m] of [[-1, cyan], [1, pink]]) {
    const at = sg * (ROAD_HALF + 0.35);
    addMesh(ribbon(at - 0.09, at + 0.09, 0.17, 0.17, 0, 1, 4), m, { recv: false, cull: false });
    addMesh(ribbon(sg * (WALK - 0.1), sg * (WALK - 0.1) + 0.0001, 0.2, 0.55, 0, 1, 4), m, { recv: false, cull: false });
  }
  const o = new THREE.Object3D(), ring = new THREE.TorusGeometry(ROAD_HALF + 3.5, 0.14, 8, 40, Math.PI);
  [cyan, pink].forEach((m, k) => {
    const list = []; for (let s = 40 + k * 70; s < W.L - 30; s += 140) list.push(posAt(s, 0));
    const inst = new THREE.InstancedMesh(ring, m, list.length);
    list.forEach((q, i) => { o.position.set(q.x, 0, q.z); o.rotation.set(0, Math.atan2(q.tx, q.tz), 0); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
    inst.frustumCulled = false; scene.add(inst);
  });
  // sky lanes: three heights of flying traffic following the road
  const N = 90, r = localRand(2099);
  const hullMat = new THREE.MeshStandardMaterial({ color: C(0x3a4260), metalness: 0.9, roughness: 0.25 }); ENV_MATS.push(hullMat);
  const hull = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10).scale(1.15, 0.42, 2.6), hullMat, N);
  const jets = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.1, 0.16).translate(0, 0, -2.5), pink, N);
  const belly = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.05, 2.2).translate(0, -0.43, 0), cyan, N);
  const cars = Array.from({ length: N }, (_, i) => ({ s: r() * W.L, lat: (i % 2 ? 1 : -1) * (4 + r() * 16), y: 13 + (i % 3) * 8 + r() * 3, v: (i % 2 ? 1 : -1) * (22 + r() * 30) }));
  [hull, jets, belly].forEach(m => { m.frustumCulled = false; scene.add(m); });
  W.animate = dt => {
    cars.forEach((c, i) => {
      c.s += c.v * dt; const q = posAt(c.s, c.lat), back = c.v < 0 ? Math.PI : 0;
      o.position.set(q.x, c.y + Math.sin(c.s * 0.02 + i) * 0.6, q.z); o.rotation.set(0, Math.atan2(q.tx, q.tz) + back, 0); o.updateMatrix();
      hull.setMatrixAt(i, o.matrix); jets.setMatrixAt(i, o.matrix); belly.setMatrixAt(i, o.matrix);
    });
    hull.instanceMatrix.needsUpdate = jets.instanceMatrix.needsUpdate = belly.instanceMatrix.needsUpdate = true;
  };
  W.animate(0);
}

// manholes, drains, crossings in town; stones and dry tufts on rural verges. Own generator: layout is untouched.
function buildStreetDetail(scene, T, urban) {
  const r = localRand(90210), o = new THREE.Object3D(), id = W.map.id;
  const place = (geo, mat, list) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.a, 0); o.scale.setScalar(p.k || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
  };
  const decal = map => new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: W.map.wet ? 0.3 : 0.8, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const at = (s, lat, y, turn = 0, k = 1) => { const q = posAt(s, lat); return { x: q.x, y, z: q.z, a: Math.atan2(q.tx, q.tz) + turn, k }; };
  if (urban) {
    const covers = [], drains = [], crossings = [];
    for (let s = 33; s < W.L; s += 45 + r() * 40) covers.push(at(s, (r() < 0.5 ? -1 : 1) * (2 + r() * 3.6), 0.008, r() * TAU));
    for (let s = 17; s < W.L; s += 28) for (const sg of [-1, 1]) drains.push(at(s, sg * (ROAD_HALF - 0.25), 0.008));
    for (let s = 140; s < W.L - 60; s += 310) crossings.push(at(s, 0, 0.006));
    place(new THREE.CircleGeometry(0.55, 20).rotateX(-Math.PI / 2), decal(T.manhole), covers).renderOrder = 2;
    place(new THREE.PlaneGeometry(0.42, 0.9).rotateX(-Math.PI / 2), decal(T.drain), drains).renderOrder = 2;
    place(new THREE.PlaneGeometry(ROAD_HALF * 2 - 1, 3.4).rotateX(-Math.PI / 2), decal(T.cross), crossings).renderOrder = 1;
    return;
  }
  const stones = [], tufts = [];
  for (let s = 2; s < W.L; s += 3 + r() * 3) for (const sg of [-1, 1]) {
    if (r() < 0.7) stones.push(at(s + r() * 3, sg * (WALK + 0.3 + r() * r() * 9), 0.08, r() * TAU, 0.35 + r() * r() * 1.5));
    if (r() < 0.65) tufts.push(at(s + r() * 3, sg * (WALK + 0.2 + r() * 8), 0, r() * TAU, 0.55 + r() * 0.9));
  }
  place(new THREE.IcosahedronGeometry(0.3, 0).scale(1.3, 0.65, 1), new THREE.MeshStandardMaterial({ color: C(id === 'desert' ? '#8d6a4e' : '#8b939a'), roughness: 1, flatShading: true }), stones);
  const blades = mergeGeos([0, 1, 2, 3, 4].map(k => new THREE.ConeGeometry(0.05, 0.55, 3, 1, true).translate(0, 0.27, 0).rotateZ((k - 2) * 0.32).rotateY(k * 1.3)));
  place(blades, new THREE.MeshStandardMaterial({ color: C(id === 'desert' ? '#9c8b55' : '#7b765c'), roughness: 1, side: THREE.DoubleSide }), tufts);
}

function makePalm() {
  const parts = [], cols = [];
  const trunk = new THREE.CylinderGeometry(0.14, 0.26, 10, 7, 8); trunk.translate(0, 5, 0);
  const tp = trunk.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setX(i, tp.getX(i) + Math.pow(y / 10, 2) * 1.6); }
  trunk.computeVertexNormals(); parts.push(trunk); cols.push(C(0x7a5d3e));
  for (let f = 0; f < 10; f++) {
    const a = TAU * f / 10 + rnd() * 0.3, len = rng(3.6, 4.6), seg = 6, pos = [], idx = [];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, r = len * t, y = 10.15 + 1.1 * Math.sin(t * 2.1) - 1.9 * t * t * 1.0, wd = 0.75 * Math.sin(Math.PI * Math.pow(t, 0.6)) + 0.02;
      const cx = 1.6 + Math.cos(a) * r, cz = Math.sin(a) * r, px = -Math.sin(a) * wd, pz = Math.cos(a) * wd;
      pos.push(cx + px, y, cz + pz, cx - px, y - 0.15 * wd, cz - pz);
    }
    for (let k = 0; k < seg; k++) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); parts.push(g); cols.push(C(rnd() < 0.5 ? 0x2f6e2c : 0x3d7f30));
  }
  return mergeGeos(parts, cols);
}

function makePine() {
  const parts = [], cols = [];
  const trunk = new THREE.CylinderGeometry(0.22, 0.34, 3, 7).translate(0, 1.5, 0); parts.push(trunk); cols.push(C(0x5a4030));
  const greens = [0x1f4a2c, 0x255833, 0x2c6339, 0x347040];
  for (let k = 0; k < 5; k++) { const r = 3.1 - k * 0.52, c = new THREE.ConeGeometry(r, 3.1, 9).translate(0, 4.2 + k * 1.7, 0); parts.push(c); cols.push(C(greens[k % 4])); const sn = new THREE.ConeGeometry(r * 0.7, 1.2, 9).translate(0, 5.3 + k * 1.7, 0); parts.push(sn); cols.push(C(0xeef4f8)); }
  return mergeGeos(parts, cols);
}
function makeCactus() {
  const parts = [], cols = [], g = C(0x3f7a3c), g2 = C(0x4a8a44);
  parts.push(new THREE.CylinderGeometry(0.4, 0.46, 5, 8).translate(0, 2.5, 0)); cols.push(g);
  parts.push(new THREE.SphereGeometry(0.4, 8, 6).translate(0, 5, 0)); cols.push(g2);
  for (const sg of [-1, 1]) {
    parts.push(new THREE.CylinderGeometry(0.26, 0.26, 1.1, 7).rotateZ(Math.PI / 2).translate(sg * 0.85, 2.4 + (sg > 0 ? 0.4 : 0), 0)); cols.push(g);
    parts.push(new THREE.CylinderGeometry(0.26, 0.26, 1.8, 7).translate(sg * 1.35, 3.2 + (sg > 0 ? 0.4 : 0), 0)); cols.push(g2);
  }
  return mergeGeos(parts, cols);
}

// ---------- time of day ----------
function initTod(idx) { W.tod = todCopy(TODS[idx]); W.todIdx = idx; W.todTarget = null; applyTod(); }
function startTodChange(idx) { W.todIdx = idx; W.todFrom = todCopy(Object.assign({}, W.tod, {})); W.todFromRaw = W.tod; W.todTarget = todCopy(TODS[idx]); W.todT = 0; }
function mixTod(a, b, t) {
  const o = {};
  for (const k in b) { const va = a[k], vb = b[k]; o[k] = (typeof vb === 'number') ? lerp(va, vb, t) : (vb && vb.isColor ? va.clone().lerp(vb, t) : vb); }
  return o;
}
function updateTod(dt) {
  if (!W.todTarget) return false;
  W.todT = Math.min(1, W.todT + dt / 2.2);
  const t = sstep(0, 1, W.todT);
  const src = W.todSrc || (W.todSrc = W.tod);
  W.tod = mixTod(src, W.todTarget, t); applyTod();
  if (W.todT >= 1) { W.tod = W.todTarget; W.todSrc = null; W.todTarget = null; applyTod(); return true; }
  return false;
}
function applyTod() {
  const t = W.tod, u = W.sky.mat.uniforms;
  u.uTop.value.copy(t.top); u.uMid.value.copy(t.mid); u.uHor.value.copy(t.fog); u.uSun.value.copy(t.sun); u.uNight.value = t.night;
  const ce = Math.cos(Math.asin(clamp(t.el, -1, 1)) ), dir = V3(Math.sin(t.az) * ce, t.el, Math.cos(t.az) * ce).normalize();
  W.sunDir = dir; u.uSunDir.value.copy(dir);
  W.sun.color.copy(t.sun); W.sun.intensity = t.sunI; W.hemi.color.copy(t.hemiS); W.hemi.groundColor.copy(t.hemiG); W.hemi.intensity = t.hemiI;
  W.scene.fog.color.copy(t.fog); W.scene.fog.density = t.fogD;
  W.bMat.emissiveIntensity = t.win; W.shopMat.emissiveIntensity = t.win * 0.75; W.poolMat.opacity = t.lamp * 0.8; W.glowMat.uniforms.uInt.value = 0.15 + t.lamp * 1.3;
  W.night = t.night; W.renderer.toneMappingExposure = t.exp;
  if (W.waterMat) W.waterMat.color.copy(t.hor).multiplyScalar(0.12).add(C(0x04202e));
  if (W.hills) W.hills.material.color.copy(t.fog).multiplyScalar(0.4).add(C(0x10141c)).lerp(C(W.map.hill), 0.35).multiplyScalar(0.55 + 0.45 * (1 - t.night));
}
function regenEnv() {
  const sc = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), W.sky.mat); m.scale.setScalar(50); sc.add(m);
  (W.envExtras || []).forEach(o => sc.add(o));
  const pm = new THREE.PMREMGenerator(W.renderer); const rt = (W.map.canyon && CY.envRT) || pm.fromScene(sc, 0.02); pm.dispose();
  if (W.envRT && W.envRT !== rt) W.envRT.dispose();
  W.envRT = rt; W.scene.environment = rt.texture;
  ENV_MATS.forEach(mt => { mt.envMap = rt.texture; mt.needsUpdate = true; });
  W.bMat.envMap = rt.texture; W.shopMat.envMap = rt.texture; W.waterMat.envMap = rt.texture; W.waterMat.needsUpdate = true;
}
