'use strict';
// ---------- driving HUD: motorsport dial, route lap pill, trip telemetry & proximity warnings ----------
// Bottom-left minimap stays REMOVED per owner direction (138d58b). Text writes are dirty-checked and the dial
// renders on one small cached canvas, keeping total HUD cost well under 1 ms per frame.
const HUD = (() => {
  const css = document.createElement('style');
  css.textContent = `
#speedo,#nitro,#tod,#asst{display:none!important}
#dial{position:absolute;right:16px;bottom:10px;width:250px;height:250px}
#mapName{position:absolute;left:20px;bottom:20px;min-width:190px;padding:10px 14px 11px;border-left:3px solid var(--cyan);background:linear-gradient(90deg,rgba(8,10,24,.82),rgba(8,10,24,.34));border-radius:0 8px 8px 0;font-size:11px;font-weight:900;letter-spacing:.26em;text-transform:uppercase}
#mapName b{display:block;color:var(--amber);font-size:10.5px;letter-spacing:.18em;margin-top:3px;font-weight:800}
#mapName .lapbar{height:3px;margin-top:7px;background:rgba(255,255,255,.14);border-radius:2px;overflow:hidden}
#mapName .lapbar i{display:block;height:100%;width:100%;transform:scaleX(0);transform-origin:left;background:linear-gradient(90deg,var(--cyan),var(--amber))}
#trip{position:absolute;left:20px;top:18px;display:grid;grid-template-columns:repeat(2,auto);gap:8px 24px;padding:11px 18px 11px 16px;border-left:3px solid var(--hot);background:linear-gradient(90deg,rgba(8,10,24,.82),rgba(8,10,24,.3));border-radius:0 10px 10px 0;font-size:9.5px;font-weight:800;letter-spacing:.22em;color:rgba(246,244,255,.72)}
#trip b{display:block;margin-top:2px;font-size:18px;font-style:italic;letter-spacing:.02em;color:var(--ink);font-variant-numeric:tabular-nums}
#hudState{position:absolute;right:24px;bottom:262px;padding:3px 11px;border-radius:14px;font-size:9.5px;font-weight:900;letter-spacing:.24em;background:rgba(79,230,255,.22);border:1px solid rgba(79,230,255,.55);color:#d7fbff;opacity:0;transform:translateY(4px);transition:opacity .12s,transform .12s}
#hudState.on{opacity:1;transform:none}
#hudState.boost{background:rgba(255,47,109,.35);border-color:rgba(255,140,175,.8);color:#fff}
#score{top:12px}
#best.beat{color:#7dffb0;text-shadow:0 0 12px rgba(125,255,176,.55)}
.side-warn{position:absolute;top:28%;bottom:28%;width:78px;opacity:0;transition:opacity .1s}
.side-warn.on{opacity:1}
#warnL{left:0;background:linear-gradient(90deg,rgba(255,140,30,.65),rgba(255,140,30,.12) 48%,transparent);clip-path:polygon(0 0,100% 34%,100% 66%,0 100%)}
#warnR{right:0;background:linear-gradient(270deg,rgba(255,140,30,.65),rgba(255,140,30,.12) 48%,transparent);clip-path:polygon(100% 0,0 34%,0 66%,100% 100%)}
#impact{position:absolute;left:50%;top:21%;transform:translateX(-50%) skewX(-14deg) scale(.92);display:flex;align-items:center;gap:12px;padding:7px 20px 7px 16px;border-left:4px solid #ffb02e;background:linear-gradient(95deg,rgba(255,58,34,.92),rgba(130,18,44,.88));box-shadow:0 6px 26px rgba(0,0,0,.45);border-radius:3px 10px 10px 3px;color:#fff;pointer-events:none;opacity:0;white-space:nowrap}
#impact b{font-size:16px;font-weight:900;letter-spacing:.26em;transform:skewX(14deg)}
#impact small{font-size:10px;font-weight:800;letter-spacing:.18em;color:#ffdda0;padding-left:10px;border-left:1px solid rgba(255,255,255,.3);transform:skewX(14deg)}
#impact.on{animation:impPop .95s cubic-bezier(.16,1,.3,1) forwards}
@keyframes impPop{0%{opacity:0;transform:translateX(-50%) skewX(-14deg) scale(1.22)}12%{opacity:1;transform:translateX(-50%) skewX(-14deg) scale(1)}72%{opacity:1;transform:translateX(-50%) skewX(-14deg) scale(1)}100%{opacity:0;transform:translateX(-50%) skewX(-14deg) translateY(-14px) scale(.96)}}
body.fp #dial{transform:scale(.62);transform-origin:bottom right;opacity:.9}
body.dashread #dial{display:none}
body.fp #trip,body.fp #mapName,body.fp #hudState{display:none}
@media (max-height:600px){#toast{top:96px;font-size:11px}} /* on a short screen the message sat across the road */
#fps{left:20px;bottom:88px}
@media (pointer:coarse){#dial{width:170px;height:170px;bottom:138px;right:8px}#hudState{right:14px;bottom:312px}#mapName,#trip{display:none}#fps{left:12px;bottom:auto;top:56px}}
@media (max-width:760px),(max-height:600px){#dial{width:190px;height:190px}#mapName{display:none}#trip{top:56px;gap:6px 14px;padding:8px 12px}#trip b{font-size:14px}#hudState{display:none}}
`;
  document.head.append(css);
  const hud = $('hud');
  const add = (tag, id, html) => { const e = document.createElement(tag); e.id = id; if (html) e.innerHTML = html; hud.append(e); return e; };
  const dial = add('canvas', 'dial'), mapName = add('div', 'mapName', '<span></span><b></b><div class="lapbar"><i></i></div>');
  const trip = add('div', 'trip', '<div>DISTANCE<b></b></div><div>TIME<b></b></div><div>TOP SPEED<b></b></div><div>AVERAGE<b></b></div>');
  const stateChip = add('div', 'hudState');
  const warnL = add('div', 'warnL'), warnR = add('div', 'warnR');
  warnL.className = warnR.className = 'side-warn';
  const impactEl = add('div', 'impact', '<b>IMPACT</b><small></small>');
  const impactSub = impactEl.querySelector('small');
  const fxvEl = $('fxv'), ptsEl = $('pts'), bestEl = $('best');
  const tripB = [...trip.querySelectorAll('b')];
  const lapFill = mapName.querySelector('.lapbar i');

  const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  let run = { time: 0, dist: 0, top: 0 }, shownAt = 0, dialKey = '', best0 = null, fxvOp = '', ptsShown = -1, bestShown = '', wLOn = false, wROn = false;
  const reset = () => { run = { time: 0, dist: 0, top: 0 }; best0 = sc.best; bestEl.classList.remove('beat'); };
  function impact(speed) {
    const v = Math.round(speed * (units ? MPH : 3.6));
    impactSub.textContent = v + (units ? ' MPH HIT' : ' KM/H HIT');
    impactEl.classList.remove('on'); void impactEl.offsetWidth; impactEl.classList.add('on');
  }

  // the dial's width is watched, not read each frame: reading it after DOM writes forces a layout
  let dialCss = 0;
  if (window.ResizeObserver) new ResizeObserver(e => { dialCss = e[0].contentRect.width; }).observe(dial);
  else addEventListener('resize', () => { dialCss = dial.clientWidth; });

  const A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5;
  // backing, unlit segments, nitro track and labels change rarely: drawn once and blitted
  const face = document.createElement('canvas'), seg = (x, i) => { x.beginPath(); x.arc(146, 146, 118, A0 + i / 48 * SWEEP, A0 + (i + 0.76) / 48 * SWEEP); x.stroke(); };
  let faceKey = '', drawnAt = 0;
  function drawFace(w, boost, lim) {
    const key = `${w},${boost},${lim},${units}`;
    if (key === faceKey) return;
    faceKey = key; face.width = face.height = w;
    const x = face.getContext('2d'), c = 146; x.setTransform(w / 292, 0, 0, w / 292, 0, 0);
    const bg = x.createRadialGradient(c, c, 34, c, c, 142);
    bg.addColorStop(0, boost ? 'rgba(18,28,52,.8)' : 'rgba(8,10,24,.76)');
    bg.addColorStop(0.76, 'rgba(8,10,24,.48)');
    bg.addColorStop(1, 'rgba(8,10,24,0)');
    x.fillStyle = bg; x.beginPath(); x.arc(c, c, 142, 0, TAU); x.fill();
    x.lineWidth = 14;
    for (let i = 0; i < 48; i++) { x.strokeStyle = (i + 0.5) / 48 > 0.9 ? 'rgba(255,47,85,.2)' : 'rgba(255,255,255,.06)'; seg(x, i); }
    x.lineWidth = 6.5; x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.07)';
    x.beginPath(); x.arc(c, c, 98, A0, A0 + SWEEP); x.stroke();
    x.textAlign = 'center';
    x.fillStyle = 'rgba(246,244,255,.68)'; x.font = '800 12px "Avenir Next", sans-serif'; x.fillText(units ? 'M P H' : 'K M / H', c, c + 39);
    x.fillStyle = boost ? '#8ff6ff' : 'rgba(246,244,255,.66)'; x.font = '800 11px "Avenir Next", sans-serif'; x.fillText(boost ? 'B O O S T' : 'N I T R O', c, c - 50);
    if (lim) { x.fillStyle = '#ff2f55'; x.font = '900 10px "Avenir Next", sans-serif'; x.fillText('▲ S H I F T ▲', c, c - 68); }
    x.fillStyle = lim ? 'rgba(255,47,85,.32)' : 'rgba(255,176,46,.12)';
    x.strokeStyle = lim ? '#ff2f55' : 'rgba(255,176,46,.65)'; x.lineWidth = 1.8;
    x.beginPath(); x.roundRect ? x.roundRect(c - 26, c + 53, 52, 40, 8) : x.rect(c - 26, c + 53, 52, 40); x.fill(); x.stroke();
  }

  function drawDial(v) {
    const now = performance.now();
    if (dialKey && now - drawnAt < 32) return; // 30 redraws a second is plenty for a needle
    const speed = Math.round(v.speed * (units ? MPH : 3.6)), f = clamp(v.rpm / v.p.redline, 0, 1), gear = v.reverse ? 'R' : String(v.gear);
    const boostOn = v.boosting > 0.5 ? 1 : 0, lim = f > 0.92 ? 1 : 0;
    const w = Math.round((dialCss || 250) * Math.min(2, window.devicePixelRatio || 1));
    const key = `${speed},${Math.round(f * 48)},${gear},${Math.round(v.nitro * 60)},${boostOn},${lim},${units},${w}`;
    if (key === dialKey) return;
    if (dial.width !== w) dial.width = dial.height = w;
    dialKey = key; drawnAt = now;
    drawFace(w, boostOn, lim);
    const x = dial.getContext('2d'), c = 146;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, w); x.drawImage(face, 0, 0);
    x.setTransform(w / 292, 0, 0, w / 292, 0, 0);
    // tachometer: cyan -> amber -> red limiter
    x.lineWidth = 14;
    for (let i = 0; i < 48; i++) {
      const t = (i + 0.5) / 48;
      if (t > f) break;
      x.strokeStyle = t > 0.9 ? '#ff2f55' : t > 0.72 ? '#ffb02e' : boostOn ? '#8ff6ff' : '#4fe6ff';
      seg(x, i);
    }
    x.lineWidth = 6.5; x.lineCap = 'round';
    x.strokeStyle = boostOn ? '#8ff6ff' : '#ff6a4d'; x.beginPath(); x.arc(c, c, 98, A0, A0 + SWEEP * clamp(v.nitro, 0.002, 1)); x.stroke();
    x.lineCap = 'butt';
    // a dropped copy instead of shadowBlur, which rasterises on the CPU every redraw
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const put = (t, y, color) => { x.fillStyle = 'rgba(0,0,0,.6)'; x.fillText(t, c + 2, y + 2); x.fillStyle = color; x.fillText(t, c, y); };
    x.font = 'italic 900 72px "Avenir Next", sans-serif'; put(String(speed), c + 18, boostOn ? '#e8fcff' : '#f6f4ff');
    x.font = 'italic 900 30px "Avenir Next", sans-serif'; put(gear, c + 84, lim ? '#ff4f6c' : '#ffb02e');
  }

  const clockText = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const far = m => units ? (m / 1609.34).toFixed(m < 16093 ? 2 : 1) + ' mi' : (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km';

  function warnings() {
    let left = false, right = false;
    if (OPT.alerts) {
      const cs = Math.cos(veh.yaw), sn = Math.sin(veh.yaw);
      for (const t of traffic.cars) {
        if (t.out) continue;
        const dx = t.x - veh.x, dz = t.z - veh.z, fwd = dx * sn + dz * cs;
        if (fwd < -14 || fwd > 24) continue;
        const side = dz * sn - dx * cs, len = t.type.len;
        if (Math.abs(side) > 1.9 && Math.abs(side) < 5 && fwd > -len / 2 - 4 && fwd < len / 2 + 2) { if (side > 0) right = true; else left = true; }
      }
    }
    if (left !== wLOn) { wLOn = left; warnL.classList.toggle('on', left); }
    if (right !== wROn) { wROn = right; warnR.classList.toggle('on', right); }
  }

  function draw(dt) {
    document.body.classList.toggle('fp', camMode === 0);
    const v = veh;
    const op = (v.boosting * 0.9 + clamp((v.speed - 55) / 80, 0, 0.35)).toFixed(2);
    if (op !== fxvOp) { fxvOp = op; fxvEl.style.opacity = op; fxvEl.style.visibility = op === '0.00' ? 'hidden' : ''; }
    run.time += dt; if (v.vf > 5 && !RUN.over) run.dist += v.vf * dt; run.top = Math.max(run.top, v.speed);
    if (best0 === null) best0 = sc.best;
    const score = Math.floor(sc.total);
    if (score > sc.best) { sc.best = score; if (performance.now() - sc.savedAt > 2000) { sc.savedAt = performance.now(); try { localStorage.setItem('visceralBest', score); } catch (e) {} } }
    const beat = best0 > 0 && score > best0, bestKey = beat ? 'beat' : sc.best;
    if (score !== ptsShown) { ptsShown = score; text(ptsEl, score.toLocaleString()); }
    if (bestKey !== bestShown) { bestShown = bestKey; text(bestEl, beat ? 'NEW BEST' : 'BEST ' + sc.best.toLocaleString()); bestEl.classList.toggle('beat', beat); }
    // in the cockpit the dash cluster is the readout; the screen dial would repeat it and cover the nav screen
    const dash = camMode === 0 && !!(cur.donor || cur.interior.nativeCabin);
    document.body.classList.toggle('dashread', dash);
    if (!dash) drawDial(v);
    warnings();
    // Active driving state pill (boost / drift)
    const label = v.boosting > 0.5 ? 'BOOSTING' : v.drifting ? 'DRIFTING' : '';
    if (label) { text(stateChip, label); stateChip.classList.add('on'); stateChip.classList.toggle('boost', v.boosting > 0.5); }
    else stateChip.classList.remove('on', 'boost');
    trip.classList.toggle('hide', !OPT.trip);
    const now = performance.now();
    if (now - shownAt > 250) {
      shownAt = now;
      const speed = m => Math.round(m * (units ? MPH : 3.6)) + (units ? ' mph' : ' km/h');
      text(tripB[0], far(run.dist)); text(tripB[1], clockText(run.time)); text(tripB[2], speed(run.top)); text(tripB[3], speed(run.time > 1 ? run.dist / run.time : 0));
      const pct = Math.round(lapF(rq.s) * 100); // wrapS is signed: half a lap read negative
      text(mapName.firstChild, W.map.name);
      text(mapName.children[1], TODS[W.todIdx].name + '  ·  ' + pct + '% LAP');
      lapFill.style.transform = `scaleX(${pct / 100})`;
    }
    const showFps = fpsOn || OPT.fps;
    $('fps').classList.toggle('hide', !showFps);
    if (showFps) text($('fps'), `${fpsAvg.toFixed(0)} fps · ${pr.toFixed(2)}x`);
  }

  function drawMap() {}

  { const start = RUN.start; RUN.start = function () { reset(); dialKey = ''; return start.apply(this, arguments); }; }
  return { draw, drawMap, reset, impact };
})();
drawHud = HUD.draw;
drawMiniFixed = HUD.drawMap;
