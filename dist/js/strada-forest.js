'use strict';
// ---------- Passo Sera forest: Strada's own trees, rocks and undergrowth in place of the stand-in shapes ----------
// Models, leaf atlas and the undergrowth card shapes are from Strada: Passo Sera (Leonxlnx, MIT), see
// dist/licenses/strada.txt. passo-sera.js still decides where everything stands; this swaps what stands there.
// The 2.5 MB of art is fetched only on this map, and the old shapes stay until it has arrived.
const STRADA = { key: new Map(), NEAR: 80 };
// where the villages stand (strada-village.js builds them): the forest and the rock banks keep off these
const STRADA_VILLAGES = [{ from: 1360, to: 1760, sides: [-1, 1], chapel: -1 }, { from: 4240, to: 4640, sides: [-1, 1] }];
function inVillage(x, z, depth = 27) {
  const q = {};
  roadQuery(x, z, -1, q);
  return Math.abs(q.lat) < ROAD_HALF + depth && STRADA_VILLAGES.some(v => q.s > v.from - 6 && q.s < v.to + 6);
}

if (typeof window.buildPassoSera === 'function') window.buildPassoSera = (base => function (scene, b) {
  const def = b.def;
  b.def = (k, geo, mat, opts) => { STRADA.key.set(geo.uuid, k); return def(k, geo, mat, opts); };
  base(scene, b);
  b.def = def;
  const load = (src, done) => { const script = document.createElement('script'); script.src = src; script.onload = done; document.head.append(script); };
  load('models/passo-rock.js', () => load('models/strada/plants.js', () => { const d = window.STRADA_PLANTS; delete window.STRADA_PLANTS; if (d) stradaPlant(scene, d); }));
})(window.buildPassoSera);

// pass.bin: eleven meshes of [vertex count, index count, 12 floats a vertex (position, normal, uv, info), indices]
function stradaMeshes(b64) {
  const buf = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
  let p = 0;
  return Array.from({ length: 11 }, () => {
    const [n, ni] = new Uint32Array(buf, p, 2); p += 8;
    const v = new Float32Array(buf, p, n * 12); p += n * 48;
    const idx = new Uint32Array(buf, p, ni); p += ni * 4;
    return { v, idx };
  });
}

function stradaGeo(pos, nor, uv, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// one tree as bark and leaves; the far version keeps every fourth spray, made larger, and only the thick wood
function stradaTree({ v, idx }, far) {
  const parts = { bark: [[], [], [], []], leaf: [[], [], [], []] };
  const push = (part, tri, grow, c) => {
    for (const i of tri) {
      const o = i * 12, ao = v[o + 9], tone = v[o + 10];
      for (let k = 0; k < 3; k++) part[0].push(c ? c[k] + (v[o + k] - c[k]) * grow : v[o + k]);
      part[1].push(v[o + 3], v[o + 4], v[o + 5]); part[2].push(v[o + 6], v[o + 7]);
      const l = part === parts.leaf ? (0.5 + 0.5 * ao) * tone : ao * tone;
      part[3].push(l, l, l);
    }
  };
  const leaves = [];
  let birch = false;
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]], mode = v[tri[0] * 12 + 8];
    if (mode > 1.5) { leaves.push(tri); continue; }
    if (mode > 0.5) birch = true;
    if (far) { // twigs cannot be seen from a hundred metres
      const a = tri[0] * 12, b = tri[1] * 12, c = tri[2] * 12;
      // height counts too: a trunk's triangles are tall and narrow
      const edge = (i, j) => Math.abs(v[i] - v[j]) + Math.abs(v[i + 1] - v[j + 1]) + Math.abs(v[i + 2] - v[j + 2]);
      const span = Math.max(edge(a, b), edge(a, c), edge(b, c));
      if (span < (far > 1 ? 1.1 : 0.55)) continue;
    }
    push(parts.bark, tri, 1, null);
  }
  for (let i = 0; i < leaves.length; i += 2) {
    if (far && (i / 2) % (far > 1 ? 16 : 7)) continue;
    const pair = leaves.slice(i, i + 2);
    let c = null;
    if (far) { c = [0, 0, 0]; for (const tri of pair) for (const j of tri) for (let k = 0; k < 3; k++) c[k] += v[j * 12 + k] / (pair.length * 3); }
    for (const tri of pair) push(parts.leaf, tri, far > 1 ? 3.8 : far ? 2.5 : 1, c);
  }
  if (far) parts.bark = stradaWeld(parts.bark, far > 1 ? 0.3 : 0.16, far > 1 ? 3 : 1.4);
  return { birch, bark: stradaGeo(...parts.bark), leaf: stradaGeo(...parts.leaf) };
}

// merges wood that shares a cell (tall cells, so trunks stay round) and drops the triangles that fold flat
function stradaWeld([pos, nor, uv, col], wide, tall) {
  const cells = new Map(), out = [[], [], [], []], key = [];
  for (let i = 0; i < pos.length / 3; i++) {
    const k = Math.round(pos[i * 3] / wide) + ',' + Math.round(pos[i * 3 + 1] / tall) + ',' + Math.round(pos[i * 3 + 2] / wide);
    let c = cells.get(k);
    if (!c) cells.set(k, c = [0, 0, 0, 0]);
    for (let j = 0; j < 3; j++) c[j] += pos[i * 3 + j];
    c[3]++; key[i] = k;
  }
  const seen = new Set();
  for (let t = 0; t < key.length; t += 3) {
    const [a, b, c] = [key[t], key[t + 1], key[t + 2]];
    if (a === b || b === c || a === c) continue;
    const id = [a, b, c].sort().join('|');
    if (seen.has(id)) continue;
    seen.add(id);
    for (let i = t; i < t + 3; i++) {
      const m = cells.get(key[i]);
      out[0].push(m[0] / m[3], m[1] / m[3], m[2] / m[3]);
      out[1].push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); out[2].push(uv[i * 2], uv[i * 2 + 1]); out[3].push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]);
    }
  }
  return out;
}

// welded, optionally cut once finer, and roughened, so a bank is a broken outcrop instead of a few flat slabs
function stradaRock({ v, idx }, fine) {
  const verts = [], seen = new Map(), tris = [];
  const add = (x, y, z) => {
    const k = Math.round(x * 200) + ',' + Math.round(y * 200) + ',' + Math.round(z * 200);
    if (!seen.has(k)) { seen.set(k, verts.length); verts.push([x, y, z]); }
    return seen.get(k);
  };
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => { const o = idx[t + k] * 12; return add(v[o] * 1.25, v[o + 1] * 0.85, v[o + 2] * 1.05); });
    if (!fine) { tris.push(a, b, c); continue; }
    const mid = (i, j) => add(...verts[i].map((x, n) => (x + verts[j][n]) / 2));
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    tris.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const pos = [];
  for (const [x, y, z] of verts) {
    const bump = 1 + 0.09 * Math.sin(x * 5.1 + y * 3.3) * Math.sin(z * 4.7 - y * 2.1) + (fine ? 0.05 * Math.sin(x * 11 - z * 9) * Math.sin(y * 13 + x * 4) : 0);
    pos.push(x * bump, y * bump, z * bump);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(tris);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// photographed stone laid on by world position from three sides, so it keeps its grain however far a rock is stretched
function stradaRockMaterial() {
  const load = url => { const t = new THREE.TextureLoader().load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const map = load(window.PASSO_ROCK.map), normal = load(window.PASSO_ROCK.normal);
  map.encoding = THREE.sRGBEncoding;
  const rock = new THREE.MeshPhongMaterial({ color: 0x9c9e90, shininess: 6, specular: 0x0a0c0a, emissive: 0x11140e });
  rock.onBeforeCompile = sh => {
    sh.uniforms.rockMap = { value: map }; sh.uniforms.rockNormal = { value: normal };
    sh.vertexShader = 'varying vec3 vRockAt, vRockFace;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  { mat4 place = modelMatrix * instanceMatrix;
    mat3 turn = mat3(place);
    vRockAt = (place * vec4(transformed, 1.0)).xyz;
    // divide by the squared scale, or normals lean the wrong way on a stretched rock
    vRockFace = turn * (objectNormal / vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2]))); }`);
    sh.fragmentShader = 'uniform sampler2D rockMap, rockNormal; varying vec3 vRockAt, vRockFace;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
  vec3 face = normalize(vRockFace), lay = pow(abs(face), vec3(4.0)), at = vRockAt * 0.23;
  lay /= lay.x + lay.y + lay.z;
  vec3 stone = mapTexelToLinear(texture2D(rockMap, at.zy)).rgb * lay.x + mapTexelToLinear(texture2D(rockMap, at.xz)).rgb * lay.y + mapTexelToLinear(texture2D(rockMap, at.xy)).rgb * lay.z;
  float moss = smoothstep(0.35, 0.8, face.y + 0.22 * sin(vRockAt.x * 0.9) * sin(vRockAt.z * 1.1 + vRockAt.y));
  diffuseColor.rgb *= mix(stone * 1.08, stone * vec3(0.5, 0.92, 0.28), moss) * mix(0.62, 1.0, smoothstep(0.0, 1.4, vRockAt.y));`)
      .replace('#include <normal_fragment_maps>', `
  { vec3 x = texture2D(rockNormal, at.zy).xyz * 2.0 - 1.0, y = texture2D(rockNormal, at.xz).xyz * 2.0 - 1.0, z = texture2D(rockNormal, at.xy).xyz * 2.0 - 1.0;
    vec3 bent = face + vec3(0.0, x.y, x.x) * lay.x + vec3(y.x, 0.0, y.y) * lay.y + vec3(z.x, z.y, 0.0) * lay.z;
    normal = normalize(mat3(viewMatrix) * bent); }`);
  };
  // r122 only declares mapTexelToLinear when a map is set
  rock.map = map;
  rock.customProgramCacheKey = () => 'strada-rock';
  return rock;
}

function stradaCard(cell, size) {
  const pos = [], uv = [], nor = [], col = [], idx = [];
  const fern = cell === 6, planes = fern ? 7 : cell === 7 ? 2 : 3, spans = fern ? 5 : 2;
  const u0 = cell % 4 * 0.25 + 0.0007, v0 = 0.75 - Math.floor(cell / 4) * 0.25 + 0.0007;
  const half = fern ? 0.37 : 0.5, top = cell === 9 || cell === 10 ? 0.837 : fern ? 1 : 0.89;
  for (let i = 0; i < planes; i++) {
    const a = fern ? i * 2.399 : i / planes * Math.PI, u = Math.cos(a), w = Math.sin(a);
    for (let k = 0; k <= spans; k++) {
      const t = k === spans ? top : k / spans, j = pos.length / 3;
      for (const x of [-half, half]) {
        let side = x, h = t, reach;
        if (fern) { const c = i / planes; h = t * (0.723 + 0.623 * c) - t * t * (0.606 - 0.161 * c); reach = t * (0.831 - 0.568 * c) + t * t * 0.104; side = x * 0.371; }
        else { reach = (i === 0 ? -0.18 : i === 1 ? 0.214 : 0.024) * t * t; side *= 1 - 0.137 * t * t; h *= 1 - i * 0.078; }
        pos.push((u * side + w * reach) * size, h * size, (w * side - u * reach) * size);
        nor.push(u * side, 0.35 + h * 0.6, w * side);
        uv.push(u0 + (0.5 + x) * 0.2486, v0 + t * 0.2486);
        const ao = fern ? 0.55 + 0.45 * t : 0.45 + t * 0.6;
        col.push(ao, ao, ao);
      }
      if (k) idx.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
  }
  const g = stradaGeo(pos, nor, uv, col);
  g.setIndex(idx);
  g.normalizeNormals();
  return g;
}

function stradaMaterials(atlas) {
  const tex = new THREE.TextureLoader().load(atlas);
  tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  const leaf = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: 0x2a2c14, emissiveMap: tex });
  // both faces of a spray share its rounded normal, so the back of a leaf is never a black card
  leaf.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.split('gl_FrontFacing').join('true'); };
  leaf.customProgramCacheKey = () => 'strada-leaf';
  const bark = (base, mark, marks, flat) => {
    const map = canvasTex(128, 256, (x, w, h) => {
      const r = localRand(w + marks);
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      for (let i = 0; i < marks; i++) { x.fillStyle = mark; x.globalAlpha = 0.3 + r() * 0.55; x.fillRect(r() * w, r() * h, flat ? 8 + r() * 34 : 2 + r() * 4, flat ? 1 + r() * 4 : 14 + r() * 50); }
      x.globalAlpha = 1;
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshLambertMaterial({ map, vertexColors: true, emissive: 0x17130e, emissiveMap: map });
  };
  return {
    leaf, bark: bark('#5a4a3a', '#1e1712', 260, false), birch: bark('#d6d2c6', '#2b2823', 90, true),
    rock: stradaRockMaterial(),
    depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.4, side: THREE.DoubleSide }),
  };
}

// one instanced mesh of the chosen instances of an existing batch
function stradaBatch(group, source, geo, mat, picks, tint) {
  const probe = new THREE.Matrix4();
  picks = picks.filter(i => { source.getMatrixAt(i, probe); return !inVillage(probe.elements[12], probe.elements[14]); });
  if (!picks.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, picks.length), m = new THREE.Matrix4(), c = new THREE.Color();
  picks.forEach((i, n) => {
    source.getMatrixAt(i, m); mesh.setMatrixAt(n, m);
    if (tint) { const k = ((i * 0.6180339) % 1); c.setRGB(0.86 + k * 0.28, 0.9 + ((k * 7) % 1) * 0.2, 0.8 + ((k * 13) % 1) * 0.22); mesh.setColorAt(n, c); }
  });
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
  group.add(mesh);
  return mesh;
}

function stradaPlant(scene, data) {
  const meshes = stradaMeshes(data.bin), models = [0, 1, 2, 3, 4].map(k => [stradaTree(meshes[k], 0), stradaTree(meshes[k], 1), stradaTree(meshes[k], 2)]);
  const rocks = [5, 6, 7, 8].map(k => stradaRock(meshes[k]));
  const cards = { fern: stradaCard(6, 1.7), grass: stradaCard(7, 1.25), flower: stradaCard(8, 1.1), shrub: stradaCard(9, 1.8), spurge: stradaCard(10, 1.45) };
  const outcrops = [5, 6, 7, 8].map(k => stradaRock(meshes[k], true));
  const M = stradaMaterials(data.atlas);
  // passo-lake.js's shore boulders, in the same stone as the banks instead of flat grey polygons
  const shore = new THREE.IcosahedronGeometry(1, 1); // hundreds of these, so 80 faces each
  { const P = shore.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.25 * Math.sin(x * 3.1 + y * 5.3) * Math.sin(z * 4.7 - y * 2.9); P.setXYZ(i, x * k, y * k, z * k); }
    shore.computeVertexNormals(); }
  scene.traverse(o => { if (o.isInstancedMesh && o.geometry.type === 'IcosahedronGeometry' && o.material.color && o.material.color.getHex() === C(0x7d7a70).getHex()) { o.geometry = shore; o.material = M.rock; } });
  // and its water mirrors the dark far shore at a low angle, not a warm haze that turns it to mud
  scene.traverse(o => { const u = o.isMesh && o.material.uniforms; if (u && u.uDeep && u.uGlow) { u.uGlow.value.setRGB(0.09, 0.17, 0.2); u.uSky.value.setRGB(0.2, 0.4, 0.66); } });
  const crowns = { ps_pineCrown: [3, 3, 3, 4], ps_birchCrown: [2], ps_oakCrown: [0, 1] };
  // measure the banks before planting: a trunk inside one would poke its branches out through the stone
  const banks = [], banked = new Map();
  for (const ch of CY.chunks) for (const mesh of ch.g.children) if (STRADA.key.get(mesh.geometry.uuid) === 'ps_rock' && mesh.isInstancedMesh) {
    const big = stradaClearRoad(mesh), m = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3();
    banked.set(mesh, big);
    big.forEach((b, i) => { if (!b) return; mesh.getMatrixAt(i, m); m.decompose(at, q, size); banks.push([at.x, at.z, (Math.min(size.x, size.z) * 0.95) ** 2]); });
  }
  const behindWall = (x, z) => { // the gallery spans of passo-sera.js: a tree this close would grow through the masonry
    const q = {};
    roadQuery(x, z, -1, q);
    return q.lat > 0 && q.lat < ROAD_HALF + 11 && [[280, 430], [2680, 2850]].some(([a, b]) => q.s > a - 7 && q.s < b + 7);
  };
  const inBank = (x, z) => behindWall(x, z) || banks.some(([bx, bz, r2]) => (x - bx) ** 2 + (z - bz) ** 2 < r2);
  for (const ch of CY.chunks) {
    for (const mesh of [...ch.g.children]) {
      const key = STRADA.key.get(mesh.geometry.uuid);
      if (!key || !mesh.isInstancedMesh) continue;
      const all = Array.from({ length: mesh.count }, (_, i) => i);
      if (/^ps_(pine|birch|oak)Trunk$/.test(key)) { ch.g.remove(mesh); continue; }
      if (crowns[key]) {
        const kinds = crowns[key], spot = new THREE.Matrix4();
        kinds.filter((k, i) => kinds.indexOf(k) === i).forEach(k => {
          const picks = all.filter(i => kinds[(i * 7 + 3) % kinds.length] === k && !(mesh.getMatrixAt(i, spot), inBank(spot.elements[12], spot.elements[14])));
          // only the row at the roadside is ever drawn in full; the rows behind it are always the light tree
          const m = new THREE.Matrix4(), q = {};
          const front = picks.filter(i => { mesh.getMatrixAt(i, m); roadQuery(m.elements[12], m.elements[14], -1, q); return Math.abs(q.lat) < ROAD_HALF + 7; });
          const back = picks.filter(i => !front.includes(i));
          [[front, 0], [front, 1], [back, -1]].forEach(([set, lod]) => { const tree = models[k][lod ? 1 : 0];
            for (const [geo, mat, leafy] of [[tree.bark, tree.birch ? M.birch : M.bark, false], [tree.leaf, M.leaf, true]]) {
              const out = stradaBatch(ch.g, mesh, geo, mat, set, leafy);
              if (!out) continue;
              // light trees throw no shadow on themselves, so tone them to match the full ones or the swap shows
              if (lod && leafy) { const a = out.instanceColor.array; for (let i = 0; i < a.length; i += 3) { a[i] *= 0.74; a[i + 1] *= 0.76; a[i + 2] *= 0.8; } }
              if (lod >= 0) out.userData.stradaLod = lod;
              if (!lod) { out.castShadow = true; if (leafy) out.customDepthMaterial = M.depth; }
            }
          });
        });
        ch.g.remove(mesh);
      } else if (key === 'ps_rock') {
        const big = banked.get(mesh);
        [rocks, outcrops].forEach((set, j) => set.forEach((geo, k) => { const out = stradaBatch(ch.g, mesh, geo, M.rock, all.filter(i => i % set.length === k && big[i] === !!j), false); if (out) out.castShadow = true; }));
        stradaCrest(ch.g, mesh, cards, M.leaf);
        ch.g.remove(mesh);
      } else if (key === 'ps_fern') {
        stradaBatch(ch.g, mesh, cards.fern, M.leaf, all, true);
        ch.g.remove(mesh);
      } else if (key === 'ps_shrub') {
        [cards.shrub, cards.spurge, cards.flower].forEach((geo, k) => stradaBatch(ch.g, mesh, geo, M.leaf, all.filter(i => (i * 5 + 1) % 3 === k), true));
        ch.g.remove(mesh);
      }
    }
  }
  stradaVerge(cards, M.leaf);
  stradaWoods(models, M);
  W.scene.traverse(o => { // the floor under the trees: mossy grass, not a flat wash
    if (!o.isMesh || !o.geometry.parameters || o.geometry.parameters.innerRadius !== 150 || typeof PHOTO_GRASS === 'undefined') return;
    const map = new THREE.TextureLoader().load(PHOTO_GRASS.map);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
    o.material = passoMeadow(map, false); // passo-hills.js: the same broken-up grass as the slopes
  });
}

// the forest going on behind the road: light trees well back, so no stretch ends in bare flat ground
function stradaWoods(models, M) {
  const r = localRand(13579), o = new THREE.Object3D(), R = (a, b) => a + (b - a) * r(), road = {};
  const chunks = new Map(CY.chunks.map(c => [c, [[], [], [], [], []]]));
  for (let s = 0; s < W.L; s += 11) for (const side of [-1, 1]) for (const [lo, hi] of [[27, 52], [58, 105]]) {
    const q = posAt(s + R(-4, 4), side * R(lo, hi));
    roadQuery(q.x, q.z, -1, road);
    if (Math.abs(road.lat) < 22 || inVillage(q.x, q.z, 34)) continue; // the lap folds back on itself here
    let best = null, d = Infinity;
    for (const c of CY.chunks) { const e = (c.x - q.x) ** 2 + (c.z - q.z) ** 2; if (e < d) { d = e; best = c; } }
    const roll = r(), kind = roll < 0.45 ? 3 : roll < 0.65 ? 0 : roll < 0.82 ? 1 : roll < 0.94 ? 2 : 4;
    o.position.set(q.x, -0.6 + (window.passoHill?.(q.x, q.z) || 0), q.z); o.rotation.set(0, R(0, TAU), 0); o.scale.setScalar(R(0.6, 1.15)); o.updateMatrix();
    chunks.get(best)[kind].push(o.matrix.clone());
  }
  const c = new THREE.Color();
  for (const [chunk, kinds] of chunks) kinds.forEach((list, k) => {
    if (!list.length) return;
    const tree = models[k][2];
    for (const [geo, mat, leafy] of [[tree.bark, tree.birch ? M.birch : M.bark, false], [tree.leaf, M.leaf, true]]) {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        const t = (i * 0.6180339 + k * 0.21) % 1;
        if (leafy) mesh.setColorAt(i, c.setRGB(0.6 + t * 0.2, 0.67 + ((t * 7) % 1) * 0.14, 0.62 + ((t * 13) % 1) * 0.16));
      });
      mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.userData.stradaWoods = true;
      chunk.g.add(mesh);
    }
  });
}

// boulders are placed by their centre: shrink any that would swell through the rail, and say which are big banks
function stradaClearRoad(mesh) {
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3(), road = {};
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, m); m.decompose(at, q, size);
    roadQuery(at.x, at.z, -1, road);
    const reach = Math.max(size.x, size.z) * 1.4, room = Math.max(Math.abs(road.lat) - ROAD_HALF - 1.9, 0.5);
    if (at.y < 5 && reach > room) { size.multiplyScalar(room / reach); at.y *= room / reach; mesh.setMatrixAt(i, m.compose(at, q, size)); }
    // on a gallery roof the rougher stone must sit wholly above the slab, or it shows through the ceiling
    if (at.y >= 5 && Math.abs(road.lat) < ROAD_HALF + 8) { at.y = Math.max(at.y, 7.5 + size.y); mesh.setMatrixAt(i, m.compose(at, q, size)); }
    return size.y > 3;
  });
}

// ferns and shrubs rooted along the top of each rock, so the banks read as overgrown cuttings
function stradaCrest(group, rocks, cards, mat) {
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3(), o = new THREE.Object3D();
  const list = [[], []], road = {};
  for (let i = 0; i < rocks.count; i++) {
    rocks.getMatrixAt(i, m); m.decompose(at, q, size);
    if (size.y < 1.8 || inVillage(at.x, at.z)) continue; // small boulders stay bare, and a rock that is not drawn grows nothing
    for (let k = 0; k < 4; k++) {
      const h = (i * 7.31 + k * 3.17) % 1, a = (i * 2.4 + k * 1.9) % TAU, out = 0.25 + h * 0.5;
      o.position.set(at.x + Math.cos(a) * size.x * out, at.y + size.y * 0.74 * Math.sqrt(1 - out * out), at.z + Math.sin(a) * size.z * out);
      roadQuery(o.position.x, o.position.z, -1, road);
      if (Math.abs(road.lat) < ROAD_HALF + 2.5 || inVillage(o.position.x, o.position.z)) continue;
      o.rotation.set(0, a, 0); o.scale.setScalar(0.9 + h * 1.3); o.updateMatrix();
      list[k % 2].push(o.matrix.clone());
    }
  }
  list.forEach((part, j) => {
    if (!part.length) return;
    const mesh = new THREE.InstancedMesh(j ? cards.shrub : cards.fern, mat, part.length), c = new THREE.Color();
    part.forEach((e, i) => { const k = (i * 0.6180339) % 1; mesh.setMatrixAt(i, e); mesh.setColorAt(i, c.setRGB(0.8 + k * 0.25, 0.9 + ((k * 7) % 1) * 0.15, 0.78)); });
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh);
  });
}

// tufts of grass and fern thick along the verge, both sides, the whole lap
function stradaVerge(cards, mat) {
  const r = localRand(86420), o = new THREE.Object3D(), R = (a, b) => a + (b - a) * r();
  const chunks = new Map(CY.chunks.map(c => [c.g, []]));
  for (let s = 1; s < W.L; s += 1.5) for (const side of [-1, 1]) {
    const q = posAt(s + R(-0.7, 0.7), side * (ROAD_HALF + R(0.75, 4.6)));
    if (inVillage(q.x, q.z)) continue;
    let best = null, d = Infinity;
    for (const c of CY.chunks) { const e = (c.x - q.x) ** 2 + (c.z - q.z) ** 2; if (e < d) { d = e; best = c; } }
    o.position.set(q.x, -0.04, q.z); o.rotation.set(0, R(0, TAU), 0); o.scale.setScalar(R(0.55, 1.25)); o.updateMatrix();
    chunks.get(best.g).push({ m: o.matrix.clone(), fern: r() < 0.16 });
  }
  for (const [g, list] of chunks) for (const [geo, want] of [[cards.grass, false], [cards.fern, true]]) {
    const part = list.filter(e => e.fern === want);
    if (!part.length) continue;
    const mesh = new THREE.InstancedMesh(geo, mat, part.length);
    // every batch on the leaf material needs colours: one without, after one with, breaks the draw
    const c = new THREE.Color();
    part.forEach((e, i) => { const k = (i * 0.6180339) % 1; mesh.setMatrixAt(i, e.m); mesh.setColorAt(i, c.setRGB(0.88 + k * 0.24, 0.92 + ((k * 7) % 1) * 0.16, 0.84)); });
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.stradaSmall = true;
    g.add(mesh);
  }
}

// full trees near the car, light ones beyond; verge tufts only where they can be seen
cullChunks = (base => function (view, far, detail) {
  base(view, far, detail);
  if (!W.map.passo) return;
  const p = view.position;
  for (const c of CY.chunks) {
    if (!c.g.visible) continue;
    const d = Math.hypot(c.x - p.x, c.z - p.z), lod = d < STRADA.NEAR && detail >= 100 ? 0 : 1;
    for (const m of c.g.children) {
      if (m.userData.stradaLod !== undefined) m.visible = m.userData.stradaLod === lod;
      else if (m.userData.stradaSmall) m.visible = d < 110 && detail >= 100;
      else if (m.userData.stradaWoods) m.visible = d < 260 && detail >= 100; // not worth a place in the mirror or the road
    }
  }
})(cullChunks);
