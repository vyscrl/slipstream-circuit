'use strict';
// ---------- runs: a crash never ends one. World Tour drives city to city. Score stays distance only: no near-miss or cutting-up bonus. ----------
const RUN = (() => {
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const HARD = 8, legLength = () => (OPT.leg || 3) * 1609.34; // closing speed (m/s) that counts as a crash; metres driven in each tour city
  const TOUR = ['rio', 'miami', 'nyc', 'london', 'paris', 'dubai', 'hongkong', 'tokyo', 'sydney', 'sf']; // eastward; cities without a map are skipped
  const KMH = 3.6, MPH = 2.23694, MILE = 1609.34;
  const GOALS = [
    ['Drive 1 mile without a crash', r => r.clean / MILE], ['Reach 150 mph', r => r.top * MPH / 150], ['Stay above 100 mph for 20 seconds', r => r.fastBest / 20],
    ['Drive 3 miles without a crash', r => r.clean / (3 * MILE)], ['Last 3 minutes', r => r.time / 180], ['Reach 180 mph', r => r.top * MPH / 180],
    ['Finish a timed lap without a crash', r => r.laps], ['Stay above 130 mph for 30 seconds', r => r.fasterBest / 30], ['Drive 8 miles without a crash', r => r.clean / (8 * MILE)],
  ];
  // Free Run ('cruise') is the default mode; migrate older saves once
  const saved = (() => { try { if (!localStorage.getItem('visceralCruiseDefault')) { localStorage.setItem('visceralCruiseDefault', '1'); localStorage.setItem('visceralMode', JSON.stringify('cruise')); } } catch (e) {} return load('visceralMode', 'cruise'); })();
  const R = { mode: ['run', 'tour'].includes(saved) ? saved : 'cruise', over: false, r: null };
  const fresh = () => ({ dist: 0, clean: 0, time: 0, fast: 0, fastBest: 0, faster: 0, fasterBest: 0, laps: 0 });
  let goal = load('visceralGoal', 0) | 0, live = false, card, bar, crashed = 0, savedAt = 0, record = false;
  const START_LINE = 80;
  let lap, lapReadout;
  const resetLap = () => { lap = { s: null, elapsed: 0, progress: 0, active: false }; };
  const lapTime = seconds => {
    const ms = Math.round(seconds * 1000);
    return Math.floor(ms / 60000) + ':' + (ms / 1000 % 60).toFixed(3).padStart(6, '0');
  };
  const lapSlot = () => slot() + ':' + cur.spec.id;
  const tour = Object.assign({ leg: 0, lap: 0, legDist: 0, total: 0 }, load('visceralTour', {}));
  const slot = () => W.map.id + ':' + density; // bests are kept per track and traffic level
  const best = () => load('visceralRuns', {})[slot()] || 0;
  const dist = m => (units ? (m / MILE).toFixed(1) + ' mi' : (m / 1000).toFixed(1) + ' km');
  const cities = () => MAPS.filter(m => m.city).sort((a, b) => (TOUR.indexOf(a.city) + 1 || 99) - (TOUR.indexOf(b.city) + 1 || 99));
  const stop = () => { const c = cities(); return c[tour.leg % c.length]; };
  const touring = () => live && R.mode === 'tour';
  function travel() { // maps are built once per page, so a new city is a reload that drives straight off
    save('visceralTour', tour); try { localStorage.setItem('visceralMap', stop().id); } catch (e) {} // read raw by world.js
    const q = new URLSearchParams(location.search); q.set('map', stop().id); q.delete('tod'); q.set('car', carIdx); q.set('tour', '1'); location.search = q.toString();
  }

  R.start = () => {
    if (R.mode === 'tour' && !W.map.city) { R.mode = 'run'; document.querySelectorAll('#mode button').forEach(b => b.classList.toggle('on', b.dataset.m === 'run')); R.onChange && R.onChange(); } // not saved: the tour stays chosen
    R.r = fresh(); resetLap(); crashed = 0; record = false; live = R.mode !== 'cruise' && (!shotAuto || QS.has('run'));
    card.classList.add('hide'); bar.classList.toggle('hide', !live);
    if (!live) return;
    if (R.mode === 'tour') {
      const leg = cities().findIndex(city => city.id === W.map.id);
      if (tour.leg !== leg) {
        tour.leg = leg;
        tour.legDist = 0;
        save('visceralTour', tour);
      }
      toast('World Tour: ' + W.map.name);
    }
    paint();
  };
  R.stop = () => { live = false; R.over = false; card.classList.add('hide'); bar.classList.add('hide'); save('visceralTour', tour); };
  R.step = dt => {
    if (!live || R.over) return;
    const r = R.r, v = Math.max(0, veh.vf), d = v > 5 ? v * dt : 0; r.time += dt; r.dist += d; r.clean += d;
    r.fast = v * MPH > 100 ? r.fast + dt : 0; r.fastBest = Math.max(r.fastBest, r.fast); r.faster = v * MPH > 130 ? r.faster + dt : 0; r.fasterBest = Math.max(r.fasterBest, r.faster);
    if (crashed && (crashed += dt) > 1.6) { if (stuck()) recover(); if (crashed > 4) crashed = 0; }
    if (r.time - savedAt > 2 || r.time < savedAt) { savedAt = r.time; keep(); }
    if (R.mode === 'run') tickLap(dt);
    if (R.mode === 'tour') { tour.legDist += d; tour.total += d; if (tour.legDist >= legLength()) arrive(); }
    else if (GOALS[goal % GOALS.length][1](r) >= 1) { toast('Goal complete: ' + GOALS[goal % GOALS.length][0]); goal++; save('visceralGoal', goal); r.fast = r.fastBest = r.faster = r.fasterBest = 0; }
    paint();
  };
  function tickLap(dt) {
    if (Math.abs(rq.lat) > WALK) {
      resetLap();
      return;
    }
    const s = wrapS(rq.s - START_LINE);
    const previous = lap.s;
    lap.s = s;
    if (previous === null) return;
    const advance = wrapS(s - previous);
    // A discontinuity can come from respawning, a course cut or a projection jump.
    if (Math.abs(advance) > Math.max(6, Math.abs(veh.vf) * dt * 2 + 1)) {
      resetLap();
      return;
    }
    if (lap.active) {
      lap.elapsed += dt;
      lap.progress += advance;
    }
    if (advance <= 0 || previous >= 0 || s < 0) return;
    if (lap.active && lap.progress >= W.L - 6) {
      R.r.laps++;
      const bests = load('visceralLapBests', {});
      const key = lapSlot();
      if (!bests[key] || lap.elapsed < bests[key]) {
        bests[key] = lap.elapsed;
        save('visceralLapBests', bests);
        lap.best = lap.elapsed;
        toast('Best clean lap · ' + lapTime(lap.elapsed));
      } else {
        toast('Clean lap · ' + lapTime(lap.elapsed));
      }
    }
    lap.active = true;
    lap.progress = 0;
    lap.elapsed = 0;
    lap.best = load('visceralLapBests', {})[lapSlot()] || 0;
  }
  function keep() {
    if (R.mode === 'tour') save('visceralTour', tour);
    const all = load('visceralRuns', {}); if (R.r.dist <= (all[slot()] || 0)) return;
    if (!record && all[slot()] > 500) toast('New best distance');
    record = true; all[slot()] = Math.round(R.r.dist); save('visceralRuns', all);
  }
  function paint() {
    const on = R.mode === 'tour', done = on ? tour.legDist / legLength() : GOALS[goal % GOALS.length][1](R.r);
    const text = on ? `${W.map.name.toUpperCase()}  ·  STOP ${tour.leg % cities().length + 1}/${cities().length}  ·  ${dist(Math.max(0, legLength() - tour.legDist))} TO GO` : GOALS[goal % GOALS.length][0];
    if (bar.firstChild.textContent !== text) bar.firstChild.textContent = text;
    bar.children[1].firstChild.style.width = Math.min(100, done * 100).toFixed(1) + '%';
    lapReadout.hidden = on;
    if (!on) {
      const untilStart = (START_LINE - rq.s + W.L) % W.L;
      const approach = units ? Math.ceil(untilStart * 0.328084) * 10 + ' ft' : Math.ceil(untilStart / 10) * 10 + ' m';
      const label = lap.active
        ? 'LAP ' + lapTime(lap.elapsed) + (lap.best ? '  ·  BEST ' + lapTime(lap.best) : '')
        : 'CLEAN LAP START IN ' + approach;
      if (lapReadout.textContent !== label) lapReadout.textContent = label;
    }
  }
  function arrive() {
    const from = W.map.name, n = cities().length;
    tour.legDist = 0; tour.leg++; if (tour.leg >= n) { tour.leg = 0; tour.lap++; }
    save('visceralTour', tour); R.over = true; // main.js coasts the car to a stop while over
    card.querySelector('h2').textContent = tour.leg ? from.toUpperCase() + ' CLEARED' : 'AROUND THE WORLD';
    card.querySelector('.big').textContent = stop().name;
    card.querySelector('.rows').innerHTML = `<div><span>Stop</span><b>${tour.leg + 1} of ${n}</b></div><div><span>Tour distance</span><b>${dist(tour.total)}</b></div>` + (tour.lap ? `<div><span>World laps</span><b>${tour.lap}</b></div>` : '');
    card.classList.remove('hide'); bar.classList.add('hide');
  }
  R.hit = speed => { // a crash only breaks the clean streak; the run goes on
    if (live && !R.over && speed >= HARD) { R.r.clean = 0; resetLap(); crashed = crashed || 1e-3; }
    return false;
  };
  const lastRunS = () => { roadQuery(veh.x, veh.z, -1, rq); return rq.s; };
  function stuck() { const d = veh.yaw - spawnPose(lastRunS(), 1.8).yaw; return Math.cos(d) < 0.6 || veh.vf < 3; }
  function recover() { // back in lane at a rolling speed, with the road ahead cleared
    crashed = 0; resetLap(); respawn(); veh.vf = 18; veh.gear = 2;
    const at = lastRunS(); for (const c of traffic.cars) { const d = wrapS(c.s - at); if (d > -30 && d < 45 && Math.abs(c.lat - 1.8) < 2) { c.s = (at + 50 + (c.s % 37)) % W.L; traffic.place(c); } }
  }
  R.key = code => { // true when the key was used here
    if (!R.over) { if (live && code === 'KeyR') { recover(); return true; } return false; }
    if (code === 'Escape') { R.stop(); setPause(true); return true; }
    if (['Enter', 'Space'].includes(code)) travel();
    return true;
  };
  function setMode(m) { R.mode = m; save('visceralMode', m); document.querySelectorAll('#mode button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); R.onChange && R.onChange(); }
  R.tourInfo = () => Object.assign({ cities: cities(), legLength: legLength() }, tour);
  R.resetTour = () => { Object.assign(tour, { leg: 0, lap: 0, legDist: 0, total: 0 }); save('visceralTour', tour); };

  R.init = () => {
    const css = document.createElement('style');
    css.textContent = `#runbar{position:absolute;top:84px;left:50%;transform:translateX(-50%);text-align:center;font-size:11px;font-weight:700;letter-spacing:.12em;white-space:nowrap}
#lapReadout{margin-top:7px;color:#ffd194;font-variant-numeric:tabular-nums}
#runbar i{display:block;height:3px;width:200px;margin:6px auto 0;background:var(--line);overflow:hidden}#runbar i b{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--hot),var(--amber))}
#runcard{position:fixed;inset:0;display:grid;place-items:center;z-index:8;background:radial-gradient(ellipse at center,rgba(6,5,14,.72),rgba(6,5,14,.35));animation:runIn .35s cubic-bezier(.2,.8,.2,1)}@keyframes runIn{from{opacity:0}}
#runcard .in{width:min(360px,calc(100vw - 32px));padding:26px 30px;border-radius:16px;text-align:center}#runcard h2{font-style:italic;letter-spacing:.3em;font-size:16px;color:var(--amber)}
#runcard .big{font-size:56px;font-weight:900;font-style:italic;line-height:1.15;font-variant-numeric:tabular-nums}#runcard .rows{margin:14px 0 20px;font-size:13px}
#runcard .rows div{display:flex;justify-content:space-between;padding:7px 0;border-top:1px solid var(--line)}#runcard .rows span{color:var(--mute)}
#mode{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;margin-top:8px}#mode button{padding:7px 4px;border-radius:7px;font-size:11px;font-weight:700;letter-spacing:.04em;background:rgba(255,255,255,.07)}#mode button.on{background:linear-gradient(100deg,var(--hot),var(--amber));color:#1a0710}
@media (max-height:719px){.map{height:24px}.opts{gap:6px}.opts .glass{padding:7px 12px}}@media (max-width:760px){#runbar{top:128px}}`;
    document.head.appendChild(css);
    bar = document.createElement('div'); bar.id = 'runbar'; bar.className = 'hide'; bar.innerHTML = '<span></span><i><b></b></i><div id="lapReadout"></div>'; lapReadout = bar.lastElementChild; $('hud').appendChild(bar);
    card = document.createElement('div'); card.id = 'runcard'; card.className = 'hide';
    card.innerHTML = '<div class="in glass"><h2></h2><div class="big"></div><div class="rows"></div><div class="row"><button class="b">FLY THERE</button><button class="b g">MENU</button></div><p class="keys"><kbd>Enter</kbd> fly there</p></div>';
    document.body.appendChild(card);
    const [go, menu] = card.querySelectorAll('button'); go.onclick = () => { if (R.over) travel(); }; menu.onclick = () => { R.stop(); $('btnMenu').click(); };
    const box = document.createElement('div'); box.className = 'glass'; box.innerHTML = '<span>MODE</span><div id="mode"><button data-m="tour">World Tour</button><button data-m="run">Free Run</button><button data-m="cruise">Cruise</button></div>';
    document.querySelector('.opts').prepend(box); box.querySelectorAll('button').forEach(b => { b.onclick = () => setMode(b.dataset.m); }); setMode(R.mode);
    if (QS.has('tour') && R.mode === 'tour') {
      setTimeout(startDrive, 0);
      const q = new URLSearchParams(location.search); q.delete('tour'); try { history.replaceState(null, '', '?' + q); } catch (e) {} // a later reload stays in the menu
    }
    // a tour reload starts without a click, so sound has to wait for the first input
    for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => { if (state === 'drive') snd.resume(); }, { once: true });
  };
  return R;
})();
