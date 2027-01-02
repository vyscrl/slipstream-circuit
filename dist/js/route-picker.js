'use strict';
// ---------- route select: the full-screen map picker ----------
// Picking never loads anything: it only sets pendingRoute, and RACE (main.js) loads that map.
// Card pictures live in route-thumbs.js, fetched the first time the screen opens.

let pendingRoute = null; // a route picked in the menu and not yet loaded

// what each map is known for, matching what its builder actually puts on the road
const ROUTE_SIGHTS = {
  passosera: ['Golden forest mist', 'W-beam mountain guardrails', 'Stone rock-shelter galleries', 'Alpine ridges'],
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
  passosera: 'EUROPE', rio: 'AMERICAS', tokyo: 'ASIA-PACIFIC', nyc: 'AMERICAS', sf: 'AMERICAS',
  miami: 'AMERICAS', london: 'EUROPE', paris: 'EUROPE', dubai: 'MIDDLE EAST',
  hongkong: 'ASIA-PACIFIC', sydney: 'ASIA-PACIFIC', canyon: 'SPECIAL',
};

const ROUTE_CSS = `
.opts .track.route-launch{display:block;padding:0;overflow:hidden;border-radius:10px}
#routeOpen{display:block;width:100%;padding:0;text-align:left;color:#f8f7f4;font:inherit;letter-spacing:inherit}
#routeOpen i{display:block;aspect-ratio:16/8.5;background:var(--art) center/cover}
#routeOpen span{display:block;padding:8px 12px 10px;background:rgba(10,12,16,.9)}
#routeOpen strong{display:block;margin-top:2px;font-size:13.5px;font-weight:700;letter-spacing:.02em;color:#fff}

#routePicker{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;overflow:hidden;color:#f8f7f4;
  padding:max(18px,env(safe-area-inset-top)) max(26px,env(safe-area-inset-right)) max(18px,env(safe-area-inset-bottom)) max(26px,env(safe-area-inset-left));
  background:radial-gradient(ellipse 80% 55% at 50% -10%,rgba(240,179,94,.09),transparent 65%),radial-gradient(ellipse 70% 55% at 10% 110%,rgba(120,145,180,.07),transparent 65%),#08090d}
#routePicker[open]{display:grid;grid-template-columns:minmax(0,33fr) minmax(0,67fr);grid-template-rows:auto minmax(0,1fr);gap:16px 20px;animation:rp-in .2s ease-out}
@keyframes rp-in{from{opacity:0;transform:scale(1.01)}to{opacity:1;transform:none}}
#routePicker::backdrop{background:#08090d}
#routePicker header{grid-column:1/-1;display:flex;align-items:center;gap:14px;border-bottom:1px solid rgba(255,255,255,.1);padding-bottom:12px}
#routePicker h2{font-size:20px;font-weight:800;font-style:italic;letter-spacing:.26em;line-height:1;color:#f8f7f4}
#routePicker h2::before{content:"";display:inline-block;width:4px;height:18px;margin-right:12px;vertical-align:-3px;border-radius:2px;background:#f0b35e}
#routePicker header p{margin-left:auto;font-size:10px;letter-spacing:.24em;color:rgba(248,247,244,.5);text-transform:uppercase}
#routePickerClose,#routeRandom{padding:7px 15px;border:1px solid rgba(255,255,255,.16);border-radius:7px;font-size:10.5px;font-weight:700;letter-spacing:.2em;color:#f8f7f4;transition:border-color .14s,background .14s}
#routeRandom{background:rgba(240,179,94,.12);border-color:rgba(240,179,94,.38);color:#f7d08a}
#routePickerClose:hover,#routeRandom:hover{border-color:#f0b35e;background:rgba(240,179,94,.2)}

.rp-hero{display:flex;flex-direction:column;min-height:0;border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,.12);background:linear-gradient(180deg,#12141b,#0c0e14)}
.rp-shot{position:relative;flex:1 1 42%;min-height:120px;background:var(--art) center/cover}
.rp-shot::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,9,13,.15),transparent 36%,#0f1118 98%)}
.rp-region{position:absolute;left:14px;top:14px;z-index:1;padding:3px 9px;border-radius:99px;font-size:9px;font-weight:700;letter-spacing:.22em;background:rgba(8,9,13,.76);border:1px solid rgba(255,255,255,.18);color:#f7d08a}
.rp-info{display:flex;flex-direction:column;gap:9px;padding:0 20px 20px;margin-top:-26px;position:relative}
.rp-info h3{font-size:clamp(24px,2.8vw,38px);font-weight:800;font-style:italic;line-height:1;text-transform:uppercase;letter-spacing:.01em;text-shadow:0 2px 18px rgba(0,0,0,.85)}
.rp-blurb{font-size:13px;line-height:1.45;color:rgba(248,247,244,.78)}
.rp-chips{display:flex;flex-wrap:wrap;gap:6px}
.rp-chips span{padding:4px 9px;border-radius:99px;font-size:9.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);color:#f8f7f4}
.rp-chips span:nth-child(1){background:rgba(240,179,94,.16);border-color:rgba(240,179,94,.42);color:#f7d08a}
.rp-label{font-size:9px;font-weight:700;letter-spacing:.32em;color:rgba(248,247,244,.5);text-transform:uppercase;margin-top:2px}
.rp-sights{display:grid;grid-template-columns:1fr 1fr;gap:5px 12px;list-style:none;font-size:12px;line-height:1.3;color:rgba(248,247,244,.86)}
.rp-sights li::before{content:"";display:inline-block;width:5px;height:5px;margin-right:8px;vertical-align:1px;border-radius:50%;background:#f0b35e}
.rp-meta{display:flex;align-items:center;gap:14px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09)}
.rp-meta canvas{width:128px;height:64px;flex:none}
.rp-meta p{font-size:9.5px;letter-spacing:.18em;line-height:1.7;color:rgba(248,247,244,.58)}
.rp-meta b{color:#fff;letter-spacing:.04em;font-size:12.5px}
.rp-actions{display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:2px}
.rp-go{padding:12px 16px;border-radius:9px;font-size:13px;font-weight:800;font-style:italic;letter-spacing:.22em;color:#0c0d11;background:linear-gradient(135deg,#f8f7f4,#f0d098)}
.rp-drive{padding:12px 16px;border-radius:9px;font-size:12px;font-weight:700;letter-spacing:.18em;color:#f8f7f4;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.18)}
.rp-go:hover,.rp-drive:hover{filter:brightness(1.09)}

.rp-side{display:flex;flex-direction:column;gap:12px;min-height:0}
.rp-filters{display:flex;gap:6px;flex-wrap:wrap}.rp-filters button{padding:6px 13px;border-radius:99px;font-size:10px;font-weight:700;letter-spacing:.16em;color:rgba(248,247,244,.7);background:rgba(255,255,255,.06);border:1px solid transparent;transition:background .14s,color .14s,border-color .14s}.rp-filters button:hover{color:#fff;background:rgba(255,255,255,.11)}.rp-filters button.on{background:#f8f7f4;color:#090a0d}.rp-filters button i{font-style:normal;opacity:.6;margin-left:5px}
.rp-card[hidden]{display:none}.rp-none{grid-column:1/-1;padding:30px 0;text-align:center;color:rgba(248,247,244,.55)}.rp-card u{position:absolute;right:9px;top:30px;padding:2px 7px;border-radius:99px;background:rgba(8,9,13,.8);z-index:1;text-decoration:none;font-size:9px;font-weight:700;letter-spacing:.1em;color:#9ef0b8}
.rp-grid{flex:1;align-content:start;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(132px,calc((100% - 36px)/4));gap:12px;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 4px 10px;scrollbar-width:thin}
.rp-card{position:relative;overflow:hidden;min-width:0;text-align:left;border-radius:11px;border:1px solid rgba(255,255,255,.12);background:var(--art) center/cover;color:#fff;transition:border-color .16s,box-shadow .16s,transform .18s cubic-bezier(.2,.8,.2,1)}
.rp-card::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,9,13,.22),transparent 38%,rgba(8,9,13,.92))}
.rp-card .rp-name{position:absolute;left:12px;right:10px;bottom:10px;z-index:1;text-shadow:0 2px 10px rgba(0,0,0,.9)}
.rp-card b{display:block;font-size:15.5px;font-weight:800;font-style:italic;text-transform:uppercase;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rp-card small{display:block;font-size:11px;color:rgba(248,247,244,.76);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
.rp-card em{position:absolute;left:9px;top:9px;z-index:1;padding:3px 8px;border-radius:99px;font-size:8.5px;font-style:normal;font-weight:700;letter-spacing:.14em;text-transform:uppercase;background:rgba(8,9,13,.82);border:1px solid rgba(240,179,94,.38);color:#f7d08a}
.rp-card .rp-dist{position:absolute;right:9px;top:9px;z-index:1;padding:3px 7px;border-radius:99px;font-size:8.5px;font-weight:700;letter-spacing:.08em;background:rgba(8,9,13,.76);color:rgba(248,247,244,.86)}
.rp-card[aria-current]::before{content:"SELECTED";position:absolute;right:9px;top:9px;z-index:2;padding:3px 8px;border-radius:99px;font-size:8.5px;font-weight:800;letter-spacing:.14em;color:#0c0d11;background:linear-gradient(135deg,#f8f7f4,#f0d098)}
.rp-card[aria-current] .rp-dist{top:31px}
.rp-card[aria-current] u{top:52px}
.rp-card:hover,.rp-card.hl{border-color:#f0b35e;box-shadow:0 0 0 1px #f0b35e,0 10px 26px rgba(0,0,0,.55);transform:translateY(-2px)}
.rp-card.hl::after{background:linear-gradient(180deg,transparent 42%,rgba(8,9,13,.88))}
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
