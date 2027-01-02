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
  normal = normalize(normal - mat3(viewMatrix) * bend * 0.8);`)
        .replace('#include <color_fragment>', `
  vec3 facet = normalize(cross(dFdx(vRock), dFdy(vRock)));
  float level = abs(facet.y), h = vRock.y / uTop;
  float broad = pn(vRock * 0.021), fine = pn(vRock * 0.13), ledge = 0.5 + 0.5 * sin(vRock.y * 0.23 + broad * 9.0);
  vec3 wood = vec3(0.016, 0.042, 0.014) * (0.4 + 1.2 * pn(vRock * 0.06) + 0.6 * fine), rock = mix(vec3(0.055, 0.062, 0.075), vec3(0.15, 0.135, 0.115), ledge * broad) * (0.65 + 0.7 * fine);
  vec3 tint = mix(wood, rock, smoothstep(0.2, 0.42, h + (broad - 0.5) * 0.22));
  // snow lies high, holds in the gullies and slides off the steep faces
  float snow = smoothstep(0.5, 0.62, h + (broad - 0.5) * 0.3 + (fine - 0.5) * 0.12 - crag(vRock) * 0.16 + (level - 0.55) * 0.42);
  tint = mix(tint, vec3(0.62, 0.67, 0.78) * (0.9 + 0.2 * fine), snow);
  diffuseColor.rgb = mix(tint, vec3(0.23, 0.33, 0.48), 0.16 + 0.12 * (1.0 - smoothstep(0.0, 0.5, h))); // air between here and there`);
      // sky light fills the faces turned from the sun, or they go black at this range
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(0.3, 0.34, 0.42);');
      // the hills in front dissolve into haze, so the feet of the mountains must too, or the summits seem to hang in the air
      sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, 0.9 * (1.0 - smoothstep(0.02, 0.42, vRock.y / uTop)) * smoothstep(350.0, 900.0, distance(cameraPosition.xz, vRock.xz)));`);
    };
    m.extensions = { derivatives: true };
    m.customProgramCacheKey = () => 'passo-peaks';
    return m;
  };

  // cut every face into sixteen and push the new points about: ridges and gullies in the outline, not only in the paint.
  // The push depends on position alone, so faces that share an edge stay closed; the foot does not move.
  const roughen = g => {
    let tri = Array.from(g.attributes.position.array);
    for (let pass = 0; pass < 2; pass++) {
      const out = [];
      for (let t = 0; t < tri.length; t += 9) {
        const a = tri.slice(t, t + 3), b = tri.slice(t + 3, t + 6), c = tri.slice(t + 6, t + 9);
        const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        out.push(...a, ...ab, ...ca, ...ab, ...b, ...bc, ...ca, ...bc, ...c, ...ab, ...bc, ...ca);
      }
      tri = out;
    }
    const ridge = (x, y, z, f) => 1 - 2 * Math.abs(Math.sin(x * f + 1.7 * Math.sin(z * f * 0.7)) * Math.sin(z * f * 1.13 + 1.3 * Math.sin(y * f * 0.9 + x * f * 0.4)));
    for (let i = 0; i < tri.length; i += 3) {
      const x = tri[i], y = tri[i + 1], z = tri[i + 2], k = Math.min(1, Math.max(0, (y - 12) / 60));
      const push = k * (5 * ridge(x, y, z, 0.031) + 2 * ridge(x, y, z, 0.083));
      tri[i] += push * Math.sin(x * 0.019 + y * 0.027); tri[i + 2] += push * Math.cos(z * 0.019 - y * 0.023); tri[i + 1] += push * 0.6;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    out.computeVertexNormals();
    return out;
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
      n.copy(sum.get(keys[i])).normalize().lerp(face.fromBufferAttribute(N, i), 0.1).normalize();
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
      o.geometry.dispose();
      o.geometry = roughen(o.geometry);
      soften(o.geometry);
    }
  })(window.buildPassoSera);
}
