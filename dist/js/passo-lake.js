'use strict';
// ---------- Passo Sera lakes: open water, a stone shore and snow peaks on the stretches passo-sera.js leaves clear ----------
if (typeof window.buildPassoSera === 'function') {
  const SHORE = 13, REACH = 210; // metres left of the centre line

  // strada-forest.js asks inVillage() before it plants anything, so the water answers to it too
  const lakeAt = (x, z) => {
    const q = {};
    roadQuery(x, z, -1, q);
    return q.lat < -(SHORE - 1) && q.lat > -(REACH + 40) && window.PASSO_LAKES.some(([a, b]) => q.s > a - 10 && q.s < b + 10);
  };
  if (typeof inVillage === 'function') inVillage = (base => (x, z, depth) => base(x, z, depth) || lakeAt(x, z))(inVillage);

  const waterMaterial = () => new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uDeep: { value: new THREE.Color(0.006, 0.036, 0.055) }, uSky: { value: new THREE.Color(0.16, 0.3, 0.52) }, uGlow: { value: new THREE.Color(0.62, 0.44, 0.3) }, uSun: { value: new THREE.Vector3(0, 1, 0) } },
    vertexShader: `attribute float depth; varying float vDepth; varying vec3 vWorld;
      void main(){ vDepth = depth; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `uniform float uTime; uniform vec3 uDeep, uSky, uGlow, uSun; varying float vDepth; varying vec3 vWorld;
      void main(){
        vec2 p = vWorld.xz;
        vec2 n = vec2(sin(p.x * 0.31 + p.y * 0.17 + uTime * 1.1) + 0.6 * sin(p.y * 0.73 - uTime * 1.7), sin(p.y * 0.27 - p.x * 0.21 + uTime * 0.9) + 0.6 * sin(p.x * 0.67 + uTime * 1.5));
        vec3 eye = cameraPosition - vWorld; float far = length(eye); eye /= far;
        vec3 normal = normalize(vec3(n.x * 0.035, 1.0, n.y * 0.035));
        float fresnel = 0.04 + 0.7 * pow(1.0 - max(dot(eye, normal), 0.0), 4.0);
        vec3 back = reflect(-eye, normal);
        vec3 sky = mix(uGlow, uSky, smoothstep(0.0, 0.22, back.y));
        vec3 c = mix(uDeep, sky, fresnel);
        c = mix(c, uSky * 1.3, smoothstep(90.0, 420.0, far) * 0.45); // the water's own haze, thinner than the road's
        c += uGlow * pow(max(dot(back, normalize(uSun)), 0.0), 180.0) * 3.0;
        c = mix(c, vec3(0.09, 0.11, 0.06), 1.0 - smoothstep(0.0, 0.07, vDepth)); // the stony shallows
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }`,
  });

  // a ribbon of water alongside the road, narrowing to a point at both ends of the stretch
  function lakeGeometry(from, to) {
    const pos = [], depth = [], idx = [], across = [0, 0.04, 0.12, 0.35, 0.65, 1];
    const steps = Math.ceil((to - from) / 8);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, s = from + (to - from) * t, open = Math.pow(Math.sin(Math.PI * clamp(t, 0.015, 0.985)), 0.45);
      const near = SHORE + 2.2 * Math.sin(s * 0.043) + 1.4 * Math.sin(s * 0.117);
      for (const a of across) {
        const q = posAt(s, -(near + (REACH - near) * a * open));
        pos.push(q.x, 0.035, q.z); depth.push(a === 1 ? 0 : a);
      }
    }
    const n = across.length;
    for (let i = 0; i < steps; i++) for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + n;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1));
    g.setIndex(idx);
    return g;
  }

  // a row of jagged summits on the far shore: rock below, snow where it is high and not too steep
  function massif(from, to, seed) {
    const r = localRand(seed), cols = 72, rows = 12, pos = [], col = [], idx = [];
    const rock = C(0x4a5560), wood = C(0x1f2c1e), snow = C(0xe8edf4), c = new THREE.Color(), haze = C(0x8ea6c4);
    const peaks = Array.from({ length: 7 }, (_, k) => [(k + 0.2 + r() * 0.6) / 7, 110 + r() * 150, 0.06 + r() * 0.07]);
    for (let i = 0; i <= cols; i++) {
      const t = i / cols, s = from - 160 + (to - from + 320) * t;
      let crest = 0;
      for (const [at, h, w] of peaks) crest = Math.max(crest, h * (1 - Math.abs(t - at) / (w * 2.2)));
      crest *= Math.pow(Math.sin(Math.PI * clamp(t, 0.02, 0.98)), 0.35);
      for (let j = 0; j <= rows; j++) {
        const v = j / rows, lat = REACH - 20 + v * 260 + Math.sin(i * 1.7 + j * 2.3) * 9;
        const y = Math.max(-1, crest * Math.pow(v, 1.15) * (1 + 0.08 * Math.sin(i * 2.9 + j * 1.3) + (r() - 0.5) * 0.07));
        const q = posAt(s, -lat);
        pos.push(q.x, y, q.z);
        c.copy(wood).lerp(rock, clamp((y - 30) / 35, 0, 1)).lerp(snow, clamp((y - 105 - r() * 35) / 28, 0, 1));
        c.lerp(haze, 0.22 + 0.2 * (1 - v));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j, b = a + rows + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const flat = g.toNonIndexed(); flat.computeVertexNormals(); // faceted faces read as rock
    return new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  }

  // one big summit standing where the road points as each lake opens, so the mountains are ahead and not only beside
  function summit(at, seed) {
    const road = {}, p = posAt(at, 0);
    let x = 0, z = 0;
    for (let d = 750; d <= 2600; d += 50) { // as near as it can stand without its foot crossing the road
      x = p.x + p.tx * d; z = p.z + p.tz * d;
      roadQuery(x, z, -1, road);
      if (road.dist > 450) break; // dist, not lat: dead ahead of the road the sideways offset is small or anything at all
    }
    const fit = clamp((road.dist - 40) / 410, 0.15, 1); // if no site is clear enough, a narrower foot
    const r = localRand(seed), around = 40, up = 14, H = 330, pos = [], col = [], idx = [];
    const rock = C(0x46525f), wood = C(0x1f2c1e), snow = C(0xeef2f8), haze = C(0x8ea6c4), c = new THREE.Color();
    const ridge = Array.from({ length: around }, () => r());
    for (let i = 0; i <= around; i++) {
      const a = TAU * i / around, k = ridge[i % around];
      for (let j = 0; j <= up; j++) {
        const v = j / up; // foot to peak
        const radius = fit * 290 * Math.pow(1 - v, 0.85) * (0.75 + 0.55 * k + 0.16 * Math.sin(i * 2.3 + j * 1.9));
        const y = H * Math.pow(v, 1.12) * (1 + 0.05 * Math.sin(i * 3.1 + j * 2.7) * (1 - v)) - 4;
        pos.push(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius);
        c.copy(wood).lerp(rock, clamp((y - 45) / 50, 0, 1)).lerp(snow, clamp((y - 165 - 70 * k) / 35, 0, 1)).lerp(haze, 0.3 - 0.12 * v);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < around; i++) for (let j = 0; j < up; j++) {
      const a = i * (up + 1) + j, b = a + up + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const flat = g.toNonIndexed(); flat.computeVertexNormals();
    return new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  }

  // a few yachts out on the water and a timber jetty by the shore, so the lake is somewhere people go
  function harbour(scene, from, to, seed) {
    const r = localRand(seed);
    const white = new THREE.MeshStandardMaterial({ color: C(0xf2efe6), roughness: 0.6, side: THREE.DoubleSide, emissive: 0x222018 });
    const red = new THREE.MeshStandardMaterial({ color: C(0xb3352a), roughness: 0.5, side: THREE.DoubleSide });
    const timber = new THREE.MeshStandardMaterial({ color: C(0x6d4c30), roughness: 0.9 });
    const box = new THREE.BoxGeometry(1, 1, 1);
    const tri = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return g; };
    const main = tri([[0, 1, 0], [0, 9, 0], [0, 1, -3.6]]), jib = tri([[0, 1, 0.3], [0, 7.4, 0.15], [0, 1, 3]]);
    const hull = new THREE.CylinderGeometry(1, 0.55, 0.9, 4).rotateY(Math.PI / 4).scale(1.4, 1, 5);
    const yachts = [];
    for (let i = 0; i < 6; i++) {
      const s = from + 60 + (to - from - 120) * (i + r() * 0.6) / 6, q = posAt(s, -(32 + r() * 75));
      const boat = new THREE.Group(), h = new THREE.Mesh(hull, i % 3 ? white : red);
      h.position.y = 0.4; boat.add(h, new THREE.Mesh(main, i % 2 ? white : red), new THREE.Mesh(jib, white));
      const mast = new THREE.Mesh(box, timber); mast.position.y = 4.8; mast.scale.set(0.12, 8.8, 0.12); boat.add(mast);
      boat.position.set(q.x, 0, q.z); boat.rotation.y = r() * TAU; scene.add(boat);
      yachts.push({ boat, ph: r() * TAU });
    }
    // they rock on the swell whenever they are drawn
    const ripple = () => { const t = performance.now() / 1000; for (const y of yachts) { y.boat.rotation.z = Math.sin(t * 0.9 + y.ph) * 0.05; y.boat.position.y = Math.sin(t * 1.3 + y.ph) * 0.07; } };
    yachts[0].boat.children[0].onBeforeRender = ripple;
    const mid = from + (to - from) * 0.55;
    for (let lat = ROAD_HALF + 5; lat < ROAD_HALF + 27; lat += 1.1) {
      const q = posAt(mid, -lat), a = Math.atan2(q.tx, q.tz);
      const plank = new THREE.Mesh(box, timber); plank.position.set(q.x, 0.5, q.z); plank.rotation.y = a; plank.scale.set(0.98, 0.1, 2.6); scene.add(plank);
      if (Math.floor(lat) % 4 === 0) for (const d of [-1.2, 1.2]) { const pile = new THREE.Mesh(box, timber); pile.position.set(q.x + d * q.tx, 0.5, q.z + d * q.tz); pile.scale.set(0.24, 1.25, 0.24); scene.add(pile); }
    }
  }

  window.buildPassoSera = (base => function (scene, b) {
    base(scene, b);
    const water = waterMaterial(), stones = [];
    window.PASSO_LAKES.forEach(([from, to], k) => {
      const lake = new THREE.Mesh(lakeGeometry(from, to), water);
      lake.frustumCulled = false;
      lake.onBeforeRender = () => {
        water.uniforms.uTime.value = performance.now() / 1000;
        if (W.sunDir) water.uniforms.uSun.value.copy(W.sunDir);
      };
      scene.add(lake, massif(from, to, 7100 + k * 31), summit(from + 30, 7400 + k * 13));
      harbour(scene, from, to, 300 + k * 7);
      // the low dry-stone wall between the verge and the water
      for (let s = from + 14; s < to - 14; s += 2.4) stones.push(s);
    });
    const r = localRand(5150), o = new THREE.Object3D();
    const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.55, 2.3), new THREE.MeshStandardMaterial({ color: C(0x8d877a), roughness: 0.95, flatShading: true }), stones.length);
    stones.forEach((s, i) => {
      const q = posAt(s, -(ROAD_HALF + 2.3));
      o.position.set(q.x, 0.24 + r() * 0.06, q.z); o.rotation.set(0, Math.atan2(q.tx, q.tz) + (r() - 0.5) * 0.08, 0); o.scale.set(0.85 + r() * 0.35, 0.8 + r() * 0.45, 1);
      o.updateMatrix(); wall.setMatrixAt(i, o.matrix);
    });
    wall.receiveShadow = true; wall.frustumCulled = false; scene.add(wall);
    // boulders and shingle along the water's edge, so the shore is not a ruled line
    const edge = [];
    for (const [from, to] of window.PASSO_LAKES) for (let s = from + 10; s < to - 10; s += 1.7) edge.push(s);
    const shore = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: C(0x7d7a70), roughness: 0.96, flatShading: true }), edge.length);
    edge.forEach((s, i) => {
      const q = posAt(s + r(), -(SHORE + 2.2 * Math.sin(s * 0.043) + 1.4 * Math.sin(s * 0.117) + r() * 2.4 - 0.9)), k = r() < 0.12 ? 0.75 + r() * 0.7 : 0.2 + r() * 0.4;
      o.position.set(q.x, k * 0.18, q.z); o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.set(k * 1.3, k * 0.7, k);
      o.updateMatrix(); shore.setMatrixAt(i, o.matrix);
    });
    shore.receiveShadow = true; shore.frustumCulled = false; scene.add(shore);
  })(window.buildPassoSera);
}
