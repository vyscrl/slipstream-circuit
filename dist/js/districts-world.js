'use strict';
// ---------- districts: near-future street architecture that gives each world city its own silhouette and colour ----------
// Gates are built once per variant and shared by every copy; only the strings between them follow the road.
// Nothing hangs lower than 7 m over the lanes, and columns stand on the pavement.
(() => {
  const col = (r, g, b) => new THREE.Color(r, g, b);
  const sharedMats = {};
  // painted or metal parts glow a little with their own colour, so they read at dusk without any lamp
  function solidMat(metalness, roughness, self, set) {
    const key = [metalness, roughness, self, set].join();
    if (sharedMats[key]) return sharedMats[key];
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness, envMapIntensity: 1.4, side: THREE.DoubleSide });
    // set: brick, plaster, concrete, stone or metal from wall-maps.js, laid on in world space
    if (set) return (sharedMats[key] = weathered(m, set, { scale: set === 'metal' ? 1.8 : undefined }));
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * ${self.toFixed(3)};`); };
    m.customProgramCacheKey = () => 'district' + self;
    return (sharedMats[key] = m);
  }

  // collects geometry into a solid, a glowing and a see-through bucket: at most three draw calls
  function Kit(metalness, roughness, self, set) {
    const buckets = { solid: [[], []], glow: [[], []], holo: [[], []] };
    const add = (name, geo, color) => { buckets[name][0].push(geo); buckets[name][1].push(color); return geo; };
    const kit = {
      add,
      box(name, color, w, h, d, x, y, z, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); return add(name, g.translate(x, y, z), color); },
      ball(name, color, r, p) { return add(name, new THREE.IcosahedronGeometry(r, 0).translate(p.x, p.y, p.z), color); },
      tube(name, color, pts, radius, segs, sides = 5) { return add(name, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs || pts.length * 3, radius, sides, false), color); },
      beam(name, color, a, b, radius, sides = 4) {
        const d = b.clone().sub(a), g = new THREE.CylinderGeometry(radius, radius, d.length(), sides, 1, true);
        g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())));
        return add(name, g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), color);
      },
      // surface between two point rows of equal length, with proper arc-length UVs for textured cloth/ribbons
      sheet(name, color, a, b, uScale = 0.25) {
        const pos = [], uvs = [];
        let dist = 0;
        for (let i = 0; i + 1 < a.length; i++) {
          const u0 = dist * uScale;
          dist += a[i].distanceTo(a[i + 1]);
          const u1 = dist * uScale;
          for (const [p, u, v] of [[a[i], u0, 0], [b[i], u0, 1], [b[i + 1], u1, 1], [a[i], u0, 0], [b[i + 1], u1, 1], [a[i + 1], u1, 0]]) {
            pos.push(p.x, p.y, p.z); uvs.push(u, v);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.computeVertexNormals();
        return add(name, g, color);
      },
      build() {
        const group = new THREE.Group(), mats = {
          solid: solidMat(metalness, roughness, self, set),
          glow: sharedMats.glow || (sharedMats.glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })),
          holo: sharedMats.holo || (sharedMats.holo = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })),
        };
        for (const name in buckets) {
          const [list, colors] = buckets[name];
          if (!list.length) continue;
          const geo = mergeGeos(list, colors); geo.computeBoundingSphere();
          const mesh = new THREE.Mesh(geo, mats[name]);
          if (name === 'solid') mesh.castShadow = mesh.receiveShadow = true;
          group.add(mesh);
        }
        return group;
      },
    };
    return kit;
  }

  // road-relative point in world space
  const at = (s, lat, y) => { const q = posAt(s, lat); return V3(q.x, y, q.z); };

  // bridges, the neighbourhood guide signs and road-spanning landmarks keep their space
  function blocked(s, half) {
    if (goldenGate(s, 40 + half)) return true;
    if (CITY().zones.some(z => Math.abs(wrapS(s - z[0] * W.L)) < 16 + half)) return true;
    // the guide sign stands just past each zone start (cities.js streetSigns): nothing overhead in front of it or close behind
    if (CITY().zones.some(z => { const d = wrapS(s - (z[0] * W.L + (z[0] ? 8 : 90))); return d > -55 - half && d < 30 + half; })) return true;
    return W.map.city === 'paris' && Math.abs(wrapS(s - 0.07 * W.L)) < 55 + half;
  }

  // evenly spaced stations round the lap, so the last gap matches the others
  function stations(first, spacing) {
    const n = Math.max(1, Math.round(W.L / spacing)), step = W.L / n;
    return Array.from({ length: n }, (_, i) => ({ s: first + i * step, i, step }));
  }

  // copies of a ready-made gate, turned to face along the road; local x is the lateral offset
  function place(api, proto, s, feet, z = [0], r = 0.45) {
    const q = posAt(s, 0), g = proto.clone();
    g.position.set(q.x, 0, q.z); g.rotation.y = Math.atan2(q.tx, q.tz);
    api.add(g, s);
    for (const x of feet) for (const dz of z) { const p = posAt(s + dz, x); colliderAdd({ kind: 'circle', x: p.x, z: p.z, r }); }
    return g;
  }

  // a sagging line from a to b
  const swag = (a, b, sag, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = a.clone().lerp(b, t); p.y -= 4 * sag * t * (1 - t); return p; });
  // points that follow the road from s0 to s1; lat and y may vary with 0..1
  const along = (s0, s1, lat, y, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return at(lerp(s0, s1, t), lat(t), y(t)); });
  // slow breathing of all neon
  const breathe = api => api.tick((dt, time) => { if (sharedMats.glow) sharedMats.glow.color.setScalar(0.9 + 0.1 * Math.sin(time * 1.7)); });

  // ---------- San Francisco: trolley-bus poles, span wires and the twin contact wires that follow the street ----------
  defineDistrict('sf', api => {
    const paint = C(0x3d5248), collar = C(0x26302c), wire = C(0x1a1c1e);
    const pole = (() => {
      const k = Kit(0.6, 0.55, 0.06, 'metal');
      for (const side of [-1, 1]) {
        const x = side * 12.6;
        k.add('solid', new THREE.CylinderGeometry(0.09, 0.15, 8.6, 10).translate(x, 4.3, 0), paint);
        k.add('solid', new THREE.CylinderGeometry(0.24, 0.3, 0.9, 10).translate(x, 0.45, 0), collar);
        for (const y of [0.95, 6.9, 8.6]) k.add('solid', new THREE.CylinderGeometry(0.17, 0.17, 0.14, 10).translate(x, y, 0), collar);
        k.ball('solid', collar, 0.16, V3(x, 8.8, 0));
        k.beam('solid', wire, V3(x, 8.5, 0), V3(side * 8, 7.05, 0), 0.015, 3);
      }
      k.beam('solid', wire, V3(-12.6, 7.1, 0), V3(12.6, 7.1, 0), 0.025, 3);
      return k.build();
    })();
    for (const { s, step } of stations(78, 40)) {
      if (!blocked(s, 1)) place(api, pole, s, [-12.6, 12.6], [0], 0.24);
      if (blocked(s + step / 2, step / 2)) continue;
      const k = Kit(0.6, 0.55, 0.06, 'metal');
      for (const lat of [-5.6, -5.0, 5.0, 5.6]) k.tube('solid', wire, along(s, s + step, () => lat, () => 7.05, 4), 0.014, 4, 3);
      api.add(k.build(), s + step / 2);
    }
  });

  // ---------- Rio: refined brass-and-silk Carnival arches, short woven bunting swags and pennant lines ----------
  defineDistrict('rio', api => {
    const brass = col(0.95, 0.72, 0.24), warmGold = col(1.15, 0.85, 0.28), emerald = col(0.08, 0.56, 0.28), teal = col(0.08, 0.52, 0.62), crimson = col(0.82, 0.16, 0.26), amber = col(0.96, 0.52, 0.12);
    const bronze = C(0x4b3b24), darkSteel = C(0x23262b);
    // Real woven silk bunting texture with emerald-and-gold brocade trim (loaded from adboards.js with crisp fallback)
    const makeWeaveFallback = (baseHex, trimHex) => canvasTex(256, 128, (x, w, h) => {
      x.fillStyle = baseHex; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < w; i += 4) for (let j = (i % 8 ? 0 : 2); j < h; j += 4) x.fillRect(i, j, 2, 2);
      x.fillStyle = trimHex; x.fillRect(0, 0, w, 12); x.fillRect(0, h - 12, w, 12);
      x.fillStyle = 'rgba(255,230,150,0.45)'; for (let i = 0; i < w; i += 16) { x.fillRect(i + 4, 4, 8, 4); x.fillRect(i + 4, h - 8, 8, 4); }
    }, { repeat: true, aniso: 8 });
    const swayUniform = { value: 0 };
    const ribbonMat = (baseHex, trimHex, tintHex) => {
      const m = new THREE.MeshStandardMaterial({
        map: makeWeaveFallback(baseHex, trimHex), color: C(tintHex),
        roughness: 0.88, metalness: 0, envMapIntensity: 0.3, side: THREE.DoubleSide,
      });
      m.onBeforeCompile = sh => {
        sh.uniforms.uSway = swayUniform;
        sh.vertexShader = 'uniform float uSway;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float flutter = sin(uSway * 2.1 + position.x * 0.45 + position.z * 0.35) * 0.09 + sin(uSway * 3.7 + position.x * 0.9) * 0.035;
  transformed.y += flutter * sin(clamp(uv.y, 0.0, 1.0) * 3.14159);
  transformed.z += flutter * 0.65;`);
      };
      m.customProgramCacheKey = () => 'rioSilk';
      return m;
    };
    const matGoldSilk = ribbonMat('#c48c20', '#1c5a3c', 0xffffff);
    const matEmeraldSilk = ribbonMat('#1d6e42', '#d4a63a', 0x67b87e);
    if (typeof loadAdBoards === 'function') {
      loadAdBoards(data => {
        if (!data || !data.ribbon) return;
        const img = new Image();
        img.onload = () => {
          const setup = (mat, tint) => {
            const t = new THREE.Texture(img); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
            t.anisotropy = 8; t.encoding = THREE.sRGBEncoding; t.needsUpdate = true;
            mat.map = t; mat.color.setHex(tint); mat.needsUpdate = true;
          };
          setup(matGoldSilk, 0xfff5e0);
          setup(matEmeraldSilk, 0x4ca66f);
        };
        img.src = data.ribbon;
      });
    }
    const buildSwag = (aPts, bPts, mat, uScale = 0.28) => {
      const pos = [], uvs = [];
      let dist = 0;
      for (let i = 0; i + 1 < aPts.length; i++) {
        const u0 = dist * uScale;
        dist += aPts[i].distanceTo(aPts[i + 1]);
        const u1 = dist * uScale;
        for (const [p, u, v] of [[aPts[i], u0, 0], [bPts[i], u0, 1], [bPts[i + 1], u1, 1], [aPts[i], u0, 0], [bPts[i + 1], u1, 1], [aPts[i + 1], u1, 0]]) {
          pos.push(p.x, p.y, p.z); uvs.push(u, v);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.computeVertexNormals();
      return new THREE.Mesh(g, mat);
    };

    const gate = hues => {
      const k = Kit(0.62, 0.36, 0.14), R = 12.6;
      const arc = (r, z, n = 44) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return V3(Math.cos(a) * r, Math.sin(a) * r, z); });
      k.tube('solid', bronze, arc(R, 0), 0.46, 84, 8);
      k.tube('solid', C(0xc4952c), arc(R - 0.58, 0.22), 0.1, 70);
      k.tube('solid', C(0xc4952c), arc(R - 0.58, -0.22), 0.1, 70);
      // Warm architectural string bulbs tucked inside the arch soffit
      for (let i = 2; i < 42; i += 4) { const a = Math.PI * i / 44; k.ball('glow', warmGold, 0.16, V3(Math.cos(a) * (R - 0.72), Math.sin(a) * (R - 0.72), 0)); }
      const feather = (a, from, len, wide, color, z) => {
        const u = V3(Math.cos(a), Math.sin(a), 0), v = V3(-u.y, u.x, 0), L = [], M = [], Rr = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8, p = u.clone().multiplyScalar(from + len * t).add(V3(0, 0, z)), w = wide * Math.pow(Math.sin(Math.PI * Math.min(0.97, t * 0.62 + 0.32)), 0.8);
          L.push(p.clone().addScaledVector(v, w)); Rr.push(p.clone().addScaledVector(v, -w)); M.push(p.clone().setZ(z + 0.22));
        }
        k.sheet('solid', color.clone().multiplyScalar(0.5), L, M, 0.35);
        k.sheet('solid', color.clone().multiplyScalar(0.72), M, Rr, 0.35);
        k.tube('solid', C(0xc99c38), M, 0.045, 8, 3);
      };
      for (let j = 0; j <= 12; j++) feather(Math.PI * (0.2 + 0.6 * j / 12), R - 0.35, 3.8 + 2.4 * Math.sin(Math.PI * j / 12), 1.15, hues[j % hues.length], -0.25 - (j % 2) * 0.03);
      for (const x of [-12.6, 12.6]) {
        k.box('solid', darkSteel, 0.9, 1.8, 0.9, x, 0.9, 0);
        k.add('solid', new THREE.TorusGeometry(0.62, 0.08, 4, 16).rotateX(Math.PI / 2).translate(x, 2.2, 0), bronze);
      }
      return k.build();
    };
    const gates = [gate([emerald, brass, teal, brass]), gate([crimson, amber, brass, teal])];
    for (const { s, i, step } of stations(82, 104)) {
      if (i % 4 === 0 && !blocked(s, 3)) place(api, gates[i / 4 & 1], s, [-12.6, 12.6]);
      if (blocked(s + step / 2, step / 2 - 14)) continue;
      if (s > W.L * 0.15) continue; // the Carnival stretch: open sky over the rest of the lap
      const k = Kit(0.55, 0.42, 0.08);
      const swags = new THREE.Group();
      // Short, realistic woven Carnival silk banner swags (ONLY 22m wide across the street — open sky between stations!)
      const flagHues = [emerald, brass, teal, crimson, amber];
      for (const [f, flip, mat] of [[0.34, 1, matGoldSilk], [0.66, -1, matEmeraldSilk]]) {
        const sc = s + step * f;
        // Catenary silk banner across the road, gentle natural twist & width (1.05m tall cloth banner)
        const n = 22, topPts = [], botPts = [];
        for (let j = 0; j <= n; j++) {
          const t = j / n, lat = lerp(-12.4, 12.4, t), sag = 1.9 * 4 * t * (1 - t);
          const ds = Math.sin(t * Math.PI) * 1.15 * flip;
          const yTop = 11.4 - sag;
          const pTop = at(sc + ds, lat, yTop);
          const pBot = at(sc + ds * 0.92, lat, yTop - 0.95 - 0.25 * Math.sin(t * Math.PI));
          topPts.push(pTop); botPts.push(pBot);
        }
        swags.add(buildSwag(topPts, botPts, mat, 0.28));
        // Thin dark steel suspension wire + dark bronze masts at pavement edges (not bright yellow poles!)
        k.tube('solid', darkSteel, topPts, 0.025, n, 3);
        for (const x of [-12.4, 12.4]) {
          k.beam('solid', bronze, at(sc, x, 0), at(sc, x, 11.8), 0.09, 6);
          k.ball('solid', C(0xd0a238), 0.16, at(sc, x, 11.95));
        }
        // small matte pennants on one cable a station
        if (flip < 0) continue;
        const line = swag(at(sc + 0.6, -12.4, 9.8), at(sc + 0.6, 12.4, 9.8), 1.25, 20);
        k.tube('solid', darkSteel, line, 0.02, 20, 3);
        for (let j = 1; j < 20; j++) {
          const a = line[j], b = line[j].clone().lerp(line[j + 1], 0.78), tip = a.clone().lerp(b, 0.5).add(V3(0, -0.45, 0));
          k.sheet('solid', flagHues[(j + i) % 5].clone().multiplyScalar(0.65), [a, tip], [b, tip], 0.5);
        }
      }
      swags.add(k.build());
      api.add(swags, s + step / 2);
    }
    api.tick((dt, time) => { swayUniform.value = time; });
    breathe(api);
  });

  // ---------- Miami: slender deco lamp pylons, fluted stucco with a neon reed up each face ----------
  defineDistrict('miami', api => {
    const pink = col(2.2, 0.22, 0.95), teal = col(0.1, 1.9, 1.65), cream = C(0xe8dccb), trim = C(0xb9aa9a);
    const pylon = (tone, hue) => {
      const k = Kit(0.05, 0.7, 0.04, 'plaster');
      for (const side of [-1, 1]) {
        const x = side * 12.65;
        k.box('solid', trim, 1.0, 0.5, 1.0, x, 0.25, 0); k.box('solid', cream, 0.72, 0.6, 0.72, x, 0.8, 0);
        // three setbacks, each with raised flutes
        let y = 1.1;
        for (const [w, h] of [[0.5, 3.6], [0.38, 2.0], [0.26, 1.3]]) {
          k.box('solid', tone, w, h, w, x, y + h / 2, 0);
          for (const u of [-1, 1]) for (const v of [-1, 1]) k.box('solid', cream, 0.07, h + 0.18, 0.07, x + u * w / 2, y + h / 2, v * w / 2);
          for (const v of [-1, 1]) k.box('glow', hue, 0.04, h - 0.5, 0.03, x, y + h / 2, v * (w / 2 + 0.03));
          y += h; k.box('solid', cream, w + 0.22, 0.1, w + 0.22, x, y + 0.05, 0); y += 0.1;
        }
        k.add('solid', new THREE.CylinderGeometry(0.05, 0.07, 0.6, 8).translate(x, y + 0.3, 0), trim);
        k.add('glow', new THREE.SphereGeometry(0.22, 12, 8).translate(x, y + 0.75, 0), col(1.9, 1.4, 1.1));
        k.add('solid', new THREE.TorusGeometry(0.36, 0.025, 5, 20).rotateX(Math.PI / 2).translate(x, y + 0.75, 0), trim);
      }
      return k.build();
    };
    const pylons = [pylon(C(0xd9a0ac), pink), pylon(C(0x8fc4ba), teal)];
    for (const { s, i } of stations(80, 54)) if (!blocked(s, 2)) place(api, pylons[i % 2], s, [-12.65, 12.65], [0], 0.55);
    breathe(api);
  });

  // ---------- London: brick-pier railway bridges with riveted plate girders, their shadows crossing the road ----------
  defineDistrict('london', api => {
    const brick = C(0x9a5440), stone = C(0xcdc0a6), steel = C(0x3e6e5e), edge = C(0xd6ccb0), dark = C(0x203a32), lamp = col(2.2, 1.7, 1.0);
    const bridge = (() => {
      const piers = Kit(0.0, 0.9, 0, 'brick'), dressed = Kit(0.02, 0.8, 0, 'stone'), iron = Kit(0.55, 0.48, 0.05, 'metal');
      for (const side of [-1, 1]) {
        const x = side * 12.9;
        piers.box('solid', brick, 1.9, 7.0, 5.6, x, 3.5, 0);
        dressed.box('solid', stone, 2.2, 0.7, 5.9, x, 0.35, 0); dressed.box('solid', stone, 2.25, 0.45, 5.95, x, 7.2, 0);
        for (let y = 1.1; y < 6.6; y += 0.62) for (const z of [-2.75, 2.75]) dressed.box('solid', stone, (y / 0.62 | 0) % 2 ? 0.5 : 0.34, 0.3, 0.18, x - side * 0.8, y, z);
        for (const z of [-2.5, 2.5]) piers.box('solid', brick, 1.5, 2.6, 0.9, x, 9.9, z);
        for (const z of [-2.5, 2.5]) dressed.box('solid', stone, 1.75, 0.3, 1.1, x, 11.35, z);
      }
      // two deep girders: web, flanges, stiffeners and rows of rivet heads
      for (const z of [-2.5, 2.5]) {
        const out = Math.sign(z);
        iron.box('solid', steel, 24.4, 1.7, 0.16, 0, 8.4, z);
        for (const y of [7.52, 9.28]) iron.box('solid', edge, 24.4, 0.14, 0.62, 0, y, z);
        // cast parapet: posts and a handrail above the girder, and a black and yellow clearance board below it
        iron.box('solid', edge, 24.4, 0.09, 0.12, 0, 10.15, z);
        for (let x = -12; x <= 12; x += 0.75) iron.box('solid', dark, 0.07, 0.8, 0.07, x, 9.75, z);
        for (let x = -5.6, i = 0; x <= 5.6; x += 0.7, i++) iron.box('solid', i % 2 ? C(0x141414) : C(0xe0b020), 0.7, 0.3, 0.05, x, 7.7, z + out * 0.34);
        for (let x = -12; x <= 12; x += 1.5) {
          iron.box('solid', steel, 0.12, 1.66, 0.12, x, 8.4, z + out * 0.13);
          for (const y of [7.75, 8.05, 8.75, 9.05]) iron.add('solid', new THREE.OctahedronGeometry(0.045).translate(x + 0.17, y, z + out * 0.09), dark);
        }
        for (let x = -11.9; x < 12; x += 0.4) for (const y of [7.62, 9.18]) iron.add('solid', new THREE.OctahedronGeometry(0.04).translate(x, y, z + out * 0.09), dark);
      }
      // the deck underneath: cross girders and rail bearers
      for (let x = -11.25; x <= 11.3; x += 2.5) iron.box('solid', dark, 0.3, 0.42, 4.9, x, 7.86, 0);
      for (const z of [-0.9, 0.9]) iron.box('solid', dark, 24.4, 0.2, 0.26, 0, 8.15, z);
      iron.box('solid', dark, 24.4, 0.08, 4.9, 0, 8.31, 0);
      for (const x of [-7.5, 0, 7.5]) iron.box('glow', lamp, 0.7, 0.06, 0.3, x, 7.6, 0);
      for (const side of [-1, 1]) for (const z of [-2.65, 2.65]) iron.box('glow', col(2.0, 0.1, 0.1), 0.14, 0.14, 0.06, side * 10.6, 7.52, z);
      const g = piers.build(); g.add(dressed.build(), iron.build()); return g;
    })();
    for (const { s, i } of stations(96, 104)) if (i % 4 === 0 && !blocked(s, 6)) place(api, bridge, s, [-12.9, 12.9], [-2, 0, 2], 0.9);
  });

  // ---------- Paris: tall pointed iron arches traced in warm light, with garlands strung between them ----------
  defineDistrict('paris', api => {
    const iron = C(0x8a6a45), champagne = col(2.2, 1.4, 0.55), bulb = col(2.6, 1.75, 0.8), blue = col(0.2, 0.45, 2.0);
    const arch = grand => {
      const k = Kit(0.85, 0.34, 0.14), H = grand ? 31 : 25;
      const curve = (w, h, z) => Array.from({ length: 41 }, (_, i) => { const u = i / 20 - 1, x = w * Math.sin(u * Math.PI / 2); return V3(x, h * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x / w), 1.45))), z); });
      const outer = curve(13.1, H, 0), inner = curve(11.6, H - 2.6, 0);
      for (const z of [-0.6, 0.6]) {
        const o = outer.map(p => p.clone().setZ(z)), n = inner.map(p => p.clone().setZ(z));
        k.tube('solid', iron, o, 0.42, 80, 6); k.tube('solid', iron, n, 0.34, 80, 6);
        for (let i = 0; i < 40; i++) { k.beam('solid', iron, o[i], n[i], 0.15); k.beam('solid', iron, n[i], o[i + 1], 0.12); }
        k.tube('glow', champagne, n.map(p => p.clone().setZ(z * 1.6)), 0.17, 80, 4);
        for (let i = 1; i < 40; i++) k.ball('glow', bulb, 0.13, o[i].clone().setZ(z * 1.75));
      }
      for (let i = 2; i < 40; i += 3) k.beam('solid', iron, outer[i].clone().setZ(-0.6), outer[i].clone().setZ(0.6), 0.09);
      // lantern hanging from the crown
      const y = H - 5.2;
      k.beam('solid', iron, V3(0, H - 2.6, 0), V3(0, y + 1.4, 0), 0.08);
      k.add('glow', new THREE.OctahedronGeometry(1.25, 0).scale(1, 1.5, 1).translate(0, y, 0), grand ? blue : champagne);
      k.add('glow', new THREE.TorusGeometry(2, 0.09, 4, 32).rotateX(Math.PI / 2).translate(0, y, 0), bulb);
      k.beam('solid', iron, V3(0, H - 0.2, 0), V3(0, H + 5, 0), 0.16, 6); k.ball('glow', grand ? blue : bulb, 0.45, V3(0, H + 5.2, 0));
      return k.build();
    };
    const gates = [arch(false), arch(true)];
    for (const { s, i, step } of stations(70, 88)) {
      if (i % 4 === 1 && !blocked(s, 3)) place(api, gates[i % 8 === 1 ? 1 : 0], s, [-12.5, 12.5]);
      if (blocked(s + step / 2, step / 2 - 10)) continue;
      const k = Kit(0.85, 0.34, 0.14);
      const string = (a, b, sag, n) => {
        const pts = swag(a, b, sag, n); k.tube('solid', C(0x141414), pts, 0.03, n, 3);
        for (let j = 1; j < n; j++) k.ball('glow', bulb, 0.09, pts[j].clone().add(V3(0, -0.07, 0)));
      };
      for (const side of [-1, 1]) for (let j = 0; j < 3; j++) string(at(s + step * j / 3, side * 12.4, 11.5), at(s + step * (j + 1) / 3, side * 12.4, 11.5), 2.2, 12);
      string(at(s + 1, -10.6, 13.5), at(s + step - 1, 10.6, 13.5), 4, 34); string(at(s + 1, 10.6, 13.5), at(s + step - 1, -10.6, 13.5), 4, 34);
      api.add(k.build(), s + step / 2);
    }
    breathe(api);
  });

  // ---------- Dubai: enclosed, air-conditioned footbridges like the ones over Sheikh Zayed Road ----------
  defineDistrict('dubai', api => {
    const stone = C(0xd8c7a4), bronze = C(0x8a6a3c), glass = C(0x1b3038), warm = col(1.5, 1.1, 0.62), dim = col(0.55, 0.4, 0.24);
    const bridge = (() => {
      const piers = Kit(0.02, 0.75, 0.04, 'stone'), frame = Kit(0.8, 0.32, 0.08, 'metal'), panes = Kit(0.9, 0.08, 0.02);
      for (const side of [-1, 1]) {
        const x = side * 13.1;
        piers.box('solid', stone, 2.4, 11.4, 3.6, x, 5.7, 0); piers.box('solid', stone, 2.8, 0.6, 4.0, x, 0.3, 0);
        piers.box('solid', stone, 2.7, 0.35, 3.9, x, 11.55, 0);
        for (const y of [1.6, 3.2, 4.8]) piers.box('solid', stone, 2.5, 0.14, 3.7, x, y, 0);
        for (const z of [-1.82, 1.82]) frame.box('glow', warm, 0.12, 5.4, 0.04, x, 4.2, z);
      }
      frame.box('solid', bronze, 24, 0.55, 3.5, 0, 7.75, 0);                       // floor edge
      frame.box('solid', bronze, 24, 0.22, 3.6, 0, 10.75, 0);
      frame.add('solid', new THREE.CylinderGeometry(1.9, 1.9, 24, 20, 1, true, -0.9, 1.8).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.55, 1).translate(0, 10.2, 0), C(0xc9b48a)); // curved roof
      for (const z of [-1.62, 1.62]) {
        for (let x = -11.25, i = 0; x <= 11.3; x += 1.5, i++) {
          frame.box('solid', bronze, 0.09, 2.75, 0.09, x - 0.75, 9.35, z * 1.03);
          panes.box('solid', glass, 1.42, 1.9, 0.04, x, 9.4, z);
          if (i % 3) panes.box('glow', i % 5 ? dim : warm, 1.3, 0.22, 0.05, x, 10.35, z * 1.01); // ceiling lamps seen through the glass
        }
        frame.box('solid', bronze, 24, 0.07, 0.1, 0, 9.0, z * 1.04);               // handrail
        frame.box('glow', warm, 24, 0.07, 0.04, 0, 7.5, z * 1.09);
      }
      for (let x = -10; x <= 10.1; x += 4) frame.box('solid', C(0x4a4034), 0.28, 0.3, 3.3, x, 7.35, 0);
      const g = piers.build(); g.add(frame.build(), panes.build()); return g;
    })();
    for (const { s, i } of stations(80, 124)) if (i % 3 === 0 && !blocked(s, 6)) place(api, bridge, s, [-13.1, 13.1], [-1.2, 1.2], 1.25);
    breathe(api);
  });

  // Sydney keeps its verandahs, jacarandas and the harbour arch: the sail canopies over the road are gone.
})();

// New York: no gold-lit maglev. Its deck and dashed underside filled the sky between the towers; the builder lives in
// districts-neon.js, so it is switched off from here.
NEON.maglev = (base => (api, o) => { if (api.id !== 'nyc') base(api, o); })(NEON.maglev);

// ---------- imported buildings: no two neighbours alike ----------
// The kit repeats a few dozen models in every city. Each copy already carries its own number (vTag.w), so the one shared
// material gives it a stone cast, coursing, weather and blinds of its own. No extra material, mesh or draw call.
cityMaterial = (base => function () {
  const m = base(), compile = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    compile(sh);
    sh.uniforms.uVary = { value: { nyc: 1, london: 0.8, sf: 0.55, sydney: 0.6, hongkong: 0.6, tokyo: 0.4, paris: 0.35, dubai: 0.35 }[W.map.city] || 0.3 };
    const southBeach = W.map.city === 'miami';
    const swap = (from, to) => { if (sh.fragmentShader.includes(from)) sh.fragmentShader = sh.fragmentShader.replace(from, to); else console.warn('facade variation: citymodels shader changed at', from); };
    swap('float cmGlass, cmLevel,', 'uniform float uVary; float cmBlind = 0.0; vec3 cmCloth = vec3(0.0); float cmGlass, cmLevel,');
    swap('diffuseColor.rgb *= mix(1.0, 0.45, cmGlass * step(0.3, uNight));', `diffuseColor.rgb *= mix(1.0, 0.45, cmGlass * step(0.3, uNight));
  {
    float b = vTag.w, h1 = ch(vec2(b * 91.7, 3.1)), h2 = ch(vec2(b * 57.3, 11.9)), h3 = ch(vec2(b * 23.1, 7.7)), solid = (1.0 - cmGlass) * uVary;
    // tone: sooty, buff, red, cold grey or washed
    vec3 hue = h1 < 0.2 ? vec3(0.68, 0.67, 0.68) : h1 < 0.4 ? vec3(1.14, 0.98, 0.8) : h1 < 0.6 ? vec3(0.98, 0.76, 0.68) : h1 < 0.8 ? vec3(0.82, 0.92, 1.04) : vec3(1.12, 1.1, 1.04);
    diffuseColor.rgb *= mix(vec3(1.0), hue, solid);
    ${southBeach ? `
    // South Beach walls are painted stucco. The projecting ledges use a lighter coat.
    float h4 = ch(vec2(b * 41.9, 5.3));
    vec3 paint = h4 < 0.22 ? vec3(1.0, 0.69, 0.71) : h4 < 0.42 ? vec3(0.60, 0.91, 0.86) : h4 < 0.6 ? vec3(1.0, 0.88, 0.67) : h4 < 0.76 ? vec3(0.76, 0.69, 0.96) : h4 < 0.9 ? vec3(1.0, 0.74, 0.59) : vec3(0.95, 0.93, 0.89);
    float ledge = smoothstep(0.55, 0.88, abs(vWn.y)) * smoothstep(2.5, 4.0, vWp.y);
    diffuseColor.rgb *= mix(vec3(1.0), mix(paint, vec3(1.08, 1.06, 1.02), ledge * 0.75), 1.0 - cmGlass);
    ` : `
    // Brick joints disappear once they are too small to resolve on screen.
    float course = mix(0.26, 0.66, h2), row = floor(vWp.y / course), blockAt = vS / (course * 2.4) + 0.5 * mod(row, 2.0);
    float fine = 1.0 - smoothstep(0.15, 0.45, fwidth(vWp.y) / course);
    if (fine > 0.0 && solid > 0.0) {
      float joint = max(step(0.9, fract(vWp.y / course)), step(0.95, fract(blockAt)));
      diffuseColor.rgb *= 1.0 - solid * fine * (0.2 * joint + 0.22 * (ch(vec2(floor(blockAt), row)) - 0.5));
    }
    if (solid > 0.0) {
      float runs = smoothstep(0.5, 0.85, cn(vec2(vS * (1.2 + 1.6 * h3), vWp.y * 0.1 + b * 40.0))), patches = smoothstep(0.55, 0.8, cn(vec2(vS, vWp.y) * 0.23 + b * 17.0));
      diffuseColor.rgb *= 1.0 - solid * (0.1 + 0.28 * h3) * max(runs, patches * 0.7);
    }
    `}
    // pale granite steps and plinths sit right under the lamps: hold them to a mid stone
    float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), cap = mix(0.14, 0.3, smoothstep(1.4, 2.8, vWp.y));
    if (vWp.y < 2.8 && lum > cap) diffuseColor.rgb *= mix(1.0, (cap + (lum - cap) * 0.45) / lum, smoothstep(0.3, 0.8, uNight) * (1.0 - cmGlass));
    // after dark a pale wall is still stone, not a lit panel: hold its colour down so windows and lamps carry the street
    float top = ${southBeach ? '0.36' : '0.16'};
    if (lum > top) diffuseColor.rgb *= mix(1.0, (top + (lum - top) * ${southBeach ? '0.45' : '0.2'}) / lum, smoothstep(0.4, 0.9, uNight) * (1.0 - cmGlass));
    // windows: blinds and curtains let down to different heights, in this building's cloth
    if (cmGlass > 0.0 && vWp.y > vFh.y) {
      float up = (vWp.y - vFh.y) / vFh.x, pane = floor(cmLevel * 130.0 + 0.5), dice = ch(vec2(pane + vTag.y * 7.0, floor(up) * 5.0 + b * 31.0));
      cmCloth = h3 < 0.25 ? vec3(0.5, 0.44, 0.32) : h3 < 0.5 ? vec3(0.55, 0.55, 0.52) : h3 < 0.7 ? vec3(0.36, 0.17, 0.08) : h3 < 0.85 ? vec3(0.12, 0.2, 0.24) : vec3(0.42, 0.3, 0.14);
      cmBlind = step(0.42, dice) * step(0.88 - 0.6 * fract(dice * 7.0), fract(up)) * cmGlass;
      float slat = h2 < 0.5 ? 0.76 + 0.24 * step(0.3, fract(vWp.y * 11.0)) : 0.8 + 0.2 * sin(vS * 34.0);
      cmCloth *= mix(0.88, slat, cmNear);
      diffuseColor.rgb = mix(diffuseColor.rgb, cmCloth * mix(0.75, 0.35, step(0.3, uNight)), cmBlind * 0.85);
    }
  }`);
    swap('totalEmissiveRadiance += room * mix(0.035, 1.0, on)', 'room = mix(room, cmCloth * lamp * 0.9, cmBlind);\n      totalEmissiveRadiance += room * mix(0.035, 1.0, on)');
  };
  m.customProgramCacheKey = () => 'citymodels-varied';
  return m;
})(cityMaterial);

// Shape the whole beach into a single surface. The last band slopes through the water plane.
function beachGrade(from, to, side) {
  const cross = [
    [9.25, 0.02, 1.01], [26, 0.06, 1.01], [38, 0.045, 0.94],
    [43.2, 0.015, 0.79], [46.15, -0.025, 0.58], [47.2, -0.19, 0.49],
  ];
  const first = Math.floor(from / W.ds), end = Math.ceil(to / W.ds);
  const positions = [], coords = [], tones = [], indices = [], width = cross.length;
  for (let row = first; row <= end; row++) {
    const s = row * W.ds, i = wrapI(row), path = W.P[i], across = W.R[i];
    const drift = Math.sin(s / 11) * 0.25 + Math.sin(s / 4.1) * 0.06;
    for (let col = 0; col < width; col++) {
      const [offset, height, dry] = cross[side > 0 ? col : width - 1 - col];
      const wash = sstep(38, 47.2, offset);
      const lat = side * (WALK + offset + drift * wash);
      positions.push(path[0] + across[0] * lat, height + drift * wash * 0.04, path[1] + across[1] * lat);
      coords.push((offset - 9.25) / 9.25, s / 9.25);
      const tone = dry * (1 - 0.048 * wash * Math.sin(s / 7.3));
      tones.push(tone, tone * (1 - 0.055 * wash), tone * (1 - 0.09 * wash));
      if (row < end && col < width - 1) {
        const a = (row - first) * width + col;
        indices.push(a, a + width, a + 1, a + 1, a + width, a + width + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

let beachSurface;
beach = (base => function (scene, M, from, to, side) {
  const first = scene.children.length;
  base(scene, M, from, to, side);
  (W.beachSpans || (W.beachSpans = [])).push([from, to, side]);
  const sand = scene.children.slice(first).find(mesh => mesh.material === beach.mats?.sand);
  if (!sand) return;
  if (!beachSurface) {
    beachSurface = sand.material.clone();
    beachSurface.vertexColors = true;
    beachSurface.roughness = 0.81;
  }
  sand.geometry.dispose();
  sand.geometry = beachGrade(from, to, side);
  sand.material = beachSurface;
  sand.receiveShadow = true;
})(beach);

// A short stretch of the Sumida embankment follows the end of Tokyo's existing open park frontage.
CITIES.tokyo.water.push([0.702, 0.72, -1]);

// Reuse the lawn generator's waterfront exclusion for the separately built beaches.
greenLots = (base => function (scene) {
  if (!W.beachSpans?.length) return base(scene);
  const city = CITY(), water = city.water;
  city.water = water.concat(W.beachSpans.map(([a, b, side]) => [a / W.L, b / W.L, side]));
  try { base(scene); }
  finally { city.water = water; }
})(greenLots);

londonEye = (base => function (t) {
  t.box('granite', 57, 2.1, 38, 0, -0.92, -12);
  t.box('paving', 57.4, 0.22, 38.4, 0, 0.25, -12);
  for (const x of [-22, 22]) t.box('stone', 5.4, 1.1, 7, x, 0.42, -20);
  base(t);
})(londonEye);

// Extend both Brooklyn towers through the waterline, in the existing granite tower batches.
brooklynBridge = (base => function (scene, M, centre) {
  const first = scene.children.length;
  base(scene, M, centre);
  for (const group of scene.children.slice(first, first + 2)) {
    const pier = group.children.find(mesh => mesh.material === M.granite);
    if (!pier) continue;
    const old = pier.geometry;
    const feet = [-12.8, 12.8].map(x => new THREE.BoxGeometry(6.5, 1.85, 11.4).translate(x, -0.64, 0));
    pier.geometry = mergeSurf([old, ...feet], 1 / 26);
    old.dispose();
    for (const foot of feet) foot.dispose();
  }
})(brooklynBridge);
