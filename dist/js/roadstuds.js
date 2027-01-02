'use strict';
// ---------- reflective road studs: white on the lane and edge lines, amber beside the double yellow ----------
// The idea of studs that catch the headlights comes from Strada: Passo Sera (Leonxlnx, MIT); this is our own build.
// One point batch for the whole lap, so the lot costs a single draw.
const STUD_LINES = [[-7.02, 0], [-3.75, 0], [-0.36, 1], [0.36, 1], [3.75, 0], [7.02, 0]], STUD_STEP = 12;

function buildRoadStuds(scene) {
  const pos = [], tone = [];
  for (let s = 3; s < W.L; s += STUD_STEP) for (const [lat, amber] of STUD_LINES) {
    const q = posAt(s, lat);
    pos.push(q.x, 0.03, q.z);
    tone.push(...(amber ? [1, 0.56, 0.08] : [0.86, 0.93, 1]));
  }
  const g = new THREE.BufferGeometry(), size = new THREE.Vector2();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 3));
  const u = { uNight: { value: 0 }, uScale: { value: 700 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false,
    // retro-reflectors: they blaze where the headlamps reach and fade to dull glass beyond
    vertexShader: `attribute vec3 tone; uniform float uNight, uScale; varying vec3 vC; varying float vA;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(-mv.z, 0.1);
  float beam = 1.0 - smoothstep(18.0, 110.0, d);
  gl_PointSize = clamp(0.16 * uScale / d, 1.4, 12.0);
  vC = mix(vec3(0.22, 0.22, 0.23), tone * (0.5 + 3.2 * beam), uNight);
  vA = mix(0.75, 1.0, uNight) * (1.0 - smoothstep(150.0, 260.0, d));
  gl_Position = projectionMatrix * mv; gl_Position.z -= 0.00004 * gl_Position.w; }`,
    fragmentShader: `varying vec3 vC; varying float vA;
void main(){ vec2 p = (gl_PointCoord - 0.5) * vec2(2.0, 3.4); float a = 1.0 - smoothstep(0.55, 1.0, length(p)); if (a < 0.02) discard; gl_FragColor = vec4(vC, a * vA);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`,
  });
  const studs = new THREE.Points(g, mat);
  studs.frustumCulled = false; studs.matrixAutoUpdate = false; studs.renderOrder = 3;
  studs.onBeforeRender = renderer => {
    const t = W.tod, target = renderer.getRenderTarget();
    u.uNight.value = t ? clamp((t.night - 0.15) / 0.45, 0, 1) : 0;
    u.uScale.value = (target ? target.height : renderer.getDrawingBufferSize(size).y) * 0.72;
  };
  scene.add(studs);
}
buildDressing = (base => function (scene) { base(scene); buildRoadStuds(scene); })(buildDressing);
