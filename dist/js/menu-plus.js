'use strict';
// ---------- garage browser, settings and World Tour panel ----------
(() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const css = el('style');
  css.textContent = `
#allCars{padding:0;overflow:hidden;display:flex;flex-direction:column}
.gb-head{display:flex;gap:12px;align-items:center;padding:20px 30px 10px;flex-wrap:wrap}
.gb-head h2{font-style:italic;letter-spacing:.2em;margin-right:8px}
.gb-head input{font:inherit;color:inherit;background:rgba(255,255,255,.08);border:1px solid var(--line);border-radius:8px;padding:9px 14px;width:220px;user-select:text}
.gb-head .x{margin-left:auto}
.seg{display:flex;flex-wrap:wrap;gap:4px}.seg button{padding:8px 12px;border-radius:7px;font-size:11px;font-weight:800;letter-spacing:.08em;background:rgba(255,255,255,.07)}
.seg button.on{background:linear-gradient(100deg,var(--hot),var(--amber));color:#1a0710}
.gb-brands{padding:0 30px 10px}
.gb-grid{flex:1;overflow-y:auto;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:12px;grid-auto-rows:max-content;align-content:start;min-height:0;padding:4px 30px 30px}
.gb-card{position:relative;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,.04);overflow:hidden;content-visibility:auto;contain-intrinsic-size:236px 232px}
.gb-card:hover{border-color:var(--amber)}.gb-card.on{border-color:#fff;box-shadow:0 0 22px rgba(255,47,109,.5)}
.gb-pick{display:block;width:100%;text-align:left;padding:0 0 10px}
.gb-pick i{display:block;aspect-ratio:16/9;background:#141022 center/cover no-repeat}
.gb-pick small{display:block;padding:8px 12px 0;font-size:9px;letter-spacing:.22em;text-transform:uppercase;color:var(--amber)}
.gb-pick b{display:block;padding:0 12px;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gb-stats{display:grid;grid-template-columns:52px 1fr 62px;gap:4px 8px;align-items:center;padding:8px 12px 0;font-size:10px;color:var(--mute);font-weight:700}
.gb-stats u{height:4px;background:var(--line);text-decoration:none;overflow:hidden}.gb-stats u s{display:block;height:100%;background:linear-gradient(90deg,var(--hot),var(--amber))}
.gb-stats span{text-align:right;color:var(--ink)}
.gb-fav{position:absolute;right:8px;top:8px;width:32px;height:32px;border-radius:50%;background:rgba(7,9,20,.75);font-size:17px;line-height:1}
.gb-fav.on{color:#ffb02e}
.gb-none{grid-column:1/-1;color:var(--mute);padding:30px 0}

#optDialog{position:fixed;inset:0;margin:auto;width:min(620px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;border:1px solid rgba(79,230,255,.35);border-radius:16px;padding:22px 26px;color:var(--ink);background:linear-gradient(180deg,#12162e,#090a18)}
#optDialog::backdrop{background:rgba(3,2,12,.75)}
#optDialog h2{font-style:italic;letter-spacing:.3em;font-size:18px;margin-bottom:8px}
.opt-row{display:grid;grid-template-columns:150px 1fr;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line);font-size:11px;font-weight:800;letter-spacing:.2em}
.opt-row small{display:block;margin-top:3px;font-weight:600;letter-spacing:.04em;color:var(--mute)}
.opt-row select{font:inherit;color:inherit;background:#1a1e3a;border:1px solid var(--line);border-radius:7px;padding:8px}
#optDialog .done{display:block;margin:14px 0 0 auto}
.side .pair{display:flex;gap:8px}.side .pair button{flex:1;height:32px;border-radius:9px;font-size:11px;font-weight:800;letter-spacing:.18em}
.side #btnAll{height:32px}

#tourPanel{position:absolute;right:262px;top:70px;width:204px;border-radius:12px;padding:12px 14px;font-size:11px}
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
@media (max-width:860px){.gb-head,.gb-brands{padding-left:14px;padding-right:14px}.gb-grid{padding:4px 14px 20px;grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}.gb-head input{width:100%}.gb-stats{grid-template-columns:40px 1fr 54px}.side .pair{flex-direction:column;gap:4px}}
`;
  document.head.append(css);

  // ----- garage browser: built once, then only shown, filtered and re-ordered -----
  const SORTS = [['line-up', 'GARAGE'], ['top', 'TOP SPEED'], ['zero', '0–60'], ['hp', 'POWER'], ['lb', 'LIGHTEST']];
  const favs = new Set(load('visceralFavs', []));
  let cards = null, grid, search, sort = 'line-up', group = 'All', none;
  const box = $('allCars');

  function seg(items, current, pick) {
    const e = el('div', 'seg');
    for (const [value, label] of items) {
      const b = el('button', value === current ? 'on' : '', label); b.type = 'button';
      b.onclick = () => { [...e.children].forEach(c => c.classList.toggle('on', c === b)); pick(value); };
      e.append(b);
    }
    return e;
  }

  function buildBrowser() {
    const head = el('div', 'gb-head'), close = el('button', 'x', 'CLOSE');
    search = el('input'); search.type = 'search'; search.placeholder = 'Search cars'; search.setAttribute('aria-label', 'Search cars');
    search.oninput = arrange;
    search.onkeydown = e => { e.stopPropagation(); if (e.code === 'Escape') showAll(false); if (e.code === 'Enter') cards.find(c => !c.node.classList.contains('hide') && c.node.isConnected)?.pick(); };
    close.onclick = () => showAll(false);
    head.append(el('h2', '', 'GARAGE'), search, seg(SORTS, sort, v => { sort = v; arrange(); }), close);
    const brands = el('div', 'gb-brands');
    brands.append(seg([['All', 'ALL'], ['Favourites', '★ FAVOURITES'], ...BRANDS.slice(1).map(b => [b.name, b.name.toUpperCase()])], group, v => { group = v; arrange(); }));
    grid = el('div', 'gb-grid'); none = el('div', 'gb-none', 'No cars match.');
    const T = window.THUMBS || { ids: [] }, rows = T.cols ? Math.ceil(T.ids.length / T.cols) : 1;
    cards = CAR_SPECS.map((s, i) => {
      const P = carPerf(s), node = el('div', 'gb-card'), pick = el('button', 'gb-pick'), art = el('i'), fav = el('button', 'gb-fav', '★');
      pick.type = fav.type = 'button';
      const at = T.ids.indexOf(s.id);
      if (at >= 0) Object.assign(art.style, { backgroundImage: `url(${T.src})`, backgroundSize: `${T.cols * 100}% ${rows * 100}%`, backgroundPosition: `${(at % T.cols) / (T.cols - 1) * 100}% ${Math.floor(at / T.cols) / (rows - 1) * 100}%` });
      const stats = el('div', 'gb-stats');
      for (const [label, fill, value] of [['TOP', (P.topMph - 135) / 150, P.topMph + ' mph'], ['0–60', (7.2 - P.zeroSixty) / 5, P.zeroSixty.toFixed(1) + ' s'], ['POWER', P.hp / 1000, P.hp + ' hp'], ['WEIGHT', (P.lb - 1500) / 3500, P.lb + ' lb']]) {
        const bar = el('u'), f = el('s'); f.style.width = Math.round(clamp(fill, 0.04, 1) * 100) + '%'; bar.append(f);
        stats.append(el('em', '', label), bar, el('span', '', value));
      }
      pick.append(art, el('small', '', makerOf(s)), el('b', '', modelOf(s)), stats);
      const choose = () => { brand = BRANDS[0]; showBrand(brand); queueGarageCar(i); showAll(false); };
      pick.onclick = choose;
      fav.setAttribute('aria-label', 'Favourite ' + s.name); fav.classList.toggle('on', favs.has(s.id));
      fav.onclick = () => { favs.has(s.id) ? favs.delete(s.id) : favs.add(s.id); fav.classList.toggle('on', favs.has(s.id)); save('visceralFavs', [...favs]); if (group === 'Favourites') arrange(); };
      node.append(pick, fav);
      return { node, s, i, P, pick: choose };
    });
    box.replaceChildren(head, brands, grid);
    arrange();
  }

  function arrange() {
    const q = search.value.trim().toLowerCase();
    const brandOf = BRANDS.find(b => b.name === group);
    const key = { top: c => -c.P.topMph, zero: c => c.P.zeroSixty, hp: c => -c.P.hp, lb: c => c.P.lb }[sort];
    const shown = cards.filter(c => (group === 'Favourites' ? favs.has(c.s.id) : group === 'All' || inBrand(brandOf, c.s)) && (!q || (c.s.name + ' ' + c.s.tag).toLowerCase().includes(q)));
    if (key) shown.sort((a, b) => key(a) - key(b));
    grid.replaceChildren(...shown.map(c => c.node), ...(shown.length ? [] : [none]));
  }

  showAll = on => {
    box.classList.toggle('hide', !on); if (!on) { document.activeElement?.blur(); return; }
    if (!cards) buildBrowser();
    for (const c of cards) c.node.classList.toggle('on', c.i === garageCarIndex());
    cards[garageCarIndex()].node.scrollIntoView({ block: 'center' });
  };

  // ----- settings -----
  const dialog = el('dialog'); dialog.id = 'optDialog';
  const row = (label, hint, control) => { const r = el('div', 'opt-row'), l = el('div', '', label); if (hint) l.append(el('small', '', hint)); r.append(l, control); return r; };
  const choice = (name, items, after) => seg(items, OPT[name], v => { OPT[name] = v; OPT.save(); after && after(v); });
  const onOff = (name, after) => choice(name, [[true, 'ON'], [false, 'OFF']], after);
  const time = el('select'); time.setAttribute('aria-label', 'Time of day');
  time.append(new Option('Route default', 'route'), ...TODS.map((t, i) => new Option(t.name, i)));
  time.value = OPT.time;
  time.onchange = () => { OPT.time = time.value; OPT.save(); todIdx(OPT.tod() ?? W.map.tod); };
  const done = el('button', 'b done', 'DONE'); done.type = 'button'; done.onclick = () => dialog.close();
  dialog.append(el('h2', '', 'OPTIONS'),
    row('GRAPHICS', 'Auto holds 60 fps', choice('quality', [['smooth', 'PERFORMANCE'], ['auto', 'AUTO'], ['sharp', 'SHARP']], () => { prMax = pixelCap(); pr = prMax; if (post) post.setSamples(OPT.quality === 'smooth' ? 0 : 2); resize(); })),
    row('TIME & WEATHER', 'Any route, any sky', time),
    row('CAMERA', 'V swaps while driving', choice('camera', [['auto', 'AUTO'], ['0', 'COCKPIT'], ['1', 'HOOD'], ['2', 'CHASE'], ['3', 'FAR']])),
    row('UNITS', '', choice('units', [['mph', 'MPH'], ['kmh', 'KM/H']], v => { units = v === 'mph' ? 1 : 0; })),
    row('VOLUME', '', choice('volume', [[0, 'MUTE'], [0.4, 'LOW'], [1, 'NORMAL'], [1.5, 'LOUD']], v => { if (snd.master) snd.master.gain.value = 0.5 * v; })),
    row('TOUR LEG', 'Distance per city', choice('leg', [[2, '2 MI'], [3, '3 MI'], [5, '5 MI'], [10, '10 MI']], () => paintTour())),
    row('ROUTE MAP', '', onOff('map')),
    row('TRIP FIGURES', '', onOff('trip')),
    row('TRAFFIC WARNINGS', 'Side and braking cues', onOff('alerts')),
    row('FRAME RATE', '', onOff('fps')),
    done);
  document.body.append(dialog);
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('close', () => setTimeout(() => document.activeElement?.blur(), 0));

  const side = document.querySelector('.side'), pair = el('div', 'pair'), options = el('button', 'glass', 'OPTIONS');
  options.type = 'button'; options.onclick = () => dialog.showModal();
  options.onkeydown = e => e.stopPropagation();
  pair.append($('btnAll'), options);
  side.prepend(pair);
  // the pause card can open the same options
  const pauseOptions = el('button', 'b g', 'OPTIONS'); pauseOptions.type = 'button'; pauseOptions.onclick = () => dialog.showModal();
  $('pause').querySelector('.row').append(pauseOptions);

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
  paintTour();
})();
