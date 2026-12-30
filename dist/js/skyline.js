'use strict';
// ---------- the far city and the hills behind it: two instanced draws and one ridge mesh ----------
const FAR_U = { uHor: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uNight: { value: 0 }, uHaze: { value: 0.0006 } };

// tallest tower, share of glass needles, clusters of downtown, ridge height, ridge colour
const FAR_CITY = {
  rio: { n: 260, top: 110, crown: 0xff9d55, ridge: 330, rough: 1.0, hill: 0x1d3324 },
  tokyo: { n: 620, top: 230, crown: 0xff3fa0, ridge: 60, rough: 0.4, hill: 0x141428 },
  nyc: { n: 620, top: 330, crown: 0xffd08a, ridge: 30, rough: 0.2, hill: 0x151a22 },
  sf: { n: 360, top: 200, crown: 0xffb070, ridge: 230, rough: 0.6, hill: 0x3a3a28 },
  miami: { n: 340, top: 180, crown: 0x35e6d0, ridge: 0, rough: 0, hill: 0x1a2030 },
  london: { n: 380, top: 170, crown: 0x9fc8ff, ridge: 45, rough: 0.3, hill: 0x222a26 },
  paris: { n: 420, top: 66, crown: 0xffc46a, ridge: 55, rough: 0.3, hill: 0x2a3024, tower: 190 },
  dubai: { n: 380, top: 360, crown: 0x60d8ff, ridge: 0, rough: 0, hill: 0x6a5438, needle: 0.45 },
  hongkong: { n: 640, top: 290, crown: 0x40f0c8, ridge: 370, rough: 0.9, hill: 0x122a20 },
  sydney: { n: 340, top: 220, crown: 0x80b0ff, ridge: 90, rough: 0.5, hill: 0x22332a },
  rain: { n: 520, top: 240, crown: 0x40d8d0, ridge: 120, rough: 0.7, hill: 0x16221e },
};

const FAR_VS = `attribute vec4 info; varying vec3 vW, vN; varying vec4 vInfo; varying float vY;
void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); vInfo=info; vY=position.y;
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const FAR_FS = `uniform vec3 uHor,uMid,uSun,uSunDir; uniform float uNight,uHaze; uniform vec3 uCrown;
varying vec3 vW,vN; varying vec4 vInfo; varying float vY;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
  vec3 n=normalize(vN), v=normalize(cameraPosition-vW);
  float seed=vInfo.x, style=vInfo.y, height=vInfo.z;
  float roof=step(0.7,n.y);
  vec3 stone=mix(vec3(0.10,0.095,0.09),vec3(0.22,0.19,0.16),fract(seed*7.3));
  vec3 glass=mix(vec3(0.025,0.045,0.07),vec3(0.05,0.085,0.095),fract(seed*3.7));
  float isGlass=step(0.45,style);
  vec3 base=mix(stone,glass,isGlass);
  float diff=max(dot(n,uSunDir),0.0);
  vec3 c=base*(uMid*1.4+uHor*0.7+uSun*diff*1.5*(1.0-uNight*0.8));
  float fres=pow(1.0-max(dot(n,v),0.0),3.0);
  vec3 r=reflect(-v,n);
  c+=mix(uHor,uMid,smoothstep(0.0,0.5,r.y))*(0.06+fres*0.5)*isGlass;
  c+=uSun*pow(max(dot(r,uSunDir),0.0),60.0)*isGlass*2.0*(1.0-uNight*0.7);
  // windows
  float u=dot(vW.xz,vec2(-n.z,n.x))+seed*40.0;
  vec2 cell=vec2(u/mix(3.4,2.2,fract(seed*11.0)), vW.y/3.7);
  vec2 f=fract(cell), id=floor(cell);
  vec2 fw=fwidth(cell);
  float soft=clamp(max(fw.x,fw.y)*1.6-0.35,0.0,1.0);
  float pane=mix(step(0.18,f.x)*step(f.x,0.82)*step(0.24,f.y)*step(f.y,0.78), 0.36, soft);
  float floorOn=h21(vec2(id.y,seed*91.0));
  float rnd=h21(id+seed*157.0);
  float share=mix(0.04,0.44,uNight)*(0.5+fract(seed*5.1));
  float cluster=step(0.5,h21(floor(cell/vec2(3.0,2.0))+seed*71.0));
  float on=mix(step(1.0-share,rnd*0.75+floorOn*0.25), share*(0.3+cluster*1.8), soft);
  vec3 warm=mix(vec3(1.0,0.62,0.3),vec3(0.72,0.86,1.0),step(0.66,h21(vec2(seed,id.y*0.13+7.0))));
  vec3 lights=warm*pane*on*(0.25+uNight*1.7)*(0.6+0.8*h21(id*1.7+seed))*step(0.14,uNight);
  c=mix(c,c*0.55,pane*(1.0-isGlass)*0.8);
  lights*=1.0-roof;
  // lit crowns and the odd vertical blade of colour
  float crown=step(0.72,fract(seed*13.7))*step(0.955,vY)*(1.0-roof);
  float blade=step(0.9,fract(seed*17.9))*step(abs(fract(u/19.0)-0.5),0.03)*(1.0-roof);
  lights+=uCrown*(crown*2.6+blade*1.6)*uNight;
  c*=mix(0.6,1.0,smoothstep(0.0,60.0,vW.y)); // street shade at the feet
  c*=0.7+0.65*fract(seed*23.0);
  c*=1.0-0.16*step(0.6,fract(vW.y/14.8+seed))*(1.0-roof);
  // aerial perspective, thinner up high; lamps punch through further than walls
  float d=length(cameraPosition-vW);
  float haze=1.0-exp(-d*uHaze*(1.0-0.55*smoothstep(20.0,260.0,vW.y)));
  vec3 air=mix(uHor,uMid,smoothstep(40.0,420.0,vW.y)*0.7);
  c=mix(c,air,haze);
  c+=lights*(1.0-haze*0.45);
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

function roadClearance(x, z) {
  let best = 1e9;
  for (let i = 0; i < W.N; i += 12) { const p = W.P[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < best) best = d; }
  return Math.sqrt(best);
}

function buildSkyline(scene) {
  const cfg = FAR_CITY[W.map.theme] || FAR_CITY.rain, r = localRand(2718);
  let cx = 0, cz = 0; for (const p of W.P) { cx += p[0]; cz += p[1]; } cx /= W.P.length; cz /= W.P.length;
  let reach = 0; for (const p of W.P) reach = Math.max(reach, Math.hypot(p[0] - cx, p[1] - cz));
  const downtown = Array.from({ length: 5 }, (_, i) => ({ a: i / 5 * TAU + r(), d: reach + 420 + r() * 420 }));
  const boxes = [], spires = [], info = [];
  const add = (x, z, w, d, h, a, seed, style, y = 0) => { boxes.push([x, y, z, w, h, d, a]); info.push(seed, style, h, 0); };
  for (let tries = 0, made = 0; made < cfg.n && tries < cfg.n * 8; tries++) {
    // two thirds gather into downtowns, the rest fill the ring
    const hot = r() < 0.66, core = downtown[r() * downtown.length | 0];
    let x, z;
    if (hot) { x = cx + Math.cos(core.a) * core.d + (r() - 0.5) * 420; z = cz + Math.sin(core.a) * core.d + (r() - 0.5) * 420; }
    else { const a = r() * TAU, d = r() < 0.2 ? r() * reach * 0.7 : reach + 250 + r() * 800; x = cx + Math.cos(a) * d; z = cz + Math.sin(a) * d; }
    if (roadClearance(x, z) < (hot ? 330 : 270)) continue;
    made++;
    const tall = Math.pow(r(), hot ? 1.7 : 3.2), h = 26 + tall * (cfg.top - 26) * (hot ? 1 : 0.6);
    const needle = h > 110 && r() < (cfg.needle || 0.16);
    const w = needle ? 16 + r() * 10 : 22 + r() * 30, d = needle ? w : 20 + r() * 26, a = (r() < 0.7 ? 0 : r() * 1.5) + (hot ? core.a : 0), seed = r(), style = r();
    if (h > 90 && r() < 0.65) { // setbacks give the outline some shape
      add(x, z, w, d, h * 0.62, a, seed, style);
      add(x, z, w * 0.74, d * 0.74, h * 0.26, a, seed, style, h * 0.62);
      add(x, z, w * 0.46, d * 0.46, h * 0.12, a, seed, style, h * 0.88);
    } else {
      add(x, z, w, d, h, a, seed, style);
      add(x, z, w * 0.35, d * 0.35, 4 + r() * 6, a, seed, 0, h);
    }
    if (needle || (h > 130 && r() < 0.4)) spires.push([x, h, z, 0.9, 18 + r() * (needle ? 70 : 30)]);
  }
  if (cfg.tower) { // one dark landmark block stands alone on the low skyline
    const x = cx + reach + 620, z = cz - reach - 180;
    add(x, z, 34, 46, cfg.tower, 0.4, 0.31, 0.9);
  }
  const uniforms = Object.assign({ uCrown: { value: C(cfg.crown) } }, FAR_U);
  const mat = new THREE.ShaderMaterial({ vertexShader: FAR_VS, fragmentShader: FAR_FS, uniforms, extensions: { derivatives: true } });
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  geo.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(info), 4));
  const towers = new THREE.InstancedMesh(geo, mat, boxes.length), o = new THREE.Object3D();
  boxes.forEach(([x, y, z, w, h, d, a], i) => { o.position.set(x, y, z); o.rotation.y = -a; o.scale.set(w, h, d); o.updateMatrix(); towers.setMatrixAt(i, o.matrix); });
  towers.frustumCulled = false; towers.renderOrder = 40; scene.add(towers);

  const masts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 1, 1, 5).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: C(0x22262c) }), spires.length);
  const beacons = [];
  spires.forEach(([x, y, z, w, h], i) => { o.position.set(x, y, z); o.rotation.y = 0; o.scale.set(w, h, w); o.updateMatrix(); masts.setMatrixAt(i, o.matrix); beacons.push(x, y + h, z); });
  masts.frustumCulled = false; scene.add(masts);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(beacons, 3));
  const beacon = new THREE.PointsMaterial({ color: new THREE.Color(5, 0.25, 0.15), size: 3.2, sizeAttenuation: false, fog: false, transparent: true });
  const pts = new THREE.Points(bg, beacon); pts.frustumCulled = false; scene.add(pts);
  pts.onBeforeRender = () => { beacon.opacity = FAR_U.uNight.value * (performance.now() % 2200 < 1100 ? 1 : 0.25); };
  W.far = { towers, masts, pts };

  buildRidge(scene, cfg, cx, cz, reach, r);
}

// layered mountains: ridged noise, snow-free rock and scrub, fading into the air at their feet
function buildRidge(scene, cfg, cx, cz, reach, r) {
  if (W.hills) W.hills.visible = false;
  if (!cfg.ridge) return;
  const seg = 360, rows = 7, P = [], idx = [];
  const lattice = Array.from({ length: 512 }, () => r());
  const noise = (t, f) => { const x = t * f, i = Math.floor(x), k = sstep(0, 1, x - i), at = j => lattice[((j % f) + f) % f + f % 97]; return lerp(at(i), at(i + 1), k); };
  for (const [radius, scale, shift] of [[reach + 900, 0.55, 0], [reach + 1350, 1, 0.37]]) {
    const first = P.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, th = t * TAU, u = t + shift;
      let h = Math.pow(1 - Math.abs(noise(u, 7) * 2 - 1), 2) * 0.7 + noise(u, 19) * 0.22 + noise(u, 53) * 0.09 * cfg.rough + noise(u, 149) * 0.03;
      h *= cfg.ridge * scale * (0.85 + noise(u, 3) * 1.1);
      for (let j = 0; j < rows; j++) {
        const v = j / (rows - 1), rad = radius - (1 - v) * (120 + h * 0.9) + (noise(u + v * 0.13, 41) - 0.5) * 70 * Math.sin(v * Math.PI);
        P.push(cx + Math.cos(th) * rad, -6 + h * Math.pow(v, 1.25), cz + Math.sin(th) * rad);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rows - 1; j++) { const a = first + i * rows + j, b = a + rows; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, extensions: { derivatives: true }, uniforms: Object.assign({ uRock: { value: C(cfg.hill) } }, FAR_U),
    vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform vec3 uHor,uMid,uSun,uSunDir,uRock; uniform float uNight,uHaze; varying vec3 vW,vN;
    float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; if(n.y<0.0) n=-n;
      vec2 p=vec2(atan(vW.z,vW.x)*260.0, vW.y*0.11);
      float tex=vn(p)*0.55+vn(p*3.1)*0.3+vn(p*9.0)*0.15;
      vec3 c=uRock*uRock*0.4+uRock*0.22; c*=0.55+tex*0.95;
      c*=uMid*1.5+uHor*0.6+uSun*max(dot(n,uSunDir),0.0)*1.8*(1.0-uNight*0.85)+0.05;
      // house lights scattered on the lower slopes
      vec2 cell=floor(vec2(atan(vW.z,vW.x)*520.0,vW.y/5.0));
      float lamp=step(0.975,h21(cell))*smoothstep(130.0,10.0,vW.y);
      float d=length(cameraPosition-vW);
      float haze=1.0-exp(-d*uHaze*0.45*(1.0-0.45*smoothstep(10.0,220.0,vW.y)));
      c=mix(c,mix(uHor,uMid,smoothstep(40.0,380.0,vW.y)*0.55),haze);
      c+=vec3(1.0,0.66,0.34)*lamp*uNight*1.4*(1.0-haze*0.6);
      gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 41; scene.add(m);
}

// the Sugarloaf as bare, streaked granite above a skirt of forest, not a smooth cone
function graniteTex() {
  return canvasTex(512, 512, (x, w, h) => {
    const r = localRand(1212);
    x.fillStyle = '#6f665e'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { x.fillStyle = r() < 0.5 ? `rgba(30,24,20,${0.05 + r() * 0.14})` : `rgba(215,198,172,${0.04 + r() * 0.12})`; x.fillRect(r() * w, r() * h, 1 + r() * 4, 4 + r() * r() * 70); }
    for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(${22 + r() * 20},${48 + r() * 30},${24},${0.5 + r() * 0.4})`; x.beginPath(); x.arc(r() * w, h - r() * r() * h * 0.7, 2 + r() * 9, 0, TAU); x.fill(); }
  });
}
sugarloaf = function (t) {
  const rock = new THREE.MeshStandardMaterial({ map: graniteTex(), vertexColors: true, roughness: 0.95, envMapIntensity: 0.15 });
  const dome = (ox, rad, high, seed) => {
    const profile = [[1.3, 0], [1.05, 0.1], [0.9, 0.24], [0.8, 0.46], [0.69, 0.68], [0.54, 0.84], [0.34, 0.95], [0.16, 0.99], [0.001, 1]];
    const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0] * rad, p[1] * high)), 56);
    const P = g.attributes.position, col = [];
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), v = y / high;
      // ribs and gullies run down the face
      const k = 1 + 0.11 * Math.sin(a * 5 + seed) * Math.sin(v * 3 + seed) + 0.06 * Math.sin(a * 13 + v * 7) + 0.035 * Math.sin(a * 29 - v * 23);
      P.setXYZ(i, x * k + ox + v * v * rad * 0.16, y - 2, z * k);
      const wood = clamp(1 - (v - 0.16 - 0.09 * Math.sin(a * 7 + seed)) * 6, 0, 1);
      col.push(lerp(0.9, 0.16, wood), lerp(0.85, 0.3, wood), lerp(0.8, 0.17, wood));
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, rock); m.receiveShadow = true; t.group.add(m);
  };
  dome(0, 46, 150, 1); dome(78, 44, 66, 4); dome(-46, 26, 40, 2);
  cable(t, 'dark', V3(8, 149, 0), V3(82, 66, 0), 7, 0.3); cable(t, 'dark', V3(82, 66, 0), V3(150, 4, 10), 5, 0.3);
  for (const [x, y] of [[44, 100.5], [118, 30]]) { t.box('lit', 4, 3, 3, x, y); t.box('dark', 0.3, 3, 0.3, x, y + 3); }
  for (let k = 0; k < 40; k++) t.add('lit', new THREE.SphereGeometry(0.6, 4, 3).translate(-60 + k * 5, 2.5, 62 + Math.sin(k * 1.7) * 6));
  for (const [x, z] of [[-70, 100], [30, 125], [105, 85]]) { t.box('white', 9, 2, 3, x, 0.8, z); t.box('lit', 4, 1.4, 2, x, 2.4, z); t.cyl('steel', 0.12, 0.12, 9, x + 2, 6, z, 5); }
};

applyTod = (base => function () {
  base();
  const t = W.tod;
  FAR_U.uHor.value.copy(t.fog); FAR_U.uMid.value.copy(t.mid); FAR_U.uSun.value.copy(t.sun); FAR_U.uSunDir.value.copy(W.sunDir); FAR_U.uNight.value = t.night;
  // thicker air in rain and fog, but a city is never wholly lost
  FAR_U.uHaze.value = clamp(t.fogD * 0.34, 0.00028, 0.0019);
})(applyTod);

buildDressing = (base => function (scene) { base(scene); buildSkyline(scene); })(buildDressing);
