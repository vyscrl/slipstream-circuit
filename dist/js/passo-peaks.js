'use strict';
// ---------- Passo Sera peaks: strata, gullies and a ragged snow line on the summits passo-lake.js raises ----------
// The geometry stays theirs; only the paint changes, worked out per pixel from where it sits on the mountain.
if (typeof window.buildPassoSera === 'function') {
  const peakMaterial = (top, haze) => {
    const m = new THREE.MeshPhongMaterial({ shininess: 1, specular: 0x000000, side: THREE.DoubleSide, fog: false });
    m.onBeforeCompile = sh => {
      sh.uniforms.uTop = { value: top }; sh.uniforms.uHaze = { value: haze };
      sh.vertexShader = 'varying vec3 vRock;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vRock = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = `uniform float uTop; uniform vec3 uHaze; varying vec3 vRock;
float ph(vec3 p) { p = fract(p * 0.3183 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float pn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ph(i), ph(i + vec3(1, 0, 0)), f.x), mix(ph(i + vec3(0, 1, 0)), ph(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(ph(i + vec3(0, 0, 1)), ph(i + vec3(1, 0, 1)), f.x), mix(ph(i + vec3(0, 1, 1)), ph(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// ridged noise stretched down the slope: gullies and buttresses
float crag(vec3 p) { vec3 q = p * vec3(0.045, 0.014, 0.045); return (1.0 - abs(pn(q) * 2.0 - 1.0)) * 0.65 + (1.0 - abs(pn(q * 2.7 + 11.0) * 2.0 - 1.0)) * 0.35; }
` + sh.fragmentShader
        .replace('#include <normal_fragment_maps>', `
  float relief = crag(vRock);
  vec3 bend = vec3(crag(vRock + vec3(3.0, 0.0, 0.0)) - relief, 0.0, crag(vRock + vec3(0.0, 0.0, 3.0)) - relief);
  normal = normalize(normal - mat3(viewMatrix) * bend * 1.5);`)
        .replace('#include <color_fragment>', `
  vec3 facet = normalize(cross(dFdx(vRock), dFdy(vRock)));
  float level = abs(facet.y), h = vRock.y / uTop;
  float broad = pn(vRock * 0.021), fine = pn(vRock * 0.13), ledge = 0.5 + 0.5 * sin(vRock.y * 0.23 + broad * 9.0);
  vec3 wood = vec3(0.012, 0.024, 0.012) * (0.6 + fine), rock = mix(vec3(0.055, 0.062, 0.075), vec3(0.15, 0.135, 0.115), ledge * broad) * (0.65 + 0.7 * fine);
  vec3 tint = mix(wood, rock, smoothstep(0.1, 0.24, h + (broad - 0.5) * 0.18));
  // snow lies high, holds in the gullies and slides off the steep faces
  float snow = smoothstep(0.5, 0.62, h + (broad - 0.5) * 0.3 + (fine - 0.5) * 0.12 - crag(vRock) * 0.16 + (level - 0.55) * 0.42);
  tint = mix(tint, vec3(0.62, 0.67, 0.78) * (0.9 + 0.2 * fine), snow);
  diffuseColor.rgb = mix(tint, vec3(0.23, 0.33, 0.48), 0.2 + 0.24 * (1.0 - smoothstep(0.0, 0.5, h))); // air between here and there`);
      // the hills in front dissolve into haze, so the feet of the mountains must too, or the summits seem to hang in the air
      sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, 0.9 * (1.0 - smoothstep(0.02, 0.42, vRock.y / uTop)) * smoothstep(350.0, 900.0, distance(cameraPosition.xz, vRock.xz)));`);
    };
    m.extensions = { derivatives: true };
    m.customProgramCacheKey = () => 'passo-peaks';
    return m;
  };

  // one normal per corner shared by its faces, keeping a quarter of the facet: a mountain, not folded paper
  const soften = g => {
    const P = g.attributes.position, N = g.attributes.normal, sum = new Map(), keys = [];
    for (let i = 0; i < P.count; i++) {
      const k = Math.round(P.getX(i) * 4) + ',' + Math.round(P.getY(i) * 4) + ',' + Math.round(P.getZ(i) * 4);
      keys.push(k);
      const n = sum.get(k) || sum.set(k, new THREE.Vector3()).get(k);
      n.x += N.getX(i); n.y += N.getY(i); n.z += N.getZ(i);
    }
    const n = new THREE.Vector3(), face = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      n.copy(sum.get(keys[i])).normalize().lerp(face.fromBufferAttribute(N, i), 0.25).normalize();
      N.setXYZ(i, n.x, n.y, n.z);
    }
    N.needsUpdate = true;
  };

  window.buildPassoSera = (base => function (scene, b) {
    base(scene, b);
    for (const o of scene.children) {
      if (!o.isMesh || !o.material.isMeshLambertMaterial || o.material.fog !== false || !o.material.vertexColors) continue;
      o.geometry.computeBoundingBox();
      o.material = peakMaterial(Math.max(60, o.geometry.boundingBox.max.y), scene.fog ? scene.fog.color : new THREE.Color(0.6, 0.66, 0.74));
      soften(o.geometry);
    }
  })(window.buildPassoSera);
}
