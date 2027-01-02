'use strict';
// ---------- futuristic districts: architecture-scale set pieces for Tokyo, New York, Hong Kong and Rain Canyon ----------
// Everything is merged per road chunk and material at load time, so a view costs a few draw calls.
// Local frame of a piece: x = across the road (same sign as lat), y = up, z = along the direction of travel.
const NEON = (() => {
  const CHUNK_M = 220;
  const rot = (x, y, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  const wrapD = d => d - Math.round(d / W.L) * W.L;

  function atlas(w, h, draw) { return canvasTex(w, h, draw, { repeat: false, aniso: 16 }); }
  // remap a plane's 0..1 uv into a cell [u0, v0, du, dv] measured in canvas space (v0 from the top)
  function uvCell(g, [u, v, du, dv]) {
    const a = g.attributes.uv;
    for (let i = 0; i < a.count; i++) a.setXY(i, u + a.getX(i) * du, 1 - v - dv + a.getY(i) * dv);
    return g;
  }

  // invented brands only — rich editorial LED campaign layouts with depth sweeps, frames & micro-grid
  const ADS = [['NOVA COLA', 'ZERO GRAVITY · ICED', '#a80d28', '#fff', '#ff6b4a'], ['HALCYON', 'MEMORY, UPGRADED', '#082478', '#eaf4ff', '#4ce0ff'], ['VISCERAL', 'NIGHT LEAGUE 2099', '#120826', '#ffd34a', '#ff3fa0'], ['ORBITAL', 'LUNAR SHUTTLE DAILY', '#031a26', '#7df3ff', '#38e8b8'],
    ['SUNBURST', 'ENERGY · 24/7', '#d87d08', '#1a0e02', '#fff0a8'], ['KAIROS', 'TIME IS YOURS', '#e8e4da', '#15151c', '#c8a256'], ['NEONWAVE', 'LIVE TONIGHT · 9PM', '#3a0a64', '#ff9be8', '#3cf2e6'], ['AERO METRO', 'MIDTOWN 4 MIN', '#041c18', '#8dffb4', '#40d8ff']];
  const adAtlas = () => atlas(1024, 1024, x => {
    const r = localRand(4411);
    ADS.forEach(([a, b, bg, fg, acc], k) => {
      const px = (k % 2) * 512, py = (k / 2 | 0) * 256;
      // Multi-stop studio backdrop + directional key light
      const g = x.createLinearGradient(px, py, px + 512, py + 256);
      g.addColorStop(0, bg); g.addColorStop(0.55, k % 3 === 0 ? bg : '#070914'); g.addColorStop(1, '#04050c');
      x.fillStyle = g; x.fillRect(px, py, 512, 256);
      const glow = x.createRadialGradient(px + 390, py + 118, 12, px + 390, py + 118, 220);
      glow.addColorStop(0, acc + '66'); glow.addColorStop(0.45, acc + '1f'); glow.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = glow; x.fillRect(px, py, 512, 256);
      // Angled light beam sweep + graphic arcs on right side
      x.save(); x.beginPath(); x.rect(px, py, 512, 256); x.clip();
      x.fillStyle = 'rgba(255,255,255,0.06)';
      x.beginPath(); x.moveTo(px + 260, py); x.lineTo(px + 360, py); x.lineTo(px + 240, py + 256); x.lineTo(px + 140, py + 256); x.closePath(); x.fill();
      x.strokeStyle = acc; x.globalAlpha = 0.42; x.lineWidth = 4;
      for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(px + 412, py + 128, 36 + i * 32, -0.9, 2.2); x.stroke(); }
      x.globalAlpha = 0.16; x.fillStyle = fg; x.beginPath(); x.arc(px + 412, py + 128, 22, 0, TAU); x.fill();
      // Subtle SMD scanline texture
      x.globalAlpha = 0.08; x.fillStyle = '#000';
      for (let sy = py; sy < py + 256; sy += 4) x.fillRect(px, sy, 512, 1);
      // Corner micro specks
      x.globalAlpha = 0.35; x.fillStyle = acc;
      for (let i = 0; i < 16; i++) x.fillRect(px + 260 + r() * 230, py + 16 + r() * 224, 2 + r() * 2, 2 + r() * 2);
      x.restore();
      // Crisp outer bezel + corner registration ticks
      x.strokeStyle = 'rgba(255,255,255,0.16)'; x.lineWidth = 2; x.strokeRect(px + 10, py + 10, 492, 236);
      x.fillStyle = acc; x.fillRect(px + 10, py + 10, 4, 38); x.fillRect(px + 10, py + 10, 38, 4);
      x.fillRect(px + 498, py + 208, 4, 38); x.fillRect(px + 464, py + 242, 38, 4);
      // Top micro campaign badge
      x.fillStyle = acc; x.font = '800 13px sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(`0${k + 1} · LIVE CAMPAIGN`, px + 28, py + 34);
      // Hero typography + accent divider
      x.save(); x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 10;
      x.fillStyle = fg; x.font = 'italic 900 76px sans-serif'; x.fillText(a, px + 26, py + 114, 456);
      x.restore();
      x.fillStyle = acc; x.fillRect(px + 28, py + 158, 172, 5);
      x.fillStyle = fg; x.globalAlpha = 0.9; x.font = '700 24px sans-serif'; x.fillText(b, px + 28, py + 194, 430);
      x.globalAlpha = 1;
    });
  });
  const adCell = k => [(k % 2) * 0.5, (k / 2 | 0) * 0.25, 0.5, 0.25];

  // soft additive glows (black adds nothing): 'spot' spills round a sign board, 'strip' wraps a neon tube run
  const spotTex = () => atlas(128, 128, x => {
    x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128);
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#999'); g.addColorStop(0.75, '#333'); g.addColorStop(1, '#000');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  const stripTex = () => atlas(128, 64, x => {
    x.fillStyle = '#000'; x.fillRect(0, 0, 128, 64);
    const g = x.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, '#000'); g.addColorStop(0.28, '#2a2a2a'); g.addColorStop(0.5, '#fff'); g.addColorStop(0.72, '#2a2a2a'); g.addColorStop(1, '#000');
    x.fillStyle = g; x.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 12; i++) { x.fillStyle = `rgba(0,0,0,${1 - i / 12})`; x.fillRect(i, 0, 1, 64); x.fillRect(127 - i, 0, 1, 64); }
  });
  const haloMat = map => new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });

  // Hong Kong & Tokyo street signs: bent neon tubes on dark backing, with a few backlit acrylic lightboxes
  const signAtlas = () => atlas(1024, 1024, x => {
    const r = localRand(8521);
    const cols = ['#e8382e', '#28d886', '#f24b92', '#f2a830', '#38ccf2', '#df3228', '#a87cf0', '#30d484'];
    const tall = [['大酒樓', 'DIM SUM · 3F'], ['麻雀耍樂', '24H OPEN'], ['海鮮火鍋', 'HOT POT · 2F'], ['足浴按摩', 'SPA · B1'], ['金飾當舖', 'GOLD · 1F'], ['茶餐廳', 'CAFE · 24H'], ['電子城', 'AUDIO · 4F'], ['涼茶舖', 'HERBAL · 1F']];
    const wide = [['祥興茶樓', 'TEA HOUSE · EST. 1968'], ['翠華麵家', 'NOODLES · OPEN LATE'], ['寶石金行', 'FINE JEWELLERY'], ['夜市廿四', 'NIGHT MARKET · 24H'], ['星河旅館', 'HARBOUR HOTEL · 5F'], ['龍鳳冰室', 'BAKERY & CAFE'], ['霓虹唱片', 'VINYL & SOUND'], ['海港藥房', 'PHARMACY · 24H']];
    const tubeBg = (px, py, w, h, base, solid) => {
      x.fillStyle = solid ? base : '#090b10'; x.fillRect(px, py, w, h);
      // Internal fluorescent hotspot gradient across the acrylic diffuser
      const g = x.createRadialGradient(px + w / 2, py + h / 2, Math.min(w, h) * 0.08, px + w / 2, py + h / 2, Math.max(w, h) * 0.65);
      g.addColorStop(0, solid ? 'rgba(255,248,225,0.28)' : 'rgba(255,255,255,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0.42)');
      x.fillStyle = g; x.fillRect(px, py, w, h);
      if (solid) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(px, py, w, h); }
      // Dark anodized aluminum outer housing + rounded double neon tube
      x.strokeStyle = '#252a32'; x.lineWidth = 8; x.strokeRect(px + 2, py + 2, w - 4, h - 4);
      for (const [inset, width] of [[11, 5], [19, 3]]) {
        const ring = () => {
          const x0 = px + inset, y0 = py + inset, x1 = px + w - inset, y1 = py + h - inset, q = 12;
          x.beginPath(); x.moveTo(x0 + q, y0); x.arcTo(x1, y0, x1, y1, q); x.arcTo(x1, y1, x0, y1, q); x.arcTo(x0, y1, x0, y0, q); x.arcTo(x0, y0, x1, y0, q); x.closePath();
        };
        x.shadowColor = base; x.shadowBlur = 16; x.strokeStyle = solid ? '#fff4d6' : base; x.lineWidth = width; ring(); x.stroke();
        x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = width * 0.35; ring(); x.stroke();
      }
      // Subtle vertical rain streaks & grime
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.1})`; x.fillRect(px + r() * w, py + r() * h * 0.4, 1 + r() * 2, 12 + r() * h * 0.4); }
    };
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = x.lineCap = 'round';
    // one glyph run as a glass tube: coloured glow, then a near-white hot core
    const neonText = (t, cx, cy, col, max) => {
      x.shadowColor = col; x.shadowBlur = 24; x.strokeStyle = col; x.lineWidth = 7; x.strokeText(t, cx, cy, max);
      x.shadowBlur = 0; x.strokeStyle = '#fff6f0'; x.lineWidth = 2.5; x.strokeText(t, cx, cy, max);
    };
    tall.forEach(([t, sub], k) => {
      const px = k * 128, col = cols[k], solid = k % 3 === 0;
      tubeBg(px, 0, 128, 512, col, solid);
      x.fillStyle = solid ? '#fff8e2' : col;
      const n = t.length, step = 370 / n;
      x.font = `${solid ? 900 : 500} ${Math.min(82, step * 0.84)}px sans-serif`;
      for (let i = 0; i < n; i++) {
        if (!solid) { neonText(t[i], px + 64, 48 + step * (i + 0.5), col); continue; }
        x.shadowColor = 'rgba(0,0,0,0.45)'; x.shadowBlur = 6;
        x.fillText(t[i], px + 64, 48 + step * (i + 0.5));
      }
      x.shadowBlur = 0;
      // Bottom floor / service badge
      x.fillStyle = solid ? 'rgba(0,0,0,0.38)' : col; x.fillRect(px + 18, 434, 92, 46);
      x.fillStyle = '#fff'; x.font = '800 13px sans-serif'; x.fillText(sub, px + 64, 457, 86);
    });
    wide.forEach(([t, sub], k) => {
      const px = (k % 2) * 512, py = 512 + (k / 2 | 0) * 128, col = cols[(k + 3) % 8], solid = k % 3 === 1;
      tubeBg(px, py, 512, 128, col, solid);
      x.fillStyle = solid ? '#fff8e2' : col;
      x.font = `${solid ? 900 : 500} 66px sans-serif`;
      if (solid) { x.shadowColor = 'rgba(0,0,0,0.45)'; x.shadowBlur = 6; x.fillText(t, px + 256, py + 52, 440); }
      else neonText(t, px + 256, py + 52, col, 440);
      x.shadowBlur = 0;
      x.fillStyle = solid ? 'rgba(255,248,225,0.88)' : '#dfe8f5';
      x.font = '700 18px sans-serif'; x.fillText(sub, px + 256, py + 98, 420);
    });
  });
  const tallCell = k => [(k % 8) / 8, 0, 1 / 8, 0.5];
  const wideCell = k => [(k % 2) * 0.5, 0.5 + ((k % 8) / 2 | 0) * 0.125, 0.5, 0.125];

  const tickerTex = () => (typeof makeTickerTex === 'function' ? makeTickerTex() : canvasTex(1024, 64, x => {
    x.fillStyle = '#0a0602'; x.fillRect(0, 0, 1024, 64);
    x.fillStyle = '#ffcf4a'; x.font = '900 42px sans-serif'; x.textBaseline = 'middle';
    x.fillText('NASDAQ 21,484 ▲   ◆  S&P 500 6,128 ▲  ◆  BROADWAY 8PM  ◆', 10, 34, 1004);
  }));

  function materials() {
    const basic = o => new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true }, o));
    return {
      solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.6, envMapIntensity: 1.1 }),
      glow: basic(),
      glass: basic({ transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }),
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

  return { uvCell, collector, maglev, adAtlas, adCell, spotTex, stripTex, haloMat, signAtlas, tallCell, wideCell, tickerTex, lin, flat, plane, facing, sites, busy, wrapD, rot, ADS };
})();

// ---------- Tokyo: neon torii, lantern runs, LED screens, a maglev ----------
defineDistrict('tokyo', api => {
  const { lin, flat, plane, facing, busy, wrapD } = NEON, col = NEON.collector(api), r = localRand(31415), L = W.L;
  const halo = NEON.haloMat(NEON.stripTex()), ads = new THREE.MeshBasicMaterial({ map: NEON.adAtlas(), vertexColors: true });
  const sites = NEON.sites();
  const overpassAt = [], kabuki = 0.21 * L;
  for (let s = 190; s < L; s += 260) if (Math.abs(wrapD(s - 0.21 * L)) > 60 && Math.abs(wrapD(s - 0.35 * L)) > 60) overpassAt.push(s);
  const taken = (s, pad) => busy(overpassAt, s, pad) || busy(sites, s, pad) || Math.abs(wrapD(s - kabuki)) < pad + 8 || goldenGate(s, pad);

  const PINK = flat(1.85, 0.14, 0.62), CYAN = flat(0.12, 1.28, 1.62), RED = flat(1.92, 0.16, 0.08), DARK = lin('#3a1418');
  const PINK_CORE = flat(2.05, 0.86, 1.48), RED_CORE = flat(2.08, 0.72, 0.48);
  // wet-air glow just behind a tube running from (x0,y0) to (x1,y1)
  const aura = (p, c, x0, y0, x1, y1, z) => p.put('halo', p.place(plane(Math.hypot(x1 - x0, y1 - y0) + 0.5, 1.2), (x0 + x1) / 2, (y0 + y1) / 2, z, 0, Math.PI, -Math.atan2(y1 - y0, x1 - x0)), c.clone().multiplyScalar(0.18));
  // neon torii gates: posts on the pavements, everything across the road above 9 m
  const arches = [];
  for (let s = 105; s < L - 40; s += 150) {
    let at = s; for (let k = 0; k < 6 && taken(at, 16); k++) at += 14;
    if (taken(at, 16)) continue;
    arches.push(at);
    for (const [dz, c, core] of [[0, RED, RED_CORE], [7, PINK, PINK_CORE]]) {
      const p = col.at(at + dz);
      for (const f of [-1, 1]) {
        p.post(f * 12.7, 0, 11.4, 0.38, DARK);
        p.box('glow', core, 0.08, 10.6, 0.08, f * 12.25, 5.5, -0.1); aura(p, c, f * 12.25, 0.2, f * 12.25, 10.8, -0.05);
        // kasagi: the upswept top rail
        p.bar('solid', DARK, f * 0, 12.55, f * 8, 12.8, 0.75, 0, 1.0); p.bar('solid', DARK, f * 8, 12.8, f * 14.6, 13.9, 0.75, 0, 1.0);
        p.bar('glow', core, f * 0, 13.0, f * 8, 13.25, 0.09, -0.52); p.bar('glow', core, f * 8, 13.25, f * 14.6, 14.35, 0.09, -0.52);
        aura(p, c, f * 0, 13.0, f * 8, 13.25, -0.51); aura(p, c, f * 8, 13.25, f * 14.6, 14.35, -0.51);
      }
      p.box('solid', DARK, 25.6, 0.55, 0.6, 0, 10.4, 0); p.box('glow', core, 25.4, 0.08, 0.08, 0, 10.05, -0.34); aura(p, c, -12.7, 10.05, 12.7, 10.05, -0.31);
      for (const x of [-4.2, 4.2]) p.box('glow', core, 0.08, 1.7, 0.08, x, 11.55, -0.2);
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
        p.put('glow', p.place(lantern.clone(), u, y(u), 0), row % 2 ? flat(1.35, 0.86, 0.42) : flat(1.65, 0.28, 0.10));
        for (const dy of [-0.54, 0.54]) p.box('solid', lin('#181310'), 0.42, 0.1, 0.42, u, y(u) + dy, 0);
        // Bamboo hoops wrapping each chochin paper lantern
        for (const dy of [-0.22, 0, 0.22]) p.box('solid', lin('#241812'), 0.82 - Math.abs(dy) * 0.4, 0.035, 0.82 - Math.abs(dy) * 0.4, u, y(u) + dy, 0);
      }
    }
  }
  // LED screens on posts beside the kerbs, alternating sides
  let k = 0;
  for (let s = 60; s < L; s += 86, k++) {
    const sg = k % 2 ? 1 : -1; let at = s; for (let i = 0; i < 4 && (busy(overpassAt, at, 26) || busy(arches, at, 18)); i++) at += 13;
    if (goldenGate(at, 20) || busy(overpassAt, at, 22)) continue;
    const p = col.at(at), w = 6, h = 3, y = 13.1 + r() * 1.5, x = sg * 10.4, a = sg * 0.3; // bottom edge stays above the lantern runs
    p.put('ads', facing(p, NEON.uvCell(plane(w, h), NEON.adCell(k % 8)), x - Math.sin(a) * 0.25, y, -Math.cos(a) * 0.25, 0.3), flat(1.12, 1.12, 1.12));
    p.box('solid', lin('#151a22'), w + 0.3, h + 0.3, 0.35, x, y, 0, 0, a, 0);
    p.box('glow', CYAN, w + 0.3, 0.06, 0.4, x, y - h / 2 - 0.19, 0, 0, a, 0);
    p.post(sg * 12.7, 0.45 - Math.sin(0.3) * 2.3, y, 0.22, lin('#232a38'));
  }
  col.finish({ ads, halo });
  const inExpressway = s => { const f = (((s / L) % 1) + 1) % 1; return (f > 0.44 && f < 0.56) || (f > 0.9 && f < 0.99); };
  NEON.maglev(api, { lat: -10.6, y: 20.8, accent: CYAN, window: flat(0.5, 1.9, 2.3), dir: -1, speed: 34, skip: inExpressway });
});

// ---------- New York: curved LED walls, glass skybridges, a gold-lit maglev, searchlights ----------
defineDistrict('nyc', api => {
  const { lin, flat, plane, facing, busy, wrapD } = NEON, L = W.L, r = localRand(21212), col = NEON.collector(api);
  const ads = new THREE.MeshBasicMaterial({ map: NEON.adAtlas(), vertexColors: true });
  const tick = NEON.tickerTex(), ticker = new THREE.MeshBasicMaterial({ map: tick, vertexColors: true });
  const sites = NEON.sites();
  const GOLD = flat(2.0, 1.25, 0.28), BLUE = flat(0.15, 0.55, 2.3), STEEL = lin('#2c3340');

  // glass skybridges: lit floor and roof edges, a clear tube between, people-height mullions
  for (let s = 150; s < L - 40; s += 205) {
    let at = s; for (let k = 0; k < 5 && busy(sites, at, 16); k++) at += 14;
    if (placeClear(at, -1, 6) || placeClear(at, 1, 6) || goldenGate(at, 20) || busy(sites, at, 16)) continue;
    const p = col.at(at), y = 12.4 + (s % 3) * 1.6;
    p.box('solid', STEEL, 27, 0.55, 5.2, 0, y, 0); p.box('solid', STEEL, 27, 0.35, 5.6, 0, y + 3.5, 0);
    p.box('glow', GOLD, 26.8, 0.18, 0.14, 0, y - 0.2, -2.66); p.box('glow', GOLD, 26.8, 0.18, 0.14, 0, y - 0.2, 2.66);
    p.box('glow', flat(0.75, 0.8, 0.88), 26.8, 0.1, 0.12, 0, y + 3.5, -2.84);
    for (const x of [-7, 0, 7]) p.box('glow', flat(1.6, 1.35, 0.95), 3.6, 0.05, 1.1, x, y - 0.3, 0);
    p.box('glass', flat(0.08, 0.13, 0.22), 26.6, 2.9, 4.6, 0, y + 1.85, 0);
    // a few lit doorways and shopfronts inside the corridor
    for (const [x, k] of [[-10.5, 1], [-4.5, 0.55], [1.5, 0.8], [10.5, 0.4]]) p.box('glow', flat(0.42 * k, 0.27 * k, 0.12 * k), 2.1, 1.7, 0.08, x, y + 1.65, 0);
    for (let x = -12; x <= 12.1; x += 3) for (const z of [-2.35, 2.35]) p.box('solid', lin('#aab6c4'), 0.09, 3.0, 0.09, x, y + 1.85, z);
    p.box('glow', flat(0.9, 0.72, 0.45), 26.4, 0.1, 0.1, 0, y + 3.2, 0);
    // Attach live scrolling LED market/news ticker ribbons cleanly proud of the gold edge bar (no z-fighting!)
    const tkGeo = () => { const g = plane(25.2, 0.92), u = g.attributes.uv, rep = (25.2 / 0.92) / 16; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * rep); return g; };
    p.put('ticker', p.place(tkGeo(), 0, y + 0.04, -2.75, 0, Math.PI, 0), flat(0.85, 0.85, 0.85));
    p.put('ticker', p.place(tkGeo(), 0, y + 0.04,  2.75, 0, 0, 0), flat(0.85, 0.85, 0.85));
    for (const f of [-1, 1]) p.box('solid', STEEL, 1.2, 5.4, 6.2, f * 13.6, y + 1.7, 0);
  }
  col.finish({ ads, ticker });
  const inBridge = s => { const f = (((s / L) % 1) + 1) % 1; return f > 0.52 && f < 0.65; };
  NEON.maglev(api, { lat: 10.4, y: 19.6, accent: GOLD, window: flat(2.4, 1.8, 0.75), dir: -1, speed: 36, skip: inBridge });
  // searchlights on Manhattan rooftops (never floating over East River water or Central Park trees)
  const geo = new THREE.CylinderGeometry(5.5, 0.5, 130, 18, 1, true).translate(0, 65, 0);
  { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) a.setY(i, 1 - a.getY(i) * 0.75); }
  const mat = new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: flat(1.0, 0.86, 0.58) }, uInt: { value: 0.5 } } });
  const spots = [];
  for (let s = 90, i = 0; s < L; s += 135, i++) {
    const f = s / L;
    let side = i % 2 ? 1 : -1;
    if (f > 0.39 && f < 0.77 && side > 0) side = -1; // keep off East River & DUMBO bay water
    if (f > 0.89 && side < 0) side = 1;              // keep off Central Park canopy
    const q = posAt(s, side * (27 + r() * 12));
    spots.push({ x: q.x, z: q.z, p: r() * TAU, v: 0.25 + r() * 0.35 });
  }
  const beams = new THREE.InstancedMesh(geo, mat, spots.length); beams.frustumCulled = false; beams.renderOrder = 7; beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage); api.scene.add(beams);
  const baseGeo = new THREE.CylinderGeometry(0.95, 1.35, 1.4, 8).translate(0, -0.7, 0);
  const bases = new THREE.InstancedMesh(baseGeo, new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.55, metalness: 0.7 }), spots.length);
  const lensGeo = new THREE.CylinderGeometry(0.55, 0.65, 0.35, 10).translate(0, 0.12, 0);
  const lensMat = new THREE.MeshBasicMaterial({ color: flat(2.2, 1.85, 1.15) }); lensMat.userData.lit = true;
  const lenses = new THREE.InstancedMesh(lensGeo, lensMat, spots.length);
  const d = new THREE.Object3D();
  for (let i = 0; i < spots.length; i++) {
    d.position.set(spots[i].x, 26, spots[i].z); d.rotation.set(0, 0, 0); d.updateMatrix();
    bases.setMatrixAt(i, d.matrix);
    lenses.setMatrixAt(i, d.matrix);
  }
  bases.frustumCulled = false; api.scene.add(bases);
  lenses.frustumCulled = false; api.scene.add(lenses);
  api.tick((dt, time, ctx) => {
    const k = clamp(ctx.night * 1.4 - 0.2, 0, 1);
    mat.uniforms.uInt.value = 0.5 * k; beams.visible = lenses.visible = ctx.night > 0.2;
    tick.offset.x = (time * 0.09) % 1;
    for (let i = 0; i < spots.length; i++) { const q = spots[i]; d.position.set(q.x, 26, q.z); d.rotation.set(Math.sin(time * q.v + q.p) * 0.42, 0, Math.cos(time * q.v * 0.7 + q.p) * 0.42); d.updateMatrix(); beams.setMatrixAt(i, d.matrix); }
    beams.instanceMatrix.needsUpdate = true;
  });
});

// ---------- Hong Kong: dense neon signs reaching out over the street, lit footbridges ----------
defineDistrict('hongkong', api => {
  const { lin, flat, plane, facing, busy, wrapD } = NEON, L = W.L, r = localRand(85200), col = NEON.collector(api);
  const signs = new THREE.MeshBasicMaterial({ map: NEON.signAtlas(), vertexColors: true });
  const halo = NEON.haloMat(NEON.spotTex());
  const sites = NEON.sites(), IRON = lin('#20242a');
  const NEONS = [flat(1.85, 0.16, 0.10), flat(0.14, 1.65, 0.65), flat(1.8, 0.18, 0.85), flat(1.78, 0.98, 0.14), flat(0.18, 1.15, 1.82)];
  const overpasses = []; for (let s = 0.42 * L; s < 0.52 * L; s += 190) overpasses.push(s);
  const bridges = [];
  for (let s = 130; s < L - 40; s += 230) { let at = s; for (let k = 0; k < 5 && (busy(sites, at, 18) || busy(overpasses, at, 30)); k++) at += 15; if (!(placeClear(at, -1, 6) || placeClear(at, 1, 6) || goldenGate(at, 20) || busy(sites, at, 16) || busy(overpasses, at, 25))) bridges.push(at); }
  const tint = flat(1.12, 1.12, 1.12);
  // a two-faced board with a thin neon surround and its spill in the wet air
  function board(p, x, y, z, w, h, c, edge) {
    p.put('signs', p.place(NEON.uvCell(plane(w, h), c), x, y, z - 0.22, 0, Math.PI, 0), tint);
    p.put('signs', p.place(NEON.uvCell(plane(w, h), c), x, y, z + 0.22, 0, 0, 0), tint);
    p.box('solid', IRON, w + 0.12, h + 0.12, 0.3, x, y, z);
    for (const f of [-1, 1]) { p.box('glow', edge, 0.05, h + 0.22, 0.05, x + f * (w / 2 + 0.09), y, z - 0.26); p.box('glow', edge, w + 0.23, 0.05, 0.05, x, y + f * (h / 2 + 0.09), z - 0.26); }
    p.put('halo', p.place(plane(w * 2, h * (h > w ? 1.4 : 2)), x, y, z - 0.32, 0, Math.PI, 0), edge.clone().multiplyScalar(0.09));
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
      // Diagonal steel tie-rod rigging + wall junction box
      p.bar('solid', IRON, x, y + h / 2 + 0.55, sg * 13.4, y + h / 2 + 2.4, 0.05, 0, 0.05);
      p.box('solid', lin('#2c323b'), 0.42, 0.65, 0.42, sg * 13.3, y - h / 2 + 0.4, 0);
      for (const f of [-0.35, 0.35]) p.box('solid', IRON, 0.07, 0.6, 0.07, x + f * w, y + h / 2 + 0.3, 0);
    } else {
      const h = 6.5 + r() * 5.5, w = h / 4 * (1 + r() * 0.15), y = 8.6 + r() * 3 + h / 2, reach = 1.6 + r() * r() * 7.5, x = sg * (13.2 - reach);
      board(p, x, y, 0, w, h, NEON.tallCell(n % 8 === 0 ? 0 : (r() * 8) | 0), neon);
      for (const dy of [h / 2 + 0.35, -h / 2 - 0.35]) p.box('solid', IRON, reach + 0.6, 0.12, 0.12, x + sg * (reach + 0.4) / 2 - sg * 0.1, y + dy, 0);
      if (r() < 0.5) { // a second, smaller board nearer the wall, properly braced
        const h2 = 4 + r() * 3, y2 = 8.4 + h2 / 2 + r() * 8;
        board(p, sg * 11.6, y2, 4.5, h2 / 4, h2, NEON.tallCell((n + 3) % 8), NEONS[(n + 2) % 5]);
        for (const dy of [h2 / 2 + 0.25, -h2 / 2 - 0.25]) p.box('solid', IRON, 2.2, 0.1, 0.1, sg * 12.6, y2 + dy, 4.5);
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
    p.put('signs', p.place(NEON.uvCell(plane(10, 2.5), NEON.wideCell(i % 8)), 0, y + 1.0, -2.36, 0, Math.PI, 0), tint);
    p.put('signs', p.place(NEON.uvCell(plane(10, 2.5), NEON.wideCell((i + 3) % 8)), 0, y + 1.0, 2.36, 0, 0, 0), tint);
    for (const f of [-1, 1]) p.box('solid', TILE, 1.4, 5, 5.4, f * 13.6, y + 1.6, 0);
  });
  col.finish({ signs, halo });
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
      p.bar(key, one, x0 * 0.995, y0 * 0.99, x1 * 0.995, y1 * 0.99, 0.16, -0.36, 0.08);
      p.bar(key, one, x0 * 1.02, y0 * 1.015, x1 * 1.02, y1 * 1.015, 0.06, -0.4, 0.06);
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
      // rails of light & diagonal structural bracing running ring to ring
      for (const [j, key] of [[2, 'teal'], [6, 'teal'], [4, 'amber']]) {
        const [x, y] = PROFILE[j], a = posAt(s, x * 0.98), b = posAt(s + gap, x * 0.98), p = col.at(s + gap / 2), q = p.q;
        const yaw = Math.atan2(b.x - a.x, b.z - a.z) - Math.atan2(q.tx, q.tz);
        p.box(key, one, 0.09, 0.09, Math.hypot(b.x - a.x, b.z - a.z), x * 0.98, y * 0.98, 0, 0, yaw, 0);
      }
      if (i % 2 === 0) {
        for (const [j0, j1] of [[1, 2], [6, 7]]) {
          const [x0, y0] = PROFILE[j0], [x1, y1] = PROFILE[j1], p = col.at(s + gap / 2);
          p.bar('solid', DARK, x0 * 1.03, y0 * 1.02, x1 * 1.03, y1 * 1.02, 0.12, 0, 0.12);
        }
      }
    }
  }
  col.finish({ amber, teal });
  api.tick((dt, time) => {
    const k = 0.5 + 0.5 * Math.sin(time * 2.8);
    amber.color.setRGB(1.22 + k * 0.38, 0.6 + k * 0.2, 0.11); teal.color.setRGB(0.07, 0.8 + (1 - k) * 0.3, 0.83 + (1 - k) * 0.3);
  });
});

// ---------- Miami: Art Deco coral/aqua causeway markers & Brickell/Collins neon blade signage ----------
defineDistrict('miami', api => {
  const { lin, flat, plane, busy } = NEON, L = W.L, r = localRand(30505), col = NEON.collector(api);
  const halo = NEON.haloMat(NEON.spotTex());
  const CORAL = flat(1.48, 0.24, 0.56), AQUA = flat(0.16, 1.38, 1.28), GOLD = flat(1.45, 0.96, 0.28), IRON = lin('#202630');
  const PAL = [CORAL, AQUA, GOLD], sites = NEON.sites();
  // MacArthur Causeway coastal bollards & alternating coral/aqua edge light strips
  for (let s = L * 0.452; s < L * 0.628; s += 16) {
    const p = col.at(s), c = ((s / 16 | 0) % 2) ? AQUA : CORAL;
    for (const sg of [-1, 1]) {
      p.box('solid', IRON, 0.22, 1.15, 0.22, sg * 11.4, 0.58, 0);
      p.box('glow', c, 0.28, 0.24, 0.28, sg * 11.4, 1.18, 0);
      p.put('halo', p.place(plane(1.6, 1.6), sg * 11.4, 1.18, -0.05, 0, Math.PI, 0), c.clone().multiplyScalar(0.095));
    }
  }
  // Brickell & Collins Ave sleek Art Deco neon portal arches (zero extra draw calls via col)
  for (const [idx, f] of [0.28, 0.36, 0.70, 0.80].entries()) {
    const p = col.at(L * f), c = PAL[idx % 2], c2 = PAL[(idx + 1) % 2];
    for (const sg of [-1, 1]) {
      p.box('solid', IRON, 0.46, 10.6, 0.52, sg * 12.6, 5.3, 0);
      p.box('glow', c, 0.14, 9.2, 0.16, sg * 12.32, 5.4, -0.22);
    }
    p.box('solid', IRON, 25.8, 0.68, 0.62, 0, 10.6, 0);
    p.box('glow', c, 24.8, 0.14, 0.14, 0, 10.22, -0.32);
    p.box('glow', c2, 24.8, 0.14, 0.14, 0, 10.98, -0.32);
    p.put('halo', p.place(plane(24.0, 2.2), 0, 10.6, -0.45, 0, Math.PI, 0), c.clone().multiplyScalar(0.075));
  }
  // Brickell & Collins Ave vertical Art Deco neon fin blades bolted cleanly to facades
  let n = 0;
  for (let s = L * 0.245; s < L * 0.96; s += 32, n++) {
    const f = s / L;
    if (f > 0.44 && f < 0.64) continue;
    if (busy(sites, s, 10)) continue;
    const sg = n % 2 ? 1 : -1;
    if (placeClear(s, sg, 4)) continue;
    const p = col.at(s), c = PAL[n % PAL.length], h = 6.2 + r() * 4.5, y = 7.4 + r() * 2.5 + h / 2;
    const x = sg * 12.1;
    p.box('solid', IRON, 0.55, h + 0.4, 0.34, x, y, 0);
    p.box('glow', c, 0.14, h, 0.42, x - sg * 0.18, y, 0);
    for (const dy of [h * 0.36, -h * 0.36]) p.box('solid', IRON, 1.8, 0.12, 0.12, x + sg * 0.9, y + dy, 0);
    p.put('halo', p.place(plane(3.0, h * 1.2), x - sg * 0.3, y, -0.22, 0, Math.PI, 0), c.clone().multiplyScalar(0.07));
  }
  col.finish({ halo });
});
