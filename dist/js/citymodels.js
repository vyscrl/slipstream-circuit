'use strict';
// ---------- imported buildings: real architecture along the kerb ----------
// canyon.js still rolls its dice for every frontage, but where this file claims one the original frontage becomes a fallback and a
// run of scanned or hand-modelled buildings (dist/models/city, made by tools/bake-city.py, credited in CREDITS.md) fills it.
// Every picture goes into one texture array, so a whole block is a single draw. The alpha channel marks the glass.
const CITY_STREET = {
  // fronts: how often each is picked (widths come from the files). back: towers behind the street. paint: colours for rendered walls.
  nyc: { fronts: { whitehall: 1, parkrow: 1.2, agency: 0.5, sodaworks: 0.5, north115: 1.6, produce: 1.6, grocer: 1, oldshop: 1.6, flourex: 0.8, furtex: 1, medical: 1.6, feedmill: 0.6, k_brown3: 1.6, k_brown4: 1.6, k_walkup: 1.6, k_loft: 2, k_ware: 0.8, k_mill: 1.6 },
    back: ['t_condo', 't_slab', 't_lasalle', 't_csd'], paint: ['#a8705a', '#8a5846', '#c8b496', '#b98a70', '#d8cdb8', '#96503e', '#7a5a4c'] },
  miami: { fronts: { k_deco3: 2.4, k_deco2: 2, k_deco5: 1.8, k_deco4: 2, bands: 1.2, terraces: 0.8, longblock: 0.4, townhall: 1 },
    back: ['t_miami', 't_vizcaya', 't_pivotal', 't_tan'], paint: ['#f8c4c0', '#b4e6dc', '#fbe2ae', '#c8d4f4', '#ffffff', '#f6b49c', '#a4dcdc', '#e8c8f0'] },
  paris: { fronts: { bordeaux1: 1.6, bordeaux2: 2, angers: 1.4, maison: 0.6, oculus: 0.8, brno2: 0.7, prefect: 0.8, creamhouse: 1.6 }, paint: ['#eadfc6'] },
  london: { fronts: { nivelles8: 1.2, nivelles2: 1, nivelles9: 1.3, nivelles10: 1.2, guingamp: 1, washington: 0.8, richmond: 1, georgian: 1, wentworth: 0.5, maison: 1, k_brown3: 1.3, k_brown4: 1, feedmill: 0.5, k_mill: 0.5 },
    back: ['t_lasalle', 't_csd'], paint: ['#f4eee0', '#ebe2cc', '#ffffff', '#d8d8d4', '#c9b8a0'] },
  sf: { fronts: { k_brown3: 2.4, k_brown4: 2, k_walkup: 1.4, north115: 1.2, produce: 1, oldshop: 1, townhall: 1, medical: 0.8, washington: 0.6, flourex: 0.3, k_ware: 0.6, georgian: 0.5 },
    back: ['t_pivotal', 't_lasalle'], paint: ['#f0dcae', '#9cc0b4', '#b4c8e0', '#e8a890', '#f6f0e0', '#d4b0cc', '#c8d8a8', '#e8c070'] },
  tokyo: { fronts: { asiablock: 2, fins: 1.2, grid: 1, plaza: 1, longblock: 0.8, bands: 0.8, gallery: 1, panelblock: 0.6, balconies: 0.8, k_loft: 0.3 }, back: ['t_slab', 't_pivotal', 't_csd'], paint: ['#f0f0ec'] },
  hongkong: { fronts: { asiablock: 2.4, panelblock: 1.6, balconies: 1.6, plaza: 0.8, fins: 0.8, longblock: 1, bands: 0.5 }, back: ['t_slab', 't_miami', 't_condo', 't_pivotal'], paint: ['#e8e0d0'] },
  rio: { fronts: { balconies: 1.4, terraces: 1, bands: 1, panelblock: 0.6, townhall: 1.6, k_deco4: 1.2, k_deco2: 0.8, k_walkup: 1, longblock: 0.4, gallery: 0.8 }, back: ['t_tan', 't_miami'], paint: ['#f8d878', '#f0a080', '#9cd8c8', '#ffffff', '#f4c8b0', '#a8c8ec'] },
  dubai: { fronts: { bands: 1.4, terraces: 1, longblock: 0.8, fins: 1.2, grid: 1, plaza: 1.4, agency: 0.8, k_deco4: 0.8 }, back: ['t_tan', 't_pivotal', 't_miami', 't_lasalle'], paint: ['#f4e2bc', '#ecd4a4', '#ffffff'] },
  sydney: { fronts: { flourex: 0.7, furtex: 0.8, washington: 0.8, grid: 1, fins: 1, plaza: 0.8, north115: 1.4, wentworth: 0.8, k_walkup: 1, bands: 0.6, gallery: 1, k_loft: 0.8, produce: 1 }, back: ['t_pivotal', 't_lasalle', 't_tan'], paint: ['#f0e4cc', '#e0c8a0', '#ffffff', '#c8b8a0'] },
};
const CM = { lots: [], street: null, chunks: new Map(), fallback: new Map(), ready: false, shadowRevision: 0, done: null, far: 120 };
CM.promise = new Promise(r => { CM.done = r; });

// ---- the hook in canyon.js: is this frontage ours? put() is then filtered to what belongs to the pavement and the skyline behind
function claimFrontage(s, width, side, set, put) {
  const street = W.map.city && CITY_STREET[W.map.city];
  if (!street || !cityModelsEnabled()) return put;
  CM.street = street;
  const lot = { a: s, b: s + width, side, set, chunk: Math.floor((s + width / 2) / CHUNK) };
  CM.lots.push(lot);
  return (key, u, y, out, sx, sy, sz, color, turn) => {
    if (out >= 2.4 || y < 0.2) return put(key, u, y, out, sx, sy, sz, color, turn);
    if (out < -16) {
      const s = (lot.a + lot.b) / 2;
      if (!street.back || placeClear(s, side, 60) || goldenGate(s, 60)) return put(key, u, y, out, sx, sy, sz, color, turn);
      if (FACADES[key]) lot.tower = true;
    }
    put(key, u, y, out, sx, sy, sz, color, turn, true);
  };
}
// Reserve the pilot block by Central Park while its original storefronts serve as a fallback.
function claimBlock(a, b, side, set) {
  if (!cityModelsEnabled()) return;
  CM.street = CITY_STREET[W.map.city];
  CM.lots.push({ a, b, side, set, chunk: Math.floor((a + b) / 2 / CHUNK) });
}
const QS_CM = new URLSearchParams(location.search).get('models');
const cityModelsEnabled = () => QS_CM !== 'off' && W.renderer.capabilities.isWebGL2;

// ---- textures: one array, uploaded picture by picture
const CM_PAGE = 1024;
function cmAtlas(pics) { // shelves of power-of-two pictures, so no mip level ever mixes two of them
  let layer = -1, x = CM_PAGE, y = CM_PAGE, h = 0;
  const order = pics.slice().sort((a, b) => b.ph - a.ph || b.pw - a.pw);
  for (const p of order) {
    if (x + p.pw > CM_PAGE) { x = 0; y += h; h = p.ph; }
    if (y + p.ph > CM_PAGE) { layer++; x = y = 0; h = p.ph; }
    p.layer = layer; p.x = x; p.y = y; x += p.pw;
  }
  return layer + 1;
}
function cmTexture(layers) {
  const gl = W.renderer.getContext(), tex = gl.createTexture(), levels = 7;
  W.renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.SRGB8_ALPHA8, CM_PAGE, CM_PAGE, layers);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, levels - 1);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic'); if (ext) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  const t = new THREE.DataTexture2DArray(null, CM_PAGE, CM_PAGE, layers), p = W.renderer.properties.get(t); // version stays 0: three only binds it
  p.__webglTexture = tex; p.__webglInit = true;
  return { t, put(p, img) {
    W.renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (let y = 0; y < p.ph; y += p.h) for (let x = 0; x < p.pw; x += p.w) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, p.x + x, p.y + y, p.layer, p.w, p.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, img);
  }, mips() { W.renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } };
}

// ---- material
const CM_U = { tCity: { value: null } };
function cityMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, vertexColors: true, envMapIntensity: 0.55 });
  m.extensions = { derivatives: true, shaderTextureLOD: true }; m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, FAC_U, CM_U, ROOM_U, { uStLamp: STREET_U.uStLamp, uStNight: STREET_U.uStNight });
    const vary = 'varying vec2 vCuv; flat varying vec4 vTag; varying float vS; varying vec3 vWp; varying vec3 vWn; flat varying vec2 vFh;\n';
    sh.vertexShader = 'attribute vec2 aUv; attribute vec4 aTag; attribute vec3 aRun;\n' + vary + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vCuv = aUv; vTag = aTag; vS = aRun.x; vFh = aRun.yz; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = vary + `precision highp sampler2DArray; uniform sampler2DArray tCity;
uniform sampler2D tHomes, tShops;
uniform float uWin, uNight, uStLamp, uStNight; uniform vec3 uSkyHor, uSkyMid;
${CAR_LIGHT_GLSL}
float ch(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ch(i), ch(i + vec2(1.0, 0.0)), f.x), mix(ch(i + vec2(0.0, 1.0)), ch(i + 1.0), f.x), f.y); }
${ROOM_GLSL}
float cmGlass, cmLevel, cmDistance, cmNear, cmReveal = 1.0, cmParty = 0.0; vec3 cmTx;
` + sh.fragmentShader
      .replace('#include <color_fragment>', `
  vec4 tx = texture(tCity, vec3(vCuv, vTag.x), -0.6);
  if (tx.a < 0.18) discard; // railings and lattice
  cmGlass = 1.0 - smoothstep(0.80, 0.94, tx.a); cmLevel = clamp((tx.a * 255.0 - 90.0) / 130.0, 0.0, 1.0);
  if (cmGlass > 0.0 && cmLevel < 0.006) cmLevel = ch(vec2(floor(vS / 1.45) + vTag.w * 91.0, floor((vWp.y - vFh.y) / max(vFh.x, 1.0))));
  cmDistance = length(vViewPosition);
  cmNear = 1.0 - smoothstep(25.0, 70.0, cmDistance);
  cmTx = tx.rgb;
  if (cmGlass > 0.0 && cmNear > 0.0) { // the pane sits back in its opening: wall a hand's width above, or beside, shades it
    float a = dFdx(vWp.y), b = dFdy(vWp.y), len = a * a + b * b + 1e-8;
    vec2 up = (dFdx(vCuv) * a + dFdy(vCuv) * b) / len; // picture coordinates per metre of height
    float head = smoothstep(0.86, 0.96, texture(tCity, vec3(vCuv + up * 0.17, vTag.x)).a), jamb = smoothstep(0.86, 0.96, texture(tCity, vec3(vCuv + vec2(up.y, -up.x) * 0.09, vTag.x)).a);
    cmReveal = 1.0 - cmNear * cmGlass * max(0.65 * head, 0.4 * jamb);
    diffuseColor.rgb *= cmReveal;
  }
  vec2 wall2 = vec2(vS, vWp.y);
  float weather = mix(0.86, 1.08, cn(wall2 * vec2(0.35, 0.16) + vTag.w * 9.0)) * mix(0.72, 1.0, smoothstep(-0.2, 2.6, vWp.y)); // soot and damp, heaviest at the pavement
  weather *= mix(0.55, 1.0, smoothstep(0.7, 1.9, vWp.y)); // splash and grime: pale granite plinths and steps glared at lamp height
  ${W.map.city === 'miami' ? `float stucco = cn(wall2 * vec2(0.7, 1.7) + vTag.w * 17.0);
  float runoff = cn(wall2 * vec2(2.6, 0.48) + vTag.w * 7.0);
  weather *= mix(0.84, 1.07, smoothstep(0.18, 0.83, stucco)) * (1.0 - 0.13 * smoothstep(0.54, 0.85, runoff));
  ` : ''}
  diffuseColor.rgb *= tx.rgb * mix(weather, 1.0, cmGlass);
  if (vTag.y > 999.0 && cmGlass < 0.01 && vWp.y > vFh.y + 0.3) { // a blank party wall gets a few columns of windows, some lit
    float storey = max(vFh.x, 2.6), u = dot(vWp.xz, normalize(vec2(-vWn.z, vWn.x))) / 3.1, up = (vWp.y - vFh.y) / storey;
    vec2 f = vec2(fract(u), fract(up));
    float has = step(0.45, ch(vec2(floor(u) * 7.3 + vTag.w * 31.0, 3.1)));
    vec2 feather = clamp(fwidth(vec2(u, up)), vec2(0.003), vec2(0.18));
    vec2 edge = abs(f - vec2(0.5, 0.52));
    vec2 rimMask = 1.0 - smoothstep(vec2(0.22, 0.30) - feather, vec2(0.22, 0.30) + feather, edge);
    vec2 glassMask = 1.0 - smoothstep(vec2(0.19, 0.26) - feather, vec2(0.19, 0.26) + feather, edge);
    float frame = has * rimMask.x * rimMask.y, pane = has * glassMask.x * glassMask.y;
    float sash = 1.0 - smoothstep(0.018, 0.018 + feather.y, abs(f.y - 0.48));
    diffuseColor.rgb *= 1.0 - 0.42 * frame;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.024, 0.031, 0.043), vec3(0.060, 0.069, 0.078), sash), pane);
    cmParty = pane * step(0.74, ch(vec2(floor(u) * 3.1 + vTag.w * 11.0, floor(up) * 5.7))) * (1.0 - 0.8 * sash);
  }
  ${W.map.city === 'nyc' ? `float entranceShade = mix(0.81, 1.0, smoothstep(0.35, 3.9, vWp.y));
  diffuseColor.rgb *= mix(entranceShade, 1.0, cmGlass);` : ''}
  ${W.map.city === 'london' ? `float damp = (1.0 - smoothstep(0.3, 1.6, vWp.y)) * (1.0 - cmGlass);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.78, 0.84, 0.86), damp * uNight);` : ''}
  diffuseColor.rgb *= mix(1.0, 0.45, cmGlass * step(0.3, uNight)); // unlit rooms go dark behind the glass`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(${W.map.city === 'london' ? 'mix(0.9, 0.56, damp * uNight)' : '0.9'}, 0.16, cmGlass);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.25 * cmGlass;')
      .replace('#include <normal_fragment_maps>', `
  if (cmNear > 0.0 && cmGlass < 0.98) { // brick courses and mouldings catch the light: relief read from the picture's own shading
    vec3 k = vec3(0.3, 0.59, 0.11);
    float h0 = sqrt(dot(tx.rgb, k)), hx = sqrt(dot(texture(tCity, vec3(vCuv + dFdx(vCuv), vTag.x)).rgb, k)), hy = sqrt(dot(texture(tCity, vec3(vCuv + dFdy(vCuv), vTag.x)).rgb, k));
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), ra = cross(sy, normal), rb = cross(normal, sx); float det = dot(sx, ra);
    vec3 grad = sign(det) * ((hx - h0) * ra + (hy - h0) * rb) * 0.05 * cmNear * (1.0 - cmGlass);
    vec3 bump = abs(det) * normal - grad;
    float bumpSize = dot(bump, bump);
    if (bumpSize > 1e-22) normal = bump * inversesqrt(bumpSize);
  }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.45));
  { // the street lamps (every 42 m, alternating sides) wash the lower floors; dusk keeps the tops readable
    float nx = length(vWn.xz), near = (fract((vS - vTag.z * 42.0 - 10.0) / 84.0 + 0.5) - 0.5) * 84.0, over = (fract((vS + vTag.z * 42.0 - 52.0) / 84.0 + 0.5) - 0.5) * 84.0;
    float dy = vWp.y - 8.4, a = near * near + dy * dy + 81.0, b = over * over + dy * dy + 300.0;
    vec3 wash = vec3(1.0, 0.66, 0.36) * uStLamp * nx * step(vTag.z, 1.5) * (9.0 * 7.0 / (a * sqrt(a)) + 17.0 * 7.0 / (b * sqrt(b)));
    reflectedLight.directDiffuse += diffuseColor.rgb * wash * (1.0 - cmGlass);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.5, 0.58, 0.9) * uStNight * ${W.map.city === 'nyc' ? '0.42' : '0.6'};
  }`)
      .replace('#include <emissivemap_fragment>', `
  {
    vec3 view = normalize(vWp - cameraPosition);
    totalEmissiveRadiance += carWallLight(vWp, vWn, view, diffuseColor.rgb, cmGlass) + cmParty * vec3(0.5, 0.33, 0.16) * uWin;
    if (cmGlass > 0.0) {
      vec3 tg = normalize(vec3(vWn.z, 0.0, -vWn.x) + vec3(1e-5, 0.0, 0.0));
      float pane = floor(cmLevel * 130.0 + 0.5), storey = floor((vWp.y - vFh.y) / vFh.x), shop = step(vWp.y, vFh.y);
      vec2 tilt = vec2(ch(vec2(pane, vTag.y)), ch(vec2(vTag.y, pane + 7.0))) - 0.5;
      vec3 r = reflect(view, normalize(vWn + (tg * tilt.x + vec3(0.0, tilt.y, 0.0)) * 0.06));
      float az = atan(r.z, r.x), block = floor(az * 9.0), roof = 0.08 + 0.3 * ch(vec2(block, 3.0));
      vec3 sky = mix(uSkyHor * 1.5, uSkyMid * 1.25, smoothstep(0.15, 0.85, r.y)), across = (uSkyHor * 0.16 + 0.01) * (0.45 + 1.1 * ch(vec2(block, 7.0)));
      float fres = 0.22 + 0.78 * pow(1.0 - clamp(-dot(view, vWn), 0.0, 1.0), 3.5);
      totalEmissiveRadiance += mix(across, sky, smoothstep(roof - 0.02, roof + 0.02, r.y)) * fres * cmGlass * cmReveal * (${W.map.city === 'nyc' ? '0.78 + 1.05' : '0.55 + 0.9'} * sqrt(dot(cmTx, vec3(0.333))));
      float h1 = ch(vec2(vTag.y + storey * 3.1, vTag.w * 77.0)), h2 = ch(vec2(pane + storey * 11.0, vTag.y + vTag.w * 31.0));
      float share = mix(0.30 + 0.34 * h1, 0.58 + 0.34 * h1, shop);
      float on = 1.0 - smoothstep(share - 0.03, share + 0.03, cmLevel);
      vec3 lamp = h2 < 0.55 ? vec3(1.0, 0.60, 0.28) : h2 < 0.8 ? vec3(1.0, 0.80, 0.55) : h2 < 0.95 ? vec3(0.78, 0.90, 1.0) : vec3(0.45, 0.55, 1.0);
      lamp = mix(lamp, vec3(1.0, 0.78, 0.52), shop * 0.7);
      float far = smoothstep(60.0, 160.0, cmDistance);
      float texels = max(fwidth(vS), fwidth(vWp.y)) * 48.0;
      vec3 averageRoom = vec3(0.2, 0.16, 0.12);
      vec3 room = averageRoom;
      if (far < 1.0) {
        // a room behind the pane: the wall, floor and ceiling shift as you drive past
        vec3 ray = vec3(dot(view, tg), view.y, max(-dot(view, vWn), 0.15)), size = vec3(1.9, vFh.x * 0.5, 4.2);
        vec3 q = vec3((fract(vS / 3.8) - 0.5) * 3.8, (fract((vWp.y - vFh.y) / vFh.x) - 0.5) * vFh.x, 0.0);
        vec3 tt = (vec3(sign(ray.xy), 1.0) * size - q) / (ray + vec3(1e-4)); float t = min(min(abs(tt.x), abs(tt.y)), abs(tt.z));
        vec3 h = q + ray * t;
        float ceiling = step(size.y - 0.03, h.y), ground = step(h.y, 0.03 - size.y), back = step(size.z - 0.03, h.z);
        float lit = ceiling > 0.5 ? 1.0 + 2.2 * (1.0 - smoothstep(0.2, 0.5, length(h.xz - vec2(0.0, 2.0)))) : ground > 0.5 ? 0.25 : mix(0.5, 0.8, back);
        lit *= 1.0 - 0.45 * back * step(0.62, cn(vec2(h.x * 2.2 + vTag.y, h.y * 1.9 + storey * 5.0)));
        float roomId = floor(h1 * 15.999), shopId = floor(h1 * 7.999);
        vec3 photo = shop > 0.5
          ? roomPhoto(tShops, vec2(2.0, 4.0), shopId, h, size, 0.0, 1.0, texels)
          : roomPhoto(tHomes, vec2(4.0), roomId, h, size, floor(h2 * 4.0) * 0.25, 1.0, texels);
        room = mix(photo * min(lit, 1.15), averageRoom, far);
      }
      room *= lamp;
      room *= mix(0.46, 0.86, ch(vec2(pane, storey + 3.0))); // distinct levels even along a row of identical panes
      room *= 0.35 + 0.9 * sqrt(dot(cmTx, vec3(0.333))); // retain blinds, bars and frames in the original texture
      room *= mix(1.0, 0.85 / (1.0 + 0.65 * max(room.r, max(room.g, room.b))), shop); // a lit shop front glows; it is not a white hole in the wall
      totalEmissiveRadiance += room * mix(0.035, 1.0, on) * uWin * cmGlass * mix(1.0, cmReveal, 0.8);
    }
  }`);
  };
  m.customProgramCacheKey = () => 'citymodels';
  return m;
}

// ---- layout: fill each run of claimed lots with whole buildings
function cmRuns() {
  const runs = [];
  for (const side of [-1, 1]) {
    let run = null;
    const lots = CM.lots.filter(l => l.side === side).sort((a, b) => a.a - b.a);
    for (const l of lots) {
      if (run && run.chunk === l.chunk && l.a - run.b < 7) run.b = l.b;
      else runs.push(run = { a: l.a, b: l.b, side, set: l.set, chunk: l.chunk });
    }
  }
  return runs;
}
function cmBow(a, b, side, p = posAt(a, side * WALK)) { // how far the road edge bends away from a straight front of this length
  const q = posAt(b, side * WALK), m = posAt((a + b) / 2, side * WALK);
  return Math.hypot((p.x + q.x) / 2 - m.x, (p.z + q.z) / 2 - m.z);
}
function cmPlan(models) {
  const odds = CM.street.fronts, ids = Object.keys(odds).filter(id => models[id]), r = localRand(20261), plan = [], recent = [];
  const shortest = ids.reduce((best, id) => models[id].w < models[best].w ? id : best);
  for (const run of cmRuns()) {
    const len = run.b - run.a;
    // Retries revisit the same offsets. Keep the spline work out of the retry loop.
    const fitsAt = new Map();
    let best = null;
    for (let tries = 0; tries < 60; tries++) {
      const row = []; let used = 0;
      while (used < len - 2) {
        let fits = fitsAt.get(used);
        if (!fits) {
          const from = run.a + used;
          const edge = posAt(from, run.side * WALK);
          const byWidth = new Map();
          fits = ids.filter(id => {
            const width = models[id].w;
            if (used + width >= len * 1.03 + 1) return false;
            if (!byWidth.has(width)) byWidth.set(width, cmBow(from, from + width, run.side, edge) < 0.9);
            return byWidth.get(width);
          });
          fitsAt.set(used, fits);
        }
        const last = row.length ? row.slice(-3).map(e => e.id) : recent.slice(-3);
        const pool = fits.filter(id => !last.includes(id)), from = pool.length ? pool : fits; if (!from.length) break;
        let k = r() * from.reduce((n, id) => n + odds[id], 0), id = from[0]; for (const c of from) { k -= odds[c]; if (k <= 0) { id = c; break; } }
        row.push({ id, w: models[id].w }); used += models[id].w;
      }
      if (!row.length) { used = models[shortest].w; row.push({ id: shortest, w: used }); }
      const k = len / used, bad = Math.abs(Math.log(k)) + row.length * 0.0005; if (!best || bad < best.bad) best = { bad, k, row };
    }
    let s = run.a;
    for (const e of best.row) { const w = e.w * best.k; plan.push({ id: e.id, s: s + w / 2, w, k: best.k, side: run.side, set: run.set, chunk: run.chunk, rnd: r() }); recent.push(e.id); s += w; }
  }
  const backs = (CM.street.back || []).filter(id => models[id]), at = { '-1': -1e9, 1: -1e9 };
  if (backs.length) for (const l of CM.lots) if (l.tower) {
    const s = (l.a + l.b) / 2; if (s - at[l.side] < 68 || s > W.L - 40 || s < 40) continue;
    const id = backs[(r() * backs.length) | 0]; at[l.side] = s; plan.push({ id, s, w: models[id].w, k: 1, side: l.side, set: l.set, chunk: l.chunk, rnd: r(), tower: true, drop: r() * 12 });
  }
  return plan;
}

// ---- loading, a small piece per step so no frame is held up
const cmStep = () => new Promise(r => setTimeout(r, 0));
const cmBytes = async (b64, Type) => new Type(await (await fetch('data:application/octet-stream;base64,' + b64)).arrayBuffer());
function cmScript(id) {
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'models/city/' + id + '.js'; s.onload = () => { const d = window.CITY_MODELS && window.CITY_MODELS[id]; if (d) delete window.CITY_MODELS[id]; s.remove(); d ? ok(d) : no(id); }; s.onerror = () => { s.remove(); no(id); }; document.head.append(s); });
}
// Compression can collapse a thin triangle or quantize an averaged normal to zero.
function cleanCityTriangles(lod) {
  const { pos, nor, span, idx } = lod;
  let end = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const x = pos[b] - pos[a], y = pos[b + 1] - pos[a + 1], z = pos[b + 2] - pos[a + 2];
    const u = pos[c] - pos[a], v = pos[c + 1] - pos[a + 1], w = pos[c + 2] - pos[a + 2];
    const nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u;
    if (!(nx || ny || nz)) continue;
    idx[end++] = idx[i]; idx[end++] = idx[i + 1]; idx[end++] = idx[i + 2];
    if ((nor[a] || nor[a + 1] || nor[a + 2]) &&
        (nor[b] || nor[b + 1] || nor[b + 2]) &&
        (nor[c] || nor[c + 1] || nor[c + 2])) continue;
    // Restore the nonuniform position scale before using the first valid adjoining face.
    const sx = nx * span[1] * span[2], sy = ny * span[0] * span[2], sz = nz * span[0] * span[1];
    const scale = 127 / Math.hypot(sx, sy, sz);
    for (const k of [a, b, c]) {
      if (nor[k] || nor[k + 1] || nor[k + 2]) continue;
      nor[k] = Math.round(sx * scale); nor[k + 1] = Math.round(sy * scale); nor[k + 2] = Math.round(sz * scale);
    }
  }
  // Vertices left unused by the removed faces still have valid attributes.
  for (let i = 0; i < nor.length; i += 3) if (!(nor[i] || nor[i + 1] || nor[i + 2])) nor[i + 1] = 127;
  lod.idx = idx.subarray(0, end);
  lod.t = end / 3;
}

// the roller shutter in the terraces picture came out of the bake blotched; lay clean steel slats over that rectangle
function cmShutter(tex, p) {
  if (!p || p.pw !== 512) return;
  const w = 83, h = 71, px = new ImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const slat = y % 5, v = (slat === 0 ? 92 : slat === 1 ? 168 : 142) - (y < 4 ? 40 : 0) - (y > h - 7 ? 30 : 0) + ((x * 7 + y * 13) % 5) - (x < 3 || x > w - 4 ? 35 : 0);
    px.data.set([v - 3, v, v + 5, 255], (y * w + x) * 4);
  }
  tex.put({ x: p.x + 304, y: p.y + 436, layer: p.layer, w, h, pw: w, ph: h }, px);
}

// the building kits' window panes are a plain dark swatch that came out of the bake as solid paint: mark it as glass (alpha 90),
// which also asks the shader to light each window by its own dice
function cmPanes(tex, p) {
  if (!p || !p.flat) return;
  const px = new ImageData(p.w, p.h);
  for (let i = 0; i < px.data.length; i += 4) px.data.set([27, 31, 34, 90], i);
  tex.put(p, px);
}

// these were baked without a wall behind parts of the ground floor, and the skyline showed through the building
const CM_OPEN = new Set(['sodaworks', 'parkrow', 'agency', 'asiablock', 'richmond', 'prefect']);
let cmShopMat = null;
function cmBacking(list) { // a lit shop front a couple of metres inside each of them
  if (!cmShopMat) {
    const map = canvasTex(512, 256, (x, w, h) => {
      const r = localRand(6060);
      x.fillStyle = '#0d0b0a'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) {
        const left = i * 128 + 8, warm = x.createLinearGradient(0, 24, 0, h);
        warm.addColorStop(0, '#6a4a28'); warm.addColorStop(1, '#1c1410');
        x.fillStyle = warm; x.fillRect(left, 24, 112, h - 36);
        for (let row = 0; row < 3; row++) for (let at = left + 6; at < left + 100; at += 9 + r() * 10) { x.fillStyle = `hsl(${r() * 360},${25 + r() * 30}%,${14 + r() * 20}%)`; x.fillRect(at, 110 + row * 40 - 8 - r() * 16, 7, 8 + r() * 16); }
        x.fillStyle = '#ffd9a0'; x.fillRect(left + 20, 34, 72, 4);
        x.fillStyle = '#141210'; x.fillRect(left + 54, 24, 5, h - 36);
      }
    });
    cmShopMat = new THREE.MeshBasicMaterial({ map, color: 0xbdb5aa });
  }
  const pos = [], uv = [], idx = [];
  for (const e of list) {
    const q = posAt(e.s, e.side * (WALK + 0.3 + e.set + cmBow(e.s - e.w / 2, e.s + e.w / 2, e.side) + 2.4)), half = e.w / 2 - 0.15, base = pos.length / 3;
    for (const [u, y] of [[-1, 0], [1, 0], [1, 4.3], [-1, 4.3]]) { pos.push(q.x + q.tx * u * half, y, q.z + q.tz * u * half); uv.push((u + 1) * e.w / 18, y / 4.3); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  cmShopMat.side = THREE.DoubleSide; cmShopMat.map.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(g, cmShopMat); m.matrixAutoUpdate = false; m.userData.lod = -1;
  return m;
}

async function cmLoad() {
  const models = {}, ids = [...Object.keys(CM.street.fronts), ...(CM.street.back || [])], shared = {}, pool = new Map();
  const kit = name => shared[name] = shared[name] || cmScript(name);
  await Promise.all(ids.map(async id => {
    try {
      const d = await cmScript(id);
      for (const l of d.lod) { l.pos = await cmBytes(l.pos, Uint16Array); l.nor = await cmBytes(l.nor, Int8Array); l.uv = await cmBytes(l.uv, Float32Array); l.tag = await cmBytes(l.tag, Uint8Array); l.idx = await cmBytes(l.idx, l.wide ? Uint32Array : Uint16Array); cleanCityTriangles(l); }
      for (let i = 0; i < d.img.length; i++) {
        const p = d.img[i], key = p.ref ? `${p.ref}/${p.key}` : `${id}/${i}`;
        if (!pool.has(key)) pool.set(key, (async () => {
          const uri = p.ref ? (await kit(p.ref))[p.key] : p.uri;
          p.bmp = await createImageBitmap(await (await fetch(uri)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
          p.uri = null;
          p.pw = p.tile ? CM_PAGE : p.flat ? 64 : p.w;
          p.ph = p.tile ? CM_PAGE : p.flat ? 64 : p.h;
          return p;
        })());
        d.img[i] = await pool.get(key);
      }
      models[id] = d;
    } catch (e) { console.warn('city model missing', id, e && e.message || ''); }
  }));
  if (!Object.keys(CM.street.fronts).some(id => models[id])) return CM.done();
  const pics = [...new Set(Object.values(models).flatMap(d => d.img))].filter(p => p.bmp); if (!pics.length) return CM.done();
  const layers = cmAtlas(pics), tex = cmTexture(layers);
  for (const p of pics) { tex.put(p, p.bmp); p.bmp.close && p.bmp.close(); p.bmp = null; await cmStep(); }
  if (models.terraces) cmShutter(tex, models.terraces.img[0]);
  // which flat swatch is the window pane, in each of the kit-built buildings
  for (const [id, n] of Object.entries({ k_deco2: 1, k_deco3: 1, k_deco4: 1, k_deco5: 1, k_brown3: 3, k_brown4: 3, k_walkup: 3, k_ware: 3, k_mill: 2, k_loft: 2 })) if (models[id]) cmPanes(tex, models[id].img[n]);
  tex.mips(); CM_U.tCity.value = tex.t; await cmStep();
  CM.layers = layers; CM.models = models; CM.mat = cityMaterial(); CM.paints = CM.street.paint.map(h => { const c = C(h); return [c.r, c.g, c.b]; }); CM.plan = cmPlan(models);
  const cells = new Map();
  for (const e of CM.plan) { const c = e.chunk; (cells.get(c) || cells.set(c, []).get(c)).push(e); }
  for (const [c, list] of cells) {
    const g = new THREE.Group(), at = posAt((c + 0.5) * CHUNK, 0);
    for (const lod of [0, 1]) for (const side of [-1, 1]) { const part = list.filter(e => e.side === side); if (!part.length) continue; const m = cmMerge(part, models, lod); m.userData.lod = lod; g.add(m); await cmStep(); }
    const open = list.filter(e => CM_OPEN.has(e.id) && !e.tower);
    if (open.length) g.add(cmBacking(open));
    g.matrixAutoUpdate = false; CM.chunks.set(c, { g, x: at.x, z: at.z, live: false });
  }
  CM.ready = true; CM.done();
}
const lz0 = l => l.lo[2] + l.span[2]; // how far a model reaches forward of its own origin
const CM_TINT = [[1, 1, 1], [1, 0.96, 0.9], [0.92, 0.95, 1], [0.86, 0.84, 0.82], [1.04, 1, 0.94], [0.95, 0.9, 0.86]];
function cmMerge(list, models, lod) {
  let nv = 0, ni = 0; for (const e of list) { const l = models[e.id].lod[Math.min(lod, models[e.id].lod.length - 1)]; nv += l.n; ni += l.t * 3; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), tag = new Float32Array(nv * 4), run = new Float32Array(nv * 3), col = new Uint8Array(nv * 4), idx = nv <= 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  let v = 0, i = 0;
  for (const e of list) {
    const d = models[e.id], l = d.lod[Math.min(lod, d.lod.length - 1)], bow = cmBow(e.s - e.w / 2, e.s + e.w / 2, e.side);
    const q = posAt(e.s, e.side * (WALK + 0.3 + e.set + (e.tower ? 19 + e.drop + lz0(l) : bow))), nx = -e.side * q.tz, nz = e.side * q.tx, ax = nz, az = -nx, sgn = ax * q.tx + az * q.tz > 0 ? 1 : -1;
    const t = CM_TINT[(e.rnd * 97 | 0) % CM_TINT.length], [lx, ly, lz] = l.lo, [sx, sy, sz] = l.span, lampSide = e.tower ? 2 : e.side > 0 ? 1 : 0, paint = CM.paints[(e.rnd * 331 | 0) % CM.paints.length];
    for (let k = 0; k < l.idx.length; k++) idx[i++] = l.idx[k] + v;
    for (let k = 0; k < l.n; k++, v++) {
      const x = (lx + l.pos[k * 3] / 65535 * sx) * e.k, y = ly + l.pos[k * 3 + 1] / 65535 * sy, z = lz + l.pos[k * 3 + 2] / 65535 * sz, p = d.img[l.tag[k * 2]];
      pos[v * 3] = q.x + ax * x + nx * z; pos[v * 3 + 1] = y; pos[v * 3 + 2] = q.z + az * x + nz * z;
      const a = l.nor[k * 3], c = l.nor[k * 3 + 2]; nor[v * 4] = ax * a + nx * c; nor[v * 4 + 1] = l.nor[k * 3 + 1]; nor[v * 4 + 2] = az * a + nz * c;
      if (p.tile) { uv[v * 2] = l.uv[k * 2] * p.w / CM_PAGE; uv[v * 2 + 1] = l.uv[k * 2 + 1] * p.h / CM_PAGE; }
      else { uv[v * 2] = (p.x + 0.5 + l.uv[k * 2] * (p.pw - 1)) / CM_PAGE; uv[v * 2 + 1] = (p.y + 0.5 + l.uv[k * 2 + 1] * (p.ph - 1)) / CM_PAGE; }
      tag[v * 4] = p.layer; tag[v * 4 + 1] = l.tag[k * 2 + 1] + (p.tile && Math.abs(a) > 3 * Math.abs(c) ? 1000 : 0); // +1000: a plain side wall tag[v * 4 + 2] = lampSide; tag[v * 4 + 3] = e.rnd;
      run[v * 3] = e.s + sgn * x; run[v * 3 + 1] = d.fh; run[v * 3 + 2] = d.y0;
      const c0 = p.paint === 1 ? paint : t, m0 = p.paint === 1 ? 255 : 225; for (let c = 0; c < 3; c++) col[v * 4 + c] = Math.min(255, (p.paint === 2 ? 0.45 + 0.55 * paint[c] : c0[c]) * m0); col[v * 4 + 3] = 255;
    }
  }
  const g = new THREE.BufferGeometry(), A = (n, a, s, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, s, norm));
  A('position', pos, 3); A('normal', nor, 4, true); A('aUv', uv, 2); A('aTag', tag, 4); A('aRun', run, 3); A('color', col, 4, true); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, CM.mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
}

// Keep the original frontage until a replacement can enter without a visible change during a race.
cullChunks = (base => function (view, far, detail) {
  base(view, far, detail);
  if (!CM.ready) return;
  const p = _sph.center.setFromMatrixPosition(view.matrixWorld).clone();
  const driving = typeof state !== 'undefined' && state === 'drive' && !warming && !shotAuto;
  for (const [c, ch] of CM.chunks) {
    const d2 = (ch.x - p.x) ** 2 + (ch.z - p.z) ** 2;
    _sph.center.set(ch.x, 30, ch.z);
    const seen = d2 < far * far && (d2 < 90 * 90 || _fr.intersectsSphere(_sph));
    if (!ch.live && (!driving || !seen || d2 > 200 * 200)) {
      ch.live = true;
      CM.shadowRevision++;
      CM.scene.add(ch.g);
      const fallback = CM.fallback.get(c);
      if (fallback) fallback.visible = false;
    }
    if (ch.live) {
      ch.g.visible = seen;
      if (seen) {
        const lod = far < 200 || d2 > CM.far * CM.far ? 1 : 0;
        for (const m of ch.g.children) m.visible = m.userData.lod === lod || m.userData.lod === -1;
      }
    }
  }
})(cullChunks);
buildCanyon = (base => function (scene) {
  base(scene);
  if (!CM.lots.length) return;
  CM.scene = scene;
  // The high-detail NYC kit includes individual fire-escape treads and frames. Give them the near draw.
  if (W.map.city === 'nyc') CM.far = 102;
  setTimeout(() => cmLoad().catch(e => { console.warn('city models', e); CM.done(); }), 0);
})(buildCanyon);
// the loading screen on RACE waits for the buildings too (main.js decides everything else)
window.streetPending = () => CM.lots.length > 0 && !CM.ready; // asked by main.js, which can start a race before this file's load hook runs
addEventListener('load', () => {
  if (typeof whenArrived !== 'function') return;
  whenArrived = (base => (withStreet, done) => base(withStreet, () => {
    if (!withStreet || !CM.lots.length || CM.ready) return done();
    Promise.race([CM.promise, new Promise(r => setTimeout(r, 6000))]).then(done);
  }))(whenArrived);
  // the buildings are not in the scene until they are first seen: lend the warm-up one block, or their shader links mid-drive
  compileBoth = (base => () => {
    const block = CM.ready && CM.chunks.size && CM.chunks.values().next().value;
    if (!block || block.live) return base();
    scene.add(block.g);
    try { base(); } finally { scene.remove(block.g); }
  })(compileBoth);
});
