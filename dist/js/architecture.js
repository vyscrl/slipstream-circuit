'use strict';
// ---------- architecture: every building wall is drawn with real window openings ----------
// One shader for street frontages and landmarks: recessed openings with reveals, frames and mullions,
// sills and lintels over a scanned wall surface, reflective glass, and a furnished room behind each pane.
// bw/fh: bay and floor size; ww/wh/cy: window size and height in the bay; d: recess depth (all metres).
// paints: believable colours for that wall (one is drawn per building); sill: its dressed stone; lit: share of rooms lit at night.
const FACADES = {
  brick:     { bw: 2.6, fh: 3.3, ww: 1.2, wh: 1.95, cy: 0.05, d: 0.24, mx: 1, wall: 'brick2', base: 0x7a4434, frame: 0xc9c2b2, trim: 'stonework', sill: 0xa89c88, lit: 0.26, extra: 'escape', paints: [0x6e4236, 0x7c5044, 0x5c3a31, 0x8a6250, 0x50372f, 0x957a60, 0x6a4e42] },
  brownstone:{ bw: 2.9, fh: 3.5, ww: 1.25, wh: 2.25, cy: 0.0, d: 0.3, mx: 1, wall: 'stone', base: 0x5c4034, frame: 0x1c1a18, trim: 'stonework', sill: 0x6a5042, lit: 0.28, extra: 'sills', paints: [0x583c30, 0x664738, 0x4b352c, 0x75594a] },
  limestone: { bw: 3.0, fh: 3.6, ww: 1.45, wh: 2.2, cy: 0.0, d: 0.32, mx: 2, wall: 'stone', base: 0xb4a990, frame: 0x24231f, trim: 'stonework', sill: 0xb0a48c, lit: 0.24, extra: 'sills', paints: [0xafa48c, 0x9f9582, 0xbdb39c, 0x8e8677, 0xa69a80] },
  haussmann: { bw: 2.5, fh: 3.4, ww: 1.2, wh: 2.45, cy: -0.12, d: 0.3, mx: 2, wall: 'stone', soft: 0.8, base: 0xcabd9f, frame: 0xd8d2c2, trim: 'stonework', sill: 0xc6b998, lit: 0.26, extra: 'rails', paints: [0xc9bc9e, 0xbfb295, 0xd2c6aa, 0xb5a98f] },
  pastel:    { bw: 3.0, fh: 3.3, ww: 1.4, wh: 1.85, cy: 0.05, d: 0.22, mx: 2, wall: 'plaster', base: 0xd2c4ac, frame: 0xe4dfd2, trim: 'stonework', sill: 0xd8d0be, lit: 0.28, extra: 'balcony', paints: [0xcfc1a8, 0xd9ccb4, 0xc9b291, 0xbfc4b6, 0xd6bda4] },
  deco:      { bw: 3.2, fh: 3.4, ww: 2.2, wh: 1.65, cy: 0.05, d: 0.2, mx: 3, wall: 'plaster', base: 0xe2d8c6, frame: 0xdcdad2, trim: 'stonework', sill: 0xe8e0d0, lit: 0.34, extra: 'eyebrow', paints: [0xe6dfd0, 0xe2cdb8, 0xd3ddcf, 0xd2dcde, 0xe7deb8, 0xdfbfb2] },
  concrete:  { bw: 3.4, fh: 3.4, ww: 2.7, wh: 1.75, cy: 0.1, d: 0.34, mx: 3, wall: 'concrete', base: 0x8f8d87, frame: 0x1c2024, trim: 'stonework', sill: 0x84827c, lit: 0.3, extra: 'ac', paints: [0x8c8a84, 0x9b978d, 0x7b7b78, 0xa39b8c] },
  tile:      { bw: 2.8, fh: 3.1, ww: 2.1, wh: 1.55, cy: 0.15, d: 0.2, mx: 2, wall: 'concrete', base: 0xa69e92, frame: 0x7d8288, trim: 'stonework', sill: 0x928e86, lit: 0.34, extra: 'balcony', paints: [0xa59d91, 0xb7b0a4, 0x8f8a82, 0xb09a86, 0x9aa09c] },
  office:    { bw: 1.8, fh: 3.8, ww: 1.5, wh: 2.5, cy: 0.1, d: 0.2, mx: 1, wall: 'metal', base: 0x80868c, frame: 0x15191d, trim: 'stonework', sill: 0x6a7076, lit: 0.26, extra: 'fins', paints: [0x7c8288, 0x5e6368, 0x8f8c84, 0x4a4540] },
  glassBlue: { bw: 1.6, fh: 3.8, ww: 1.53, wh: 3.05, cy: 0.25, d: 0.05, mx: 1, curtain: 0x1b2733, glass: 0x6f93b0, frame: 0x6f7882, trim: 'trimDark', lit: 0.22, extra: 'fins', paints: [0x1b2733, 0x202a30, 0x2b3238] },
  glassTeal: { bw: 1.6, fh: 3.6, ww: 1.53, wh: 2.9, cy: 0.2, d: 0.05, mx: 1, curtain: 0x16302f, glass: 0x78aaa4, frame: 0x9aa4a4, trim: 'trimDark', lit: 0.22, extra: 'fins', paints: [0x16302f, 0x1f3434, 0x22302c] },
  glassGold: { bw: 1.7, fh: 3.8, ww: 1.62, wh: 3.1, cy: 0.2, d: 0.05, mx: 1, curtain: 0x2c2317, glass: 0xc09a64, frame: 0xa89468, trim: 'trimDark', lit: 0.22, extra: 'fins', paints: [0x2c2317, 0x332a1c] },
  glassDark: { bw: 1.5, fh: 3.5, ww: 1.44, wh: 2.75, cy: 0.2, d: 0.06, mx: 1, curtain: 0x0e1216, glass: 0x3d4650, frame: 0x24282d, trim: 'trimDark', lit: 0.28, extra: 'ac', paints: [0x0e1216, 0x17181a, 0x1d1a16] },
};
const CITY_FACADES = {
  nyc: ['brick', 'brownstone', 'limestone', 'office', 'glassBlue', 'brick'],
  tokyo: ['tile', 'tile', 'office', 'glassDark', 'concrete'],
  sf: ['pastel', 'brick', 'limestone', 'glassBlue', 'pastel'],
  rio: ['pastel', 'deco', 'concrete', 'pastel', 'glassTeal'],
  miami: ['deco', 'deco', 'pastel', 'glassTeal'],
  london: ['brick', 'brownstone', 'limestone', 'brick', 'glassBlue'],
  paris: ['haussmann', 'haussmann', 'haussmann', 'limestone'],
  dubai: ['glassGold', 'glassBlue', 'glassTeal', 'office', 'limestone'],
  hongkong: ['tile', 'glassDark', 'concrete', 'office', 'glassTeal'],
  sydney: ['glassBlue', 'limestone', 'office', 'glassTeal', 'brick'],
  any: ['brick', 'concrete', 'office', 'glassDark', 'tile', 'limestone', 'glassTeal'],
};

// one set of uniforms for every wall: clock, window glow for the time of day, and the nearest car lamps
const CAR_LIGHTS = 10;
const FAC_U = { uTime: { value: 0 }, uWin: { value: 1 }, uNight: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSkyHor: { value: new THREE.Color(0.5, 0.6, 0.7) }, uSkyMid: { value: new THREE.Color(0.2, 0.35, 0.6) },
  uCarCount: { value: 0 }, uCarBounds: { value: new THREE.Vector4() },
  uCarP: { value: Array.from({ length: CAR_LIGHTS }, () => new THREE.Vector3(0, -999, 0)) }, uCarC: { value: Array.from({ length: CAR_LIGHTS }, () => new THREE.Vector3()) } };

const CAR_LIGHT_GLSL = `
uniform int uCarCount;
uniform vec4 uCarBounds;
uniform vec3 uCarP[${CAR_LIGHTS}], uCarC[${CAR_LIGHTS}];
vec3 carWallLight(vec3 p, vec3 n, vec3 view, vec3 albedo, float glass) {
  if (p.y > 41.0 || !all(greaterThanEqual(p.xz, uCarBounds.xy)) ||
      !all(lessThanEqual(p.xz, uCarBounds.zw))) return vec3(0.0);
  vec3 mirror = reflect(view, n), light = vec3(0.0);
  for (int i = 0; i < ${CAR_LIGHTS}; i++) {
    if (i >= uCarCount) break;
    vec3 L = uCarP[i] - p;
    float d2 = dot(L, L);
    if (d2 > 1600.0) continue;
    L *= inversesqrt(d2 + 0.01);
    float glint = glass > 0.0 ? pow(max(dot(mirror, L), 0.0), 140.0) * glass * 1.4 / (1.0 + d2 * 0.008) : 0.0; // brighter than this and a shop pane shows a solid white disc
    light += uCarC[i] * (albedo * max(dot(n, L), 0.0) * 2.2 / (1.0 + d2 * 0.07) + glint);
  }
  return light;
}
`;

const FACADE_VS = `#include <project_vertex>
{
  mat4 fm = modelMatrix;
  #ifdef USE_INSTANCING
    fm = modelMatrix * instanceMatrix;
  #endif
  vec3 wp = (fm * vec4(transformed, 1.0)).xyz, wn = normalize(mat3(fm) * objectNormal);
  vec3 tg = normalize(vec3(wn.z, 0.0, -wn.x) + vec3(1e-5, 0.0, 0.0));
  #ifdef USE_INSTANCING
    vec3 o = fm[3].xyz;
    vFace = vec4(dot(wp - o, tg), wp.y, abs(objectNormal.x) > 0.5 ? length(fm[2].xyz) : length(fm[0].xyz), fract(sin(dot(floor(o.xz * 2.0), vec2(12.99, 78.23))) * 437.585));
  #else
    vFace = vec4(dot(wp, tg), wp.y, 0.0, 0.37);
  #endif
  vPk = vec4(0.0); vBox = vec2(-1e4, 1e4);
  #ifdef USE_INSTANCING
    float half_ = 0.5 * length(fm[1].xyz); vBox = vec2(o.y - half_, o.y + half_);
  #endif
  #ifdef USE_INSTANCING_COLOR
    if (instanceColor.r >= 2.0) { vec3 whole = floor(instanceColor); vColor = instanceColor - whole; vPk = vec4(whole, 1.0); vFace.w = (whole.r - 2.0) / 990.0; }
  #endif
  vec3 v = wp - cameraPosition;
  vRay = vec3(dot(v, tg), v.y, -dot(v, wn));
  vRoof = step(0.6, abs(wn.y));
  vWp = wp; vWn = wn;
}`;

// scanned surfaces (wall-maps.js): texture set, metres per tile, how much of the scan's contrast shows
const WALL_TEX = { brick: ['w_brick', 2.4, 0.9], brick2: ['w_brick2', 3.1, 0.85], plaster: ['w_plaster', 3.4, 1.0], stone: ['w_stone', 4.1, 0.95], concrete: ['w_concrete', 3.2, 0.9], metal: ['metal', 2.4, 0.35] };
const scanMean = key => (PHOTO[key] && PHOTO[key].mean) || [0.25, 0.25, 0.25];
applyTod = (base => function () {
  base();
  const t = W.tod;
  FAC_U.uSkyHor.value.copy(t.fog); FAC_U.uSkyMid.value.copy(t.mid); FAC_U.uNight.value = t.night;
})(applyTod);

// World-space photo detail for the solid parts (trim, stonework, props, landmarks): box faces of any size keep the
// same grain, with relief, roughness and street grime, and their painted-on floodlight only comes up after dark.
function weathered(m, set, o = {}) {
  const [key, metres, amount] = WALL_TEX[set], k = o.strength === undefined ? amount : o.strength, size = o.scale || metres, mean = scanMean(key);
  const bump = o.bump === undefined ? 0.8 : o.bump;
  const coastalPlaster = set === 'plaster' && W.map.city === 'miami';
  m.map = m.normalMap = m.roughnessMap = null;
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tGrain: { value: photoTex(key, 'map') }, tGrainN: { value: photoTex(key, 'nor') }, tGrainR: { value: photoTex(key, 'rough') }, uNight: FAC_U.uNight });
    const vary = 'varying vec3 vGp; varying vec3 vGn;\n';
    sh.vertexShader = vary + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
{
  mat4 gm = modelMatrix;
  #ifdef USE_INSTANCING
    gm = modelMatrix * instanceMatrix;
  #endif
  vGp = (gm * vec4(transformed, 1.0)).xyz; vGn = normalize(mat3(gm) * objectNormal);
}`);
    sh.fragmentShader = vary + 'uniform sampler2D tGrain, tGrainN, tGrainR; uniform float uNight;' + STREET_GLSL + '\nvec2 gUv; vec3 gT, gB, gGrain; float gDetail;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 n = normalize(vGn);
    if (abs(n.y) > 0.6) { gT = vec3(1.0, 0.0, 0.0); gB = vec3(0.0, 0.0, -1.0); gUv = vec2(vGp.x, -vGp.z); }
    else { gT = normalize(vec3(n.z, 0.0, -n.x)); gB = vec3(0.0, 1.0, 0.0); gUv = vec2(dot(vGp, gT), vGp.y); }
    gUv /= ${flo(size)};
    gDetail = 1.0 - smoothstep(58.0, 155.0, length(vViewPosition));
    gGrain = mix(vec3(1.0), pow(texture2D(tGrain, gUv).rgb, vec3(2.2)) / vec3(${mean.map(flo).join(', ')}), ${flo(k)});
    float broad = dot(texture2D(tGrain, gUv * 0.173 + 0.37).rgb, vec3(0.333));
    gGrain *= 0.82 + 0.36 * smoothstep(0.1, 0.8, broad);
    gGrain *= 0.72 + 0.28 * smoothstep(0.0, 2.2, vGp.y);
    ${coastalPlaster ? `float runoff = texture2D(tGrain, gUv * vec2(1.85, 0.24)).r;
    gGrain *= 1.0 - (0.12 * smoothstep(0.49, 0.79, runoff) + 0.10 * (1.0 - smoothstep(0.4, 1.8, vGp.y))) * (1.0 - abs(n.y));` : ''}
    diffuseColor.rgb *= gGrain * nightFall(vGp);
  }`)
      .replace('#include <roughnessmap_fragment>', `
  float roughnessFactor = roughness * 0.85;
  if (gDetail > 0.0) {
    float grainRoughness = clamp(0.55 + 0.6 * texture2D(tGrainR, gUv).g, 0.6, 1.15);
    roughnessFactor = roughness * mix(0.85, grainRoughness, gDetail);
  }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (gDetail > 0.0) {
    vec3 nm = texture2D(tGrainN, gUv).xyz * 2.0 - 1.0;
    normal = normalize(normal + (mat3(viewMatrix) * gT * nm.x + mat3(viewMatrix) * gB * nm.y) * (${flo(bump)} * gDetail));
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance = totalEmissiveRadiance * gGrain * mix(0.12, 1.0, uNight) + diffuseColor.rgb * streetGlow(vGp, vGn.y);`);
  };
  m.customProgramCacheKey = () => ['grain', set, k, size, bump].join();
  return m;
}

// Distant forest: every pixel finds its nearest tree crown, so a smooth hillside reads as packed canopy.
function forest() {
  const m = new THREE.MeshStandardMaterial({ color: C(0x3f5a2c), roughness: 0.96, envMapIntensity: 0.25 });
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    const vary = 'varying vec3 vGp;\n';
    sh.vertexShader = vary + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vGp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = vary + `vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec3 gCrown;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    // two sizes of jitter fray the outlines; without it the crowns meet in straight lines and read as facets
    vec3 warp = (h3(floor(vGp / 1.3)) - 0.5) * 0.3 + (h3(floor(vGp / 0.5)) - 0.5) * 0.16 * clamp(1.0 - length(fwidth(vGp)) * 5.0, 0.0, 1.0);
    vec3 p = vGp / 3.4 + 0.35 * sin(vGp.zxy * 0.43) + warp, cell = floor(p - 0.5);
    float near = clamp(1.4 - length(fwidth(p)) * 1.6, 0.0, 1.0);
    gCrown = vec3(0.0);
    if (near > 0.0) { // once crowns are subpixel, the average canopy already supplies all the color
      float best = 9.0; vec3 id = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        vec3 c = cell + vec3(mod(float(i), 2.0), mod(floor(float(i) / 2.0), 2.0), floor(float(i) / 4.0)), d = p - c - 0.2 - 0.6 * h3(c);
        float q = dot(d, d); if (q < best) { best = q; id = c; gCrown = d; }
      }
      vec3 tone = h3(id + 7.0);
      vec3 leaf = diffuseColor.rgb * mix(vec3(0.6, 0.75, 0.7), vec3(1.55, 1.45, 0.8), tone.x) * (1.32 - 1.05 * min(best, 0.95)) * (1.0 + clamp(1.0 - length(fwidth(vGp)) * 5.0, 0.0, 1.0) * (0.4 * sin(dot(vGp, vec3(7.1, 5.3, 6.7))) * sin(dot(vGp, vec3(-5.9, 8.1, 4.3))))); // leaf fleck, gone before it can shimmer
      diffuseColor.rgb = mix(diffuseColor.rgb, leaf, near);
      gCrown = normalize(gCrown + 1e-4) * near;
    }
  }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(normal + mat3(viewMatrix) * gCrown * 0.75);`);
  };
  m.customProgramCacheKey = () => 'forest';
  return m;
}

// Glazing on modelled bays: mirrors the sky and the street opposite, with a blind or curtain showing in some lights.
function skyGlass() {
  const m = new THREE.MeshStandardMaterial({ color: C(0x18222c), roughness: 0.12, metalness: 0.4, envMapIntensity: 0.9 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSkyHor: FAC_U.uSkyHor, uSkyMid: FAC_U.uSkyMid, uNight: FAC_U.uNight });
    const vary = 'varying vec3 vGp; varying vec3 vGn;\n';
    sh.vertexShader = vary + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
{
  mat4 gm = modelMatrix;
  #ifdef USE_INSTANCING
    gm = modelMatrix * instanceMatrix;
  #endif
  vGp = (gm * vec4(transformed, 1.0)).xyz; vGn = normalize(mat3(gm) * objectNormal);
}`);
    sh.fragmentShader = vary + 'uniform vec3 uSkyHor, uSkyMid; uniform float uNight;\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    vec3 n = normalize(vGn), view = normalize(vGp - cameraPosition);
    float light = fract(sin(dot(floor(vec3(vGp.x * 0.16, vGp.y / 7.0, vGp.z * 0.16)), vec3(12.99, 78.23, 37.71))) * 43758.5); // one answer per window
    vec3 r = reflect(view, n);
    float az = atan(r.z, r.x), block = floor(az * 9.0), roofline = 0.16 + 0.12 * sin(az * 7.0) + 0.06 * sin(az * 17.0 + 2.0);
    vec3 sky = mix(uSkyHor * 1.35, uSkyMid * 1.25, smoothstep(0.12, 0.82, r.y)) * mix(1.0, 0.78, uNight);
    vec2 wc = vec2(floor(az * 54.0), floor(r.y * 24.0)), wf = vec2(fract(az * 54.0), fract(r.y * 24.0));
    float wpane = step(0.32, wf.x) * step(0.32, wf.y);
    vec3 across = (uSkyHor * 0.22 + 0.018) * (0.45 + 0.95 * fract(sin(block * 12.9898) * 43758.5)) * (1.0 - 0.35 * wpane);
    across += uNight * mix(vec3(1.0, 0.68, 0.36), vec3(0.62, 0.82, 1.0), fract(sin(dot(wc, vec2(17.1, 31.7))) * 43758.5)) * 0.36 * wpane * step(0.84, fract(sin(dot(wc, vec2(12.99, 78.23))) * 43758.5)) * step(0.0, r.y);
    vec3 env = mix(across, sky, smoothstep(roofline - 0.012, roofline + 0.012, r.y));
    float fres = 0.26 + 0.74 * pow(1.0 - clamp(-dot(view, n), 0.0, 1.0), 3.2);
    totalEmissiveRadiance += env * vec3(0.80, 0.92, 1.0) * fres * (0.85 + 0.45 * light);
    float fold = 0.8 + 0.2 * sin((vGp.x + vGp.z) * 11.0);
    if (light > 0.6) totalEmissiveRadiance += (vec3(0.07, 0.06, 0.045) * (1.0 - uNight) + vec3(0.75, 0.52, 0.27) * uNight * (0.6 + 0.4 * fract(light * 7.0))) * fold;
  }`);
  };
  m.customProgramCacheKey = () => 'skyglass';
  return m;
}

const flo = v => v.toFixed(3);
const rgb = hex => { const c = C(hex); return `vec3(${flo(c.r)}, ${flo(c.g)}, ${flo(c.b)})`; };

// ---------- photographed rooms: a panorama pinned to the walls of a box behind each pane ----------
// js/interiors.js holds two atlases: eight shop interiors (2 x 4) and sixteen homes and offices (4 x 4, offices last).
const blankTex = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; };
const ROOM_U = { tHomes: { value: blankTex(120, 96, 66) }, tShops: { value: blankTex(130, 112, 84) } };
{
  const s = document.createElement('script'); s.src = 'js/interiors.js';
  s.onload = () => { for (const [slot, key] of [['tHomes', 'homes'], ['tShops', 'shops']]) {
    const img = new Image(); img.src = ROOM_PHOTOS[key];
    const ready = () => { const t = new THREE.Texture(img); t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; ROOM_U[slot].value = t; };
    (img.decode ? img.decode() : new Promise(r => { img.onload = r; })).then(ready, ready);
  } };
  document.head.appendChild(s);
}
// h: where the eye's ray meets the room, x and y from its centre line, z into the building. size: half width, half height, depth.
const ROOM_GLSL = `
  vec3 roomPhoto(sampler2D atlas, vec2 grid, float idx, vec3 h, vec3 size, float turn, float flip, float texels) {
    vec3 d = normalize(vec3(h.x / size.x * flip, 0.6 * h.y / size.y, h.z / size.z * 2.0 - 1.0));
    float u = fract(atan(d.x, d.z) / 6.2831853 + 0.5 + turn), v = asin(clamp(d.y, -0.99, 0.99)) / 3.14159265 + 0.5;
    vec2 at = vec2(mod(idx, grid.x), grid.y - 1.0 - floor(idx / grid.x));
    vec2 uv = (at + clamp(vec2(u, v), vec2(0.01, 0.03), vec2(0.99, 0.97))) / grid;
    return pow(texture2DLodEXT(atlas, uv, clamp(log2(max(texels, 1.0)), 0.0, 4.5)).rgb, vec3(2.2));
  }`;
// what street lamps and shop windows throw back up a wall after dark: strong at the pavement, gone by the tenth floor
const STREET_GLSL = `
  vec3 streetGlow(vec3 p, float ny) { return vec3(1.0, 0.64, 0.34) * uNight * (0.8 - 0.35 * ny) * 0.27 * exp(-max(p.y - 1.5, 0.0) * 0.15); }
  float nightFall(vec3 p) { return 1.0 - uNight * (0.28 + 0.34 * smoothstep(3.0, 24.0, p.y)); }`; // walls sink into the dark above the lamps

// Windows set one by one into modelled walls (Ocean Drive). Instance colour: r = 1 + room (0-15 homes, 20+ the shop
// interiors) + how brightly it is lit, g = its own dice, b = 1 for a round porthole or
// 40 + its distance along the front for a pane of the lobby.
function roomWindow() {
  const m = new THREE.MeshStandardMaterial({ color: C(0x0c1114), roughness: 0.1, metalness: 0.2, envMapIntensity: 0.3 });
  m.extensions = { derivatives: true, shaderTextureLOD: true };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ROOM_U, { uWin: FAC_U.uWin, uSkyHor: FAC_U.uSkyHor, uSkyMid: FAC_U.uSkyMid, uNight: FAC_U.uNight });
    sh.vertexShader = 'varying vec3 vRw, vRt, vRn, vRo; varying vec2 vRs, vRu;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  mat4 im = modelMatrix * instanceMatrix; vRw = (im * vec4(position, 1.0)).xyz; vRt = normalize(im[0].xyz); vRn = normalize(im[2].xyz); vRs = vec2(length(im[0].xyz), length(im[1].xyz)); vRu = uv - 0.5; vRo = vec3(0.0);
  #ifdef USE_INSTANCING_COLOR
    vRo = instanceColor; vColor = vec3(1.0);
  #endif`);
    sh.fragmentShader = `uniform float uWin, uNight; uniform sampler2D tHomes, tShops; uniform vec3 uSkyHor, uSkyMid; varying vec3 vRw, vRt, vRn, vRo; varying vec2 vRs, vRu;
${ROOM_GLSL}
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (abs(vRo.b - 1.0) < 0.3 && length(vRu) > 0.5) discard;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    vec3 view = normalize(vRw - cameraPosition), d = vec3(dot(view, vRt), view.y, -dot(view, vRn)); d.z = max(d.z, 0.08);
    float which = floor(vRo.r + 0.01) - 1.0, lit = fract(vRo.r), dice = vRo.g, shop = step(19.5, which);
    vec2 g = vRu * vRs; float span = step(1.5, vRo.b); g.x += span * (vRo.b - 40.0); // ground-floor panes share one lobby
    vec3 size = vec3(max(max(vRs.x * 0.5 + 0.5, 1.5), span * 7.0), vRs.y * 0.5 + 0.35, mix(3.6, 8.0, shop));
    vec3 tt = (vec3(sign(d.x), sign(d.y), 1.0) * size - vec3(g, 0.0)) / (d + vec3(1e-4));
    vec3 h = vec3(g, 0.0) + d * min(min(abs(tt.x), abs(tt.y)), abs(tt.z));
    float texels = max(fwidth(g.x), fwidth(g.y)) / max(d.z, 0.3) * 60.0, turn = floor(dice * 4.0) * 0.25, flip = fract(dice * 9.0) > 0.5 ? 1.0 : -1.0;
    vec3 c = shop > 0.5 ? roomPhoto(tShops, vec2(2.0, 4.0), which - 16.0, h, size, 0.0, flip, texels) : roomPhoto(tHomes, vec2(4.0), which, h, size, turn, flip, texels);
    vec3 lamp = mix(vec3(1.0, 0.68, 0.38), vec3(1.0, 0.86, 0.66), fract(dice * 5.0)); float grey = dot(c, vec3(0.3, 0.55, 0.15));
    c = mix(c, vec3(grey), 0.2) * lamp * (1.3 + 1.8 * grey);
    float drape = (1.0 - shop) * step(0.35, fract(dice * 13.0)) * step(0.5 - 0.06 - 0.2 * fract(dice * 17.0), abs(vRu.x)), blind = (1.0 - shop) * step(0.7, fract(dice * 23.0)) * step(0.5 - 0.9 * fract(dice * 29.0), vRu.y);
    vec3 cloth = vec3(0.6, 0.53, 0.43) * mix(0.8 + 0.2 * sin(g.x * 40.0), 0.85 + 0.15 * step(0.4, fract(g.y * 15.0)), blind);
    c = mix(c, cloth * lamp * 0.5, max(drape, blind));
    totalEmissiveRadiance += c * (lit > 0.1 ? lit : 0.02) * mix(uWin, 0.25 + 0.75 * uWin, shop) * 1.1 + cloth * max(drape, blind) * 0.05 * (1.0 - uNight);
    vec3 n = normalize(vRn), r = reflect(view, normalize(n + vRt * vRu.x * 0.05 + vec3(0.0, vRu.y * 0.04, 0.0)));
    float az = atan(r.z, r.x), line = 0.06 + 0.1 * sin(az * 7.0) * sin(az * 17.0);
    vec3 env = mix(uSkyHor * 0.14 + 0.01, mix(uSkyHor * 1.3, uSkyMid, smoothstep(0.1, 0.8, r.y)), smoothstep(line - 0.02, line + 0.02, r.y));
    totalEmissiveRadiance += env * (0.1 + 0.9 * pow(1.0 - clamp(-dot(view, n), 0.0, 1.0), 4.0)) * (1.0 - 0.45 * max(drape, blind));
  }`);
  };
  m.customProgramCacheKey = () => 'roomwindow';
  return m;
}

// A wall instance may carry its own identity in the whole part of its colour (see packFacade): seed, trim flags, lit share.
const FAC_FLAGS = { pair: 1, centre: 2, stoneBase: 4, archTop: 8, surround: 16, rows: 32, blind: 128, six: 256, keys: 512 };
const packFacade = (colour, seed, flags, lit) => new THREE.Color(Math.min(colour.r, 0.985) + 2 + Math.floor(seed * 990), Math.min(colour.g, 0.985) + flags, Math.min(colour.b, 0.985) + Math.round(clamp(lit, 0, 4) * 50));

function facadeFragment(f) {
  const scan = f.wall && WALL_TEX[f.wall], homes = f.wall && f.extra !== 'fins';
  return `
  float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + 1.0), f.x), f.y); }
  ${ROOM_GLSL}${STREET_GLSL}
  vec3 gFacAlb, gFacLight, gFacTint; float gFacRough, gFacMetal, gFacGlass, gFacRelief, gFacShade, gFacSun; vec2 gFacCell, gFacBow, gFacTilt;
  float cover(float edge, float aa) { return clamp(edge / aa + 0.5, 0.0, 1.0); }
  float bit(float n, float b) { return mod(floor(n / b), 2.0); }
  // how much of a window opening covers this point: square-headed, or rounded above the springing line
  float opening(vec2 q, float hw, float hh, float arch, float aax, float aay) {
    float sq = cover(hw - abs(q.x), aax) * cover(hh - abs(q.y), aay);
    float up = q.y - (hh - hw * 0.92), a = max(aax, aay);
    return arch < 0.5 || up < 0.0 ? sq : cover(hw - length(vec2(q.x, up)), a);
  }
  void facade(vec3 tint) {
    gFacAlb = vec3(0.03); gFacLight = vec3(0.0); gFacTint = vec3(1.0); gFacRough = 0.9; gFacMetal = gFacGlass = gFacRelief = 0.0; gFacShade = gFacSun = 1.0; gFacCell = gFacBow = gFacTilt = vec2(0.0);
    if (vRoof > 0.5) return;
    const float BW = ${flo(f.bw)}, FH = ${flo(f.fh)}, CY = ${flo(f.cy)}, DEPTH = ${flo(f.d)};
    vec2 p = vFace.xy; float fw = vFace.z, own = step(0.5, vPk.w), seed = vFace.w;
    float flags = floor(vPk.y + 0.5), litK = own > 0.5 ? floor(vPk.z + 0.5) / 50.0 : 1.0;
    float aax = max(fwidth(p.x), 0.004), aay = max(fwidth(p.y), 0.004);
    float bays = max(1.0, floor((fw - 0.5) / BW)), x = fw > 0.0 ? p.x + bays * BW * 0.5 : p.x;
    float inside = (fw > 0.0 ? step(0.0, x) * step(x, bays * BW) * step(BW * 0.9, fw) : 1.0) * (1.0 - bit(flags, ${FAC_FLAGS.blind}.0));
    float y = p.y - 3.8, top = own > 0.5 ? vBox.y : 1e4, head = top - p.y;
    vec2 cell = vec2(floor(x / BW), floor(y / FH));
    vec2 l = vec2(x - (cell.x + 0.5) * BW, y - (cell.y + 0.5) * FH - CY);
    float HW = ${flo(f.ww / 2)}, HH = ${flo(f.wh / 2)}, arch = 0.0;
    ${f.wall ? `float rowsUp = own > 0.5 ? floor(head / FH) : 9.0; // whole storeys still above this one
    // bays alternate wide and narrow, or the middle of the front opens up, instead of one repeated stamp
    if (bit(flags, 1.0) > 0.5) HW *= mod(cell.x, 2.0) < 0.5 ? 1.12 : 0.8;
    if (bit(flags, 2.0) > 0.5) HW *= abs(cell.x - (bays - 1.0) * 0.5) < 0.8 ? 1.25 : 0.9;
    HW = min(HW, BW * 0.43);
    arch = bit(flags, 8.0) * step(rowsUp, 0.5) * step(0.5, own);` : ''}
    ${scan ? `vec2 wuv = p / ${flo(scan[1])} + vec2(seed * 7.0, seed * 3.0);
    vec3 scan = texture2D(tWall, wuv).rgb;
    vec3 wall = mix(vec3(1.0), pow(scan, vec3(2.2)) / vec3(${scanMean(scan[0]).map(flo).join(', ')}), ${flo(scan[2] * (f.soft || 1))});
    wall = mix(vec3(dot(wall, vec3(0.3, 0.55, 0.15))), wall, 0.45); // the paint carries the hue, the scan its variation
    wall *= 0.84 + 0.32 * smoothstep(0.1, 0.8, dot(texture2D(tWall, wuv * 0.171 + 0.43).rgb, vec3(0.333)));` : 'vec3 wall = vec3(1.0);'}
    vec3 paint = own > 0.5 ? tint : ${rgb(f.wall ? f.base : f.curtain)} * mix(vec3(1.0), tint, 0.85);
    wall *= paint;
    gFacRough = ${scan ? 'clamp(texture2D(tRough, wuv).g, 0.5, 0.97)' : '0.24'}; gFacMetal = ${f.wall ? '0.0' : '0.6'}; gFacLight = vec3(0.0);
    gFacGlass = 0.0; gFacRelief = 1.0; gFacShade = 1.0; gFacSun = 1.0; gFacTint = vec3(1.0); gFacCell = cell + seed * 7.0; gFacBow = gFacTilt = vec2(0.0);
    // the sun in this wall's own frame: how far its shadows slide across and down for each metre of depth
    vec3 wallN = normalize(vWn), wallT = vec3(wallN.z, 0.0, -wallN.x);
    vec3 sun = vec3(dot(uSunV, wallT), uSunV.y, dot(uSunV, wallN)); vec2 slide = sun.xy / max(sun.z, 0.12);
    float broad = vn(p * 0.13 + seed * 31.0), grime = vn(p * vec2(0.9, 0.6) + seed * 7.0);
    ${f.wall ? `
    vec3 dress = ${f.sill ? rgb(f.sill) : 'vec3(0.5)'} * mix(vec3(1.0), paint / max(max(paint.r, paint.g), paint.b), 0.35) * (0.86 + 0.24 * broad);
    // the lowest storeys in dressed stone with deep joints
    float stoneRows = mod(floor(flags / 32.0), 4.0) * bit(flags, 4.0), inBase = step(y, stoneRows * FH - 0.02) * step(0.5, stoneRows);
    float course = 0.46, jy = abs(mod(p.y, course) - course * 0.5), jx = abs(mod(p.x + step(0.5, mod(floor(p.y / course), 2.0)) * 0.55, 1.1) - 0.55);
    float joint = max(cover(jy - (course * 0.5 - 0.02), aay), cover(jx - 0.535, aax));
    wall = mix(wall, dress * (0.9 + 0.2 * grime) * (1.0 - 0.6 * joint), inBase);
    gFacTilt.y += inBase * (1.0 - smoothstep(0.0, 0.05, course * 0.5 - jy)) * sign(mod(p.y, course) - course * 0.5) * 0.9 * step(aay, 0.1);
    // weather: soot low down, damp stain under the cornice, runs of rain between the windows
    float run = smoothstep(0.52, 0.8, vn(vec2(p.x * 2.4 + seed * 90.0, p.y * 0.11))) * (0.35 + 0.65 * smoothstep(9.0, 0.5, head));
    float dirt = 0.3 * run + 0.34 * smoothstep(1.7, 0.1, head) * (0.5 + 0.6 * grime) + 0.16 * smoothstep(0.55, 0.85, broad);
    wall *= (1.0 - dirt) * (0.72 + 0.28 * smoothstep(0.0, 8.0, p.y)) * (0.86 + 0.26 * broad);
    gFacAlb = wall;
    gFacSun *= 1.0 - step(0.5, own) * step(0.05, sun.z) * smoothstep(0.1, -0.1, head - 0.55 * max(slide.y, 0.0)); // shadow of the cornice
    // stone round each opening: an architrave, or a sill and a lintel with or without a keystone
    float openW = opening(l, HW, HH, arch, aax, aay) * inside * step(0.0, y);
    float full = bit(flags, 16.0), rim = mix(0.0, 0.17, full);
    float band = opening(l, HW + 0.17, HH + 0.17, arch, aax, aay) * max(full, arch) * inside * step(-0.05, y);
    float wide = cover(HW + 0.13 - abs(l.x), aax) * inside * step(0.0, y);
    float sill = cover(0.07 - abs(l.y + HH + 0.07), aay) * wide, lintel = cover(0.12 - abs(l.y - HH - 0.12), aay) * wide * (1.0 - arch);
    float keyst = bit(flags, 512.0) * cover(0.11 + 0.25 * (l.y - HH) * 0.3 - abs(l.x), aax) * cover(0.19 - abs(l.y - HH - 0.17), aay) * inside * step(0.0, y);
    float stone = max(max(band, max(sill, lintel)), keyst);
    gFacAlb *= 1.0 - 0.5 * smoothstep(0.34, 0.0, -(l.y + HH + 0.14)) * step(l.y, -HH - 0.13) * wide * (0.6 + 0.4 * grime); // shade and wash under the sill
    gFacAlb = mix(gFacAlb, dress * (0.82 + 0.3 * grime) * (1.0 - 0.35 * cover(0.018 - abs(max(abs(l.x) - HW, abs(l.y) - HH) - 0.06), max(aax, aay)) * band), stone);
    float sx = hs(vec2(floor(p.x * 7.0), cell.y + seed * 13.0)), drop = -(l.y + HH + 0.14);
    gFacAlb *= 1.0 - 0.38 * step(0.45, sx) * smoothstep(0.0, 0.05, drop) * (1.0 - smoothstep(0.2, 0.35 + 1.1 * sx, drop)) * wide;
    ` : `
    // louvred plant storeys, and a spandrel of back-painted glass across each slab
    float plant = own * step(2.5, cell.y) * step(abs(mod(cell.y + floor(seed * 9.0), 11.0) - 5.0), 0.1);
    wall *= mix(1.0, 0.35 + 0.5 * smoothstep(0.1, 0.5, abs(fract(p.y * 4.5) - 0.5)), plant); inside *= 1.0 - plant;
    gFacRough = mix(gFacRough, 0.6, plant);
    gFacAlb = wall * (0.9 + 0.2 * grime);`}
    float win = opening(l, HW, HH, arch, aax, aay) * inside * step(0.0, y);
    if (win <= 0.0) return;
    vec3 ray = normalize(vRay); ray.z = max(ray.z, 0.12);
    vec2 g = l + ray.xy / ray.z * DEPTH; // where the view meets the glass, set back in the wall
    float through = opening(g, HW, HH, arch, aax, aay);
    vec3 reveal = ${f.wall ? 'mix(wall, dress, full * 0.8)' : 'wall'} * (g.y > HH ? 0.3 : g.y < -HH ? 1.0 : 0.55);
    float id = hs(cell + seed * 91.0), id2 = hs(cell.yx + seed * 17.0);
    // sashes: the lower one sits behind the upper, each with its own stiles and meeting rail
    float FR = ${f.wall ? '0.062' : '0.035'}, a1 = max(aax, aay);
    float frame = 1.0 - opening(g, HW - FR, HH - FR, arch, aax, aay);
    float mw = 2.0 * HW / ${flo(f.mx)};
    ${f.mx > 1 ? 'frame = max(frame, cover(FR * 0.5 - abs(mod(g.x + HW + mw * 0.5, mw) - mw * 0.5), aax));' : ''}
    ${f.wall ? `float rail = ${f.mx > 2 ? 'HH * 0.42' : '0.0'};
    frame = max(frame, cover(0.035 - abs(g.y - rail), aay));
    float muntin = bit(flags, 256.0) * max(cover(0.013 - abs(mod(g.x + HW, HW * 0.5) - HW * 0.25), aax), cover(0.013 - abs(mod(g.y, HH * 0.5) - HH * 0.25), aay));
    frame = max(frame, muntin * (1.0 - smoothstep(0.02, 0.06, a1)));` : ''}
    // what is lit: homes one by one, offices by the floor and the wing
    vec2 rc = ${homes ? 'cell' : 'vec2(floor(cell.x / 3.0), cell.y)'};
    float roomW = ${homes ? 'BW * 0.5' : 'BW * 1.5'}, rx = ${homes ? 'g.x' : 'g.x + (mod(cell.x, 3.0) - 1.0) * BW'};
    float share = ${flo(f.lit)} * litK * (own > 0.5 ? 1.0 : 0.55 + 0.9 * fract(seed * 7.31)) * mix(1.0, ${homes ? '0.75' : '0.5'}, smoothstep(12.0, 60.0, p.y));
    float pickR = hs(rc + seed * 91.0);
    ${homes ? '' : `float row = step(0.9, hs(vec2(cell.y, seed * 57.0))); share = mix(share, 0.8, row * step(0.05, litK));`}
    float on = step(pickR, share), look = hs(rc + 5.0), look2 = hs(rc + 9.0);
    // most rooms are soft; a few are bright, and fewer still are cold
    float power = on * mix(0.16, 1.0, look2 * look2);
    vec3 lamp = mix(vec3(1.0, 0.56, 0.26), vec3(1.0, 0.78, 0.52), look); lamp = mix(lamp, vec3(0.74, 0.88, 1.0), step(${homes ? '0.9' : '0.55'}, hs(rc + 77.0)));
    vec3 size = vec3(roomW, FH * 0.44, ${homes ? '3.4' : '6.5'}), q = vec3(rx, g.y, 0.0);
    vec3 tt = (vec3(sign(ray.x), sign(ray.y), 1.0) * size - q) / (ray + vec3(1e-4));
    float t = min(min(abs(tt.x), abs(tt.y)), abs(tt.z)); vec3 h = q + ray * t;
    float texels = max(aax, aay) / max(ray.z, 0.3) * ${homes ? '60.0' : '26.0'};
    vec3 photo = roomPhoto(tHomes, vec2(4.0), ${homes ? 'floor(hs(rc + 41.0) * 13.0)' : '12.0 + floor(hs(rc + 41.0) * 4.0)'}, h, size, floor(hs(rc + 47.0) * 4.0) * 0.25, hs(rc + 43.0) > 0.5 ? 1.0 : -1.0, texels);
    float grey = dot(photo, vec3(0.3, 0.55, 0.15)); // the room keeps its colours, tinted by its lamp
    vec3 room = mix(photo, vec3(grey), 0.25) * lamp * (1.5 + 1.4 * grey);
    ${homes ? '' : `room += lamp * 1.6 * step(size.y - 0.02, h.y) * step(abs(fract(h.z * 0.5) - 0.5), 0.1) * step(abs(fract(h.x / 1.2) - 0.5), 0.34);`}
    room *= power;
    // a television throws moving blue over a dark room
    ${homes ? `float tv = step(0.965, hs(rc + 2.0)); room += tv * photo * vec3(0.35, 0.55, 1.0) * (0.5 + 0.5 * hs(vec2(floor(uTime * 5.0 + id * 50.0), 3.0)));` : ''}
    // blinds drawn to different heights, net curtains, heavy curtains part-closed
    float c1 = hs(cell + seed * 23.0 + 3.0), c2 = hs(cell + seed * 23.0 + 13.0);
    float blind = step(HH - 2.0 * HH * ${homes ? 'max(c1 - 0.5, 0.0) * 1.9' : 'max(c1 - 0.62, 0.0) * 1.7'}, g.y);
    float drape = ${homes ? 'step(0.52, c2) * step(HW * (0.5 + 0.4 * fract(c2 * 17.0)), abs(g.x)) * (1.0 - blind)' : '0.0'};
    float net = ${homes ? 'step(0.8, hs(cell + 19.0)) * (1.0 - blind) * (1.0 - drape)' : '0.0'};
    vec3 cloth = mix(vec3(0.62, 0.56, 0.47), mix(vec3(0.42, 0.40, 0.38), vec3(0.30, 0.20, 0.16), step(0.8, c2)), step(0.55, fract(c2 * 7.0)));
    float weave = mix(0.78 + 0.22 * sin(g.x * 38.0 + 3.0 * sin(g.x * 9.0)), 0.86, smoothstep(0.02, 0.1, aax));
    float slat = mix(0.72 + 0.28 * step(0.3, fract(g.y * 16.0)), 0.9, smoothstep(0.015, 0.05, aay));
    float hung = max(blind, drape);
    vec3 through2 = cloth * (blind > 0.5 ? slat : weave);
    room = mix(room, through2 * lamp * power * mix(0.6, 0.28, step(0.8, c2)) * (0.75 + 0.4 * smoothstep(-HH, HH, g.y)), hung);
    room = mix(room, room * 0.4 + lamp * power * 0.28 * weave, net);
    float far = smoothstep(0.3, 1.0, a1); // beyond a pixel or so per pane, settle to the average
    room = mix(room, lamp * power * 0.34, far);
    vec3 glassAlb = ${rgb(f.glass || 0x1c2329)} * (0.35 + 0.3 * hs(cell + 21.0));
    float pane = through * (1.0 - frame);
    glassAlb = mix(glassAlb, through2 * 0.34, max(hung, net * 0.4) * (1.0 - far * 0.7) * ${f.wall ? '0.9' : '0.4'});
    // the head of the opening shades the glass and sill below it, and the sun draws the reveal's edge across them
    gFacShade = 1.0 - win * (0.5 * smoothstep(HH - DEPTH * 1.5, HH, g.y) + 0.22 * smoothstep(HW - DEPTH * 0.7, HW, abs(g.x)));
    if (sun.z > 0.02) gFacSun *= mix(1.0, opening(g + slide * DEPTH, HW, HH, arch, aax * 2.0, aay * 2.0), win);
    glassAlb *= gFacShade;
    gFacTint = ${f.wall ? 'vec3(0.86, 0.93, 1.0)' : `mix(${rgb(f.glass)} * 1.6, vec3(0.85, 0.9, 0.95), 0.5)`};
    vec3 fr = ${rgb(f.frame)}; ${f.wall ? 'fr = mix(fr, mix(vec3(0.03, 0.045, 0.04), vec3(0.16, 0.045, 0.03), step(0.6, fract(seed * 23.0))), step(0.62, fract(seed * 19.0)));' : ''}
    vec3 alb = mix(reveal, fr * (0.75 + 0.35 * step(g.y, -HH + FR)) * gFacShade, through * frame);
    gFacAlb = mix(gFacAlb, mix(alb, glassAlb, pane), win);
    gFacRough = mix(gFacRough, mix(0.55, 0.14, pane), win);
    gFacMetal = mix(gFacMetal, mix(0.0, ${f.wall ? '0.25' : '0.7'} * (1.0 - hung), pane), win);
    gFacLight = room * win * pane;
    gFacGlass = win * pane * (1.0 - 0.35 * hung); gFacRelief = 1.0 - win; gFacTilt *= 1.0 - win;
    gFacBow = vec2(g.x / HW, g.y / HH) * win * pane; // float glass bellies a little between its edges
  }`;
}

function facadeMaterial(key) {
  const f = FACADES[key];
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: f.wall ? 0.45 : 0.4 });
  m.extensions = { derivatives: true, shaderTextureLOD: true };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, FAC_U, ROOM_U);
    const scan = f.wall && WALL_TEX[f.wall];
    if (scan) { sh.uniforms.tWall = { value: photoTex(scan[0], 'map') }; sh.uniforms.tNor = { value: photoTex(scan[0], 'nor') }; sh.uniforms.tRough = { value: photoTex(scan[0], 'rough') }; }
    const vary = 'varying vec4 vFace, vPk; varying vec3 vRay; varying vec2 vBox; varying float vRoof; varying vec3 vWp; varying vec3 vWn;\n';
    sh.vertexShader = vary + sh.vertexShader.replace('#include <project_vertex>', FACADE_VS);
    sh.fragmentShader = vary + `uniform float uTime, uWin; uniform vec3 uSkyHor, uSkyMid, uSunV; uniform float uNight; uniform sampler2D tHomes;\n${CAR_LIGHT_GLSL}` + (f.wall ? 'uniform sampler2D tWall, tNor, tRough;\n' : '') + facadeFragment(f) + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  facade(diffuseColor.rgb);
  diffuseColor.rgb = mix(gFacAlb * nightFall(vWp), vec3(0.03, 0.032, 0.036), vRoof);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gFacRough, 0.9, vRoof);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gFacMetal * (1.0 - vRoof);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, side = normalize(cross(up, normal) + vec3(1e-5));
    ${f.wall ? `vec3 nm = texture2D(tNor, vFace.xy / ${flo(WALL_TEX[f.wall][1])} + vec2(vFace.w * 7.0, vFace.w * 3.0)).xyz * 2.0 - 1.0;
    normal = normalize(normal + (side * (nm.x * gFacRelief + gFacTilt.x) + up * (nm.y * gFacRelief + gFacTilt.y)) * ${flo(1.2 * (f.soft || 1))} * (1.0 - vRoof));` : ''}
    normal = normalize(normal + (side * ((hs(gFacCell) - 0.5) * 0.05 + gFacBow.x * 0.018) + up * ((hs(gFacCell + 3.0) - 0.5) * 0.05 + gFacBow.y * 0.014)) * gFacGlass * (1.0 - vRoof)); // no two panes sit quite flat
  }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directDiffuse *= mix(1.0, gFacSun, 0.85 * (1.0 - vRoof)); reflectedLight.directSpecular *= gFacSun;
  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.45)); // a whole street of panes catching a low sun must not flare white`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = gFacLight * uWin * (1.0 - vRoof) + diffuseColor.rgb * streetGlow(vWp, vWn.y) * (1.0 - 0.8 * gFacGlass) * (1.0 - vRoof);
  { // passing headlamps and tail lamps light the wall and glint off the glass
    totalEmissiveRadiance += carWallLight(vWp, vWn, normalize(vWp - cameraPosition), diffuseColor.rgb, gFacGlass);
    if (gFacGlass > 0.0) { // the pane mirrors the sky, and the roofline across the street, each a little out of true
      vec3 view = normalize(vWp - cameraPosition), tg = vec3(vWn.z, 0.0, -vWn.x);
      vec2 tilt = (vec2(hs(gFacCell + 11.0), hs(gFacCell + 17.0)) - 0.5) * 0.06 + gFacBow * vec2(0.03, 0.022) + 0.008 * vec2(sin(vFace.x * 2.3 + vFace.y * 1.1), sin(vFace.y * 1.9 - vFace.x * 0.7));
      vec3 r = reflect(view, normalize(vWn + tg * tilt.x + vec3(0.0, tilt.y, 0.0)));
      float az = atan(r.z, r.x), block = floor(az * 9.0);
      float roofline = 0.06 + 0.3 * hs(vec2(block, 3.0)) + 0.05 * step(0.6, fract(az * 31.0));
      vec3 sky = mix(uSkyHor * 1.65, uSkyMid * 1.45, smoothstep(0.12, 0.82, r.y)) * mix(1.0, 0.82, uNight);
      vec2 wc = vec2(floor(az * 60.0), floor(r.y * 26.0)), wf = vec2(fract(az * 60.0), fract(r.y * 26.0));
      float pane2 = step(0.32, wf.x) * step(0.32, wf.y);
      vec3 across = (uSkyHor * 0.22 + 0.018) * (0.48 + 1.05 * hs(vec2(block, 7.0))) * (1.0 - 0.38 * pane2);
      vec3 oppTint = mix(vec3(1.0, 0.68, 0.36), vec3(0.64, 0.84, 1.0), hs(wc + 9.3));
      across += uNight * (oppTint * (0.42 * pane2 * step(0.83, hs(wc)) * step(0.0, r.y)) + vec3(1.0, 0.68, 0.38) * 0.18 * exp(-abs(r.y + 0.02) * 14.0)); // lit rooms and lamps opposite
      vec3 env = mix(across, sky, smoothstep(roofline - 0.012, roofline + 0.012, r.y));
      float fres = ${f.wall ? '0.16 + 0.84' : '0.32 + 0.68'} * pow(1.0 - clamp(-dot(view, vWn), 0.0, 1.0), 3.0);
      totalEmissiveRadiance = mix(totalEmissiveRadiance, totalEmissiveRadiance * (1.0 - fres * 0.42), gFacGlass * (1.0 - vRoof));
      totalEmissiveRadiance += env * gFacTint * fres * gFacGlass * gFacShade * (1.0 - vRoof) * ${f.wall ? '1.05' : '1.22'};
    }
  }`);
  };
  m.customProgramCacheKey = () => 'arch' + key;
  return m;
}
