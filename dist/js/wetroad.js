'use strict';
// ---------- damp night asphalt: a wet baseline after dark, and lamps drawn out into long streaks ----------
// Loaded after canyon.js and before main.js, which builds the road materials. Off in Performance quality.
const DAMP = { value: 0 }; // 0 by day or in Performance, 1 at full night
// where the player's car is (xy) and faces (zw), and how hard it is throwing water
const TRAIL = { uTrailCar: { value: new THREE.Vector4(0, 0, 0, 1) }, uTrailK: { value: 0 } };

// A few surfaces shade to NaN. The mirror's small mips spread one such pixel into a block, and min(NaN, cap)
// comes out as the cap: a blocky white sheet across the road. Every read of the mirror goes through this.
const REFL_TAP = `vec3 reflTap(vec2 uv, float bias){
  vec3 c = texture2D(tRefl, uv, bias).rgb;
  if (all(greaterThanEqual(c, vec3(0.0))) && all(lessThan(c, vec3(1000.0)))) return c;
  c = texture2D(tRefl, uv, -8.0).rgb; // the full-size pixel is usually sound
  return all(greaterThanEqual(c, vec3(0.0))) && all(lessThan(c, vec3(1000.0))) ? c : vec3(0.0);
}
// the streak's read, at a level of its own choosing; anything invalid goes the same way as above
vec3 reflSoft(vec2 uv){
#if __VERSION__ >= 300
  vec3 c = texture2DLodEXT(tRefl, uv, 2.0).rgb;
  if (all(greaterThanEqual(c, vec3(0.0))) && all(lessThan(c, vec3(1000.0)))) return c;
#endif
  return reflTap(uv, 2.3);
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
  const alpine = W.map && W.map.passo;
  mat.customProgramCacheKey = () => alpine ? 'planar-damp-alpine' : 'planar-damp';
  mat.onBeforeCompile = sh => {
    compile(sh);
    sh.uniforms.uDamp = DAMP;
    Object.assign(sh.uniforms, TRAIL);
    if (alpine) {
      // Intermittent films connect the shallow roadside puddles after rain.
      sh.fragmentShader = sh.fragmentShader
        .replace('float pool = smoothstep(0.64, 0.74,', 'float pool = smoothstep(0.49, 0.65,')
        .replace('mix(0.095 * uSurfaceWet, 0.92, water)', 'mix(0.14 * uSurfaceWet, 1.04, water)');
    }
    sh.fragmentShader = 'uniform float uDamp, uTrailK;\nuniform vec4 uTrailCar;\n' + sh.fragmentShader
      // water darkens asphalt a little, so the lights on it stand out; lane paint is lifted instead, or it drowns in the black
      .replace('#include <lights_physical_fragment>', 'float lane = smoothstep(0.1, 0.28, diffuseColor.r / (mix(1.0, 0.68, uSurfaceWet) * mix(1.0, 0.7, water)));\nfloat soak = vnz(vRW.xz * vec2(0.55, 0.12) + 3.1);\ndiffuseColor.rgb *= 1.0 + mix(-0.18 - 0.3 * soak, 0.35, lane) * uDamp;\n' + (alpine ? 'diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.65, 0.73, 0.83), vec3(1.0), lane), uSurfaceWet);\n' : '') + '#include <lights_physical_fragment>')
      // the sky and street caught by the rough surface read as a grey veil: a water film throws that light down the road instead
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= 1.0 - 0.6 * uDamp * (1.0 - water);')
      // the same for the soft mirror: dim walls and sky nearly drop out of it, lamps and signs stay
      .replace('gl_FragColor.rgb += min(rf, vec3(5.0))', 'rf = mix(rf, rf * smoothstep(0.02, 0.28, max(rf.r, max(rf.g, rf.b))), 0.7 * uDamp);\n    gl_FragColor.rgb += min(rf, vec3(5.0))')
      .replace('#include <tonemapping_fragment>', `if (uDamp > 0.01 && vRefl.w > 0.0) {
    // broad damp patches, broken along the road by the stones in the surface
    float patchy = smoothstep(0.24, 0.72, vnz(vRW.xz * 0.11 + 7.3) * 0.7 + vnz(vRW.xz * 0.47) * 0.3);
    float film = mix(0.22, 1.0, max(patchy, water));
    float stone = vnz(vRW.xz * 7.0);
    float ripple = vnz(vRW.xz * vec2(5.0, 1.6)); // short broken dashes along the road
    vec2 duv = vRefl.xy / vRefl.w;
    float grainy = smoothstep(6.0, 26.0, distance(cameraPosition, vRW)); // close to the camera the stones are big enough to read as smears
    duv.x += (stone - 0.5) * 0.005 * (1.0 - water) * grainy + sin(vRW.z * 3.1 + vRW.x * 2.3 + uReflT * 2.0) * 0.0004;
    float reach = 0.13 * (1.0 - 0.7 * water); // pools stay sharp, damp stone smears the light toward the eye
    vec3 streak = vec3(0.0); float total = 0.0;
    for (int i = 0; i < 5; i++) { // few taps from a small mip: this runs over most of the screen at Retina
      float k = (float(i) - 2.0 + (stone - 0.5) * 0.3) / 2.2;
      float wk = 1.0 - 0.7 * min(abs(k), 1.0);
      // a fixed mip, soft enough that the five taps overlap into one streak, and no ringing from the stones' jitter on the level
      vec3 s = reflSoft(clamp(duv + vec2(0.0, k * reach), vec2(0.002), vec2(0.998)));
      s = min(s, vec3(6.0)); float l = max(s.r, max(s.g, s.b));
      streak += s * smoothstep(0.07, 0.55, l) * wk; total += wk; // a soft knee, not a subtraction: lamps and signs lead, lit windows follow, the dark stays black
    }
    float dcos = clamp(normalize(cameraPosition - vRW).y, 0.0, 1.0);
    float sheen = 0.16 + 0.84 * pow(1.0 - dcos, 3.0);
    float side = smoothstep(0.0, 0.06, min(duv.x, 1.0 - duv.x));
    // the rear tyres squeeze the water out: two drier tracks follow the car and close again behind it
    vec2 rel = vRW.xz - uTrailCar.xy;
    float back = -dot(rel, uTrailCar.zw), off = abs(abs(rel.x * uTrailCar.w - rel.y * uTrailCar.z) - 0.82);
    float trail = uTrailK * (1.0 - smoothstep(0.09, 0.24, off)) * smoothstep(1.4, 2.4, back) * (1.0 - smoothstep(5.0, 15.0, back));
    gl_FragColor.rgb *= 1.0 - 0.25 * trail * uDamp;
    gl_FragColor.rgb += streak / total * 1.3 * (0.7 + 0.6 * ripple) * sheen * film * side * uDamp * (0.93 + 0.15 * stone * grainy) * (1.0 - 0.65 * lane) * (1.0 - 0.75 * trail);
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
  if (veh) { TRAIL.uTrailCar.value.set(veh.x, veh.z, Math.sin(veh.yaw), Math.cos(veh.yaw)); TRAIL.uTrailK.value = clamp((veh.speed - 6) / 20, 0, 1); }
  if (W.tod) CY.refl.wet.value = Math.max(W.tod.wet, 0.55 * DAMP.value);
})(updateCanyon);
