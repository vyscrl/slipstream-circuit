'use strict';
// ---------- no signs bolted to the buildings; freestanding animated LED billboards instead ----------
// Loaded after canyon.js and billboards.js. Every brand here is invented.
const WALL_SIGN_KEYS = /^(sign\d+|board\d+|screen\d+|blade|fascia|ticker|holo|adFrame|adLamp)$/;
kitBuilder = (base => function (scene) {
  const b = base(scene), put = b.put.bind(b);
  b.put = (s, key, ...rest) => { if (!WALL_SIGN_KEYS.test(key)) put(s, key, ...rest); };
  return b;
})(kitBuilder);

const HOLO = { mats: [], time: { value: 0 }, power: { value: 1 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0.001 } };
const HOLO_TINTS = [0xff2fa0, 0x28e6ff, 0xffa428, 0x9a5cff, 0x37ffb0];

const BB_VS = `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vD=length(mv.xyz); gl_Position=projectionMatrix*mv; }`;
const BB_FS = `uniform sampler2D uA,uB; uniform float uTime,uPhase,uPower,uFogD,uMode; uniform vec3 uTint,uFog; varying vec2 vUv; varying float vD;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float rate=0.11+0.024*mod(uMode,3.0);
  float t=uTime*rate+uPhase, k=fract(t), flip=mod(floor(t),2.0);
  float tr=smoothstep(0.82,0.985,k);
  float mode=floor(mod(uMode,4.0));

  // live Ken Burns camera motion inside the video wall
  float drift=sin(uTime*0.36+uPhase*6.28)*0.018;
  vec2 uv=(vUv-0.5)*(1.0-0.065*k)+0.5+vec2(drift*0.9,drift*0.35);
  uv=clamp(uv,0.002,0.998);

  float mixB=flip;
  float edgeGlow=0.0;
  if(mode<0.5){
    float cut=smoothstep(tr-0.055,tr+0.055,vUv.x);
    mixB=mix(1.0-flip,flip,cut);
    edgeGlow=exp(-pow((vUv.x-tr)*34.0,2.0))*step(0.01,tr)*step(tr,0.99);
  } else if(mode<1.5){
    float cut=smoothstep(tr-0.065,tr+0.065,1.0-vUv.y);
    mixB=mix(1.0-flip,flip,cut);
    edgeGlow=exp(-pow(((1.0-vUv.y)-tr)*30.0,2.0))*step(0.01,tr)*step(tr,0.99);
  } else if(mode<2.5){
    vec2 cell=floor(vUv*vec2(10.0,5.0));
    float dly=(cell.x/10.0)*0.55+(cell.y/5.0)*0.22+h(cell)*0.12;
    float f=smoothstep(dly,dly+0.16,tr);
    mixB=mix(flip,1.0-flip,f);
    vec2 luv=abs(fract(vUv*vec2(10.0,5.0))-0.5);
    edgeGlow=step(0.02,f)*step(f,0.98)*(1.0-smoothstep(0.32,0.5,max(luv.x,luv.y)))*0.42;
  } else {
    float row=floor(vUv.y*28.0);
    float tear=tr*(1.0-tr)*4.0*(h(vec2(row,floor(uTime*12.0)))-0.5)*0.035;
    uv.x=clamp(uv.x+tear,0.002,0.998);
    mixB=mix(flip,1.0-flip,smoothstep(0.14,0.86,tr));
    edgeGlow=tr*(1.0-tr)*0.65;
  }

  vec3 a=texture2D(uA,uv).rgb;
  vec3 b=texture2D(uB,uv).rgb;
  vec3 c=pow(mix(a,b,mixB),vec3(2.2));

  // ---- live animated commercial video overlays (unique per billboard mode) ----
  if(mode<0.5){
    // sweeping golden/cool volumetric stage spotlight beams across the ad
    float ang1=sin(uTime*0.85+uPhase*4.0)*0.32, ang2=cos(uTime*0.62+uPhase*2.0)*0.35;
    float d1=abs((vUv.x-0.65)+((1.0-vUv.y)*ang1));
    float d2=abs((vUv.x-0.35)-((1.0-vUv.y)*ang2));
    float beam=exp(-d1*d1*160.0)*0.22+exp(-d2*d2*190.0)*0.16;
    c+=mix(vec3(1.0,0.88,0.68),uTint,0.38)*beam*(0.55+0.45*vUv.y)*smoothstep(0.5,0.65,vUv.x); // off the type column
  } else if(mode>1.5 && mode<2.5){
    // rising luminous bokeh / sparkling droplets drifting upward
    for(int i=0;i<3;i++){
      float fi=float(i);
      vec2 sp=vec2(fract(vUv.x*7.0+fi*0.37+sin(uTime*0.4+fi)*0.12), fract(vUv.y*3.2-uTime*(0.24+fi*0.07)+fi*0.41));
      vec2 cell=floor(vec2(vUv.x*7.0+fi*0.37, vUv.y*3.2-uTime*(0.24+fi*0.07)+fi*0.41));
      float on=step(0.66,h(cell+uPhase*7.0));
      float glow=exp(-dot(sp-0.5,sp-0.5)*34.0)*on;
      c+=mix(vec3(1.0,0.92,0.75),uTint,0.35)*glow*0.42;
    }
  } else {
    // gliding anamorphic horizontal lens flare across the hero edge
    float fy=0.58+0.14*sin(uTime*0.55+uPhase*6.0);
    float fx=fract(uTime*0.22+uPhase*0.5)*1.2-0.1;
    float streak=exp(-pow((vUv.y-fy)*38.0,2.0))*exp(-pow((vUv.x-fx)*4.2,2.0));
    float core=exp(-dot((vUv-vec2(fx,fy))*vec2(18.0,22.0),(vUv-vec2(fx,fy))*vec2(18.0,22.0)));
    c+=mix(vec3(0.85,0.93,1.0),uTint,0.3)*(streak*0.14+core*0.22)*smoothstep(0.5,0.65,vUv.x);
  }

  // soft diagonal glass sheen sweep
  float sweepPos=fract(uTime*0.16+uPhase*0.7);
  float sweep=exp(-pow((vUv.x*0.75+vUv.y*0.25-sweepPos*1.4+0.2)*12.0,2.0));
  c+=c*(0.20*sweep)+vec3(0.05,0.06,0.08)*sweep*(0.4+0.6*uPower);

  // close-up RGB SMD LED pitch (skipped beyond 36 m for higher FPS and zero moire)
  if(vD<36.0){
    float near=1.0-smoothstep(10.0,36.0,vD);
    vec2 led=abs(fract(vUv*vec2(320.0,160.0))-0.5);
    float grid=smoothstep(0.5,0.18,max(led.x,led.y));
    c*=mix(1.0,0.82+0.42*grid,near);
    c*=mix(1.0,0.97+0.03*sin(vUv.y*360.0-uTime*7.0),near);
  }
  c+=uTint*edgeGlow*0.82;

  // slim dark anodized aluminum bezel with crisp holographic prism edge refraction
  float bx=abs(vUv.x-0.5)*2.0, by=abs(vUv.y-0.5)*2.0;
  float rim=smoothstep(0.90,0.978,max(bx,by));
  vec3 prism=0.5+0.5*cos(6.2831*(vec3(0.0,0.33,0.67)+(vUv.x*0.7+vUv.y*0.4-uTime*0.18)));
  c+=mix(uTint,prism,0.55)*rim*0.26*uPower;
  float bezel=max(smoothstep(0.980,0.992,bx),smoothstep(0.966,0.986,by));
  c=mix(c,vec3(0.012,0.014,0.018),bezel);

  // soft highlight shoulder so bright skies/bottle glare keep text legible under bloom & sharpening
  c *= uPower * 1.18;
  c = c / (1.0 + max(c - 0.82, vec3(0.0)) * 0.45);
  float f=1.0-exp(-pow(vD*uFogD*0.56,2.0)); c=mix(c,uFog,f);
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
// one soft falloff of the face's own colour into the air around the cabinet
const BB_HALO_VS = `attribute vec2 aHalf,aSize; varying vec2 vUv,vHalf,vSize; void main(){ vUv=uv; vHalf=aHalf; vSize=aSize; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const BB_HALO_FS = `uniform vec3 uTint; uniform float uTime,uPhase,uPower; varying vec2 vUv,vHalf,vSize;
void main(){ vec2 p=(vUv-0.5)*vSize; vec2 q=abs(p)-vHalf; float d=length(max(q,0.0))+min(max(q.x,q.y),0.0);
  float a=d<=0.0?0.0:(exp(-d*2.8)*0.28+exp(-d*0.95)*0.14);
  a*=(0.94+0.06*sin(uTime*1.8+uPhase*9.0))*uPower*smoothstep(0.0,1.6,min(vSize.x*0.5-abs(p.x),vSize.y*0.5-abs(p.y)));
  gl_FragColor=vec4(uTint*a,1.0); }`;

function holoMaterials() {
  if (HOLO.art) return HOLO;
  HOLO.art = adArt().slice();
  const n = HOLO.art.length, geo = new THREE.PlaneGeometry(1, 1);
  HOLO.plane = geo;
  HOLO.steel = new THREE.MeshStandardMaterial({ color: C(0x16191f), roughness: 0.48, metalness: 0.82 });
  HOLO.trim = new THREE.MeshStandardMaterial({ color: C(0x252a33), roughness: 0.42, metalness: 0.78 });
  // Prefer crisp photorealistic campaign faces first across Times Square and city streets
  const order = [1, 2, 10, 11, 4, 5, 7, 8, 0, 3, 6, 9];
  for (let i = 0; i < 12; i++) {
    const tint = new THREE.Color(HOLO_TINTS[i % HOLO_TINTS.length]), phase = (i * 0.29) % 1 + (i % 2) * 0.4;
    const shared = { uTime: HOLO.time, uPower: HOLO.power, uTint: { value: tint.convertSRGBToLinear() }, uPhase: { value: phase }, uMode: { value: i % 4 } };
    const idxA = order[i % order.length] % n, idxB = order[(i + 5) % order.length] % n;
    const screen = new THREE.ShaderMaterial({ vertexShader: BB_VS, fragmentShader: BB_FS, uniforms: Object.assign({ uA: { value: HOLO.art[idxA] }, uB: { value: HOLO.art[idxB] }, uFog: HOLO.fogColor, uFogD: HOLO.fogDensity }, shared) });
    const halo = new THREE.ShaderMaterial({ vertexShader: BB_HALO_VS, fragmentShader: BB_HALO_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared });
    HOLO.mats.push({ screen, halo, shared, tint, faces: [HOLO.art[idxA], HOLO.art[idxB]], rate: 0.11 + 0.024 * (i % 4 % 3) });
  }
  return HOLO;
}

// LED ticker: its own copy of the marquee (districts-neon scrolls the original), bright enough to bloom
function tickerMaterial() {
  if (HOLO.tickerMat) return HOLO.tickerMat;
  const tk = HOLO.tickerTex = makeTickerTex().clone(); tk.needsUpdate = true;
  HOLO.tickerMat = new THREE.MeshBasicMaterial({ map: tk, color: new THREE.Color(1.28, 1.28, 1.28) });
  HOLO.tickerMat.userData.lit = true; // signs.js would clamp it under the bloom threshold
  return HOLO.tickerMat;
}
// repeat the 16:1 marquee to suit each band so the lettering is never stretched
function tickerGeo(base, aspect) {
  const g = base.clone(), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * aspect / 16);
  return g;
}

// World-space batcher: collapses ~17 draw calls per board into 1 InstancedMesh per hardware material,
// 1 merged ticker mesh, and at most 1 draw call per active screen/halo/spill shader slot.
function holoBatch() {
  const n = HOLO.mats.length;
  return {
    steel: [], trim: [], tickers: [],
    screens: Array.from({ length: n }, () => []),
    halos: Array.from({ length: n }, () => []),
    spills: Array.from({ length: n }, () => []),
    parentMat: new THREE.Matrix4(), tmp: new THREE.Matrix4(),
    pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scl: new THREE.Vector3(),
    euler: new THREE.Euler(),
    setGroup(x, y, z, ry) {
      this.euler.set(0, ry, 0);
      this.quat.setFromEuler(this.euler);
      this.pos.set(x, y, z);
      this.scl.set(1, 1, 1);
      this.parentMat.compose(this.pos, this.quat, this.scl);
    },
    world(sx, sy, sz, px, py, pz, rx = 0, ry = 0, rz = 0) {
      this.euler.set(rx, ry, rz);
      this.quat.setFromEuler(this.euler);
      this.pos.set(px, py, pz);
      this.scl.set(sx, sy, sz);
      return new THREE.Matrix4().multiplyMatrices(this.parentMat, this.tmp.compose(this.pos, this.quat, this.scl));
    },
    quad(arr, w, h, px, py, pz, rx = 0, ry = 0, uMax = 1, hw = 0, hh = 0, sw = 0, sh = 0) {
      arr.push({ m: this.world(w, h, 1, px, py, pz, rx, ry, 0), uMax, hw, hh, sw, sh });
    },
    flush(scene, H) {
      const box = holoBoard.box || (holoBoard.box = new THREE.BoxGeometry(1, 1, 1));
      const addInst = (arr, geo, mat) => {
        if (!arr.length) return;
        const im = new THREE.InstancedMesh(geo, mat, arr.length);
        for (let i = 0; i < arr.length; i++) im.setMatrixAt(i, arr[i]);
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        scene.add(im);
      };
      const addQuads = (arr, mat, withHalo = false, withNorm = false) => {
        if (!arr.length) return;
        const cnt = arr.length, pos = new Float32Array(cnt * 12), uv = new Float32Array(cnt * 8), idx = new Uint16Array(cnt * 6);
        const norm = withNorm ? new Float32Array(cnt * 12) : null;
        const half = withHalo ? new Float32Array(cnt * 8) : null;
        const size = withHalo ? new Float32Array(cnt * 8) : null;
        const corners = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];
        const uvs = [[0, 0], [1, 0], [0, 1], [1, 1]];
        const v = new THREE.Vector3(), nm = new THREE.Vector3(), nmMat = new THREE.Matrix3();
        for (let i = 0; i < cnt; i++) {
          const it = arr[i], vo = i * 4, io = i * 6;
          if (norm) nmMat.getNormalMatrix(it.m);
          for (let c = 0; c < 4; c++) {
            v.set(corners[c][0], corners[c][1], 0).applyMatrix4(it.m);
            pos[(vo + c) * 3] = v.x; pos[(vo + c) * 3 + 1] = v.y; pos[(vo + c) * 3 + 2] = v.z;
            uv[(vo + c) * 2] = uvs[c][0] * it.uMax; uv[(vo + c) * 2 + 1] = uvs[c][1];
            if (norm) {
              nm.set(0, 0, 1).applyMatrix3(nmMat).normalize();
              norm[(vo + c) * 3] = nm.x; norm[(vo + c) * 3 + 1] = nm.y; norm[(vo + c) * 3 + 2] = nm.z;
            }
            if (half) {
              half[(vo + c) * 2] = it.hw; half[(vo + c) * 2 + 1] = it.hh;
              size[(vo + c) * 2] = it.sw; size[(vo + c) * 2 + 1] = it.sh;
            }
          }
          idx[io] = vo; idx[io + 1] = vo + 1; idx[io + 2] = vo + 2;
          idx[io + 3] = vo + 2; idx[io + 4] = vo + 1; idx[io + 5] = vo + 3;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        if (norm) g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
        if (half) { g.setAttribute('aHalf', new THREE.BufferAttribute(half, 2)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 2)); }
        g.setIndex(new THREE.BufferAttribute(idx, 1));
        const mesh = new THREE.Mesh(g, mat);
        mesh.frustumCulled = false;
        scene.add(mesh);
      };
      addInst(this.steel, box, H.steel);
      addInst(this.trim, box, H.trim);
      if (this.tickers.length && typeof makeTickerTex === 'function') addQuads(this.tickers, tickerMaterial(), false, true);
      for (let i = 0; i < H.mats.length; i++) {
        addQuads(this.screens[i], H.mats[i].screen, false, false);
        addQuads(this.halos[i], H.mats[i].halo, true, false);
        addQuads(this.spills[i], H.spill[i], false, true);
      }
    }
  };
}

function holoBoard(scene, s, lat, w, y, k, batch) {
  const H = holoMaterials(), idx = k % H.mats.length, m = H.mats[idx], q = posAt(s, lat), side = Math.sign(lat), h = w / 2;
  const ry = Math.atan2(-q.tx - side * -q.tz * 0.22, -q.tz - side * q.tx * 0.22); // gentle 12.6° angle so wide boards never stab into building walls
  batch.setGroup(q.x, 0, q.z, ry);
  const addBox = (arr, sx, sy, sz, px, py, pz) => arr.push(batch.world(sx, sy, sz, px, py, pz));
  // Architectural support: dual steel columns on wide spectaculars, single flanged monopole on smaller ones
  if (w >= 9.5) {
    for (const u of [-w * 0.28, w * 0.28]) addBox(batch.steel, 0.28, y + 0.2, 0.34, u, (y + 0.2) / 2, -0.44);
    addBox(batch.trim, w * 0.62, 0.26, 0.38, 0, y * 0.55, -0.46);
  } else {
    addBox(batch.steel, 0.34, y, 0.38, 0, y / 2, -0.44);
  }
  // Recessed dark anodized LED cabinet + rear service housing + catwalk
  addBox(batch.steel, w + 0.44, h + 0.44, 0.42, 0, y + h / 2, -0.23);
  addBox(batch.trim, w + 0.62, 0.12, 0.58, 0, y + h + 0.22, -0.14); // top drip cap
  addBox(batch.trim, w + 0.62, 0.12, 0.88, 0, y - 0.26, 0.14);     // lower service catwalk ledge
  addBox(batch.steel, w * 0.9, h * 0.72, 0.22, 0, y + h / 2, -0.5); // rear power cabinet
  // its back is braced steel with service hatches, not a blank black slab
  for (const v of [0.04, 0.5, 0.96]) addBox(batch.trim, w + 0.4, 0.1, 0.08, 0, y + h * v, -0.64);
  for (let i = 0; i <= 5; i++) addBox(batch.trim, 0.09, h + 0.4, 0.08, -w * 0.48 + w * 0.96 * i / 5, y + h / 2, -0.66);
  for (const u of [-w * 0.24, w * 0.24]) for (let i = 0; i < 4; i++) addBox(batch.trim, w * 0.22, 0.045, 0.05, u, y + h * 0.22 + i * 0.16, -0.63); // vents
  // Subtle linear luminaire arms above wide boards
  if (w >= 9.5) for (const u of [-w * 0.34, 0, w * 0.34]) {
    addBox(batch.trim, 0.08, 0.08, 1.05, u, y + h + 0.34, 0.36);
    addBox(batch.trim, 0.52, 0.06, 0.18, u, y + h + 0.32, 0.84);
  }
  batch.quad(batch.screens[idx], w, h, 0, y + h / 2, 0.04);
  // Crisp scrolling live LED ticker band along the bottom of hero spectaculars
  if (w >= 10.5 && typeof makeTickerTex === 'function') {
    batch.quad(batch.tickers, w + 0.16, 0.92, 0, y - 0.78, 0.09, 0, 0, ((w + 0.16) / 0.92) / 16);
    addBox(batch.steel, w + 0.36, 1.08, 0.28, 0, y - 0.78, -0.1);
  }
  const sw = w + 4.5, sh = h + 4.5;
  batch.quad(batch.halos[idx], sw, sh, 0, y + h / 2, 0.10, 0, 0, 1, w / 2, h / 2, sw, sh);
  batch.quad(batch.spills[idx], w * 1.35, 6.2, 0, 0.19, 2.0, -Math.PI / 2, 0, 1);
  colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 0.35 });
  (HOLO.boards || (HOLO.boards = [])).push({ x: q.x, z: q.z, tint: m.tint });
}

// Overhead Times Square LED media gantry spanning the avenue with stacked animated screens + scrolling ticker
function holoGantry(scene, s, k, batch) {
  const H = holoMaterials(), iA = k % H.mats.length, iB = (k + 3) % H.mats.length;
  const q = posAt(s, 0);
  batch.setGroup(q.x, 0, q.z, Math.atan2(-q.tx, -q.tz));
  const addBox = (arr, sx, sy, sz, px, py, pz) => arr.push(batch.world(sx, sy, sz, px, py, pz));
  const SPAN = 25.4, Y = 11.4, HGT = 4.6;
  for (const sx of [-SPAN / 2, SPAN / 2]) {
    addBox(batch.steel, 0.65, Y + HGT + 1.2, 0.75, sx, (Y + HGT + 1.2) / 2, 0);
    addBox(batch.trim, 0.95, 0.9, 1.05, sx, 0.45, 0);
    colliderAdd({ kind: 'circle', x: q.x + q.tz * sx, z: q.z - q.tx * sx, r: 0.5 });
  }
  addBox(batch.steel, SPAN + 0.8, 0.55, 1.25, 0, Y + HGT / 2 + 0.28, 0);
  addBox(batch.steel, SPAN + 0.8, 0.55, 1.25, 0, Y - HGT / 2 - 0.28, 0);
  for (let x = -SPAN / 2 + 2; x < SPAN / 2; x += 4) addBox(batch.trim, 0.14, HGT, 1.05, x, Y, 0);
  // Two wide animated LED panels side by side on the gantry face + reverse side screens
  batch.quad(batch.screens[iA], 10.6, HGT - 0.2, -5.6, Y,  0.66);
  batch.quad(batch.screens[iB], 10.6, HGT - 0.2,  5.6, Y,  0.66);
  batch.quad(batch.screens[iB], 10.6, HGT - 0.2, -5.6, Y, -0.66, 0, Math.PI);
  batch.quad(batch.screens[iA], 10.6, HGT - 0.2,  5.6, Y, -0.66, 0, Math.PI);
  if (typeof makeTickerTex === 'function') {
    const uMax = ((SPAN - 1.2) / 0.85) / 16;
    batch.quad(batch.tickers, SPAN - 1.2, 0.85, 0, Y - HGT / 2 - 0.92,  0.66, 0, 0, uMax);
    batch.quad(batch.tickers, SPAN - 1.2, 0.85, 0, Y - HGT / 2 - 0.92, -0.66, 0, Math.PI, uMax);
  }
}

// Curved wrap-around corner LED spectacular (Times Square & Shibuya iconic bent screen)
const _CURVE_GEOS = {};
function holoCurved(scene, s, lat, rad, h, y, k, batch) {
  const H = holoMaterials(), m = H.mats[k % H.mats.length], q = posAt(s, lat), side = Math.sign(lat), g = new THREE.Group();
  const ry = Math.atan2(-q.tx - side * -q.tz * 0.2, -q.tz - side * q.tx * 0.2) + Math.PI;
  const arc = Math.PI * 0.58, gk = `${rad}_${h}`;
  let cg = _CURVE_GEOS[gk];
  if (!cg) {
    cg = _CURVE_GEOS[gk] = {
      body: new THREE.CylinderGeometry(rad, rad, h, 20, 1, true, -arc / 2, arc),
      back: new THREE.CylinderGeometry(rad - 0.38, rad - 0.38, h + 0.5, 16, 1, false, -arc / 2, arc),
      cap: new THREE.CylinderGeometry(rad + 0.16, rad + 0.16, 0.34, 20, 1, true, -arc / 2, arc),
      band: tickerGeo(new THREE.CylinderGeometry(rad + 0.08, rad + 0.08, 0.95, 20, 1, true, -arc / 2, arc), (rad + 0.08) * arc / 0.95),
    };
  }
  g.position.set(q.x, 0, q.z);
  g.rotation.y = ry;
  g.updateMatrix(); g.matrixAutoUpdate = false;
  const scr = new THREE.Mesh(cg.body, m.screen); scr.position.y = y + h / 2; scr.updateMatrix(); scr.matrixAutoUpdate = false; g.add(scr);
  const bak = new THREE.Mesh(cg.back, H.steel); bak.position.y = y + h / 2; bak.updateMatrix(); bak.matrixAutoUpdate = false; g.add(bak);
  for (const cy of [y - 0.25, y + h + 0.25]) {
    const cap = new THREE.Mesh(cg.cap, H.trim);
    cap.position.y = cy; cap.updateMatrix(); cap.matrixAutoUpdate = false; g.add(cap);
  }
  if (typeof makeTickerTex === 'function') {
    const band = new THREE.Mesh(cg.band, tickerMaterial());
    band.position.y = y - 0.85; band.updateMatrix(); band.matrixAutoUpdate = false; g.add(band);
  }
  // Support columns batched into the shared steel InstancedMesh
  batch.setGroup(q.x, 0, q.z, ry);
  for (const ang of [-arc * 0.36, arc * 0.36]) {
    batch.steel.push(batch.world(0.36, y, 0.36, Math.sin(ang) * (rad - 0.45), y / 2, Math.cos(ang) * (rad - 0.45)));
  }
  scene.add(g); PLACES.groups.push({ g, x: q.x, z: q.z });
  colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 0.45 });
  (HOLO.boards || (HOLO.boards = [])).push({ x: q.x, z: q.z, tint: m.tint });
}

// Tall stacked vertical portrait LED monolith (classic Times Square / Shinjuku skyscraper media facade)
function holoTower(scene, s, lat, w, h, y, k, batch) {
  const H = holoMaterials(), iA = k % H.mats.length, iB = (k + 4) % H.mats.length;
  const q = posAt(s, lat), side = Math.sign(lat);
  batch.setGroup(q.x, 0, q.z, Math.atan2(-q.tx - side * -q.tz * 0.18, -q.tz - side * q.tx * 0.18));
  const addBox = (arr, sx, sy, sz, px, py, pz) => arr.push(batch.world(sx, sy, sz, px, py, pz));
  addBox(batch.steel, w + 0.55, y + h + 0.6, 0.85, 0, (y + h) / 2, -0.45);
  addBox(batch.trim, w + 0.85, 0.32, 1.05, 0, y + h + 0.32, -0.32);
  addBox(batch.trim, w + 0.85, 0.28, 1.12, 0, y + h * 0.5, -0.25);
  addBox(batch.trim, w + 0.85, 0.32, 1.15, 0, y - 0.16, -0.25);
  // Two stacked vertical screens with slim anodized divider
  const sh = h * 0.48;
  batch.quad(batch.screens[iA], w, sh, 0, y + sh / 2 + 0.05, 0.02);
  batch.quad(batch.screens[iB], w, sh, 0, y + h - sh / 2 - 0.05, 0.02);
  colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 0.45 });
  (HOLO.boards || (HOLO.boards = [])).push({ x: q.x, z: q.z, tint: H.mats[iA].tint });
}

buildBillboards = function (scene) {
  const H = holoMaterials(), r = localRand(8086);
  HOLO.boards = [];
  const soft = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 63); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#555'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { repeat: false });
  H.spill = H.mats.map(m => { const o = new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }); o.color = m.tint; return o; }); // pavement takes the colour on the screen
  const batch = holoBatch();
  let k = 0;
  const nyc = W.map.city === 'nyc', tokyo = W.map.city === 'tokyo', hk = W.map.city === 'hongkong', miami = W.map.city === 'miami';
  if (nyc) {
    // Dramatic overhead Times Square LED media gantries (clear of zone sign gantries at 0.04/0.12/0.22/0.31, One Times Square 0.07 & Flatiron 0.335)
    for (const f of [0.056, 0.088, 0.104, 0.285]) {
      const gs = f * W.L;
      if (!goldenGate(gs, 30)) holoGantry(scene, gs, k++, batch);
    }
    // Signature curved corner wrap-around screens & tall vertical portrait LED monoliths (clear of building facades)
    for (const [f, side, kind] of [[0.034, 1, 'curve'], [0.062, 1, 'tower'], [0.098, -1, 'curve'], [0.112, 1, 'tower'], [0.304, -1, 'curve'], [0.324, 1, 'tower']]) {
      const ss = f * W.L;
      if (goldenGate(ss, 24) || placeClear(ss, side, 12)) continue;
      if (kind === 'curve') holoCurved(scene, ss, side * (ROAD_HALF + 1.5), 4.2, 6.8, 8.6, k++, batch);
      else holoTower(scene, ss, side * (ROAD_HALF + 1.4), 5.6, 15.5, 6.6, k++, batch);
    }
  } else if (tokyo) {
    // Shinjuku & Shibuya curved corner media screens
    for (const [f, side] of [[0.045, 1], [0.11, 1], [0.32, -1], [0.38, 1]]) {
      const ss = f * W.L;
      if (goldenGate(ss, 24) || placeClear(ss, side, 12)) continue;
      holoCurved(scene, ss, side * (ROAD_HALF + 1.5), 4.0, 6.6, 8.8, k++, batch);
    }
  } else if (hk || miami) {
    // Curved waterfront/downtown LED wrap-around spectaculars
    for (const [f, side] of hk ? [[0.06, 1], [0.24, -1], [0.42, 1], [0.84, -1]] : [[0.68, 1], [0.76, -1], [0.88, 1]]) {
      const ss = f * W.L;
      if (goldenGate(ss, 24) || placeClear(ss, side, 12)) continue;
      holoCurved(scene, ss, side * (ROAD_HALF + 1.5), 3.9, 6.4, 8.8, k++, batch);
    }
  }
  for (let s = 55; s < W.L - 40;) {
    const f = s / W.L, square = nyc && ((f > 0.032 && f < 0.128) || (f > 0.295 && f < 0.352));
    // Keep Central Park (0.89..1.02) and East River/Brooklyn Bridge waterfront (0.39..0.64) clear in NYC
    const nycClear = nyc && ((f > 0.39 && f < 0.64) || f > 0.89 || f < 0.024);
    if (!nycClear) for (const side of square ? [-1, 1] : [k % 2 ? 1 : -1]) {
      if (goldenGate(s, 20) || placeClear(s, side, 10)) continue;
      const big = square || r() < 0.22, w = big ? 9.8 + r() * 2.0 : 6.8 + r() * 1.4;
      holoBoard(scene, s, side * (ROAD_HALF + (big ? 1.85 : 1.35)), w, big ? 8.4 + r() * 4.2 : 5.4 + r() * 1.6, k++, batch);
    }
    s += square ? 36 : 74 + r() * 42;
  }
  batch.flush(scene, H);
};

updateBillboards = function (dt) {
  HOLO.time.value += dt;
  const night = W.tod ? W.tod.night : 1;
  HOLO.power.value = 0.62 + 0.38 * sstep(0.1, 0.8, night);
  if (HOLO.tickerTex) { HOLO.tickerTex.offset.x = (HOLO.time.value * 0.055) % 1; HOLO.tickerMat.color.setScalar(0.62 + 0.68 * sstep(0.1, 0.8, night)); }
  // halo, pavement spill and car flanks follow whichever face is on screen (same parity as BB_FS)
  const ease = Math.min(1, dt * 4);
  for (const m of HOLO.mats) {
    const face = m.faces[Math.floor(HOLO.time.value * m.rate + m.shared.uPhase.value + 0.1) & 1];
    if (face.userData && face.userData.avg) m.tint.lerp(face.userData.avg, ease);
  }
  if (W.scene && W.scene.fog) { HOLO.fogColor.value.copy(W.scene.fog.color); HOLO.fogDensity.value = W.scene.fog.density; }
  if (HOLO.spill) for (const m of HOLO.spill) m.opacity = 0.02 + 0.13 * night;
};
