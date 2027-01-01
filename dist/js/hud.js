'use strict';
// ---------- driving HUD: motorsport dial, route lap pill, trip telemetry & proximity warnings ----------
// Bottom-left minimap stays REMOVED per owner direction (138d58b). Text writes are dirty-checked and the dial
// renders on one small cached canvas, keeping total HUD cost well under 1 ms per frame.
const HUD = (() => {
  const css = document.createElement('style');
  css.textContent = `
#speedo,#nitro,#tod,#asst{display:none!important}
#dial{position:absolute;right:18px;bottom:10px;width:292px;height:292px}
#mapName{position:absolute;left:20px;bottom:20px;min-width:190px;padding:10px 14px 11px;border-left:3px solid var(--cyan);background:linear-gradient(90deg,rgba(8,10,24,.82),rgba(8,10,24,.34));border-radius:0 8px 8px 0;font-size:11px;font-weight:900;letter-spacing:.26em;text-transform:uppercase}
#mapName b{display:block;color:var(--amber);font-size:10.5px;letter-spacing:.18em;margin-top:3px;font-weight:800}
#mapName .lapbar{height:3px;margin-top:7px;background:rgba(255,255,255,.14);border-radius:2px;overflow:hidden}
#mapName .lapbar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--cyan),var(--amber));transition:width .25s linear}
#trip{position:absolute;left:20px;top:18px;display:grid;grid-template-columns:repeat(2,auto);gap:8px 24px;padding:11px 18px 11px 16px;border-left:3px solid var(--hot);background:linear-gradient(90deg,rgba(8,10,24,.82),rgba(8,10,24,.3));border-radius:0 10px 10px 0;font-size:9.5px;font-weight:800;letter-spacing:.22em;color:rgba(246,244,255,.72)}
#trip b{display:block;margin-top:2px;font-size:18px;font-style:italic;letter-spacing:.02em;color:var(--ink);font-variant-numeric:tabular-nums}
#hudState{position:absolute;right:24px;bottom:304px;padding:3px 11px;border-radius:14px;font-size:9.5px;font-weight:900;letter-spacing:.24em;background:rgba(79,230,255,.22);border:1px solid rgba(79,230,255,.55);color:#d7fbff;opacity:0;transform:translateY(4px);transition:opacity .12s,transform .12s}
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
  let run = { time: 0, dist: 0, top: 0 }, shownAt = 0, dialKey = '', best0 = null, fxvOp = '', wLOn = false, wROn = false;
  const reset = () => { run = { time: 0, dist: 0, top: 0 }; best0 = sc.best; bestEl.classList.remove('beat'); };
  function impact(speed) {
    const v = Math.round(speed * (units ? MPH : 3.6));
    impactSub.textContent = v + (units ? ' MPH HIT' : ' KM/H HIT');
    impactEl.classList.remove('on'); void impactEl.offsetWidth; impactEl.classList.add('on');
  }

  function size(canvas, cssSize) {
    const k = Math.min(2, window.devicePixelRatio || 1), w = Math.round((canvas.clientWidth || cssSize) * k);
    if (canvas.width !== w) { canvas.width = canvas.height = w; dialKey = ''; }
    const x = canvas.getContext('2d'); x.setTransform(w / cssSize, 0, 0, w / cssSize, 0, 0); return x;
  }

  const A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5;
  function drawDial(v) {
    const speed = Math.round(v.speed * (units ? MPH : 3.6)), f = clamp(v.rpm / v.p.redline, 0, 1), gear = v.reverse ? 'R' : String(v.gear);
    const boostOn = v.boosting > 0.5 ? 1 : 0, lim = f > 0.92 ? 1 : 0;
    const key = [speed, Math.round(f * 120), gear, Math.round(v.nitro * 60), boostOn, lim, units, dial.clientWidth].join();
    if (key === dialKey) return;
    const x = size(dial, 292); dialKey = key;
    const c = 146; x.clearRect(0, 0, 292, 292);
    // Frosted radial backing + fine outer bezel ring
    const bg = x.createRadialGradient(c, c, 34, c, c, 142);
    bg.addColorStop(0, boostOn ? 'rgba(18,28,52,.84)' : 'rgba(8,10,24,.82)');
    bg.addColorStop(0.76, 'rgba(8,10,24,.56)');
    bg.addColorStop(1, 'rgba(8,10,24,0)');
    x.fillStyle = bg; x.beginPath(); x.arc(c, c, 142, 0, TAU); x.fill();
    x.strokeStyle = lim ? 'rgba(255,47,85,.55)' : boostOn ? 'rgba(79,230,255,.5)' : 'rgba(255,255,255,.12)';
    x.lineWidth = 1.5; x.beginPath(); x.arc(c, c, 132, A0 - 0.04, A0 + SWEEP + 0.04); x.stroke();
    // Segmented tachometer: cyan -> amber -> red limiter
    x.lineWidth = 14;
    const nSeg = 48;
    for (let i = 0; i < nSeg; i++) {
      const t = (i + 0.5) / nSeg;
      x.strokeStyle = t > f ? (t > 0.9 ? 'rgba(255,47,85,.24)' : 'rgba(255,255,255,.11)') : t > 0.9 ? '#ff2f55' : t > 0.72 ? '#ffb02e' : boostOn ? '#8ff6ff' : '#4fe6ff';
      x.beginPath(); x.arc(c, c, 118, A0 + i / nSeg * SWEEP, A0 + (i + 0.76) / nSeg * SWEEP); x.stroke();
    }
    // Fine tick marks outside tach
    x.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
      const a = A0 + (i / 8) * SWEEP;
      x.strokeStyle = i >= 7 ? 'rgba(255,47,85,.7)' : 'rgba(255,255,255,.32)';
      x.beginPath(); x.moveTo(c + Math.cos(a) * 127, c + Math.sin(a) * 127); x.lineTo(c + Math.cos(a) * 133, c + Math.sin(a) * 133); x.stroke();
    }
    // Inner nitro arc with bright gradient fill
    x.lineWidth = 6.5; x.lineCap = 'round';
    x.strokeStyle = 'rgba(255,255,255,.1)'; x.beginPath(); x.arc(c, c, 98, A0, A0 + SWEEP); x.stroke();
    const ng = x.createLinearGradient(c - 98, c + 98, c + 98, c - 98);
    if (boostOn) { ng.addColorStop(0, '#4fe6ff'); ng.addColorStop(1, '#ffffff'); }
    else { ng.addColorStop(0, '#ff2f6d'); ng.addColorStop(1, '#ffb02e'); }
    x.strokeStyle = ng; x.beginPath(); x.arc(c, c, 98, A0, A0 + SWEEP * clamp(v.nitro, 0.002, 1)); x.stroke();
    x.lineCap = 'butt';
    // Hero speed readout
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.shadowColor = boostOn ? 'rgba(79,230,255,.55)' : 'rgba(0,0,0,.85)'; x.shadowBlur = boostOn ? 14 : 6;
    x.fillStyle = boostOn ? '#e8fcff' : '#f6f4ff';
    x.font = 'italic 900 72px "Avenir Next", sans-serif'; x.fillText(String(speed), c, c + 18);
    x.shadowBlur = 4;
    x.fillStyle = 'rgba(246,244,255,.68)'; x.font = '800 12px "Avenir Next", sans-serif'; x.fillText(units ? 'M P H' : 'K M / H', c, c + 39);
    // Boxed gear indicator pill
    x.fillStyle = lim ? 'rgba(255,47,85,.32)' : 'rgba(255,176,46,.12)';
    x.strokeStyle = lim ? '#ff2f55' : 'rgba(255,176,46,.65)'; x.lineWidth = 1.8;
    x.beginPath(); x.roundRect ? x.roundRect(c - 26, c + 53, 52, 40, 8) : x.rect(c - 26, c + 53, 52, 40); x.fill(); x.stroke();
    x.fillStyle = lim ? '#ff4f6c' : '#ffb02e';
    x.font = 'italic 900 30px "Avenir Next", sans-serif'; x.fillText(gear, c, c + 84);
    x.shadowBlur = 0;
    // Top micro labels
    x.fillStyle = boostOn ? '#8ff6ff' : 'rgba(246,244,255,.66)';
    x.font = '800 11px "Avenir Next", sans-serif'; x.fillText(boostOn ? 'B O O S T' : 'N I T R O', c, c - 50);
    if (lim) {
      x.fillStyle = '#ff2f55'; x.font = '900 10px "Avenir Next", sans-serif'; x.fillText('▲ S H I F T ▲', c, c - 68);
    }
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
    if (op !== fxvOp) { fxvOp = op; fxvEl.style.opacity = op; }
    run.time += dt; if (v.vf > 5 && !RUN.over) run.dist += v.vf * dt; run.top = Math.max(run.top, v.speed);
    if (best0 === null) best0 = sc.best;
    const score = Math.floor(sc.total);
    if (score > sc.best) { sc.best = score; if (performance.now() - sc.savedAt > 2000) { sc.savedAt = performance.now(); try { localStorage.setItem('visceralBest', score); } catch (e) {} } }
    text(ptsEl, score.toLocaleString());
    const beat = best0 > 0 && score > best0;
    text(bestEl, beat ? 'NEW BEST' : 'BEST ' + sc.best.toLocaleString());
    bestEl.classList.toggle('beat', beat);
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
      const pct = Math.round(wrapS(rq.s) / W.L * 100);
      text(mapName.firstChild, W.map.name);
      text(mapName.children[1], TODS[W.todIdx].name + '  ·  ' + pct + '% LAP');
      lapFill.style.width = pct + '%';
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
