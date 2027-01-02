'use strict';
// ---------- city life: street steam, a searchlight helicopter at night, birds by day. Load after trees.js ----------
const LIFE = { u: { uTime: { value: 0 } }, heli: null, birds: null, anchor: null, sea: false, lots: null };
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

// New York's weathered orange-and-white steam stacks: ribbed base flange, clamp collars and upper hood ring
function buildStacks(scene, vents) {
  const map = canvasTex(256, 512, (x, w, h) => {
    const r = localRand(412);
    for (let i = 0; i < 6; i++) {
      x.fillStyle = i % 2 ? '#dbd5c8' : '#cf5818';
      x.fillRect(0, i * (h / 6), w, h / 6 + 1);
    }
    // vertical seam, grime around base, soot near top vent
    const base = x.createLinearGradient(0, h, 0, h * 0.65);
    base.addColorStop(0, 'rgba(20,16,12,0.58)'); base.addColorStop(1, 'rgba(20,16,12,0)');
    x.fillStyle = base; x.fillRect(0, h * 0.65, w, h * 0.35);
    const soot = x.createLinearGradient(0, 0, 0, h * 0.25);
    soot.addColorStop(0, 'rgba(26,22,18,0.48)'); soot.addColorStop(1, 'rgba(26,22,18,0)');
    x.fillStyle = soot; x.fillRect(0, 0, w, h * 0.25);
    for (let i = 0; i < 180; i++) {
      x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(18,14,10,0.16)';
      x.fillRect(r() * w, r() * h, 1 + r() * 6, 2 + r() * 20);
    }
    x.fillStyle = 'rgba(24,20,18,0.4)'; x.fillRect(0, 0, 4, h);
  }, { repeat: false, aniso: 16 });
  const parts = [
    new THREE.CylinderGeometry(0.16, 0.22, 1.48, 16, 1, true).translate(0, 0.78, 0),
    new THREE.CylinderGeometry(0.28, 0.31, 0.1, 16).translate(0, 0.05, 0),
    new THREE.CylinderGeometry(0.225, 0.225, 0.055, 16).translate(0, 0.52, 0),
    new THREE.CylinderGeometry(0.195, 0.195, 0.05, 16).translate(0, 1.05, 0),
    new THREE.TorusGeometry(0.168, 0.022, 8, 16).rotateX(Math.PI / 2).translate(0, 1.52, 0),
  ];
  const geo = mergeGeos(parts);
  const mat = new THREE.MeshStandardMaterial({
    map, roughness: 0.62, metalness: 0.28, normalMap: photoTex('metal', 'nor', 2), normalScale: new THREE.Vector2(0.22, 0.22), side: THREE.DoubleSide,
  });
  const m = new THREE.InstancedMesh(geo, mat, vents.length), d = new THREE.Object3D();
  vents.forEach((v, i) => { d.position.set(v.x, 0.15, v.z); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
}

function buildHeli(scene) {
  const g = new THREE.Group(), dark = new THREE.MeshBasicMaterial({ color: 0x07080c, fog: false });
  const part = (geo, x, y, z, mat = dark) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  // Minimal silhouette placeholder until models/heli.js (Bell 429, CC BY 4.0) finishes loading
  const placeholder = new THREE.Group();
  const pp = (geo, x, y, z) => { const m = new THREE.Mesh(geo, dark); m.position.set(x, y, z); placeholder.add(m); return m; };
  pp(new THREE.SphereGeometry(1.4, 12, 8), 0, 0, 0).scale.set(0.95, 0.85, 1.8);
  pp(new THREE.BoxGeometry(0.3, 0.3, 5.2), 0, 0.2, -4.2);
  pp(new THREE.BoxGeometry(0.12, 1.4, 0.6), 0, 0.8, -6.6);
  g.add(placeholder);
  const rotor = part(new THREE.BoxGeometry(10.8, 0.04, 0.24), 0, 1.45, 0);
  rotor.add(new THREE.Mesh(rotor.geometry, dark)); rotor.children[0].rotation.y = Math.PI / 2;
  const lamp = c => new THREE.MeshBasicMaterial({ color: c, fog: false });
  const red = part(new THREE.SphereGeometry(0.24, 6, 5), 0, -1.25, -0.8, lamp(0xff2818));
  const white = part(new THREE.SphereGeometry(0.2, 6, 5), 0, 1.55, -6.2, lamp(0xffffff));
  const cone = new THREE.CylinderGeometry(0.4, 13, 120, 24, 1, true); cone.translate(0, -60, 0);
  const beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY=-position.y/120.0; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vY; varying vec3 vN, vV; void main(){ float soft=pow(abs(dot(normalize(vN),normalize(vV))),2.0); gl_FragColor=vec4(vec3(0.75,0.83,1.0)*soft*(1.0-vY)*(1.0-vY)*0.16,1.0); }` }));
  beam.position.set(0, -1, 1.6); g.add(beam);
  g.scale.setScalar(1.35); scene.add(g);
  LIFE.heli = { g, rotor, beam, red, white };
  if (typeof heavyGeometry === 'function') {
    const s = document.createElement('script');
    s.src = 'models/heli.js';
    s.onload = () => {
      if (!window.HELI_MODEL) return;
      const d = window.HELI_MODEL; delete window.HELI_MODEL;
      new THREE.TextureLoader().load(d.tex, map => {
        map.flipY = false; map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
        const geo = heavyGeometry(d.body, 0, 1000);
        const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.42, metalness: 0.45, side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(geo, mat);
        g.remove(placeholder); g.add(mesh);
        rotor.position.y = 1.62;
      });
    };
    document.head.appendChild(s);
  }
}

function buildBirds(scene) {
  const n = 28, g = new THREE.InstancedBufferGeometry(), r = localRand(17), seed = new Float32Array(n * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = r();
  // swept gull silhouette: fuselage spine, cambered inner/outer wings, fanned tail
  const verts = [
    // body
    0, 0.02, 0.34,  -0.08, 0, -0.02,   0.08, 0, -0.02,
    -0.08, 0, -0.02, 0, 0, -0.32,      0.08, 0, -0.02,
    // left wing (inner + swept outer tip)
    -0.06, 0.02, 0.14,  -0.52, 0.08, 0.04,   -0.06, 0, -0.1,
    -0.52, 0.08, 0.04,  -1.08, 0.02, -0.22,  -0.06, 0, -0.1,
    // right wing (inner + swept outer tip)
    0.06, 0.02, 0.14,   0.06, 0, -0.1,       0.52, 0.08, 0.04,
    0.52, 0.08, 0.04,   0.06, 0, -0.1,       1.08, 0.02, -0.22,
    // fanned tail
    0, 0, -0.18,  -0.14, 0, -0.38,  0.14, 0, -0.38,
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const u = { uTime: LIFE.u.uTime, uAt: { value: new THREE.Vector3() } };
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 uAt; varying float vX;
    void main(){ float a=uTime*0.22+seed.x*1.6; float rad=26.0+seed.y*16.0;
      vec3 c=uAt+vec3(cos(a)*rad+seed.w*9.0, seed.z*11.0+sin(uTime*0.6+seed.w*20.0)*1.5, sin(a)*rad);
      vec3 p=position; float wing=abs(p.x); vX=wing;
      float flap=sin(uTime*7.5+seed.w*30.0);
      p.y+=wing*flap*0.38 + wing*wing*flap*0.18;
      float h=-a; p.xz=mat2(cos(h),-sin(h),sin(h),cos(h))*p.xz;
      gl_Position=projectionMatrix*viewMatrix*vec4(c+p*1.12,1.0); }`,
    fragmentShader: `varying float vX; void main(){ vec3 c=mix(vec3(0.06,0.065,0.08),vec3(0.02,0.02,0.028),smoothstep(0.4,1.05,vX)); gl_FragColor=vec4(c,1.0); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  LIFE.birds = { mesh, at: u.uAt.value };
}

// the sea and rivers: the flat slab the cities lay down is swapped for moving water that mirrors the sky
function seaMaterial() {
  const sky = W.sky.mat.uniforms;
  const city = W.map.city || '';
  const rc1 = city === 'miami' ? new THREE.Color(0.22, 0.96, 0.92) : (city === 'tokyo' || city === 'hongkong') ? new THREE.Color(0.18, 0.88, 1.0) : new THREE.Color(1.0, 0.72, 0.36);
  const rc2 = city === 'miami' ? new THREE.Color(1.0, 0.28, 0.68) : (city === 'tokyo' || city === 'hongkong') ? new THREE.Color(1.0, 0.22, 0.62) : new THREE.Color(0.48, 0.74, 1.0);
  const nycQuays = city === 'nyc' || city === 'miami' ? W.farShores : null; // lit shores the water mirrors
  const uniforms = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
  if (nycQuays?.length) {
    uniforms.uQuays = { value: nycQuays.map(sh => new THREE.Vector2(
      sh.x + Math.sin(sh.a) * 48, sh.z + Math.cos(sh.a) * 48
    )) };
  }
  Object.assign(uniforms, { uTime: LIFE.u.uTime, uTop: sky.uTop, uMid: sky.uMid, uHor: sky.uHor, uSun: sky.uSun, uSunDir: sky.uSunDir, uNight: sky.uNight, uWave: { value: coastTexture('wave') }, uRC1: { value: rc1 }, uRC2: { value: rc2 } });
  Object.assign(uniforms, PHOTO_SKY);
  return new THREE.ShaderMaterial({ fog: true, extensions: { derivatives: true }, uniforms,
    defines: nycQuays?.length ? Object.assign({ NYC_QUAYS: nycQuays.length }, city === 'miami' ? { MIAMI_BAY: 1 } : {}) : {},
    vertexShader: `varying vec3 vW;
    #include <fog_pars_vertex>
    void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `${SKY_PHOTO_SAMPLE}
    uniform sampler2D uPicA,uPicB;
    uniform float uOffA,uOffB,uFade,uPic,uGain,uTintK;
    uniform vec3 uTint,uGlow,uRC1,uRC2;
    uniform vec3 uTop,uMid,uHor,uSun,uSunDir; uniform float uTime,uNight; uniform sampler2D uWave; varying vec3 vW;
    #include <fog_pars_fragment>
    #ifdef NYC_QUAYS
    uniform vec2 uQuays[NYC_QUAYS];
    #endif
    float sh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float sn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y); }
    void main(){
      vec3 V=cameraPosition-vW; float dist=max(length(V),0.001); V/=dist;
      vec2 w1=texture2D(uWave,vW.xz*0.042+vec2(0.011,0.005)*uTime).rg*2.0-1.0;
      vec2 w2=texture2D(uWave,vW.zx*0.115-vec2(0.016,0.021)*uTime).gr*2.0-1.0;
      vec2 w3=texture2D(uWave,vW.xz*0.28+vec2(-0.024,0.018)*uTime).rg*2.0-1.0;
      float atten=1.0/(1.0+dist*0.0020);
      vec2 slope=(w1*0.18+w2*0.11+w3*0.048)*atten;
      vec3 n=normalize(vec3(-slope.x,1.0,-slope.y));
      vec3 R=reflect(-V,n); R.y=max(abs(R.y),0.002);
      vec3 sky=mix(uHor,uMid,smoothstep(0.0,0.28,R.y)); sky=mix(sky,uTop,smoothstep(0.2,0.85,R.y));
      if(uPic>0.0){
        vec3 reflected=mix(skyPhoto(uPicA,uOffA,R),skyPhoto(uPicB,uOffB,R),uFade);
        float light=dot(reflected,vec3(0.2126,0.7152,0.0722));
        sky=mix(sky,mix(reflected,light*uTint,uTintK)*uGain,uPic*0.82);
      }
      sky+=uGlow*exp(-R.y*4.8)*mix(0.68,0.34,uNight);
      float ndv=max(dot(n,V),0.0);
      float f=0.06+0.94*pow(1.0-ndv,3.8);
      float crest=smoothstep(0.42,0.92,w1.x+w2.y)*atten;
      vec3 shallow=mix(vec3(0.024,0.13,0.15),vec3(0.009,0.024,0.052),uNight);
      vec3 deep=mix(vec3(0.008,0.052,0.082),vec3(0.004,0.010,0.028),uNight)+uMid*0.05+uHor*0.03;
      vec3 body=mix(deep,shallow,0.32+0.42*ndv+0.26*crest);
      vec3 c=mix(body,sky*mix(1.04,0.52,uNight),clamp(f,0.0,mix(0.94,0.82,uNight)));
      c+=mix(vec3(0.20,0.26,0.28),vec3(0.05,0.07,0.12),uNight)*smoothstep(0.65,1.12,w2.x+w3.y)*atten*mix(0.34,0.16,uNight);
      // Toksvig-style normal-variance AA filter (ported from Strada/src/lamp-glass.js, MIT) eliminates distant water specular aliasing
      vec3 nSpan=fwidth(n);
      float specFocus=1.0/(1.0+96.0*dot(nSpan,nSpan));
      float sd=max(dot(R,uSunDir),0.0);
      c+=uSun*(specFocus*pow(sd,420.0*specFocus)*4.2+pow(sd,48.0)*0.28+pow(sd,12.0)*0.06)*(1.0-uNight*0.72);
      #ifdef NYC_QUAYS
      // Stay dark between the quays. Each lit stretch tracks its own shoreline.
      vec2 eyeRay=normalize(vW.xz-cameraPosition.xz+vec2(0.00001));
      float ripple=w1.x*0.45+w2.y*0.35+w3.x*0.20;
      float broken=smoothstep(0.24,0.84,sn(vW.xz*vec2(0.20,0.12)+vec2(uTime*0.36,-uTime*0.55)));
      vec3 quayLight=vec3(0.0);
      for(int i=0;i<NYC_QUAYS;i++){
        vec2 offset=uQuays[i]-cameraPosition.xz;
        float along=dot(offset,eyeRay);
        vec2 side=vec2(-eyeRay.y,eyeRay.x);
        float cross=dot(offset,side);
        float across=cross+ripple*clamp(along*0.09,0.0,70.0);
        float quay=(1.0-smoothstep(40.0,170.0,abs(across)))*smoothstep(10.0,100.0,along);
        quay*=smoothstep(9.0,68.0,dist)*(1.0-smoothstep(along+15.0,along+100.0,dist));
        // separate columns, each the colour of what stands above it, with black water between
        float wide=smoothstep(0.52,0.84,sn(vec2(across*0.085,float(i)*4.2)));
        float thin=smoothstep(0.66,0.90,sn(vec2(across*0.27,float(i)*9.1+3.0)));
        float hue=sn(vec2(across*0.047+float(i)*13.0,2.5));
        #ifdef MIAMI_BAY
        vec3 neon=mix(vec3(0.85,0.06,0.42),vec3(0.30,0.08,0.80),smoothstep(0.34,0.46,hue));
        neon=mix(neon,vec3(0.02,0.58,0.66),smoothstep(0.52,0.62,hue));
        neon=mix(neon,vec3(0.80,0.48,0.24),smoothstep(0.70,0.80,hue));
        quayLight+=neon*quay*(wide*1.25+thin*1.1);
        #else
        vec3 tint=mix(vec3(0.62,0.31,0.09),vec3(0.62,0.56,0.44),smoothstep(0.40,0.52,hue));
        tint=mix(tint,vec3(0.16,0.34,0.70),smoothstep(0.60,0.70,hue));
        quayLight+=tint*quay*(wide+thin*0.9+0.05);
        #endif
      }
      #ifdef MIAMI_BAY
      // dusk water holds the violet sky; the towers break up in it as short bright dashes
      float dash=smoothstep(0.30,0.72,sn(vec2(atan(eyeRay.y,eyeRay.x)*90.0+ripple*3.0,dist*0.16+ripple*2.2-uTime*0.7)));
      // the rest of the far bank leaves a fainter scatter of the same colours
      float az=atan(eyeRay.y,eyeRay.x)+ripple*0.018;
      vec3 bank=mix(vec3(0.80,0.06,0.40),vec3(0.05,0.50,0.70),smoothstep(0.42,0.60,sn(vec2(az*11.0,8.3))));
      quayLight+=bank*smoothstep(0.62,0.90,sn(vec2(az*46.0,5.1)))*0.42*smoothstep(40.0,120.0,dist);
      c=c*mix(vec3(1.0),vec3(0.46,0.34,0.62),uNight)+quayLight*(0.12+1.25*dash)*(0.35+0.65*f)*uNight;
      #else
      c=c*mix(1.0,0.60,uNight)+quayLight*(0.18+0.82*broken)*(0.2+0.8*f)*uNight;
      #endif
      #else
      // Shimmering organic vertical reflection columns under distant skyscrapers, neon crowns & quay lamps
      // (separated by dark water troughs with a soft shoulder so grazing angles never blow out milky white)
      vec3 vDir=normalize(vW-cameraPosition);
      float az=atan(vDir.x,vDir.z);
      float wave=w1.x*0.5+w2.y*0.35+w3.x*0.15;
      float jitter=wave*0.020;
      float sWide=smoothstep(0.56,0.92,sn(vec2((az+jitter)*22.0,1.7)));
      float sMid=smoothstep(0.60,0.94,sn(vec2((az+jitter)*38.0+13.4,4.2)));
      float sThin=smoothstep(0.68,0.96,sn(vec2((az+jitter)*72.0+7.1,9.5)));
      float break1=0.38+0.62*sn(vec2(az*48.0+wave*2.6,vW.z*0.075-uTime*0.85));
      float break2=0.32+0.68*smoothstep(0.18,0.88,sn(vec2(az*125.0-wave*3.2,vW.x*0.11+vW.z*0.09+uTime*1.35)));
      float glint=smoothstep(0.28,0.92,w2.x+w3.y+0.45);
      // Reach close to the seawall/road and stay legible across the bay without washing out the frame
      float band=smoothstep(6.0,42.0,dist)*exp(-max(dist-240.0,0.0)*0.0008);
      vec3 cols=uRC1*sWide*0.85+uRC2*sMid*0.78+vec3(1.0,0.86,0.68)*sThin*0.95;
      float graze=0.52+0.48*f;
      vec3 colAdd=cols*break1*mix(break2,1.0,0.32)*(0.52+0.48*glint)*band*(0.20+uNight*0.58)*graze;
      colAdd=colAdd/(1.0+max(colAdd-vec3(0.32),vec3(0.0))*1.35);
      c+=colAdd;
      #endif
      gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      #include <fog_fragment>
    }` });
}
function dressSea(scene) {
  const sea = seaMaterial();
  scene.traverse(o => { if (o.isMesh && o.material === W.seaMat) o.material = sea; });
}

// landmarks clear a long forecourt that was bare ground: lay it to lawn and plant it
function greenLots(scene) {
  if (!W.map.city || typeof placeClear !== 'function') return;
  const c = CITY(), r = localRand(2718), road = [];
  for (let s = 0; s < W.L; s += 12) road.push(posAt(s, 0));
  const clearOfRoad = q => road.every(p => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 > (WALK + 3) ** 2);
  // soft worn patches first, then thousands of fine blades: calm from the road, grassy up close
  const lawnTex = canvasTex(512, 512, x => {
    x.fillStyle = '#394626'; x.fillRect(0, 0, 512, 512);
    const wrapped = (px, py, reach, draw) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) if (px + dx > -reach && px + dx < 512 + reach && py + dy > -reach && py + dy < 512 + reach) draw(px + dx, py + dy); };
    for (let i = 0; i < 70; i++) {
      const px = r() * 512, py = r() * 512, rad = 24 + r() * 70, tone = r() < 0.5 ? '28,40,16' : r() < 0.75 ? '98,104,48' : '112,92,56';
      wrapped(px, py, rad, (cx, cy) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(${tone},0.3)`); g.addColorStop(1, `rgba(${tone},0)`); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); });
    }
    x.lineWidth = 1.3;
    for (let i = 0; i < 9000; i++) {
      const px = r() * 512, py = r() * 512, lean = (r() - 0.5) * 5, tall = 3 + r() * 6;
      x.strokeStyle = `hsla(${70 + r() * 38},${22 + r() * 22}%,${14 + r() * 24}%,0.75)`;
      wrapped(px, py, 8, (cx, cy) => { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + lean, cy - tall); x.stroke(); });
    }
  }, { aniso: 16 });
  // the gravel walk through each lot, and the clipped stone that edges lawn and walk
  const gravel = photoMat('concrete', { color: C(0x9e9482), roughness: 0.96, side: THREE.DoubleSide, envMapIntensity: 0.28 });
  gravel.map = photoTex('concrete', 'map', 2); gravel.normalMap = photoTex('concrete', 'nor', 4);
  const stone = photoMat('concrete', { color: C(0x9b9589), roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.35 });
  const benches = [], beds = [];
  // lambert: a low sun must not turn the grass into a glaring sheet; PHOTO_GRASS is swapped in by grounding.js
  const lawn = new THREE.MeshLambertMaterial({ map: lawnTex, emissive: C(0xffffff), emissiveMap: lawnTex, emissiveIntensity: 0, side: THREE.DoubleSide });
  const lamps = [];
  const plan = CITY_TREES[W.map.theme] || CITY_TREES.rain, STEP = 10;
  for (const sg of [-1, 1]) {
    // the empty stretches on this side: built-over lots and the sea are left alone
    const bare = s => placeClear(s, sg, 0) && !c.water.some(([a, b, k]) => k === sg && inSpan(lapF(s), a, b, 0)) && !c.reserved.some(([at, k, half]) => k === sg && Math.abs(wrapS(s - at * W.L)) < half + 8);
    for (let s = 0, from = -1; s <= W.L; s += STEP) {
      const empty = s < W.L - STEP && bare(s);
      if (empty && from < 0) from = s;
      if ((!empty || s - from > 120) && from >= 0) {
        const lo = WALK + 0.6, hi = WALK + 36;
        if (s - from >= STEP) {
          const i0 = Math.floor(from / W.ds), i1 = Math.ceil(s / W.ds);
          const strip = (a, b, ya, yb, u, v, mat) => scene.add(new THREE.Mesh(ribbon(sg > 0 ? a : -b, sg > 0 ? b : -a, sg > 0 ? ya : yb, sg > 0 ? yb : ya, 0, u, v, false, i0, i1), mat));
          // the lawn stops either side of the walk, so the grass blades sown on it (grounding.js) stay off the gravel
          for (const [a, b] of [[lo, lo + 7.2], [lo + 9.2, hi]]) strip(a, b, 0.2, 0.2, 6 * (b - a) / (hi - lo), 6, lawn);
          strip(lo + 7.2, lo + 9.2, 0.215, 0.215, 1, 2, gravel);
          strip(lo - 0.3, lo, 0.3, 0.3, 1, 1, stone); strip(lo - 0.3, lo - 0.3, 0.15, 0.3, 1, 1, stone);
        }
        from = empty ? s : -1;
      }
      if (!empty) continue;
      if (s % 30 === 0) { const q = posAt(s, sg * (WALK + 13)); if (clearOfRoad(q)) lamps.push({ x: q.x, z: q.z }); }
      // a bench every other step beside the walk, facing the street, and flower beds along the front
      if (s % 20 === 0) { const q = posAt(s + 4, sg * (WALK + 10.6)); if (clearOfRoad(q)) benches.push({ x: q.x, z: q.z, a: Math.atan2(sg * q.tz, -sg * q.tx) }); }
      for (let i = 0; i < 6; i++) { const q = posAt(s + i * STEP / 6, sg * (WALK + 2.4 + r() * 0.5)); if (clearOfRoad(q) && (s / STEP) % 3 !== 2) beds.push({ x: q.x, z: q.z, a: r() * TAU, k: 0.9 + r() * 0.7, c: r() }); }
      for (let i = 0; i < 2; i++) {
        const q = posAt(s + r() * STEP, sg * (WALK + 4 + r() * 30));
        if (r() < 0.8 && clearOfRoad(q)) TREES.park.push({ x: q.x, z: q.z, a: r() * TAU, k: 0.75 + r() * 0.6, kind: plan.mix[r() * plan.mix.length | 0], v: r() < 0.5 ? 1 : 0, tint: 0.8 + r() * 0.35 });
      }
    }
  }
  const d = new THREE.Object3D();
  const many = (geo, mat, list, y, colour) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((q, k) => { d.position.set(q.x, y, q.z); d.rotation.set(0, q.a, 0); d.scale.setScalar(q.k || 1); d.updateMatrix(); m.setMatrixAt(k, d.matrix); if (colour) m.setColorAt(k, colour(q)); });
    m.frustumCulled = false; scene.add(m);
  };
  // slatted benches: seat and back boards on iron ends, facing +z
  const wood = C(0x7a5230), iron = C(0x23262a), slats = [], paint = [];
  const part = (w, h, deep, x, y, z, colour, tilt = 0) => { slats.push(new THREE.BoxGeometry(w, h, deep).rotateX(tilt).translate(x, y, z)); paint.push(colour); };
  for (const z of [-0.13, 0.02, 0.17]) part(1.7, 0.04, 0.12, 0, 0.45, z, wood);
  for (const y of [0.64, 0.8]) part(1.7, 0.12, 0.035, 0, y, -0.25 - (y - 0.64) * 0.15, wood, -0.14);
  for (const x of [-0.74, 0.74]) { part(0.07, 0.45, 0.06, x, 0.22, 0.2, iron); part(0.07, 0.86, 0.06, x, 0.43, -0.23, iron, -0.1); part(0.08, 0.05, 0.5, x, 0.61, 0, iron); }
  many(mergeGeos(slats, paint), new THREE.MeshLambertMaterial({ vertexColors: true }), benches, 0.2);
  // botanical shrub & bloom sprays: alpha-cutout crossed foliage cards (replaces icosahedron blobs)
  const shrubTex = canvasTex(512, 512, (x) => {
    const q = localRand(928);
    x.clearRect(0, 0, 512, 512);
    x.scale(2, 2);
    for (let i = 0; i < 64; i++) {
      const a = q() * TAU, rad = Math.pow(q(), 0.7) * 92;
      const lx = 128 + Math.cos(a) * rad, ly = 138 + Math.sin(a) * rad * 0.72;
      x.save(); x.translate(lx, ly); x.rotate(q() * TAU);
      x.fillStyle = `hsl(${88 + q() * 34},${32 + q() * 20}%,${18 + q() * 18}%)`;
      x.beginPath(); x.ellipse(0, 0, 14 + q() * 10, 6 + q() * 4, 0, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(180,210,130,0.28)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(-11, 0); x.lineTo(11, 0); x.stroke();
      x.restore();
    }
  }, { repeat: false, aniso: 4 });
  const shrubP = [], shrubN = [], shrubU = [], shrubC = [], sq = localRand(929);
  const corners = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
  for (let i = 0; i < 7; i++) {
    const yaw = i / 7 * Math.PI + (sq() - 0.5) * 0.3, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const ox = (sq() - 0.5) * 0.24, oz = (sq() - 0.5) * 0.24, sw = 0.34 + sq() * 0.14, sh = 0.42 + sq() * 0.16;
    for (const [u, v] of corners) {
      shrubP.push(ox + cs * u * sw, v * sh, oz + sn * u * sw);
      shrubN.push(-sn * 0.4, 0.88, cs * 0.4);
      shrubU.push(u * 0.5 + 0.5, 1 - v);
      const t = 0.72 + v * 0.28; shrubC.push(t, t, t);
    }
  }
  const shrubGeo = new THREE.BufferGeometry();
  shrubGeo.setAttribute('position', new THREE.Float32BufferAttribute(shrubP, 3));
  shrubGeo.setAttribute('normal', new THREE.Float32BufferAttribute(shrubN, 3));
  shrubGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shrubU, 2));
  shrubGeo.setAttribute('color', new THREE.Float32BufferAttribute(shrubC, 3));
  many(shrubGeo, new THREE.MeshLambertMaterial({ map: shrubTex, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true }), beds, 0.18);
  // small blossom dots scattered slightly above the leafy sprays
  const petals = ['#b8404a', '#d8a030', '#dad4c6', '#8a5ab0', '#d06890'].map(h => C(h));
  const petalParts = [];
  for (let i = 0; i < 9; i++) { const a = i * 2.4, rad = 0.08 + 0.025 * i; petalParts.push(new THREE.OctahedronGeometry(0.036, 0).scale(1.15, 0.7, 1.15).translate(Math.cos(a) * rad, 0.26 + (i % 3) * 0.06, Math.sin(a) * rad)); }
  many(mergeGeos(petalParts), new THREE.MeshLambertMaterial({ color: 0xffffff }), beds, 0.19, q => petals[q.c * petals.length | 0]);
  if (!lamps.length) return;
  const place = (geo, mat, y) => {
    const m = new THREE.InstancedMesh(geo, mat, lamps.length);
    lamps.forEach((q, k) => { d.position.set(q.x, y, q.z); d.updateMatrix(); m.setMatrixAt(k, d.matrix); });
    m.frustumCulled = false; scene.add(m); return m;
  };
  // cast-iron boulevard park lamp: octagonal flared plinth, collared shaft, lantern cage and finial
  const lampIron = mergeGeos([
    new THREE.CylinderGeometry(0.14, 0.22, 0.62, 8).translate(0, 0.31, 0),
    new THREE.CylinderGeometry(0.11, 0.14, 0.16, 10).translate(0, 0.7, 0),
    new THREE.CylinderGeometry(0.055, 0.085, 2.55, 10).translate(0, 2.04, 0),
    new THREE.CylinderGeometry(0.14, 0.075, 0.16, 10).translate(0, 3.36, 0),
    new THREE.CylinderGeometry(0.05, 0.25, 0.18, 8).translate(0, 3.98, 0),
    new THREE.CylinderGeometry(0.015, 0.04, 0.16, 6).translate(0, 4.12, 0),
  ]);
  const postMesh = place(lampIron, new THREE.MeshStandardMaterial({ color: C(0x1b2024), roughness: 0.45, metalness: 0.78 }), 0);
  postMesh.castShadow = false; // thin park lamp posts add shadow-pass cost with negligible visual impact
  const bulb = place(new THREE.CylinderGeometry(0.19, 0.13, 0.44, 8), new THREE.MeshBasicMaterial({ color: 0x8d8a82 }), 3.66);
  const glow = canvasTex(256, 256, x => { x.scale(4, 4); const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,196,120,.8)'); g.addColorStop(1, 'rgba(255,196,120,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }, { repeat: false });
  const pool = new THREE.PlaneGeometry(13, 13); pool.rotateX(-Math.PI / 2);
  const pools = place(pool, new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.45 }), 0.32);
  LIFE.lots = { lawn, bulb, pools };
}

buildDressing = (base => function (scene) {
  greenLots(scene); // before the street trees are planted, so they share the same instances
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
  if (!LIFE.sea && W.seaMat && W.sky) { LIFE.sea = true; dressSea(W.scene); }
  const t = performance.now() / 1000 % 3600, night = W.tod.lamp > 0.5, p = view.position;
  LIFE.u.uTime.value = t;
  // park lamps and the lift on the grass follow the time of day
  if (LIFE.lots) { LIFE.lots.lawn.emissiveIntensity = night ? 0.22 : 0; LIFE.lots.bulb.material.color.setHex(night ? 0xffe0ac : 0x8d8a82); LIFE.lots.pools.visible = night; }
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
