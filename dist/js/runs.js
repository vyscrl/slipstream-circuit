'use strict';
// ---------- runs: drive until a hard crash, see the result, go again. Score stays distance only: no near-miss or cutting-up bonus. ----------
const RUN = (() => {
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const HARD = 8, GRACE = 2.5; // closing speed (m/s) that ends a run; seconds of protection after a start
  const KMH = 3.6, MPH = 2.23694, MILE = 1609.34;
  const GOALS = [
    ['Drive 1 mile without a crash', r => r.dist / MILE], ['Reach 150 mph', r => r.top * MPH / 150], ['Stay above 100 mph for 20 seconds', r => r.fastBest / 20],
    ['Drive 3 miles without a crash', r => r.dist / (3 * MILE)], ['Last 3 minutes', r => r.time / 180], ['Reach 180 mph', r => r.top * MPH / 180],
    ['Finish a full lap without a crash', r => r.dist / W.L], ['Stay above 130 mph for 30 seconds', r => r.fasterBest / 30], ['Drive 8 miles without a crash', r => r.dist / (8 * MILE)],
  ];
  const R = { mode: load('visceralMode', 'run') === 'cruise' ? 'cruise' : 'run', over: false, r: null };
  const fresh = () => ({ dist: 0, time: 0, top: 0, fast: 0, fastBest: 0, faster: 0, fasterBest: 0 });
  let goal = load('visceralGoal', 0) | 0, live = false, card, bar, wait = 0;
  const slot = () => W.map.id + ':' + density; // bests are kept per track and traffic level
  const best = () => load('visceralRuns', {})[slot()] || 0;
  const dist = m => (units ? (m / MILE).toFixed(2) + ' mi' : (m / 1000).toFixed(2) + ' km'), pace = v => Math.round(v * (units ? MPH : KMH)) + (units ? ' mph' : ' km/h');
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

  R.start = () => { R.r = fresh(); R.over = false; wait = 0; live = R.mode === 'run' && (!shotAuto || QS.has('run')); card.classList.add('hide'); bar.classList.toggle('hide', !live); if (live) paintGoal(); };
  R.stop = () => { live = false; R.over = false; card.classList.add('hide'); bar.classList.add('hide'); };
  R.step = dt => {
    if (R.over) { wait += dt; return; }
    if (!live) return;
    const r = R.r, v = Math.max(0, veh.vf); r.time += dt; if (v > 5) r.dist += v * dt; r.top = Math.max(r.top, v);
    r.fast = v * MPH > 100 ? r.fast + dt : 0; r.fastBest = Math.max(r.fastBest, r.fast); r.faster = v * MPH > 130 ? r.faster + dt : 0; r.fasterBest = Math.max(r.fasterBest, r.faster);
    const done = GOALS[goal % GOALS.length][1](r);
    bar.lastChild.firstChild.style.width = Math.min(100, done * 100).toFixed(1) + '%';
    if (done >= 1) { toast('Goal complete: ' + GOALS[goal % GOALS.length][0]); goal++; save('visceralGoal', goal); r.goals = (r.goals || 0) + 1; r.fast = r.fastBest = r.faster = r.fasterBest = 0; paintGoal(); }
  };
  function paintGoal() { bar.firstChild.textContent = GOALS[goal % GOALS.length][0]; }
  R.hit = speed => { // true when this hit ended the run
    if (!live || R.over || speed < HARD || R.r.time < GRACE) return false;
    R.over = true; wait = 0;
    const r = R.r, was = best(), record = r.dist > was;
    if (record) { const all = load('visceralRuns', {}); all[slot()] = Math.round(r.dist); save('visceralRuns', all); }
    const row = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
    card.querySelector('h2').textContent = record ? 'NEW BEST' : 'RUN OVER';
    card.querySelector('.big').textContent = dist(r.dist);
    card.querySelector('.rows').innerHTML = row('Best here', dist(Math.max(was, r.dist))) + row('Time', clock(r.time)) + row('Top speed', pace(r.top)) + row('Average', pace(r.dist / Math.max(r.time, 1))) + (r.goals ? row('Goals', r.goals) : '');
    card.classList.remove('hide'); bar.classList.add('hide');
    return true;
  };
  R.key = code => { // true when the key was used here
    if (!R.over) { if (live && code === 'KeyR') { restart(); return true; } return false; }
    if (code === 'Escape') { R.stop(); setPause(true); return true; }
    if (wait > 0.35 && ['Enter', 'Space', 'KeyR'].includes(code)) restart();
    return true;
  };
  function restart() {
    respawn(); veh.vf = 18; veh.gear = 2; veh.nitro = 1; sc.total = 0;
    const at = lastRunS(); for (const c of traffic.cars) { const d = wrapS(c.s - at); if (d > -30 && d < 45 && Math.abs(c.lat - 1.8) < 2) { c.s = (at + 50 + (c.s % 37)) % W.L; traffic.place(c); } }
    $('toast').classList.remove('on'); R.start();
  }
  const lastRunS = () => { roadQuery(veh.x, veh.z, -1, rq); return rq.s; };
  function setMode(m) { R.mode = m; save('visceralMode', m); document.querySelectorAll('#mode button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); }

  R.init = () => {
    const css = document.createElement('style');
    css.textContent = `#runbar{position:absolute;top:84px;left:50%;transform:translateX(-50%);text-align:center;font-size:11px;font-weight:700;letter-spacing:.12em;white-space:nowrap}
#runbar i{display:block;height:3px;width:200px;margin:6px auto 0;background:var(--line);overflow:hidden}#runbar i b{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--hot),var(--amber))}
#runcard{position:fixed;inset:0;display:grid;place-items:center;z-index:8;background:radial-gradient(ellipse at center,rgba(6,5,14,.72),rgba(6,5,14,.35));animation:runIn .35s cubic-bezier(.2,.8,.2,1)}@keyframes runIn{from{opacity:0}}
#runcard .in{width:min(360px,calc(100vw - 32px));padding:26px 30px;border-radius:16px;text-align:center}#runcard h2{font-style:italic;letter-spacing:.3em;font-size:16px;color:var(--amber)}
#runcard .big{font-size:56px;font-weight:900;font-style:italic;line-height:1.15;font-variant-numeric:tabular-nums}#runcard .rows{margin:14px 0 20px;font-size:13px}
#runcard .rows div{display:flex;justify-content:space-between;padding:7px 0;border-top:1px solid var(--line)}#runcard .rows span{color:var(--mute)}
#mode{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:8px}#mode button{padding:7px 4px;border-radius:7px;font-size:11px;font-weight:700;letter-spacing:.04em;background:rgba(255,255,255,.07)}#mode button.on{background:linear-gradient(100deg,var(--hot),var(--amber));color:#1a0710}
@media (max-height:719px){.map{height:24px}.opts{gap:6px}.opts .glass{padding:7px 12px}}@media (max-width:760px){#runbar{top:128px}}`;
    document.head.appendChild(css);
    bar = document.createElement('div'); bar.id = 'runbar'; bar.className = 'hide'; bar.innerHTML = '<span></span><i><b></b></i>'; $('hud').appendChild(bar);
    card = document.createElement('div'); card.id = 'runcard'; card.className = 'hide';
    card.innerHTML = '<div class="in glass"><h2></h2><div class="big"></div><div class="rows"></div><div class="row"><button class="b">GO AGAIN</button><button class="b g">MENU</button></div><p class="keys"><kbd>R</kbd> or <kbd>Enter</kbd> go again</p></div>';
    document.body.appendChild(card);
    const [again, menu] = card.querySelectorAll('button'); again.onclick = () => { if (R.over) restart(); }; menu.onclick = () => { R.stop(); $('btnMenu').click(); };
    const box = document.createElement('div'); box.className = 'glass'; box.innerHTML = '<span>MODE</span><div id="mode"><button data-m="run">Runs</button><button data-m="cruise">Cruise</button></div>';
    document.querySelector('.opts').prepend(box); box.querySelectorAll('button').forEach(b => { b.onclick = () => setMode(b.dataset.m); }); setMode(R.mode);
  };
  return R;
})();
