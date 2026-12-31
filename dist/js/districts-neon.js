'use strict';
// ---------- futuristic districts: architecture-scale set pieces for Tokyo, New York, Hong Kong and Rain Canyon ----------
// Everything is merged per road chunk and material at load time, so a view costs a few draw calls.
// Local frame of a piece: x = across the road (same sign as lat), y = up, z = along the direction of travel.
const NEON = (() => {
  const CHUNK_M = 220;
  const rot = (x, y, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  const wrapD = d => d - Math.round(d / W.L) * W.L;

  function atlas(w, h, draw) { return canvasTex(w, h, draw, { repeat: false, aniso: 8 }); }
  // remap a plane's 0..1 uv into a cell [u0, v0, du, dv] measured in canvas space (v0 from the top)
  function uvCell(g, [u, v, du, dv]) {
    const a = g.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setXY(i, u + a.getX(i) * du, 1 - v - dv + a.getY(i) * dv);
    return g;
  }

  // invented brands only
  const ADS = [['NOVA COLA', 'ZERO GRAVITY', '#c4122f', '#fff'], ['HALCYON', 'MEMORY, UPGRADED', '#0b2f9a', '#eaf4ff'], ['VISCERAL', 'NIGHT LEAGUE 2099', '#140a2a', '#ffd34a'], ['ORBITAL', 'LUNAR SHUTTLE DAILY', '#04202e', '#7df3ff'],
    ['SUNBURST', 'ENERGY / 24H', '#f4a415', '#1a0e02'], ['KAIROS', 'TIME IS YOURS', '#f2efe6', '#15151c'], ['NEONWAVE', 'LIVE TONIGHT', '#5a0f8a', '#ff9be8'], ['AERO METRO', 'MIDTOWN 4 MIN', '#06241c', '#8dffb4']];
  const adAtlas = () => atlas(1024, 1024, x => ADS.forEach(([a, b, bg, fg], k) => {
    const px = (k % 2) * 512, py = (k / 2 | 0) * 256, g = x.createLinearGradient(px, py, px + 512, py + 256);
    g.addColorStop(0, bg); g.addColorStop(1, k % 3 ? '#05060c' : bg); x.fillStyle = g; x.fillRect(px, py, 512, 256);
    x.strokeStyle = fg; x.globalAlpha = 0.28; x.lineWidth = 16; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(px + 410, py + 128, 40 + i * 34, 0, TAU); x.stroke(); }
    x.globalAlpha = 1; x.fillStyle = fg; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.font = 'italic 900 82px sans-serif'; x.fillText(a, px + 26, py + 108, 460); x.font = '700 30px sans-serif'; x.fillText(b, px + 30, py + 188, 420); x.fillRect(px + 30, py + 152, 190, 6);
  }));
  const adCell = k => [(k % 2) * 0.5, (k / 2 | 0) * 0.25, 0.5, 0.25];

  // hologram figures: a koi, a visored android, a dancer, a ringed lotus. White-hot line art on black (additive)
  const holoAtlas = () => atlas(1024, 512, x => {
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); x.lineCap = x.lineJoin = 'round';
    const line = (col, w, pts, close) => { x.strokeStyle = col; x.lineWidth = w * 1.9; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (close) x.closePath(); x.stroke(); };
    const fill = (col, pts) => { x.fillStyle = col; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.fill(); };
    const curve = (col, w, a, b, c, d) => { x.strokeStyle = col; x.lineWidth = w * 1.9; x.beginPath(); x.moveTo(...a); x.bezierCurveTo(...b, ...c, ...d); x.stroke(); };
    // koi, swimming upward
    { const body = [[128, 40], [170, 90], [182, 170], [164, 270], [138, 350], [128, 380], [116, 350], [90, 270], [74, 170], [86, 90]];
      fill('rgba(255,60,150,.62)', body); line('#ff4fa8', 7, body, true);
      for (let y = 120; y < 340; y += 26) for (let i = -2; i <= 2; i++) { x.strokeStyle = '#ffc0e0'; x.lineWidth = 3; x.beginPath(); x.arc(128 + i * 26 + (y / 26 % 2) * 13, y, 14, 0.2, Math.PI - 0.2); x.stroke(); }
      for (const f of [-1, 1]) { curve('#7df3ff', 6, [128 + f * 50, 150], [128 + f * 120, 160], [128 + f * 126, 230], [128 + f * 96, 262]); curve('#7df3ff', 6, [128, 372], [128 + f * 30, 420], [128 + f * 116, 420], [128 + f * 84, 500]); curve('#7df3ff', 4, [128, 372], [128 + f * 10, 440], [128 + f * 40, 470], [128 + f * 24, 505]); curve('#fff', 4, [128 + f * 16, 52], [128 + f * 40, 20], [128 + f * 80, 30], [128 + f * 96, 66]); x.fillStyle = '#fff'; x.beginPath(); x.arc(128 + f * 26, 86, 9, 0, TAU); x.fill(); } }
    // android head
    { const o = 256, head = [[o + 128, 30], [o + 204, 70], [o + 220, 180], [o + 190, 290], [o + 128, 340], [o + 66, 290], [o + 36, 180], [o + 52, 70]];
      fill('rgba(30,190,255,.55)', head); line('#46d8ff', 7, head, true);
      fill('#e8fbff', [[o + 48, 150], [o + 208, 150], [o + 192, 192], [o + 64, 192]]);
      line('#46d8ff', 4, [[o + 128, 30], [o + 128, 150]]); line('#46d8ff', 4, [[o + 100, 260], [o + 156, 260]]); line('#46d8ff', 3, [[o + 66, 290], [o + 100, 222], [o + 156, 222], [o + 190, 290]]);
      for (const f of [-1, 1]) { x.strokeStyle = '#ff4fa8'; x.lineWidth = 6; x.beginPath(); x.arc(o + 128 + f * 96, 172, 22, 0, TAU); x.stroke(); line('#46d8ff', 6, [[o + 128 + f * 34, 330], [o + 128 + f * 36, 390], [o + 128 + f * 122, 440], [o + 128 + f * 126, 510]]); }
      for (let y = 400; y < 510; y += 22) line('#ff4fa8', 3, [[o + 92, y], [o + 164, y]]); }
    // dancer
    { const o = 512;
      x.fillStyle = '#ffd6ff'; x.beginPath(); x.arc(o + 128, 72, 34, 0, TAU); x.fill();
      const skirt = [[o + 128, 210], [o + 232, 370], [o + 180, 352], [o + 128, 386], [o + 76, 352], [o + 24, 370]];
      fill('rgba(180,80,255,.68)', skirt); line('#c06cff', 7, skirt, true);
      line('#ffd6ff', 16, [[o + 128, 112], [o + 122, 214]]); curve('#ffd6ff', 9, [o + 126, 130], [o + 60, 150], [o + 30, 90], [o + 58, 28]); curve('#ffd6ff', 9, [o + 130, 132], [o + 190, 160], [o + 230, 150], [o + 236, 96]);
      line('#c06cff', 10, [[o + 108, 376], [o + 94, 440], [o + 104, 506]]); line('#c06cff', 10, [[o + 150, 376], [o + 182, 430], [o + 232, 446]]);
      for (let i = 0; i < 3; i++) curve('#46d8ff', 3, [o + 20, 200 + i * 40], [o + 90, 130 + i * 40], [o + 160, 300 + i * 30], [o + 238, 220 + i * 40]); }
    // ringed lotus
    { const o = 768;
      for (let k = -3; k <= 3; k++) { const a = k * 0.42, cx = o + 128 + Math.sin(a) * 118, cy = 330 - Math.cos(a) * 190; curve('#ffb13d', 6, [o + 128, 330], [o + 128 + Math.sin(a - 0.5) * 120, 330 - Math.cos(a - 0.5) * 120], [cx - 20, cy + 40], [cx, cy]); curve('#ffb13d', 6, [o + 128, 330], [o + 128 + Math.sin(a + 0.5) * 120, 330 - Math.cos(a + 0.5) * 120], [cx + 20, cy + 40], [cx, cy]); }
      for (let i = 0; i < 3; i++) { x.strokeStyle = i % 2 ? '#ff4fa8' : '#46d8ff'; x.lineWidth = 6; x.beginPath(); x.ellipse(o + 128, 370 + i * 44, 120 - i * 28, 26 - i * 5, 0, 0, TAU); x.stroke(); } }
    // halo: the art again, shrunk and stretched back up, added over itself (works without canvas filters)
    const soft = document.createElement('canvas'); soft.width = 96; soft.height = 48; soft.getContext('2d').drawImage(x.canvas, 0, 0, 96, 48);
    x.globalCompositeOperation = 'lighter'; x.drawImage(soft, 0, 0, 1024, 512); x.drawImage(soft, 0, 0, 1024, 512); x.globalCompositeOperation = 'source-over';
  });

  // Hong Kong street signs: generic shop words, eight upright boards and eight long ones
  const signAtlas = () => atlas(1024, 1024, x => {
    const cols = ['#ff3b30', '#35e68a', '#ff4f9a', '#ffb13d', '#46d8ff', '#ff3b30', '#b98bff', '#35e68a'];
    const tall = ['大酒樓', '麻雀耍樂', '海鮮火鍋', '足浴按摩', '金飾當舖', '茶餐廳', '電子城', '涼茶舖'];
    x.textAlign = 'center'; x.textBaseline = 'middle';
    tall.forEach((t, k) => {
      const px = k * 128, col = cols[k], solid = k % 3 === 0;
      x.fillStyle = solid ? col : '#0b0910'; x.fillRect(px, 0, 128, 512); x.strokeStyle = solid ? '#fff2d0' : col; x.lineWidth = 9; x.strokeRect(px + 8, 8, 112, 496);
      x.fillStyle = solid ? '#fff6dc' : col; const n = t.length, step = 440 / n; x.font = `900 ${Math.min(92, step * 0.86)}px sans-serif`;
      for (let i = 0; i < n; i++) x.fillText(t[i], px + 64, 36 + step * (i + 0.5));
    });
    ['祥興茶樓', '翠華麵家', '寶石金行', '夜市廿四', '星河旅館', '龍鳳冰室', '霓虹唱片', '海港藥房'].forEach((t, k) => {
      const px = (k % 2) * 512, py = 512 + (k / 2 | 0) * 128, col = cols[(k + 3) % 8], solid = k % 3 === 1;
      x.fillStyle = solid ? col : '#0b0910'; x.fillRect(px, py, 512, 128); x.strokeStyle = solid ? '#fff2d0' : col; x.lineWidth = 8; x.strokeRect(px + 8, py + 8, 496, 112);
      x.fillStyle = solid ? '#fff6dc' : col; x.font = '900 82px sans-serif'; x.fillText(t, px + 256, py + 68, 460);
    });
  });
  const tallCell = k => [(k % 8) / 8, 0, 1 / 8, 0.5];
  const wideCell = k => [(k % 2) * 0.5, 0.5 + ((k % 8) / 2 | 0) * 0.125, 0.5, 0.125];

  const tickerTex = () => {
    const t = canvasTex(1024, 64, x => { x.fillStyle = '#0a0602'; x.fillRect(0, 0, 1024, 64); x.fillStyle = '#ffcf4a'; x.font = '900 42px sans-serif'; x.textBaseline = 'middle'; x.fillText('VISCERAL CITY  ▲ 21,480   ◆  MAGLEV ON TIME  ◆  SKYPORT GATE 9 OPEN  ◆', 10, 34, 1004); });
    return t;
  };

  const HOLO_VS = `varying vec2 vUv; varying vec3 vC; varying float vD; varying float vY;
    void main(){ vUv=uv; vC=color; vec4 w=modelMatrix*vec4(position,1.0); vY=w.y; vec4 mv=viewMatrix*w; vD=length(mv.xyz); gl_Position=projectionMatrix*mv; }`;
  const HOLO_FS = `uniform sampler2D map; uniform float uTime; varying vec2 vUv; varying vec3 vC; varying float vD; varying float vY;
    void main(){ vec2 uv=vUv; uv.x+=step(0.985,fract(vY*0.11-uTime*0.7))*0.004; vec3 t=texture2D(map,uv).rgb;
      float scan=0.62+0.38*step(0.4,fract(vY*2.4-uTime*1.6)); float breathe=0.9+0.1*sin(uTime*2.1+vY*0.21);
      float fade=(1.0-smoothstep(230.0,380.0,vD))*smoothstep(4.0,22.0,vD);
      gl_FragColor=vec4(t*vC*scan*breathe, smoothstep(0.03,0.55,max(t.r,max(t.g,t.b)))*0.92*fade); }`;

  function materials() {
    const basic = o => new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true }, o));
    return {
      solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.6, envMapIntensity: 1.1 }),
      glow: basic(),
      glass: basic({ transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }),
      holoMat: map => new THREE.ShaderMaterial({ vertexShader: HOLO_VS, fragmentShader: HOLO_FS, uniforms: { map: { value: map }, uTime: { value: 0 } }, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    };
  }

  // ----- collector: geometry per (chunk, material) -----
  function collector(api) {
    const M = materials(), chunks = new Map(), m = new THREE.Matrix4(), tmp = new THREE.Matrix4();
    function add(s, mat, geo, color) {
      const c = Math.floor((((s % W.L) + W.L) % W.L) / CHUNK_M); let ch = chunks.get(c); if (!ch) chunks.set(c, ch = new Map());
      let list = ch.get(mat); if (!list) ch.set(mat, list = []);
      list.push({ g: geo.index ? geo.toNonIndexed() : geo, color });
    }
    // a piece placed at road distance s: returns helpers working in the local frame
    function at(s) {
      const q = posAt(s, 0), frame = new THREE.Matrix4().makeRotationY(Math.atan2(q.tx, q.tz)).setPosition(q.x, 0, q.z);
      const put = (mat, geo, color) => add(s, mat, geo.applyMatrix4(frame), color);
      const place = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => geo.applyMatrix4(rot(rx, ry, rz).setPosition(x, y, z));
      return {
        q, put, place,
        box: (mat, color, w, h, d, x, y, z, rx, ry, rz) => put(mat, place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), color),
        // a bar between two points of the local frame
        bar(mat, color, x0, y0, x1, y1, t, z = 0, d = t) { const dx = x1 - x0, dy = y1 - y0; this.box(mat, color, Math.hypot(dx, dy) + t * 0.5, t, d, (x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, Math.atan2(dy, dx)); },
        post(x, z, h, r, color) { put('solid', place(new THREE.CylinderGeometry(r * 0.8, r, h, 10), x, h / 2, z), color); const p = posAt(s + z, x); colliderAdd({ kind: 'circle', x: p.x, z: p.z, r }); },
      };
    }
    function finish(extra) {
      const mats = Object.assign({ solid: M.solid, glow: M.glow, glass: M.glass }, extra);
      for (const [c, ch] of chunks) {
        const group = new THREE.Group();
        for (const [key, list] of ch) {
          let n = 0; for (const e of list) n += e.g.attributes.position.count;
          const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), Cc = new Float32Array(n * 3); let o = 0;
          for (const { g, color } of list) {
            const k = g.attributes.position.count;
            P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
            for (let i = o; i < o + k; i++) { Cc[i * 3] = color.r; Cc[i * 3 + 1] = color.g; Cc[i * 3 + 2] = color.b; }
            o += k;
          }
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
          geo.computeBoundingSphere();
          const mesh = new THREE.Mesh(geo, mats[key]); mesh.matrixAutoUpdate = false; group.add(mesh);
        }
        api.add(group, (c + 0.5) * CHUNK_M);
      }
    }
    return { M, at, finish };
  }

  const lin = (hex, k = 1) => C(hex).multiplyScalar(k);
  const flat = (r, g, b) => new THREE.Color(r, g, b);
  // clear of the bridge span and, for overhead pieces, of the boost gates and camera arches
  const sites = () => (typeof boostSites === 'function' ? boostSites() : []);
  const busy = (list, s, pad) => list.some(v => Math.abs(wrapD(v - s)) < pad);

  // ----- shared: an elevated maglev with a lit train -----
  function maglev(api, o) {
    const col = collector(api);
    const { lat, y, accent, dir, speed, skip } = o;
    const step = 11, n = Math.floor(W.L / step), len = W.L / n;
    const has = s => !goldenGate(s, 30);
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * len; if (!has(s)) continue;
      const a = posAt(s - len / 2, lat), b = posAt(s + len / 2, lat), p = col.at(s);
      const q = p.q, yaw = Math.atan2(b.x - a.x, b.z - a.z) - Math.atan2(q.tx, q.tz), L = Math.hypot(b.x - a.x, b.z - a.z) + 0.15;
      p.box('solid', lin('#3a4250'), 2.6, 0.7, L, lat, y, 0, 0, yaw, 0);
      p.box('glow', accent, 0.12, 0.12, L, lat - 1.34, y - 0.2, 0, 0, yaw, 0);
      p.box('glow', accent, 0.12, 0.12, L, lat + 1.34, y - 0.2, 0, 0, yaw, 0);
      p.box('glow', accent, 0.5, 0.06, L * 0.7, lat, y - 0.39, 0, 0, yaw, 0);
      for (const f of [-1, 1]) p.box('solid', lin('#8d99a8'), 0.14, 0.5, L, lat + f * 0.95, y + 0.55, 0, 0, yaw, 0);
      if (i % 4 === 0 && !(skip && skip(s))) {
        const x = Math.sign(lat) * 12.9;
        p.post(x, 0, y - 0.3, 0.42, lin('#4a5262'));
        p.box('solid', lin('#4a5262'), Math.abs(x - lat) + 1.6, 0.55, 0.9, (x + lat) / 2, y - 0.62, 0);
        p.box('glow', accent, 0.1, y - 5, 0.1, x, y / 2 + 1.5, -0.45);
      }
    }
    // the train: five cars, instanced bodies and lit window strips
    const cars = 5, gap = 12.4;
    const merge = list => mergeGeos(list);
    const nose = (w, h, d, z) => new THREE.BoxGeometry(w, h, d).translate(0, 0, z);
    const body = new THREE.InstancedMesh(merge([nose(2.3, 2.3, 11.6, 0).translate(0, 1.75, 0), nose(1.9, 0.35, 12, 0).translate(0, 3.05, 0)]), new THREE.MeshStandardMaterial({ color: C(0xdfe6ee), roughness: 0.22, metalness: 0.85, envMapIntensity: 1.4 }), cars);
    const lights = [];
    for (const f of [-1, 1]) { lights.push(new THREE.BoxGeometry(0.06, 0.75, 10.4).translate(f * 1.16, 2.15, 0)); lights.push(new THREE.BoxGeometry(0.07, 0.12, 11.6).translate(f * 1.16, 1.15, 0)); lights.push(new THREE.BoxGeometry(0.5, 0.12, 11).translate(f * 0.75, 0.58, 0)); }
    lights.push(new THREE.BoxGeometry(1.7, 0.7, 0.06).translate(0, 2.15, 5.84), new THREE.BoxGeometry(1.7, 0.7, 0.06).translate(0, 2.15, -5.84));
    const glow = new THREE.InstancedMesh(merge(lights), new THREE.MeshBasicMaterial({ color: o.window }), cars);
    body.frustumCulled = glow.frustumCulled = false; body.instanceMatrix.setUsage(THREE.DynamicDrawUsage); glow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    api.scene.add(body, glow);
    const d = new THREE.Object3D(); let head = 260;
    api.tick((dt, time, ctx) => {
      head += dir * speed * dt;
      // keep the train in the stretch of line the driver can see
      let rel = wrapD(head - ctx.s); if (rel > 420) head -= 540; else if (rel < -120) head += 540;
      for (let i = 0; i < cars; i++) {
        const s = head - i * gap * dir, p = posAt(s, lat), show = has(s);
        d.position.set(p.x, y + 0.3, p.z); d.rotation.y = Math.atan2(p.tx, p.tz); d.scale.setScalar(show ? 1 : 0); d.updateMatrix();
        body.setMatrixAt(i, d.matrix); glow.setMatrixAt(i, d.matrix);
      }
      body.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true;
    });
    col.finish();
  }

  const plane = (w, h, seg = 1) => new THREE.PlaneGeometry(w, h, seg, 1);
  // a screen or sign facing the oncoming driver, turned `turn` radians toward the road
  const facing = (p, g, x, y, z, turn = 0) => p.place(g, x, y, z, 0, Math.PI + Math.sign(x || 1) * turn, 0);

  return { uvCell, collector, maglev, adAtlas, adCell, holoAtlas, signAtlas, tallCell, wideCell, tickerTex, lin, flat, plane, facing, sites, busy, wrapD, rot, ADS };
})();

// ---------- Tokyo: neon torii, lantern runs, giant holograms, layered billboards, a maglev ----------
defineDistrict('tokyo', api => {
  const { lin, flat, plane, facing, busy, wrapD } = NEON, col = NEON.collector(api), r = localRand(31415), L = W.L;
  const holo = col.M.holoMat(NEON.holoAtlas()), signs = new THREE.MeshBasicMaterial({ map: NEON.signAtlas(), vertexColors: true }), ads = new THREE.MeshBasicMaterial({ map: NEON.adAtlas(), vertexColors: true });
  const sites = NEON.sites();
  const overpassAt = [], kabuki = 0.21 * L;
  for (let s = 190; s < L; s += 260) if (Math.abs(wrapD(s - 0.21 * L)) > 60 && Math.abs(wrapD(s - 0.35 * L)) > 60) overpassAt.push(s);
  const taken = (s, pad) => busy(overpassAt, s, pad) || busy(sites, s, pad) || Math.abs(wrapD(s - kabuki)) < pad + 8 || goldenGate(s, pad);

  const PINK = flat(2.3, 0.12, 0.75), CYAN = flat(0.1, 1.5, 1.9), RED = flat(2.4, 0.16, 0.08), DARK = lin('#3a1418');
  // neon torii gates: posts on the pavements, everything across the road above 9 m
  const arches = [];
  for (let s = 105; s < L - 40; s += 150) {
    let at = s; for (let k = 0; k < 6 && taken(at, 16); k++) at += 14;
    if (taken(at, 16)) continue;
    arches.push(at);
    for (const [dz, c] of [[0, RED], [7, PINK]]) {
      const p = col.at(at + dz);
      for (const f of [-1, 1]) {
        p.post(f * 12.7, 0, 11.4, 0.38, DARK);
        p.box('glow', c, 0.14, 10.6, 0.14, f * 12.25, 5.5, -0.1);
        // kasagi: the upswept top rail
        p.bar('solid', DARK, f * 0, 12.55, f * 8, 12.8, 0.75, 0, 1.0); p.bar('solid', DARK, f * 8, 12.8, f * 14.6, 13.9, 0.75, 0, 1.0);
        p.bar('glow', c, f * 0, 13.0, f * 8, 13.25, 0.2, -0.52); p.bar('glow', c, f * 8, 13.25, f * 14.6, 14.35, 0.2, -0.52);
      }
      p.box('solid', DARK, 25.6, 0.55, 0.6, 0, 10.4, 0); p.box('glow', c, 25.4, 0.16, 0.12, 0, 10.05, -0.34);
      for (const x of [-4.2, 4.2]) p.box('glow', c, 0.16, 1.7, 0.16, x, 11.55, -0.2);
      if (!dz) p.put('signs', facing(p, NEON.uvCell(plane(7.6, 1.9), NEON.wideCell((at / 150 | 0) % 8)), 0, 11.5, -0.4), flat(1.35, 1.35, 1.35));
    }
  }
  // lantern runs between the gates
  const lantern = new THREE.SphereGeometry(0.42, 10, 7).scale(1, 1.25, 1);
  for (let s = 180; s < L - 30; s += 150) {
    if (taken(s, 14) || busy(arches, s, 20)) continue;
    for (let row = 0; row < 4; row++) {
      const p = col.at(s + row * 6.5), y = u => 10.6 - 1.5 * (1 - (u / 13) ** 2);
      for (let u = -13; u < 13; u += 2.6) p.bar('solid', lin('#181416'), u, y(u) + 0.6, u + 2.6, y(u + 2.6) + 0.6, 0.05);
      for (let u = -11.7; u <= 11.8; u += 1.8) {
        p.put('glow', p.place(lantern.clone(), u, y(u), 0), row % 2 ? flat(1.5, 0.95, 0.5) : flat(1.9, 0.3, 0.1));
        for (const dy of [-0.54, 0.54]) p.box('solid', lin('#14100e'), 0.4, 0.1, 0.4, u, y(u) + dy, 0);
      }
    }
  }
  // hologram giants standing over the kerbs, alternating sides
  let k = 0;
  for (let s = 60; s < L; s += 86, k++) {
    const sg = k % 2 ? 1 : -1; let at = s; for (let i = 0; i < 4 && (busy(overpassAt, at, 26) || busy(arches, at, 18)); i++) at += 13;
    if (goldenGate(at, 20) || busy(overpassAt, at, 22)) continue;
    const p = col.at(at), h = 12 + r() * 3, w = h / 2, y = 7.3 + h / 2, x = sg * 5.2; // low enough to sit in the chase camera's frame
    p.put('holo', facing(p, NEON.uvCell(plane(w, h), [(k % 4) / 4, 0, 0.25, 1]), x, y, 0, 0.3), flat(1.2, 1.2, 1.2));
    // projector rig it stands on
    p.box('solid', lin('#232a38'), 3.4, 0.4, 2.2, sg * 12.4, 7.55, 0); p.box('glow', CYAN, 3.5, 0.08, 2.3, sg * 12.4, 7.32, 0);
  }
  // layered billboards: three offset planes of glass and light on one facade
  for (let s = 34, n = 0; s < L; s += 64, n++) {
    const sg = n % 2 ? -1 : 1; if (placeClear(s, sg, 8) || goldenGate(s, 10) || busy(overpassAt, s, 14)) continue;
    const p = col.at(s), base = 9 + r() * 3;
    for (let j = 0; j < 3; j++) {
      const w = 7.5 - j * 1.4, h = w / 2, x = sg * (12.9 - j * 1.15), y = base + j * 4.4, z = -j * 1.3;
      const g = NEON.uvCell(plane(w, h), NEON.adCell((n + j * 3) % 8));
      p.put('ads', facing(p, g, x, y, z, 0.72), flat(0.95, 0.95, 0.95));
      const frame = j % 2 ? CYAN : PINK;
      for (const dy of [-h / 2 - 0.12, h / 2 + 0.12]) p.put('glow', p.place(new THREE.BoxGeometry(w + 0.3, 0.12, 0.12), x, y + dy, z, 0, Math.PI + sg * 0.72, 0), frame);
    }
  }
  col.finish({ holo, signs, ads });
  const inExpressway = s => { const f = (((s / L) % 1) + 1) % 1; return (f > 0.44 && f < 0.56) || (f > 0.9 && f < 0.99); };
  NEON.maglev(api, { lat: -10.6, y: 20.8, accent: CYAN, window: flat(0.5, 1.9, 2.3), dir: -1, speed: 34, skip: inExpressway });
  api.tick((dt, time) => { holo.uniforms.uTime.value = time; });
});

// ---------- New York: curved LED walls, glass skybridges, a gold-lit maglev, searchlights ----------
defineDistrict('nyc', api => {
  const { lin, flat, plane, facing, busy, wrapD } = NEON, L = W.L, r = localRand(21212), col = NEON.collector(api);
  const ads = new THREE.MeshBasicMaterial({ map: NEON.adAtlas(), vertexColors: true });
  const tick = NEON.tickerTex(), ticker = new THREE.MeshBasicMaterial({ map: tick, vertexColors: true });
  const sites = NEON.sites();
  const GOLD = flat(2.0, 1.25, 0.28), WHITE = flat(1.5, 1.6, 1.75), BLUE = flat(0.15, 0.55, 2.3), STEEL = lin('#2c3340');

  // a curved screen wrapping out from the facade: flush at both ends, bulging over the pavement in the middle
  function curved(s, sg, len, y0, h, bulge, fill) {
    const segs = 10;
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs, u1 = (i + 1) / segs, lat = u => sg * (13.0 - bulge * Math.sin(Math.PI * u));
      const x0 = lat(u0), x1 = lat(u1), z0 = (u0 - 0.5) * len, z1 = (u1 - 0.5) * len, p = col.at(s);
      const dz = z1 - z0, dx = x1 - x0, w = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz); // chord direction
      const g = plane(w + 0.02, h), a = g.attributes.uv;
      for (let v = 0; v < a.count; v++) { // the picture runs left to right for whoever faces the screen
        const t = sg > 0 ? u0 + a.getX(v) * (u1 - u0) : 1 - u1 + a.getX(v) * (u1 - u0);
        a.setX(v, t);
      }
      fill(g);
      const face = yaw - Math.PI / 2; // normal points at the road on either side
      p.put(fill.mat, p.place(g, (x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2, 0, sg > 0 ? face : face + Math.PI, 0), flat(0.98, 0.98, 0.98));
      for (const y of [y0 - 0.18, y0 + h + 0.18]) p.box('glow', fill.trim, 0.16, 0.16, w + 0.05, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, yaw, 0);
      p.box('solid', STEEL, 0.3, h + 0.7, w, (x0 + x1) / 2 + sg * 0.2, y0 + h / 2, (z0 + z1) / 2, 0, yaw, 0);
    }
  }
  const screen = (k, trim) => { const f = g => NEON.uvCell(g, NEON.adCell(k)); f.mat = 'ads'; f.trim = trim; return f; };
  const band = () => { const f = g => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * 1.6); }; f.mat = 'ticker'; f.trim = GOLD; return f; };

  // Times Square stacks: dense around the square, then every couple of blocks
  let n = 0;
  for (let s = 52; s < L - 20; n++) {
    const f = s / L, square = f < 0.13 || (f > 0.29 && f < 0.36);
    for (const sg of square ? [-1, 1] : [n % 2 ? 1 : -1]) {
      if (placeClear(s, sg, 12) || goldenGate(s, 20)) continue;
      const len = 17 + r() * 7, a = (n * 3 + (sg > 0 ? 1 : 0)) % 8, bulge = 2.4 + r() * 1.3;
      curved(s, sg, len, 7.6, 1.5, bulge + 0.25, band());
      curved(s, sg, len, 9.8, len * 0.42, bulge, screen(a, WHITE));
      curved(s, sg, len * 0.86, 10.8 + len * 0.42, len * 0.34, bulge * 0.75, screen((a + 3) % 8, GOLD));
      if (square) curved(s, sg, len * 0.62, 12 + len * 0.77, len * 0.27, bulge * 0.5, screen((a + 5) % 8, BLUE));
    }
    s += square ? 34 : 112;
  }
  // zipper gantries: a running LED band right across the street, the Times Square signature
  for (let s = 100; s < L - 40; s += 118) {
    const f = s / L; if (!(f < 0.13 || (f > 0.29 && f < 0.36))) continue;
    if (busy(sites, s, 16) || goldenGate(s, 20) || busy([150, 355, 560, 765], s, 26)) continue;
    const p = col.at(s), y = 11.6;
    const g = plane(25.6, 1.7), a = g.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * 1.5);
    p.put('ticker', p.place(g, 0, y, -0.36, 0, Math.PI, 0), flat(1.5, 1.5, 1.5));
    p.box('solid', STEEL, 26, 2.0, 0.55, 0, y, 0);
    p.box('glow', GOLD, 25.8, 0.14, 0.12, 0, y - 1.08, -0.3); p.box('glow', BLUE, 25.8, 0.14, 0.12, 0, y + 1.08, -0.3);
    for (const sg of [-1, 1]) { p.post(sg * 12.9, 0, y + 1.2, 0.3, STEEL); p.box('glow', GOLD, 0.1, y - 2, 0.1, sg * 12.6, y / 2, -0.25); }
  }
  // glass skybridges: lit floor and roof edges, a clear tube between, people-height mullions
  for (let s = 150; s < L - 40; s += 205) {
    let at = s; for (let k = 0; k < 5 && busy(sites, at, 16); k++) at += 14;
    if (placeClear(at, -1, 6) || placeClear(at, 1, 6) || goldenGate(at, 20) || busy(sites, at, 16)) continue;
    const p = col.at(at), y = 12.4 + (s % 3) * 1.6;
    p.box('solid', STEEL, 27, 0.55, 5.2, 0, y, 0); p.box('solid', STEEL, 27, 0.35, 5.6, 0, y + 3.5, 0);
    p.box('glow', GOLD, 26.8, 0.18, 0.14, 0, y - 0.2, -2.66); p.box('glow', GOLD, 26.8, 0.18, 0.14, 0, y - 0.2, 2.66);
    p.box('glow', WHITE, 26.8, 0.1, 0.12, 0, y + 3.5, -2.84);
    for (const x of [-7, 0, 7]) p.box('glow', flat(1.6, 1.35, 0.95), 3.6, 0.05, 1.1, x, y - 0.3, 0);
    p.box('glass', flat(0.55, 0.75, 1.0), 26.6, 2.9, 4.6, 0, y + 1.85, 0);
    for (let x = -12; x <= 12.1; x += 3) for (const z of [-2.35, 2.35]) p.box('solid', lin('#aab6c4'), 0.09, 3.0, 0.09, x, y + 1.85, z);
    p.box('glow', flat(0.9, 0.72, 0.45), 26.4, 0.1, 0.1, 0, y + 3.2, 0);
    for (const f of [-1, 1]) p.box('solid', STEEL, 1.2, 5.4, 6.2, f * 13.6, y + 1.7, 0);
  }
  col.finish({ ads, ticker });
  NEON.maglev(api, { lat: 10.4, y: 19.6, accent: GOLD, window: flat(2.4, 1.8, 0.75), dir: -1, speed: 36 });
  // searchlights on the rooftops
  const geo = new THREE.CylinderGeometry(5.5, 0.5, 130, 18, 1, true).translate(0, 65, 0);
  { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setY(i, 1 - a.getY(i) * 0.75); }
  const mat = new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: flat(1.0, 0.86, 0.58) }, uInt: { value: 0.5 } } });
  const spots = [];
  for (let s = 90, i = 0; s < L; s += 135, i++) { const q = posAt(s, (i % 2 ? 1 : -1) * (27 + r() * 12)); spots.push({ x: q.x, z: q.z, p: r() * TAU, v: 0.25 + r() * 0.35 }); }
  const beams = new THREE.InstancedMesh(geo, mat, spots.length); beams.frustumCulled = false; beams.renderOrder = 7; beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage); api.scene.add(beams);
  const d = new THREE.Object3D();
  api.tick((dt, time, ctx) => {
    mat.uniforms.uInt.value = 0.5 * clamp(ctx.night * 1.4 - 0.2, 0, 1); beams.visible = ctx.night > 0.2;
    tick.offset.x = (time * 0.09) % 1;
    for (let i = 0; i < spots.length; i++) { const q = spots[i]; d.position.set(q.x, 26, q.z); d.rotation.set(Math.sin(time * q.v + q.p) * 0.42, 0, Math.cos(time * q.v * 0.7 + q.p) * 0.42); d.updateMatrix(); beams.setMatrixAt(i, d.matrix); }
    beams.instanceMatrix.needsUpdate = true;
  });
});

// ---------- Hong Kong: dense neon signs reaching out over the street, lit footbridges ----------
defineDistrict('hongkong', api => {
  const { lin, flat, plane, facing, busy, wrapD } = NEON, L = W.L, r = localRand(85200), col = NEON.collector(api);
  const signs = new THREE.MeshBasicMaterial({ map: NEON.signAtlas(), vertexColors: true });
  const sites = NEON.sites(), IRON = lin('#20242a');
  const NEONS = [flat(2.4, 0.18, 0.12), flat(0.15, 2.0, 0.75), flat(2.3, 0.2, 1.0), flat(2.2, 1.2, 0.15), flat(0.2, 1.4, 2.2)];
  const overpasses = []; for (let s = 0.42 * L; s < 0.52 * L; s += 190) overpasses.push(s);
  const bridges = [];
  for (let s = 130; s < L - 40; s += 230) { let at = s; for (let k = 0; k < 5 && (busy(sites, at, 18) || busy(overpasses, at, 30)); k++) at += 15; if (!(placeClear(at, -1, 6) || placeClear(at, 1, 6) || goldenGate(at, 20) || busy(sites, at, 16) || busy(overpasses, at, 25))) bridges.push(at); }
  const tint = flat(1.3, 1.3, 1.3);
  // a two-faced board with a neon surround
  function board(p, x, y, z, w, h, c, edge) {
    p.put('signs', p.place(NEON.uvCell(plane(w, h), c), x, y, z - 0.2, 0, Math.PI, 0), tint);
    p.put('signs', p.place(NEON.uvCell(plane(w, h), c), x, y, z + 0.2, 0, 0, 0), tint);
    p.box('solid', IRON, w + 0.12, h + 0.12, 0.3, x, y, z);
    for (const f of [-1, 1]) { p.box('glow', edge, 0.11, h + 0.3, 0.46, x + f * (w / 2 + 0.11), y, z); p.box('glow', edge, w + 0.33, 0.11, 0.46, x, y + f * (h / 2 + 0.11), z); }
  }
  let n = 0;
  for (let s = 24; s < L - 6; s += 13, n++) {
    if (goldenGate(s, 10) || busy(bridges, s, 11) || busy(sites, s, 9) || busy(overpasses, s, 16)) continue;
    const sg = n % 2 ? 1 : -1;
    if (placeClear(s, sg, 2)) continue;
    const p = col.at(s), neon = NEONS[(r() * NEONS.length) | 0], kind = n % 5;
    if (kind === 3) { // long board hanging far out, the classic Nathan Road silhouette
      const w = 9 + r() * 3, h = w / 4, y = 9.6 + r() * 3.5, x = sg * (13.2 - 2.6 - w / 2);
      board(p, x, y, 0, w, h, NEON.wideCell(n % 8), neon);
      p.box('solid', IRON, 13.6 - Math.abs(x) + w / 2, 0.14, 0.14, sg * (Math.abs(x) - w / 2 + (13.6 - Math.abs(x) + w / 2) / 2), y + h / 2 + 0.55, 0);
      for (const f of [-0.35, 0.35]) p.box('solid', IRON, 0.07, 0.6, 0.07, x + f * w, y + h / 2 + 0.3, 0);
    } else {
      const h = 6.5 + r() * 5.5, w = h / 4 * (1 + r() * 0.15), y = 8.6 + r() * 3 + h / 2, reach = 1.6 + r() * r() * 7.5, x = sg * (13.2 - reach);
      board(p, x, y, 0, w, h, NEON.tallCell(n % 8 === 0 ? 0 : (r() * 8) | 0), neon);
      for (const dy of [h / 2 + 0.35, -h / 2 - 0.35]) p.box('solid', IRON, reach + 0.6, 0.12, 0.12, x + sg * (reach + 0.4) / 2 - sg * 0.1, y + dy, 0);
      if (r() < 0.5) { // a second, smaller board nearer the wall
        const h2 = 4 + r() * 3; board(p, sg * 11.6, 8.4 + h2 / 2 + r() * 8, 4.5, h2 / 4, h2, NEON.tallCell((n + 3) % 8), NEONS[(n + 2) % 5]);
      }
    }
  }
  // footbridges: green-tiled, lit windows, sign along the flank
  bridges.forEach((s, i) => {
    const p = col.at(s), y = 9.4, TILE = lin('#2c6a58');
    p.box('solid', TILE, 27, 0.7, 4.4, 0, y, 0); p.box('solid', TILE, 27, 0.4, 4.9, 0, y + 3.4, 0);
    p.box('glass', flat(0.3, 0.8, 0.65), 26.6, 2.6, 3.9, 0, y + 1.7, 0);
    for (let x = -12.6; x <= 12.7; x += 2.1) for (const z of [-2.05, 2.05]) p.box('solid', TILE, 0.16, 2.9, 0.16, x, y + 1.8, z);
    for (const z of [-2.24, 2.24]) { p.box('glow', flat(0.2, 1.9, 1.2), 26.8, 0.14, 0.1, 0, y - 0.25, z); p.box('glow', flat(1.7, 1.45, 0.9), 26.4, 0.12, 0.08, 0, y + 3.0, z * 0.9); }
    p.put('signs', p.place(NEON.uvCell(plane(10, 2.5), NEON.wideCell(i % 8)), 0, y + 1.0, -2.3, 0, Math.PI, 0), tint);
    for (const f of [-1, 1]) p.box('solid', TILE, 1.4, 5, 5.4, f * 13.6, y + 1.6, 0);
  });
  col.finish({ signs });
});

// ---------- Rain Canyon: tunnels of amber and teal light ----------
defineDistrict('canyon', api => {
  const { lin, flat, busy } = NEON, L = W.L, col = NEON.collector(api);
  const amber = new THREE.MeshBasicMaterial({ vertexColors: true }), teal = new THREE.MeshBasicMaterial({ vertexColors: true });
  const sites = NEON.sites(), one = flat(1, 1, 1), DARK = lin('#1a2026');
  // half ring over the road: at the lane edges it clears 11 m, the feet stand on the pavements
  const PROFILE = [[-12.9, 0], [-12.9, 6.6], [-11.2, 10], [-7.4, 12.4], [0, 13.4], [7.4, 12.4], [11.2, 10], [12.9, 6.6], [12.9, 0]];
  function ring(s, key) {
    const p = col.at(s);
    for (let i = 0; i < PROFILE.length - 1; i++) {
      const [x0, y0] = PROFILE[i], [x1, y1] = PROFILE[i + 1];
      p.bar('solid', DARK, x0 * 1.035, y0 * 1.03, x1 * 1.035, y1 * 1.03, 0.8, 0.1, 0.9);
      p.bar(key, one, x0 * 0.995, y0 * 0.99, x1 * 0.995, y1 * 0.99, 0.55, -0.36, 0.22);
      p.bar(key, one, x0 * 1.02, y0 * 1.015, x1 * 1.02, y1 * 1.015, 0.16, -0.62, 0.12);
    }
    for (const f of [-1, 1]) { const q = posAt(s, f * 12.9); colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 0.4 }); }
  }
  let t = 0;
  for (let start = 85; start < L - 120; start += 260, t++) {
    let at = start; for (let k = 0; k < 6 && (busy(sites, at + 45, 62)); k++) at += 16;
    const count = 11, gap = 9;
    for (let i = 0; i < count; i++) {
      const s = at + i * gap; if (busy(sites, s, 12)) continue;
      ring(s, (i + t) % 2 ? 'teal' : 'amber');
      if (i === count - 1 || busy(sites, s + gap / 2, 14)) continue;
      // rails of light running ring to ring
      for (const [j, key] of [[2, 'teal'], [6, 'teal'], [4, 'amber']]) {
        const [x, y] = PROFILE[j], a = posAt(s, x * 0.98), b = posAt(s + gap, x * 0.98), p = col.at(s + gap / 2), q = p.q;
        const yaw = Math.atan2(b.x - a.x, b.z - a.z) - Math.atan2(q.tx, q.tz);
        p.box(key, one, 0.14, 0.14, Math.hypot(b.x - a.x, b.z - a.z), x * 0.98, y * 0.98, 0, 0, yaw, 0);
      }
    }
  }
  col.finish({ amber, teal });
  api.tick((dt, time) => {
    const k = 0.5 + 0.5 * Math.sin(time * 4.2);
    amber.color.setRGB(2.0 + k * 0.9, 0.9 + k * 0.4, 0.12); teal.color.setRGB(0.08, 1.3 + (1 - k) * 0.6, 1.3 + (1 - k) * 0.6);
  });
});
