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
      // surface between two point rows of equal length
      sheet(name, color, a, b) {
        const pos = [];
        for (let i = 0; i + 1 < a.length; i++) for (const p of [a[i], b[i], b[i + 1], a[i], b[i + 1], a[i + 1]]) pos.push(p.x, p.y, p.z);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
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

  // ---------- Rio: feather sunbursts, twisting green-and-gold ribbons and festival pennants ----------
  defineDistrict('rio', api => {
    const gold = col(1.7, 1.05, 0.1), green = col(0.05, 1.15, 0.32), aqua = col(0.05, 0.95, 1.15), pink = col(1.6, 0.12, 0.62), orange = col(1.7, 0.42, 0.03);
    const gate = hues => {
      const k = Kit(0.55, 0.3, 0.5), R = 12.6;
      const arc = (r, z, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return V3(Math.cos(a) * r, Math.sin(a) * r, z); });
      k.tube('solid', C(0xd9a520), arc(R, 0), 0.55, 80, 8);
      k.tube('glow', gold, arc(R - 0.75, 0.3), 0.12, 70); k.tube('glow', gold, arc(R - 0.75, -0.3), 0.12, 70);
      const feather = (a, from, len, wide, color, z) => {
        const u = V3(Math.cos(a), Math.sin(a), 0), v = V3(-u.y, u.x, 0), L = [], M = [], Rr = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8, p = u.clone().multiplyScalar(from + len * t).add(V3(0, 0, z)), w = wide * Math.pow(Math.sin(Math.PI * Math.min(0.97, t * 0.85 + 0.08)), 0.8);
          L.push(p.clone().addScaledVector(v, w)); Rr.push(p.clone().addScaledVector(v, -w)); M.push(p.clone().setZ(z + 0.25));
        }
        k.sheet('solid', color.clone().multiplyScalar(0.42), L, M); k.sheet('solid', color.clone().multiplyScalar(0.62), M, Rr);
        k.tube('glow', color, L, 0.06, 16, 3); k.tube('glow', color, Rr, 0.06, 16, 3); k.tube('glow', gold, M, 0.05, 8, 3);
        k.ball('glow', color, 0.42, u.clone().multiplyScalar(from + len * 0.8).add(V3(0, 0, z + 0.2)));
      };
      for (let j = 0; j <= 12; j++) feather(Math.PI * (0.18 + 0.64 * j / 12), R + 0.5, 5 + 3.6 * Math.sin(Math.PI * j / 12), 0.95, hues[j % hues.length], -0.3);
      for (let j = 0; j < 12; j++) feather(Math.PI * (0.207 + 0.64 * j / 12), R + 0.4, 3.4, 0.72, hues[(j + 1) % hues.length], 0.15);
      for (const x of [-12.6, 12.6]) for (let y = 1.2; y < 8; y += 1.5) k.add('glow', new THREE.TorusGeometry(0.72, 0.1, 4, 16).rotateX(Math.PI / 2).translate(x, y, 0), hues[(y | 0) % hues.length]);
      return k.build();
    };
    const gates = [gate([green, gold, aqua, gold]), gate([pink, orange, gold, aqua])];
    for (const { s, i, step } of stations(82, 104)) {
      if (i % 4 === 0 && !blocked(s, 3)) place(api, gates[i / 4 & 1], s, [-12.6, 12.6]);
      if (blocked(s + step / 2, step / 2 - 14)) continue;
      const k = Kit(0.55, 0.3, 0.5);
      // two broad ribbons roll from side to side high above the lanes
      for (const [phase, color, hot] of [[0, C(0x10a84e), green], [Math.PI, C(0xf2b51c), gold]]) {
        const lat = t => Math.sin(t * TAU + phase) * 9, y = t => 12.2 + Math.cos(t * TAU + phase) * 1.6, twist = t => t * TAU * 1.5 + phase;
        const a = along(s, s + step, t => lat(t) - Math.cos(twist(t)) * 1.1, t => y(t) - Math.sin(twist(t)) * 0.9, 48);
        const b = along(s, s + step, t => lat(t) + Math.cos(twist(t)) * 1.1, t => y(t) + Math.sin(twist(t)) * 0.9, 48);
        k.sheet('solid', color, a, b); k.tube('glow', hot, a, 0.07, 60, 3); k.tube('glow', hot, b, 0.07, 60, 3);
      }
      const flags = [green, gold, aqua, pink, orange];
      for (const f of [0.3, 0.5, 0.7]) {
        const line = swag(at(s + step * f, -12.6, 11), at(s + step * f, 12.6, 11), 1.6, 24);
        k.tube('solid', C(0x222222), line, 0.03, 24, 3);
        for (let j = 1; j < 24; j++) {
          const a = line[j], b = line[j].clone().lerp(line[j + 1], 0.8), tip = a.clone().lerp(b, 0.5).add(V3(0, -0.95, 0));
          k.sheet('glow', flags[(j + i) % 5].clone().multiplyScalar(0.55), [a, tip], [b, tip]);
        }
        for (const x of [-12.6, 12.6]) k.beam('solid', C(0xd9a520), at(s + step * f, x, 0), at(s + step * f, x, 11.3), 0.1, 6);
      }
      api.add(k.build(), s + step / 2);
    }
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
