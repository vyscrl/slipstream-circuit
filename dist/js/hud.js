'use strict';
// ---------- driving HUD: motorsport dial, route lap pill, trip telemetry & proximity warnings ----------
// Bottom-left minimap stays REMOVED per owner direction (138d58b). Text writes are dirty-checked and the dial
// renders on one small cached canvas, keeping total HUD cost well under 1 ms per frame.
const HUD = (() => {
  const css = document.createElement('style');
  css.textContent = `
#speedo,#nitro,#tod,#asst{display:none!important}
#dial{position:absolute;right:18px;bottom:14px;width:232px;height:232px;pointer-events:none}
#mapName{position:absolute;left:22px;bottom:20px;min-width:168px;padding:6px 0 8px 12px;border-left:2px solid rgba(255,255,255,.55);background:linear-gradient(90deg,rgba(4,6,14,.42),rgba(4,6,14,0));font-size:10.5px;font-weight:800;letter-spacing:.26em;text-transform:uppercase;text-shadow:0 1px 8px rgba(0,0,0,.85)}
#mapName b{display:block;color:rgba(255,214,160,.92);font-size:10px;letter-spacing:.2em;margin-top:2px;font-weight:700}
#mapName .lapbar{height:2px;margin-top:7px;background:rgba(255,255,255,.16);border-radius:2px;overflow:hidden;max-width:158px}
#mapName .lapbar i{display:block;height:100%;width:100%;transform:scaleX(0);transform-origin:left;background:linear-gradient(90deg,#ffffff,#ff5a4f)}
#trip{position:absolute;left:22px;top:18px;display:grid;grid-template-columns:repeat(2,auto);gap:8px 22px;padding:6px 14px 6px 12px;border-left:2px solid rgba(255,82,72,.82);background:linear-gradient(90deg,rgba(4,6,14,.38),rgba(4,6,14,0));font-size:9px;font-weight:700;letter-spacing:.24em;color:rgba(255,255,255,.68);text-shadow:0 1px 6px rgba(0,0,0,.85)}
#trip b{display:block;margin-top:1px;font-size:17px;font-weight:700;letter-spacing:.03em;color:rgba(255,255,255,.96);font-variant-numeric:tabular-nums}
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
#pass{position:absolute;left:50%;top:194px;transform:translateX(-50%);display:grid;grid-template-columns:auto auto;justify-content:center;align-items:baseline;gap:0 10px;opacity:0;pointer-events:none;white-space:nowrap}
#pass b{font-size:30px;font-weight:900;font-style:italic;color:#ff8a3d}
#pass span{font-size:18px;font-weight:900;font-style:italic;color:#fff}
#pass small{grid-column:1/-1;text-align:center;font-size:9px;font-weight:800;letter-spacing:.32em;color:rgba(246,244,255,.75)}
#pass.on{animation:passPop 1.5s ease-out forwards}
@keyframes passPop{0%{opacity:0;transform:translateX(-50%) scale(1.35)}10%,75%{opacity:1;transform:translateX(-50%) scale(1)}100%{opacity:0;transform:translateX(-50%) translateY(-10px)}}
@media (max-height:600px){#pass{top:136px}#pass b{font-size:22px}}
body.fp #dial{transform:scale(.62);transform-origin:bottom right;opacity:.9}
body.dashread #dial{display:none}
body.fp #trip,body.fp #mapName,body.fp #hudState{display:none}
#drift{position:absolute;left:50%;bottom:15%;width:220px;height:64px;transform:translateX(-50%);opacity:0;transition:opacity .2s}
#drift.on{opacity:1}
body.fp #drift{bottom:auto;top:26%}
body.fp #pass{top:96px}
@media (max-height:600px){#toast{top:96px;font-size:11px}} /* on a short screen the message sat across the road */
#fps{left:20px;bottom:88px}
#best{color:rgba(248,247,244,.86);text-shadow:0 1px 3px rgba(0,0,0,.95)} /* the grey default vanished against a lit street */
@media (pointer:coarse){#hud #dial{width:128px;height:128px;top:max(6px,env(safe-area-inset-top));bottom:auto;right:max(6px,env(safe-area-inset-right))}#hudState{right:14px;bottom:312px}#mapName,#trip{display:none}#fps{left:12px;bottom:auto;top:56px}}
@media (pointer:coarse){#pause .keys{display:none}}
@media (max-width:760px),(max-height:600px){#dial{width:190px;height:190px}#mapName{display:none}#trip{top:56px;gap:6px 14px;padding:8px 12px}#trip b{font-size:14px}#hudState{display:none}}
`;
  document.head.append(css);
  const hud = $('hud');
  const add = (tag, id, html) => { const e = document.createElement(tag); e.id = id; if (html) e.innerHTML = html; hud.append(e); return e; };
  const dial = add('canvas', 'dial'), mapName = add('div', 'mapName', '<span></span><b></b><div class="lapbar"><i></i></div>');
  const trip = add('div', 'trip', '<div>DISTANCE<b></b></div><div>TIME<b></b></div><div>TOP SPEED<b></b></div><div>AVERAGE<b></b></div>');
  const stateChip = add('div', 'hudState');
    const gauge = add('canvas', 'drift'); gauge.width = 440; gauge.height = 128; let gaugeDeg = 99;
  const warnL = add('div', 'warnL'), warnR = add('div', 'warnR');
  warnL.className = warnR.className = 'side-warn';
  const impactEl = add('div', 'impact', '<b>IMPACT</b><small></small>');
  const impactSub = impactEl.querySelector('small');
  const passEl = add('div', 'pass', '<b></b><span></span><small>CLOSE PASS</small>'), [passGap, passCount] = passEl.querySelectorAll('b,span');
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

  const A0 = Math.PI * 0.72, SWEEP = Math.PI * 1.56;
  // Open-ring translucent tachometer face: zero chunky dark card, crisp radial ticks, redline sweep & numerals
  const face = document.createElement('canvas');
  let faceKey = '', drawnAt = 0;
  function drawFace(w, boost, lim, maxK, hot) {
    const key = `${w},${boost},${lim},${units},${maxK},${hot}`;
    if (key === faceKey) return;
    faceKey = key; face.width = face.height = w;
    const x = face.getContext('2d'), c = 146; x.setTransform(w / 292, 0, 0, w / 292, 0, 0);
    // Faint optical vignette only so ticks read effortlessly over wet asphalt or bright neon
    const bg = x.createRadialGradient(c, c, 28, c, c, 138);
    bg.addColorStop(0, boost ? 'rgba(18,38,68,.38)' : lim ? 'rgba(54,8,18,.38)' : 'rgba(6,8,16,.28)');
    bg.addColorStop(0.68, 'rgba(6,8,16,.14)');
    bg.addColorStop(1, 'rgba(6,8,16,0)');
    x.fillStyle = bg; x.beginPath(); x.arc(c, c, 138, 0, TAU); x.fill();
    // Hairline outer scale arc + glowing redline band
    x.lineWidth = 1.6; x.strokeStyle = 'rgba(255,255,255,.22)';
    x.beginPath(); x.arc(c, c, 118, A0, A0 + SWEEP * hot); x.stroke();
    x.lineWidth = 6.5; x.strokeStyle = 'rgba(255,46,68,.78)';
    x.beginPath(); x.arc(c, c, 116, A0 + SWEEP * hot, A0 + SWEEP); x.stroke();
    // Crisp major/minor radial RPM ticks & numerals 0..maxK
    const totalTicks = maxK * 5;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= totalTicks; i++) {
      const t = i / totalTicks, ang = A0 + t * SWEEP, major = i % 5 === 0, red = t >= hot - 1e-3;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const rOut = 118, rIn = major ? 102 : 110;
      x.strokeStyle = red ? 'rgba(255,68,88,.95)' : major ? 'rgba(255,255,255,.88)' : 'rgba(255,255,255,.38)';
      x.lineWidth = major ? 2.4 : 1.25;
      x.beginPath(); x.moveTo(c + ca * rIn, c + sa * rIn); x.lineTo(c + ca * rOut, c + sa * rOut); x.stroke();
      if (major) {
        const rn = 86;
        x.font = '700 17px "Avenir Next", "Helvetica Neue", sans-serif';
        x.fillStyle = 'rgba(0,0,0,.65)'; x.fillText(String(i / 5), c + ca * rn + 1, c + sa * rn + 1.5);
        x.fillStyle = red ? '#ff5b6c' : 'rgba(248,250,255,.90)';
        x.fillText(String(i / 5), c + ca * rn, c + sa * rn);
      }
    }
    // Micro labels (no boxed borders)
    x.font = '700 10.5px "Avenir Next", sans-serif';
    x.fillStyle = 'rgba(0,0,0,.6)'; x.fillText(units ? 'MPH' : 'KM/H', c + 1, c + 41);
    x.fillStyle = 'rgba(245,248,255,.62)'; x.fillText(units ? 'MPH' : 'KM/H', c, c + 40);
    x.fillStyle = boost ? '#8ff6ff' : 'rgba(255,255,255,.46)';
    x.font = '700 9.5px "Avenir Next", sans-serif';
    x.fillText(boost ? 'BOOST' : 'x1000 RPM', c, c - 44);
    if (lim) {
      x.fillStyle = '#ff3d58'; x.font = '900 10px "Avenir Next", sans-serif';
      x.fillText('▲ SHIFT ▲', c, c - 60);
    }
    // Subtle outer nitro track rail hugging the bottom opening
    x.lineWidth = 3.2; x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.12)';
    x.beginPath(); x.arc(c, c, 128, A0, A0 + SWEEP); x.stroke();
  }

  function drawDial(v) {
    const now = performance.now();
    if (dialKey && now - drawnAt < 30) return; // 30 redraws a second is plenty for a needle
    const speed = Math.round(v.speed * (units ? MPH : 3.6)), redline = v.p.redline, gear = v.reverse ? 'R' : String(v.gear);
    // the scale runs to a whole thousand above the redline, so the needle points at the rpm it names
    const maxK = Math.max(7, Math.ceil(redline / 1000)), f = clamp(v.rpm / (maxK * 1000), 0, 1), hot = redline * 0.9 / (maxK * 1000);
    const boostOn = v.boosting > 0.5 ? 1 : 0, lim = v.rpm > redline * 0.9 ? 1 : 0;
    const w = Math.round((dialCss || 232) * Math.min(2, window.devicePixelRatio || 1));
    const key = `${speed},${Math.round(f * 180)},${gear},${Math.round(v.nitro * 60)},${boostOn},${lim},${units},${redline},${w}`;
    if (key === dialKey) return;
    if (dial.width !== w) dial.width = dial.height = w;
    dialKey = key; drawnAt = now;
    drawFace(w, boostOn, lim, maxK, hot);
    const x = dial.getContext('2d'), c = 146;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, w); x.drawImage(face, 0, 0);
    x.setTransform(w / 292, 0, 0, w / 292, 0, 0);
    // Active RPM glow trace right behind the redline scale
    const aNow = A0 + f * SWEEP;
    x.lineWidth = 4.2; x.lineCap = 'round';
    x.strokeStyle = lim ? 'rgba(255,48,74,.92)' : boostOn ? 'rgba(110,238,255,.88)' : 'rgba(255,98,82,.78)';
    x.beginPath(); x.arc(c, c, 118, A0, Math.max(A0 + 0.01, aNow)); x.stroke();
    // Ultra-slim outer nitro charge rail
    x.lineWidth = 3.2; x.strokeStyle = boostOn ? '#8ff6ff' : 'rgba(255,156,96,.85)';
    x.beginPath(); x.arc(c, c, 128, A0, A0 + SWEEP * clamp(v.nitro, 0.002, 1)); x.stroke();
    // subtle shift-light LED right above the RPM label
    if (lim) {
      x.fillStyle = '#ff2d48'; x.beginPath(); x.arc(c, c - 72, 4.2, 0, TAU); x.fill();
      x.fillStyle = 'rgba(255,45,72,.38)'; x.beginPath(); x.arc(c, c - 72, 9.5, 0, TAU); x.fill();
    }
    // tapered needle from inside the numerals to the rim, so it never crosses the speed in the middle
    const ca = Math.cos(aNow), sa = Math.sin(aNow), px = -sa, py = ca;
    const needle = (d, color) => { x.fillStyle = color; x.beginPath(); x.moveTo(c + ca * 116 + d, c + sa * 116 + d); x.lineTo(c + ca * 70 + px * 2.6 + d, c + sa * 70 + py * 2.6 + d); x.lineTo(c + ca * 70 - px * 2.6 + d, c + sa * 70 - py * 2.6 + d); x.closePath(); x.fill(); };
    needle(2, 'rgba(0,0,0,.5)'); needle(0, lim ? '#ff3a54' : '#ffffff');
    // Clean bare digital speed & gear numerals (zero boxy gear border)
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const put = (t, y, color) => { x.fillStyle = 'rgba(0,0,0,.68)'; x.fillText(t, c + 1.8, y + 2); x.fillStyle = color; x.fillText(t, c, y); };
    x.font = '700 66px "Avenir Next", "Helvetica Neue", sans-serif'; put(String(speed), c + 24, boostOn ? '#e8fcff' : '#ffffff');
    x.font = '800 32px "Avenir Next", "Helvetica Neue", sans-serif'; put(gear, c + 92, lim ? '#ff4058' : '#ff8650');
  }

  // a close pass: the gap, and how many in a row. Score is distance only, so there are no points here
  let passes = 0, passAt = 0;
  function nearMiss(gap) {
    const now = performance.now(); passes = now - passAt < 4000 ? passes + 1 : 1; passAt = now;
    passGap.textContent = units ? Math.max(1, Math.round(gap * 39.4)) + ' in' : Math.max(1, Math.round(gap * 100)) + ' cm';
    passCount.textContent = passes > 1 ? '\u00d7' + passes : '';
    passEl.classList.remove('on'); void passEl.offsetWidth; passEl.classList.add('on');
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

  // drift angle: an arc with a needle that swings to the side the tail is on, redrawn only when the angle changes
  function drawDrift(v) {
    const deg = v.drifting ? Math.round(v.driftAng * 180 / Math.PI) : 0;
    if (deg === gaugeDeg) return;
    gaugeDeg = deg; gauge.classList.toggle('on', !!deg);
    if (!deg) return;
    const x = gauge.getContext('2d'); x.clearRect(0, 0, 440, 128); x.lineCap = 'round';
    const at = d => -Math.PI / 2 + d / 50 * 0.75, cy = 300, r = 226;
    x.lineWidth = 6; x.strokeStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.arc(220, cy, r, at(-50), at(50)); x.stroke();
    // Crisp angle tick marks along the drift arc
    for (let d = -45; d <= 45; d += 15) {
      const a = at(d), major = d % 30 === 0 || d === 0;
      x.lineWidth = major ? 2.5 : 1.5; x.strokeStyle = d === 0 ? 'rgba(255,255,255,.72)' : 'rgba(255,255,255,.35)';
      x.beginPath(); x.moveTo(220 + Math.cos(a) * (r - (major ? 12 : 8)), cy + Math.sin(a) * (r - (major ? 12 : 8)));
      x.lineTo(220 + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); x.stroke();
    }
    const hot = Math.abs(deg) > 35, col = hot ? '#ff2f6d' : '#ff9838';
    x.lineWidth = 7; x.strokeStyle = col; x.beginPath(); x.arc(220, cy, r, at(Math.min(0, -deg)), at(Math.max(0, -deg))); x.stroke();
    const aEnd = at(-deg);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(220 + Math.cos(aEnd) * r, cy + Math.sin(aEnd) * r, 4.5, 0, TAU); x.fill();
    x.textAlign = 'center';
    x.font = '800 42px "Avenir Next", "Helvetica Neue", sans-serif';
    x.fillStyle = 'rgba(0,0,0,.6)'; x.fillText(Math.abs(deg) + '\u00b0', 221.5, 99.5);
    x.fillStyle = '#fff'; x.fillText(Math.abs(deg) + '\u00b0', 220, 98);
    x.font = '800 22px "Avenir Next", sans-serif';
    x.fillStyle = hot ? 'rgba(255,95,130,.9)' : 'rgba(255,220,170,.78)'; x.fillText('DRIFT', 220, 125);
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
    drawDrift(v);
    warnings();
    // Active driving state pill (boost / drift)
    const label = v.boosting > 0.5 ? 'BOOSTING' : ''; // the drift gauge says when a slide is on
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
  return { draw, drawMap, reset, impact, nearMiss };
})();
drawHud = HUD.draw;
drawMiniFixed = HUD.drawMap;
