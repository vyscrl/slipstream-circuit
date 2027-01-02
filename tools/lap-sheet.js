// A full lap as the driver sees it: one frame every LAP_STEP metres through the game's own camera.
// report.sheets[] are data URLs of 4x4 contact sheets labelled with distance along the road.
// CAPTURE_PROBE=tools/lap-sheet.js tools/capture-frame.sh /tmp/x.png 'map=passosera&auto&view=2&car=43' ready
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 300 && !(state === 'drive' && document.getElementById('loading').classList.contains('hide')); i++) await sleep(100);
  await sleep(2500);
  shotAuto = false;
  const Q = new URLSearchParams(location.search), step = +Q.get('step') || 160, from = +Q.get('from') || 60, to = +Q.get('to') || W.L;
  const sheets = [];
  let sheet, ctx, n = 0;
  for (let s = from; s < to; s += step, n++) {
    if (n % 16 === 0) { if (sheet) sheets.push(sheet.toDataURL('image/jpeg', 0.84)); sheet = document.createElement('canvas'); sheet.width = 1920; sheet.height = 1080; ctx = sheet.getContext('2d'); }
    const p = spawnPose(s, 1.8); veh.reset(p.x, p.z, p.yaw); veh.vf = 4; camState.yaw = p.yaw; roadHint = -1;
    await sleep(+Q.get('settle') || 700);
    const x = (n % 4) * 480, y = Math.floor(n % 16 / 4) * 270;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { ctx.drawImage(canvas, x, y, 480, 270); r(); })));
    ctx.fillStyle = '#000'; ctx.fillRect(x, y, 74, 24); ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif'; ctx.fillText(Math.round(s) + ' m', x + 6, y + 18);
  }
  sheets.push(sheet.toDataURL('image/jpeg', 0.84));
  return { ready: true, lap: Math.round(W.L), sheets };
})()
