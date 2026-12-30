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
function updateHeadBeams() {
  if (!HEAD.beams || !cur) return;
  const on = state === 'drive' && lightsOn && camMode !== 0 && W.night > 0.2;
  HEAD.beams.visible = on;
  if (on) { HEAD.beams.position.set(veh.x, 0, veh.z); HEAD.beams.rotation.y = veh.yaw; HEAD.beamMat.uniforms.uInt.value = 0.03 + W.night * 0.05; }
}
