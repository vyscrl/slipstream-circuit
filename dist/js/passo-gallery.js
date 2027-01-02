'use strict';
// ---------- Passo Sera galleries: coursed stone and cast concrete, washed by the ceiling lamps ----------
// passo-sera.js places the pieces; this only dresses them. Each one is centred on a lamp, so the wash can be worked
// out from where a pixel sits inside its own piece.
if (typeof window.buildPassoSera === 'function') {
  const galleryMaterial = (grain, wall, outside) => {
    const m = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: wall ? 5 : 12, specular: 0x080808 });
    m.onBeforeCompile = sh => {
      sh.uniforms.gGrain = grain;
      sh.vertexShader = 'varying vec3 vPiece, vAt, vFace;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  { mat4 place = modelMatrix;
    #ifdef USE_INSTANCING
    place = modelMatrix * instanceMatrix;
    #endif
    mat3 turn = mat3(place);
    vPiece = transformed * vec3(length(turn[0]), length(turn[1]), length(turn[2]));
    vFace = objectNormal;
    vAt = (place * vec4(transformed, 1.0)).xyz; }`);
      sh.fragmentShader = 'uniform sampler2D gGrain; varying vec3 vPiece, vAt, vFace;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `
  vec2 face = abs(vFace.y) > 0.5 ? vPiece.xz : abs(vFace.x) > 0.5 ? vec2(vPiece.z, vAt.y) : vec2(vPiece.x, vAt.y);
  vec3 grain = texture2D(gGrain, face * 0.22).rgb;
  float speck = dot(grain, vec3(0.333));
  ${wall ? `// dressed blocks 1.4 m by 0.55 m, every other course shifted, darker where water runs down
  float course = floor(face.y / 0.55), run = face.x / 1.4 + 0.5 * mod(course, 2.0);
  float joint = min(smoothstep(0.0, 0.07, fract(face.y / 0.55)), smoothstep(0.0, 0.03, fract(run)));
  float block = fract(sin(floor(run) * 12.9 + course * 78.2) * 437.5);
  float wet = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(face.x * 2.1 + sin(face.x * 0.7) * 3.0)) * smoothstep(1.0, 6.0, face.y);
  diffuseColor.rgb = vec3(0.19, 0.185, 0.165) * (0.55 + 2.1 * speck) * (0.82 + 0.36 * block) * mix(0.45, 1.0, joint) * (1.0 - 0.3 * wet);` : `// board-marked concrete, greyed along the foot by road spray
  float board = 0.94 + 0.06 * step(0.5, fract(face.x / 0.45)) + 0.04 * sin(face.x * 13.0 + floor(face.x / 0.45) * 7.0);
  diffuseColor.rgb = vec3(0.31, 0.29, 0.25) * (0.7 + 1.2 * speck) * board * mix(0.55, 1.0, smoothstep(0.1, 1.5, vAt.y));`}`)
        .replace('#include <emissivemap_fragment>', `
  {
    float along = vPiece.z / 2.6, high = smoothstep(0.0, 6.4, vAt.y);
    float wash = exp(-along * along);
    ${wall ? '' : 'if (vFace.y < -0.5) wash *= exp(-vPiece.x * vPiece.x / 22.0) * 1.4;'}
    totalEmissiveRadiance += diffuseColor.rgb * ${outside ? 'vec3(0.1)' : 'vec3(1.0, 0.6, 0.25) * (0.05 + 0.95 * wash * (0.2 + 0.8 * high))'};
  }`);
    };
    m.customProgramCacheKey = () => 'passo-gallery-' + (wall ? 'wall' : 'cast') + !!outside;
    return m;
  };

  // rain does not reach the road under a roof: dry it along both galleries (worked per vertex, the road is tessellated finely)
  PlanarMirror.prototype.apply = (base => function (mat, strength, grain) {
    base.call(this, mat, strength, grain);
    if (!W.map.passo) return;
    const roofed = [];
    for (const [from, to] of [[280, 430], [2680, 2850]]) for (let s = from; s <= to; s += 8) { const p = posAt(s, 0); roofed.push(new THREE.Vector2(p.x, p.z)); }
    const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.customProgramCacheKey = () => 'roofed-' + grain + String(key.call(mat)).slice(0, 40);
    mat.onBeforeCompile = (sh, renderer) => {
      compile(sh, renderer);
      if (!sh.vertexShader.includes('vRW = rw.xyz;') || !sh.fragmentShader.includes('uSurfaceWet;')) return;
      sh.uniforms.uRoofed = { value: roofed };
      sh.vertexShader = `uniform vec2 uRoofed[${roofed.length}]; varying float vDry;\n` + sh.vertexShader.replace('vRW = rw.xyz;', `vRW = rw.xyz;
  vDry = 0.0;
  for (int i = 0; i < ${roofed.length}; i++) vDry = max(vDry, 1.0 - smoothstep(8.0, 13.0, distance(rw.xz, uRoofed[i])));`);
      sh.fragmentShader = 'varying float vDry;\n' + sh.fragmentShader.replace('uSurfaceWet;', 'uSurfaceWetSky;\n#define uSurfaceWet (uSurfaceWetSky * (1.0 - vDry))');
      sh.uniforms.uSurfaceWetSky = sh.uniforms.uSurfaceWet;
    };
  })(PlanarMirror.prototype.apply);

  window.buildPassoSera = (base => function (scene, b) {
    const grey = document.createElement('canvas'); grey.width = grey.height = 4;
    const g = grey.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 4, 4);
    const grain = { value: new THREE.CanvasTexture(grey) };
    const photo = () => {
      if (!window.PASSO_ROCK) return setTimeout(photo, 200); // strada-forest.js fetches it for the banks
      new THREE.TextureLoader().load(window.PASSO_ROCK.map, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; grain.value = t; });
    };
    photo();
    const wall = galleryMaterial(grain, true), cast = galleryMaterial(grain, false), def = b.def;
    b.def = (k, geo, mat, opts) => def(k, geo, k === 'ps_cliff' ? wall : k === 'ps_galArch' ? cast : mat, opts);
    base(scene, b);
    b.def = def;
    const portal = galleryMaterial(grain, true, true); // the arch at each mouth: the same masonry, lit by the sky only
    for (const o of scene.children) if (o.isMesh && o.geometry.type === 'ExtrudeGeometry' && o.material.isMeshStandardMaterial) o.material = portal;
  })(window.buildPassoSera);
}
