'use strict';
// ---------- Passo Sera landmarks: things to drive toward on the long forest stretches ----------
// A cable car over the road, a waterfall in the cutting, and watchtowers placed dead ahead of the big bends.
if (typeof window.buildPassoSera === 'function') {
  const FALLS = 3250, CABLE = 2120, TOWERS = [[1900, 2450], [4700, 5820]];

  // keep the forest out of the waterfall's sightline. strada-forest.js asks inVillage() before it plants or places a rock;
  // its distant woods ask with depth 34, and only those must also stay off the cliff itself
  const clearAt = (x, z, depth) => {
    const q = {};
    roadQuery(x, z, -1, q);
    return q.lat > ROAD_HALF + 1.5 && q.lat < (depth === 34 ? 55 : 19) && q.s > FALLS - 90 && q.s < FALLS + 30;
  };
  if (typeof inVillage === 'function') inVillage = (base => (x, z, depth) => base(x, z, depth) || clearAt(x, z, depth))(inVillage);

  const stone = (hex, rough = 0.95) => new THREE.MeshStandardMaterial({ color: C(hex), roughness: rough, flatShading: true });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const block = (parent, mat, x, y, z, w, h, d, ry = 0) => {
    const m = new THREE.Mesh(box, mat);
    m.position.set(x, y, z); m.scale.set(w, h, d); m.rotation.y = ry;
    parent.add(m);
    return m;
  };

  // falling water: streaks scrolling down a curved sheet, thinning at the edges and breaking up near the foot
  function waterfall(scene, b) {
    const q = posAt(FALLS, ROAD_HALF + 22), yaw = Math.atan2(q.tx, q.tz);
    const g = new THREE.Group(); g.position.set(q.x, 0, q.z);
    // the sheet faces back down the road and across it, where the approaching driver is
    g.rotation.y = yaw + Math.PI * 0.72;
    // the cliff is the pass's own mossy rock, stacked
    const rr = localRand(6161), tint = [0x6a6f66, 0x585e58, 0x7a7b72].map(C), at = new THREE.Vector3();
    g.updateMatrixWorld();
    const rock = (x, y, z, w, h) => { g.localToWorld(at.set(x, y, z)); b.put(FALLS, 'ps_rock', at.x, at.y, at.z, rr() * TAU, w, h, w, tint[(rr() * 3) | 0]); };
    for (let row = 0; row < 5; row++) for (let x = -14 + row * 1.5; x <= 14 - row * 1.5; x += 4.4) {
      const behind = Math.abs(x) < 5;
      rock(x + rr() * 2 - 1, 1.5 + row * 5.2 + rr() * 1.5, (behind ? -6 : -3.8) - row * 0.5 - rr() * 1.5, 3.4 + rr() * 1.4, 3.4 + rr() * 1.6);
    }
    for (let i = 0; i < 12; i++) { const a = rr() * Math.PI; rock(Math.cos(a) * (6 + rr() * 4), 0.2, 2 + Math.sin(a) * (3 + rr() * 3), 0.7 + rr(), 0.7 + rr()); }
    const sheet = new THREE.PlaneGeometry(7.5, 25, 8, 24), P = sheet.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), down = 0.5 - y / 25;
      P.setX(i, P.getX(i) * (0.55 + down * 0.75));
      P.setZ(i, down * down * 2.6 + Math.sin(y * 0.9) * 0.18);
    }
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; varying vec2 vUv;
        float h(float n){ return fract(sin(n) * 43758.5453); }
        float streak(float x, float y, float speed){ float col = floor(x); float v = y * 5.0 + uTime * speed + h(col) * 9.0; float a = h(col + floor(v) * 7.3), b = h(col + (floor(v) + 1.0) * 7.3); return mix(a, b, smoothstep(0.0, 1.0, fract(v))); }
        void main(){
          float s = streak(vUv.x * 22.0, vUv.y, 5.2) * 0.6 + streak(vUv.x * 47.0, vUv.y * 2.0, 8.5) * 0.4;
          float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          float a = edge * (0.32 + 0.68 * smoothstep(0.3, 0.8, s));
          vec3 c = mix(vec3(0.36, 0.48, 0.55), vec3(1.15, 1.2, 1.22), s);
          c = mix(c, vec3(1.2), smoothstep(0.16, 0.0, vUv.y));
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
    });
    const fall = new THREE.Mesh(sheet, mat); fall.position.y = 12.5; fall.renderOrder = 6;
    fall.onBeforeRender = () => { mat.uniforms.uTime.value = performance.now() / 1000; };
    g.add(fall);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(6.5, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: C(0x2c5560), roughness: 0.1, metalness: 0.6 }));
    pool.position.set(0, 0.04, 3.5); g.add(pool);
    const puff = canvasTex(64, 64, (x, w) => { const gr = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); }, { repeat: false });
    const spray = new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.4, depthWrite: false });
    for (const [x, y, z, k] of [[-2.5, 1.2, 3, 5], [2, 1, 4, 6], [0, 2.6, 3.4, 7]]) { const m = new THREE.Sprite(spray); m.position.set(x, y, z); m.scale.setScalar(k); m.renderOrder = 7; g.add(m); }
    scene.add(g);
  }

  // two lattice pylons, a sagging pair of cables over the road, and cabins riding them
  function cableCar(scene) {
    const steel = new THREE.MeshStandardMaterial({ color: C(0x596069), roughness: 0.5, metalness: 0.7 });
    const red = new THREE.MeshStandardMaterial({ color: C(0xb3251d), roughness: 0.35, metalness: 0.3 });
    const glass = new THREE.MeshStandardMaterial({ color: C(0x1c2a36), roughness: 0.1, metalness: 0.8 });
    const end = (lat, y) => { const q = posAt(CABLE + lat * 0.35, lat); return new THREE.Vector3(q.x, y, q.z); };
    const a = end(-40, 8), b = end(44, 24);
    for (const top of [a, b]) {
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const leg = block(scene, steel, top.x + dx * 1.3, top.y / 2, top.z + dz * 1.3, 0.32, top.y * 1.005, 0.32);
        leg.rotation.set(-dz * Math.atan(0.9 / top.y), 0, dx * Math.atan(0.9 / top.y));
      }
      for (let y = 3; y < top.y; y += 4) block(scene, steel, top.x, y, top.z, 2.5 - y / top.y, 0.16, 2.5 - y / top.y);
      block(scene, steel, top.x, top.y + 0.4, top.z, 5.5, 0.6, 1.2, Math.atan2(b.x - a.x, b.z - a.z));
    }
    const side = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(2.2);
    const along = (t, k) => new THREE.Vector3().lerpVectors(a, b, t).addScaledVector(side, k).setY(a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * 2.2);
    for (const k of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => along(i / 12, k)));
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.14, 4), steel));
    }
    const cabins = [-1, 1].map(k => {
      const cab = new THREE.Group();
      block(cab, steel, 0, -1.4, 0, 0.34, 2.8, 0.34); block(cab, steel, 0, 0, 0, 0.5, 0.4, 1.2);
      block(cab, red, 0, -3.6, 0, 2.5, 1.9, 3.4);
      block(cab, glass, 0, -3.35, 0, 2.56, 0.85, 3.46);
      block(cab, red, 0, -2.55, 0, 2.7, 0.22, 3.6);
      cab.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      scene.add(cab);
      return { cab, k };
    });
    const ride = () => {
      const t = performance.now() / 60000;
      for (const { cab, k } of cabins) cab.position.copy(along(0.48 + 0.045 * k + 0.05 * Math.sin(TAU * t) * k, k)); // they stay over the lanes, clear of the canopy
    };
    // the cabins move whenever any part of the line is drawn
    const ticker = new THREE.Mesh(box, steel); ticker.position.copy(along(0.5, 0)); ticker.frustumCulled = false; ticker.scale.setScalar(0.001); ticker.onBeforeRender = ride; scene.add(ticker);
    ride();
  }

  // a ruined watchtower on a crag, set straight ahead of a driver coming into a bend
  function watchtower(scene, from, to, seed) {
    const road = {};
    let best = null;
    for (let s = from; s < to; s += 20) for (const d of [140, 175, 220]) {
      const p = posAt(s, 0), x = p.x + p.tx * d, z = p.z + p.tz * d;
      roadQuery(x, z, -1, road);
      const off = Math.abs(road.lat);
      if (!best || Math.min(off, 45) - d * 0.04 > best.score) best = { x, z, off, from: Math.round(s), score: Math.min(off, 45) - d * 0.04 };
    }
    if (!best || best.off < 20) return; // no bend sharp enough to stand it in
    const wall = stone(0x8f8779), dark = stone(0x2a2925), crag = stone(0x59605a), roof = stone(0x8a4331, 0.8);
    const g = new THREE.Group(), rr = localRand(seed), lump = new THREE.IcosahedronGeometry(1, 1);
    g.position.set(best.x, 0, best.z); g.rotation.y = rr() * TAU; g.scale.set(1.1, 1.35, 1.1);
    const reach = Math.min(1, (best.off - 8) / 24);
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(lump, crag), a = rr() * TAU, d = rr() * 12 * reach;
      m.position.set(Math.cos(a) * d, rr() * 9, Math.sin(a) * d);
      m.scale.set((5 + rr() * 6) * reach, 5 + rr() * 8, (5 + rr() * 6) * reach); m.rotation.set(rr(), rr() * 3, rr());
      g.add(m);
    }
    block(g, wall, 0, 27, 0, 8, 30, 8);
    block(g, wall, 0, 42.6, 0, 9.4, 1.6, 9.4);
    for (let i = -1; i <= 1; i++) for (const [x, z] of [[i * 3.6, 4.2], [i * 3.6, -4.2], [4.2, i * 3.6], [-4.2, i * 3.6]]) block(g, wall, x, 44.2, z, 1.6, 1.8, 1.6);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(4.6, 9, 4), roof); spire.position.y = 49; spire.rotation.y = Math.PI / 4; g.add(spire);
    for (const y of [24, 31, 38]) for (const [x, z, ry] of [[0, 4.05, 0], [0, -4.05, 0], [4.05, 0, Math.PI / 2], [-4.05, 0, Math.PI / 2]]) block(g, dark, x, y, z, 1.1, 2.4, 0.1, ry);
    block(g, wall, 9 * reach, 15, 2, 9 * reach, 7, 3); // what is left of the curtain wall
    scene.add(g);
  }

  window.buildPassoSera = (base => function (scene, b) {
    base(scene, b);
    waterfall(scene, b);
    cableCar(scene);
    TOWERS.forEach(([from, to], i) => watchtower(scene, from, to, 900 + i * 17));
  })(window.buildPassoSera);
}
