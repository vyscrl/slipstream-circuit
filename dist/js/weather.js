'use strict';
// ---------- sky, height haze, GPU rain and splashes. Hooks the existing builders, so load before main.js ----------

// Haze settles in the street and thins with height, so tower tops stand out of it. Patched before anything compiles.
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: '#ifdef USE_FOG\nvarying vec3 vFogRay;\n#endif',
  fog_vertex: '#ifdef USE_FOG\nvFogRay = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif',
  fog_pars_fragment: `#ifdef USE_FOG
uniform vec3 fogColor; varying vec3 vFogRay;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear; uniform float fogFar;
#endif
#endif`,
  fog_fragment: `#ifdef USE_FOG
float fogDist = length(vFogRay);
float fogRise = 0.016 * vFogRay.y; fogRise = abs(fogRise) < 0.001 ? 0.001 : fogRise;
float fogThin = clamp(exp(-0.016 * max(cameraPosition.y - 3.0, 0.0)) * (1.0 - exp(-fogRise)) / fogRise, 0.12, 1.15);
#ifdef FOG_EXP2
float fogAmt = fogDensity * fogDist * fogThin;
float fogFactor = 1.0 - exp(-fogAmt * fogAmt);
#else
float fogFactor = smoothstep(fogNear, fogFar, fogDist);
#endif
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`,
});

// A lamp that cannot reach a pixel (out of range, outside its cone, or switched off) skips the whole lighting
// sum there. three.js works out directLight.visible and then ignores it.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin
  .replace(/RE_Direct\( directLight, geometry, material, reflectedLight \);/g, 'if ( directLight.visible ) RE_Direct( directLight, geometry, material, reflectedLight );');

// tiling fractal noise, baked once: red is broad, green the fine breakup (the sea and the moon use it)
function cloudNoise() {
  const N = 256, data = new Uint8Array(N * N * 4), r = localRand(90210);
  const octave = cells => {
    const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r();
    return (x, y) => {
      const fx = x / N * cells, fy = y / N * cells, ix = fx | 0, iy = fy | 0, tx = sstep(0, 1, fx - ix), ty = sstep(0, 1, fy - iy);
      const at = (i, j) => g[(j % cells) * cells + (i % cells)];
      return lerp(lerp(at(ix, iy), at(ix + 1, iy), tx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), tx), ty);
    };
  };
  const body = [4, 8, 16, 32, 64].map(octave), fine = [24, 48, 96].map(octave);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 0, b = 0, w = 0.5; for (const o of body) { a += o(x, y) * w; w *= 0.52; } w = 0.55; for (const o of fine) { b += o(x, y) * w; w *= 0.5; }
    const i = (y * N + x) * 4; data[i] = clamp(a * 255, 0, 255); data[i + 1] = clamp(b * 255, 0, 255); data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const SKYFX = { flash: { value: 0 }, next: 6, t: 0 };
// ---------- rain: streaks and splashes that live entirely on the GPU ----------
const RAIN_U = { uTime: { value: 0 }, uOpacity: { value: 0 }, uWind: { value: new THREE.Vector3(1.6, -24, 0.7) }, uAhead: { value: new THREE.Vector2(0, 1) } };
function rainSeeds(count) {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const s = new Float32Array(count * 4), r = localRand(count);
  for (let i = 0; i < s.length; i++) s[i] = r();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = count;
  return g;
}
function buildRain(p) {
  const streak = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: RAIN_U,
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 uWind; varying vec2 vUv; varying float vA;
    void main(){ vec3 box=vec3(44.0,22.0,44.0);
      vec3 vel=uWind*(0.85+seed.w*0.3);
      vec3 c=mod(seed.xyz*box+vec3(uWind.x,uWind.y,uWind.z)*uTime*(0.9+seed.w*0.2)-cameraPosition,box)-box*0.5+cameraPosition+vec3(0.0,4.0,0.0);
      vec3 along=normalize(vel); vec3 side=normalize(cross(along,c-cameraPosition));
      float len=0.55+seed.w*0.75;
      vec3 w=c+along*position.y*len+side*position.x*0.011;
      vUv=uv; float dist=length(c-cameraPosition); vA=smoothstep(0.8,3.0,dist)*(1.0-smoothstep(14.0,23.0,dist))*(0.4+seed.w*0.6);
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`,
    fragmentShader: `uniform float uOpacity; varying vec2 vUv; varying float vA;
    void main(){ float a=(1.0-abs(vUv.x-0.5)*2.0)*sin(vUv.y*3.14159); gl_FragColor=vec4(vec3(0.62,0.72,0.9)*a*vA*uOpacity*1.5,1.0); }` });
  const splash = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: RAIN_U,
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec2 uAhead; varying vec2 vUv; varying float vT;
    float h(float n){return fract(sin(n)*43758.5453);}
    void main(){ float k=uTime*(1.7+seed.w)+seed.z*7.0; float cyc=floor(k); vT=fract(k);
      vec2 p=vec2(h(seed.x*91.0+cyc),h(seed.y*57.0+cyc*1.7));
      vec2 centre=cameraPosition.xz+uAhead*13.0;
      vec2 at=mod(p*30.0-centre,30.0)-15.0+centre;
      float size=(0.03+vT*0.17)*(0.6+seed.w);
      vec3 w=vec3(at.x+position.x*size,0.035,at.y-position.y*size);
      vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`,
    fragmentShader: `uniform float uOpacity; varying vec2 vUv; varying float vT;
    void main(){ float d=length(vUv-0.5)*2.0; float ring=smoothstep(0.22,0.0,abs(d-0.75)); float drop=smoothstep(0.35,0.0,d)*(1.0-smoothstep(0.0,0.3,vT));
      gl_FragColor=vec4(vec3(0.6,0.68,0.82)*(ring*(1.0-vT)*(1.0-vT)*0.45+drop*0.7)*uOpacity,1.0); }` });
  const mesh = new THREE.Mesh(rainSeeds(3200), streak), rings = new THREE.Mesh(rainSeeds(620), splash);
  mesh.frustumCulled = rings.frustumCulled = false; mesh.renderOrder = 6; rings.renderOrder = 4; mesh.add(rings);
  const old = p.mesh, scene = old.parent;
  scene.remove(old); scene.add(mesh); p.g.dispose(); p.mat.dispose();
  p.mesh = mesh; p.mat = { opacity: 0 }; p.gpu = true;
}
Precip.prototype.update = function (dt, cam, vx, vz) {
  if (this.kind === 'snow') return;
  if (!this.gpu) buildRain(this);
  RAIN_U.uTime.value = (RAIN_U.uTime.value + dt) % 600;
  RAIN_U.uOpacity.value = Math.min(1, this.mat.opacity * 1.7);
  RAIN_U.uWind.value.set(1.6 - vx * 2.2, -24, 0.7 - vz * 2.2);
  const e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; RAIN_U.uAhead.value.set(-e[8] / l, -e[10] / l);
  // sheet lightning in a real downpour
  SKYFX.t += dt;
  let flash = SKYFX.flash.value * Math.exp(-dt * 9);
  if (CY && CY.rain > 0.3 && SKYFX.t > SKYFX.next) {
    flash = 0.7 + Math.random() * 0.6;
    SKYFX.next = SKYFX.t + (Math.random() < 0.35 ? 0.16 : 9 + Math.random() * 16);
  }
  SKYFX.flash.value = flash < 0.004 ? 0 : flash;
  W.hemi.intensity = W.hemiBase + SKYFX.flash.value * 1.8;
};
