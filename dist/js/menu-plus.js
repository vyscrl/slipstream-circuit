'use strict';
// ---------- garage browser, settings and World Tour panel ----------
(() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const css = el('style');
  css.textContent = `
#allCars{padding:max(18px,env(safe-area-inset-top)) max(26px,env(safe-area-inset-right)) max(18px,env(safe-area-inset-bottom)) max(26px,env(safe-area-inset-left));overflow:hidden;display:grid;grid-template-columns:minmax(0,27fr) minmax(0,73fr);grid-template-rows:auto minmax(0,1fr);gap:14px 20px;
  background:radial-gradient(ellipse 80% 55% at 50% -10%,rgba(240,179,94,.09),transparent 65%),radial-gradient(ellipse 70% 55% at 10% 110%,rgba(120,145,180,.07),transparent 65%),#08090d;backdrop-filter:none}
#allCars.hide{display:none!important}
.gb-head{grid-column:1/-1;display:flex;gap:10px;align-items:center;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,.1);flex-wrap:wrap}
.gb-head h2{font-size:20px;font-weight:800;font-style:italic;letter-spacing:.26em;line-height:1;display:flex;align-items:center;gap:12px;color:#f8f7f4}
.gb-head h2::before{content:"";display:inline-block;width:4px;height:18px;border-radius:2px;background:#f0b35e}
.gb-count{font-size:9.5px;font-weight:700;letter-spacing:.2em;color:var(--mute);padding:4px 10px;border-radius:99px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08)}
.gb-head input{font:inherit;font-size:12px;color:inherit;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:7px 13px;width:190px;user-select:text}
.gb-head input:focus{outline:none;border-color:var(--hot);background:rgba(255,255,255,.09)}
.gb-head .x,.gb-rand{padding:7px 14px;border-radius:7px;font-size:10.5px;font-weight:700;letter-spacing:.2em;border:1px solid rgba(255,255,255,.16);transition:border-color .14s,background .14s}
.gb-rand{margin-left:auto;background:rgba(240,179,94,.12);border-color:rgba(240,179,94,.38);color:#f7d08a}
.gb-head .x:hover,.gb-rand:hover{border-color:var(--hot);background:rgba(240,179,94,.2)}

.gb-hero{display:flex;flex-direction:column;min-height:0;border-radius:14px;border:1px solid rgba(255,255,255,.12);background:linear-gradient(180deg,#12141b,#0c0e14);overflow:hidden}
.gb-shot{position:relative;flex:0 0 34%;min-height:132px;overflow:hidden;background:#0e1017;container-type:size}
.gb-art{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(max(100cqw,177cqh),128cqw);aspect-ratio:328/185;background-repeat:no-repeat}
.gb-shot::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,9,13,.12),transparent 42%,#0f1118 98%)}
.gb-tier{position:absolute;left:12px;top:12px;z-index:1;padding:3px 9px;border-radius:99px;font-size:8.5px;font-weight:800;letter-spacing:.2em;background:rgba(8,9,13,.8);border:1px solid rgba(255,255,255,.18);color:#f8f7f4}
.gb-tier[data-t=HYPER]{border-color:#f0b35e;color:#f7d08a}
.gb-tier[data-t=SUPER]{border-color:rgba(255,255,255,.45);color:#fff}
.gb-tier[data-t=SPORTS]{border-color:rgba(255,255,255,.28);color:rgba(248,247,244,.86)}
.gb-tier[data-t=CLASSIC]{border-color:#c8a478;color:#f3dec0}
.gb-hero-fav{position:absolute;right:11px;top:10px;z-index:2;width:32px;height:32px;border-radius:50%;background:rgba(8,9,13,.78);border:1px solid rgba(255,255,255,.18);font-size:15px;line-height:1;transition:transform .12s,border-color .12s}
.gb-hero-fav:hover{transform:scale(1.08);border-color:var(--hot)}
.gb-hero-fav.on{color:#f0b35e;border-color:#f0b35e}
.gb-info{display:flex;flex-direction:column;gap:8px;padding:0 16px 16px;margin-top:-20px;position:relative;flex:1;min-height:0;overflow-y:auto;scrollbar-width:none}
.gb-maker{font-size:9.5px;font-weight:700;letter-spacing:.34em;color:var(--hot);text-transform:uppercase}
.gb-info h3{font-size:clamp(19px,2.1vw,28px);font-weight:800;font-style:italic;line-height:1.06;text-transform:uppercase;text-shadow:0 2px 14px rgba(0,0,0,.85)}
.gb-tag{font-size:11px;color:rgba(248,247,244,.68);line-height:1.38}
.gb-pills{display:flex;flex-wrap:wrap;gap:5px}
.gb-pills span{padding:3px 8px;border-radius:99px;font-size:8.5px;font-weight:700;letter-spacing:.14em;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);color:rgba(248,247,244,.88)}
.gb-pills span:nth-child(1){background:rgba(240,179,94,.14);border-color:rgba(240,179,94,.36);color:#f7d08a}
.gb-paints{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px}
.gb-paints button{width:18px;height:18px;border-radius:50%;border:1.5px solid rgba(255,255,255,.26);transition:transform .12s,border-color .12s}
.gb-paints button.on{border-color:#fff;transform:scale(1.2)}
.gb-paints small{font-size:9.5px;color:var(--mute);letter-spacing:.08em;margin-left:4px;text-transform:uppercase}
.gb-hstats{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
.gb-hrow{display:grid;grid-template-columns:54px 1fr auto;gap:8px;align-items:center;font-size:9px;font-weight:700;letter-spacing:.16em;color:var(--mute)}
.gb-hrow u{height:3px;border-radius:2px;background:rgba(255,255,255,.1);text-decoration:none;overflow:hidden}
.gb-hrow u s{display:block;height:100%;background:linear-gradient(90deg,var(--hot),#fff)}
.gb-hrow b{color:var(--ink);font-size:10.5px;letter-spacing:.02em;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.gb-hrow b em{font-style:normal;font-size:9px;margin-left:4px}
.gb-hrow b em.up{color:#9ef0b8}.gb-hrow b em.dn{color:#f09090}
.gb-credit{font-size:9px;color:rgba(248,247,244,.38);line-height:1.3}
.gb-actions{margin-top:auto;display:grid;grid-template-columns:1fr auto;gap:8px;padding-top:4px}
.gb-select{padding:11px 14px;border-radius:8px;font-size:12px;font-weight:800;font-style:italic;letter-spacing:.2em;color:#0c0d11;background:linear-gradient(135deg,#f8f7f4,#f0d098)}
.gb-drive{padding:11px 15px;border-radius:8px;font-size:11.5px;font-weight:700;letter-spacing:.18em;color:#f8f7f4;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.18)}
.gb-select:hover,.gb-drive:hover{filter:brightness(1.09)}

.gb-side{display:flex;flex-direction:column;gap:10px;min-height:0}
.seg{display:flex;flex-wrap:wrap;gap:5px}.seg button{padding:5px 11px;border-radius:99px;font-size:9.5px;font-weight:700;letter-spacing:.12em;color:rgba(248,247,244,.68);background:rgba(255,255,255,.06);transition:background .12s,color .12s}
.seg button:hover{color:#fff;background:rgba(255,255,255,.12)}
.seg button.on{background:#f8f7f4;color:#090a0d}
.gb-brands{display:flex;flex-direction:column;gap:6px}
.gb-brands .seg button i{font-style:normal;opacity:.55;margin-left:4px;font-size:8.5px}
.gb-grid{flex:1;overflow-y:auto;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:9px;grid-auto-rows:max-content;align-content:start;min-height:0;padding:2px 4px 18px;scrollbar-width:thin}
.gb-card{position:relative;border-radius:9px;border:1px solid rgba(255,255,255,.1);background:#101219;overflow:hidden;content-visibility:auto;contain-intrinsic-size:148px 142px;transition:border-color .14s,transform .16s cubic-bezier(.2,.8,.2,1),box-shadow .16s}
.gb-card:hover,.gb-card.hl{border-color:#f0b35e;box-shadow:0 0 0 1px #f0b35e,0 8px 20px rgba(0,0,0,.5);transform:translateY(-2px)}
.gb-card.on{border-color:#fff;box-shadow:0 0 0 1px #fff,0 8px 24px rgba(240,179,94,.28)}
.gb-card.on::before{content:"ACTIVE";position:absolute;left:6px;top:6px;z-index:2;padding:2px 6px;border-radius:99px;font-size:7.5px;font-weight:800;letter-spacing:.14em;color:#0c0d11;background:linear-gradient(135deg,#f8f7f4,#f0d098)}
.gb-pick{display:block;width:100%;text-align:left;padding:0 0 7px}
.gb-pick i{display:block;aspect-ratio:16/10;background:#141720 center/cover no-repeat}
.gb-pick small{display:flex;justify-content:space-between;align-items:center;padding:5px 8px 0;font-size:7.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--hot)}
.gb-pick small em{font-style:normal;color:rgba(248,247,244,.52);letter-spacing:.08em}
.gb-pick b{display:block;padding:1px 8px 0;font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#f8f7f4}
.gb-mini{display:flex;justify-content:space-between;padding:3px 8px 0;font-size:8.5px;color:var(--mute);font-variant-numeric:tabular-nums;font-weight:600}
.gb-fav{position:absolute;right:5px;top:5px;z-index:2;width:23px;height:23px;border-radius:50%;background:rgba(8,9,13,.76);font-size:12px;line-height:1}
.gb-fav.on{color:#f0b35e}
.gb-none{grid-column:1/-1;color:var(--mute);padding:30px 0;text-align:center}
.gb-none button{display:block;margin:12px auto 0;padding:8px 14px;border-radius:7px;font-size:11px;font-weight:800;letter-spacing:.18em;color:var(--ink);border:1px solid rgba(255,255,255,.2)}
#allCars:focus{outline:none}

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
@media (max-width:960px),(max-height:600px){
  #allCars{padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));grid-template-columns:minmax(0,34fr) minmax(0,66fr);gap:8px 10px}
  .gb-head{gap:6px;padding-bottom:6px}
  .gb-head h2{font-size:15px}
  .gb-head input{width:140px;padding:6px 10px}
  .gb-head .x,.gb-rand{padding:6px 9px;font-size:10px;letter-spacing:.1em}
  .gb-count,.gb-credit,.gb-tag{display:none}
  .gb-info{padding:0 10px 10px;gap:5px}
  .gb-info h3{font-size:16px}
  .gb-hstats{padding:6px 8px;gap:4px}
  .gb-actions{position:sticky;bottom:-10px;margin-bottom:-10px;padding:6px 0 10px;background:#0a0c1a;gap:5px}
  .gb-select,.gb-drive{padding:8px 6px;font-size:10.5px;letter-spacing:.08em}
  .seg{gap:3px}.seg button{padding:5px 7px;font-size:9px;letter-spacing:.04em}
  .gb-grid{grid-template-columns:repeat(auto-fill,minmax(136px,1fr));gap:6px}
  .side .pair{flex-direction:column;gap:4px}.side .pair button{flex:1 0 32px}
}
@media (max-height:600px){
  .gb-brands{gap:4px}.gb-brands .seg{flex:none;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.gb-brands .seg button{flex:none}
  .gb-shot{flex-basis:30%;min-height:96px}
  .gb-head input{width:108px}
  .gb-paints small{display:none}.gb-paints button{width:16px;height:16px}
}
/* backdrop blur over the live showroom cost about 3 ms at p95 every frame; a denser tint reads the same */
.glass{backdrop-filter:none;-webkit-backdrop-filter:none;background:rgba(11,10,24,.76)}
#pause{backdrop-filter:none;background:rgba(3,2,12,.78)}
#optDialog .seg button{min-height:28px}
@media (pointer:coarse){
  .seg button{min-height:34px;min-width:40px}
  .gb-head input,.gb-head .x,.gb-rand,.gb-select,.gb-drive{min-height:40px}
  .gb-fav{width:34px;height:34px}
  .gb-paints button{width:28px;height:28px}
  .paint .sw{width:32px;height:32px}
  #traffic button,#brands button{min-height:36px}
  .opt-row select{min-height:40px}
  #optDialog .seg button{min-height:38px;padding:6px 12px}
  #optDialog .done{min-height:42px}
}
@media (pointer:coarse) and (max-height:600px){
  .gb-shot{flex-basis:22%;min-height:74px}
  .gb-hstats{gap:2px;padding:5px 8px}
  .gb-paints button{width:26px;height:26px}
}
/* the tour panel stands where the next-car arrow is; drop both arrows under it */
@media (min-width:1101px) and (min-height:641px){#menu:has(#tourPanel:not(.hide)) .arrow{top:auto;bottom:186px;height:56px}}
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
/* upright phone: one column, preview on top, sorting and filters as sideways strips */
@media (max-width:600px) and (orientation:portrait){
  #allCars{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr);gap:8px}
  .gb-head h2{order:0;flex:1}.gb-head .x{order:1}
  .gb-head input{order:2;flex:1 1 60%;width:0}.gb-rand{order:3;margin-left:0}
  .gb-head .seg{order:4;flex:0 0 100%;min-width:0;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.gb-head .seg button{flex:none}
  .gb-hero{display:grid;grid-template-columns:minmax(0,40fr) minmax(0,60fr);clip-path:none;border-radius:10px}
  .gb-shot{min-height:0;height:100%}
  .gb-hero-fav{right:6px;top:auto;bottom:6px}
  .gb-info{margin-top:0;padding:8px 10px;overflow:visible}
  .gb-pills,.gb-paints small{display:none}
  .gb-paints{gap:5px}.gb-paints button{width:26px;height:26px}
  .paint{max-width:200px}
  .gb-hrow{grid-template-columns:52px 1fr auto;gap:5px}
  .gb-actions{position:static;margin:0;padding:2px 0 0;background:none}
  .gb-brands .seg{flex:none;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.gb-brands .seg button{flex:none}
  .gb-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
`;
  document.head.append(css);

  // ----- garage browser: hero preview + filters + compare deltas + full keyboard nav -----
  // ----- curated roster: only the sharpest, highest-detail & most iconic cars -----
  const FEATURED_CARS = new Set([
    'sian', 'm2', 'supra', 'huracanf', 'gtr', 'm8', 'amgbs', 'c8', 'db11', 'f488',
    'sf90', 'enzo', 'p1', 'm570', 'aventador', 'countach', 'gt3', 'p911', 'r8', 'r34',
  ]);
  const stripEl = document.getElementById('strip');
  if (stripEl && typeof CAR_SPECS !== 'undefined') {
    [...stripEl.children].forEach((node, i) => {
      if (CAR_SPECS[i] && !FEATURED_CARS.has(CAR_SPECS[i].id)) node.style.display = 'none';
    });
  }
  const SORTS = [['line-up', 'LINE-UP'], ['top', 'TOP SPEED'], ['zero', '0–60'], ['hp', 'POWER'], ['pw', 'PWR/WT'], ['lb', 'LIGHTEST']];
  const TIER_FILTERS = [['All', 'ALL'], ['Favourites', '★ FAVS'], ['HYPER', 'HYPER'], ['SUPER', 'SUPER'], ['SPORTS', 'SPORTS'], ['CLASSIC', 'CLASSIC'], ['AWD', 'AWD'], ['RWD', 'RWD'], ['MID', 'MID-ENGINE']];
  const favs = new Set(load('visceralFavs', []));
  let cards = null, grid, search, sort = 'line-up', group = 'All', tier = 'All', none, countEl, hero = null;
  let shownIdx = 0, pickPaintIdx = 0, openNow = false, pickTimer = 0, visibleList = [];
  const box = $('allCars');

  const classify = (s, P) => {
    const t = s.tag || '';
    if (/(197\d|198\d|199\d)/.test(t) || /E30|930|Kenmeri|Miata|RX-7|Camaro 1970/.test(s.name)) return 'CLASSIC';
    if (P.hp >= 780 || P.topMph >= 216 || /SF90|P1|Sian|Countach|Aventador|Enzo|Concept/.test(s.name)) return 'HYPER';
    if (P.hp >= 540 || P.topMph >= 195 || /Huracan|488|570S|GT R|GT3|R8|DB11|Gallardo|Black Series/.test(s.name)) return 'SUPER';
    return 'SPORTS';
  };
  const drivetrainOf = s => /AWD/i.test(s.tag) || /Huracan/.test(s.name) ? 'AWD' : 'RWD';
  const layoutOf = s => /911/.test(s.name) ? 'REAR' : /mid-engine|Huracan|Aventador|458|488|SF90|Enzo|P1|570S|Sian|Countach|Gallardo|C8|R8/i.test(s.name + ' ' + (s.tag || '')) ? 'MID' : /SUV|wagon|Avant|Touring/i.test(s.tag || '') ? 'UTIL' : 'FRONT';
  const pwRatio = P => P.hp / Math.max(1, P.lb / 2000); // hp per short ton
  const useMph = () => typeof units === 'undefined' || units;
  const fmtSpd = mph => useMph() ? Math.round(mph) + ' mph' : Math.round(mph * 1.609344) + ' km/h';
  const fmtWt = lb => useMph() ? Math.round(lb) + ' lb' : Math.round(lb * 0.453592) + ' kg';
  const deltaSpan = (d, fmt, goodPos = true) => {
    if (Math.abs(d) < 0.05) return null;
    const better = goodPos ? d > 0 : d < 0;
    const e = el('em', better ? 'up' : 'dn', (d > 0 ? '+' : '') + fmt(d));
    return e;
  };
  const thumbStyle = (node, id, T, rows) => {
    const at = T.ids.indexOf(id);
    if (at >= 0) Object.assign(node.style, { backgroundImage: `url(${T.src})`, backgroundSize: `${T.cols * 100}% ${rows * 100}%`, backgroundPosition: `${(at % T.cols) / (T.cols - 1) * 100}% ${Math.floor(at / T.cols) / (rows - 1) * 100}%` });
    else node.style.backgroundImage = '';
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

  function buildBrowser() {
    const T = window.THUMBS || { ids: [] }, rows = T.cols ? Math.ceil(T.ids.length / T.cols) : 1;
    const head = el('div', 'gb-head'), close = el('button', 'x', 'CLOSE'), rand = el('button', 'gb-rand', 'RANDOM');
    countEl = el('span', 'gb-count');
    search = el('input'); search.type = 'search'; search.placeholder = 'Search  ( / )'; search.setAttribute('aria-label', 'Search cars');
    search.oninput = arrange;
    search.onkeydown = e => {
      e.stopPropagation();
      if (e.code === 'Escape') showAll(false);
      else if (e.code === 'Enter') { if (visibleList.length) selectCarAt(visibleList[0], e.shiftKey); }
      else if (e.code === 'ArrowDown' && visibleList.length) { e.preventDefault(); search.blur(); focusCard(visibleList[0]); }
    };
    rand.type = close.type = 'button';
    rand.onclick = () => {
      const pool = visibleList.length > 1 ? visibleList.filter(i => i !== shownIdx) : visibleList;
      if (!pool.length) return;
      focusCard(pool[Math.floor(Math.random() * pool.length)]);
    };
    close.onclick = () => showAll(false);
    head.append(el('h2', '', 'GARAGE'), countEl, search, seg(SORTS, sort, v => { sort = v; arrange(); }), rand, close);

    // Hero panel
    const heroBox = el('section', 'gb-hero'), hShot = el('div', 'gb-shot'), hTier = el('span', 'gb-tier'), hFav = el('button', 'gb-hero-fav', '★');
    hFav.type = 'button';
    const hArt = el('div', 'gb-art');
    hShot.append(hArt, hTier, hFav);
    const hInfo = el('div', 'gb-info'), hMaker = el('div', 'gb-maker'), hTitle = el('h3'), hTag = el('p', 'gb-tag'),
      hPills = el('div', 'gb-pills'), hPaints = el('div', 'gb-paints'), hStats = el('div', 'gb-hstats'), hCredit = el('p', 'gb-credit'),
      hAct = el('div', 'gb-actions'), hSel = el('button', 'gb-select', 'SELECT CAR'), hDrv = el('button', 'gb-drive', 'DRIVE NOW');
    hSel.type = hDrv.type = 'button';
    hSel.onclick = () => selectCarAt(shownIdx, false);
    hDrv.onclick = () => selectCarAt(shownIdx, true);
    hFav.onclick = () => toggleFav(cards[shownIdx].s.id);
    hAct.append(hSel, hDrv);
    hInfo.append(hMaker, hTitle, hTag, hPills, hPaints, hStats, hCredit, hAct);
    heroBox.append(hShot, hInfo);
    hero = { hArt, hTier, hFav, hMaker, hTitle, hTag, hPills, hPaints, hStats, hCredit, hSel, T, rows };

    // Filters + brand bar + grid
    const side = el('div', 'gb-side'), brands = el('div', 'gb-brands');
    const tierBar = seg(TIER_FILTERS, tier, v => { tier = v; arrange(); });
    brands.append(tierBar);
    const brandBar = seg([['All', 'ALL'], ...BRANDS.slice(1).map(b => [b.name, b.name.toUpperCase()])], group, v => { group = v; arrange(); });
    brands.append(brandBar);
    // on short screens the brands are one sideways strip; let a plain mouse wheel scroll it
    brandBar.addEventListener('wheel', e => { if (brandBar.scrollWidth > brandBar.clientWidth) { e.preventDefault(); brandBar.scrollLeft += e.deltaX + e.deltaY; } }, { passive: false });

    grid = el('div', 'gb-grid'); none = el('div', 'gb-none', 'No cars match those filters.');
    const clear = el('button', '', 'CLEAR FILTERS'); clear.type = 'button';
    clear.onclick = () => { search.value = ''; tierBar.firstChild.click(); brandBar.firstChild.click(); focusCard(shownIdx); };
    none.append(clear);
    cards = CAR_SPECS.map((s, i) => {
      const P = carPerf(s), cat = classify(s, P), drv = drivetrainOf(s), lay = layoutOf(s), pw = pwRatio(P);
      const node = el('div', 'gb-card'), pick = el('button', 'gb-pick'), art = el('i'), fav = el('button', 'gb-fav', '★');
      pick.type = fav.type = 'button';
      thumbStyle(art, s.id, T, rows);
      const sub = el('small'), drvEl = el('em', '', drv);
      sub.append(makerOf(s), drvEl);
      const mini = el('div', 'gb-mini');
      mini.append(el('span', '', P.hp + ' hp'), el('span', '', fmtSpd(P.topMph)), el('span', '', P.zeroSixty.toFixed(1) + 's'));
      pick.append(art, sub, el('b', '', modelOf(s)), mini);
      // pointermove, not mouseenter: rows scrolling under a resting mouse must not steal the preview from the keyboard
      // a short rest, so crossing other cards on the way to the preview panel does not swap the car
      let rest = 0, touch = false, wasShown = false;
      pick.onpointermove = e => { if (e.pointerType === 'mouse' && shownIdx !== i && !rest) rest = setTimeout(() => { rest = 0; showHero(i); }, 130); };
      pick.onpointerleave = () => { clearTimeout(rest); rest = 0; };
      pick.onpointerdown = e => { touch = e.pointerType === 'touch'; wasShown = shownIdx === i; };
      pick.onfocus = () => { if (shownIdx !== i) showHero(i); };
      // one click equips after a beat, so the garage is still there for the second click of a double-click (drive)
      pick.onclick = e => {
        clearTimeout(pickTimer);
        // touch has no hover: the first tap previews, a second tap on that card takes it
        if (touch && !wasShown) { showHero(i); return; }
        if (e.detail >= 2) selectCarAt(i, true);
        else pickTimer = setTimeout(() => selectCarAt(i, false), 320);
      };
      fav.setAttribute('aria-label', 'Favourite ' + s.name); fav.classList.toggle('on', favs.has(s.id));
      fav.onclick = e => { e.stopPropagation(); toggleFav(s.id); };
      node.append(pick, fav);
      return { node, pickBtn: pick, favBtn: fav, mini, s, i, P, cat, drv, lay, pw };
    });
    // Add live counts to brand pills
    [...brandBar.children].forEach((b, k) => {
      const val = k === 0 ? 'All' : BRANDS[k].name;
      const br = BRANDS.find(x => x.name === val);
      const n = val === 'All' ? cards.filter(c => FEATURED_CARS.has(c.s.id)).length : cards.filter(c => FEATURED_CARS.has(c.s.id) && inBrand(br, c.s)).length;
      if (val !== 'All' && n === 0) b.style.display = 'none';
      b.append(el('i', '', n));
    });

    side.append(brands, grid);
    box.replaceChildren(head, heroBox, side);
    arrange();
  }

  function toggleFav(id) {
    favs.has(id) ? favs.delete(id) : favs.add(id);
    save('visceralFavs', [...favs]);
    if (cards) {
      cards.forEach(c => c.favBtn.classList.toggle('on', favs.has(c.s.id)));
      hero.hFav.classList.toggle('on', favs.has(cards[shownIdx].s.id));
    }
    if (tier === 'Favourites') arrange();
  }

  function selectCarAt(i, driveNow) {
    const paint = i === shownIdx ? pickPaintIdx : i === carIdx ? cur.paintIdx : 0;
    brand = BRANDS[0]; showBrand(brand);
    queueGarageCar(i);
    // paint 0 counts too: the car already equipped may be wearing another colour
    if (paint !== (i === carIdx ? cur.paintIdx : 0)) { flushGarageCar(); setPaint(cur, paint); updateMenu(); }
    showAll(false);
    if (driveNow && typeof raceSelectedCar === 'function') raceSelectedCar();
  }

  function focusCard(i) {
    showHero(i);
    cards[i].pickBtn.focus({ preventScroll: false });
    cards[i].node.scrollIntoView({ block: 'nearest' });
  }

  let prepTimer = 0;
  function showHero(i) {
    if (!cards || !cards[i]) return;
    // start loading a car that is being looked at, so picking it does not wait on the download
    clearTimeout(prepTimer);
    const model = cards[i].s.model;
    if (openNow && model && typeof prepModel === 'function') prepTimer = setTimeout(() => prepModel(model).catch(() => {}), 250);
    if (cards[shownIdx]) cards[shownIdx].node.classList.remove('hl');
    shownIdx = i;
    pickPaintIdx = i === garageCarIndex() && typeof cur !== 'undefined' ? (cur.paintIdx || 0) : 0;
    const c = cards[i], s = c.s, P = c.P;
    c.node.classList.add('hl');
    const eq = cards[garageCarIndex()] || c, eqP = eq.P, isEq = i === eq.i;
    thumbStyle(hero.hArt, s.id, hero.T, hero.rows);
    hero.hTier.textContent = c.cat;
    hero.hTier.dataset.t = c.cat;
    hero.hFav.classList.toggle('on', favs.has(s.id));
    hero.hMaker.textContent = makerOf(s);
    hero.hTitle.textContent = modelOf(s);
    hero.hTag.textContent = s.tag || '';
    const pills = [c.drv, c.lay === 'MID' ? 'MID-ENGINE' : c.lay === 'UTIL' ? 'UTILITY' : c.lay === 'REAR' ? 'REAR-ENGINE' : 'FRONT-ENGINE'];
    if (/hybrid/i.test(s.tag)) pills.push('HYBRID');
    else if (/turbo|supercharged/i.test(s.tag)) pills.push('BOOSTED');
    else pills.push('N/A');
    hero.hPills.replaceChildren(...pills.map(t => el('span', '', t)));

    // Paint swatches
    const paintLabel = el('small', '', s.paints[pickPaintIdx]?.n || '');
    const swatches = (s.paints || []).map((pt, pi) => {
      const sw = el('button', pi === pickPaintIdx ? 'on' : ''); sw.type = 'button';
      sw.title = pt.n; sw.style.background = '#' + pt.c.toString(16).padStart(6, '0');
      sw.onclick = () => {
        pickPaintIdx = pi;
        paintLabel.textContent = pt.n;
        swatches.forEach((b, bi) => b.classList.toggle('on', bi === pi));
      };
      return sw;
    });
    hero.hPaints.replaceChildren(...swatches, paintLabel);

    // 5 comparison spec bars (with deltas vs equipped car)
    const rowsData = [
      ['TOP SPD', (P.topMph - 120) / 145, fmtSpd(P.topMph), isEq ? null : deltaSpan(useMph() ? P.topMph - eqP.topMph : (P.topMph - eqP.topMph) * 1.609344, v => Math.round(v), true)],
      ['0–60', (7.4 - P.zeroSixty) / 5.2, P.zeroSixty.toFixed(1) + ' s', isEq ? null : deltaSpan(P.zeroSixty - eqP.zeroSixty, v => v.toFixed(1) + 's', false)],
      ['POWER', P.hp / 1000, P.hp + ' hp', isEq ? null : deltaSpan(P.hp - eqP.hp, v => Math.round(v), true)],
      ['PWR/WT', c.pw / 1050, Math.round(c.pw) + ' hp/t', isEq ? null : deltaSpan(c.pw - eq.pw, v => Math.round(v), true)],
      ['WEIGHT', (P.lb - 1500) / 3500, fmtWt(P.lb), isEq ? null : deltaSpan(useMph() ? P.lb - eqP.lb : (P.lb - eqP.lb) * 0.453592, v => Math.round(v), false)],
    ];
    hero.hStats.replaceChildren(...rowsData.map(([label, fill, value, delta]) => {
      const r = el('div', 'gb-hrow'), bar = el('u'), inner = el('s'), val = el('b', '', value);
      inner.style.width = Math.round(clamp(fill, 0.05, 1) * 100) + '%';
      bar.append(inner);
      if (delta) val.append(delta);
      r.append(el('span', '', label), bar, val);
      return r;
    }));
    hero.hCredit.textContent = s.credit || '';
    hero.hSel.textContent = isEq ? 'EQUIPPED' : 'SELECT CAR';
  }

  function arrange() {
    const q = search.value.trim().toLowerCase();
    const brandOf = BRANDS.find(b => b.name === group);
    const key = { top: c => -c.P.topMph, zero: c => c.P.zeroSixty, hp: c => -c.P.hp, pw: c => -c.pw, lb: c => c.P.lb }[sort];
    const passTier = c => {
      if (tier === 'All') return true;
      if (tier === 'Favourites') return favs.has(c.s.id);
      if (tier === 'AWD' || tier === 'RWD') return c.drv === tier;
      if (tier === 'MID') return c.lay === 'MID';
      return c.cat === tier;
    };
    const shown = cards.filter(c => FEATURED_CARS.has(c.s.id) && passTier(c) && (group === 'All' || inBrand(brandOf, c.s)) && (!q || (makerOf(c.s) + ' ' + c.s.name + ' ' + c.s.tag + ' ' + c.cat + ' ' + c.drv).toLowerCase().includes(q)));
    if (key) shown.sort((a, b) => key(a) - key(b));
    visibleList = shown.map(c => c.i);
    if (countEl) countEl.textContent = `${shown.length} / ${FEATURED_CARS.size}`;
    grid.replaceChildren(...shown.map(c => c.node), ...(shown.length ? [] : [none]));
    if (visibleList.length && !visibleList.includes(shownIdx)) showHero(visibleList[0]);
    // a removed card takes the focus with it; keep the keyboard in the garage
    if (openNow && document.activeElement === document.body) box.focus();
  }

  // Keyboard navigation across the whole garage browser (works even when search isn't focused)
  box.tabIndex = -1; // clicks on empty space leave the focus here, not on the page
  box.addEventListener('keydown', e => {
    if (!openNow) return;
    if (e.target === search) return;
    e.stopPropagation();
    if (e.code === 'Escape') { e.preventDefault(); showAll(false); return; }
    if (e.key === '/') { e.preventDefault(); search.focus(); return; }
    // a focused button (CLOSE, a filter, a star) keeps its own Enter and Space
    if ((e.code === 'Enter' || e.code === 'Space') && e.target.closest('button:not(.gb-pick)')) return;
    if (e.code === 'Enter') {
      e.preventDefault();
      const on = cards.findIndex(c => c.pickBtn === e.target); // the focused card wins over a resting mouse
      if (visibleList.length) selectCarAt(on < 0 ? shownIdx : on, e.shiftKey);
      return;
    }
    const step = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: -2, KeyW: -2, ArrowDown: 2, KeyS: 2 }[e.code];
    if (!step || !visibleList.length) return;
    e.preventDefault();
    let at = visibleList.indexOf(shownIdx);
    if (at < 0) at = 0;
    else if (Math.abs(step) === 1) at = (at + step + visibleList.length) % visibleList.length;
    else {
      const top0 = cards[visibleList[0]].node.offsetTop;
      const cols = visibleList.filter(i => cards[i].node.offsetTop === top0).length || 1;
      const to = at + (step > 0 ? cols : -cols);
      if (to >= 0 && to < visibleList.length) at = to;
      else if (step > 0 && Math.floor(at / cols) < Math.floor((visibleList.length - 1) / cols)) at = visibleList.length - 1;
    }
    focusCard(visibleList[at]);
  });

  showAll = on => {
    openNow = !!on;
    clearTimeout(pickTimer);
    box.classList.toggle('hide', !on);
    for (const e of box.parentElement.children) if (e !== box) e.inert = openNow; // Tab must not reach RACE behind the garage
    if (!on) { document.activeElement?.blur(); return; }
    if (!cards) buildBrowser();
    const curIdx = garageCarIndex();
    for (const c of cards) {
      c.node.classList.toggle('on', c.i === curIdx);
      c.mini.children[1].textContent = fmtSpd(c.P.topMph);
    }
    showHero(visibleList.includes(curIdx) ? curIdx : (visibleList[0] ?? curIdx));
    if (visibleList.includes(curIdx)) { cards[curIdx].node.scrollIntoView({ block: 'center' }); cards[curIdx].pickBtn.focus({ preventScroll: true }); }
    else box.focus();
  };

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

  const side = document.querySelector('.side'), pair = el('div', 'pair'), options = el('button', 'glass', 'OPTIONS');
  options.type = 'button'; options.onclick = () => dialog.showModal();
  options.onkeydown = e => e.stopPropagation();
  pair.append($('btnAll'), options);
  side.prepend(pair);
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
