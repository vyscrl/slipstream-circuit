'use strict';
// ---------- city life: street steam, a searchlight helicopter at night, birds by day. Load after trees.js ----------
const LIFE = { u: { uTime: { value: 0 } }, heli: null, birds: null, anchor: null };
const STEAM_CITIES = { nyc: 34, london: 12, hongkong: 16, tokyo: 12, rain: 14 };

// puffs live entirely on the GPU: one quad per puff, turned to face the camera
function buildSteam(scene, vents) {
  const PER = 14, n = vents.length * PER, quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  const at = new Float32Array(n * 4), r = localRand(3131);
  vents.forEach((v, i) => { for (let k = 0; k < PER; k++) at.set([v.x, v.y, v.z, (k + r() * 0.6) / PER], (i * PER + k) * 4); });
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  g.setAttribute('puff', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: LIFE.u,
    vertexShader: `attribute vec4 puff; uniform float uTime; varying vec2 vUv; varying float vA;
    void main(){ float t=fract(uTime*0.22+puff.w);
      vec3 c=puff.xyz+vec3(t*t*1.6+sin(puff.w*40.0+t*5.0)*0.28*t, t*3.6, cos(puff.w*23.0+t*4.0)*0.3*t);
      vec4 mv=viewMatrix*vec4(c,1.0); float d=-mv.z;
      mv.xy+=position.xy*(0.35+t*1.9);
      vUv=uv; vA=smoothstep(0.0,0.12,t)*(1.0-t)*smoothstep(1.5,5.0,d)*(1.0-smoothstep(90.0,150.0,d));
      gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vUv; varying float vA;
    void main(){ float a=smoothstep(0.5,0.08,length(vUv-0.5))*vA*0.3; if(a<0.004) discard; gl_FragColor=vec4(0.55,0.53,0.56,a);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh);
}

// New York's orange-and-white stacks over the steam mains
function buildStacks(scene, vents) {
  const map = canvasTex(16, 128, x => { for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? '#e8e4da' : '#d8641c'; x.fillRect(0, i * 25.6, 16, 25.6); } }, { repeat: false });
  const geo = new THREE.CylinderGeometry(0.17, 0.24, 1.5, 12, 1, true); geo.translate(0, 0.75, 0);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.6, side: THREE.DoubleSide }), vents.length), d = new THREE.Object3D();
  vents.forEach((v, i) => { d.position.set(v.x, 0.15, v.z); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
  m.frustumCulled = false; scene.add(m);
}

function buildHeli(scene) {
  const g = new THREE.Group(), dark = new THREE.MeshBasicMaterial({ color: 0x07080c, fog: false });
  const part = (geo, x, y, z, mat = dark) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  part(new THREE.SphereGeometry(1.5, 12, 8), 0, 0, 0).scale.set(1, 0.85, 1.7);
  part(new THREE.BoxGeometry(0.35, 0.35, 5.2), 0, 0.2, -4.2);
  part(new THREE.BoxGeometry(0.12, 1.5, 0.6), 0, 0.8, -6.6);
  const rotor = part(new THREE.BoxGeometry(11, 0.05, 0.28), 0, 1.45, 0);
  rotor.add(new THREE.Mesh(rotor.geometry, dark)); rotor.children[0].rotation.y = Math.PI / 2;
  const lamp = c => new THREE.MeshBasicMaterial({ color: c, fog: false });
  const red = part(new THREE.SphereGeometry(0.28, 6, 5), 0, -1.35, -0.8, lamp(0xff2818));
  const white = part(new THREE.SphereGeometry(0.22, 6, 5), 0, 1.6, -6.6, lamp(0xffffff));
  // the beam: a long soft cone, brightest at the lamp
  const cone = new THREE.CylinderGeometry(0.4, 13, 120, 24, 1, true); cone.translate(0, -60, 0);
  const beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY=-position.y/120.0; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vY; varying vec3 vN, vV; void main(){ float soft=pow(abs(dot(normalize(vN),normalize(vV))),2.0); gl_FragColor=vec4(vec3(0.75,0.83,1.0)*soft*(1.0-vY)*(1.0-vY)*0.16,1.0); }` }));
  beam.position.set(0, -1, 1.6); g.add(beam);
  g.scale.setScalar(1.5); scene.add(g);
  LIFE.heli = { g, rotor, beam, red, white };
}

function buildBirds(scene) {
  const n = 28, g = new THREE.InstancedBufferGeometry(), r = localRand(17), seed = new Float32Array(n * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = r();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.22, -0.95, 0, -0.18, 0, 0, -0.08, 0, 0, 0.22, 0, 0, -0.08, 0.95, 0, -0.18], 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const u = { uTime: LIFE.u.uTime, uAt: { value: new THREE.Vector3() } };
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 uAt;
    void main(){ float a=uTime*0.22+seed.x*1.6; float rad=26.0+seed.y*16.0;
      vec3 c=uAt+vec3(cos(a)*rad+seed.w*9.0, seed.z*11.0+sin(uTime*0.6+seed.w*20.0)*1.5, sin(a)*rad);
      vec3 p=position; p.y+=abs(p.x)*sin(uTime*9.0+seed.w*30.0)*0.55;
      float h=-a; p.xz=mat2(cos(h),-sin(h),sin(h),cos(h))*p.xz;
      gl_Position=projectionMatrix*viewMatrix*vec4(c+p*1.15,1.0); }`,
    fragmentShader: `void main(){ gl_FragColor=vec4(0.035,0.035,0.045,1.0); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  LIFE.birds = { mesh, at: u.uAt.value };
}

buildDressing = (base => function (scene) {
  base(scene);
  const theme = W.map.theme, count = STEAM_CITIES[theme], vents = [];
  if (count) {
    const r = localRand(616);
    for (let i = 0; i < count; i++) {
      const s = (i + 0.2 + r() * 0.6) * W.L / count, sg = r() < 0.5 ? -1 : 1, q = posAt(s, sg * (ROAD_HALF + 0.95));
      vents.push({ x: q.x, y: theme === 'nyc' ? 1.7 : 0.2, z: q.z });
    }
    buildSteam(scene, vents);
    if (theme === 'nyc') buildStacks(scene, vents);
  }
  buildHeli(scene); buildBirds(scene);
})(buildDressing);

// driven from the main view's cull, which runs once a frame
cullChunks = (base => function (view, far, detail) {
  base(view, far, detail);
  if (far <= 200 || view !== camera || !LIFE.heli) return;
  const t = performance.now() / 1000 % 3600, night = W.tod.lamp > 0.5, p = view.position;
  LIFE.u.uTime.value = t;
  // the sky traffic hangs over the street ahead, drifting after the car so it can be seen between the towers
  const e = view.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, ahead = V3(p.x - e[8] / l * 190, 0, p.z - e[10] / l * 190);
  if (!LIFE.anchor) LIFE.anchor = ahead.clone();
  LIFE.anchor.lerp(ahead, 0.012);
  const a = LIFE.anchor, H = LIFE.heli, B = LIFE.birds;
  H.g.visible = night; B.mesh.visible = !night && !(CY && CY.rain > 0.3);
  if (night) {
    const k = t * 0.16;
    H.g.position.set(a.x + Math.cos(k) * 14, 44 + Math.sin(t * 0.4) * 3, a.z + Math.sin(k) * 14);
    H.g.rotation.y = -k; H.rotor.rotation.y = t * 31;
    H.beam.rotation.set(Math.sin(t * 0.7) * 0.35, 0, -0.35 + Math.cos(t * 0.53) * 0.3);
    H.red.visible = t % 1.1 < 0.16; H.white.visible = (t + 0.5) % 1.7 < 0.07;
  } else B.at.set(a.x, 48, a.z);
})(cullChunks);
