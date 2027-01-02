'use strict';
// ---------- Passo Sera hills: wooded ground rising behind the tree line, so the pass sits in a valley and not on a plain ----------
if (typeof window.buildPassoSera === 'function') {
  const FOOT = 48, TOP = 210, CELL = 14, TILE = 16, MARGIN = 420; // metres; tiles are TILE cells a side
  let samples = null;

  const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const noise = (x, z) => 0.5 + 0.27 * Math.sin(x * 0.0113 + 1.7) * Math.sin(z * 0.0131 - 0.6) + 0.16 * Math.sin((x + z) * 0.027) + 0.07 * Math.sin(x * 0.061 - z * 0.049);

  // height above the road's plane. Distance is to the nearest point of the whole lap, so no fold of the road is ever buried
  window.passoHill = (x, z) => {
    if (!samples) {
      samples = [];
      for (let s = 0; s < W.L; s += 9) { const p = posAt(s, 0); samples.push([p.x, p.z, p.tx, p.tz, s]); }
    }
    let best = samples[0], d2 = Infinity;
    for (const p of samples) { const e = (x - p[0]) ** 2 + (z - p[1]) ** 2; if (e < d2) { d2 = e; best = p; } }
    const d = Math.sqrt(d2);
    if (d <= FOOT) return 0;
    let h = ease((d - FOOT) / (TOP - FOOT)) * (6 + 40 * noise(x, z));
    // the lakes and their peaks (passo-lake.js) lie to the left: keep the ground there flat, feathered at both ends
    const left = posAt(best[4], -10), isLeft = (left.x - x) ** 2 + (left.z - z) ** 2 < (2 * best[0] - left.x - x) ** 2 + (2 * best[1] - left.z - z) ** 2;
    if (isLeft) for (const [a, b] of window.PASSO_LAKES || []) h *= 1 - ease((Math.min(best[4] - a, b - best[4]) + 170) / 100);
    return h;
  };

  // the mirror and the wet road never show enough of a far hill to pay for drawing it again
  const far = [];
  cullChunks = (base => function (view, reach, detail) {
    base(view, reach, detail);
    const p = view.position;
    for (const m of far) { const c = m.userData.mid; m.visible = detail >= 100 && reach > 200 && Math.hypot(c.x - p.x, c.z - p.z) < (m.isInstancedMesh ? 600 : 1100); }
  })(cullChunks);

  window.buildPassoSera = (base => function (scene, b) {
    base(scene, b);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let s = 0; s < W.L; s += 20) { const p = posAt(s, 0); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    x0 -= MARGIN; z0 -= MARGIN;
    const nx = Math.ceil((x1 + MARGIN - x0) / CELL), nz = Math.ceil((z1 + MARGIN - z0) / CELL), H = new Float32Array((nx + 1) * (nz + 1));
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const edge = Math.min(i, j, nx - i, nz - j) * CELL; // the outermost ground settles back to the plain
      H[i * (nz + 1) + j] = passoHill(x0 + i * CELL, z0 + j * CELL) * ease(edge / 160);
    }

    let grass = null;
    if (typeof PHOTO_GRASS !== 'undefined') {
      grass = new THREE.TextureLoader().load(PHOTO_GRASS.map);
      grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.encoding = THREE.sRGBEncoding; grass.anisotropy = 4;
    }
    const ground = passoMeadow(grass, true);
    // the plain between the verge and the hills is the same ground
    if (W.ground && grass) { const flat = passoMeadow(grass, false); flat.depthWrite = false; W.ground.material = flat; }
    // a distant tree: three crossed cards with a ragged crown painted on them
    const crown = new THREE.BufferGeometry();
    {
      const P = [], U = [], N = [];
      for (let k = 0; k < 3; k++) {
        const cs = Math.cos(k * Math.PI / 3), sn = Math.sin(k * Math.PI / 3);
        for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push(cs * (u - 0.5) * 2.4, v * 3 - 1.5, sn * (u - 0.5) * 2.4); U.push(u, v); N.push(0, 1, 0); }
      }
      crown.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      crown.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      crown.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    }
    const foliage = canvasTex(256, 256, (x, w, h) => {
      const q = localRand(2024);
      x.clearRect(0, 0, w, h);
      x.fillStyle = '#6a6a6a'; x.fillRect(w / 2 - 5, h * 0.72, 10, h * 0.28);
      // leaf dabs from the foot of the crown upward, lighter toward the top left where the sun lands
      for (let i = 0; i < 900; i++) {
        const up = q(), spread = Math.sin(Math.PI * (0.12 + up * 0.86)) * w * (0.36 + 0.07 * Math.sin(up * 23)), px = w / 2 + (q() - 0.5) * 2 * spread, py = h * 0.84 - up * h * 0.8;
        const l = clamp(110 + up * 110 - (px - w * 0.3) * 0.35 + (q() - 0.5) * 70, 60, 255) | 0;
        x.fillStyle = `rgb(${l},${l},${l})`;
        x.beginPath(); x.ellipse(px, py, 5 + q() * 5, 3 + q() * 3, q() * TAU, 0, TAU); x.fill();
      }
    }, { repeat: false, aniso: 4 });
    const leaves = new THREE.MeshLambertMaterial({ map: foliage, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x0a1006 });
    // both faces of a card share the upward normal, so neither side goes black
    leaves.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.split('gl_FrontFacing').join('true'); };
    leaves.customProgramCacheKey = () => 'passo-crown';
    const meadow = C(0x6f7d3c), wood = C(0x2b3a1c), tint = new THREE.Color(), r = localRand(31415), o = new THREE.Object3D();

    for (let ti = 0; ti < nx; ti += TILE) for (let tj = 0; tj < nz; tj += TILE) {
      const pos = [], uv = [], col = [], idx = [], trees = [];
      const wide = Math.min(TILE, nx - ti), deep = Math.min(TILE, nz - tj);
      let high = 0;
      for (let i = 0; i <= wide; i++) for (let j = 0; j <= deep; j++) {
        const x = x0 + (ti + i) * CELL, z = z0 + (tj + j) * CELL, h = H[(ti + i) * (nz + 1) + tj + j];
        high = Math.max(high, h);
        pos.push(x, h > 0 ? h - 0.6 : -1.5, z); uv.push(x / 7, z / 7);
        tint.copy(meadow).lerp(wood, ease((noise(x * 3.1, z * 2.7) - 0.28) * 2.6));
        col.push(tint.r, tint.g, tint.b);
      }
      if (high < 0.5) continue; // all plain: the flat ground already covers it
      for (let i = 0; i < wide; i++) for (let j = 0; j < deep; j++) {
        const a = i * (deep + 1) + j, c = a + deep + 1;
        const at = (ti + i) * (nz + 1) + tj + j, here = [H[at], H[at + 1], H[at + nz + 1], H[at + nz + 2]];
        if (Math.max(...here) === 0) continue;
        idx.push(a, a + 1, c, c, a + 1, c + 1);
        for (let k = 0; k < 2; k++) {
          const u = r(), v = r(), x = x0 + (ti + i + u) * CELL, z = z0 + (tj + j + v) * CELL;
          const h = (here[0] * (1 - u) + here[2] * u) * (1 - v) + (here[1] * (1 - u) + here[3] * u) * v;
          if (h > 2.5 && h < 30 + 10 * v && noise(x * 3.1, z * 2.7) > 0.42) trees.push([x, h - 0.6, z, 2.2 + r() * 2.6, r()]);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const slope = new THREE.Mesh(g, ground);
      slope.matrixAutoUpdate = false; slope.renderOrder = 1; // after the road and trees, which hide most of it
      slope.userData.mid = { x: x0 + (ti + wide / 2) * CELL, z: z0 + (tj + deep / 2) * CELL };
      scene.add(slope); far.push(slope);
      if (!trees.length) continue;
      const geo = crown.clone(), woods = new THREE.InstancedMesh(geo, leaves, trees.length);
      trees.forEach(([x, y, z, k, t], i) => {
        o.position.set(x, y + k * 1.3, z); o.rotation.set(0, t * TAU, 0); o.scale.set(k * 1.1, k * (0.95 + t * 0.5), k * 1.1); o.updateMatrix();
        woods.setMatrixAt(i, o.matrix);
        woods.setColorAt(i, tint.setHSL(0.23 + t * 0.07, 0.5, 0.11 + ((t * 7) % 1) * 0.08));
      });
      // r122 culls an instanced mesh by its one geometry's sphere: give each tile its own, round the whole tile
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + (ti + wide / 2) * CELL, high / 2, z0 + (tj + deep / 2) * CELL), Math.hypot(wide * CELL, deep * CELL) / 2 + high);
      woods.matrixAutoUpdate = false; woods.renderOrder = 1;
      woods.userData.mid = slope.userData.mid;
      scene.add(woods); far.push(woods);
    }
  })(window.buildPassoSera);
}

// grass laid by world position, broken up at two sizes: dry patches, bare earth, and darker damp growth
function passoMeadow(map, tinted) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: tinted, color: tinted ? 0xffffff : 0x5c6c3a });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec2 vLie;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vLie = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = `varying vec2 vLie;
float mh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 17431.7); }
float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + 1.0), f.x), f.y); }
` + sh.fragmentShader.replace('#include <map_fragment>', `
  vec3 blade = mapTexelToLinear(texture2D(map, vLie * 0.17)).rgb, wide = mapTexelToLinear(texture2D(map, vLie.yx * 0.023)).rgb;
  diffuseColor.rgb *= blade * (0.55 + 1.5 * dot(wide, vec3(0.5, 0.4, 0.1)) / 0.22);
  float patches = mn(vLie * 0.085) * 0.65 + mn(vLie * 0.31) * 0.35;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.55, 1.2, 0.72), smoothstep(0.52, 0.74, patches));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.052, 0.03) * (0.7 + blade.g * 2.0), smoothstep(0.72, 0.86, mn(vLie * 0.19 + 7.0)));
  diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.55, 0.8, mn(vLie * 0.047 + 3.0));`);
  };
  m.customProgramCacheKey = () => 'passo-meadow' + tinted;
  return m;
}

// the shoulder world.js lays beside the pass (0 = asphalt edge, 1 = the outer side): loose gravel breaking up into grass
function passoShoulder() {
  const W_ = 512, H_ = 1024, canvas = document.createElement('canvas');
  canvas.width = W_; canvas.height = H_;
  const x = canvas.getContext('2d'), map = new THREE.CanvasTexture(canvas);
  x.fillStyle = '#6d6a5c'; x.fillRect(0, 0, W_, H_);
  map.wrapS = THREE.ClampToEdgeWrapping; map.wrapT = THREE.RepeatWrapping; map.encoding = THREE.sRGBEncoding; map.anisotropy = 8;
  const image = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
  const script = document.createElement('script');
  script.src = 'models/passo-gravel.js';
  script.onload = () => Promise.all([image(window.PASSO_GRAVEL), image(PHOTO_GRASS.map)]).then(([gravel, grass]) => {
    // 6 m across and 14 m along: both photographs at about two metres a tile
    const tile = (ctx, img) => { for (let i = 0; i < W_; i += 170) for (let j = 0; j < H_; j += 146) ctx.drawImage(img, i, j, 171, 147); };
    tile(x, gravel);
    const green = document.createElement('canvas'); green.width = W_; green.height = H_;
    const g = green.getContext('2d');
    tile(g, grass);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#9aa878'; g.fillRect(0, 0, W_, H_);
    g.globalCompositeOperation = 'destination-in';
    const mask = document.createElement('canvas'); mask.width = W_; mask.height = H_;
    const m = mask.getContext('2d'), r = localRand(2718);
    const edge = j => W_ * (0.28 + 0.05 * Math.sin(j / H_ * TAU * 3) + 0.03 * Math.sin(j / H_ * TAU * 11)); // whole waves, so it repeats
    m.fillStyle = '#000'; m.beginPath(); m.moveTo(W_, 0);
    for (let j = 0; j <= H_; j += 8) m.lineTo(edge(j), j);
    m.lineTo(W_, H_); m.fill();
    for (let i = 0; i < 2600; i++) { const j = r() * H_; m.globalAlpha = 0.35 + r() * 0.65; m.beginPath(); m.arc(edge(j) - Math.pow(r(), 2) * 70 + 10, j, 2 + r() * 6, 0, TAU); m.fill(); }
    g.drawImage(mask, 0, 0);
    x.drawImage(green, 0, 0);
    const damp = x.createLinearGradient(0, 0, 50, 0); // road grit darkens the first hand's width
    damp.addColorStop(0, 'rgba(22,20,18,.55)'); damp.addColorStop(1, 'rgba(22,20,18,0)');
    x.fillStyle = damp; x.fillRect(0, 0, 50, H_);
    map.needsUpdate = true;
  });
  document.head.append(script);
  return map;
}
