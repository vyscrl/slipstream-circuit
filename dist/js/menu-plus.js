'use strict';
// ---------- garage, settings and World Tour panel ----------
(() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const css = el('style');
  css.textContent = `
#traffic{display:grid}
#mode button{height:24px;padding:0 2px;font-size:9.5px}
#allCars{position:absolute;inset:0;pointer-events:none}
#allCars:focus{outline:none}
#allCars button,.gb-info{pointer-events:auto}
#menu.garage-open>:not(#allCars):not(#spin){visibility:hidden}
#menu.garage-open{background:linear-gradient(90deg,rgba(5,6,9,.72),transparent 38%),linear-gradient(180deg,transparent 66%,rgba(5,6,9,.94))}
.gb-head{position:absolute;left:40px;right:40px;top:26px;display:flex;align-items:center;gap:16px}
.gb-head h2{font-size:18px;font-weight:800;font-style:italic;letter-spacing:.3em;margin-right:auto}
.gb-head .x{height:34px;border-radius:99px;padding:0 18px;background:rgba(255,255,255,.07)}
.gb-info{position:absolute;left:40px;top:84px;bottom:178px;width:300px;display:flex;flex-direction:column;justify-content:center;gap:12px;overflow-y:auto;scrollbar-width:none;padding-left:4px;margin-left:-4px}
.gb-maker{font-size:11px;font-weight:700;letter-spacing:.46em;color:var(--hot);text-transform:uppercase}
.gb-info h3{font-size:34px;font-weight:800;font-style:italic;line-height:1;text-transform:uppercase;margin-top:-6px}
.gb-pills{display:flex;flex-wrap:wrap;gap:5px}
.gb-pills span{padding:4px 9px;border-radius:99px;font-size:8.5px;font-weight:700;letter-spacing:.14em;border:1px solid rgba(255,255,255,.16)}
.gb-hstats{display:flex;flex-direction:column;gap:9px;margin:4px 0}
.gb-hrow{display:grid;grid-template-columns:66px 1fr 88px;gap:10px;align-items:center;font-size:9px;font-weight:700;letter-spacing:.16em;color:var(--mute)}
.gb-hrow u{height:2px;background:rgba(255,255,255,.12);text-decoration:none;overflow:hidden}
.gb-hrow u s{display:block;height:100%;background:var(--hot)}
.gb-hrow b{color:var(--ink);font-size:11px;letter-spacing:0;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.gb-hrow b em{font-style:normal;font-size:9px;margin-left:5px}.gb-hrow b em.up{color:#9ef0b8}.gb-hrow b em.dn{color:#f09090}
.gb-paints{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-height:22px}
.gb-paints button{width:18px;height:18px;border-radius:50%;border:1.5px solid rgba(255,255,255,.22)}
.gb-paints button.on{transform:scale(1.2);box-shadow:0 0 0 2px #08090d,0 0 0 3.5px #fff}
.gb-credit{font-size:9px;color:rgba(248,247,244,.38);line-height:1.35}
.gb-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gb-actions button{height:44px;border-radius:10px;font-size:11.5px;font-weight:800;letter-spacing:.2em;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.18)}
.gb-actions .gb-select{background:var(--hot);border-color:var(--hot);color:#111}
.gb-actions button:hover{filter:brightness(1.15)}
.gb-foot{position:absolute;left:0;right:0;bottom:18px}
.seg{display:flex;flex-wrap:wrap;gap:5px}.seg button{padding:6px 13px;border-radius:99px;font-size:9.5px;font-weight:700;letter-spacing:.14em;color:rgba(248,247,244,.65);background:rgba(255,255,255,.06)}
.seg button:hover{color:#fff;background:rgba(255,255,255,.12)}
.seg button.on{background:#f8f7f4;color:#090a0d}
.gb-foot>.seg{padding:0 40px}
.gb-rail{display:flex;gap:8px;overflow-x:auto;padding:12px 40px 4px;scrollbar-width:none;pointer-events:auto}
.gb-rail::-webkit-scrollbar{display:none}
.gb-card{position:relative;flex:0 0 132px;border-radius:10px;overflow:hidden;text-align:left;background:#14161d;border:1.5px solid transparent;transition:border-color .12s,transform .12s}
.gb-card:hover{transform:translateY(-2px);border-color:rgba(255,255,255,.4)}
.gb-card.on{border-color:var(--hot);transform:translateY(-4px)}
.gb-card i{display:block;aspect-ratio:5/3;background-color:#171a22;background-repeat:no-repeat}
.gb-card small{display:block;padding:6px 9px 0;font-size:7.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--mute)}
.gb-card b{display:block;padding:1px 9px 8px;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gb-card em{position:absolute;right:7px;top:5px;font-style:normal;font-size:12px;color:var(--hot)}
.gb-fav{align-self:flex-start;font-size:10px;font-weight:700;letter-spacing:.2em;color:var(--mute)}
.gb-fav.on{color:var(--hot)}
.gb-none{color:var(--mute);font-size:12px;padding:24px 0}
@media (max-width:760px),(max-height:600px){
  .gb-head{left:16px;right:16px;top:12px}
  .gb-info{left:16px;top:56px;bottom:140px;width:230px;justify-content:flex-start;gap:7px}
  .gb-info h3{font-size:21px}.gb-pills,.gb-credit,.gb-hstats{display:none}
  .gb-actions button{height:38px;font-size:10px}
  .gb-foot{bottom:6px}.gb-foot>.seg{padding:0 16px;flex-wrap:nowrap;overflow-x:auto}.gb-foot>.seg button{flex:none}
  .gb-rail{padding:8px 16px 2px}.gb-card{flex-basis:96px}.gb-card small{display:none}.gb-card b{padding-top:4px;font-size:10px}
}

#optDialog{position:fixed;inset:0;margin:auto;width:min(620px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;border:1px solid rgba(79,230,255,.35);border-radius:16px;padding:22px 26px;color:var(--ink);background:linear-gradient(180deg,#12162e,#090a18)}
#optDialog::backdrop{background:rgba(3,2,12,.75)}
#optDialog h2{font-style:italic;letter-spacing:.3em;font-size:18px;margin-bottom:8px}
.opt-row{display:grid;grid-template-columns:150px 1fr;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line);font-size:11px;font-weight:800;letter-spacing:.2em}
.opt-row small{display:block;margin-top:3px;font-weight:600;letter-spacing:.04em;color:var(--mute)}
.opt-row select{font:inherit;color:inherit;background:#1a1e3a;border:1px solid var(--line);border-radius:7px;padding:8px}
#optDialog .done{display:block;margin:14px 0 0 auto}

#tourPanel{position:absolute;right:40px;top:76px;width:204px;border-radius:12px;padding:12px 14px;font-size:11px}
#tourPanel h3{font-size:10px;letter-spacing:.3em;margin-bottom:8px}
#tourPanel ol{list-style:none;max-height:min(260px,34vh);overflow-y:auto;scrollbar-width:none}
#tourPanel li{display:flex;align-items:center;gap:8px;padding:3px 0;color:var(--mute);font-weight:700}
#tourPanel li::before{content:"";width:8px;height:8px;border:1px solid var(--mute);transform:rotate(45deg);flex:none}
#tourPanel li.done{color:var(--ink)}#tourPanel li.done::before{background:var(--amber);border-color:var(--amber)}
#tourPanel li.now{color:#fff;font-size:13px}#tourPanel li.now::before{background:var(--hot);border-color:var(--hot);box-shadow:0 0 10px var(--hot)}
#tourPanel .bar{margin:8px 0 6px}
#tourPanel p{color:var(--mute);line-height:1.6}
#tourPanel .row{justify-content:stretch;margin-top:10px;gap:6px}#tourPanel button{flex:1;padding:8px 6px;font-size:10px;letter-spacing:.14em;border-radius:7px}
@media (max-width:1100px),(max-height:640px){#tourPanel{display:none}}
/* backdrop blur over the live showroom cost about 3 ms at p95 every frame; a denser tint reads the same */
.glass{backdrop-filter:none;-webkit-backdrop-filter:none;background:rgba(11,10,24,.76)}
#pause{backdrop-filter:none;background:rgba(3,2,12,.78)}
#optDialog .seg button{min-height:28px}
@media (pointer:coarse){
  .seg button{min-height:34px;min-width:40px}
  .paint .sw,.gb-paints button{width:28px;height:28px}
  .opt-row select{min-height:40px}
  #optDialog .seg button{min-height:38px;padding:6px 12px}
  #optDialog .done{min-height:42px}
}
#optDialog .done{position:sticky;bottom:0;box-shadow:0 0 18px 6px #0b0d1c}
@media (max-height:600px){
  #optDialog{padding:12px 18px}
  #optDialog .opt-row{padding:5px 0}
  #optDialog .opt-row small{display:none}
}
@media (max-width:520px){
  #optDialog{padding:16px 14px}
  .opt-row{grid-template-columns:minmax(0,1fr);gap:7px}
}
`;
  document.head.append(css);

  // ----- garage: the real car on the turntable, a rail of cards under it -----
  const FILTERS = [['All', 'ALL'], ['HYPER', 'HYPER'], ['SUPER', 'SUPER'], ['SPORTS', 'SPORTS'], ['CLASSIC', 'CLASSIC'], ['Favourites', '★ FAVS']];
  const CLASS = { enzo: 'HYPER', sf90: 'HYPER', sian: 'HYPER', countach: 'HYPER', aventador: 'HYPER', p1: 'HYPER', f488: 'SUPER', m570: 'SUPER', gt3: 'SUPER', db11: 'SUPER', r8: 'SUPER', c8: 'SUPER', amgbs: 'SUPER', m8: 'SPORTS', supra: 'SPORTS', mustang: 'SPORTS', r34: 'CLASSIC', kenmeri: 'CLASSIC' };
  const favs = new Set(load('visceralFavs', []));
  const box = $('allCars'), menu = $('menu');
  let ui = null, openNow = false, tier = 'All', visibleList = [], entry = null;

  const drivetrainOf = s => /AWD/i.test(s.tag) || /Huracan/.test(s.name) ? 'AWD' : 'RWD';
  const layoutOf = s => /911/.test(s.name) ? 'REAR-ENGINE' : /mid-engine|Aventador|458|488|SF90|Enzo|P1|570S|Sian|Countach|C8|R8/i.test(s.name + ' ' + s.tag) ? 'MID-ENGINE' : 'FRONT-ENGINE';
  const useMph = () => typeof units === 'undefined' || units;
  const fmtSpd = mph => useMph() ? Math.round(mph) + ' mph' : Math.round(mph * 1.609344) + ' km/h';
  const fmtWt = lb => useMph() ? Math.round(lb) + ' lb' : Math.round(lb * 0.453592) + ' kg';
  const delta = (d, fmt, moreIsBetter) => Math.abs(d) < 0.05 ? null : el('em', (d > 0) === moreIsBetter ? 'up' : 'dn', (d > 0 ? '+' : '') + fmt(d));
  const thumbStyle = (node, id) => {
    const T = window.THUMBS, at = T ? T.ids.indexOf(id) : -1;
    if (at < 0) return;
    const rows = Math.ceil(T.ids.length / T.cols);
    Object.assign(node.style, { backgroundImage: `url(${T.src})`, backgroundSize: `${T.cols * 100}% ${rows * 100}%`, backgroundPosition: `${(at % T.cols) / (T.cols - 1) * 100}% ${Math.floor(at / T.cols) / (rows - 1) * 100}%` });
  };

  function paintDock() {
    const s = CAR_SPECS[garageCarIndex()], tile = $('btnAll');
    thumbStyle(tile.querySelector('i'), s.id);
    tile.querySelector('strong').textContent = modelOf(s);
  }
  // main.js calls showSelection on every car change; the garage and the dock tile follow it
  const baseSelection = showSelection;
  // a car model that never arrives left a spinner with no word of why
  let loadWatch = 0;
  function watchLoad() {
    clearTimeout(loadWatch);
    loadWatch = setTimeout(() => {
      if (state === 'menu' && cur.spec.model && !cur.ready && !document.querySelector('#loading:not(.hide)')) toast(`The ${modelOf(cur.spec)} has not loaded. Pick another car, or reload the page.`);
    }, 15000);
  }
  showSelection = () => { baseSelection(); paintDock(); watchLoad(); if (openNow) paintInfo(); };

  function build() {
    const head = el('div', 'gb-head'), back = el('button', 'x', 'BACK'); back.type = 'button';
    back.onclick = cancel;
    head.append(el('h2', '', 'SELECT YOUR CAR'), back);
    const info = el('section', 'gb-info'), maker = el('div', 'gb-maker'), title = el('h3'), pills = el('div', 'gb-pills'),
      stats = el('div', 'gb-hstats'), paints = el('div', 'gb-paints'), fav = el('button', 'gb-fav'), credit = el('p', 'gb-credit'),
      actions = el('div', 'gb-actions'), select = el('button', 'gb-select', 'SELECT'), drive = el('button', 'gb-drive', 'DRIVE NOW');
    fav.type = select.type = drive.type = 'button';
    select.onclick = () => showAll(false);
    drive.onclick = () => { showAll(false); raceSelectedCar(); };
    fav.onclick = () => { const id = CAR_SPECS[garageCarIndex()].id; favs.has(id) ? favs.delete(id) : favs.add(id); save('visceralFavs', [...favs]); if (tier === 'Favourites') arrange(); paintInfo(); };
    actions.append(select, drive);
    info.append(maker, title, pills, stats, paints, fav, credit, actions);
    const foot = el('div', 'gb-foot'), rail = el('div', 'gb-rail'), none = el('p', 'gb-none', 'No favourites yet.');
    const cards = new Map(ROSTER.map(i => {
      const s = CAR_SPECS[i], card = el('button', 'gb-card'), art = el('i');
      card.type = 'button'; thumbStyle(art, s.id);
      card.append(art, el('small', '', makerOf(s)), el('b', '', modelOf(s)), el('em'));
      card.onclick = e => { queueGarageCar(i); if (e.detail >= 2) { showAll(false); raceSelectedCar(); } };
      return [i, card];
    }));
    foot.append(seg(FILTERS, tier, v => { tier = v; arrange(); }), rail);
    rail.addEventListener('wheel', e => { e.preventDefault(); rail.scrollLeft += e.deltaX + e.deltaY; }, { passive: false });
    box.replaceChildren(head, info, foot);
    ui = { maker, title, pills, stats, paints, fav, credit, select, rail, cards, none };
    arrange();
  }

  function arrange() {
    visibleList = ROSTER.filter(i => tier === 'All' || (tier === 'Favourites' ? favs.has(CAR_SPECS[i].id) : CLASS[CAR_SPECS[i].id] === tier));
    ui.rail.replaceChildren(...visibleList.map(i => ui.cards.get(i)), ...(visibleList.length ? [] : [ui.none]));
    if (visibleList.length && !visibleList.includes(garageCarIndex())) queueGarageCar(visibleList[0], 1);
    else paintInfo();
  }

  function paintInfo() {
    if (!ui) return;
    const i = garageCarIndex(), s = CAR_SPECS[i], P = carPerf(s), was = CAR_SPECS[entry?.index ?? i], E = carPerf(was);
    for (const [k, card] of ui.cards) { card.classList.toggle('on', k === i); card.lastChild.textContent = favs.has(CAR_SPECS[k].id) ? '★' : ''; }
    ui.maker.textContent = makerOf(s);
    ui.title.textContent = modelOf(s);
    ui.pills.replaceChildren(...[CLASS[s.id], drivetrainOf(s), layoutOf(s)].filter(Boolean).map(t => el('span', '', t)));
    const mi = useMph() ? 1 : 1.609344, kg = useMph() ? 1 : 0.453592;
    const rows = [
      ['TOP SPEED', (P.topMph - 120) / 145, fmtSpd(P.topMph), delta((P.topMph - E.topMph) * mi, Math.round, true)],
      ['0–60', (7.4 - P.zeroSixty) / 5.2, P.zeroSixty.toFixed(1) + ' s', delta(P.zeroSixty - E.zeroSixty, v => v.toFixed(1), false)],
      ['POWER', P.hp / 1000, P.hp + ' hp', delta(P.hp - E.hp, Math.round, true)],
      ['WEIGHT', (P.lb - 1500) / 3500, fmtWt(P.lb), delta((P.lb - E.lb) * kg, Math.round, false)],
    ];
    ui.stats.replaceChildren(...rows.map(([label, fill, value, d]) => {
      const row = el('div', 'gb-hrow'), bar = el('u'), inner = el('s'), val = el('b', '', value);
      inner.style.width = Math.round(clamp(fill, 0.05, 1) * 100) + '%'; bar.append(inner);
      if (d) val.append(d);
      row.append(el('span', '', label), bar, val);
      return row;
    }));
    const on = i === carIdx ? cur.paintIdx : 0;
    ui.paints.replaceChildren(...s.paints.map((pt, pi) => {
      const sw = el('button', pi === on ? 'on' : ''); sw.type = 'button';
      sw.title = pt.n; sw.setAttribute('aria-label', pt.n); sw.style.background = '#' + pt.c.toString(16).padStart(6, '0');
      sw.onclick = () => { flushGarageCar(); setPaint(cur, pi); updateMenu(); paintInfo(); };
      return sw;
    }));
    ui.fav.textContent = favs.has(s.id) ? '★ FAVOURITE' : '☆ ADD TO FAVOURITES';
    ui.fav.classList.toggle('on', favs.has(s.id));
    ui.credit.textContent = s.credit || '';
    ui.cards.get(i)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // BACK puts the car and paint you came in with back on the turntable
  function cancel() {
    const was = entry;
    showAll(false);
    if (was && (was.index !== garageCarIndex() || was.paint !== cur.paintIdx)) { queueGarageCar(was.index); flushGarageCar(); setPaint(cur, was.paint); updateMenu(); }
  }

  box.tabIndex = -1;
  box.addEventListener('keydown', e => {
    if (!openNow) return;
    e.stopPropagation();
    if (e.code === 'Escape') { e.preventDefault(); cancel(); return; }
    // a focused control keeps its own Enter and Space; on a card they take that car
    if (e.code === 'Enter' || e.code === 'Space') {
      const card = e.target.closest('.gb-card');
      if (e.target.closest('button') && !card) return;
      e.preventDefault();
      const focused = [...ui.cards].find(([, c]) => c === card);
      if (focused) queueGarageCar(focused[0]);
      showAll(false); return;
    }
    const step = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
    if (!step || !visibleList.length) return;
    e.preventDefault();
    const at = visibleList.indexOf(garageCarIndex());
    const next = visibleList[(at + step + visibleList.length) % visibleList.length];
    queueGarageCar(next, step);
    ui.cards.get(next).focus({ preventScroll: true });
  });

  showAll = on => {
    on = !!on;
    if (on === openNow) return;
    openNow = on;
    SHOW.layout = on ? 'garage' : 'menu';
    box.classList.toggle('hide', !on);
    menu.classList.toggle('garage-open', on);
    if (!on) { entry = null; document.activeElement?.blur(); return; }
    entry = { index: garageCarIndex(), paint: cur.paintIdx };
    if (!ui) build(); else arrange();
    const card = ui.cards.get(garageCarIndex());
    if (card?.isConnected) card.focus({ preventScroll: true }); else box.focus();
  };

  function seg(items, current, pick) {
    const e = el('div', 'seg');
    for (const [value, label] of items) {
      const b = el('button', value === current ? 'on' : '', label); b.type = 'button';
      b.onclick = () => { [...e.children].forEach(c => c.classList.toggle('on', c === b)); pick(value); };
      e.append(b);
    }
    return e;
  }

  // ----- settings -----
  const dialog = el('dialog'); dialog.id = 'optDialog';
  const row = (label, hint, control) => { const r = el('div', 'opt-row'), l = el('div', '', label); if (hint) l.append(el('small', '', hint)); r.append(l, control); return r; };
  const choice = (name, items, after) => seg(items, OPT[name], v => { OPT[name] = v; OPT.save(); after && after(v); });
  const onOff = (name, after) => choice(name, [[true, 'ON'], [false, 'OFF']], after);
  const done = el('button', 'b done', 'DONE'); done.type = 'button'; done.onclick = () => dialog.close();
  dialog.append(el('h2', '', 'OPTIONS'),
    row('GRAPHICS', 'Auto holds 60 fps; 7x is sharpest and much slower', choice('quality', [['smooth', 'PERFORMANCE'], ['auto', 'AUTO'], ['sharp', 'SHARP'], ['ultra', 'ULTRA 7X']], () => { prMax = pixelCap(); pr = prMax; lean = OPT.quality === 'smooth'; bare = lean; calm = adaptT = adaptSum = 0; backoff = 8; probing = false; if (post) post.setSamples(OPT.quality === 'smooth' ? 0 : 2); resize(); })),
    row('CAMERA', 'V swaps while driving', choice('camera', [['auto', 'AUTO'], ['0', 'COCKPIT'], ['1', 'HOOD'], ['2', 'CHASE'], ['3', 'FAR']])),
    row('UNITS', '', choice('units', [['mph', 'MPH'], ['kmh', 'KM/H']], v => { units = v === 'mph' ? 1 : 0; })),
    row('VOLUME', '', choice('volume', [[0, 'MUTE'], [0.4, 'LOW'], [1, 'NORMAL'], [1.5, 'LOUD']], v => { if (snd.master) snd.master.gain.value = 0.5 * v; })),
    row('TOUR LEG', 'Distance per city', choice('leg', [[2, '2 MI'], [3, '3 MI'], [5, '5 MI'], [10, '10 MI']], () => paintTour())),
    row('TRIP FIGURES', '', onOff('trip')),
    row('TRAFFIC WARNINGS', 'Side proximity cues', onOff('alerts')),
    row('FRAME RATE', '', onOff('fps')),
    done);
  document.body.append(dialog);
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('close', () => setTimeout(() => document.activeElement?.blur(), 0));

  const options = el('button', 'chip', 'OPTIONS');
  options.type = 'button'; options.onclick = () => dialog.showModal();
  options.onkeydown = e => e.stopPropagation();
  document.querySelector('.top').append(options);
  const pauseOptions = el('button', 'b g', 'OPTIONS'); pauseOptions.type = 'button'; pauseOptions.onclick = () => dialog.showModal();
  $('pause').querySelector('.row').append(pauseOptions);

  // ----- pause by keyboard, and a controller everywhere -----
  const pause = $('pause'), pauseRow = pause.querySelector('.row');
  const unstick = el('button', 'b g', 'RESET CAR'); unstick.type = 'button'; unstick.onclick = () => { setPause(false); respawn(); };
  $('btnRestart').before(unstick); // touch and controller players have no R key
  const step = d => { const all = [...pauseRow.querySelectorAll('button')], at = all.indexOf(document.activeElement); all[(at + d + all.length) % all.length].focus({ focusVisible: true }); };
  new MutationObserver(() => { if (pause.classList.contains('hide')) document.activeElement?.blur(); else $('btnResume').focus({ focusVisible: true }); }).observe(pause, { attributes: true, attributeFilter: ['class'] });
  addEventListener('keydown', e => {
    if (state !== 'drive' || !paused || dialog.open || e.code === 'Escape' || e.code === 'KeyP') return;
    e.stopPropagation(); // driving keys must not act behind the card: Tab used to swap the car and stop it
    const d = { ArrowLeft: -1, ArrowUp: -1, KeyA: -1, ArrowRight: 1, ArrowDown: 1, KeyD: 1, Tab: e.shiftKey ? -1 : 1 }[e.code];
    if (d) { e.preventDefault(); step(d); }
  }, true);

  // standard mapping: Start pauses, Back resets the car, Y changes view; in menus the d-pad or stick moves, A takes, B goes back
  let held = [], polling = false;
  const tap = code => { const t = document.activeElement || document.body; for (const type of ['keydown', 'keyup']) t.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })); };
  function pollPad() {
    const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (!pad) { polling = false; return; }
    const x = pad.axes[0] || 0, y = pad.axes[1] || 0;
    const now = pad.buttons.map(b => b.pressed); now[20] = x < -0.6; now[21] = x > 0.6; now[22] = y < -0.6; now[23] = y > 0.6;
    const hit = (...ids) => ids.some(i => now[i] && !held[i]);
    if (state === 'drive' && !paused) { if (hit(9)) setPause(true); else if (hit(8)) respawn(); else if (hit(3)) tap('KeyV'); }
    else {
      const open = document.querySelector('dialog[open]'), at = document.activeElement;
      if (hit(9) && paused) setPause(false);
      else if (hit(1)) { if (open) open.close(); else if (paused) setPause(false); else tap('Escape'); }
      else if (hit(0)) { if (at && at.tagName === 'BUTTON') at.click(); else tap('Enter'); }
      else if (hit(14, 20)) tap('ArrowLeft'); else if (hit(15, 21)) tap('ArrowRight');
      else if (hit(12, 22)) tap('ArrowUp'); else if (hit(13, 23)) tap('ArrowDown');
    }
    held = now;
    requestAnimationFrame(pollPad);
  }
  const startPad = () => { if (!polling) { polling = true; requestAnimationFrame(pollPad); } };
  addEventListener('gamepadconnected', startPad);

  // ----- World Tour panel: where you are, what is next -----
  const panel = el('div', 'glass'); panel.id = 'tourPanel';
  $('menu').append(panel);
  function paintTour() {
    const on = RUN.mode === 'tour'; panel.classList.toggle('hide', !on); if (!on) return;
    const t = RUN.tourInfo(), at = t.leg % t.cities.length;
    const list = el('ol');
    t.cities.forEach((c, i) => list.append(el('li', i < at ? 'done' : i === at ? 'now' : '', c.name)));
    const bar = el('div', 'bar'), fill = el('i'); fill.style.width = Math.min(100, t.legDist / t.legLength * 100) + '%'; bar.append(fill);
    const dist = m => OPT.units === 'mph' ? (m / 1609.34).toFixed(1) + ' mi' : (m / 1000).toFixed(1) + ' km';
    const row2 = el('div', 'row'), go = el('button', 'b', 'DRIVE'), again = el('button', 'b g', 'RESTART');
    go.type = again.type = 'button';
    go.onclick = () => { go.blur(); pendingRoute = t.cities[at].id; raceSelectedCar(); };
    again.onclick = () => { if (again.dataset.sure) { RUN.resetTour(); paintTour(); } else { again.dataset.sure = 1; again.textContent = 'SURE?'; } };
    row2.append(go, again);
    panel.replaceChildren(el('h3', '', 'WORLD TOUR' + (t.lap ? '  ·  LAP ' + (t.lap + 1) : '')), list, bar,
      el('p', '', `${dist(Math.max(0, t.legLength - t.legDist))} left in this city  ·  ${dist(t.total)} toured`), row2);
    list.children[at]?.scrollIntoView({ block: 'nearest' });
  }
  RUN.onChange = paintTour;
  watchLoad();
  paintTour();
  paintDock();
})();
