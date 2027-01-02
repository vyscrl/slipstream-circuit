'use strict';
// ---------- route select: the full-screen map picker ----------
// Picking never loads anything: it only sets pendingRoute, and RACE (main.js) loads that map.
// Each map's picture is a capture of that map, in routes/<id>.jpg.

let pendingRoute = null; // a route picked in the menu and not yet loaded

// what each map is known for, matching what its builder actually puts on the road
const ROUTE_SIGHTS = {
  passosera: ['Golden forest mist', 'W-beam mountain guardrails', 'Stone rock-shelter galleries', 'Lakeside villages'],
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
#routeOpen{flex:0 1 220px}
#routePicker{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:#07080b;color:#f8f7f4}
#routePicker[open]{display:block;animation:rp-in .2s ease-out}
@keyframes rp-in{from{opacity:0}to{opacity:1}}
#routePicker::backdrop{background:#07080b}
.rp-bg{position:absolute;inset:0;background:center/cover no-repeat}
.rp-bg.in{animation:rp-bg .5s ease-out}
@keyframes rp-bg{from{opacity:0;transform:scale(1.04)}to{opacity:1;transform:none}}
.rp-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,7,10,.86),rgba(6,7,10,.35) 40%,transparent 62%),linear-gradient(180deg,rgba(6,7,10,.55),transparent 22%,transparent 48%,rgba(6,7,10,.95))}
#routePicker header{position:absolute;left:40px;right:40px;top:26px;display:flex;align-items:center;gap:10px}
#routePicker h2{font-size:18px;font-weight:800;font-style:italic;letter-spacing:.3em;margin-right:auto}
#routePickerClose,#routeRandom{height:34px;padding:0 18px;border-radius:99px;font-size:10px;font-weight:700;letter-spacing:.22em;background:rgba(8,9,13,.55);border:1px solid rgba(255,255,255,.2);color:#f8f7f4}
#routePickerClose:hover,#routeRandom:hover{border-color:#fff}
.rp-info{position:absolute;left:40px;bottom:196px;width:min(560px,62vw);display:flex;flex-direction:column;gap:10px;text-shadow:0 2px 14px rgba(0,0,0,.8)}
.rp-region{font-size:10px;font-weight:700;letter-spacing:.46em;color:var(--hot)}
.rp-info h3{font-size:clamp(34px,6vw,76px);font-weight:800;font-style:italic;line-height:.95;text-transform:uppercase}
.rp-blurb{font-size:14px;color:rgba(248,247,244,.86)}
.rp-chips{display:flex;flex-wrap:wrap;gap:6px}
.rp-chips span{padding:5px 11px;border-radius:99px;font-size:9.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;background:rgba(8,9,13,.55);border:1px solid rgba(255,255,255,.18)}
.rp-sights{display:flex;flex-wrap:wrap;gap:4px 18px;list-style:none;font-size:11.5px;color:rgba(248,247,244,.72)}
.rp-sights li::before{content:"";display:inline-block;width:4px;height:4px;margin-right:7px;vertical-align:2px;border-radius:50%;background:var(--hot)}
.rp-meta{font-size:10px;letter-spacing:.2em;color:rgba(248,247,244,.6)}.rp-meta b{color:#fff;letter-spacing:.04em;font-size:12px}
.rp-actions{display:flex;gap:10px;margin-top:4px;text-shadow:none}
.rp-actions button{height:46px;padding:0 28px;border-radius:10px;font-size:12px;font-weight:800;letter-spacing:.22em;background:rgba(8,9,13,.6);border:1px solid rgba(255,255,255,.24);color:#f8f7f4}
.rp-actions .rp-go{background:var(--hot);border-color:var(--hot);color:#111}
.rp-actions button:hover{filter:brightness(1.15)}
.rp-grid{position:absolute;left:0;right:0;bottom:18px;display:flex;gap:10px;overflow-x:auto;padding:12px 40px 4px;scrollbar-width:none}
.rp-grid::-webkit-scrollbar{display:none}
.rp-card{position:relative;flex:1 0 128px;height:150px;overflow:hidden;border-radius:12px;border:1.5px solid rgba(255,255,255,.14);background:center/cover no-repeat;color:#fff;text-align:left;transition:transform .14s,border-color .14s}
.rp-card::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 45%,rgba(6,7,10,.92))}
.rp-card .rp-name{position:absolute;left:10px;right:8px;bottom:9px;z-index:1}
.rp-card b{display:block;font-size:12.5px;font-weight:800;font-style:italic;text-transform:uppercase;line-height:1.1}
.rp-card small{display:block;margin-top:3px;font-size:8px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:rgba(248,247,244,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rp-card:hover,.rp-card.hl{border-color:#fff;transform:translateY(-6px)}
.rp-card.hl{border-color:var(--hot)}
.rp-card[aria-current]::before{content:"✓";position:absolute;right:8px;top:8px;z-index:1;width:20px;height:20px;border-radius:50%;font-size:11px;font-weight:800;display:grid;place-items:center;background:var(--hot);color:#111}
#routePicker .rp-card:focus-visible{outline:0}
@media (max-width:760px),(max-height:600px){
  #routePicker header{left:16px;right:16px;top:12px}
  .rp-info{left:16px;bottom:114px;gap:6px}
  .rp-info h3{font-size:30px}.rp-blurb,.rp-sights,.rp-meta,.rp-chips{display:none}
  .rp-actions button{height:38px;padding:0 16px;font-size:10.5px}
  .rp-grid{padding:10px 16px 2px;bottom:10px;gap:6px}.rp-card{flex-basis:96px;height:84px}.rp-card small{display:none}.rp-card b{font-size:10px}
}
`;

addEventListener('DOMContentLoaded', () => {
  const track = document.getElementById('routeSlot');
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
  picker.innerHTML = `<div class="rp-bg"></div><div class="rp-shade"></div><header><h2 id="routePickerTitle">CHOOSE YOUR CITY</h2><button id="routeRandom" type="button">RANDOM</button><button id="routePickerClose" type="button">BACK</button></header>
    <section class="rp-info" aria-live="polite"><div class="rp-region"></div><h3></h3><p class="rp-blurb"></p><div class="rp-chips"><span></span><span></span><span></span></div><ul class="rp-sights"></ul><p class="rp-meta"></p>
    <div class="rp-actions"><button class="rp-go" type="button">DRIVE NOW</button><button class="rp-drive" type="button"></button></div></section>
    <div class="rp-grid"></div>`;
  const $p = s => picker.querySelector(s);
  const bg = $p('.rp-bg'), regionBadge = $p('.rp-region'), title = $p('h3'), blurb = $p('.rp-blurb'), chips = picker.querySelectorAll('.rp-chips span'),
    sights = $p('.rp-sights'), meta = $p('.rp-meta'), driveNow = $p('.rp-go'), go = $p('.rp-drive'), grid = $p('.rp-grid');

  const launch = el('button', 'tile');
  launch.id = 'routeOpen'; launch.type = 'button';
  launch.setAttribute('aria-haspopup', 'dialog');
  const launchArt = el('i'), launchText = el('span', '', 'CHANGE CITY'), launchName = el('strong');
  launchText.append(launchName); launch.append(launchArt, launchText);

  let chosen = MAP_IDX, shown = MAP_IDX, touchPreview = false;
  const miles = () => typeof units !== 'undefined' && units;
  const distance = m => miles() ? (m / 1609.34).toFixed(1) + ' mi' : (m / 1000).toFixed(1) + ' km';
  const fmtTime = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  // best distance on this map, over every traffic level
  const bestRun = id => {
    try { return Object.entries(JSON.parse(localStorage.getItem('visceralRuns')) || {}).reduce((b, [k, v]) => k.startsWith(id + ':') ? Math.max(b, +v || 0) : b, 0); }
    catch { return 0; }
  };

  const art = i => `url(routes/${MAPS[i].id}.jpg), ${MAPS[i].art}`;

  const cards = MAPS.map((m, i) => {
    const card = el('button', 'rp-card');
    card.type = 'button';
    card.dataset.map = m.id;
    const text = el('span', 'rp-name');
    text.append(el('b', '', m.name), el('small'));
    card.append(text);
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
  // best runs change while the page is open, so they are redrawn on every visit
  function refreshRuns() {
    cards.forEach((card, i) => {
      const best = bestRun(MAPS[i].id);
      card.style.backgroundImage = art(i);
      card.querySelector('small').textContent = best ? 'BEST ' + distance(best) : facts[i].time;
    });
  }

  function show(i) {
    cards[shown].classList.remove('hl');
    if (i !== shown || !bg.style.backgroundImage) { bg.style.backgroundImage = art(i); bg.classList.remove('in'); void bg.offsetWidth; bg.classList.add('in'); }
    shown = i;
    cards[i].classList.add('hl');
    const m = MAPS[i], f = facts[i], best = bestRun(m.id);
    regionBadge.textContent = f.region;
    title.textContent = m.name;
    blurb.textContent = m.blurb;
    chips[0].textContent = f.time; chips[1].textContent = f.weather; chips[2].textContent = distance(f.length) + ' lap';
    sights.replaceChildren(...(ROUTE_SIGHTS[m.id] || []).map(s => el('li', '', s)));
    meta.replaceChildren('YOUR BEST RUN  ', el('b', '', best ? distance(best) : 'Not driven yet'));
    go.textContent = i === chosen ? 'KEEP THIS CITY' : 'SET AS CITY';
  }

  function paintLaunch() {
    launch.style.backgroundImage = art(chosen);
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

  function open() {
    refreshRuns();
    picker.showModal();
    show(chosen);
    cards[chosen].focus();
    cards[chosen].scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  launch.addEventListener('click', open);
  $p('#routePickerClose').addEventListener('click', () => picker.close());
  $p('#routeRandom').addEventListener('click', () => {
    const list = cards.map((c, i) => i);
    const pool = list.length > 1 ? list.filter(i => i !== shown) : list;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next != null) { show(next); cards[next].focus(); cards[next].scrollIntoView({ block: 'nearest' }); }
  });
  go.addEventListener('click', () => pick(shown));
  driveNow.addEventListener('click', () => pick(shown, true));
  // hand the keyboard back to the garage, so Enter races and arrows change cars
  picker.addEventListener('close', () => { setTimeout(() => document.activeElement?.blur(), 0); });
  // Keep the garage's keyboard shortcuts from handling input inside the dialog.
  picker.addEventListener('keyup', e => e.stopPropagation());
  picker.addEventListener('keydown', e => {
    e.stopPropagation();
    const step = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
    if (!step) return;
    e.preventDefault();
    const next = (shown + step + MAPS.length) % MAPS.length;
    cards[next].focus();
    cards[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    show(next);
  });
  launch.addEventListener('keydown', e => e.stopPropagation());

  paintLaunch();
  track.replaceChildren(launch);
  document.body.append(picker);
});
