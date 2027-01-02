'use strict';
// ---------- Passo Sera villages: Strada's lakeside houses, chapel, tower and street furniture ----------
// Models and texture sheet are from Strada: Passo Sera (Leonxlnx, MIT), see dist/licenses/strada.txt.
// Where the villages stand is ours; strada-forest.js keeps its trees and rocks off these stretches.
const HOUSES = ['Luna', 'Rosa', 'Gelato', 'Belvedere', 'Cicli', 'Alba', 'Sole', 'Fiori', 'Pane', 'Libri', 'SanLuca', 'Albergo', 'Bottega', 'DuePini', 'Castello', 'Stella', 'Pineta'];
const HOUSE_WIDTH = { Luna: 12.15, Fiori: 8.73, Albergo: 16.7, Stella: 11.15, Belvedere: 14.12, Cicli: 9.38, Sole: 11.35, Gelato: 10.61, Pane: 8.91, Castello: 10.28, Libri: 12.35, Alba: 13.49, Rosa: 9.56, Pineta: 10.45, SanLuca: 9.5, Bottega: 10.28, DuePini: 13.42 };
const HOUSE_TINT = [[1, 1, 1], [0.92, 0.98, 1], [1, 0.91, 0.83], [0.85, 0.86, 0.88], [1.03, 0.98, 0.96], [0.96, 0.91, 0.89]];

if (typeof window.buildPassoSera === 'function') window.buildPassoSera = (base => function (scene, b) {
  base(scene, b);
  villagePaving(scene);
  const script = document.createElement('script');
  script.src = 'models/strada/village.js';
  script.onload = () => { const d = window.STRADA_VILLAGE; delete window.STRADA_VILLAGE; if (d) stradaVillages(scene, d); };
  document.head.append(script);
})(window.buildPassoSera);

// a village street has setts up to its doorsteps, not the open road's gravel and grass
function villagePaving(scene) {
  const map = canvasTex(512, 512, (x, w, h) => {
    const r = localRand(9090), rows = 14, high = h / rows;
    x.fillStyle = '#3a352e'; x.fillRect(0, 0, w, h);
    for (let row = 0; row < rows; row++) {
      for (let at = (row % 2) * -18; at < w;) {
        const wide = 30 + r() * 22, tone = 96 + r() * 62, warm = r() * 14;
        x.fillStyle = `rgb(${tone + warm | 0},${tone + warm * 0.5 | 0},${tone - 6 | 0})`;
        for (const o of [0, w]) { // wrapped, so the tile has no seam
          x.beginPath(); x.moveTo(at + o + 5, row * high + 2); x.arcTo(at + o + wide - 2, row * high + 2, at + o + wide - 2, (row + 1) * high - 2, 7); x.arcTo(at + o + wide - 2, (row + 1) * high - 2, at + o + 2, (row + 1) * high - 2, 7); x.arcTo(at + o + 2, (row + 1) * high - 2, at + o + 2, row * high + 2, 7); x.arcTo(at + o + 2, row * high + 2, at + o + wide - 2, row * high + 2, 7); x.fill();
        }
        at += wide;
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ map, color: 0xc4bcae, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const v of STRADA_VILLAGES) for (const side of v.sides) {
    const lo = ROAD_HALF + 1.7, hi = ROAD_HALF + 7, from = Math.ceil((v.from - 4) / W.ds), to = Math.floor((v.to + 4) / W.ds);
    const g = side > 0 ? ribbon(lo, hi, 0.19, 0.19, 0, 2, 2.6, false, from, to) : ribbon(-hi, -lo, 0.19, 0.19, 0, 2, 2.6, false, from, to);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

// SER1: named meshes; each vertex is 18 bytes (position and uv as 1/512 fixed point, normal, tile, tint)
function villageKit(b64) {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), buf = bytes.buffer, dv = new DataView(buf), text = new TextDecoder();
  const kit = new Map();
  let o = 8;
  for (let i = 0, num = dv.getUint32(4, true); i < num; i++) {
    const name = text.decode(bytes.subarray(o, o + 32)).split('\0')[0], count = dv.getUint32(o + 32, true), ni = dv.getUint32(o + 36, true);
    o += 40;
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), tile = new Float32Array(count), col = new Float32Array(count * 3);
    for (let k = 0; k < count; k++, o += 18) {
      // the file has z up and y into the building: turn that into y up, z toward the street
      pos[k * 3] = dv.getInt16(o, true) / 512; pos[k * 3 + 1] = dv.getInt16(o + 4, true) / 512; pos[k * 3 + 2] = -dv.getInt16(o + 2, true) / 512;
      uv[k * 2] = dv.getInt16(o + 6, true) / 512; uv[k * 2 + 1] = dv.getInt16(o + 8, true) / 512;
      nor[k * 3] = dv.getInt8(o + 10) / 127; nor[k * 3 + 1] = dv.getInt8(o + 12) / 127; nor[k * 3 + 2] = -dv.getInt8(o + 11) / 127;
      tile[k] = bytes[o + 13] % 64;
      for (let c = 0; c < 3; c++) col[k * 3 + c] = bytes[o + 14 + c] / 220;
    }
    const idx = new Uint16Array(buf.slice(o, o + ni * 2)); o += ni * 2;
    const g = new THREE.BufferGeometry();
    for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['tile', tile, 1], ['color', col, 3]]) g.setAttribute(n, new THREE.BufferAttribute(a, s));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    kit.set(name, g);
  }
  return kit;
}

function villageMaterial(atlas) {
  const map = new THREE.TextureLoader().load(atlas);
  map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, emissive: 0x000000 });
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float tile; flat varying float vTile;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vTile = tile;');
    sh.fragmentShader = 'flat varying float vTile;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
  vec2 cell = vec2(mod(vTile, 8.0), 7.0 - floor(vTile * 0.125)) * 0.125;
  vec2 dx = dFdx(vUv), dy = dFdy(vUv);
  float spread = min(0.065, 0.416 * max(length(dx), length(dy)));
  vec2 inside = clamp(fract(vUv), vec2(spread), vec2(1.0 - spread));
  vec4 sheet = textureGrad(map, cell + (inside * 376.0 + 4.0) / 3072.0, clamp(dx, -0.133, 0.133) * 0.1224, clamp(dy, -0.133, 0.133) * 0.1224);
  sheet = mapTexelToLinear(sheet);
  diffuseColor.rgb *= sheet.rgb;
  // windows: a warm room behind the clear part of the glass, and a little light off the walls so the shade is not black
  float pane = step(8.5, vTile) * step(vTile, 11.5) + step(14.5, vTile) * step(vTile, 15.5) + step(16.5, vTile) * step(vTile, 17.5);
  totalEmissiveRadiance = sheet.rgb * 0.06 + vec3(0.76, 0.44, 0.15) * pane * (1.0 - sheet.a) * 0.45;`)
      .replace('#include <emissivemap_fragment>', '');
  };
  m.customProgramCacheKey = () => 'strada-village';
  return m;
}

// every house, lamp and bench as [model, x, y, z, yaw, tint]
function villagePlan() {
  const out = [], r = localRand(2604), R = (a, b) => a + (b - a) * r();
  const put = (name, s, side, lat, y, tint) => {
    const q = posAt(s, side * lat), c = posAt(s, 0);
    out.push({ name, x: q.x, y, z: q.z, yaw: Math.atan2(c.x - q.x, c.z - q.z), tint, s });
  };
  for (const v of STRADA_VILLAGES) for (const side of v.sides) {
    let s = v.from + (side > 0 ? 0 : 5), last = '';
    while (s < v.to - 10) {
      let name = HOUSES[r() * HOUSES.length | 0];
      if (name === last) name = HOUSES[(HOUSES.indexOf(name) + 1) % HOUSES.length];
      last = name;
      const w = HOUSE_WIDTH[name];
      if (v.chapel && side === v.chapel && s > (v.from + v.to) / 2 && !v.placed) {
        put('Cappella', s + 10, side, ROAD_HALF + 9, 0, 0); put('Torre', s + 24, side, ROAD_HALF + 8, 0, 0);
        v.placed = true; s += 34; continue;
      }
      const set = R(3.4, 5);
      put(name, s + w / 2, side, ROAD_HALF + set, 0.12, r() * HOUSE_TINT.length | 0);
      if (r() < 0.5) put(r() < 0.4 ? 'cafe' : r() < 0.5 ? 'bench' : r() < 0.6 ? 'bicycle' : 'planter', s + R(1, w - 1), side, ROAD_HALF + set - 1.5, 0.12, 0);
      s += w + R(0.4, 2.6);
      if (r() < 0.2) { put('cypress', s + 1.2, side, ROAD_HALF + R(4, 8), 0, 0); s += 3.5; }
    }
    for (let l = v.from; l < v.to; l += 26) put('lamp', l + (side > 0 ? 0 : 13), side, ROAD_HALF + 1.9, 0.1, 0);
  }
  return out;
}

function stradaVillages(scene, data) {
  const kit = villageKit(data.bin), mat = villageMaterial(data.atlas), plan = villagePlan();
  const groups = new Map();
  for (const e of plan) {
    let best = null, d = Infinity;
    for (const c of CY.chunks) { const k = (c.x - e.x) ** 2 + (c.z - e.z) ** 2; if (k < d) { d = k; best = c; } }
    const key = e.name + '|' + CY.chunks.indexOf(best);
    (groups.get(key) || groups.set(key, { chunk: best, name: e.name, list: [] }).get(key)).list.push(e);
  }
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (const { chunk, name, list } of groups.values()) {
    for (const [lod, geo] of [[0, kit.get(name)], [1, kit.get(name + '.far') || kit.get(name)]]) {
      if (!geo) continue;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((e, i) => {
        o.position.set(e.x, e.y, e.z); o.rotation.set(0, e.yaw, 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, c.setRGB(...HOUSE_TINT[e.tint]));
      });
      mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = lod === 0; mesh.matrixAutoUpdate = false;
      mesh.userData.stradaLod = lod;
      chunk.g.add(mesh);
    }
  }
}
