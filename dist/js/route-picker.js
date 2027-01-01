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
#routePickerClose{padding:8px 16px;border:1px solid rgba(255,255,255,.22);border-radius:6px;font-size:11px;font-weight:800;letter-spacing:.22em}
#routePickerClose:hover{border-color:#4fe6ff}

.rp-hero{display:flex;flex-direction:column;min-height:0;border:1px solid rgba(79,230,255,.3);background:linear-gradient(180deg,rgba(18,22,46,.95),rgba(9,10,24,.95));
  clip-path:polygon(0 0,calc(100% - 22px) 0,100% 22px,100% 100%,22px 100%,0 calc(100% - 22px))}
.rp-shot{position:relative;flex:1 1 40%;min-height:90px;background:var(--art) center/cover}
.rp-shot::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 50%,rgba(14,17,36,.96))}
.rp-info{display:flex;flex-direction:column;gap:9px;padding:0 20px 18px;margin-top:-28px;position:relative}
.rp-info h3{font-size:clamp(22px,2.9vw,40px);font-weight:900;font-style:italic;line-height:1;text-transform:uppercase;text-shadow:0 2px 16px #000}
.rp-blurb{font-size:14px;line-height:1.4;color:rgba(246,244,255,.82)}
.rp-chips{display:flex;flex-wrap:wrap;gap:6px}
.rp-chips span{padding:4px 9px;border-radius:4px;font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;background:rgba(79,230,255,.13);border:1px solid rgba(79,230,255,.34);color:#bff4ff}
.rp-chips span:nth-child(2){background:rgba(255,176,46,.13);border-color:rgba(255,176,46,.4);color:#ffdda0}
.rp-label{font-size:9px;font-weight:800;letter-spacing:.34em;color:#ffb02e}
.rp-sights{display:grid;grid-template-columns:1fr 1fr;gap:5px 12px;list-style:none;font-size:12px;line-height:1.25}
.rp-sights li::before{content:"";display:inline-block;width:6px;height:6px;margin-right:7px;background:#ff2f6d;transform:rotate(45deg)}
.rp-meta{display:flex;align-items:center;gap:16px}
.rp-meta canvas{width:120px;height:60px;flex:none}
.rp-meta p{font-size:10px;letter-spacing:.2em;line-height:1.9;color:rgba(246,244,255,.6)}
.rp-meta b{color:#fff;letter-spacing:.04em;font-size:13px}
.rp-go{padding:13px;border-radius:8px;font-size:15px;font-weight:900;font-style:italic;letter-spacing:.24em;color:#1a0710;background:linear-gradient(100deg,#ff2f6d,#ffb02e)}
.rp-go:hover{filter:brightness(1.12)}

.rp-side{display:flex;flex-direction:column;gap:10px;min-height:0}
.rp-filters{display:flex;gap:6px;flex-wrap:wrap}.rp-filters button{padding:6px 12px;border-radius:20px;font-size:10px;font-weight:800;letter-spacing:.18em;background:rgba(255,255,255,.07)}.rp-filters button.on{background:#f6f4ff;color:#100a18}
.rp-card[hidden]{display:none}.rp-card u{position:absolute;right:8px;bottom:8px;z-index:1;text-decoration:none;font-size:9px;font-weight:800;letter-spacing:.12em;color:#7dffb0;text-shadow:0 1px 6px #000}
.rp-grid{flex:1;align-content:start;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(118px,calc((100% - 30px)/4));gap:10px;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:3px;scrollbar-width:none}
.rp-card{position:relative;overflow:hidden;min-width:0;text-align:left;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:var(--art) center/cover;color:#fff;transition:border-color .12s,box-shadow .12s,transform .12s}
.rp-card::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,6,16,.15),transparent 35%,rgba(5,6,16,.92))}
.rp-card span{position:absolute;left:11px;right:8px;bottom:8px;z-index:1;text-shadow:0 1px 6px #000}
.rp-card b{display:block;font-size:16px;font-weight:900;font-style:italic;text-transform:uppercase;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rp-card small{display:block;font-size:11px;color:rgba(246,244,255,.8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rp-card em{position:absolute;left:8px;top:8px;z-index:1;padding:3px 7px;border-radius:3px;font-size:9px;font-style:normal;font-weight:800;letter-spacing:.16em;text-transform:uppercase;background:rgba(7,9,20,.78)}
.rp-card[aria-current]::before{content:"SELECTED";position:absolute;right:8px;top:8px;z-index:1;padding:3px 7px;border-radius:3px;font-size:9px;font-weight:900;letter-spacing:.16em;color:#1a0710;background:linear-gradient(100deg,#ff2f6d,#ffb02e)}
.rp-card.hl{border-color:#4fe6ff;box-shadow:0 0 0 2px #4fe6ff,0 0 22px rgba(79,230,255,.45) inset;transform:translateY(-1px)}
.rp-card.hl::after{background:linear-gradient(180deg,transparent 45%,rgba(5,6,16,.9))}
#routePicker .rp-card:focus-visible{outline:0}

@media (max-width:1000px),(max-height:600px){
  #routePicker{padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
  #routePicker[open]{grid-template-columns:minmax(0,31fr) minmax(0,69fr);gap:8px 10px}
  #routePicker header{padding-bottom:6px}
  #routePicker h2{font-size:16px}
  #routePicker header p{display:none}
  #routePickerClose{margin-left:auto;padding:7px 14px}
  .rp-info{gap:6px;padding:0 11px 10px;margin-top:-18px}
  .rp-info h3{font-size:19px}
  .rp-blurb{font-size:11px;line-height:1.3}
  .rp-chips span{font-size:8.5px;padding:3px 6px;letter-spacing:.1em}
  .rp-label,.rp-meta{display:none}
  .rp-sights{font-size:10px;gap:3px 8px}
  .rp-sights li::before{width:4px;height:4px;margin-right:5px}
  .rp-go{padding:10px;font-size:13px}
  .rp-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(84px,calc((100% - 12px)/3));gap:6px}
  .rp-card span{left:7px;right:5px;bottom:5px}
  .rp-card b{font-size:11.5px;white-space:normal;line-height:1.1}
  .rp-card small,.rp-card em,.rp-card u{display:none}
  .rp-card[aria-current]::before{content:"✓";right:5px;top:5px}
}
@media (max-height:640px){#menu .sub{display:none}.opts{z-index:3}.opts .track.route-launch{order:-1}#routeOpen i{display:none}#routeOpen span{padding:6px 10px;letter-spacing:.18em}#routeOpen strong{letter-spacing:.02em;font-size:13px}}
`;

addEventListener('DOMContentLoaded', () => {
  const track = document.getElementById('maps')?.closest('.track');
  if (!track) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const style = el('style'); style.textContent = ROUTE_CSS; document.head.append(style);

  // time and weather come from the map's own time of day, so a restyled map describes itself
  const facts = MAPS.map(m => {
    const t = TODS[m.tod] || TODS[0];
    const weather = t.rain > 0.45 ? 'Downpour' : t.rain > 0 ? 'Rain' : t.fogD >= 0.003 ? 'Thick haze' : 'Dry';
    const points = [];
    for (let i = 0; i < 96; i++) { const a = i / 96 * TAU, r = m.shape(a); points.push([Math.cos(a) * r[0], Math.sin(a) * r[1]]); }
    let length = 0;
    points.forEach((p, i) => { const q = points[(i + 1) % points.length]; length += Math.hypot(q[0] - p[0], q[1] - p[1]); });
    return { time: t.name, weather, points, length };
  });

  const picker = el('dialog');
  picker.id = 'routePicker';
  picker.setAttribute('aria-labelledby', 'routePickerTitle');
  picker.innerHTML = `<header><h2 id="routePickerTitle">SELECT ROUTE</h2><p>ARROWS TO BROWSE · ENTER TO PICK · ESC TO GO BACK</p><button id="routePickerClose" type="button">CLOSE</button></header>
    <section class="rp-hero" aria-live="polite"><div class="rp-shot"></div><div class="rp-info"><h3></h3><p class="rp-blurb"></p><div class="rp-chips"><span></span><span></span><span></span></div>
    <div class="rp-label">ON THE ROAD</div><ul class="rp-sights"></ul><div class="rp-meta"><canvas width="240" height="120" aria-hidden="true"></canvas><p></p></div><button class="rp-go" type="button"></button></div></section>
    <div class="rp-side"><nav class="rp-filters"></nav><div class="rp-grid"></div></div>`;
  const $p = s => picker.querySelector(s);
  const shot = $p('.rp-shot'), title = $p('h3'), blurb = $p('.rp-blurb'), chips = picker.querySelectorAll('.rp-chips span'),
    sights = $p('.rp-sights'), outline = $p('canvas').getContext('2d'), meta = $p('.rp-meta p'), go = $p('.rp-go'), grid = $p('.rp-grid');

  const launch = el('button');
  launch.id = 'routeOpen'; launch.type = 'button';
  launch.setAttribute('aria-haspopup', 'dialog');
  const launchArt = el('i'), launchText = el('span', '', 'CHANGE ROUTE'), launchName = el('strong');
  launchText.append(launchName); launch.append(launchArt, launchText);

  let chosen = MAP_IDX, shown = MAP_IDX, touchPreview = false, thumbsAsked = false;
  const miles = () => typeof units !== 'undefined' && units;
  const distance = m => miles() ? (m / 1609.34).toFixed(1) + ' mi' : (m / 1000).toFixed(1) + ' km';
  // best distance on this map, over every traffic level
  const bestRun = id => {
    try { return Object.entries(JSON.parse(localStorage.getItem('visceralRuns')) || {}).reduce((b, [k, v]) => k.startsWith(id + ':') ? Math.max(b, +v || 0) : b, 0); }
    catch { return 0; }
  };

  function drawOutline(points) {
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const [x, y] of points) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const k = Math.min(220 / (maxX - minX), 100 / (maxY - minY));
    const px = p => 120 + (p[0] - (minX + maxX) / 2) * k, py = p => 60 + (p[1] - (minY + maxY) / 2) * k;
    outline.clearRect(0, 0, 240, 120);
    outline.beginPath();
    for (const p of points) outline.lineTo(px(p), py(p));
    outline.closePath();
    outline.strokeStyle = 'rgba(79,230,255,.25)'; outline.lineWidth = 10; outline.stroke();
    outline.strokeStyle = '#4fe6ff'; outline.lineWidth = 3.5; outline.stroke();
    outline.beginPath(); outline.arc(px(points[0]), py(points[0]), 7, 0, TAU); outline.fillStyle = '#ffb02e'; outline.fill();
  }

  const thumb = i => window.ROUTE_THUMBS?.[MAPS[i].id];
  const paintArt = (node, i) => { node.style.setProperty('--art', MAPS[i].art); node.style.backgroundImage = thumb(i) ? `url(${thumb(i)})` : ''; };

  const cards = MAPS.map((m, i) => {
    const card = el('button', 'rp-card');
    card.type = 'button';
    card.dataset.map = m.id;
    const f = facts[i], text = el('span');
    text.append(el('b', '', m.name), el('small', '', m.blurb));
    card.append(el('em', '', f.weather === 'Dry' || f.time.includes(f.weather) ? f.time : f.time + ' · ' + f.weather), text);
    paintArt(card, i);
    const best = bestRun(m.id);
    if (best) card.append(el('u', '', 'BEST ' + distance(best)));
    card.addEventListener('pointerdown', e => { touchPreview = e.pointerType === 'touch' && i !== shown; });
    card.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && i !== shown) show(i); });
    card.addEventListener('focus', () => show(i));
    // a first tap on a touch screen previews the map; a second tap (or the button) picks it
    card.addEventListener('click', e => { const preview = touchPreview && e.detail > 0; touchPreview = false; if (preview) show(i); else pick(i); });
    grid.append(card);
    return card;
  });
  cards[chosen].setAttribute('aria-current', 'true');
  const FILTERS = [['ALL ROUTES', () => true], ['NIGHT', f => (TODS.find(t => t.name === f.time) || {}).night >= 0.5], ['DAY & DUSK', f => (TODS.find(t => t.name === f.time) || {}).night < 0.5], ['WET', f => f.weather === 'Rain' || f.weather === 'Downpour'], ['NEVER DRIVEN', (f, i) => !bestRun(MAPS[i].id)]];
  const filters = $p('.rp-filters');
  FILTERS.forEach(([label, test], k) => {
    const b = el('button', k ? '' : 'on', label);
    b.type = 'button';
    b.onclick = () => {
      [...filters.children].forEach(c => c.classList.toggle('on', c === b));
      cards.forEach((c, i) => { c.hidden = !test(facts[i], i); });
      const first = cards.findIndex(c => !c.hidden);
      if (first >= 0 && cards[shown].hidden) show(first);
    };
    filters.append(b);
  });
  const visible = () => cards.map((c, i) => i).filter(i => !cards[i].hidden);

  function show(i) {
    cards[shown].classList.remove('hl');
    shown = i;
    cards[i].classList.add('hl');
    const m = MAPS[i], f = facts[i], best = bestRun(m.id);
    paintArt(shot, i);
    title.textContent = m.name;
    blurb.textContent = m.blurb;
    chips[0].textContent = f.time; chips[1].textContent = f.weather; chips[2].textContent = distance(f.length) + ' lap';
    sights.replaceChildren(...(ROUTE_SIGHTS[m.id] || []).map(s => el('li', '', s)));
    drawOutline(f.points);
    meta.replaceChildren('YOUR BEST RUN', el('br'), el('b', '', best ? distance(best) : 'Not driven yet'));
    go.textContent = i === chosen ? 'KEEP THIS ROUTE' : 'PICK THIS ROUTE';
  }

  function paintLaunch() {
    paintArt(launchArt, chosen);
    launchName.textContent = MAPS[chosen].name;
  }

  // Picking is instant: the menu is a studio, so the new route only has to load when RACE is pressed.
  function pick(i) {
    cards[chosen].removeAttribute('aria-current');
    chosen = i;
    cards[i].setAttribute('aria-current', 'true');
    pendingRoute = MAPS[i].id;
    try { localStorage.setItem('visceralMap', pendingRoute); } catch {}
    paintLaunch();
    document.querySelector('.sub').textContent = MAPS[i].name.toUpperCase();
    picker.close();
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
    picker.showModal();
    show(chosen);
    cards[chosen].focus();
  }

  launch.addEventListener('click', open);
  $p('#routePickerClose').addEventListener('click', () => picker.close());
  go.addEventListener('click', () => pick(shown));
  // hand the keyboard back to the garage, so Enter races and arrows change cars
  picker.addEventListener('close', () => setTimeout(() => document.activeElement?.blur(), 0));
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
