'use strict';
// ---------- architecture: every building wall is drawn with real window openings ----------
// One shader for street frontages and landmarks: recessed openings with reveals, frames and mullions,
// sills and lintels over a scanned wall surface, reflective glass, and a furnished room behind each pane.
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
}`;

const flo = v => v.toFixed(3);
const rgb = hex => { const c = C(hex); return `vec3(${flo(c.r)}, ${flo(c.g)}, ${flo(c.b)})`; };
function facadeFragment(f) {
  return `
  float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 gFacAlb, gFacLight; float gFacRough, gFacMetal;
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
    ${f.wall ? `// stone dressings: sill, lintel and the shadow they throw
    vec3 dress = ${rgb(f.sill)} * mix(vec3(1.0), tint, 0.5);
    float wide = cover(HW + 0.14 - abs(l.x), aax) * inside;
    float sill = cover(0.075 - abs(l.y + HH + 0.075), aay) * wide, lintel = cover(0.11 - abs(l.y - HH - 0.11), aay) * wide;
    gFacAlb *= 1.0 - 0.45 * cover(0.13 - abs(l.y + HH + 0.28), aay) * wide;
    gFacAlb = mix(gFacAlb, dress, max(sill, lintel));
    gFacAlb = mix(gFacAlb, dress, cover(0.11 - abs(mod(y + 0.11, FH) - 0.11), aay) * 0.85);
    gFacAlb *= 0.82 + 0.18 * smoothstep(0.0, 9.0, p.y); // grime near the street` : ''}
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
    // the room behind
    float id = hs(cell + seed * 91.0), id2 = hs(cell.yx + seed * 17.0);
    float on = step(id, ${flo(f.lit)});
    vec3 size = vec3(BW * 0.5, FH * 0.46, 3.6), q = vec3(g, 0.0);
    vec3 tt = (vec3(sign(ray.x), sign(ray.y), 1.0) * size - q) / (ray + vec3(1e-4));
    float t = min(min(abs(tt.x), abs(tt.y)), abs(tt.z));
    vec3 h = q + ray * t;
    float shade = h.y > size.y - 0.02 ? 0.85 + 1.5 * step(length(vec2(h.x, (h.z - 1.6) * 0.6)), 0.32) : h.y < 1.0 - size.y - 1.0 + 0.02 ? 0.22 : abs(h.x) > size.x - 0.02 ? 0.42 : 0.66;
    shade *= 1.0 - 0.62 * step(h.y, -0.35) * step(abs(h.x - (id2 - 0.5) * 1.4), 0.55) * step(2.6, h.z);
    shade *= 1.0 - 0.4 * clamp(t / 7.0, 0.0, 1.0);
    vec3 lamp = id2 < 0.62 ? vec3(1.0, 0.66, 0.36) : id2 < 0.85 ? vec3(0.95, 0.93, 0.85) : vec3(0.55, 0.72, 1.0);
    vec3 paintc = mix(vec3(0.75, 0.66, 0.55), vec3(0.45, 0.55, 0.6), hs(cell + 5.0));
    vec3 room = paintc * lamp * shade * mix(0.008, 0.62 + 0.55 * hs(cell + 9.0), on);
    float blind = step(HH - 2.0 * HH * max(hs(cell + 3.0) - 0.45, 0.0) * 1.6, g.y);
    float curtain = step(0.7, hs(cell + 13.0)) * step(HW * (0.45 + 0.3 * id2), abs(g.x));
    vec3 cloth = lamp * mix(0.012, 0.3, on) * (0.75 + 0.25 * sin(g.x * 34.0));
    room = mix(room, cloth, max(blind * (0.82 + 0.18 * step(0.3, fract(g.y * 11.0))), curtain));
    float far = smoothstep(0.25, 0.9, max(aax, aay)); // beyond a pixel or so per pane, settle to the average
    room = mix(room, lamp * on * 0.3, far);
    vec3 glassAlb = ${rgb(f.glass || 0x2a3440)} * (0.45 + 0.35 * hs(cell + 21.0));
    float pane = through * (1.0 - frame);
    vec3 alb = mix(reveal, ${rgb(f.frame)}, through * frame);
    gFacAlb = mix(gFacAlb, mix(alb, glassAlb, pane), win);
    gFacRough = mix(gFacRough, mix(0.6, 0.05, pane), win);
    gFacMetal = mix(gFacMetal, mix(0.2, 0.75, pane), win);
    gFacLight = room * win * pane;
  }`;
}

const WIN_GLOW = () => 0.12 + (W.map.tod === undefined ? 1 : TODS[W.map.tod].win) * 0.95;
function facadeMaterial(key) {
  const f = FACADES[key];
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: WIN_GLOW(), roughness: 1, metalness: 0, envMapIntensity: f.wall ? 0.6 : 1.25 });
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    if (f.wall) sh.uniforms.tWall = { value: photoTex(f.wall, 'map') };
    const vary = 'varying vec4 vFace; varying vec3 vRay; varying float vRoof;\n';
    sh.vertexShader = vary + sh.vertexShader.replace('#include <project_vertex>', FACADE_VS);
    sh.fragmentShader = vary + (f.wall ? 'uniform sampler2D tWall;\n' : '') + facadeFragment(f) + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  facade(diffuseColor.rgb);
  diffuseColor.rgb = mix(gFacAlb, vec3(0.03, 0.032, 0.036), vRoof);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gFacRough, 0.9, vRoof);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gFacMetal * (1.0 - vRoof);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= gFacLight * (1.0 - vRoof);');
  };
  m.customProgramCacheKey = () => 'arch' + key;
  return m;
}
