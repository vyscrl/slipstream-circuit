'use strict';
// ---------- the player's headlight beams through the haze; uses BEAM_VS/BEAM_FS from canyon.js at run time ----------
const HEAD = {};
function buildHeadBeams(scene) {
  // two shafts of lit haze ahead of the car
  const mat = new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color(0.75, 0.82, 1.0) }, uInt: { value: 0.07 } } });
  const cone = new THREE.CylinderGeometry(0.1, 1.5, 13, 18, 1, true).translate(0, -6.5, 0).rotateX(-Math.PI / 2 + 0.035);
  HEAD.beams = new THREE.Group();
  for (const x of [-0.62, 0.62]) { const m = new THREE.Mesh(cone, mat); m.position.set(x, 0.72, 2.3); m.renderOrder = 7; HEAD.beams.add(m); }
  HEAD.beamMat = mat; scene.add(HEAD.beams);
}
// ---------- light on the ground: lamp pools, our own headlights and shop spill, worked out in the road and pavement shaders ----------
// No extra lights or draws: every term is a few sums, and it multiplies the surface's own colour, so grain and paint stay readable.
const STREET_U = { uStCar: { value: new THREE.Vector4(0, 0, 0, 1) }, uStHead: { value: 0 }, uStLamp: { value: 0 }, uStShop: { value: 0 }, uStNight: { value: 0 }, uStSky: { value: new THREE.Color() } };
function lightStreet(mat, road) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-street';
  mat.onBeforeCompile = sh => {
    base(sh);
    Object.assign(sh.uniforms, STREET_U);
    sh.vertexShader = 'attribute vec2 aSL; varying vec2 vSL; varying vec2 vStW;\n' + sh.vertexShader
      .replace('#include <project_vertex>', '#include <project_vertex>\n vSL = aSL; vStW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = 'uniform vec4 uStCar; uniform vec3 uStSky; uniform float uStHead, uStLamp, uStShop, uStNight; varying vec2 vSL; varying vec2 vStW;\n' + sh.fragmentShader
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if (uStNight + uStLamp + uStHead + uStShop > 0.0) {
    // lamps stand every 42 m from s = 10, alternating sides (buildWorld)
    float k = floor((vSL.x - 10.0) / 42.0 + 0.5);
    float side = mod(k, 2.0) > 0.5 ? 1.0 : -1.0;
    vec2 lampAt = vec2((vSL.x - 10.0 - k * 42.0) / 12.0, (vSL.y - side * 4.2) / 8.0);
    float pool = max(exp(-dot(lampAt, lampAt) * 1.7) - 0.015, 0.0);
    vec3 glow = vec3(1.0, 0.66, 0.34) * pool * uStLamp;
    // our headlights: two lobes that open out down the road, worked out only where they can reach
    vec2 rel = vStW - uStCar.xy;
    float ahead = dot(rel, uStCar.zw), across = dot(rel, vec2(uStCar.w, -uStCar.z));
    float wide = 1.1 + max(ahead, 0.0) * 0.13;
    if (uStHead > 0.0 && ahead > 2.0 && ahead < 66.0 && abs(across) < wide * 2.5 + 0.75) {
      float l = (across - 0.75) / wide, r = (across + 0.75) / wide;
      float beam = (exp(-l * l) + exp(-r * r)) * smoothstep(2.0, 7.5, ahead) / (1.0 + ahead * ahead * 0.0016) * (1.0 - smoothstep(38.0, 66.0, ahead));
      // road paint throws headlight straight back
      float paint = smoothstep(0.09, 0.26, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
      glow += vec3(0.86, 0.91, 1.0) * beam * uStHead * ${road ? '(1.0 + paint * 1.6)' : '0.6'};
    }
    ${road ? '' : `// shop windows light the pavement in front of them, a different amount every few metres
    float bay = fract(sin(floor(vSL.x / 4.0) * 91.7 + sign(vSL.y) * 17.3) * 43758.5453);
    float frontage = smoothstep(9.4, 13.2, abs(vSL.y));
    glow += mix(vec3(1.0, 0.62, 0.34), vec3(0.55, 0.72, 1.0), step(0.78, bay)) * frontage * frontage * smoothstep(0.25, 0.85, bay) * uStShop;`}
    reflectedLight.directDiffuse += diffuseColor.rgb * glow;
    // a little skylight, so the surface never sinks to plain black between the lamps
    reflectedLight.indirectDiffuse += diffuseColor.rgb * uStSky * uStNight;
  }`);
  };
  mat.needsUpdate = true;
}
function updateStreetLight() {
  const night = W.night, U = STREET_U;
  const k = (W.tod.lamps === undefined ? 1 : W.tod.lamps) * LIGHT.lamps;
  U.uStLamp.value = W.tod.lamp * 3.4 * k; U.uStShop.value = W.tod.win * night * 0.55 * k;
  // the sky's own light on the road; soaked tarmac sinks it, so give some back
  U.uStSky.value.copy(W.tod.mid).add(W.tod.glow).multiplyScalar(lerp(0.5, 0.75, night)); U.uStNight.value = lerp(1.1, 1, night) * (1 + W.tod.wet * 0.7); // by day it is the open sky filling the shade between the towers
  U.uStHead.value = state === 'drive' && lightsOn ? sstep(0.1, 0.85, night) * 4.2 / W.tod.exp : 0;
  U.uStCar.value.set(veh.x, veh.z, Math.sin(veh.yaw), Math.cos(veh.yaw));
}
function updateHeadBeams() {
  if (!HEAD.beams || !cur) return;
  updateStreetLight();
  const on = state === 'drive' && lightsOn && camMode !== 0 && W.night > 0.2;
  HEAD.beams.visible = on;
  if (on) { HEAD.beams.position.set(veh.x, 0, veh.z); HEAD.beams.rotation.y = veh.yaw; HEAD.beamMat.uniforms.uInt.value = 0.03 + W.night * 0.05; }
}
