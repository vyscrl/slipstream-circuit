// Renders the garage card sheet for ROSTER: report.url is dist/thumbs.jpg, report.ids goes in dist/thumbs.js.
// CAPTURE_PROBE=tools/car-cards.js tools/capture-frame.sh /tmp/x.png 'auto&view=2&car=43' ready
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  paused = true;
  await sleep(500);
  const W_ = 360, H_ = 216, cols = 5, rows = Math.ceil(ROSTER.length / cols);
  const sheet = document.createElement('canvas'); sheet.width = W_ * cols; sheet.height = H_ * rows;
  const ctx = sheet.getContext('2d');
  const stage = new THREE.Scene();
  stage.add(new THREE.HemisphereLight(0xdfe6ff, 0x20222a, 0.7));
  const key = new THREE.DirectionalLight(0xfff2e6, 1.1); key.position.set(5, 7, 4); stage.add(key);
  const rim = new THREE.DirectionalLight(0xbfd0ff, 0.8); rim.position.set(-6, 3, -5); stage.add(rim);
  const oldTone = renderer.toneMapping;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setPixelRatio(1); renderer.setSize(W_ * 2, H_ * 2, false); renderer.setRenderTarget(null);
  renderer.setClearColor(0x000000, 1);
  const cam = new THREE.PerspectiveCamera(17, W_ / H_, 0.1, 40);
  stage.background = new THREE.Color(0x222632);
  const ids = [];
  for (let n = 0; n < ROSTER.length; n++) {
    if (ROSTER[n] !== carIdx) selectCar(ROSTER[n]);
    const car = cur, until = performance.now() + 20000;
    while (car.spec.model && !car.ready) { if (performance.now() > until) throw new Error(car.spec.id + ' timeout'); await sleep(30); }
    dress(car, SHOW.env); car.root.position.set(0, 0, 0); car.root.rotation.set(0, 0, 0); car.root.visible = true; stage.add(car.root);
    await sleep(250);
    cam.position.set(5.7, 2.15, 7.2); cam.lookAt(0, 0.55, 0);
    renderer.render(stage, cam);
    ctx.drawImage(canvas, (n % cols) * W_, Math.floor(n / cols) * H_, W_, H_);
    stage.remove(car.root); ids.push(car.spec.id);
  }
  const url = sheet.toDataURL('image/jpeg', 0.86);
  sheet.style.cssText = 'position:fixed;inset:0;width:100%;z-index:100000'; document.body.append(sheet);
  return { ready: true, ids, url };
})()
