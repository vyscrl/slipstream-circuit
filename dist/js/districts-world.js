'use strict';
// ---------- districts: near-future street architecture that gives each world city its own silhouette and colour ----------
// Gates are built once per variant and shared by every copy; only the strings between them follow the road.
// Nothing hangs lower than 7 m over the lanes, and columns stand on the pavement.
(() => {
  const col = (r, g, b) => new THREE.Color(r, g, b);
  const sharedMats = {};
  // painted or metal parts glow a little with their own colour, so they read at dusk without any lamp
  function solidMat(metalness, roughness, self) {
    const key = [metalness, roughness, self].join();
    if (sharedMats[key]) return sharedMats[key];
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness, envMapIntensity: 1.4, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * ${self.toFixed(3)};`); };
    m.customProgramCacheKey = () => 'district' + self;
    return (sharedMats[key] = m);
  }

  // collects geometry into a solid, a glowing and a see-through bucket: at most three draw calls
  function Kit(metalness, roughness, self) {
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
          solid: solidMat(metalness, roughness, self),
          glow: sharedMats.glow || (sharedMats.glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })),
          holo: sharedMats.holo || (sharedMats.holo = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })),
        };
        for (const name in buckets) {
          const [list, colors] = buckets[name];
          if (!list.length) continue;
          const geo = mergeGeos(list, colors); geo.computeBoundingSphere();
          group.add(new THREE.Mesh(geo, mats[name]));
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
    return W.map.city === 'paris' && Math.abs(wrapS(s - 0.07 * W.L)) < 55 + half;
  }

  // evenly spaced stations round the lap, so the last gap matches the others
  function stations(first, spacing) {
    const n = Math.max(1, Math.round(W.L / spacing)), step = W.L / n;
    return Array.from({ length: n }, (_, i) => ({ s: first + i * step, i, step }));
  }

  // copies of a ready-made gate, turned to face along the road; local x is the lateral offset
  function place(api, proto, s, feet, z = [0]) {
    const q = posAt(s, 0), g = proto.clone();
    g.position.set(q.x, 0, q.z); g.rotation.y = Math.atan2(q.tx, q.tz);
    api.add(g, s);
    for (const x of feet) for (const dz of z) { const p = posAt(s + dz, x); colliderAdd({ kind: 'circle', x: p.x, z: p.z, r: 0.45 }); }
    return g;
  }

  // a sagging line from a to b
  const swag = (a, b, sag, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = a.clone().lerp(b, t); p.y -= 4 * sag * t * (1 - t); return p; });
  // points that follow the road from s0 to s1; lat and y may vary with 0..1
  const along = (s0, s1, lat, y, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return at(lerp(s0, s1, t), lat(t), y(t)); });
  // slow breathing of all neon
  const breathe = api => api.tick((dt, time) => { if (sharedMats.glow) sharedMats.glow.color.setScalar(0.9 + 0.1 * Math.sin(time * 1.7)); });

  // ---------- San Francisco: orange pylons carrying suspension cables of light down the whole street ----------
  defineDistrict('sf', api => {
    const orange = C(0xd0431f), deep = C(0x8c2a14), ice = col(1.1, 1.9, 2.3), warm = col(2.2, 1.15, 0.45), TOP = 27;
    const pylon = tall => {
      const k = Kit(0.45, 0.42, 0.34), top = tall ? TOP + 6 : TOP;
      for (const x of [-12.7, 12.7]) {
        let y = 0;
        for (const [w, d, f] of [[2.0, 3.2, 0.3], [1.65, 2.6, 0.3], [1.35, 2.1, 0.22], [1.05, 1.6, 0.18]]) {
          const h = top * f; k.box('solid', orange, w, h, d, x, y + h / 2, 0);
          for (const u of [-1, 1]) k.box('solid', deep, 0.14, h, d + 0.24, x + u * w * 0.28, y + h / 2, 0);
          y += h; k.box('solid', deep, w + 0.5, 0.45, d + 0.5, x, y, 0);
        }
        for (const z of [-1, 1]) k.box('glow', warm, 0.22, top * 0.62, 0.12, x - Math.sign(x) * 0.3, top * 0.34, z * 1.64);
        k.box('glow', col(2.6, 0.25, 0.12), 0.5, 0.5, 0.5, x, top + 0.6, 0);
      }
      for (const [y, h] of tall ? [[13, 1.7], [22, 1.4], [top - 1, 2.2]] : [[14, 2.0], [top - 1, 2.3]]) {
        k.box('solid', orange, 25, h, 1.1, 0, y, 0);
        k.box('glow', ice, 24, 0.12, 1.18, 0, y - h / 2 - 0.08, 0);
        for (let x = -10.5; x <= 10.5; x += 3) k.box('solid', deep, 0.22, h + 0.3, 1.2, x, y, 0);
      }
      return k.build();
    };
    const gates = [pylon(false), pylon(true)];
    for (const { s, i, step } of stations(78, 96)) {
      if (!blocked(s, 3)) place(api, gates[i % 3 === 2 ? 1 : 0], s, [-12.7, 12.7]);
      if (blocked(s + step / 2, step / 2 - 14)) continue;
      const k = Kit(0.45, 0.42, 0.34), hi = i % 3 === 2 ? TOP + 6 : TOP, hi2 = (i + 1) % 3 === 2 ? TOP + 6 : TOP;
      const sag = t => lerp(hi, hi2, t) - 4 * 17 * t * (1 - t);
      for (const side of [-1, 1]) {
        k.tube('glow', ice, along(s, s + step, () => side * 12.7, sag, 20), 0.3, 40);
        k.tube('solid', orange, along(s, s + step, () => side * 12.7, t => sag(t) - 0.6, 20), 0.34, 40);
        for (let j = 1; j < 14; j++) { const t = j / 14; k.beam('glow', col(0.5, 0.85, 1.05), at(s + step * t, side * 12.7, 1), at(s + step * t, side * 12.7, sag(t) - 0.4), 0.07); }
        // a second, shallow cable crosses high over the lanes to the far pylon
        k.tube('glow', col(0.75, 1.3, 1.6), swag(at(s, side * 12.4, hi - 1), at(s + step, -side * 12.4, hi2 - 1), 8, 18), 0.13, 30);
      }
      api.add(k.build(), s + step / 2);
    }
    breathe(api);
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
        roughness: 0.68, metalness: 0.18, envMapIntensity: 0.65, side: THREE.DoubleSide,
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
          const t = i / 8, p = u.clone().multiplyScalar(from + len * t).add(V3(0, 0, z)), w = wide * Math.pow(Math.sin(Math.PI * Math.min(0.97, t * 0.85 + 0.08)), 0.8);
          L.push(p.clone().addScaledVector(v, w)); Rr.push(p.clone().addScaledVector(v, -w)); M.push(p.clone().setZ(z + 0.22));
        }
        k.sheet('solid', color.clone().multiplyScalar(0.5), L, M, 0.35);
        k.sheet('solid', color.clone().multiplyScalar(0.72), M, Rr, 0.35);
        k.tube('solid', C(0xc99c38), M, 0.045, 8, 3);
      };
      for (let j = 0; j <= 10; j++) feather(Math.PI * (0.2 + 0.6 * j / 10), R + 0.45, 3.6 + 2.4 * Math.sin(Math.PI * j / 10), 0.72, hues[j % hues.length], -0.25);
      for (const x of [-12.6, 12.6]) {
        k.box('solid', darkSteel, 0.9, 1.8, 0.9, x, 0.9, 0);
        k.add('solid', new THREE.TorusGeometry(0.62, 0.08, 4, 16).rotateX(Math.PI / 2).translate(x, 2.2, 0), bronze);
      }
      return k.build();
    };
    const gates = [gate([emerald, brass, teal, brass]), gate([crimson, amber, brass, teal])];
    for (const { s, i, step } of stations(82, 130)) {
      if (!blocked(s, 3)) place(api, gates[i % 2], s, [-12.6, 12.6]);
      if (blocked(s + step / 2, step / 2 - 14)) continue;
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
        // Small matte cloth pennants hanging delicately along a single secondary cable
        const line = swag(at(sc + 0.6, -12.4, 9.8), at(sc + 0.6, 12.4, 9.8), 1.25, 20);
        k.tube('solid', darkSteel, line, 0.02, 20, 3);
        for (let j = 1; j < 20; j++) {
          const a = line[j], b = line[j].clone().lerp(line[j + 1], 0.78), tip = a.clone().lerp(b, 0.5).add(V3(0, -0.68, 0));
          k.sheet('solid', flagHues[(j + i) % 5].clone().multiplyScalar(0.65), [a, tip], [b, tip], 0.5);
        }
      }
      swags.add(k.build());
      api.add(swags, s + step / 2);
    }
    api.tick((dt, time) => { swayUniform.value = time; });
    breathe(api);
  });

  // ---------- Miami: stepped pastel deco portals with neon outlines and a striped sunset crown ----------
  defineDistrict('miami', api => {
    const pink = col(2.2, 0.22, 0.95), teal = col(0.1, 1.9, 1.65), lilac = col(1.05, 0.5, 2.1), peach = col(2.0, 0.85, 0.3);
    const gate = (body, trim, a, b) => {
      const k = Kit(0.15, 0.45, 0.22);
      for (const side of [-1, 1]) {
        k.box('solid', body, 1.8, 10, 1.6, side * 12.5, 5, 0); k.box('solid', trim, 3.2, 3.4, 1.4, side * 10.9, 11.2, 0); k.box('solid', body, 3.6, 2.8, 1.2, side * 8.1, 14.1, 0);
        for (const [x, w, y] of [[12.5, 2.3, 10], [10.9, 3.6, 12.9], [8.1, 4, 15.5]]) k.box('solid', C(0xf2e6d8), w, 0.3, 1.9, side * x, y, 0);
        for (let j = -1; j <= 1; j++) k.box('glow', j ? a : b, 0.13, 8.6, 0.1, side * 12.5 + j * 0.45, 4.7, -0.86);
        for (let j = -1; j <= 1; j++) k.box('glow', j ? a : b, 0.13, 8.6, 0.1, side * 12.5 + j * 0.45, 4.7, 0.86);
      }
      k.box('solid', trim, 13, 1.8, 1.0, 0, 15.6, 0);
      // nested stepped neon outlines
      [[a, 0, 0], [b, 0.62, 0.05], [lilac, 1.24, 0.1]].forEach(([c, d]) => {
        const half = [[13.6 - d, 0.3], [13.6 - d, 10.2 - d * 0.4], [12.4 - d, 10.2 - d * 0.4], [12.4 - d, 13.1 - d * 0.6], [10 - d, 13.1 - d * 0.6], [10 - d, 16.8 - d], [0, 16.8 - d]];
        const pts = half.map(([x, y]) => [-x, y]).concat(half.slice(0, -1).reverse());
        for (const z of [-0.95, 0.95]) for (let j = 0; j + 1 < pts.length; j++) k.beam('glow', c, V3(pts[j][0], pts[j][1], z), V3(pts[j + 1][0], pts[j + 1][1], z), 0.14, 5);
      });
      // sunset sliced into bars
      for (let j = 0; j < 9; j++) {
        const y = 0.35 + j * 0.62, w = 2 * Math.sqrt(36 - y * y), t = j / 8;
        k.box('glow', col(2.0 - t * 0.2, 0.3 + (1 - t) * 0.8, 0.85 - (1 - t) * 0.65), w, 0.46 - t * 0.14, 0.2, 0, 16.9 + y, 0);
      }
      k.add('glow', new THREE.TorusGeometry(6.7, 0.13, 4, 40, Math.PI).translate(0, 16.9, 0), teal);
      return k.build();
    };
    const fin = c => {
      const k = Kit(0.15, 0.45, 0.22);
      for (const x of [-12.7, 12.7]) {
        for (let j = 0; j < 3; j++) { const h = 11 - j * 2.3, z = (j - 1) * 0.8; k.box('solid', j % 2 ? C(0x8fe0d2) : C(0xf4a9c4), 0.5, h, 0.55, x, h / 2, z); k.add('glow', new THREE.CylinderGeometry(0.28, 0.28, 0.16, 8).rotateZ(Math.PI / 2).translate(x, h, z), c); k.box('glow', c, 0.54, h - 1, 0.1, x, h / 2, z + 0.3); }
      }
      return k.build();
    };
    const gates = [gate(C(0xf29bbd), C(0x86dccf), pink, teal), gate(C(0x8ed6e6), C(0xc7a6e8), teal, peach), gate(C(0xf6c59a), C(0xf29bbd), peach, pink)];
    const fins = [fin(pink), fin(teal)];
    for (const { s, i, step } of stations(80, 108)) {
      if (!blocked(s, 3)) place(api, gates[i % 3], s, [-12.5, 12.5]);
      for (const [f, j] of [[0.34, 0], [0.66, 1]]) if (!blocked(s + step * f, 2)) place(api, fins[j], s + step * f, [-12.7, 12.7]);
    }
    breathe(api);
  });

  // ---------- London: red-and-white light bridges, and giant holographic clock rings that keep time ----------
  defineDistrict('london', api => {
    const red = C(0xc8101c), dark = C(0x1d2230), hotRed = col(2.3, 0.08, 0.1), white = col(1.55, 1.65, 1.8), blue = col(0.25, 0.7, 2.1);
    const CY_Y = 19.4, R = 7.8;
    const bridge = clock => {
      const k = Kit(0.4, 0.38, 0.3);
      for (const side of [-1, 1]) {
        k.box('solid', red, 1.3, 12.6, 2.6, side * 12.7, 6.3, 0); k.box('solid', dark, 1.6, 0.8, 2.9, side * 12.7, 0.4, 0);
        for (let y = 2; y < 8; y += 1.3) for (const z of [-1.36, 1.36]) k.box('glow', white, 1.0, 0.4, 0.08, side * 12.7, y, z);
        k.add('glow', new THREE.SphereGeometry(0.55, 12, 8).translate(side * 12.7, 13.4, 0), white);
      }
      for (const y of [8.7, 11.7]) for (const z of [-1.15, 1.15]) k.box('solid', red, 25.4, 0.42, 0.34, 0, y, z);
      for (const z of [-1.34, 1.34]) { k.box('glow', hotRed, 25.4, 0.34, 0.06, 0, 8.7, z); k.box('glow', white, 25.4, 0.34, 0.06, 0, 11.7, z); }
      k.box('solid', red, 25.4, 0.9, 0.3, 0, 12.4, 0);
      for (let x = -12; x <= 12; x += 1.5) k.box('glow', white, 0.55, 0.55, 0.36, x, 12.4, 0);
      for (let x = -12; x <= 12; x += 2) for (const z of [-1.15, 1.15]) {
        k.beam('solid', red, V3(x, 8.7, z), V3(x, 11.7, z), 0.13);
        if (x < 12) { k.beam('glow', (x / 2) & 1 ? white : hotRed, V3(x, 8.8, z), V3(x + 1, 11.6, z), 0.17); k.beam('glow', (x / 2) & 1 ? white : hotRed, V3(x + 1, 11.6, z), V3(x + 2, 8.8, z), 0.17); }
      }
      k.box('solid', dark, 25.4, 0.2, 2.3, 0, 8.55, 0);
      if (clock) {
        for (const [r, t, c] of [[R, 0.34, hotRed], [R - 0.75, 0.09, white], [R + 0.7, 0.09, blue], [2.2, 0.07, blue]]) k.add('glow', new THREE.TorusGeometry(r, t, 6, 72).translate(0, CY_Y, 0), c);
        k.add('holo', new THREE.CircleGeometry(R - 0.8, 48).translate(0, CY_Y, 0), col(0.012, 0.045, 0.11));
        for (let h = 0; h < 60; h++) {
          const a = h * TAU / 60, big = h % 5 === 0, r = R - (big ? 1.9 : 1.35);
          k.box('glow', big ? white : blue, big ? 0.3 : 0.08, big ? 1.5 : 0.45, 0.1, Math.sin(a) * r, CY_Y + Math.cos(a) * r, 0, -a);
        }
        for (const x of [-1, 1]) k.beam('solid', red, V3(x * 8, 12.4, 0), V3(x * 5.4, CY_Y - 5.4, 0), 0.24, 6);
      }
      return k.build();
    };
    const hand = (len, wide, color) => { const k = Kit(0.4, 0.38, 0.3); k.box('glow', color, wide, len, 0.14, 0, len / 2 - 0.6, 0); k.ball('glow', color, wide * 1.3, V3(0, 0, 0)); return k.build(); };
    const plain = bridge(false), clocked = bridge(true), hour = hand(4.4, 0.5, white), minute = hand(6.4, 0.3, hotRed), clocks = [];
    for (const { s, i } of stations(96, 104)) {
      if (blocked(s, 4)) continue;
      const g = place(api, i % 2 ? plain : clocked, s, [-12.7, 12.7]);
      if (i % 2) continue;
      const hands = [hour.clone(), minute.clone()];
      hands.forEach((h, j) => { h.position.set(0, CY_Y, -0.2 - j * 0.1); g.add(h); });
      clocks.push({ g, hands, a: i * 1.3 });
    }
    api.tick((dt, time) => { for (const c of clocks) if (c.g.visible) { c.hands[1].rotation.z = -(c.a + time * 0.5); c.hands[0].rotation.z = -(c.a * 0.6 + time / 24); } });
    breathe(api);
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
        for (let i = 1; i < 40; i++) k.ball('glow', bulb, 0.34, o[i].clone().setZ(z * 1.75));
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
      if (!blocked(s, 3)) place(api, gates[i % 4 === 1 ? 1 : 0], s, [-12.5, 12.5]);
      if (blocked(s + step / 2, step / 2 - 10)) continue;
      const k = Kit(0.85, 0.34, 0.14);
      const string = (a, b, sag, n) => {
        const pts = swag(a, b, sag, n); k.tube('solid', C(0x141414), pts, 0.03, n, 3);
        for (let j = 1; j < n; j++) k.ball('glow', bulb, 0.22, pts[j].clone().add(V3(0, -0.14, 0)));
      };
      for (const side of [-1, 1]) for (let j = 0; j < 3; j++) string(at(s + step * j / 3, side * 12.4, 11.5), at(s + step * (j + 1) / 3, side * 12.4, 11.5), 2.2, 12);
      string(at(s + 1, -10.6, 13.5), at(s + step - 1, 10.6, 13.5), 4, 34); string(at(s + 1, 10.6, 13.5), at(s + step - 1, -10.6, 13.5), 4, 34);
      api.add(k.build(), s + step / 2);
    }
    breathe(api);
  });

  // ---------- Dubai: clusters of great gold rings, and twisting sail spires between them ----------
  defineDistrict('dubai', api => {
    const gold = C(0xe0a838), pale = C(0xf2e4c4), amber = col(2.2, 1.2, 0.25), turq = col(0.1, 1.6, 1.7);
    const rings = () => {
      const k = Kit(0.95, 0.22, 0.16), Y = 6;
      [[0, 13.5], [-9, 12.9], [9, 12.9]].forEach(([z, R], n) => {
        const a0 = Math.asin(Y / R);
        const arc = (r, dz) => Array.from({ length: 49 }, (_, i) => { const a = -a0 + (Math.PI + 2 * a0) * i / 48; return V3(Math.cos(a) * r, Math.max(0, Y + Math.sin(a) * r), z + dz); });
        k.tube('solid', gold, arc(R, 0), n ? 0.42 : 0.66, 96, 8);
        k.tube('glow', n ? turq : amber, arc(R - (n ? 0.55 : 0.85), 0), 0.11, 80);
        if (!n) { k.tube('solid', gold, arc(R + 1.5, 0), 0.18, 80, 6); for (let j = 2; j < 47; j += 2) k.beam('glow', amber, arc(R + 0.5, 0)[j], arc(R + 1.4, 0)[j], 0.07); }
      });
      for (const x of [-12.1, 12.1]) k.box('solid', gold, 1.2, 0.8, 20, x, 0.4, 0);
      return k.build();
    };
    const spires = (h, turn) => {
      const k = Kit(0.7, 0.26, 0.2);
      for (const side of [-1, 1]) {
        const row = (f, back) => Array.from({ length: 41 }, (_, i) => {
          const t = i / 40, a = side * t * turn + back, w = 0.2 + 1.45 * Math.sin(Math.PI * (0.18 + 0.82 * t)) * (1 - t * 0.35);
          return V3(side * 12.6 + Math.cos(a) * w * f, t * h, Math.sin(a) * w * f);
        });
        for (const [back, c] of [[0, pale], [Math.PI / 2, gold]]) {
          k.sheet('solid', c, row(1, back), row(-1, back));
          for (const f of [-1, 1]) k.tube('glow', back ? amber : turq, row(f, back), 0.08, 60, 4);
        }
        k.beam('solid', gold, V3(side * 12.6, h - 1, 0), V3(side * 12.6, h + 7, 0), 0.14, 6); k.ball('glow', amber, 0.5, V3(side * 12.6, h + 7.2, 0));
      }
      return k.build();
    };
    const ring = rings(), tall = spires(27, 4.2), low = spires(19, 3.2);
    for (const { s, step } of stations(80, 124)) {
      if (!blocked(s, 11)) place(api, ring, s, [-12.1, 12.1], [-9, -4.5, 0, 4.5, 9]);
      for (const [f, p] of [[0.4, low], [0.56, tall], [0.72, low]]) if (!blocked(s + step * f, 2)) place(api, p, s + step * f, [-12.6, 12.6]);
    }
    breathe(api);
  });

  // ---------- Sydney: white sail canopies sweeping out over the road, edged in harbour light ----------
  defineDistrict('sydney', api => {
    const sail = C(0xf1eee6), shade = C(0xbfc8d4), mast = C(0x9aa4b0), cyan = col(0.1, 1.5, 2.0), coral = col(2.2, 0.55, 0.35);
    const bez = (a, b, c, t) => a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(c, t * t);
    const canopy = (hue, mirror) => {
      const k = Kit(0.05, 0.42, 0.14);
      // two groups of three nested shells, one from each pavement
      for (const side of [-1, 1]) [[1, 0], [0.82, 4.4], [0.64, 8]].forEach(([size, dz], n) => {
        const z = (side * mirror > 0 ? 6 : -6) + dz, foot = V3(side * 13, 0.4, z);
        const tip = V3(side * (13 - 15.5 * size), 7 + 13.5 * size, z + 3.5);
        const lead = [V3(side * 13, 6 + 17 * size, z + 3), tip], back = [V3(side * 13.6, 4 + 8 * size, z - 7 * size), tip];
        const rows = Array.from({ length: 9 }, (_, j) => Array.from({ length: 25 }, (_, i) => {
          const t = i / 24, v = j / 8, p = bez(foot, lead[0], lead[1], t).lerp(bez(foot, back[0], back[1], t), v);
          p.y += Math.sin(Math.PI * v) * Math.sin(Math.PI * t) * 2.2 * size; return p;
        }));
        for (let j = 0; j < 8; j++) k.sheet('solid', j % 2 ? sail : shade.clone().lerp(sail, 0.6), rows[j], rows[j + 1]);
        k.tube('glow', n % 2 ? coral : hue, rows[0], 0.14, 48, 5); k.tube('glow', n % 2 ? hue : coral, rows[8], 0.09, 48, 4);
        for (const j of [2, 4, 6]) k.tube('solid', mast, rows[j], 0.07, 24, 4);
        k.beam('solid', mast, V3(side * 13, 0, z), tip.clone().lerp(foot, 0.02), 0.06, 5);
        k.box('solid', mast, 0.9, 1.1, 0.9, side * 13, 0.55, z);
        k.ball('glow', hue, 0.36, tip);
      });
      return k.build();
    };
    const gates = [canopy(cyan, 1), canopy(col(0.5, 0.75, 2.3), -1)];
    for (const { s, i } of stations(84, 96)) if (!blocked(s, 9)) {
      const g = place(api, gates[i % 2], s, []);
      for (const side of [-1, 1]) { const dz = side * (i % 2 ? -1 : 1) > 0 ? 6 : -6; for (const off of [0, 4.4, 8]) { const p = posAt(s + dz + off, side * 13); colliderAdd({ kind: 'circle', x: p.x, z: p.z, r: 0.55 }); } }
    }
    breathe(api);
  });
})();
