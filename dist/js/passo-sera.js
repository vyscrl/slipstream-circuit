'use strict';
// ---------- Passo Sera: alpine forest mountain pass inspired by Strada (Leonxlnx/Strada, MIT) ----------
// Renders on W.map.passo === 1 (id: 'passosera') with wet asphalt, W-beam guardrails,
// delineator reflectors, curve chevrons, silver birches, spruce/fir forest, mossy rock banks,
// stone rock-shelter galleries, distant alpine ridges, and golden-hour atmospheric sun shafts.
// Also adds subtle atmospheric depth shafts to NYC and Miami via defineDistrict.

(function () {
  function mkCanvas(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  function birchBarkTex() {
    return mkCanvas(256, 512, (x, w, h) => {
      const r = localRand(4411);
      x.fillStyle = '#ddd9ce';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const y = r() * h, lh = 1 + r() * 5, lw = 18 + r() * 88;
        const px = r() * w, dark = 28 + (r() * 48 | 0);
        x.fillStyle = `rgb(${dark},${dark - 2},${dark - 5})`;
        x.globalAlpha = 0.5 + r() * 0.42;
        x.fillRect(px, y, lw, lh);
        if (px + lw > w) x.fillRect(px - w, y, lw, lh);
      }
      for (let i = 0; i < 420; i++) {
        x.fillStyle = r() < 0.5 ? '#c6c0b2' : '#969084';
        x.globalAlpha = 0.16 + r() * 0.2;
        x.fillRect(r() * w, r() * h, 3 + r() * 14, 1 + r() * 2);
      }
      // darker knotted base bands
      x.globalAlpha = 1;
      const g = x.createLinearGradient(0, h * 0.82, 0, h);
      g.addColorStop(0, 'rgba(38,34,28,0)');
      g.addColorStop(1, 'rgba(32,28,22,0.82)');
      x.fillStyle = g;
      x.fillRect(0, h * 0.82, w, h * 0.18);
    });
  }

  function pineBarkTex() {
    return mkCanvas(256, 512, (x, w, h) => {
      const r = localRand(4422);
      x.fillStyle = '#332920';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) {
        const v = 26 + (r() * 44 | 0);
        x.fillStyle = `rgb(${v + 12},${v + 4},${v - 4})`;
        x.globalAlpha = 0.45 + r() * 0.4;
        x.fillRect(r() * w, r() * h, 3 + r() * 9, 28 + r() * 95);
      }
      for (let i = 0; i < 90; i++) {
        x.fillStyle = '#1b1510';
        x.globalAlpha = 0.45;
        x.fillRect(r() * w, r() * h, 1 + r() * 3, 20 + r() * 80);
      }
      x.globalAlpha = 1;
    });
  }

  function schistTex() {
    return mkCanvas(512, 512, (x, w, h) => {
      const r = localRand(4433);
      x.fillStyle = '#3f403c';
      x.fillRect(0, 0, w, h);
      // layered alpine schist strata
      for (let i = 0; i < 180; i++) {
        const y = r() * h, sh = 4 + r() * 20, v = 42 + (r() * 54 | 0);
        x.fillStyle = `rgb(${v + (r() * 10 | 0)},${v + (r() * 6 | 0)},${v - 4})`;
        x.globalAlpha = 0.35 + r() * 0.45;
        x.beginPath();
        x.moveTo(0, y);
        x.lineTo(w * 0.5, y + (r() - 0.5) * 18);
        x.lineTo(w, y + (r() - 0.5) * 10);
        x.lineTo(w, y + sh);
        x.lineTo(0, y + sh + (r() - 0.5) * 12);
        x.closePath();
        x.fill();
      }
      // moss veins clinging to rock cracks
      for (let i = 0; i < 110; i++) {
        x.fillStyle = r() < 0.6 ? '#3a4a24' : '#4a5a2c';
        x.globalAlpha = 0.25 + r() * 0.4;
        const px = r() * w, py = r() * h, rad = 10 + r() * 38;
        x.beginPath();
        x.ellipse(px, py, rad * 1.4, rad * 0.65, (r() - 0.5) * 0.5, 0, TAU);
        x.fill();
      }
      x.globalAlpha = 1;
    });
  }

  function chevronTex() {
    return mkCanvas(128, 128, (x, w, h) => {
      x.fillStyle = '#141514';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#f2bf24';
      x.lineWidth = 22;
      x.lineCap = 'butt';
      x.lineJoin = 'miter';
      x.beginPath();
      x.moveTo(30, 14);
      x.lineTo(86, h / 2);
      x.lineTo(30, h - 14);
      x.stroke();
      x.strokeStyle = '#282926';
      x.lineWidth = 6;
      x.strokeRect(3, 3, w - 6, h - 6);
    });
  }

  function foliageTex(mode) {
    return mkCanvas(256, 256, (x, w, h) => {
      const r = localRand(mode === 'pine' ? 4455 : mode === 'birch' ? 4466 : 4477);
      x.clearRect(0, 0, w, h);
      const pal = mode === 'pine'
        ? ['#1e2e1b', '#273a22', '#2f4528', '#3c5330', '#485d33']
        : mode === 'birch'
          ? ['#4f6230', '#63763b', '#768746', '#8d964b', '#a89f52']
          : ['#2d3f22', '#3c502b', '#4d6131', '#617037', '#797f3f'];
      const count = mode === 'pine' ? 190 : 140;
      for (let i = 0; i < count; i++) {
        const a = r() * TAU, rad = Math.pow(r(), 0.7) * 98;
        const px = w / 2 + Math.cos(a) * rad, py = h / 2 + Math.sin(a) * rad;
        x.fillStyle = pal[(r() * pal.length) | 0];
        x.globalAlpha = 0.72 + r() * 0.28;
        x.beginPath();
        if (mode === 'pine') {
          x.ellipse(px, py, 5 + r() * 14, 18 + r() * 24, a + Math.PI / 2 + (r() - 0.5) * 0.3, 0, TAU);
        } else {
          x.ellipse(px, py, 10 + r() * 18, 8 + r() * 15, r() * TAU, 0, TAU);
        }
        x.fill();
      }
      x.globalAlpha = 1;
    });
  }

  function milepostTex(km) {
    return mkCanvas(128, 192, (x, w, h) => {
      x.fillStyle = '#c8c4b8';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#2c2e2b';
      x.fillRect(0, 0, w, 46);
      x.fillStyle = '#f2f0ea';
      x.font = '800 22px system-ui,sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('SP 24', w / 2, 23);
      x.fillStyle = '#1b1d1b';
      x.font = '900 54px system-ui,sans-serif';
      x.fillText(String(km), w / 2, 112);
      x.font = '700 18px system-ui,sans-serif';
      x.fillText('KM', w / 2, 156);
    });
  }

  function sunShaftMat(rgb, opacity) {
    const t = mkCanvas(128, 256, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
      g.addColorStop(0.22, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.42)`);
      g.addColorStop(0.62, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.22)`);
      g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      // soft horizontal feathering so planes never show edges
      const hFade = x.createLinearGradient(0, 0, w, 0);
      hFade.addColorStop(0, 'rgba(0,0,0,1)');
      hFade.addColorStop(0.3, 'rgba(0,0,0,0)');
      hFade.addColorStop(0.7, 'rgba(0,0,0,0)');
      hFade.addColorStop(1, 'rgba(0,0,0,1)');
      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = hFade;
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'source-over';
    });
    return new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
  }

  function wBeamGeo(len) {
    // 3-rib galvanized W-beam rail cross section extruded along Z
    const shape = new THREE.Shape();
    const prof = [
      [-0.02, -0.17], [0.06, -0.13], [0.0, -0.05], [0.05, 0.0],
      [0.0, 0.05], [0.06, 0.13], [-0.02, 0.17], [-0.05, 0.17],
      [0.02, 0.12], [-0.04, 0.05], [0.01, 0.0], [-0.04, -0.05],
      [0.02, -0.12], [-0.05, -0.17],
    ];
    prof.forEach((p, i) => i ? shape.lineTo(p[0], p[1]) : shape.moveTo(p[0], p[1]));
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, steps: 1 });
    g.translate(0, 0, -len / 2);
    g.computeVertexNormals();
    return g;
  }

  function makeSpruceCanopy() {
    const layers = [];
    for (let k = 0; k < 5; k++) {
      const f = k / 4;
      const r = 3.9 - f * 2.55;
      const h = 3.6 - f * 0.9;
      const c = new THREE.ConeGeometry(r, h, 9, 1, true);
      c.translate(0, 5.2 + k * 2.45, 0);
      layers.push(c);
    }
    return mergeTextured(layers);
  }

  function makeLeafCardCluster(count, spread, yBase, ySpread, seed) {
    const r = localRand(seed);
    const cards = [];
    for (let i = 0; i < count; i++) {
      const sz = 2.6 + r() * 2.4;
      const g = new THREE.PlaneGeometry(sz, sz * (0.85 + r() * 0.35));
      g.rotateX((r() - 0.5) * 1.1);
      g.rotateY(r() * TAU);
      g.rotateZ((r() - 0.5) * 0.8);
      const a = r() * TAU, rad = Math.pow(r(), 0.72) * spread;
      g.translate(Math.cos(a) * rad, yBase + (r() - 0.35) * ySpread, Math.sin(a) * rad);
      cards.push(g);
    }
    return mergeTextured(cards);
  }

  // mergeGeos drops texture coordinates, and every leaf card and canopy here is textured
  function mergeTextured(list) {
    const flat = list.map(g => g.index ? g.toNonIndexed() : g), out = mergeGeos(flat);
    const uv = new Float32Array(flat.reduce((n, g) => n + g.attributes.uv.count, 0) * 2);
    let o = 0;
    for (const g of flat) { uv.set(g.attributes.uv.array, o); o += g.attributes.uv.count * 2; }
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return out;
  }

  function roadCurvature(s) {
    const p0 = posAt(s - 10, 0), p1 = posAt(s, 0), p2 = posAt(s + 10, 0);
    const a1 = Math.atan2(p1.tx, p1.tz), a2 = Math.atan2(p2.tx, p2.tz), a0 = Math.atan2(p0.tx, p0.tz);
    let d1 = a2 - a1, d0 = a1 - a0;
    while (d1 > Math.PI) d1 -= TAU; while (d1 < -Math.PI) d1 += TAU;
    while (d0 > Math.PI) d0 -= TAU; while (d0 < -Math.PI) d0 += TAU;
    return (d1 + d0) * 0.5;
  }

  // who drives a mountain road: no city buses, cabs, emergency fleet or articulated lorries
  const PASS_MIX = { sedan: 16, suv: 16, hatch: 20, van: 5, pickup: 6, coupe: 10, sports: 11, bike: 14, boxtruck: 2 };
  if (W.map.passo) {
    const total = TRAFFIC_TYPES.reduce((a, t) => a + (PASS_MIX[t.name] || 0), 0);
    Traffic.prototype.pickType = () => { let r = rnd() * total; return TRAFFIC_TYPES.findIndex(t => (r -= PASS_MIX[t.name] || 0) < 0); };
  }

  // open water on the left, each stretch running out just before a village (passo-lake.js builds them)
  const LAKES = [[900, 1330], [3690, 4200]];
  window.PASSO_LAKES = LAKES;

  const GALLERY_SPANS = [[280, 430], [2680, 2850]];
  const inGallery = s => GALLERY_SPANS.some(([a, b]) => s >= a && s <= b);

  window.buildPassoSera = function buildPassoSera(scene, b) {
    const r = localRand(20260511);
    const R = (a, c) => a + (c - a) * r();
    const std = o => new THREE.MeshStandardMaterial(o);
    const basic = o => new THREE.MeshBasicMaterial(o);

    // ---- PBR-style procedural textures & materials ----
    const steelMat = std({ color: C(0x889098), roughness: 0.38, metalness: 0.78, envMapIntensity: 1.25 });
    const postMat = std({ color: C(0x52575e), roughness: 0.52, metalness: 0.72, envMapIntensity: 0.9 });
    const kerbMat = std({ color: C(0x74736c), roughness: 0.88, metalness: 0.04 });
    const rockMat = std({ map: schistTex(), color: C(0x9a9c94), roughness: 0.94, metalness: 0.02, envMapIntensity: 0.45 });
    const pineBarkMat = std({ map: pineBarkTex(), roughness: 0.95, metalness: 0.0 });
    const birchBarkMat = std({ map: birchBarkTex(), roughness: 0.84, metalness: 0.0 });
    const spruceLeafMat = std({ map: foliageTex('pine'), alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.86, envMapIntensity: 0.42 });
    const birchLeafMat = std({ map: foliageTex('birch'), alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.82, envMapIntensity: 0.48 });
    const broadleafMat = std({ map: foliageTex('oak'), alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.84, envMapIntensity: 0.44 });
    const refWhiteMat = basic({ color: new THREE.Color(2.2, 2.25, 2.4) });
    const refRedMat = basic({ color: new THREE.Color(2.8, 0.25, 0.16) });
    const chevMat = basic({ map: chevronTex(), side: THREE.DoubleSide });
    const warmLampMat = basic({ color: new THREE.Color(3.6, 2.2, 0.95) });
    const shaftMat = sunShaftMat([255, 212, 134], 0.115);

    const box = new THREE.BoxGeometry(1, 1, 1);
    const segLen = 3.6;
    b.def('ps_rail', wBeamGeo(segLen + 0.18), steelMat, { recv: true });
    b.def('ps_post', new THREE.BoxGeometry(0.11, 0.82, 0.14), postMat, { recv: true });
    b.def('ps_kerb', box, kerbMat, { recv: true });
    b.def('ps_refW', new THREE.BoxGeometry(0.08, 0.16, 0.045), refWhiteMat);
    b.def('ps_refR', new THREE.BoxGeometry(0.08, 0.16, 0.045), refRedMat);
    b.def('ps_chevPole', new THREE.CylinderGeometry(0.045, 0.055, 2.0, 8), postMat);
    b.def('ps_chev', new THREE.PlaneGeometry(1.4, 1.4), chevMat);
    b.def('ps_rock', new THREE.IcosahedronGeometry(1, 1).scale(1.25, 0.85, 1.05), rockMat, { recv: true });
    b.def('ps_cliff', new THREE.BoxGeometry(1, 1, 1), rockMat.clone(), { recv: true });
    b.def('ps_pineTrunk', new THREE.CylinderGeometry(0.14, 0.34, 14, 8), pineBarkMat, { recv: true });
    b.def('ps_pineCrown', makeSpruceCanopy(), spruceLeafMat, { recv: true });
    b.def('ps_birchTrunk', new THREE.CylinderGeometry(0.11, 0.22, 13, 8), birchBarkMat, { recv: true });
    b.def('ps_birchCrown', makeLeafCardCluster(14, 3.1, 10.6, 4.8, 701), birchLeafMat, { recv: true });
    b.def('ps_oakTrunk', new THREE.CylinderGeometry(0.24, 0.44, 10.5, 8), pineBarkMat, { recv: true });
    b.def('ps_oakCrown', makeLeafCardCluster(16, 4.6, 9.8, 4.6, 702), broadleafMat, { recv: true });
    b.def('ps_shrub', makeLeafCardCluster(7, 1.85, 0.85, 1.25, 703), broadleafMat, { recv: true });
    b.def('ps_fern', makeLeafCardCluster(5, 1.25, 0.32, 0.55, 704), spruceLeafMat, { recv: true });
    b.def('ps_galArch', box, kerbMat, { recv: true });
    b.def('ps_galLamp', box, warmLampMat);
    b.def('ps_shaft', new THREE.PlaneGeometry(18, 46), shaftMat, { order: 8, fx: true });

    // ---- Build continuous guardrails, kerbs, reflectors & curve chevrons ----
    const railLat = ROAD_HALF + 0.48;
    for (let s = 0; s < W.L; s += segLen) {
      for (const side of [-1, 1]) {
        const q = posAt(s, side * railLat);
        const a = Math.atan2(q.tx, q.tz);
        // kerb runs flush even across rock galleries
        const qk = posAt(s, side * (ROAD_HALF + 0.32));
        b.put(s, 'ps_kerb', qk.x, 0.085, qk.z, a, 0.42, 0.17, segLen + 0.16);
        if (inGallery(s) && side === 1) continue;
        // W-beam steel rail (face inward toward road)
        b.put(s, 'ps_rail', q.x, 0.63, q.z, a + (side > 0 ? Math.PI : 0), 1, 1, 1);
        b.put(s, 'ps_post', q.x + side * 0.06 * q.tz, 0.36, q.z - side * 0.06 * q.tx, a, 1, 1, 1);
        // signature Strada delineator reflectors: white left, red right
        const refKey = side > 0 ? 'ps_refR' : 'ps_refW';
        if (Math.floor(s / segLen) % 2 === 0) {
          b.put(s, refKey, q.x, 0.86, q.z, a, 1, 1, 1);
        }
      }
      // collision guardrails just behind the W-beam
      if (Math.floor(s / segLen) % 2 === 0) {
        for (const side of [-1, 1]) {
          const qc = posAt(s, side * (ROAD_HALF + 0.88));
          colliderAdd({ kind: 'circle', x: qc.x, z: qc.z, r: 0.72 });
        }
      }
    }

    // ---- Automatic curve warning chevron boards on outer bends ----
    for (let s = 24; s < W.L - 24; s += 17) {
      const k = roadCurvature(s);
      if (Math.abs(k) > 0.011) {
        const outSide = k > 0 ? -1 : 1;
        const q = posAt(s, outSide * (ROAD_HALF + 1.15));
        const a = Math.atan2(-q.tx, -q.tz);
        b.put(s, 'ps_chevPole', q.x, 1.15, q.z, a, 1.3, 1.15, 1.3);
        b.put(s, 'ps_chev', q.x - q.tx * 0.09, 2.25, q.z - q.tz * 0.09, a + (k > 0 ? Math.PI : 0), 1, 1, 1);
      }
    }

    // ---- Stone rock-shelter galleries (Passo Sera / Val di Rocca vibe) ----
    for (const [s0, s1] of GALLERY_SPANS) {
      for (let s = s0; s <= s1; s += 9.5) {
        const q = posAt(s, 0), a = Math.atan2(q.tx, q.tz);
        const right = posAt(s, ROAD_HALF + 1.35);
        const left = posAt(s, -(ROAD_HALF + 1.15));
        // thick uphill retaining wall
        b.put(s, 'ps_cliff', right.x + right.tz * 1.4, 4.0, right.z - right.tx * 1.4, a, 2.8, 8.6, 9.8);
        // open arched downhill concrete/stone pillars letting golden mist stream through
        b.put(s, 'ps_galArch', left.x, 3.6, left.z, a, 0.95, 7.2, 1.1);
        // overhead roof slab + rib beam
        b.put(s, 'ps_galArch', q.x, 7.05, q.z, a, ROAD_HALF * 2 + 4.4, 0.85, 9.8);
        b.put(s, 'ps_galArch', q.x, 6.45, q.z, a, ROAD_HALF * 2 + 3.2, 0.65, 0.85);
        // warm amber gallery ceiling lamp
        b.put(s, 'ps_galLamp', q.x, 6.42, q.z, a, 1.35, 0.14, 0.42);
      }
    }

    // ---- Gallery mouths: a stone arch at each end, a rock mound overhead and lamps down the inside wall ----
    const portalTex = rockMat.map.clone(); portalTex.needsUpdate = true; portalTex.repeat.set(0.16, 0.16);
    const portalMat = std({ map: portalTex, color: C(0xc9c3b4), roughness: 0.93 });
    const trimMat = std({ color: C(0x9a937f), roughness: 0.86, flatShading: true });
    const face = new THREE.Shape([[-12.6, 0], [-12.6, 9.4], [-8, 11], [0, 11.6], [8, 11], [12.6, 9.4], [12.6, 0]].map(p => new THREE.Vector2(...p)));
    const mouth = new THREE.Path(); mouth.moveTo(-8.9, 0); mouth.lineTo(-8.9, 4.3); mouth.absellipse(0, 4.3, 8.9, 2.5, Math.PI, 0, true); mouth.lineTo(8.9, 0); face.holes.push(mouth);
    const portalGeo = new THREE.ExtrudeGeometry(face, { depth: 1.5, bevelEnabled: false, curveSegments: 20 }); portalGeo.translate(0, 0, -0.75);
    const stoneTint = [0x8c8e86, 0x767a72, 0x9e9c90].map(C), rr = localRand(8181);
    for (const [s0, s1] of GALLERY_SPANS) {
      for (const s of [s0 - 5, s1 + 5]) {
        const q = posAt(s, 0), yaw = Math.atan2(q.tx, q.tz);
        const portal = new THREE.Mesh(portalGeo, portalMat); portal.position.set(q.x, 0, q.z); portal.rotation.y = yaw; portal.receiveShadow = portal.castShadow = true; scene.add(portal);
        for (let k = 0; k <= 12; k++) { // dressed stones round the arch
          const t = Math.PI * k / 12, stone = new THREE.Mesh(box, trimMat);
          const x = Math.cos(t) * 9.35, y = 4.3 + Math.sin(t) * 2.95;
          stone.position.set(q.x + x * q.tz, y, q.z - x * q.tx); stone.rotation.set(0, yaw, Math.atan2(Math.sin(t) * 9.35, Math.cos(t) * 2.95) - Math.PI / 2, 'YXZ'); stone.scale.set(k === 6 ? 1.5 : 2.2, k === 6 ? 1.4 : 0.8, 1.85);
          scene.add(stone);
        }
      }
      for (let s = s0 - 3; s <= s1 + 3; s += 5) { // the mountain carrying on over the roof
        for (const lat of [-6, 0, 6, 11]) {
          const q = posAt(s + rr() * 3, lat + (rr() - 0.5) * 2), h = 1 + rr() * 1.4 + (lat > 5 ? 1.4 : 0);
          b.put(s, 'ps_rock', q.x, 8.1 + h * 0.25, q.z, rr() * TAU, 2.6 + rr() * 1.8, h, 2.6 + rr() * 1.8, stoneTint[(rr() * 3) | 0]);
        }
      }
      for (let s = s0 + 4; s <= s1; s += 9.5) {
        const q = posAt(s, ROAD_HALF + 1.25), a = Math.atan2(q.tx, q.tz);
        b.put(s, 'ps_galLamp', q.x, 3.1, q.z, a, 0.12, 0.22, 1.5);
      }
    }

    // ---- Village name boards on the run in ----
    const board = (top, name) => mkCanvas(512, 192, (x, w, h) => {
      x.fillStyle = '#f1efe6'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#17191a'; x.lineWidth = 10; x.strokeRect(9, 9, w - 18, h - 18);
      x.fillStyle = '#17191a'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '600 34px system-ui,sans-serif'; x.fillText(top, w / 2, 48);
      x.font = '900 76px system-ui,sans-serif'; x.fillText(name, w / 2, 122);
    });
    for (const [s, top, name] of [[1290, 'COMUNE DI SERA', 'LAGO ALTO'], [4170, 'COMUNE DI SERA', 'BORGO PIANO'], [930, 'BELVEDERE  400 m', 'LAGO ALTO'], [3720, 'BELVEDERE  500 m', 'BORGO PIANO']]) {
      const q = posAt(s, -(ROAD_HALF + 1.5)), yaw = Math.atan2(-q.tx, -q.tz);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.35), std({ map: board(top, name), roughness: 0.6, emissive: 0x222222 }));
      sign.position.set(q.x, 2.35, q.z); sign.rotation.y = yaw; scene.add(sign);
      for (const d of [-1.3, 1.3]) { const post = new THREE.Mesh(box, postMat); post.scale.set(0.12, 1.75, 0.12); post.position.set(q.x + d * q.tz, 0.85, q.z - d * q.tx); scene.add(post); }
    }

    // the same boards struck through as the houses end
    for (const [s, name] of [[1790, 'LAGO ALTO'], [4670, 'BORGO PIANO']]) {
      const q = posAt(s, -(ROAD_HALF + 1.5));
      const map = mkCanvas(512, 192, (x, w, h) => {
        x.fillStyle = '#f1efe6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#17191a'; x.lineWidth = 10; x.strokeRect(9, 9, w - 18, h - 18);
        x.fillStyle = '#17191a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 76px system-ui,sans-serif'; x.fillText(name, w / 2, h / 2);
        x.strokeStyle = '#c1261d'; x.lineWidth = 20; x.beginPath(); x.moveTo(30, h - 28); x.lineTo(w - 30, 28); x.stroke();
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.35), std({ map, roughness: 0.6, emissive: 0x222222 }));
      sign.position.set(q.x, 2.35, q.z); sign.rotation.y = Math.atan2(-q.tx, -q.tz); scene.add(sign);
      for (const d of [-1.3, 1.3]) { const post = new THREE.Mesh(box, postMat); post.scale.set(0.12, 1.75, 0.12); post.position.set(q.x + d * q.tz, 0.85, q.z - d * q.tx); scene.add(post); }
    }

    // ---- Dense alpine forest, silver birches, mossy embankments & undergrowth ----
    const spruceTint = [0x9eb092, 0x8ea486, 0xb0bd9c, 0x84987e].map(C);
    const birchTint = [0xd6d89e, 0xc2cf8f, 0xe2db98, 0xb8c888].map(C);
    const oakTint = [0xb5ba84, 0x9fb078, 0xc6be80, 0x8ea26c].map(C);
    const rockTint = [0x8c8e86, 0x767a72, 0x9e9c90, 0x686e64].map(C);

    for (let s = 0; s < W.L; s += 5.2) {
      for (const side of [-1, 1]) {
        const gallery = inGallery(s);
        // right side generally rises into a mossy cliff/embankment; left side mixes forest & scenic drop-offs
        const openVista = side === -1 && LAKES.some(([a, z]) => s > a && s < z);
        const qBase = posAt(s + R(-2, 2), 0);
        const a = Math.atan2(qBase.tx, qBase.tz);

        // dense roadside ferns & leafy undergrowth hugging behind the guardrail
        if (!gallery) {
          for (let f = 0; f < 2; f++) {
            const lf = side * (ROAD_HALF + R(1.35, 4.2));
            const qf = posAt(s + R(-2.2, 2.2), lf);
            const yOff = side === 1 ? R(0.0, 0.7) : R(-0.25, 0.15);
            b.put(s, r() < 0.55 ? 'ps_fern' : 'ps_shrub', qf.x, yOff, qf.z, R(0, TAU), R(0.85, 1.45), R(0.75, 1.35), R(0.85, 1.45), oakTint[(r() * oakTint.length) | 0]);
          }
        }

        // mossy schist boulders right beside the verge
        // nothing bulky in the sightline to a village name board
        const hidesBoard = side === -1 && [930, 1290, 3720, 4170].some(at => s > at - 45 && s < at + 4);
        if (r() < (side === 1 ? 0.62 : 0.34) && !gallery && !hidesBoard) {
          const lb = side * (ROAD_HALF + R(2.1, 7.5));
          const qb = posAt(s + R(-2, 2), lb);
          const sc = R(0.85, 2.8);
          b.put(s, 'ps_rock', qb.x, sc * 0.42 + (side === 1 ? R(0, 0.8) : -0.15), qb.z, R(0, TAU), sc * R(0.9, 1.4), sc * R(0.65, 1.25), sc * R(0.9, 1.35), rockTint[(r() * rockTint.length) | 0]);
        }

        // tall mossy uphill rock bank behind the verge
        if (side === 1 && !gallery && !(s > 3150 && s < 3280) && r() < 0.7) {
          const lc = ROAD_HALF + R(12.5, 20.5);
          const qc = posAt(s, lc);
          const h = R(6, 15.5);
          b.put(s, 'ps_rock', qc.x, h * 0.32, qc.z, a + R(-0.4, 0.4), R(5.5, 11.5), h * 0.72, R(6.0, 12.0), rockTint[(r() * rockTint.length) | 0]);
        }

        if (openVista || (side === 1 && s > 3180 && s < 3270)) continue; // the lakes, and the view of the waterfall

        // 2-3 layered rows of trees (spruce, silver birch, broadleaf oak/beech)
        const rows = side === 1 ? 2 : 3;
        for (let row = 0; row < rows; row++) {
          if (r() < 0.14) continue;
          const dist = ROAD_HALF + 3.4 + row * 7.8 + R(-1.3, 3.2);
          const qt = posAt(s + R(-2.8, 2.8), side * dist);
          const ty = side === 1 ? row * 2.2 + R(-0.3, 0.9) : row * -0.9 + R(-0.4, 0.5);
          const sc = R(0.82, 1.42);
          const roll = r();
          const ry = R(0, TAU);
          if (roll < 0.28) {
            // signature pale silver birch near the road edge
            b.put(s, 'ps_birchTrunk', qt.x, ty + 6.1 * sc, qt.z, ry, sc, sc, sc);
            b.put(s, 'ps_birchCrown', qt.x, ty, qt.z, ry, sc, sc, sc, birchTint[(r() * birchTint.length) | 0]);
          } else if (roll < 0.68) {
            // tall dark European spruce / fir
            b.put(s, 'ps_pineTrunk', qt.x, ty + 6.6 * sc, qt.z, ry, sc, sc, sc);
            b.put(s, 'ps_pineCrown', qt.x, ty, qt.z, ry, sc, sc, sc, spruceTint[(r() * spruceTint.length) | 0]);
          } else {
            // broad canopy alpine oak / beech framing golden light overhead
            b.put(s, 'ps_oakTrunk', qt.x, ty + 4.8 * sc, qt.z, ry, sc, sc, sc);
            b.put(s, 'ps_oakCrown', qt.x, ty, qt.z, ry, sc, sc, sc, oakTint[(r() * oakTint.length) | 0]);
          }
        }
      }

      // ---- Oblique golden-hour sun-shafts cutting through the forest canopy ----
      if (Math.floor(s / 5.2) % 9 === 0 && !inGallery(s)) {
        const qs = posAt(s, R(-3.5, 3.5));
        const tilt = new THREE.Euler(0.28, -0.536 + R(-0.18, 0.18), -0.44 + R(-0.08, 0.08));
        b.put(s, 'ps_shaft', qs.x, 12.5, qs.z, tilt, R(0.95, 1.65), R(0.95, 1.35), 1);
      }
    }

    // ---- Italian mountain pass stone mileposts ----
    for (let km = 1; km <= Math.floor(W.L / 650); km++) {
      const s = km * 650;
      const q = posAt(s, -(ROAD_HALF + 1.15));
      const mat = std({ map: milepostTex(km), roughness: 0.78 });
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.86, 0.24), mat);
      post.position.set(q.x, 0.43, q.z);
      post.rotation.y = Math.atan2(-q.tx, -q.tz);
      scene.add(post);
    }

    // ---- Distant layered Alpine mountain ridges (aretes silhouette band) ----
    const seg = 128, pos = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const th = i / seg * TAU;
      const ridge = 140 + 185 * Math.abs(Math.sin(th * 4.0 + 0.6) * Math.cos(th * 2.5 - 0.3)) + 65 * Math.sin(th * 11.0 + 1.2);
      pos.push(Math.cos(th) * 1800, -18, Math.sin(th) * 1800, Math.cos(th) * 2650, ridge, Math.sin(th) * 2650);
    }
    for (let i = 0; i < seg; i++) {
      const q = i * 2;
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setIndex(idx);
    rg.computeVertexNormals();
    const ridges = new THREE.Mesh(rg, std({ color: C(0x46525c), roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.2 }));
    scene.add(ridges);

    // ---- Forest floor skirt so ground under the trees looks lush mossy earth, not flat tarmac ----
    const groundG = new THREE.RingGeometry(150, 2200, 96);
    groundG.rotateX(-Math.PI / 2);
    const groundM = new THREE.Mesh(groundG, std({ color: C(0x28321e), roughness: 0.98 }));
    groundM.position.y = -0.35;
    scene.add(groundM);
  };

  // ---- Elevate NYC & Miami atmosphere to Passo Sera's cinematic depth (zero file collisions) ----
  if (typeof defineDistrict === 'function') {
    defineDistrict('nyc', api => {
      const mat = sunShaftMat([255, 194, 128], 0.055);
      const geo = new THREE.PlaneGeometry(24, 52);
      const count = Math.floor(api.L / 185);
      const inst = new THREE.InstancedMesh(geo, mat, count);
      const o = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const s = 90 + i * 185;
        const q = posAt(s, (i % 2 ? 1 : -1) * 3.5);
        o.position.set(q.x, 19, q.z);
        o.rotation.set(0.18, Math.atan2(q.tx, q.tz) + 0.45, -0.24);
        o.scale.set(1.15, 1.0, 1);
        o.updateMatrix();
        inst.setMatrixAt(i, o.matrix);
      }
      inst.frustumCulled = false;
      inst.renderOrder = 8;
      api.scene.add(inst);
    });

    defineDistrict('miami', api => {
      const mat = sunShaftMat([255, 146, 178], 0.072);
      const geo = new THREE.PlaneGeometry(28, 56);
      const count = Math.floor(api.L / 165);
      const inst = new THREE.InstancedMesh(geo, mat, count);
      const o = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const s = 75 + i * 165;
        const q = posAt(s, (i % 2 ? 1 : -1) * 4.5);
        o.position.set(q.x, 17.5, q.z);
        o.rotation.set(0.24, 2.75, -0.38);
        o.scale.set(1.25, 1.05, 1);
        o.updateMatrix();
        inst.setMatrixAt(i, o.matrix);
      }
      inst.frustumCulled = false;
      inst.renderOrder = 8;
      api.scene.add(inst);
    });
  }
})();
