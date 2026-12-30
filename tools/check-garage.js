// Evaluated in an isolated capture-frame.sh page. Render up to twelve cars per sheet.
// CAPTURE_GARAGE=1 tools/capture-frame.sh /tmp/cars.png 'auto&view=2&car=0' ready
// Repeat in steps of 12 until the end of the garage.
(async () => {
  if (state !== 'drive') throw new Error('Use auto&view=2&car=<first index>');
  paused = true;
  const sheet = document.createElement('canvas');
  sheet.width = 1280; sheet.height = 720;
  sheet.style.cssText = 'position:fixed;inset:0;z-index:100000';
  document.body.appendChild(sheet);
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#191e24'; ctx.fillRect(0, 0, 1280, 720);
  const stage = new THREE.Scene();
  stage.background = C(0x363e48);
  stage.add(new THREE.HemisphereLight(0xfff9ee, 0x7c899b, 1.4));
  const key = new THREE.DirectionalLight(0xffead2, 1.3);
  key.position.set(6, 8, 3); stage.add(key);
  renderer.setPixelRatio(1);
  renderer.setSize(420, 310, false);
  renderer.setRenderTarget(null);
  const cam = new THREE.PerspectiveCamera(21, 420 / 310, 0.1, 20);
  const start = carIdx, rows = [];
  for (let i = start; i < Math.min(start + 12, CAR_SPECS.length); i++) {
    if (i !== carIdx) selectCar(i);
    const car = cur, id = car.spec.id, I = car.interior, until = performance.now() + 8500;
    while (!car.ready || !(car.donor || I.nativeCabin)) {
      if (performance.now() > until) throw new Error(id + ' model or cabin timeout');
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    setCockpitMode(car, true);
    const version = I.clusterTex.version;
    drawCluster(car, { mph: 63, topMph: veh.perf.topMph, rpm: 4600, redline: car.spec.phys.redline, gearLabel: '3',
      hb: false, nitro: 0.6, boost: false, lights: true });
    const cockpit = (car.donor || I.nativeCabin).visible && I.clusterTex.version > version;
    setCockpitMode(car, false);
    lightsOn = false; veh.brk = 0; updateCar(0);
    const dims = [...car.modelHead, ...car.modelTail].map(m => m.emissiveIntensity);
    lightsOn = true; veh.brk = 1; updateCar(0);
    const passes = cockpit && car.holder.visible && headL.visible && headR.visible &&
      car.modelHead.length && car.modelTail.length && car.wheels.length === 4 &&
      [...car.modelHead, ...car.modelTail].every((m, j) => m.emissiveIntensity > dims[j]);
    if (!passes) console.error('Failed light or cockpit check: ' + id);
    rows.push({ id, cockpit, heads: car.modelHead.length, tails: car.modelTail.length, passed: !!passes });
    stage.add(car.root);
    car.root.position.set(0, 0, 0); car.root.rotation.set(0, 0, 0);
    const sx = (i - start) % 3 * 426, sy = Math.floor((i - start) / 3) * 180;
    for (const end of [1, -1]) {
      cam.position.set(end * 1.55, 1.32, end * 7.7); cam.lookAt(0, 0.68, 0);
      renderer.render(stage, cam);
      ctx.drawImage(canvas, sx + (end === 1 ? 0 : 210), sy, 210, 155);
    }
    ctx.fillStyle = passes ? '#f2f7ff' : '#ff5533'; ctx.font = 'bold 15px sans-serif';
    ctx.fillText(i + '   ' + car.spec.name, sx + 8, sy + 172);
    stage.remove(car.root);
  }
  await new Promise(requestAnimationFrame);
  return { ready: rows.length > 0 && rows.every(r => r.passed), rows };
})()
