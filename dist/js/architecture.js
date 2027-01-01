'use strict';
// ---------- architecture: street walls, recessed window frames and photographed interiors ----------
// One shader for street frontages and landmarks: recessed openings with reveals, frames and mullions,
// sills and lintels over a scanned wall surface, reflective glass, and photographed rooms behind the panes.
// bw/fh: bay and floor size; ww/wh/cy: window size and height in the bay; d: recess depth (all metres).
const FACADES = {
  brick:     { bw: 2.6, fh: 3.3, ww: 1.25, wh: 1.95, cy: 0.05, d: 0.26, mx: 2, wall: 'brick', base: 0xc08a74, frame: 0xd8d2c4, trim: 'trimLime', sill: 0xbdb2a0, lit: 0.34, extra: 'escape' },
  brownstone:{ bw: 2.9, fh: 3.5, ww: 1.3, wh: 2.2, cy: 0.0, d: 0.32, mx: 2, wall: 'brick', base: 0x8a5a48, frame: 0x24211e, trim: 'trimBrick', sill: 0x9a7f68, lit: 0.36, extra: 'sills' },
  limestone: { bw: 3.0, fh: 3.6, ww: 1.5, wh: 2.2, cy: 0.0, d: 0.3, mx: 2, wall: 'plaster', base: 0xd8ccb0, frame: 0x3a342c, trim: 'trimLime', sill: 0xcfc4aa, lit: 0.32, extra: 'sills' },
  haussmann: { bw: 2.5, fh: 3.4, ww: 1.2, wh: 2.45, cy: -0.12, d: 0.3, mx: 2, wall: 'plaster', base: 0xe4d8bc, frame: 0xeeeae0, trim: 'trimLime', sill: 0xd8cdb2, lit: 0.3, extra: 'rails' },
  pastel:    { bw: 3.0, fh: 3.3, ww: 1.4, wh: 1.85, cy: 0.05, d: 0.22, mx: 2, wall: 'plaster', base: 0xe6d8c4, frame: 0xf4f0e6, trim: 'trimLime', sill: 0xf0ead8, lit: 0.34, extra: 'balcony' },
  deco:      { bw: 3.2, fh: 3.4, ww: 2.3, wh: 1.7, cy: 0.05, d: 0.2, mx: 3, wall: 'plaster', base: 0xf0e4d4, frame: 0x2a6a72, trim: 'trimLime', sill: 0xf6efe0, lit: 0.4, extra: 'eyebrow' },
  concrete:  { bw: 3.4, fh: 3.4, ww: 2.7, wh: 1.75, cy: 0.1, d: 0.34, mx: 3, wall: 'concrete', base: 0xb4b2ac, frame: 0x1c2024, trim: 'trimStone', sill: 0x9c9a94, lit: 0.36, extra: 'ac' },
  tile:      { bw: 2.8, fh: 3.1, ww: 2.1, wh: 1.55, cy: 0.15, d: 0.2, mx: 2, wall: 'concrete', base: 0xc4bcb0, frame: 0x8a9096, trim: 'trimStone', sill: 0xa8a49c, lit: 0.42, extra: 'balcony' },
  office:    { bw: 1.8, fh: 3.8, ww: 1.56, wh: 2.5, cy: 0.1, d: 0.16, mx: 1, wall: 'metal', base: 0xaeb4bc, frame: 0x20252b, trim: 'trimDark', sill: 0x8a9098, lit: 0.4, extra: 'fins' },
  glassBlue: { bw: 1.6, fh: 3.8, ww: 1.53, wh: 3.05, cy: 0.25, d: 0.05, mx: 1, curtain: 0x22354a, glass: 0x6f9cc4, frame: 0x8c98a6, trim: 'trimDark', lit: 0.3, extra: 'fins' },
  glassTeal: { bw: 1.6, fh: 3.6, ww: 1.53, wh: 2.9, cy: 0.2, d: 0.05, mx: 1, curtain: 0x123c40, glass: 0x6fc0b8, frame: 0xc8d4d4, trim: 'trimDark', lit: 0.3, extra: 'fins' },
  glassGold: { bw: 1.7, fh: 3.8, ww: 1.62, wh: 3.1, cy: 0.2, d: 0.05, mx: 1, curtain: 0x3a2a14, glass: 0xd8ac68, frame: 0xe0c890, trim: 'trimLime', lit: 0.3, extra: 'fins' },
  glassDark: { bw: 1.5, fh: 3.5, ww: 1.44, wh: 2.75, cy: 0.2, d: 0.06, mx: 1, curtain: 0x0c1016, glass: 0x3a4a60, frame: 0x3a4048, trim: 'trimDark', lit: 0.44, extra: 'ac' },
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
const FAC_U = { uTime: { value: 0 }, uWin: { value: 1 },
  uNight: { value: 0 }, uSkyHor: { value: new THREE.Color() }, uSkyMid: { value: new THREE.Color() },
  uCarP: { value: Array.from({ length: CAR_LIGHTS }, () => new THREE.Vector3(0, -999, 0)) }, uCarC: { value: Array.from({ length: CAR_LIGHTS }, () => new THREE.Vector3()) } };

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
  vec3 v = wp - cameraPosition;
  vRay = vec3(dot(v, tg), v.y, -dot(v, wn));
  vRoof = step(0.6, abs(wn.y));
  vWp = wp; vWn = wn;
}`;

const flo = v => v.toFixed(3);
const rgb = hex => { const c = C(hex); return `vec3(${flo(c.r)}, ${flo(c.g)}, ${flo(c.b)})`; };
function facadeFragment(f) {
  return `
  float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + 1.0), f.x), f.y); }
  vec3 gFacAlb, gFacLight; float gFacRough, gFacMetal, gFacGlass, gFacRelief; vec2 gFacCell;
  float cover(float edge, float aa) { return clamp(edge / aa + 0.5, 0.0, 1.0); }
  void facade(vec3 tint) {
    const float BW = ${flo(f.bw)}, FH = ${flo(f.fh)}, HW = ${flo(f.ww / 2)}, HH = ${flo(f.wh / 2)}, CY = ${flo(f.cy)}, DEPTH = ${flo(f.d)};
    vec2 p = vFace.xy; float seed = vFace.w, fw = vFace.z;
    float aax = max(fwidth(p.x), 0.004), aay = max(fwidth(p.y), 0.004);
    float bays = max(1.0, floor((fw - 0.5) / BW)), x = fw > 0.0 ? p.x + bays * BW * 0.5 : p.x;
    float inside = fw > 0.0 ? step(0.0, x) * step(x, bays * BW) * step(BW * 0.9, fw) : 1.0;
    float y = p.y - 3.8;
    vec2 cell = vec2(floor(x / BW), floor(y / FH));
    vec2 l = vec2(x - (cell.x + 0.5) * BW, y - (cell.y + 0.5) * FH - CY);
    vec3 wall = ${f.wall ? `pow(texture2D(tWall, p / 2.4).rgb, vec3(2.2)) * 0.6 + 0.42` : `vec3(1.0)`};
    wall *= ${rgb(f.wall ? f.base : f.curtain)} * mix(vec3(1.0), tint, 0.85);
    wall *= 0.9 + 0.2 * hs(vec2(floor(p.x * 0.35), floor(p.y * 0.2)) + seed);
    gFacAlb = wall; gFacRough = ${f.wall ? '0.82' : '0.22'}; gFacMetal = ${f.wall ? '0.02' : '0.65'}; gFacLight = vec3(0.0);
    gFacGlass = 0.0; gFacRelief = 1.0; gFacCell = cell + seed * 7.0;
    float grime = vn(p * 0.42 + seed * 7.0) * 0.6 + vn(p * vec2(2.3, 1.1)) * 0.4;
    ${f.wall ? `// stone dressings: sill, lintel and the shadow they throw
    vec3 dress = ${rgb(f.sill)} * mix(vec3(1.0), tint, 0.5);
    float wide = cover(HW + 0.14 - abs(l.x), aax) * inside;
    float sill = cover(0.075 - abs(l.y + HH + 0.075), aay) * wide, lintel = cover(0.11 - abs(l.y - HH - 0.11), aay) * wide;
    gFacAlb *= 1.0 - 0.45 * cover(0.13 - abs(l.y + HH + 0.28), aay) * wide;
    gFacAlb = mix(gFacAlb, dress * (0.83 + 0.22 * grime), max(sill, lintel));
    ${['limestone', 'haussmann', 'tile', 'concrete', 'office'].includes(f.style) ? `
    // Joints and individual course tones sit over the scanned surface.
    vec2 size = ${f.style === 'tile' ? 'vec2(0.32, 0.24)' : f.style === 'office' ? 'vec2(BW, FH)' : f.style === 'concrete' ? 'vec2(1.7, 1.15)' : 'vec2(1.05, 0.48)'};
    vec2 stone = p;
    stone.x += mod(floor(stone.y / size.y), 2.0) * size.x * 0.5;
    vec2 joint = abs(fract(stone / size + 0.5) - 0.5) * size;
    float seam = max(cover(0.016 - joint.x, aax), cover(0.014 - joint.y, aay));
    float materialDetail = 1.0 - smoothstep(0.06, 0.3, max(aax, aay));
    float panelTone = hs(floor(stone / size) + seed * 29.0);
    gFacAlb *= 1.0 + materialDetail * (0.18 * (panelTone - 0.5) - 0.27 * seam);
    ` : ''}

    gFacAlb = mix(gFacAlb, dress, cover(0.11 - abs(mod(y + 0.11, FH) - 0.11), aay) * 0.85);
    gFacAlb *= 0.82 + 0.18 * smoothstep(0.0, 9.0, p.y); // grime near the street
    float sx = hs(vec2(floor(p.x * 9.0), cell.y + seed * 13.0)), drop = -(l.y + HH + 0.15); // rain streaks off the sills
    float streak = step(0.5, sx) * smoothstep(0.0, 0.06, drop) * (1.0 - smoothstep(0.15, 0.25 + sx, drop)) * wide * step(0.0, y);
    float stain = smoothstep(0.56, 0.82, grime);
    gFacAlb *= (1.0 - 0.34 * streak) * (1.0 - 0.26 * stain);
    gFacRough = clamp(0.86 - 0.34 * (1.0 - smoothstep(0.12, 0.42, grime)) - 0.2 * streak, 0.35, 0.95);
    ${f.wall === 'brick' || f.wall === 'concrete' ? `float tag = floor(p.x / 7.0), th = hs(vec2(tag, seed * 53.0)); // spray paint at street level
    if (th > 0.66 && p.y < 3.2 && fw > 0.0) {
      float u = p.x - tag * 7.0 - 1.0, span = cover(u, aax) * cover(2.0 + th * 2.0 - u, aax);
      float y0 = 1.3 + 0.38 * sin(u * 5.0 + th * 40.0) + 0.2 * sin(u * 11.3 + th * 9.0);
      vec3 ink = 0.5 + 0.45 * cos(6.283 * (th * 7.0 + vec3(0.0, 0.33, 0.67)));
      gFacAlb = mix(gFacAlb, ink * 0.22, span * cover(0.34 - abs(p.y - 1.3), aay) * step(0.45, vn(p * 3.1 + th * 30.0)));
      gFacAlb = mix(gFacAlb, ink * 0.7, span * cover(0.055 - abs(p.y - y0), aay));
    }` : ''}` : ''}
    float win = cover(HW - abs(l.x), aax) * cover(HH - abs(l.y), aay) * inside * step(0.0, y);
    if (win <= 0.0) return;
    vec3 ray = normalize(vRay); ray.z = max(ray.z, 0.12);
    vec2 g = l + ray.xy / ray.z * DEPTH; // where the view meets the glass, set back in the wall
    float through = cover(HW - abs(g.x), aax) * cover(HH - abs(g.y), aay);
    vec3 reveal = wall * (g.y > HH ? 0.28 : g.y < -HH ? 1.05 : 0.5);
    float FR = 0.055;
    float frame = max(cover(abs(g.x) - (HW - FR), aax), cover(abs(g.y) - (HH - FR), aay));
    float mw = 2.0 * HW / ${flo(f.mx)};
    frame = max(frame, ${f.mx > 1 ? 'cover(FR * 0.6 - abs(mod(g.x + HW + mw * 0.5, mw) - mw * 0.5), aax)' : '0.0'});
    ${f.wall ? 'frame = max(frame, cover(FR * 0.55 - abs(g.y - HH * 0.36), aay));' : ''}
    vec2 roomId = cell + seed * 91.0;
    float id = hs(roomId), tone = hs(roomId + 17.0);
    float on = step(id, ${flo(f.lit)} * (0.55 + seed * 0.85));
    vec2 roomUV = g / vec2(2.0 * HW, 2.0 * HH) + 0.5;
    roomUV += clamp(ray.xy / ray.z, vec2(-1.5), vec2(1.5)) * 0.13;
    vec3 photo = windowPhoto(tRoom, roomUV, tone);
    float far = smoothstep(0.20, 0.70, max(aax, aay));
    vec3 room = mix(photo, vec3(0.28, 0.19, 0.12), far);
    room *= mix(0.055, 0.56 + tone * 0.45, on) * smoothstep(0.10, 0.66, ray.z);
    vec3 glassAlb = ${rgb(f.glass || 0x2a3440)} * (0.45 + 0.35 * hs(cell + 21.0));
    float pane = through * (1.0 - frame);
    vec3 alb = mix(reveal, ${rgb(f.frame)}, through * frame);
    gFacAlb = mix(gFacAlb, mix(alb, glassAlb, pane), win);
    gFacRough = mix(gFacRough, mix(0.6, 0.2, pane), win); // mirror-smooth panes threw a low sun back as a white flare
    gFacMetal = mix(gFacMetal, mix(0.2, 0.75, pane), win);
    gFacLight = room * win * pane;
    gFacGlass = win * pane; gFacRelief = 1.0 - win;
  }`;
}

function facadeMaterial(key) {
  const f = { ...FACADES[key], style: key };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: f.wall ? 0.6 : 1.6 });
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, FAC_U);
    sh.uniforms.tRoof = { value: photoTex('concrete', 'map') };
    sh.uniforms.tRoom = { value: coastTexture(f.extra === 'fins' ? 'shop' : 'room') };
    if (f.wall) { sh.uniforms.tWall = { value: photoTex(f.wall, 'map') }; sh.uniforms.tNor = { value: photoTex(f.wall, 'nor') }; }
    const vary = 'varying vec4 vFace; varying vec3 vRay; varying float vRoof; varying vec3 vWp; varying vec3 vWn;\n';
    sh.vertexShader = vary + sh.vertexShader.replace('#include <project_vertex>', FACADE_VS);
    sh.fragmentShader = vary + `uniform sampler2D tRoom, tRoof; uniform float uTime, uWin; uniform vec3 uCarP[${CAR_LIGHTS}], uCarC[${CAR_LIGHTS}];\n` + (f.wall ? 'uniform sampler2D tWall, tNor;\n' : '') + WINDOW_PHOTO_GLSL + facadeFragment(f) + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  facade(diffuseColor.rgb);
  diffuseColor.rgb = gFacAlb;
  if (vRoof > 0.5) {
    vec3 roof = pow(texture2D(tRoof, vWp.xz / 5.0).rgb, vec3(2.2));
    float strip = min(fract(vWp.x / 1.8), fract(vWp.z / 5.0));
    float overlap = 1.0 - smoothstep(0.005, 0.025 + fwidth(strip), strip);
    diffuseColor.rgb = (0.045 + 0.2 * roof) * (1.0 - overlap * 0.24);
  }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gFacRough, 0.9, vRoof);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gFacMetal * (1.0 - vRoof);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, side = normalize(cross(up, normal) + vec3(1e-5));
    ${f.wall ? `vec3 nm = texture2D(tNor, vFace.xy / 2.4).xyz * 2.0 - 1.0;
    normal = normalize(normal + (side * nm.x + up * nm.y) * 0.8 * gFacRelief * (1.0 - vRoof));` : `// no two panes of a curtain wall sit quite flat
    normal = normalize(normal + (side * (hs(gFacCell) - 0.5) + up * (hs(gFacCell + 3.0) - 0.5)) * 0.05 * (1.0 - vRoof));`}
  }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.45)); // a whole street of panes catching a low sun must not flare white`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = gFacLight * uWin * (1.0 - vRoof);
  { // passing headlamps and tail lamps light the wall and glint off the glass
    vec3 mirror = reflect(normalize(vWp - cameraPosition), vWn);
    for (int i = 0; i < ${CAR_LIGHTS}; i++) {
      vec3 L = uCarP[i] - vWp; float d2 = dot(L, L);
      if (d2 > 1600.0) continue;
      L *= inversesqrt(d2 + 0.01);
      float glint = pow(max(dot(mirror, L), 0.0), 220.0) * gFacGlass * 7.0 / (1.0 + d2 * 0.008);
      totalEmissiveRadiance += uCarC[i] * (diffuseColor.rgb * max(dot(vWn, L), 0.0) * 2.2 / (1.0 + d2 * 0.07) + glint);
    }
  }`);
  };
  m.customProgramCacheKey = () => 'arch' + key;
  return m;
}
const WALL_TEX = { brick: ['w_brick', 2.4, 0.9], plaster: ['w_plaster', 3.4, 1.0], stone: ['w_stone', 2.9, 0.6], concrete: ['w_concrete', 3.2, 0.9], metal: ['metal', 2.4, 0.35] };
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
    sh.fragmentShader = vary + 'uniform sampler2D tGrain, tGrainN, tGrainR; uniform float uNight;\nvec2 gUv; vec3 gT, gB, gGrain;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 n = normalize(vGn);
    if (abs(n.y) > 0.6) { gT = vec3(1.0, 0.0, 0.0); gB = vec3(0.0, 0.0, -1.0); gUv = vec2(vGp.x, -vGp.z); }
    else { gT = normalize(vec3(n.z, 0.0, -n.x)); gB = vec3(0.0, 1.0, 0.0); gUv = vec2(dot(vGp, gT), vGp.y); }
    gUv /= ${flo(size)};
    gGrain = mix(vec3(1.0), pow(texture2D(tGrain, gUv).rgb, vec3(2.2)) / vec3(${mean.map(flo).join(', ')}), ${flo(k)});
    float broad = dot(texture2D(tGrain, gUv * 0.173 + 0.37).rgb, vec3(0.333));
    gGrain *= 0.82 + 0.36 * smoothstep(0.1, 0.8, broad);
    gGrain *= 0.72 + 0.28 * smoothstep(0.0, 2.2, vGp.y);
    diffuseColor.rgb *= gGrain;
  }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * clamp(0.55 + 0.6 * texture2D(tGrainR, gUv).g, 0.6, 1.15);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 nm = texture2D(tGrainN, gUv).xyz * 2.0 - 1.0;
    normal = normalize(normal + (mat3(viewMatrix) * gT * nm.x + mat3(viewMatrix) * gB * nm.y) * ${flo(bump)});
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance *= gGrain * mix(0.12, 1.0, uNight);`);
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
    vec3 warp = vec3(h3(floor(vGp / 1.7)) - 0.5) * 0.24;
    vec3 p = vGp / 4.6 + 0.35 * sin(vGp.zxy * 0.31) + warp, cell = floor(p - 0.5);
    float best = 9.0; vec3 id = vec3(0.0); gCrown = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      vec3 c = cell + vec3(mod(float(i), 2.0), mod(floor(float(i) / 2.0), 2.0), floor(float(i) / 4.0)), d = p - c - 0.2 - 0.6 * h3(c);
      float q = dot(d, d);
      if (q < best) { best = q; id = c; gCrown = d; }
    }
    float near = clamp(1.4 - length(fwidth(p)) * 1.6, 0.0, 1.0); // far off the crowns settle into their average
    vec3 tone = h3(id + 7.0);
    vec3 leaf = diffuseColor.rgb * mix(vec3(0.6, 0.75, 0.7), vec3(1.55, 1.45, 0.8), tone.x) * (1.15 - 0.55 * best) * (0.7 + 0.6 * h3(floor(vGp / 0.9)).y);
    diffuseColor.rgb = mix(diffuseColor.rgb, leaf, near);
    gCrown = normalize(gCrown + 1e-4) * near;
  }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(normal + mat3(viewMatrix) * gCrown * 0.5);`);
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
    float az = atan(r.z, r.x), roofline = 0.2 + 0.09 * sin(az * 7.0) + 0.06 * sin(az * 17.0 + 2.0);
    vec3 sky = mix(uSkyHor * 1.15, uSkyMid, smoothstep(0.15, 0.85, r.y));
    vec3 env = mix(uSkyHor * 0.16 + 0.012, sky, smoothstep(roofline - 0.012, roofline + 0.012, r.y));
    float fres = 0.3 + 0.7 * pow(1.0 - clamp(-dot(view, n), 0.0, 1.0), 3.0);
    totalEmissiveRadiance += env * vec3(0.85, 0.93, 1.0) * fres * (0.75 + 0.5 * light);
    float fold = 0.8 + 0.2 * sin((vGp.x + vGp.z) * 11.0);
    if (light > 0.6) totalEmissiveRadiance += (vec3(0.07, 0.06, 0.045) * (1.0 - uNight) + vec3(0.75, 0.52, 0.27) * uNight * (0.6 + 0.4 * fract(light * 7.0))) * fold;
  }`);
  };
  m.customProgramCacheKey = () => 'skyglass';
  return m;
}
