'use strict';
// ---------- route select: the full-screen map picker ----------
// Picking never loads anything: it only sets pendingRoute, and RACE (main.js) loads that map.
// Card pictures live in route-thumbs.js, fetched the first time the screen opens.

let pendingRoute = null; // a route picked in the menu and not yet loaded

// what each map is known for, matching what its builder actually puts on the road
const ROUTE_SIGHTS = {
  rio: ['Christ the Redeemer', 'Sugarloaf', 'Lapa Arches', 'Copacabana beach'],
  tokyo: ['Tokyo Tower', 'Shibuya scramble', 'Kabukicho gate', 'Stacked expressways'],
  nyc: ['Times Square', 'Empire State', 'Chrysler Building', 'Brooklyn Bridge'],
  sf: ['Golden Gate Bridge', 'Transamerica Pyramid', 'Painted Ladies', 'Marin Headlands'],
  miami: ['Art Deco hotels', 'South Beach', 'Bay causeway', 'Lifeguard towers'],
  london: ['Big Ben', 'London Eye', 'Tower Bridge', 'The Shard'],
  paris: ['Drive through the Arc', 'Eiffel Tower', 'Louvre pyramid'],
  dubai: ['Burj Khalifa', 'Burj Al Arab', 'Dubai Frame', 'Beach road'],
  hongkong: ['Harbour junks', 'IFC tower', 'Bank of China', 'Victoria Peak'],
  sydney: ['Opera House', 'Harbour Bridge', 'Harbour boats'],
  canyon: ['Short, tight loop', 'Neon shopfronts', 'Standing water'],
};

const ROUTE_REGION = {
  rio: 'AMERICAS', tokyo: 'ASIA-PACIFIC', nyc: 'AMERICAS', sf: 'AMERICAS',
  miami: 'AMERICAS', london: 'EUROPE', paris: 'EUROPE', dubai: 'MIDDLE EAST',
  hongkong: 'ASIA-PACIFIC', sydney: 'ASIA-PACIFIC', canyon: 'SPECIAL',
};

const ROUTE_CSS = `
.opts .track.route-launch{display:block;padding:0;overflow:hidden}
#routeOpen{display:block;width:100%;padding:0;text-align:left;color:#fff;font:inherit;letter-spacing:inherit}
#routeOpen i{display:block;aspect-ratio:16/8;background:var(--art) center/cover}
#routeOpen span{display:block;padding:8px 12px 10px}
#routeOpen strong{display:block;margin-top:3px;font-size:14px;letter-spacing:.02em}

#routePicker{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;overflow:hidden;color:#f6f4ff;
  padding:max(16px,env(safe-area-inset-top)) max(24px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(24px,env(safe-area-inset-left));
  background:
    radial-gradient(ellipse 70% 55% at 85% -5%,rgba(79,230,255,.16),transparent 70%),
    radial-gradient(ellipse 60% 55% at 0% 105%,rgba(255,47,109,.2),transparent 70%),
    repeating-linear-gradient(0deg,transparent 0 39px,rgba(120,150,255,.055) 39px 40px),
    repeating-linear-gradient(90deg,transparent 0 39px,rgba(120,150,255,.055) 39px 40px),#070914}
#routePicker[open]{display:grid;grid-template-columns:minmax(0,34fr) minmax(0,66fr);grid-template-rows:auto minmax(0,1fr);gap:14px 18px;animation:rp-in .18s ease-out}
@keyframes rp-in{from{opacity:0;transform:scale(1.015)}to{opacity:1;transform:none}}
#routePicker::backdrop{background:#070914}
#routePicker header{grid-column:1/-1;display:flex;align-items:center;gap:16px;border-bottom:1px solid rgba(79,230,255,.28);padding-bottom:10px}
#routePicker h2{font-size:24px;font-weight:900;font-style:italic;letter-spacing:.2em;line-height:1}
#routePicker h2::before{content:"";display:inline-block;width:22px;height:14px;margin-right:12px;background:linear-gradient(100deg,#ff2f6d,#ffb02e);transform:skewX(-24deg)}
#routePicker header p{margin-left:auto;font-size:10px;letter-spacing:.26em;color:rgba(246,244,255,.55)}
#routePickerClose,#routeRandom{padding:8px 16px;border:1px solid rgba(255,255,255,.22);border-radius:6px;font-size:11px;font-weight:800;letter-spacing:.22em;transition:border-color .12s,background .12s}
#routeRandom{background:rgba(79,230,255,.1);border-color:rgba(79,230,255,.35);color:#bff4ff}
#routePickerClose:hover,#routeRandom:hover{border-color:#4fe6ff;background:rgba(79,230,255,.18)}

.rp-hero{display:flex;flex-direction:column;min-height:0;border:1px solid rgba(79,230,255,.3);background:linear-gradient(180deg,rgba(18,22,46,.95),rgba(9,10,24,.95));
  clip-path:polygon(0 0,calc(100% - 22px) 0,100% 22px,100% 100%,22px 100%,0 calc(100% - 22px))}
.rp-shot{position:relative;flex:1 1 38%;min-height:90px;background:var(--art) center/cover}
.rp-shot::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,12,24,.15),transparent 38%,rgba(14,17,36,.97))}
.rp-region{position:absolute;left:16px;top:12px;z-index:1;padding:3px 9px;border-radius:4px;font-size:9px;font-weight:800;letter-spacing:.22em;background:rgba(7,9,20,.78);border:1px solid rgba(255,255,255,.2);color:#ffdda0}
.rp-info{display:flex;flex-direction:column;gap:9px;padding:0 20px 18px;margin-top:-28px;position:relative}
.rp-info h3{font-size:clamp(22px,2.9vw,40px);font-weight:900;font-style:italic;line-height:1;text-transform:uppercase;text-shadow:0 2px 16px #000}
.rp-blurb{font-size:13.5px;line-height:1.4;color:rgba(246,244,255,.82)}
.rp-chips{display:flex;flex-wrap:wrap;gap:6px}
.rp-chips span{padding:4px 9px;border-radius:4px;font-size:10px;font-weight:800;letter-spacing:.15em;text-transform:uppercase;background:rgba(79,230,255,.13);border:1px solid rgba(79,230,255,.34);color:#bff4ff}
.rp-chips span:nth-child(2){background:rgba(255,176,46,.13);border-color:rgba(255,176,46,.4);color:#ffdda0}
.rp-chips span:nth-child(4){background:rgba(255,47,109,.13);border-color:rgba(255,47,109,.38);color:#ffb3c8}
.rp-label{font-size:9px;font-weight:800;letter-spacing:.34em;color:#ffb02e}
.rp-sights{display:grid;grid-template-columns:1fr 1fr;gap:5px 12px;list-style:none;font-size:12px;line-height:1.25}
.rp-sights li::before{content:"";display:inline-block;width:6px;height:6px;margin-right:7px;background:#ff2f6d;transform:rotate(45deg)}
.rp-meta{display:flex;align-items:center;gap:14px;padding:8px 10px;border-radius:8px;background:rgba(5,8,20,.55);border:1px solid rgba(79,230,255,.18)}
.rp-meta canvas{width:136px;height:68px;flex:none}
.rp-meta p{font-size:9.5px;letter-spacing:.18em;line-height:1.65;color:rgba(246,244,255,.6)}
.rp-meta b{color:#fff;letter-spacing:.04em;font-size:12.5px}
.rp-actions{display:grid;grid-template-columns:1fr auto;gap:8px}
.rp-go{padding:12px 14px;border-radius:8px;font-size:14px;font-weight:900;font-style:italic;letter-spacing:.2em;color:#1a0710;background:linear-gradient(100deg,#ff2f6d,#ffb02e)}
.rp-drive{padding:12px 16px;border-radius:8px;font-size:13px;font-weight:900;font-style:italic;letter-spacing:.18em;color:#05131a;background:linear-gradient(100deg,#4fe6ff,#9af6ff)}
.rp-go:hover,.rp-drive:hover{filter:brightness(1.12)}

.rp-side{display:flex;flex-direction:column;gap:10px;min-height:0}
.rp-filters{display:flex;gap:6px;flex-wrap:wrap}.rp-filters button{padding:6px 12px;border-radius:20px;font-size:10px;font-weight:800;letter-spacing:.16em;background:rgba(255,255,255,.07);transition:background .12s,color .12s}.rp-filters button:hover{background:rgba(255,255,255,.14)}.rp-filters button.on{background:#f6f4ff;color:#100a18}.rp-filters button i{font-style:normal;opacity:.65;margin-left:5px}
.rp-card[hidden]{display:none}.rp-none{grid-column:1/-1;padding:30px 0;text-align:center;color:rgba(246,244,255,.6)}.rp-card u{position:absolute;right:8px;top:28px;padding:2px 6px;border-radius:3px;background:rgba(7,9,20,.72);z-index:1;text-decoration:none;font-size:9px;font-weight:800;letter-spacing:.12em;color:#7dffb0}
.rp-grid{flex:1;align-content:start;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(118px,calc((100% - 30px)/4));gap:10px;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:3px;scrollbar-width:none}
.rp-card{position:relative;overflow:hidden;min-width:0;text-align:left;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:var(--art) center/cover;color:#fff;transition:border-color .12s,box-shadow .12s,transform .12s}
.rp-card::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,6,16,.2),transparent 36%,rgba(5,6,16,.94))}
.rp-card .rp-name{position:absolute;left:11px;right:8px;bottom:8px;z-index:1;text-shadow:0 1px 6px #000}
.rp-card b{display:block;font-size:16px;font-weight:900;font-style:italic;text-transform:uppercase;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rp-card small{display:block;font-size:11px;color:rgba(246,244,255,.8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rp-card em{position:absolute;left:8px;top:8px;z-index:1;padding:3px 7px;border-radius:3px;font-size:9px;font-style:normal;font-weight:800;letter-spacing:.14em;text-transform:uppercase;background:rgba(7,9,20,.82);border:1px solid rgba(255,255,255,.12)}
.rp-card .rp-dist{position:absolute;right:8px;top:8px;z-index:1;padding:2px 6px;border-radius:3px;font-size:9px;font-weight:700;letter-spacing:.08em;background:rgba(7,9,20,.72);color:#bfefff}
.rp-card[aria-current]::before{content:"SELECTED";position:absolute;right:8px;top:8px;z-index:2;padding:3px 7px;border-radius:3px;font-size:9px;font-weight:900;letter-spacing:.16em;color:#1a0710;background:linear-gradient(100deg,#ff2f6d,#ffb02e)}
.rp-card[aria-current] .rp-dist{top:28px}
.rp-card[aria-current] u{top:48px}
.rp-card.hl{border-color:#4fe6ff;box-shadow:0 0 0 2px #4fe6ff,0 0 22px rgba(79,230,255,.45) inset;transform:translateY(-1px)}
.rp-card.hl::after{background:linear-gradient(180deg,transparent 45%,rgba(5,6,16,.9))}
#routePicker .rp-card:focus-visible{outline:0}

@media (max-width:1000px),(max-height:600px){
  #routePicker{padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
  #routePicker[open]{grid-template-columns:minmax(0,31fr) minmax(0,69fr);gap:8px 10px}
  #routePicker header{padding-bottom:6px;gap:8px}
  #routePicker h2{font-size:16px}
  #routePicker header p{display:none}
  #routeRandom{margin-left:auto;padding:7px 10px;font-size:10px}
  #routePickerClose{padding:7px 12px;font-size:10px}
  .rp-info{gap:6px;padding:0 11px 10px;margin-top:-18px}
  .rp-info h3{font-size:19px}
  .rp-blurb{font-size:11px;line-height:1.3}
  .rp-chips span{font-size:8.5px;padding:3px 6px;letter-spacing:.1em}
  .rp-label,.rp-meta,.rp-region{display:none}
  .rp-sights{font-size:10px;gap:3px 8px}
  .rp-sights li::before{width:4px;height:4px;margin-right:5px}
  .rp-actions{grid-template-columns:1fr}
  .rp-go,.rp-drive{padding:9px;font-size:12px}
  .rp-filters{gap:4px}.rp-filters button{padding:5px 8px;font-size:9px;letter-spacing:.08em}
  .rp-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(84px,calc((100% - 12px)/3));gap:6px}
  .rp-card .rp-name{left:7px;right:5px;bottom:5px}
  .rp-card b{font-size:11.5px;white-space:normal;line-height:1.1}
  .rp-card small,.rp-card u,.rp-card .rp-dist{display:none}
  .rp-card em{left:5px;top:5px;font-size:7.5px;padding:2px 4px;letter-spacing:.06em}
  .rp-card[aria-current]::before{content:"✓";right:5px;top:5px}
}
@media (max-height:640px){#menu .sub{display:none}.opts{z-index:3}.opts .track.route-launch{order:-1}#routeOpen i{display:none}#routeOpen span{padding:6px 10px;letter-spacing:.18em}#routeOpen strong{letter-spacing:.02em;font-size:13px}}
@media (pointer:coarse){#routeRandom,#routePickerClose,.rp-go,.rp-drive{min-height:40px}.rp-filters button{min-height:34px}}
@media (max-width:600px) and (orientation:portrait){
  #routeOpen i{display:none}#routeOpen span{padding:8px 10px;letter-spacing:.18em}#routeOpen strong{letter-spacing:.02em;font-size:13px}
  #routePicker[open]{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr);gap:8px}
  .rp-hero{display:grid;grid-template-columns:minmax(0,38fr) minmax(0,62fr);clip-path:none;border-radius:10px}
  .rp-shot{min-height:0}
  .rp-info{margin-top:0;padding:10px}
  .rp-blurb,.rp-sights{display:none}
  .rp-actions{grid-template-columns:minmax(0,1fr)}
  .rp-filters{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.rp-filters button{flex:none}
  .rp-grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:108px}
  .rp-card b{font-size:13px}
}
`;

addEventListener('DOMContentLoaded', () => {
  const track = document.getElementById('maps')?.closest('.track');
  if (!track) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const style = el('style'); style.textContent = ROUTE_CSS; document.head.append(style);

  // time, weather and curvature profile come directly from the map's geometry
  const facts = MAPS.map(m => {
    const t = TODS[m.tod] || TODS[0];
    const weather = t.rain > 0.45 ? 'Downpour' : t.rain > 0 ? 'Rain' : t.fogD >= 0.003 ? 'Thick haze' : 'Dry';
    const points = [];
    for (let i = 0; i < 96; i++) { const a = i / 96 * TAU, r = m.shape(a); points.push([Math.cos(a) * r[0], Math.sin(a) * r[1]]); }
    let length = 0;
    const curv = [];
    for (let i = 0; i < points.length; i++) {
      const p0 = points[(i + points.length - 1) % points.length], p1 = points[i], p2 = points[(i + 1) % points.length];
      const v1x = p1[0] - p0[0], v1y = p1[1] - p0[1], v2x = p2[0] - p1[0], v2y = p2[1] - p1[1];
      const l1 = Math.hypot(v1x, v1y) || 1, l2 = Math.hypot(v2x, v2y) || 1;
      length += l2;
      const dot = clamp((v1x * v2x + v1y * v2y) / (l1 * l2), -1, 1);
      curv.push(Math.acos(dot));
    }
    const maxCurv = Math.max(...curv), avgCurv = curv.reduce((a, b) => a + b, 0) / curv.length;
    const profile = avgCurv > 0.095 || maxCurv > 0.34 ? 'Technical' : avgCurv > 0.072 ? 'Balanced' : 'High-speed';
    const estSec = Math.round(length / (profile === 'High-speed' ? 76 : profile === 'Balanced' ? 66 : 56));
    return { time: t.name, weather, points, curv, maxCurv, length, profile, estSec, region: ROUTE_REGION[m.id] || 'WORLD' };
  });

  const picker = el('dialog');
  picker.id = 'routePicker';
  picker.setAttribute('aria-labelledby', 'routePickerTitle');
  picker.innerHTML = `<header><h2 id="routePickerTitle">SELECT ROUTE</h2><p>ARROWS TO BROWSE · ENTER TO PICK · ESC TO GO BACK</p><button id="routeRandom" type="button">RANDOM</button><button id="routePickerClose" type="button">CLOSE</button></header>
    <section class="rp-hero" aria-live="polite"><div class="rp-shot"><span class="rp-region"></span></div><div class="rp-info"><h3></h3><p class="rp-blurb"></p><div class="rp-chips"><span></span><span></span><span></span><span></span></div>
    <div class="rp-label">ON THE ROAD</div><ul class="rp-sights"></ul><div class="rp-meta"><canvas width="272" height="136" aria-hidden="true"></canvas><p></p></div><div class="rp-actions"><button class="rp-go" type="button"></button><button class="rp-drive" type="button">DRIVE NOW</button></div></div></section>
    <div class="rp-side"><nav class="rp-filters"></nav><div class="rp-grid"></div></div>`;
  const $p = s => picker.querySelector(s);
  const shot = $p('.rp-shot'), regionBadge = $p('.rp-region'), title = $p('h3'), blurb = $p('.rp-blurb'), chips = picker.querySelectorAll('.rp-chips span'),
    sights = $p('.rp-sights'), outline = $p('canvas').getContext('2d'), meta = $p('.rp-meta p'), go = $p('.rp-go'), driveNow = $p('.rp-drive'), grid = $p('.rp-grid');

  const launch = el('button');
  launch.id = 'routeOpen'; launch.type = 'button';
  launch.setAttribute('aria-haspopup', 'dialog');
  const launchArt = el('i'), launchText = el('span', '', 'CHANGE ROUTE'), launchName = el('strong');
  launchText.append(launchName); launch.append(launchArt, launchText);

  let chosen = MAP_IDX, shown = MAP_IDX, touchPreview = false, thumbsAsked = false, orbitRaf = 0, orbitT = 0;
  const miles = () => typeof units !== 'undefined' && units;
  const distance = m => miles() ? (m / 1609.34).toFixed(1) + ' mi' : (m / 1000).toFixed(1) + ' km';
  const fmtTime = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  // best distance on this map, over every traffic level
  const bestRun = id => {
    try { return Object.entries(JSON.parse(localStorage.getItem('visceralRuns')) || {}).reduce((b, [k, v]) => k.startsWith(id + ':') ? Math.max(b, +v || 0) : b, 0); }
    catch { return 0; }
  };

  const outlineCache = new Map();
  function getStaticOutline(f) {
    let c = outlineCache.get(f);
    if (c) return c;
    c = document.createElement('canvas'); c.width = 272; c.height = 136;
    const ctx = c.getContext('2d'), points = f.points, cw = 272, ch = 136;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const [x, y] of points) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const k = Math.min((cw - 32) / (maxX - minX), (ch - 28) / (maxY - minY));
    const px = p => cw / 2 + (p[0] - (minX + maxX) / 2) * k, py = p => ch / 2 + (p[1] - (minY + maxY) / 2) * k;
    f._px = points.map(px); f._py = points.map(py);
    ctx.strokeStyle = 'rgba(79,230,255,.08)'; ctx.lineWidth = 1;
    for (let gx = 34; gx < cw; gx += 34) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, ch); ctx.stroke(); }
    for (let gy = 34; gy < ch; gy += 34) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(cw, gy); ctx.stroke(); }
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) i ? ctx.lineTo(f._px[i], f._py[i]) : ctx.moveTo(f._px[i], f._py[i]);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(79,230,255,.18)'; ctx.lineWidth = 11; ctx.stroke();
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < points.length; i++) {
      const ni = (i + 1) % points.length;
      const heat = clamp((f.curv[i] - 0.045) / Math.max(0.08, f.maxCurv - 0.045), 0, 1);
      ctx.strokeStyle = heat > 0.62 ? '#ff2f6d' : heat > 0.32 ? '#ffb02e' : '#4fe6ff';
      ctx.beginPath(); ctx.moveTo(f._px[i], f._py[i]); ctx.lineTo(f._px[ni], f._py[ni]); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f._px[0], f._py[0], 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#090a18'; ctx.beginPath(); ctx.arc(f._px[0], f._py[0], 2.5, 0, TAU); ctx.fill();
    outlineCache.set(f, c);
    return c;
  }
  function drawOutline(f, phase = 0) {
    const base = getStaticOutline(f);
    outline.clearRect(0, 0, 272, 136);
    outline.drawImage(base, 0, 0);
    const idx = Math.floor(phase * f.points.length) % f.points.length;
    const x = f._px[idx], y = f._py[idx];
    outline.fillStyle = 'rgba(255,176,46,.35)'; outline.beginPath(); outline.arc(x, y, 9, 0, TAU); outline.fill();
    outline.fillStyle = '#ffb02e'; outline.beginPath(); outline.arc(x, y, 4.5, 0, TAU); outline.fill();
  }
  function tickOrbit() {
    if (!picker.open) { orbitRaf = 0; return; }
    orbitT = (orbitT + 0.0045) % 1;
    drawOutline(facts[shown], orbitT);
    orbitRaf = requestAnimationFrame(tickOrbit);
  }

  const thumb = i => window.ROUTE_THUMBS?.[MAPS[i].id];
  const paintArt = (node, i) => { node.style.setProperty('--art', MAPS[i].art); node.style.backgroundImage = thumb(i) ? `url(${thumb(i)})` : ''; };

  const cards = MAPS.map((m, i) => {
    const card = el('button', 'rp-card');
    card.type = 'button';
    card.dataset.map = m.id;
    const f = facts[i], text = el('span', 'rp-name');
    text.append(el('b', '', m.name), el('small', '', m.blurb));
    const badge = f.weather === 'Dry' || f.time.includes(f.weather) ? f.time : f.time + ' · ' + f.weather;
    card.append(el('em', '', badge), el('span', 'rp-dist', distance(f.length)), text);
    paintArt(card, i);
    card.addEventListener('pointerdown', e => { touchPreview = e.pointerType === 'touch' && i !== shown; });
    // focus follows the mouse, so Enter always picks the map that is previewed
    // a short rest, so crossing other cards on the way to DRIVE NOW does not change the route
    let rest = 0;
    card.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && i !== shown && !rest) rest = setTimeout(() => { rest = 0; card.focus({ preventScroll: true }); }, 130); });
    card.addEventListener('pointerleave', () => { clearTimeout(rest); rest = 0; });
    card.addEventListener('focus', () => show(i));
    // a first tap on a touch screen previews the map; a second tap (or the button) picks it
    card.addEventListener('click', e => { const preview = touchPreview && e.detail > 0; touchPreview = false; if (preview) show(i); else pick(i); });
    grid.append(card);
    return card;
  });
  cards[chosen].setAttribute('aria-current', 'true');
  const FILTERS = [['ALL ROUTES', () => true], ['NIGHT', f => (TODS.find(t => t.name === f.time) || {}).night >= 0.5], ['DAY & DUSK', f => (TODS.find(t => t.name === f.time) || {}).night < 0.5], ['WET', f => f.weather === 'Rain' || f.weather === 'Downpour'], ['NEVER DRIVEN', (f, i) => !bestRun(MAPS[i].id)]];
  const filters = $p('.rp-filters');
  const none = el('p', 'rp-none', 'You have driven every route.');
  none.hidden = true; grid.append(none);
  const filterButtons = FILTERS.map(([label, test], k) => {
    const b = el('button', k ? '' : 'on', label);
    b.append(el('i'));
    b.type = 'button';
    b.onclick = () => {
      filterButtons.forEach(c => c.classList.toggle('on', c === b));
      cards.forEach((c, i) => { c.hidden = !test(facts[i], i); });
      const first = cards.findIndex(c => !c.hidden);
      none.hidden = first >= 0;
      if (first >= 0 && cards[shown].hidden) { show(first); cards[first].focus(); cards[first].scrollIntoView({ block: 'nearest' }); }
    };
    filters.append(b);
    return b;
  });
  // best runs change while the page is open, so the chips and counts are redrawn on every visit
  function refreshRuns() {
    cards.forEach((card, i) => {
      const best = bestRun(MAPS[i].id);
      card.querySelector('u')?.remove();
      if (best) card.append(el('u', '', 'BEST ' + distance(best)));
      card.querySelector('.rp-dist').textContent = distance(facts[i].length);
    });
    FILTERS.forEach(([, test], k) => { filterButtons[k].querySelector('i').textContent = `(${facts.filter(test).length})`; });
  }
  const visible = () => cards.map((c, i) => i).filter(i => !cards[i].hidden);

  function show(i) {
    cards[shown].classList.remove('hl');
    shown = i;
    cards[i].classList.add('hl');
    const m = MAPS[i], f = facts[i], best = bestRun(m.id);
    paintArt(shot, i);
    regionBadge.textContent = f.region;
    title.textContent = m.name;
    blurb.textContent = m.blurb;
    chips[0].textContent = f.time; chips[1].textContent = f.weather; chips[2].textContent = distance(f.length) + ' lap'; chips[3].textContent = f.profile;
    sights.replaceChildren(...(ROUTE_SIGHTS[m.id] || []).map(s => el('li', '', s)));
    drawOutline(f, orbitT);
    const turns = f.curv.filter(v => v > 0.085).length;
    meta.replaceChildren('YOUR BEST RUN', el('br'), el('b', '', best ? distance(best) : 'Not driven yet'), el('br'), 'EST. LAP ', el('b', '', fmtTime(f.estSec)), '  ·  ', 'CORNERS ', el('b', '', String(turns)));
    go.textContent = i === chosen ? 'KEEP THIS ROUTE' : 'PICK THIS ROUTE';
  }

  function paintLaunch() {
    paintArt(launchArt, chosen);
    launchName.textContent = MAPS[chosen].name;
  }

  // Picking is instant: the menu is a studio, so the new route only has to load when RACE is pressed.
  function pick(i, launchRace = false) {
    cards[chosen].removeAttribute('aria-current');
    chosen = i;
    cards[i].setAttribute('aria-current', 'true');
    pendingRoute = MAPS[i].id;
    try { localStorage.setItem('visceralMap', pendingRoute); } catch {}
    if (typeof loadingFor === 'function') loadingFor(pendingRoute);
    paintLaunch();
    document.querySelector('.sub').textContent = MAPS[i].name.toUpperCase();
    picker.close();
    if (launchRace && typeof raceSelectedCar === 'function') raceSelectedCar();
  }

  function loadThumbs() {
    if (thumbsAsked) return;
    thumbsAsked = true;
    const script = el('script');
    script.src = 'route-thumbs.js';
    script.onload = () => { cards.forEach(paintArt); paintArt(shot, shown); paintLaunch(); };
    script.onerror = () => { thumbsAsked = false; script.remove(); }; // gradients stand in; try again next time
    document.head.append(script);
  }

  function open() {
    loadThumbs();
    refreshRuns();
    // a filter left on from the last visit must not hide the current route
    const on = filterButtons.findIndex(b => b.classList.contains('on'));
    filterButtons[FILTERS[on][1](facts[chosen], chosen) ? on : 0].click();
    picker.showModal();
    show(chosen);
    cards[chosen].focus();
    if (!orbitRaf) orbitRaf = requestAnimationFrame(tickOrbit);
  }

  launch.addEventListener('click', open);
  $p('#routePickerClose').addEventListener('click', () => picker.close());
  $p('#routeRandom').addEventListener('click', () => {
    const list = visible();
    const pool = list.length > 1 ? list.filter(i => i !== shown) : list;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next != null) { show(next); cards[next].focus(); cards[next].scrollIntoView({ block: 'nearest' }); }
  });
  go.addEventListener('click', () => pick(shown));
  driveNow.addEventListener('click', () => pick(shown, true));
  // hand the keyboard back to the garage, so Enter races and arrows change cars
  picker.addEventListener('close', () => { if (orbitRaf) { cancelAnimationFrame(orbitRaf); orbitRaf = 0; } setTimeout(() => document.activeElement?.blur(), 0); });
  // Keep the garage's keyboard shortcuts from handling input inside the dialog.
  picker.addEventListener('keyup', e => e.stopPropagation());
  picker.addEventListener('keydown', e => {
    e.stopPropagation();
    const step = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: -2, KeyW: -2, ArrowDown: 2, KeyS: 2 }[e.code];
    if (!step) return;
    e.preventDefault();
    const list = visible();
    if (!list.length) return;
    let at = list.indexOf(shown);
    if (Math.abs(step) === 1) at = (at + step + list.length) % list.length;
    else {
      const columns = list.filter(i => cards[i].offsetTop === cards[list[0]].offsetTop).length || 1;
      const to = at + (step > 0 ? columns : -columns);
      // the last row is short: going down from above the gap lands on the last map
      if (to >= 0 && to < list.length) at = to;
      else if (step > 0 && Math.floor(at / columns) < Math.floor((list.length - 1) / columns)) at = list.length - 1;
    }
    const next = list[Math.max(0, at)];
    cards[next].focus();
    cards[next].scrollIntoView({ block: 'nearest' });
    show(next);
  });
  launch.addEventListener('keydown', e => e.stopPropagation());

  paintLaunch();
  // fetch the pictures once the menu has settled, so the tile and the picker are never blank
  setTimeout(() => (window.requestIdleCallback || setTimeout)(loadThumbs), 1500);
  track.classList.add('route-launch');
  track.replaceChildren(launch);
  document.body.append(picker);
});
