'use strict';
// ---------- driving HUD: dial, route map, trip figures and side-traffic warnings ----------
// Replaces main.js's drawHud and drawMiniFixed. Text is only written when it changes and the dial is one small
// canvas, so the HUD costs well under a millisecond a frame.
const HUD = (() => {
  const css = document.createElement('style');
  css.textContent = `
#speedo,#nitro,#tod,#asst{display:none!important}
#dial{position:absolute;right:18px;bottom:10px;width:290px;height:290px}
#mini{width:190px;height:190px;left:20px;bottom:20px;border-radius:22px;border:1px solid rgba(79,230,255,.3)}
#mapName{position:absolute;left:20px;bottom:218px;font-size:11px;font-weight:800;letter-spacing:.28em;text-transform:uppercase}
#mapName b{display:block;color:var(--amber);font-size:10px;margin-top:3px}
#trip{position:absolute;left:20px;top:18px;display:grid;grid-template-columns:repeat(2,auto);gap:10px 26px;padding:12px 18px 12px 16px;border-left:3px solid var(--hot);background:linear-gradient(90deg,rgba(8,8,20,.6),rgba(8,8,20,0));font-size:9px;font-weight:800;letter-spacing:.28em;color:var(--mute)}
#trip b{display:block;margin-top:2px;font-size:19px;font-style:italic;letter-spacing:.02em;color:var(--ink);font-variant-numeric:tabular-nums}
#score{top:12px}
#best.beat{color:#7dffb0}
.side-warn{position:absolute;top:32%;bottom:32%;width:70px;opacity:0;transition:opacity .12s}
.side-warn.on{opacity:1}
#warnL{left:0;background:linear-gradient(90deg,rgba(255,150,40,.6),transparent);clip-path:polygon(0 0,100% 30%,100% 70%,0 100%)}
#warnR{right:0;background:linear-gradient(270deg,rgba(255,150,40,.6),transparent);clip-path:polygon(100% 0,0 30%,0 70%,100% 100%)}
#ahead{position:absolute;left:50%;bottom:24%;transform:translateX(-50%);padding:3px 14px;border-radius:20px;background:rgba(255,47,85,.8);font-size:11px;font-weight:900;letter-spacing:.3em;opacity:0;transition:opacity .12s}
#ahead.on{opacity:1}
body.fp #dial{transform:scale(.62);transform-origin:bottom right;opacity:.9}
body.fp #trip,body.fp #mapName{display:none}
#fps{left:230px}
@media (pointer:coarse){#dial{width:170px;height:170px;bottom:138px;right:8px}#mini{width:96px;height:96px;left:12px;bottom:calc(136px + env(safe-area-inset-bottom))}#mapName,#trip{display:none}#fps{left:12px}}
@media (max-width:760px),(max-height:600px){#dial{width:190px;height:190px}#mini{width:120px;height:120px}#mapName{display:none}#trip{top:56px;gap:6px 14px;padding:8px 12px}#trip b{font-size:14px}}
`;
  document.head.append(css);
  const hud = $('hud');
  const add = (tag, id, html) => { const e = document.createElement(tag); e.id = id; if (html) e.innerHTML = html; hud.append(e); return e; };
  const dial = add('canvas', 'dial'), mapName = add('div', 'mapName', '<span></span><b></b>');
  const trip = add('div', 'trip', '<div>DISTANCE<b></b></div><div>TIME<b></b></div><div>TOP SPEED<b></b></div><div>AVERAGE<b></b></div>');
  const warnL = add('div', 'warnL'), warnR = add('div', 'warnR'), ahead = add('div', 'ahead');
  warnL.className = warnR.className = 'side-warn'; ahead.textContent = 'BRAKE';
  const tripB = [...trip.querySelectorAll('b')];
  const mini = $('mini');

  const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  let run = { time: 0, dist: 0, top: 0 }, shownAt = 0, dialKey = '', best0 = null;
  const reset = () => { run = { time: 0, dist: 0, top: 0 }; best0 = sc.best; $('best').classList.remove('beat'); };

  function size(canvas, css) {
    const k = Math.min(2, window.devicePixelRatio || 1), w = Math.round((canvas.clientWidth || css) * k);
    if (canvas.width !== w) { canvas.width = canvas.height = w; dialKey = ''; }
    const x = canvas.getContext('2d'); x.setTransform(w / css, 0, 0, w / css, 0, 0); return x;
  }

  const A0 = Math.PI * 0.75, SWEEP = Math.PI * 1.5;
  function drawDial(v) {
    const speed = Math.round(v.speed * (units ? MPH : 3.6)), f = clamp(v.rpm / v.p.redline, 0, 1), gear = v.reverse ? 'R' : String(v.gear);
    const key = [speed, Math.round(f * 120), gear, Math.round(v.nitro * 60), v.boosting > 0.5, units, dial.clientWidth].join();
    if (key === dialKey) return;
    const x = size(dial, 290); dialKey = key;
    const c = 145; x.clearRect(0, 0, 290, 290);
    const bg = x.createRadialGradient(c, c, 40, c, c, 140); bg.addColorStop(0, 'rgba(8,8,22,.78)'); bg.addColorStop(0.8, 'rgba(8,8,22,.46)'); bg.addColorStop(1, 'rgba(8,8,22,0)');
    x.fillStyle = bg; x.beginPath(); x.arc(c, c, 140, 0, TAU); x.fill();
    // tachometer segments: cyan, then amber, then red at the limiter
    x.lineWidth = 14;
    for (let i = 0; i < 44; i++) {
      const t = (i + 0.5) / 44;
      x.strokeStyle = t > f ? (t > 0.9 ? 'rgba(255,47,85,.3)' : 'rgba(255,255,255,.12)') : t > 0.9 ? '#ff2f55' : t > 0.72 ? '#ffb02e' : '#4fe6ff';
      x.beginPath(); x.arc(c, c, 118, A0 + i / 44 * SWEEP, A0 + (i + 0.78) / 44 * SWEEP); x.stroke();
    }
    // nitro runs round the inside
    x.lineWidth = 6; x.strokeStyle = 'rgba(255,255,255,.1)'; x.beginPath(); x.arc(c, c, 100, A0, A0 + SWEEP); x.stroke();
    x.strokeStyle = v.boosting > 0.5 ? '#ffffff' : '#ff2f6d'; x.beginPath(); x.arc(c, c, 100, A0, A0 + SWEEP * clamp(v.nitro, 0.001, 1)); x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 6;
    x.fillStyle = '#f6f4ff'; x.font = 'italic 900 70px "Avenir Next", sans-serif'; x.fillText(String(speed), c, c + 18);
    x.fillStyle = 'rgba(246,244,255,.65)'; x.font = '800 12px "Avenir Next", sans-serif'; x.fillText(units ? 'M P H' : 'K M / H', c, c + 40);
    x.fillStyle = '#ffb02e'; x.font = 'italic 900 34px "Avenir Next", sans-serif'; x.fillText(gear, c, c + 86);
    x.fillStyle = v.boosting > 0.5 ? '#fff' : 'rgba(246,244,255,.55)'; x.font = '800 10px "Avenir Next", sans-serif'; x.fillText('N I T R O', c, c - 52);
    if (f > 0.92) { x.fillStyle = '#ff2f55'; x.fillText('S H I F T', c, c - 68); }
    x.shadowBlur = 0;
  }

  const clockText = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const far = m => units ? (m / 1609.34).toFixed(m < 16093 ? 2 : 1) + ' mi' : (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km';

  function warnings() {
    let left = false, right = false, brake = false;
    if (OPT.alerts) {
      const cs = Math.cos(veh.yaw), sn = Math.sin(veh.yaw);
      for (const t of traffic.cars) {
        if (t.out) continue;
        const dx = t.x - veh.x, dz = t.z - veh.z, fwd = dx * sn + dz * cs;
        if (fwd < -14 || fwd > 60) continue;
        const side = dz * sn - dx * cs, len = t.type.len; // metres to the driver's right
        if (Math.abs(side) > 1.9 && Math.abs(side) < 5 && fwd > -len / 2 - 4 && fwd < len / 2 + 2) { if (side > 0) right = true; else left = true; }
        else if (Math.abs(side) <= 1.6 && fwd > 0) {
          const closing = veh.vf - t.v;
          if (closing > 6 && (fwd - len / 2 - 2.3) / closing < 0.9) brake = true;
        }
      }
    }
    warnL.classList.toggle('on', left); warnR.classList.toggle('on', right); ahead.classList.toggle('on', brake);
  }

  function draw(dt) {
    document.body.classList.toggle('fp', camMode === 0);
    const v = veh;
    $('fxv').style.opacity = (v.boosting * 0.9 + clamp((v.speed - 55) / 80, 0, 0.35)).toFixed(2);
    run.time += dt; if (v.vf > 5 && !RUN.over) run.dist += v.vf * dt; run.top = Math.max(run.top, v.speed);
    if (best0 === null) best0 = sc.best;
    const score = Math.floor(sc.total);
    if (score > sc.best) { sc.best = score; if (performance.now() - sc.savedAt > 2000) { sc.savedAt = performance.now(); try { localStorage.setItem('visceralBest', score); } catch (e) {} } }
    text($('pts'), score.toLocaleString());
    text($('best'), best0 > 0 && score > best0 ? 'NEW BEST' : 'BEST ' + sc.best.toLocaleString());
    $('best').classList.toggle('beat', best0 > 0 && score > best0);
    drawDial(v);
    warnings();
    trip.classList.toggle('hide', !OPT.trip);
    mini.classList.toggle('hide', !OPT.map); mapName.classList.toggle('hide', !OPT.map);
    const now = performance.now();
    if (now - shownAt > 250) {
      shownAt = now;
      const speed = m => Math.round(m * (units ? MPH : 3.6)) + (units ? ' mph' : ' km/h');
      text(tripB[0], far(run.dist)); text(tripB[1], clockText(run.time)); text(tripB[2], speed(run.top)); text(tripB[3], speed(run.time > 1 ? run.dist / run.time : 0));
      text(mapName.firstChild, W.map.name);
      text(mapName.lastChild, TODS[W.todIdx].name + '  ·  ' + Math.round(wrapS(rq.s) / W.L * 100) + '% of lap');
    }
    const showFps = fpsOn || OPT.fps;
    $('fps').classList.toggle('hide', !showFps);
    if (showFps) text($('fps'), `${fpsAvg.toFixed(0)} fps · ${pr.toFixed(2)}x`);
  }

  // route map: heading up, with the whole loop in the corner
  let loop = null;
  function loopPath() {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (const [px, pz] of W.P) { a = Math.min(a, px); b = Math.max(b, px); c = Math.min(c, pz); d = Math.max(d, pz); }
    const k = 44 / Math.max(b - a, d - c), path = new Path2D();
    const at = (px, pz) => [190 - 36 - (px - (a + b) / 2) * k, 36 - (pz - (c + d) / 2) * k]; // x flips so the loop is not mirrored
    for (let i = 0; i < W.N; i += 6) { const q = at(W.P[i][0], W.P[i][1]); i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]); }
    path.closePath();
    return { path, at };
  }
  function drawMap() {
    if (!OPT.map) return;
    const x = size(mini, 190), i0 = roadHint >= 0 ? roadHint : 0;
    loop = loop || loopPath();
    x.clearRect(0, 0, 190, 190); x.fillStyle = 'rgba(8,12,26,.72)'; x.fillRect(0, 0, 190, 190);
    const k = 0.62, cs = Math.cos(veh.yaw), sn = Math.sin(veh.yaw), cx = 95, cy = 128;
    const map = (px, pz) => { const dx = px - veh.x, dz = pz - veh.z; return [cx + (dz * sn - dx * cs) * k, cy - (dx * sn + dz * cs) * k]; };
    x.lineJoin = 'round'; x.beginPath();
    for (let n = -30; n <= 130; n += 3) { const i = wrapI(i0 + Math.round(n / W.ds)), p = map(W.P[i][0], W.P[i][1]); n === -30 ? x.moveTo(p[0], p[1]) : x.lineTo(p[0], p[1]); }
    x.strokeStyle = 'rgba(79,230,255,.18)'; x.lineWidth = 17 * k + 7; x.stroke();
    x.strokeStyle = 'rgba(150,170,220,.5)'; x.lineWidth = 15.2 * k; x.stroke();
    x.fillStyle = '#ff9a3c';
    for (const t of traffic.cars) {
      if (t.out || Math.abs(t.x - veh.x) > 180 || Math.abs(t.z - veh.z) > 180) continue;
      const p = map(t.x, t.z); x.fillRect(p[0] - 1.6, p[1] - t.type.len * k / 2, 3.2, Math.max(4, t.type.len * k));
    }
    x.fillStyle = '#4fe6ff'; x.beginPath(); x.moveTo(cx, cy - 8); x.lineTo(cx + 5, cy + 6); x.lineTo(cx - 5, cy + 6); x.closePath(); x.fill();
    x.fillStyle = 'rgba(8,8,22,.8)'; x.fillRect(128, 6, 56, 60);
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.stroke(loop.path);
    const me = loop.at(veh.x, veh.z); x.fillStyle = '#ff2f6d'; x.beginPath(); x.arc(me[0], me[1], 3.5, 0, TAU); x.fill();
  }

  { const start = RUN.start; RUN.start = function () { reset(); loop = null; dialKey = ''; return start.apply(this, arguments); }; }
  return { draw, drawMap, reset };
})();
drawHud = HUD.draw;
drawMiniFixed = HUD.drawMap;
