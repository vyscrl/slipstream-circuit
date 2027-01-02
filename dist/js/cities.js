'use strict';
// ---------- shared lazy loader for baked CC BY 4.0 harbour & sky models (dist/models/props.js) ----------
const PROPS = { ready: false, loading: false, wait: [], cache: {} };
function loadPropModels(cb) {
  if (typeof heavyGeometry !== 'function') return;
  if (PROPS.ready) { cb(PROPS.cache); return; }
  PROPS.wait.push(cb);
  if (PROPS.loading) return;
  PROPS.loading = true;
  const s = document.createElement('script');
  s.src = 'models/props.js';
  s.onload = () => {
    const raw = window.PROP_MODELS; delete window.PROP_MODELS;
    if (!raw) { PROPS.loading = false; return; }
    for (const k of Object.keys(raw)) {
      const d = raw[k];
      const geo = heavyGeometry(d.body, 0, d.unit || 500);
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.18, side: THREE.DoubleSide });
      if (d.tex) {
        new THREE.TextureLoader().load(d.tex, map => { map.flipY = false; map.encoding = THREE.sRGBEncoding; map.anisotropy = 4; mat.map = map; mat.needsUpdate = true; });
      }
      PROPS.cache[k] = { geo, mat };
    }
    PROPS.ready = true;
    while (PROPS.wait.length) PROPS.wait.shift()(PROPS.cache);
  };
  s.onerror = () => { PROPS.loading = false; };
  document.head.appendChild(s);
}

// ---------- the five cities: street names, where the water, bridge and landmarks sit, and what only that city has ----------
// Positions are lap fractions; side -1 is left of the road, 1 is right.
// reserved: [fraction, side, half frontage m]; open: [from, to, side] with no buildings; water: the open spans that face sea.
const CITIES = {
  nyc: {
    tints: ['#ffffff', '#d8d2c6', '#c6a28c', '#aebbc0'], bridge: { at: 0.58, style: 'brooklyn' },
    zones: [[0, 'CENTRAL PARK SOUTH', 'W 59 St'], [0.04, 'TIMES SQUARE', '7 Av & W 45 St'], [0.12, 'MIDTOWN EAST', 'E 42 St'], [0.22, 'FIFTH AVENUE', 'W 34 St'], [0.31, 'FLATIRON', 'Broadway & E 23 St'],
      [0.40, 'FDR DRIVE', 'East River'], [0.55, 'BROOKLYN BRIDGE', 'Brooklyn bound'], [0.64, 'DUMBO', 'Water St'], [0.78, 'DOWNTOWN', 'Wall St'], [0.90, 'CENTRAL PARK SOUTH', 'W 59 St']],
    reserved: [[0.07, -1, 30], [0.15, -1, 42], [0.18, 1, 50], [0.25, -1, 48], [0.335, -1, 36]],
    open: [[0, 0.0195, 1], [0.90, 1.02, -1], [0.40, 0.55, 1], [0.64, 0.76, 1]], water: [[0.40, 0.55, 1], [0.64, 0.76, 1]],
    build(scene, M, L, put) {
      put(timesSquare, 0.07, -23);
      const chFallback = landmark(scene, M, 0.15 * L, -30); chrysler(chFallback); chFallback.done();
      put(grandCentral, 0.18, 26); put(empireState, 0.25, -33);
      const flFallback = landmark(scene, M, 0.335 * L, -30); flatiron(flFallback); flFallback.done();
      centralPark(scene, M, L * 0.90, L * 1.018);
      buildNycKit(scene, M);
      skylineAcross(put, [0.44, 0.50, 0.70], 1, 230);
      // Liberty Island star-fort seawall pedestal + floodlights in the East River bay
      put(t => {
        t.cyl('stone', 22, 26, 5.2, 0, 1.4, 0, 10);
        t.cyl('paving', 20, 21, 0.8, 0, 4.2, 0, 10);
        t.cyl('granite', 9, 11.5, 16, 0, 12.2, 0, 8);
        t.box('lit', 6, 0.4, 6, 0, 20.4, 0);
      }, 0.475, 175);
      // Lazy-load real CC BY 4.0 Statue of Liberty, Chrysler Building & Flatiron Building
      if (typeof heavyGeometry === 'function') {
        const s = document.createElement('script');
        s.src = 'models/nyc-landmarks.js';
        s.onload = () => {
          const raw = window.NYC_LANDMARKS; delete window.NYC_LANDMARKS;
          if (!raw) return;
          const make = (d, col, rough, met) => {
            const geo = heavyGeometry(d.body, 0, d.unit || 150);
            const mat = new THREE.MeshStandardMaterial({ color: col, vertexColors: true, roughness: rough, metalness: met, side: THREE.DoubleSide });
            if (d.tex) new THREE.TextureLoader().load(d.tex, map => { map.flipY = false; map.encoding = THREE.sRGBEncoding; map.anisotropy = 4; mat.map = map; mat.needsUpdate = true; });
            return new THREE.Mesh(geo, mat);
          };
          if (raw.liberty) {
            const q = posAt(0.475 * L, 175), m = make(raw.liberty, 0xffffff, 0.62, 0.18);
            m.position.set(q.x, 20.0, q.z);
            m.rotation.y = Math.atan2(-q.tx, -q.tz) + Math.PI * 0.35;
            scene.add(m);
          }
          if (raw.chrysler) {
            const q = posAt(0.15 * L, -32), m = make(raw.chrysler, 0xffffff, 0.42, 0.45);
            m.position.set(q.x, 0, q.z);
            m.rotation.y = Math.atan2(-q.tx, -q.tz);
            chFallback.group.visible = false;
            scene.add(m);
          }
          if (raw.flatiron) {
            const q = posAt(0.335 * L, -32), m = make(raw.flatiron, 0xd8c8b0, 0.78, 0.06);
            m.position.set(q.x, 0, q.z);
            m.rotation.y = Math.atan2(-q.tx, -q.tz) + Math.PI;
            flFallback.group.visible = false;
            scene.add(m);
          }
        };
        document.head.appendChild(s);
      }
    },
  },
  tokyo: {
    tints: ['#ffffff', '#d8d2c6', '#aebbc0', '#c2c8d8'],
    zones: [[0, '新宿  SHINJUKU', '甲州街道 Koshu-kaido'], [0.09, '西新宿  NISHI-SHINJUKU', '都庁通り Tocho-dori'], [0.18, '歌舞伎町  KABUKICHO', '靖国通り Yasukuni-dori'], [0.30, '渋谷  SHIBUYA', '道玄坂 Dogenzaka'],
      [0.48, '首都高  SHUTO C1', '環状線 Inner Loop'], [0.58, '芝公園  SHIBA PARK', '桜田通り Sakurada-dori'], [0.74, '六本木  ROPPONGI', '外苑東通り'], [0.86, '銀座  GINZA', '中央通り Chuo-dori']],
    reserved: [[0.12, -1, 55], [0.34, -1, 34], [0.36, 1, 30], [0.63, -1, 62]],
    open: [[0.655, 0.72, -1]], water: [],
    build(scene, M, L, put) {
      put(tocho, 0.12, -34); put(kabukichoGate, 0.21, 0); put(shibuya109, 0.34, -25); put(qfront, 0.36, 24); put(tokyoTower, 0.63, -44);
      scramble(scene, 0.35 * L); centralPark(scene, M, L * 0.655, L * 0.70);
      for (let s = 190; s < L; s += 260) if (Math.abs(wrapS(s - 0.21 * L)) > 60 && Math.abs(wrapS(s - 0.35 * L)) > 60) overpass(scene, M, s);
      expressway(scene, M, 0.44 * L, 0.56 * L); expressway(scene, M, 0.90 * L, 0.99 * L);
    },
  },
  sf: {
    tints: ['#ffffff', '#e8ddc8', '#c8d8d0', '#e0c0b0'], bridge: { at: 0.62, style: 'golden' },
    zones: [[0, 'FINANCIAL DISTRICT', 'Montgomery St'], [0.11, 'EMBARCADERO', 'The Embarcadero'], [0.19, 'PACIFIC HEIGHTS', 'Steiner St'], [0.27, 'MARINA', 'Lombard St'],
      [0.36, 'BAYFRONT', 'Marina Blvd'], [0.58, 'GOLDEN GATE BRIDGE', 'US 101 North'], [0.66, 'MARIN HEADLANDS', 'Conzelman Rd'], [0.86, 'SAN DIEGO HARBOR', 'N Harbor Dr']],
    reserved: [[0.07, -1, 46], [0.14, 1, 62], [0.22, -1, 44], [0.30, 1, 44]],
    open: [[0.36, 0.55, 1], [0.66, 0.86, -1], [0.66, 0.86, 1], [0.87, 0.97, 1]], water: [[0.36, 0.55, 1], [0.87, 0.97, 1]],
    build(scene, M, L, put) {
      put(transamerica, 0.07, -34); put(ferryBuilding, 0.14, 26); put(paintedLadies, 0.22, -22); put(palaceOfFineArts, 0.30, 32);
      marinHeadlands(scene, M, L * 0.67, L * 0.85);
      skylineAcross(put, [0.42, 0.91], 1, 240);
    },
  },
  rio: {
    tints: ['#ffffff', '#f4e2c0', '#f0c8b0', '#cfe4dc', '#e8d8f0'],
    zones: [[0, 'COPACABANA', 'Av. Atlântica'], [0.15, 'URCA', 'Av. Pasteur'], [0.30, 'BOTAFOGO', 'Praia de Botafogo'], [0.40, 'COSME VELHO', 'Rua Cosme Velho'],
      [0.56, 'LAPA', 'Arcos da Lapa'], [0.72, 'ATERRO DO FLAMENGO', 'Av. Infante Dom Henrique'], [0.92, 'LEME', 'Av. Atlântica']],
    reserved: [[0.65, -1, 46]],
    open: [[0.02, 0.29, 1], [0.37, 0.52, -1], [0.72, 0.91, 1]], water: [], // beach() lays its own sea
    build(scene, M, L, put) {
      put(sugarloaf, 0.17, 270); put(redeemer, 0.465, -270); put(lapaArches, 0.65, -30); put(sugarloaf, 0.83, 330);
      for (const [a, b] of [[0.02, 0.29], [0.72, 0.91]]) beach(scene, M, a * L, b * L, 1);
      centralPark(scene, M, L * 0.375, L * 0.515);
      skylineAcross(put, [0.10, 0.24, 0.80], 1, 420);
    },
  },
  miami: {
    tints: ['#ffffff', '#ffd8d0', '#cdeee2', '#fff0c8', '#dcd4f4'],
    zones: [[0, 'OCEAN DRIVE', 'South Beach'], [0.24, 'COLLINS AVE', 'Mid-Beach'], [0.44, 'MACARTHUR CAUSEWAY', 'A1A West'], [0.66, 'BRICKELL', 'Brickell Ave'], [0.84, 'WYNWOOD', 'NW 2nd Ave']],
    reserved: [],
    open: [[0.015, 0.23, 1], [0.015, 0.23, -1], [0.45, 0.63, -1], [0.45, 0.63, 1]], water: [[0.45, 0.63, -1], [0.45, 0.63, 1]],
    build(scene, M, L, put) {
      let k = 0;
      for (let s = L * 0.02; s < L * 0.225; s += 27, k++) { const t = landmark(scene, M, s + 13, WALK + 9); decoHotel(t, k); t.done(); }
      beach(scene, M, L * 0.015, L * 0.23, -1);
      for (let s = L * 0.04; s < L * 0.22; s += 130) put(lifeguard, s / L, -27);
      skylineAcross(put, [0.49, 0.54, 0.59], 1, 300); skylineAcross(put, [0.12], -1, 520);
      skylineAcross(put, [0.47, 0.61], -1, 390); // Brickell across the other side of the causeway
    },
  },
};
const CITY = () => CITIES[W.map.city];
const lapF = s => (((s / W.L) % 1) + 1) % 1;
const inSpan = (f, a, b, m = 0) => (f > a - m && f < b + m) || (b > 1 && f < b - 1 + m);
const APPROACH = 100; // open forecourt before each landmark so it reads from the driver's seat

function placeZone(s) {
  const f = lapF(s), zones = CITY().zones; let z = zones[zones.length - 1];
  for (const q of zones) if (f >= q[0]) z = q;
  return { name: z[1], street: z[2], city: W.map.city };
}
function goldenGate(s, margin = 0) { // on the bridge span, whichever bridge this city has
  const b = W.map.city && CITY().bridge;
  return !!b && Math.abs(wrapS(s - b.at * W.L)) < 210 + margin;
}
function placeClear(s, side, margin = 0) { // true where a generic frontage must not be built
  if (!W.map.city) return false;
  const f = lapF(s), m = margin / W.L, c = CITY();
  return c.open.some(([a, b, k]) => k === side && inSpan(f, a, b, m)) ||
    c.reserved.some(([at, k, half]) => { const d = wrapS(s - at * W.L); return k === side && d > -(half + APPROACH) - margin && d < half + margin; });
}
// natural or waterfront ground: no kerbside crowd or paving behind the wall
function placeHeadlands(s) {
  if (!W.map.city) return false;
  const f = lapF(s);
  return W.map.city === 'sf' ? inSpan(f, 0.66, 0.86) : W.map.city === 'miami' && inSpan(f, 0.45, 0.63);
}

function waterRibbon(scene, from, to, side, near = WALK + 0.6, far = 420) {
  if (!W.seaMat) W.seaMat = new THREE.MeshStandardMaterial({ color: C(0x051a28), normalMap: W.waterMat.normalMap, normalScale: new THREE.Vector2(0.18, 0.18), roughness: 0.12, metalness: 0, envMapIntensity: 0, emissive: C(0x07131f) });
  const a = side > 0 ? near : -far, b = side > 0 ? far : -near;
  const uTiles = Math.max(2, Math.round((far - near) / 28)); // isotropic 28m wave tiling across the whole channel
  scene.add(new THREE.Mesh(ribbon(a, b, -0.05, -0.05, 0, uTiles, 28, false, Math.floor(from / W.ds), Math.ceil(to / W.ds)), W.seaMat));
}

// ---------- shared pieces ----------
// Queue waterfront far-shore clusters for buildSkyline() so they share the photographed-facade shader & instanced batches
// (zero extra draw calls, rich silhouettes, anchored seawalls + shoreline promenade lamps).
function skylineAcross(put, fractions, side, dist) {
  const list = (W.farShores || (W.farShores = []));
  const boatSpots = [];
  fractions.forEach((f, i) => {
    const q = posAt(f * W.L, side * dist);
    const ang = Math.atan2(-side * q.tz, side * q.tx);
    list.push({ f, side, dist, x: q.x, z: q.z, a: ang, seed: 400 + i * 37 + (side > 0 ? 3 : 9) });
    // Queue real CC BY 4.0 moored harbour boats (Batuhan13 fisher_boat) in world space for 1 InstancedMesh draw
    const cs = Math.cos(ang), sn = Math.sin(ang);
    for (const [bx, bz, sc, ry] of [[-96, 86, 1.15, 0.12], [6, 98, 1.45, -0.08], [94, 82, 0.98, 0.18]]) {
      boatSpots.push([q.x + bx * cs + bz * sn, q.z - bx * sn + bz * cs, ang + ry + Math.PI / 2, sc]);
    }
    // Continuous coastal landfill quay apron, stepped seawall, wet tidal band, riprap toe & marina piers
    // Spans z = -115..+52 so BOTH rows of far-shore towers sit on solid ground instead of flat water.
    const isMiami = W.map.city === 'miami';
    put(t => {
      t.box('stone', 336, 5.2, 168, 0, 1.0, -32);           // solid landfill apron under both tower rows
      t.box('paving', 338, 0.85, 170, 0, 3.85, -32);        // promenade & city-block podium deck
      t.box('stone', 338, 5.4, 3.2, 0, 1.4, 51.6);          // vertical granite/concrete seawall bulkhead
      t.box('dark', 340, 1.5, 1.6, 0, 0.55, 53.0);          // dark wet tidal waterline band
      t.box('dark', 340, 0.55, 0.85, 0, 4.55, 52.8);        // waterfront parapet coping cap
      if (isMiami) t.box('coolLit', 332, 0.16, 0.25, 0, 4.22, 53.3); // subtle Miami seawall cove LED
      // Timber fender pilings & riprap blocks softening the seawall-to-water transition
      for (let x = -156; x <= 156; x += 13) {
        t.cyl('trunk', 0.34, 0.38, 5.2, x, 1.3, 54.0, 6);
        if ((x / 13 | 0) % 2 === 0) t.box('stone', 4.4, 1.6, 3.0, x + 6.5, 0.15, 54.2, 0.12);
      }
      // Warm dockside lamp posts (coral/amber glow on waterfront)
      for (let x = -140; x <= 140; x += 26) {
        t.cyl('dark', 0.16, 0.22, 5.4, x, 6.8, 49.5, 6);
        t.box(isMiami && ((x / 26 | 0) % 2 === 0) ? 'coolLit' : 'lit', 0.65, 0.36, 0.65, x, 9.6, 49.5);
      }
      // Architectural harbour ferry terminal pavilions grounded on the promenade deck
      for (const tx of [-84, 72]) {
        t.box('slate', 36, 8.4, 14, tx, 8.3, 42);
        t.box('pane', 33, 4.2, 0.35, tx, 7.8, 49.05);
        t.box(isMiami ? 'coolLit' : 'amber', 32, 0.55, 0.38, tx, 5.9, 49.1);
        for (let mx = -15; mx <= 15; mx += 5) t.box('dark', 0.65, 7.8, 0.7, tx + mx, 8.2, 49.1);
        t.box('steel', 40, 0.75, 17, tx, 12.7, 42);
      }
      // Marina finger piers jutting out from the seawall bulkhead into the channel
      for (const px of [-54, 24, 110]) {
        t.box('paving', 7.4, 0.65, 38, px, 2.3, 70);
        t.box('dark', 7.6, 0.28, 0.35, px, 2.75, 88.9);
        for (let z = 56; z <= 86; z += 7.5) for (const dx of [-3.2, 3.2]) t.cyl('trunk', 0.35, 0.35, 4.8, px + dx, 0.4, z, 6);
        t.cyl('dark', 0.12, 0.16, 4.2, px, 4.6, 86, 5);
        t.box(isMiami ? 'coolLit' : 'amber', 0.55, 0.55, 0.55, px, 6.8, 86);
      }
    }, f, side * dist);
  });
  if (boatSpots.length) loadPropModels(p => {
    const b = p.boat; if (!b) return;
    // This baked hull runs along +Y with +Z up. Bring it into the game's
    // Y-up frame and center it along its length before placing the moorings.
    const hull = b.geo.clone().rotateX(-Math.PI / 2);
    hull.computeBoundingBox();
    const center = hull.boundingBox.getCenter(new THREE.Vector3());
    hull.translate(-center.x, 0, -center.z);
    const im = new THREE.InstancedMesh(hull, b.mat, boatSpots.length), o = new THREE.Object3D();
    boatSpots.forEach(([x, z, ry, sc], i) => {
      const scale = sc * 0.48;
      o.position.set(x, 3.2 * scale, z);
      o.rotation.y = ry;
      o.scale.setScalar(scale);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.frustumCulled = false; W.scene.add(im);
  });
}
function cable(t, mat, a, b, sag, radius, n = 10) {
  let prev = a;
  for (let i = 1; i <= n; i++) { const u = i / n, p = a.clone().lerp(b, u); p.y -= sag * 4 * u * (1 - u); t.strut(mat, prev, p, radius); prev = p; }
}

// ---------- New York: Brooklyn Bridge, granite towers with twin pointed arches and a web of stays ----------
function brooklynBridge(scene, M, centre) {
  for (const offset of [-105, 105]) {
    const t = landmark(scene, M, centre + offset, 0);
    const gate = { a: 10.4, spring: 24, k: 0.65 };
    archWall(t, 'granite', 30, 56, 6.5, gate);
    for (const z of [-3.25, 3.25]) { archRing(t, 'granite', 1.2, 0.7, gate, 0, 0, z); archRing(t, 'granite', 0.55, 1.2, gate, 0, 0, z); }
    // stepped buttresses up the piers, then the corbelled cornice and cap
    for (const x of [-12.8, 12.8]) {
      t.box('granite', 3.2, 20, 8.6, x, 10); t.box('granite', 2.6, 24, 7.8, x, 32); t.box('granite', 2, 10, 7.2, x, 49);
      course(t, 'granite', 3.2, 8.6, x, 20, 0, 0.3); course(t, 'granite', 2.6, 7.8, x, 44, 0, 0.3);
      // Cast-iron cable saddles crowning each tower pier
      t.box('steel', 1.4, 1.2, 3.6, x, 56.2, 0);
      t.cyl('steel', 0.55, 0.55, 3.8, x, 56.6, 0, 8);
    }
    course(t, 'granite', 30, 6.5, 0, 45, 0, 0.5); course(t, 'granite', 30, 6.5, 0, 55.6, 0, 1.1); t.box('granite', 30.5, 3, 7, 0, 57.8); course(t, 'granite', 30.5, 7, 0, 59.4, 0, 0.5);
    // Warm architectural uplight band tucked beneath the Gothic cornice
    t.box('lit', 28.4, 0.28, 7.3, 0, 54.35, 0);
    for (let x = -14; x <= 14.1; x += 1.4) for (const z of [-3.7, 3.7]) t.box('granite', 0.6, 0.8, 0.9, x, 54.9, z);
    for (const x of [-12.6, 12.6]) t.box('red', 0.6, 0.6, 0.6, x, 60);
    t.done();
  }
  const height = u => Math.abs(u) <= 105 ? 8 + 49 * (u / 105) ** 2 : 57 - 0.52 * (Math.abs(u) - 105);
  for (let from = -210; from < 210; from += 70) {
    const t = landmark(scene, M, centre + from + 35, 0);
    t.group.position.set(0, 0, 0); t.group.rotation.y = 0;
    const at = (u, lat, y) => { const q = posAt(centre + u, lat); return V3(q.x, y, q.z); };
    for (const lat of [-12.6, 12.6]) for (let u = from; u < from + 70; u += 7) {
      t.strut('steel', at(u, lat, height(u)), at(u + 7, lat, height(u + 7)), 0.3);
      t.strut('steel', at(u, lat, 1.1), at(u, lat, height(u)), 0.05);
      // Iconic Brooklyn Bridge necklace lights along the parabolic main suspension cables
      if (height(u) > 6) t.add('lit', new THREE.SphereGeometry(0.24, 5, 4).translate(...at(u, lat, height(u) + 0.42).toArray()));
      const tower = u < 0 ? -105 : 105;
      if (Math.abs(u - tower) < 70 && (u / 7 | 0) % 2 === 0) t.strut('steel', at(tower, lat, 56), at(u, lat, 1.2), 0.045); // diagonal stay
      t.strut('dark', at(u, lat * 0.85, 1.2), at(u + 7, lat * 0.85, 1.2), 0.1);
      t.strut('dark', at(u, lat * 0.85, 0), at(u, lat * 0.85, 1.2), 0.1);
    }
    for (let u = from; u < from + 70; u += 14) for (const lat of [-11, 11]) t.add('lit', new THREE.SphereGeometry(0.22, 6, 4).translate(...at(u, lat, 3.2).toArray()));
    t.done();
  }
  for (let u = -210; u < 210; u += 7) for (const side of [-1, 1]) { const q = posAt(centre + u + 3.5, side * 10.5); colliderAdd({ kind: 'box', x: q.x, z: q.z, hw: 0.14, hd: 3.65, c: q.tz, s: q.tx }); }
}

// ---------- Tokyo: stacked expressways ----------
function overpass(scene, M, s) { // a second deck crossing the street, lit underneath, with sound walls
  const t = landmark(scene, M, s, 0), y = 12 + (Math.floor(s / 260) % 2) * 3;
  t.box('paving', 34, 1.3, 11, 0, y);
  for (const z of [-5.4, 5.4]) { t.box('dark', 34, 1.5, 0.25, 0, y + 1.4, z); t.box('coolLit', 34, 0.12, 0.3, 0, y - 0.66, z); }
  for (const x of [-14, 14]) { t.box('paving', 1.6, y, 2.4, x, y / 2); t.box('paving', 4, 0.9, 3, x, y - 1.1); colliderAdd({ kind: 'circle', x: t.q.x + t.q.tz * x, z: t.q.z - t.q.tx * x, r: 1 }); }
  const shutoSign = canvasTex(1024, 224, c => {
    const g = c.createLinearGradient(0, 0, 0, 224);
    g.addColorStop(0, '#1054a8'); g.addColorStop(1, '#0b3872');
    c.fillStyle = g; c.fillRect(0, 0, 1024, 224);
    c.strokeStyle = '#f4f8f4'; c.lineWidth = 10; roundRect(c, 10, 10, 1004, 204, 18); c.stroke();
    c.fillStyle = '#e8c426'; roundRect(c, 34, 34, 128, 72, 10); c.fill();
    c.fillStyle = '#111824'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 44px sans-serif'; c.fillText('C1', 98, 72);
    c.fillStyle = '#f4f8f4'; c.textAlign = 'left'; c.font = '900 58px sans-serif'; c.fillText('首都高速  SHUTO EXPWY', 190, 74);
    c.fillStyle = 'rgba(244,248,244,0.65)'; c.fillRect(36, 122, 952, 4);
    c.textAlign = 'center'; c.font = '700 50px sans-serif'; c.fillText('渋谷 SHIBUYA ↑     銀座 GINZA →', 512, 172);
  }, { repeat: false, aniso: 16 });
  t.box('steel', 9.75, 2.25, 0.16, 3, y - 1.9, -5.52);
  t.panel(shutoSign, 9.5, 2.08, 3, y - 1.9, -5.62, Math.PI, 1.05);
  t.done();
}
function expressway(scene, M, from, to) { // a deck running above the right-hand lanes, with lamps and pillars
  for (let s = from; s < to; s += 14) {
    const t = landmark(scene, M, s + 7, 0);
    t.box('paving', 7.4, 1.1, 14.4, -8.6, 17);
    for (const x of [-12.2, -5]) t.box('dark', 0.25, 1.4, 14.4, x, 18.2);
    t.box('amber', 0.14, 0.14, 14.4, -5, 16.4); t.box('paving', 1.2, 16.4, 1.6, -12.8, 8.2); t.box('paving', 6.6, 0.9, 1.6, -9.4, 16);
    t.done();
    const q = posAt(s + 7, -12.8); colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 0.8 });
  }
}

// ---------- Rio ----------
function redeemer(t) { // Christ the Redeemer on the Corcovado, floodlit above the forest
  crag(t, 105, 94, 75, 0, -6, 0, 465);
  crag(t, 130, 46, 80, 65, -8, 14, 466);
  t.cyl('rock', 7, 20, 26, 0, 88, 0, 9);
  t.box('stone', 9, 9, 9, 0, 104);
  t.cyl('white', 2.3, 4.4, 25, 0, 121, 0, 12);                      // robe
  t.box('white', 33, 3.1, 3.2, 0, 130.5);                           // outstretched arms
  for (const x of [-9, 9]) t.box('white', 12, 4.6, 3, x * 0.62, 128.9); // sleeves
  for (const x of [-17.2, 17.2]) t.box('white', 2, 2.2, 1.4, x, 130.3);
  t.add('white', new THREE.SphereGeometry(2.3, 16, 12).scale(1, 1.2, 1).translate(0, 137, 0));
  t.add('lit', new THREE.TorusGeometry(8, 0.25, 6, 24).rotateX(Math.PI / 2).translate(0, 108.8, 0));
}
function sugarloaf(t) { // Pão de Açúcar and Morro da Urca joined by the cable car
  const dome = (x, rad, h) => t.add('granite', new THREE.LatheGeometry([[1, 0], [0.92, 0.22], [0.8, 0.48], [0.66, 0.7], [0.48, 0.87], [0.26, 0.97], [0.001, 1]].map(p => new THREE.Vector2(p[0] * rad, p[1] * h)), 18).translate(x, -2, 0));
  dome(0, 46, 150); dome(78, 44, 66); dome(-46, 26, 40);
  for (const [x, rad] of [[10, 58], [84, 55], [-50, 36]]) t.add('leaf', new THREE.IcosahedronGeometry(1, 2).scale(rad, 13, rad * 0.8).translate(x, 2, 8));
  cable(t, 'dark', V3(2, 149, 0), V3(78, 66, 0), 7, 0.3); cable(t, 'dark', V3(78, 66, 0), V3(150, 4, 10), 5, 0.3);
  for (const [x, y] of [[40, 100.5], [115, 30]]) { t.box('lit', 4, 3, 3, x, y); t.box('dark', 0.3, 3, 0.3, x, y + 3); }
  for (let k = 0; k < 40; k++) t.add('lit', new THREE.SphereGeometry(0.6, 4, 3).translate(-60 + k * 5, 2.5, 46 + Math.sin(k * 1.7) * 6)); // shore lights
  loadPropModels(p => {
    const s = p.sailboat; if (!s) return;
    const im = new THREE.InstancedMesh(s.geo, s.mat, 3), o = new THREE.Object3D();
    [[-70, 90, 0.35], [30, 120, -0.45], [105, 75, 0.9]].forEach(([x, z, ry], i) => {
      o.position.set(x, -0.35, z); o.rotation.set(0, ry, 0); o.scale.setScalar(1.25); o.updateMatrix();
      t.group.updateMatrixWorld(true);
      const wm = o.matrix.clone().premultiply(t.group.matrixWorld);
      im.setMatrixAt(i, wm);
    });
    im.frustumCulled = false; W.scene.add(im);
  });
}
function lapaArches(t) { // the white Carioca aqueduct, two tiers of arches with the tram on top
  const low = { a: 2.7, spring: 6.4 }, high = { a: 2.5, spring: 3.6 };
  for (let k = -6; k <= 6; k++) {
    const x = k * 7.4;
    archWall(t, 'white', 7.42, 10.4, 4.6, low, x); archWall(t, 'white', 7.42, 7.4, 4, high, x, 10.4);
    for (const z of [-2.3, 2.3]) archRing(t, 'white', 0.4, 0.3, low, x, 0, z);
    for (const z of [-2, 2]) archRing(t, 'white', 0.35, 0.3, high, x, 10.4, z);
    course(t, 'white', 1.9, 4.6, x + 3.7, 6.2, 0, 0.15);
  }
  course(t, 'white', 96, 4.6, 0, 10.4, 0, 0.3);
  t.box('stone', 98, 1.1, 5.4, 0, 18.3); t.box('butter', 9, 3.2, 2.6, -12, 20.6); t.box('lit', 8, 1.3, 2.7, -12, 21.1);
}
function beach(scene, M, from, to, side) { // Copacabana/Ocean Drive promenade wave mosaic, isotropic sand, then sea
  if (!beach.mats) {
    const wave = canvasTex(512, 512, (x, w, h) => {
      x.fillStyle = '#d8d0c2'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d1c1e';
      for (let k = 0; k < 4; k++) { x.beginPath(); for (let v = 0; v <= h; v += 8) x.lineTo(k * 128 + 16 + Math.sin(v / h * TAU * 2) * 40, v); for (let v = h; v >= 0; v -= 8) x.lineTo(k * 128 + 76 + Math.sin(v / h * TAU * 2) * 40, v); x.fill(); }
      const r = localRand(44); for (let i = 0; i < 4000; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,250,240,0.07)'; x.fillRect(r() * w, r() * h, 2, 2); }
    }, { repeat: true, aniso: 16 });
    beach.mats = {
      wave: new THREE.MeshStandardMaterial({ map: wave, roughness: 0.62, color: C(0x9a9690) }),
      curb: new THREE.MeshStandardMaterial({ color: C(0x3a3834), roughness: 0.85 }),
      sand: new THREE.MeshStandardMaterial({ map: W.tex.sand, roughness: 1, color: C(0xa69478) }),
    };
  }
  const i0 = Math.floor(from / W.ds), i1 = Math.ceil(to / W.ds);
  const strip = (a, b, y, uTiles, vMeters, mat) => scene.add(new THREE.Mesh(ribbon(side > 0 ? a : -b, side > 0 ? b : -a, y, y, 0, uTiles, vMeters, false, i0, i1), mat));
  strip(WALK + 0.6, WALK + 9, 0.12, 1, 8.4, beach.mats.wave);
  strip(WALK + 8.9, WALK + 9.25, 0.16, 1, 6, beach.mats.curb);
  strip(WALK + 9.25, WALK + 46, 0.02, 4, 9.25, beach.mats.sand);
  waterRibbon(scene, from, to, side, WALK + 46);
}

// ---------- Miami ----------
// A floor plan seen from above: a block w wide whose two street corners are rounded to radius r, front at z.
// Returns the outline from the back left round the front to the back right, with a smooth normal at each point.
function roundPlan(w, d, r, z, seg = 7) {
  const h = w / 2, pts = [[-h, z - d, -1, 0], [-h, z - r, -1, 0]];
  for (let i = 1; i < seg; i++) { const a = Math.PI - i / seg * Math.PI / 2; pts.push([-h + r + Math.cos(a) * r, z - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  pts.push([-h + r, z, 0, 1], [h - r, z, 0, 1]);
  for (let i = 1; i < seg; i++) { const a = Math.PI / 2 - i / seg * Math.PI / 2; pts.push([h - r + Math.cos(a) * r, z - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  pts.push([h, z - r, 1, 0], [h, z - d, 1, 0]);
  return pts;
}
// walls and, if asked for, a flat top and underside on that plan
function planSolid(pts, y0, y1, caps = true) {
  const P = [], N = [], v = (x, y, z, nx, ny, nz) => { P.push(x, y, z); N.push(nx, ny, nz); };
  for (let i = 0; i < pts.length - 1; i++) { const [ax, az, an, am] = pts[i], [bx, bz, bn, bm] = pts[i + 1];
    v(ax, y0, az, an, 0, am); v(bx, y0, bz, bn, 0, bm); v(bx, y1, bz, bn, 0, bm); v(ax, y0, az, an, 0, am); v(bx, y1, bz, bn, 0, bm); v(ax, y1, az, an, 0, am); }
  if (caps) for (const [y, n] of [[y1, 1], [y0, -1]]) for (let i = 1; i < pts.length - 1; i++) { const a = pts[0], b = pts[i], c = pts[i + 1]; for (const p of n > 0 ? [a, b, c] : [a, c, b]) v(p[0], y, p[1], 0, n, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
// neon runs: 24 mm glass tube bent along a line of points, a square section being plenty at that size
function tubeRun(points, r = 0.03) {
  const P = [], N = [], ring = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], t = V3(...b).sub(V3(...a)).normalize(), up = Math.abs(t.y) > 0.8 ? V3(1, 0, 0) : V3(0, 1, 0), u = t.clone().cross(up).normalize(), w = u.clone().cross(t); return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, q]) => V3(...p).addScaledVector(u, s * r).addScaledVector(w, q * r)); });
  for (let i = 0; i < ring.length - 1; i++) for (let k = 0; k < 4; k++) { const a = ring[i][k], b = ring[i][(k + 1) % 4], c = ring[i + 1][(k + 1) % 4], d = ring[i + 1][k]; for (const p of [a, b, c, a, c, d, a, c, b, a, d, c]) { P.push(p.x, p.y, p.z); N.push(0, 0, 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
// The light a tube throws on the plaster behind it: strips of soft colour that fade away from the tube, added to the wall.
const NEON_WASH = { value: 1 };
let washMat = null;
function neonWash(strips) { // strips: { a, b: [x, y, z] ends, out: [nx, nz], up: [x, y, z] spread, c: colour, k: strength }
  if (!washMat) washMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uOn: NEON_WASH },
    vertexShader: 'attribute vec3 tone; attribute vec2 at; varying vec3 vC; varying vec2 vAt; void main(){ vC=tone; vAt=at; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uOn; varying vec3 vC; varying vec2 vAt; void main(){ float d=abs(vAt.y), e=min(vAt.x,1.0-vAt.x); float f=(0.3/(0.09+d)-0.275)*smoothstep(0.0,0.1,e); gl_FragColor=vec4(vC*max(f,0.0)*uOn,1.0); }' });
  const P = [], T = [], A = [];
  for (const { a, b, up, c, k = 1, join } of strips) { const q = [[a, 0, -1], [b, 1, -1], [b, 1, 1], [a, 0, -1], [b, 1, 1], [a, 0, 1]]; for (const [p, u, v] of q) { P.push(p[0] + up[0] * v, p[1] + up[1] * v, p[2] + up[2] * v); T.push(c.r * k, c.g * k, c.b * k); A.push(join ? 0.5 : u, v); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(T, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(A, 2));
  const m = new THREE.Mesh(g, washMat); m.renderOrder = 4; return m;
}
applyTod = (base => function () { base(); NEON_WASH.value = 0.02 + 0.98 * sstep(0.2, 0.8, W.tod.night); })(applyTod);

// Ocean Drive: three- and four-storey Streamline hotels. Rounded corners with wrap-round windows, eyebrows over every
// storey, a fluted pylon or stepped parapet, portholes, a raised terrazzo porch on slim columns, and neon bent along the edges.
function decoHotel(t, k) {
  const r = localRand(3100 + k * 17), body = ['decoPink', 'decoMint', 'decoWhite', 'decoButter', 'decoSky', 'decoPeach'][(k * 5 + 1) % 6], trim = 'decoTrim', accent = ['decoTeal', 'decoCoral', 'decoSand'][(k * 2) % 3];
  const neon = ['neonPink', 'neonCyan', 'neonAmber', 'neonViolet'][(k * 3 + (k >> 2)) % 4], tone = { neonPink: C(0xff2f8c), neonCyan: C(0x14e0dc), neonAmber: C(0xff8a2c), neonViolet: C(0x7a4cff) }[neon];
  const floors = 2 + (k * 7) % 3, G = 4.3, F = 3.35, H = G + floors * F, w = 24, z = 2.4, form = k % 4, R = form === 1 ? 4.2 : 2.5, strips = [], panes = [];
  const pane = (x, y, zz, ry, pw, ph) => panes.push([x, y, zz, ry, pw, ph]);
  const plan = (grow, zz = z) => roundPlan(w + grow * 2, 11 + grow, R + grow, zz + grow);
  const line = (pts, y, out = 0) => pts.slice(1, -1).map(p => [p[0] + p[2] * out, y, p[1] + p[3] * out]);
  const front = (y, hgt, k2 = 1) => { const pts = line(plan(0.03), y); for (let i = 0; i < pts.length - 1; i++) strips.push({ a: pts[i], b: pts[i + 1], up: [0, hgt, 0], c: tone, k: k2, join: true }); };
  t.add(body, planSolid(plan(0), 0, H + 0.9, false)); t.add('paving', planSolid(plan(-0.2), H, H + 0.05)); t.add(trim, planSolid(plan(0.12), H + 0.82, H + 1.02)); // coping
  t.add(accent, planSolid(plan(0.05), 0, 0.75, false));
  // a window with its frame, mullions and sill, standing in the wall at (x, z) and turned by ry
  const windowAt = (x, zz, ry, y, ww, hh) => {
    const put = (mat, bw, bh, bd, u, v, out) => t.add(mat, new THREE.BoxGeometry(bw, bh, bd).translate(u, v, out).rotateY(ry).translate(x, y, zz));
    pane(x + Math.sin(ry) * 0.03, y, zz + Math.cos(ry) * 0.03, ry, ww, hh);
    for (const s of [-1, 1]) { put(trim, 0.09, hh + 0.1, 0.14, s * ww / 2, 0, 0.05); put(trim, ww + 0.1, 0.09, 0.14, 0, s * hh / 2, 0.05); }
    const n = Math.max(1, Math.round(ww / 0.95)); for (let i = 1; i < n; i++) put(trim, 0.05, hh, 0.09, (i / n - 0.5) * ww, 0, 0.05);
    put(trim, ww, 0.045, 0.09, 0, hh * 0.18, 0.05); put(trim, ww + 0.22, 0.09, 0.26, 0, -hh / 2 - 0.06, 0.1);
  };
  const pylon = form !== 2 ? 4.4 : 0, px = form === 1 ? w / 2 - R - 2.6 : 0, straight = w - R * 2;
  for (let f = 0; f < floors; f++) {
    const y = G + f * F + 1.72, wh = 1.55;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { // three lights round each corner
      const a = (i + 0.5) / 3 * Math.PI / 2, x = s * (w / 2 - R + Math.sin(a) * R * 0.985), zz = z - R + Math.cos(a) * R * 0.985; if (i < 2 || R < 3) windowAt(x, zz, s * a, y, R * Math.PI / 6 * 0.9, wh);
    }
    const slots = form === 1 ? [[-straight / 2, px - pylon / 2]] : pylon ? [[-straight / 2, -pylon / 2], [pylon / 2, straight / 2]] : [[-straight / 2, straight / 2]];
    for (const [a, b] of slots) { const n = Math.max(1, Math.round((b - a) / 3.3)); for (let i = 0; i < n; i++) windowAt(a + (i + 0.5) * (b - a) / n, z, 0, y, form === 2 ? 2.5 : 2.05, wh); }
    // eyebrow: a thin slab shading the windows, with its tube tucked under the lip
    const ey = y + wh / 2 + 0.26; t.add(trim, planSolid(plan(0.62), ey, ey + 0.13)); t.add(neon, tubeRun(line(plan(0.56), ey - 0.05), 0.028)); front(ey - 0.1, 1.15, 0.55);
    for (const dy of form === 3 ? [-0.42, -0.58, -0.74] : [-0.5]) t.add(accent, planSolid(plan(0.05), y - wh / 2 + dy, y - wh / 2 + dy + 0.07, false)); // painted speed lines
  }
  // pylon: fluted, stepped and carried well above the roof; or a stepped parapet where there is none
  const tube = (pts, wall) => { t.add(neon, tubeRun(pts, 0.03)); if (wall) strips.push({ a: [pts[0][0], pts[0][1], wall], b: [pts[pts.length - 1][0], pts[pts.length - 1][1], wall], up: [0.85, 0, 0], c: tone, k: 0.8 }); };
  if (pylon) {
    const top = H + (form === 1 ? 5.2 : 3.4), zz = z + 0.55;
    t.box(body, pylon, top - G + 0.4, 1.5, px, (top + G - 0.4) / 2, z - 0.2);
    for (let i = 0; i < 3; i++) t.box(trim, pylon - 0.9 - i * 1.0, 0.55, 1.5 - i * 0.2, px, top + 0.27 + i * 0.55, z - 0.2);
    if (form === 0) for (const s of [-1, 0, 1]) { t.box(trim, 0.26, top - G + 1.4 - Math.abs(s) * 0.9, 0.5, px + s * 0.95, (top + G + 1 - Math.abs(s) * 0.9) / 2, zz + 0.22); }
    else for (let f = 0; f < floors + 1; f++) { const y = G + f * F + 1.7; // portholes in moulded rings
      const ring = new THREE.TorusGeometry(0.62, 0.1, 6, 20).translate(px, y, zz + 0.04); t.add(trim, ring); panes.push([px, y, zz + 0.03, 0, 1.18, 1.18, true]); }
    for (const s of [-1, 1]) tube([[px + s * (pylon / 2 - 0.12), G + 0.4, zz + 0.1], [px + s * (pylon / 2 - 0.12), top - 0.1, zz + 0.1]], zz + 0.02);
    tube([[px - pylon / 2 + 0.12, top - 0.1, zz + 0.1], [px + pylon / 2 - 0.12, top - 0.1, zz + 0.1]]);
    if (form === 1) { t.cyl('steel', 0.04, 0.09, 6, px, top + 4.4, z - 0.2, 6); for (let i = 0; i < 3; i++) t.cyl(trim, 1.1 - i * 0.28, 1.1 - i * 0.28, 0.12, px, top + 2 + i * 0.5, z - 0.2, 20); }
  } else { // ziggurat parapet with reeded panels
    for (const [ww, up] of [[13, 0.9], [8.6, 1.8], [4.4, 2.7]]) t.box(body, ww, up + 0.9, 0.7, 0, H + (up + 0.9) / 2, z - 0.33);
    for (const [ww, up] of [[13, 0.9], [8.6, 1.8], [4.4, 2.7]]) t.box(trim, ww + 0.16, 0.14, 0.86, 0, H + up + 0.96, z - 0.33);
    for (let i = -4; i <= 4; i++) t.box(trim, 0.16, floors * F + 1.6 - Math.abs(i) * 0.18, 0.2, i * 0.34, G + (floors * F + 1.6) / 2, z + 0.1);
    for (const s of [-1, 1]) tube([[s * 1.9, G + 0.5, z + 0.12], [s * 1.9, H + 2.6, z + 0.12]], z + 0.04);
  }
  tube(line(plan(0.16), H + 0.9).map(p => p)); front(H + 0.86, 0.8, 0.45); // roof line
  // ground floor: tall glazing behind the porch, wide doors, and lamps in the porch ceiling
  for (const [x, ww] of [[-7.6, 3.6], [-3.5, 3.2], [3.5, 3.2], [7.6, 3.6]]) windowAt(x, z, 0, 2.15, ww, 2.5);
  pane(0, 1.95, z + 0.02, 0, 2.6, 2.9); for (const x of [-1.34, 0, 1.34]) t.box(trim, 0.1, 3, 0.16, x, 1.9, z + 0.06); t.box(trim, 2.9, 0.16, 0.2, 0, 3.4, z + 0.06);
  // porch: terrazzo terrace up three steps, slim columns, and a canopy whose corners are rounded like the house
  const pz = z + 4.1, porch = (grow, y0, y1, mat) => t.add(mat, planSolid(roundPlan(w - 1 + grow * 2, 4.1 + grow, 1.5 + grow, pz + grow), y0, y1));
  porch(0, 0, 0.5, 'terrazzo'); porch(0.06, 0.44, 0.54, trim); porch(0.35, 3.72, 3.98, trim); porch(0.1, 3.6, 3.72, body);
  for (let i = 0; i < 3; i++) t.box('terrazzo', 4.2, 0.17, 0.35, 0, 0.42 - i * 0.16, pz + 0.18 + i * 0.34);
  const edge = roundPlan(w - 0.3, 4.4, 1.85, pz + 0.37).slice(1, -1); t.add(neon, tubeRun(edge.map(p => [p[0], 3.84, p[1]]), 0.032));
  for (let i = 0; i < edge.length - 1; i++) strips.push({ a: [edge[i][0], 3.84, edge[i][1]], b: [edge[i + 1][0], 3.84, edge[i + 1][1]], up: [0, 0.35, 0], c: tone, k: 0.5 });
  for (const x of [-10.2, -5.6, -2.3, 2.3, 5.6, 10.2]) { t.cyl(trim, 0.13, 0.15, 3.1, x, 2.05, pz - 0.35, 12); t.cyl(trim, 0.24, 0.13, 0.16, x, 3.55, pz - 0.35, 12); t.cyl(trim, 0.2, 0.24, 0.14, x, 0.6, pz - 0.35, 12); }
  for (const s of [-1, 1]) for (const y of [0.85, 1.15, 1.4]) t.box('steel', 7.6, 0.035, 0.035, s * 6.3, y, pz - 0.3); // porch rail
  for (let i = -3; i <= 3; i++) { t.cyl('lit', 0.09, 0.09, 0.03, i * 3.3, 3.58, pz - 1.7, 8); strips.push({ a: [i * 3.3 - 1.5, 2.2, z + 0.1], b: [i * 3.3 + 1.5, 2.2, z + 0.1], up: [0, 1.9, 0], c: C(0xffb978), k: 0.22 }); }
  for (const x of [-9, -6.6, 6.4, 8.8]) { // café tables, chairs and planted tubs
    t.cyl('white', 0.38, 0.38, 0.04, x, 1.24, pz - 1.5, 14); t.cyl('steel', 0.03, 0.05, 0.7, x, 0.88, pz - 1.5, 6); for (const s of [-1, 1]) { t.box(accent, 0.4, 0.05, 0.4, x + s * 0.62, 0.97, pz - 1.5); t.box(accent, 0.05, 0.5, 0.4, x + s * 0.82, 1.22, pz - 1.5); for (const q of [-0.16, 0.16]) t.cyl('steel', 0.015, 0.015, 0.45, x + s * 0.62 + q, 0.74, pz - 1.5, 5); } }
  for (const x of [-3, 3]) { t.cyl(trim, 0.36, 0.28, 0.6, x, 0.84, pz - 0.75, 12); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r(); t.add('leaf', new THREE.ConeGeometry(0.07, 1.0 + r() * 0.4, 4).translate(0, 0.5, 0).rotateZ(0.35 + r() * 0.5).rotateY(a).translate(x, 1.1, pz - 0.75)); } }
  // roof: lift house, tanks and a rail, set back from the street
  t.box(body, 5, 2.6, 4, -4.5, H + 1.3, z - 7); t.box(trim, 5.3, 0.2, 4.3, -4.5, H + 2.7, z - 7); t.box('steel', 2, 1.1, 1.4, 4.5, H + 0.6, z - 6);
  const glass = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), t.M.hotelGlass, panes.length), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
  panes.forEach(([x, y, zz, ry, pw, ph, disc], i) => { m.compose(V3(x, y, zz), q.setFromEuler(e.set(0, ry, 0)), V3(pw, ph, 1)); glass.setMatrixAt(i, m); const on = r() < (y < 4 ? 0.95 : 0.42); glass.setColorAt(i, new THREE.Color(1 + (y < 4 ? 20 + (k % 3) : (r() * 13) | 0) + (on ? (y < 4 ? 0.5 : 0.25 + 0.6 * r()) : 0.02), y < 4 ? (k * 0.37) % 1 : r(), disc ? 1 : y < 4 ? 40 + x * 0.6 : 0)); });
  glass.geometry.boundingSphere = new THREE.Sphere(V3(0, 9, 2), 20); t.group.add(glass); t.group.add(neonWash(strips));
}
function lifeguard(t) { // Iconic South Beach Art Deco lifeguard tower: braced stilts, wrap porch, rails, stairs & overhang
  for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) {
    t.cyl('white', 0.14, 0.18, 2.8, x, 1.4, z, 6);
    t.box('decoTrim', 0.42, 0.25, 0.42, x, 0.12, z); // footing pad on sand
  }
  // X-bracing under deck
  t.strut('white', V3(-1.7, 0.4, 1.7), V3(1.7, 2.4, 1.7), 0.05);
  t.strut('white', V3(1.7, 0.4, 1.7), V3(-1.7, 2.4, 1.7), 0.05);
  t.strut('white', V3(-1.7, 0.4, -1.7), V3(1.7, 2.4, -1.7), 0.05);
  t.strut('white', V3(1.7, 0.4, -1.7), V3(-1.7, 2.4, -1.7), 0.05);
  // Wraparound deck & railings
  t.box('decoTeal', 4.8, 0.28, 4.8, 0, 2.76);
  t.box('decoTrim', 5.0, 0.12, 5.0, 0, 2.92);
  for (const s of [-2.3, 2.3]) {
    t.box('white', 4.7, 0.08, 0.08, 0, 3.82, s);
    t.box('white', 0.08, 0.08, 4.7, s, 3.82, 0);
    for (let u = -2.2; u <= 2.25; u += 0.74) { t.box('white', 0.07, 0.9, 0.07, u, 3.38, s); t.box('white', 0.07, 0.9, 0.07, s, 3.38, u); }
  }
  // Sloped rear access stair stringer + steps
  t.strut('decoTeal', V3(-2.4, 2.75, -0.8), V3(-4.5, 0.1, -0.8), 0.14);
  t.strut('decoTeal', V3(-2.4, 2.75, 0.8), V3(-4.5, 0.1, 0.8), 0.14);
  for (let i = 0; i < 6; i++) t.box('white', 0.34, 0.08, 1.55, -2.75 - i * 0.32, 2.35 - i * 0.42, 0);
  // Pastel Art Deco cabin with shuttered windows, warm interior glow & overhanging hipped roof
  t.box('decoPink', 3.2, 2.55, 3.0, 0, 4.2);
  t.box('decoTeal', 3.34, 0.26, 3.14, 0, 3.15);
  t.box('decoButter', 3.34, 0.22, 3.14, 0, 5.42);
  t.box('lit', 2.4, 0.95, 0.08, 0, 4.45, 1.52);
  t.box('lit', 2.4, 0.95, 0.08, 0, 4.45, -1.52);
  t.box('lit', 0.08, 0.95, 2.1, 1.62, 4.45, 0);
  t.box('lit', 0.08, 0.95, 2.1, -1.62, 4.45, 0);
  t.box('decoWhite', 4.3, 0.14, 4.1, 0, 5.55); // eaves
  t.add('decoButter', new THREE.ConeGeometry(3.25, 1.45, 4).rotateY(Math.PI / 4).translate(0, 6.32, 0));
  t.cyl('steel', 0.04, 0.06, 1.4, 0, 7.35, 0, 5); // finial mast
  t.box('red', 0.55, 0.55, 0.12, 1.35, 3.45, 2.4); // lifebuoy
}

function streetSigns(scene, M) { // overhead guide sign where each neighbourhood begins
  for (const [f, name, street] of CITY().zones) {
    const s = f * W.L + (f ? 8 : 90);
    if (goldenGate(s)) continue;
    const t = landmark(scene, M, s, 0);
    for (const x of [-9.4, 9.4]) t.box('steel', 0.3, 7.4, 0.3, x, 3.7);
    t.box('steel', 19.1, 0.3, 0.3, 0, 7.4);
    const map = textPanel(768, 192, W.map.city === 'tokyo' ? '#14498f' : '#17603f', '#f2f7f2', [[name, 68, 0.36], [street, 46, 0.76]]);
    t.panel(map, 8.4, 2.1, 3.4, 6.35, -0.2, Math.PI, 1.1);
    t.done();
  }
}

function buildPlaces(scene) {
  const M = placeMaterials(), L = W.L, city = CITY();
  const std = o => new THREE.MeshStandardMaterial(o);
  M.gold = weathered(std({ color: C(0xc89a4a), metalness: 0.7, roughness: 0.4, emissive: C(0x6a4410) }), 'metal', { scale: 2, strength: 0.5 });
  M.sail = weathered(std({ color: C(0xe8eaec), roughness: 0.45, emissive: C(0x3a3c44), side: THREE.DoubleSide }), 'plaster', { scale: 5, strength: 0.6 });
  M.granite = weathered(std({ color: C(0x9a8a78), roughness: 0.92, emissive: C(0x3a2a1c) }), 'stone', { scale: 6.5, strength: 0.45, bump: 1.1 });
  M.neonPink = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.35, 0.28, 1.35) });
  M.neonCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.18, 2.05, 1.98) });
const plaster = (hex, k = 0.1, o = {}) => weathered(std({ color: C(hex), roughness: 0.82, envMapIntensity: 0.5, emissive: C(hex).multiplyScalar(k) }), 'plaster', Object.assign({ scale: 4.2, strength: 0.7, bump: 0.5 }, o));
  if (W.map.city === 'miami') {
    for (const [name, hex] of [['decoPink', 0xe3b9ae], ['decoMint', 0xb6d4c6], ['decoButter', 0xe9dcae], ['decoSky', 0xb4cdd6], ['decoPeach', 0xe8c6a4], ['decoWhite', 0xe6e1d4], ['decoTrim', 0xf0ebde], ['decoTeal', 0x4f8f8c], ['decoCoral', 0xc4756a], ['decoSand', 0xbfa06c]]) M[name] = plaster(hex, 0.02);
    M.terrazzo = weathered(std({ color: C(0xb9aca0), roughness: 0.3, envMapIntensity: 0.9 }), 'concrete', { scale: 1.1, strength: 0.9, bump: 0.1 });
    M.hotelGlass = roomWindow();
    M.neonAmber = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.12, 0.34) }); M.neonViolet = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.32, 0.68, 2.35) });
    for (const n of ['neonPink', 'neonCyan', 'neonAmber', 'neonViolet']) M[n].side = THREE.DoubleSide;
  }
  // floodlights only read after dark: dim them under the daytime skies
  for (const k in M) if (M[k].emissive && !M[k].extensions?.derivatives) M[k].userData.flood = M[k].emissive.clone(); // signs.js dims these by the current sky
  const put = (build, f, lat) => { const t = landmark(scene, M, f * L, lat); build(t); t.done(); };
  city.build(scene, M, L, put);
  for (const [a, b, side] of city.water) waterRibbon(scene, a * L, b * L, side);
  if (city.bridge) {
    const centre = city.bridge.at * L;
    for (const side of [-1, 1]) waterRibbon(scene, centre - 210, centre + 210, side, WALK);
    ({ golden: goldenGateBridge, brooklyn: brooklynBridge, tower: towerBridge, harbour: harbourBridge })[city.bridge.style](scene, M, centre);
  }
  placeWalls(scene, M); streetSigns(scene, M);
  buildTransitStops(scene, M);
}

function buildTransitStops(scene, M) {
  const palette = {
    tokyo: [0x67eafa, '都市交通'], nyc: [0xffb85b, 'MTA SUBWAY'],
    sf: [0xffa390, 'BAY LINK'], rio: [0x9fe993, 'METRÔ'], miami: [0x72ebdf, 'METROMOVER'],
    london: [0xe7aabb, 'UNDERGROUND'], paris: [0xe6b685, 'MÉTRO'], dubai: [0xffd096, 'METRO'],
    hongkong: [0xb9aaff, '港鐵 MTR'], sydney: [0x8ddbf9, 'METRO'],
  };
  const [accent, service] = palette[W.map.city];
  M.transitFrame = new THREE.MeshStandardMaterial({ color: C(0x303943), metalness: 0.65, roughness: 0.38 });
  M.transitTrim = new THREE.MeshStandardMaterial({ color: C(0xa7b5bc), metalness: 0.75, roughness: 0.28 });
  M.transitGlass = new THREE.MeshPhysicalMaterial({
    color: C(0x8db4ca), metalness: 0.25, roughness: 0.17, clearcoat: 1,
    transparent: true, opacity: 0.36, depthWrite: false,
  });
  const metalImage = new Image();
  metalImage.onload = () => {
    const albedo = new THREE.Texture(metalImage);
    albedo.encoding = THREE.sRGBEncoding;
    albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
    albedo.anisotropy = 4;
    albedo.needsUpdate = true;
    const relief = albedo.clone();
    relief.encoding = THREE.LinearEncoding;
    relief.needsUpdate = true;
    M.transitFrame.color.setHex(0xffffff);
    M.transitFrame.map = albedo;
    M.transitFrame.bumpMap = relief;
    M.transitFrame.bumpScale = 0.08;
    M.transitFrame.needsUpdate = true;
  };
  metalImage.src = TRANSIT_METAL_IMAGE;
  M.transitLight = new THREE.MeshStandardMaterial({
    color: C(accent), emissive: C(accent), emissiveIntensity: 1.12, roughness: 0.35,
  });
  M.transitLight.userData.flood = M.transitLight.emissive.clone();
  const zones = CITY().zones;
  for (let i = 0; i < zones.length; i++) {
    const [fraction, name] = zones[i];
    const s = fraction * W.L + 36;
    if (goldenGate(s, 20) || placeHeadlands(s)) continue;
    const side = i % 2 ? -1 : 1;
    const t = landmark(scene, M, s, side * (ROAD_HALF + 4.1));
    t.box('transitFrame', 6.8, 0.15, 1.65, 0, 0.12);
    t.box('transitTrim', 6.9, 0.08, 0.07, 0, 0.21, 0.81);
    for (const x of [-3.1, 3.1]) {
      t.box('transitFrame', 0.18, 3.15, 0.23, x, 1.65, -0.58);
      t.box('transitTrim', 0.32, 0.23, 0.38, x, 0.3, -0.58);
    }
    t.box('transitFrame', 6.9, 0.22, 1.72, 0, 3.23);
    t.box('transitTrim', 6.98, 0.08, 1.78, 0, 3.37);
    t.box('transitLight', 6.55, 0.045, 0.065, 0, 3.16, 0.85);
    t.box('transitFrame', 4.9, 0.12, 0.36, 0, 0.63, -0.55);
    t.box('transitGlass', 5.95, 1.85, 0.045, 0, 1.47, -0.64);
    const accHex = '#' + accent.toString(16).padStart(6, '0');
    const display = canvasTex(1024, 192, c => {
      c.fillStyle = '#0d141c'; c.fillRect(0, 0, 1024, 192);
      c.strokeStyle = accHex; c.lineWidth = 6; c.strokeRect(8, 8, 1008, 176);
      c.fillStyle = accHex; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '800 42px sans-serif'; c.fillText(service, 512, 56, 940);
      c.fillStyle = '#f2f6fa'; c.font = '700 66px sans-serif'; c.fillText(name, 512, 130, 940);
    }, { repeat: false, aniso: 16 });
    t.box('transitFrame', 6.25, 0.57, 0.14, 0, 2.78, 0.12);
    t.panel(display, 6.1, 0.52, 0, 2.78, 0.22, 0, 1.08);
    t.done();
  }
}

// Higgsfield Nano Banana 3 albedo. The data URL also supports direct file launches.
const TRANSIT_METAL_IMAGE = 'data:image/jpeg;base64,' +
  '/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAACAKADAAQA' +
  'AAABAAACAAAAAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgCAAIAAwEiAAIRAQMR' +
  'Af/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHw' +
  'JDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1' +
  'tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQE' +
  'AwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2Rl' +
  'ZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/b' +
  'AEMAAQEBAQEBAgEBAgMCAgIDBQMDAwMFBgUFBQUFBgcGBgYGBgYHBwcHBwcHBwgICAgICAoKCgoKCwsLCwsLCwsLC//bAEMBAgICAwMDBQMDBQwIBggM' +
  'DAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDP/dAAQAIP/aAAwDAQACEQMRAD8A/G8xBec49cCms65B5z6n/wDV' +
  'SvcMV6ZPrimmZZepatjMduZ+R29eaHwRt2g/5+lPAUHOST+JoaTjD/Nz70AVtinlFAPtin4JxtwpApch+Ap6euaheRRjsRQA92yMsd2Pem+bu5ZRU3mZ' +
  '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';
