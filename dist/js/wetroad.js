'use strict';
// ---------- damp night asphalt: a wet baseline after dark, and lamps drawn out into long streaks ----------
// Loaded after canyon.js and before main.js, which builds the road materials. Off in Performance quality.
const DAMP = { value: 0 }; // 0 by day or in Performance, 1 at full night

// A few surfaces shade to NaN. The mirror's small mips spread one such pixel into a block, and min(NaN, cap)
// comes out as the cap: a blocky white sheet across the road. Every read of the mirror goes through this.
const REFL_TAP = `vec3 reflTap(vec2 uv, float bias){
  vec3 c = texture2D(tRefl, uv, bias).rgb;
  if (all(greaterThanEqual(c, vec3(0.0))) && all(lessThan(c, vec3(1000.0)))) return c;
  c = texture2D(tRefl, uv, -8.0).rgb; // the full-size pixel is usually sound
  return all(greaterThanEqual(c, vec3(0.0))) && all(lessThan(c, vec3(1000.0))) ? c : vec3(0.0);
}
`;

PlanarMirror.prototype.apply = (base => function (mat, strength, grain) {
  base.call(this, mat, strength, grain);
  const planar = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    planar(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace(/texture2D\(tRefl, (clamp\([^;]*?vec2\(1\.0\)\)), bias\)\.rgb/g, 'reflTap($1, bias)')
      .replace('void main() {', REFL_TAP + 'void main() {');
  };
  if (grain !== 'asphalt') return;
  const compile = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'planar-damp';
  mat.onBeforeCompile = sh => {
    compile(sh);
    sh.uniforms.uDamp = DAMP;
    sh.fragmentShader = 'uniform float uDamp;\n' + sh.fragmentShader
      // water darkens asphalt a little, so the lights on it stand out; lane paint is lifted instead, or it drowns in the black
      .replace('#include <lights_physical_fragment>', 'float lane = smoothstep(0.1, 0.28, diffuseColor.r / (mix(1.0, 0.68, uSurfaceWet) * mix(1.0, 0.7, water)));\ndiffuseColor.rgb *= 1.0 + mix(-0.14, 0.35, lane) * uDamp;\n#include <lights_physical_fragment>')
      .replace('#include <tonemapping_fragment>', `if (uDamp > 0.01 && vRefl.w > 0.0) {
    // broad damp patches, broken along the road by the stones in the surface
    float patchy = smoothstep(0.24, 0.72, vnz(vRW.xz * 0.11 + 7.3) * 0.7 + vnz(vRW.xz * 0.47) * 0.3);
    float film = mix(0.22, 1.0, max(patchy, water));
    float stone = vnz(vRW.xz * 7.0);
    vec2 duv = vRefl.xy / vRefl.w;
    float grainy = smoothstep(6.0, 26.0, distance(cameraPosition, vRW)); // close to the camera the stones are big enough to read as smears
    duv.x += (stone - 0.5) * 0.005 * (1.0 - water) * grainy + sin(vRW.z * 3.1 + vRW.x * 2.3 + uReflT * 2.0) * 0.0004;
    float reach = 0.15 * (1.0 - 0.7 * water); // pools stay sharp, damp stone smears the light toward the eye
    vec3 streak = vec3(0.0); float total = 0.0;
    for (int i = 0; i < 5; i++) { // few taps from a small mip: this runs over most of the screen at Retina
      float k = (float(i) - 2.0 + (stone - 0.5) * 0.3) / 2.2;
      float wk = 1.0 - 0.7 * abs(k);
      vec3 s = reflTap(clamp(duv + vec2(0.0, k * reach), vec2(0.002), vec2(0.998)), 2.3);
      streak += max(min(s, vec3(6.0)) - 0.16, 0.0) * wk; total += wk; // only lights leave a trail; the road stays black
    }
    float dcos = clamp(normalize(cameraPosition - vRW).y, 0.0, 1.0);
    float sheen = 0.16 + 0.84 * pow(1.0 - dcos, 3.0);
    float side = smoothstep(0.0, 0.06, min(duv.x, 1.0 - duv.x));
    gl_FragColor.rgb += streak / total * sheen * film * side * uDamp * (0.93 + 0.15 * stone * grainy) * (1.0 - 0.65 * lane);
  }
  gl_FragColor.rgb += diffuseColor.rgb * lane * 0.09 * uDamp; // road paint is retroreflective: it must read on a black wet road
#include <tonemapping_fragment>`);
  };
})(PlanarMirror.prototype.apply);

// applyTod sets the hour's own wetness; this runs after it every driven frame and before the reflection pass
updateCanyon = (base => function (dt, view, ps) {
  base(dt, view, ps);
  const want = OPT.quality === 'smooth' || bare || !W.tod ? 0 : sstep(0.35, 0.85, W.tod.night); // bare: main.js is short of frame time
  DAMP.value += (want - DAMP.value) * Math.min(1, dt * 0.8); // fades, so the road never visibly switches
  if (W.tod) CY.refl.wet.value = Math.max(W.tod.wet, 0.55 * DAMP.value);
})(updateCanyon);
