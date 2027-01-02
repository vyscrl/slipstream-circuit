'use strict';

// One paintable, instanced body per model and level of detail. Service vehicles
// keep their own bodies and use the same rolling wheels and contact shadows.
const ROAD_BODIES = {
  sedan: ['m3f80', 'e63', 'm3e30', 'rs6'],
  suv: ['urus'],
  hatch: ['a45'],
  coupe: ['r34', 'm3e30'],
  sports: ['gt3'],
  taxi: ['e63'],
  police: ['m3f80'],
};

const roadClock = { value: 0 }; // drives the police and ambulance strobes
// cabin: draw lit passengers behind the glass (buses). art: the lamps carry their lens detail in the texture.
function roadBodyMaterial(cabin, art) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.65 });
  mat.onBeforeCompile = shader => {
    // Preserve Three's standard lighting, shadow, fog and environment-map code.
    const varyings = 'varying vec2 vFinish; varying vec3 vLamps;\n';
    shader.uniforms.roadClock = roadClock;
    shader.vertexShader = varyings + 'uniform float roadClock; attribute vec4 surface; attribute vec2 lampPower;\n' +
      shader.vertexShader.replace('#include <color_vertex>', `
        vColor = mix(color, instanceColor, surface.w);
        vFinish = surface.xy;
        // surface.z: +1 tail lamp, -1 head lamp, 2 red strobe, 3 blue strobe, 4 roof sign
        float lampKind = surface.z, beat = step(0.0, sin(roadClock * 11.0)), flick = step(0.0, sin(roadClock * 47.0));
        if (lampKind < 0.0) vLamps = vec3(0.82, 0.91, 1.0) * lampPower.y;
        else if (lampKind < 1.5) vLamps = vec3(1.0, 0.016, 0.006) * lampKind * lampPower.x;
        else if (lampKind < 2.5) vLamps = vec3(9.0, 0.1, 0.06) * beat * flick * step(0.01, lampPower.y);
        else if (lampKind < 3.5) vLamps = vec3(0.12, 0.6, 9.0) * (1.0 - beat) * flick * step(0.01, lampPower.y);
        else vLamps = vec3(1.0, 0.82, 0.42) * lampPower.y * 0.75;
      `);
    shader.fragmentShader = varyings + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float isGlass = step(vFinish.x, 0.1) * step(0.8, vFinish.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.018, 0.026), isGlass);`)
      .replace('#include <emissivemap_fragment>', art
        ? 'float lampArt = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); totalEmissiveRadiance += vLamps * (0.1 + 1.6 * lampArt * lampArt);'
        : 'totalEmissiveRadiance += vLamps;');
    if (!cabin) return;
    const v = 'varying vec3 vCab; varying float vCabU, vCabLit;\n';
    shader.vertexShader = v + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vCab = position; vCabU = abs(normal.x) > 0.5 ? position.z : position.x; vCabLit = lampPower.y;`);
    shader.fragmentShader = v + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float glass = step(vFinish.x, 0.1) * step(0.8, vFinish.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.018, 0.024), glass);`)
      .replace('totalEmissiveRadiance += vLamps;', `totalEmissiveRadiance += vLamps;
        if (glass > 0.5) {
          float cell = floor(vCabU / 0.82), du = vCabU - (cell + 0.5) * 0.82;
          float upper = step(2.6, vCab.y), headY = mix(1.95, 3.35, upper);
          float seed = fract(sin(cell * 91.7 + upper * 37.1) * 4375.85);
          float head = 1.0 - smoothstep(0.13, 0.16, length(vec2(du, (vCab.y - headY - (seed - 0.5) * 0.14) * 0.85)));
          float body = (1.0 - smoothstep(0.2, 0.25, abs(du))) * step(vCab.y, headY - 0.14);
          float person = max(head, body) * step(0.42, seed);
          float seat = (1.0 - smoothstep(0.24, 0.27, abs(du - 0.1))) * step(vCab.y, headY - 0.28);
          float pole = 1.0 - smoothstep(0.012, 0.028, abs(abs(du) - 0.39));
          vec3 room = mix(vec3(0.16, 0.12, 0.08), vec3(0.95, 0.76, 0.5), smoothstep(headY - 0.55, headY + 0.5, vCab.y));
          room *= 1.0 - 0.9 * max(person, max(seat * 0.7, pole * 0.6));
          totalEmissiveRadiance += room * (0.1 + 0.75 * clamp((vCabLit - 0.15) / 0.85, 0.0, 1.0));
        }`);
  };
  mat.customProgramCacheKey = () => (cabin ? 'road-cabin' : art ? 'road-art' : 'road-plain');
  return mat;
}

// Bus, double-decker, box truck and motorcycle: textured models from tools/bake-heavy.py, fetched after boot.
// Until they arrive the side-profile shapes in traffic-shapes.js are drawn instead.
const heavyDrawn = new Set(); // traffic types whose fallback shape Fleet must now skip
// Vertex surface ids of tools/bake-cars.py, bake-heavy.py and bake-fleet.py.
// roughness, metalness, lamp, paint mask: paint, glass, trim, metal, tail, head, plain, rubber
const HEAVY_SURFACES = [[0.28, 0.5, 0, 1], [0.06, 0.9, 0, 0], [0.55, 0.15, 0, 0], [0.3, 0.8, 0, 0],
  [0.18, 0.2, 1, 0], [0.12, 0.5, -1, 0], [0.45, 0.1, 0, 0], [0.85, 0, 0, 0],
  [0.12, 0.2, 2, 0], [0.12, 0.2, 3, 0], [0.3, 0.1, 4, 0]]; // red strobe, blue strobe, roof sign
const HEAVY_TYPE_MAP = { boxtruck: 'truck', bike: 'bike', semi: 'semi', tanker: 'tanker', pickup: 'pickup', van: 'van', ambulance: 'ambulance', limo: 'limo' };
const heavyName = type => HEAVY_TYPE_MAP[type] || (W.map.city === 'london' || W.map.city === 'hongkong' ? 'decker' : 'bus');

function heavyGeometry([count, data], capacity, unit) {
  const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  const stream = new DataView(bytes.buffer);
  const position = new Float32Array(count * 3), normal = new Int8Array(count * 3);
  const color = new Float32Array(count * 3), response = new Float32Array(count * 4), uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const offset = i * 18;
    for (let j = 0; j < 3; j++) {
      position[i * 3 + j] = stream.getInt16(offset + 2 * j, true) / unit;
      normal[i * 3 + j] = stream.getInt8(offset + 6 + j);
      color[i * 3 + j] = Math.pow(bytes[offset + 10 + j] / 255, 2.2);
    }
    response.set(HEAVY_SURFACES[bytes[offset + 9]], i * 4);
    for (let j = 0; j < 2; j++) uv[i * 2 + j] = stream.getUint16(offset + 14 + 2 * j, true) / 65535;
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes.buffer, count * 18), 1));
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('surface', new THREE.BufferAttribute(response, 4));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (capacity) geo.setAttribute('lampPower', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2));
  return geo;
}

function trafficWheel(detailed) {
  const pieces = [], colors = [];
  const add = (geometry, color) => { pieces.push(geometry); colors.push(C(color)); };
  const disc = (r, width, x, segments) => new THREE.CylinderGeometry(r, r, width, segments)
    .rotateZ(Math.PI / 2).translate(x, 0, 0);
  add(disc(1, 0.94, 0, detailed ? 24 : 10), 0x111215);
  if (detailed) {
    add(disc(0.71, 0.046, 0.47, 24), 0x46484c);
    add(new THREE.TorusGeometry(0.74, 0.042, 5, 24).rotateY(Math.PI / 2).translate(0.495, 0, 0), 0xc3c7cc);
    for (let i = 0; i < 5; i++) {
      for (const slope of [-1, 1]) {
        add(new THREE.BoxGeometry(0.045, 0.61, 0.065).translate(0.515, 0.41, 0)
          .rotateX(i * TAU / 5 + slope * 0.14), 0xa4acb4);
      }
    }
    add(disc(0.19, 0.12, 0.51, 12), 0x80858c);
  }
  return mergeGeos(pieces, colors);
}

function serviceAxles(t) {
  const half = t.len / 2, track = t.wid / 2 - 0.095;
  switch (t.name) {
    case 'bike': return [[0, -0.81, 0.32, 0.16], [0, 0.81, 0.32, 0.16]];
    case 'bus': return [-half + 1.4, -half + 2.7, half - 1.8].map(z => [track, z, 0.45, 0.29]);
    case 'semi':
    case 'tanker': return [-half + 0.8, -half + 2.1, half - 3.5, half - 1].map(z => [track, z, 0.49, 0.32]);
    case 'boxtruck': return [-half + 0.9, half - 1].map(z => [track, z, 0.45, 0.28]);
    default: return [-half * 0.64, half * 0.64].map(z => [track, z, 0.36, 0.245]);
  }
}

class RoadFleet {
  constructor(scene, capacity) {
    this.batches = [];
    const batch = (geo, mat, count, cast) => {
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      mesh.frustumCulled = false;
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.visible = false;
      mesh.count = 0;
      this.batches.push(mesh);
      scene.add(mesh);
      return mesh;
    };
    // road cars carry their own textured wheel near the camera and share a plain one beyond it
    const rim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.35 });
    this.wheels = [true, false].map(near => batch(trafficWheel(near), rim, capacity * 8, near));
    this.road = {};
    for (const [name, data] of Object.entries(TRAFFIC_BODIES)) {
      const cleanUrus = name === 'urus';
      const set = this.road[name] = this.addSet(batch, capacity, name, data, cleanUrus ? null : new THREE.TextureLoader().load(data.tex), !cleanUrus, this.wheels[1]);
      set.wheels = cleanUrus ? this.wheels : [set.wheels[0], this.wheels[1]];
      if (cleanUrus) set.bodies[1] = set.bodies[0]; // urus far mesh in traffic.js is larger than near (24k vs 14k verts)
    }
    this.axles = TRAFFIC_TYPES.map(serviceAxles);
    this.local = new THREE.Object3D();
    this.world = new THREE.Matrix4();
    const contact = canvasTex(256, 512, (ctx) => {
      const w = 128, h = 256; ctx.scale(2, 2);
      ctx.filter = 'blur(9px)';
      ctx.fillStyle = 'rgba(0,0,0,0.86)';
      ctx.fillRect(17, 24, w - 34, h - 48);
      ctx.fillStyle = 'black';
      for (const x of [18, w - 18]) for (const y of [57, h - 57]) ctx.fillRect(x - 6, y - 15, 12, 30);
    }, { repeat: false, aniso: 4 });
    const shade = new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.shadows = batch(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade, capacity, false);
    this.shadows.renderOrder = 2;
    this.heavy = {};
    setTimeout(() => {
      const script = document.createElement('script');
      script.src = 'models/heavy.js';
      script.onload = () => this.addHeavy(batch, capacity);
      document.head.appendChild(script);
    }, 0);
  }
  // One textured vehicle: near and far bodies and, where the model has its own, rolling wheels.
  addSet(batch, capacity, name, data, map, art, sharedFarWheel) {
    if (map) {
      map.flipY = false;
      map.encoding = THREE.sRGBEncoding;
      map.anisotropy = 8;
    }
    const paint = roadBodyMaterial(name === 'bus' || name === 'decker', art);
    if (name === 'tanker') {
      // Keep the large stainless barrel from blowing out to flat white under bright night neon/sky env maps.
      paint.envMapIntensity = 0.72;
      paint.color.setRGB(0.82, 0.84, 0.86);
    } else if (name === 'van') {
      paint.envMapIntensity = 0.92;
      paint.color.setRGB(0.90, 0.91, 0.93);
    } else if (name === 'urus') {
      paint.envMapIntensity = 2.05;
    }
    if (map) paint.map = map;
    paint.side = THREE.DoubleSide; // the source panels are single sheets with either winding
    const rim = new THREE.MeshStandardMaterial({ vertexColors: true, map: map || null, roughness: 0.42, metalness: 0.45, side: THREE.DoubleSide });
    const set = { axles: data.axles, length: data.length, art: !!art };
    set.bodies = [data.near, data.far].map((level, i) => {
      const mesh = batch(heavyGeometry(level, capacity, 1000), paint, capacity, i === 0);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
      return mesh;
    });
    const maxWheels = Math.max(4, data.axles.length * 2);
    set.wheels = [data.wheel, data.wheelFar].map((level, i) =>
      i === 1 && sharedFarWheel ? sharedFarWheel : map && level[0] > 0 ? batch(heavyGeometry(level, 0, 10000), rim, capacity * maxWheels, i === 0) : null);
    return set;
  }
  addHeavy(batch, capacity) {
    for (const [name, data] of Object.entries(window.HEAVY_BODIES)) {
      const cleanBus = name === 'bus' || name === 'decker';
      if (cleanBus) {
        const set = this.heavy[name] = this.addSet(batch, capacity, name, data, null, false, this.wheels[1]);
        set.wheels = this.wheels;
        if (name === heavyName('bus')) heavyDrawn.add('bus');
        continue;
      }
      if (name === 'van') {
        // Give the commercial van a crisp painted-panel roughness/seam map instead of the plain white placeholder JPEG.
        const map = canvasTex(512, 512, (x, w, h) => {
          const g = x.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#eef0f2'); g.addColorStop(0.55, '#dfe3e8'); g.addColorStop(1, '#bcc2c9');
          x.fillStyle = g; x.fillRect(0, 0, w, h);
          x.fillStyle = 'rgba(24,28,34,0.16)';
          for (const px of [128, 256, 384]) x.fillRect(px, 0, 3, h);
          x.fillRect(0, h * 0.62, w, 5);
        }, { repeat: false, aniso: 8 });
        const set = this.heavy[name] = this.addSet(batch, capacity, name, data, map, false, this.wheels[1]);
        heavyDrawn.add(name);
        continue;
      }
      new THREE.TextureLoader().load(data.tex, map => {
        const set = this.heavy[name] = this.addSet(batch, capacity, name, data, map, !!data.art);
        if (set.wheels[0]) set.wheels[1] = set.wheels[1] || this.wheels[1];
        if (name === 'truck') heavyDrawn.add('boxtruck');
        else heavyDrawn.add(name);
      });
    }
    delete window.HEAVY_BODIES;
  }
  begin() {
    roadClock.value = performance.now() / 1000 % 600;
    for (const m of this.batches) m.count = 0;
  }
  add(c, matrix, d2, variant, parked, braking, night) {
    const type = TRAFFIC_TYPES[c.ti], choices = ROAD_BODIES[type.name];
    const local = this.local;
    let axles = this.axles[c.ti], lengthScale = 1, wheelSet = this.wheels;
    const heavy = heavyDrawn.has(type.name) && this.heavy[heavyName(type.name)];
    const set = choices ? this.road[choices[variant % choices.length]] : heavy;
    if (set) {
      const body = set.bodies[d2 < 42 * 42 ? 0 : 1];
      const i = body.count++;
      if (choices) lengthScale = type.len / set.length;
      wheelSet = set.wheels;
      this.world.makeScale(1, 1, lengthScale).premultiply(matrix);
      body.setMatrixAt(i, this.world);
      body.setColorAt(i, c.color);
      // Lamps with lens detail in their texture take more drive than the small flat lenses of the
      // older vehicles, which stay near the bloom threshold.
      const art = set.art;
      body.geometry.attributes.lampPower.setXY(i, parked ? 0 : !art ? (braking ? 1.7 : 0.14 + night * 0.4)
        : braking ? 3.6 : 0.14 + night * 1.1,
        parked ? 0 : !art ? (c.flash > 0 ? 2.2 : 0.15 + night * 0.85) : c.flash > 0 ? 4.5 : 0.12 + night * 1.5);
      axles = set.axles;
    }
    const wheels = wheelSet[d2 < 34 * 34 ? 0 : 1];
    if (wheels && axles.length) for (const [x, z, radius, width] of axles) {
      for (let side = -1; side <= 1; side += 2) {
        if (!x && side < 0) continue;
        local.position.set(side * x, radius, z * lengthScale);
        local.rotation.set(parked ? 0 : c.s / radius, side < 0 ? Math.PI : 0, 0);
        local.scale.set(width, radius, radius);
        local.updateMatrix();
        wheels.setMatrixAt(wheels.count++, this.world.multiplyMatrices(matrix, local.matrix));
      }
    }
    if (d2 < 85 * 85) {
      this.world.makeScale(type.wid * (type.name === 'bike' ? 0.95 : 1.36), 1, type.len * 1.17);
      this.world.elements[13] = 0.016;
      this.shadows.setMatrixAt(this.shadows.count++, this.world.premultiply(matrix));
    }
  }
  end() {
    for (const m of this.batches) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      for (const attr of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.lampPower]) {
        if (!attr) continue;
        attr.updateRange.count = m.count * attr.itemSize;
        attr.needsUpdate = true;
      }
    }
  }
}
