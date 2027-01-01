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

// night-life campaigns, drawn once
function viceArt(top, bottom, sun, title, sub, ink, scene) {
  return canvasTex(1024, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const s = x.createLinearGradient(0, 90, 0, 430); s.addColorStop(0, '#fff2a8'); s.addColorStop(1, sun);
    x.fillStyle = s; x.beginPath(); x.arc(760, 290, 170, 0, TAU); x.fill();
    x.fillStyle = bottom; for (let i = 0; i < 7; i++) x.fillRect(580, 300 + i * 24, 360, 3 + i * 2); // the sun sliced into the horizon
    x.fillStyle = '#0a0418';
    if (scene === 'palms') for (const [px, lean, ht] of [[640, -40, 300], [900, 50, 360], [960, -20, 230]]) {
      x.strokeStyle = '#0a0418'; x.lineWidth = 16; x.beginPath(); x.moveTo(px, h); x.quadraticCurveTo(px + lean * 0.3, h - ht * 0.6, px + lean, h - ht); x.stroke();
      for (let k = 0; k < 7; k++) { const a = -Math.PI + k * Math.PI / 6; x.lineWidth = 9; x.beginPath(); x.moveTo(px + lean, h - ht); x.quadraticCurveTo(px + lean + Math.cos(a) * 60, h - ht - 60 + Math.sin(a) * 20, px + lean + Math.cos(a) * 120, h - ht + 30 + Math.sin(a) * 40); x.stroke(); }
    } else for (let i = 0, px = 540; px < w; i++) { const bw = 34 + (i * 37 % 50), bh = 90 + (i * 83 % 190); x.fillRect(px, h - bh, bw, bh); x.fillStyle = '#ffd27a'; for (let wy = h - bh + 12; wy < h - 14; wy += 24) for (let wx = px + 7; wx < px + bw - 8; wx += 14) if ((wx * 7 + wy) % 5 < 2) x.fillRect(wx, wy, 5, 9); x.fillStyle = '#0a0418'; px += bw + 6; }
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    x.font = 'italic 900 112px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    x.shadowColor = ink; x.shadowBlur = 34; x.strokeStyle = ink; x.lineWidth = 5;
    title.forEach((line, i) => { x.fillStyle = '#fff'; x.fillText(line, 54, 178 + i * 116, 560); x.strokeText(line, 54, 178 + i * 116, 560); });
    x.shadowBlur = 14; x.fillStyle = ink; x.fillRect(56, 324, 380, 7);
    x.font = '700 36px "Avenir Next", "Helvetica Neue", Arial, sans-serif'; x.fillStyle = '#fff'; x.fillText(sub, 56, 380, 480);
  }, { repeat: false, aniso: 8 });
}

const BB_VS = `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vD=length(mv.xyz); gl_Position=projectionMatrix*mv; }`;
const BB_FS = `uniform sampler2D uA,uB; uniform float uTime,uPhase,uPower,uFogD,uMode; uniform vec3 uTint,uFog; varying vec2 vUv; varying float vD;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float rate=0.115+0.025*mod(uMode,3.0);
  float t=uTime*rate+uPhase, k=fract(t), flip=mod(floor(t),2.0);
  float tr=smoothstep(0.82,0.985,k);                                  // transition window
  float mode=floor(mod(uMode,4.0));

  // gentle live motion on the photograph (Ken Burns slow push + subtle pan)
  float drift=sin(uTime*0.35+uPhase*6.28)*0.015;
  vec2 uv=(vUv-0.5)*(1.0-0.055*k)+0.5+vec2(drift*0.8,drift*0.3);
  uv=clamp(uv,0.002,0.998);

  // distinct transition choreography per screen
  float mixB=flip;
  float edgeGlow=0.0;
  if(mode<0.5){
    // smooth horizontal cinema wipe with crisp glowing scan edge
    float cut=smoothstep(tr-0.06,tr+0.06,vUv.x);
    mixB=mix(1.0-flip,flip,cut);
    edgeGlow=exp(-pow((vUv.x-tr)*32.0,2.0))*step(0.01,tr)*step(tr,0.99);
  } else if(mode<1.5){
    // vertical LED curtain reveal
    float cut=smoothstep(tr-0.07,tr+0.07,1.0-vUv.y);
    mixB=mix(1.0-flip,flip,cut);
    edgeGlow=exp(-pow(((1.0-vUv.y)-tr)*28.0,2.0))*step(0.01,tr)*step(tr,0.99);
  } else if(mode<2.5){
    // split-tile flip grid (Times Square digital mosaic)
    vec2 cell=floor(vUv*vec2(8.0,4.0));
    float dly=(cell.x/8.0)*0.55+(cell.y/4.0)*0.2+h(cell)*0.12;
    float f=smoothstep(dly,dly+0.18,tr);
    mixB=mix(flip,1.0-flip,f);
    vec2 luv=abs(fract(vUv*vec2(8.0,4.0))-0.5);
    edgeGlow=step(0.02,f)*step(f,0.98)*(1.0-smoothstep(0.32,0.5,max(luv.x,luv.y)))*0.35;
  } else {
    // crisp cross-dissolve with subtle horizontal slice shimmer at peak
    float row=floor(vUv.y*26.0);
    float tear=tr*(1.0-tr)*4.0*(h(vec2(row,floor(uTime*10.0)))-0.5)*0.04;
    uv.x=clamp(uv.x+tear,0.002,0.998);
    mixB=mix(flip,1.0-flip,smoothstep(0.15,0.85,tr));
    edgeGlow=tr*(1.0-tr)*0.6;
  }

  vec3 a=texture2D(uA,uv).rgb;
  vec3 b=texture2D(uB,uv).rgb;
  vec3 c=pow(mix(a,b,mixB),vec3(2.2));

  // live animated light-sweep reflection across glass LED face
  float sweepPos=fract(uTime*0.18+uPhase*0.7);
  float sweep=exp(-pow((vUv.x*0.75+vUv.y*0.25-sweepPos*1.4+0.2)*11.0,2.0));
  c+=c*(0.24*sweep)+vec3(0.06,0.07,0.09)*sweep*(0.4+0.6*uPower);

  // subtle animated LED live ribbon / progress bar along very bottom edge of video wall
  if(vUv.y<0.028){
    float tick=step(0.55,fract(vUv.x*16.0-uTime*0.9+uPhase*5.0));
    float bar=smoothstep(k+0.02,k,vUv.x);
    c=mix(c*0.28,uTint*(0.55+0.65*tick),0.45+0.35*bar);
  }

  // realistic RGB SMD LED pitch only visible close up (prevents distant moire)
  float near=1.0-smoothstep(10.0,36.0,vD);
  vec2 led=abs(fract(vUv*vec2(320.0,160.0))-0.5);
  float grid=smoothstep(0.5,0.18,max(led.x,led.y));
  c*=mix(1.0,0.82+0.42*grid,near);
  // subtle horizontal refresh sheen
  c*=0.97+0.03*sin(vUv.y*360.0-uTime*7.0);

  // transition scan flare
  c+=uTint*edgeGlow*1.15;

  // slim dark anodized aluminum bezel (NO thick neon rainbow frame!)
  float bx=abs(vUv.x-0.5)*2.0, by=abs(vUv.y-0.5)*2.0;
  float bezel=max(smoothstep(0.978,0.992,bx),smoothstep(0.962,0.986,by));
  c=mix(c,vec3(0.015,0.017,0.022),bezel);

  // brightness matched cleanly to daylight vs night so highlights survive tone mapping
  c*=uPower*1.32;
  float f=1.0-exp(-pow(vD*uFogD*0.58,2.0)); c=mix(c,uFog,f);
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
// subtle tight light bounce in the air around the LED cabinet — no blown-out cartoon halo boxes
const BB_HALO_FS = `uniform vec3 uTint; uniform float uTime,uPhase,uPower; uniform vec2 uHalf,uSize; varying vec2 vUv; varying float vD;
void main(){ vec2 p=(vUv-0.5)*uSize; vec2 q=abs(p)-uHalf; float d=length(max(q,0.0))+min(max(q.x,q.y),0.0);
  float a=d<=0.0?0.0:exp(-d*2.8)*0.24+exp(-d*1.1)*0.07;
  float pulse=0.92+0.08*sin(uTime*1.8+uPhase*9.0);
  a*=pulse*uPower*smoothstep(0.0,1.0,min(uSize.x*0.5-abs(p.x),uSize.y*0.5-abs(p.y)));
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
    HOLO.mats.push({ screen, shared, tint });
  }
  return HOLO;
}

function holoBoard(scene, s, lat, w, y, k) {
  const H = holoMaterials(), m = H.mats[k % H.mats.length], q = posAt(s, lat), side = Math.sign(lat), h = w / 2, g = new THREE.Group();
  g.position.set(q.x, 0, q.z); g.rotation.y = Math.atan2(-q.tx - side * -q.tz * 0.46, -q.tz - side * q.tx * 0.46); // faces the oncoming driver
  const part = (geo, mat, sx, sy, sz, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.scale.set(sx, sy, sz); o.position.set(px, py, pz); g.add(o); return o; };
  const box = holoBoard.box || (holoBoard.box = new THREE.BoxGeometry(1, 1, 1));
  // Architectural support: dual steel columns on wide spectaculars, single flanged monopole on smaller ones
  if (w >= 9.5) {
    for (const u of [-w * 0.28, w * 0.28]) part(box, H.steel, 0.28, y + 0.2, 0.34, u, (y + 0.2) / 2, -0.44);
    part(box, H.trim, w * 0.62, 0.26, 0.38, 0, y * 0.55, -0.46);
  } else {
    part(box, H.steel, 0.34, y, 0.38, 0, y / 2, -0.44);
  }
  // Recessed dark anodized LED cabinet + rear service housing + catwalk
  part(box, H.steel, w + 0.44, h + 0.44, 0.42, 0, y + h / 2, -0.23);
  part(box, H.trim, w + 0.62, 0.12, 0.58, 0, y + h + 0.22, -0.14); // top drip cap
  part(box, H.trim, w + 0.62, 0.12, 0.85, 0, y - 0.26, 0.12);     // lower service catwalk ledge
  part(box, H.steel, w * 0.9, h * 0.72, 0.22, 0, y + h / 2, -0.5); // rear power cabinet
  part(H.plane, m.screen, w, h, 1, 0, y + h / 2, 0.01);
  const size = new THREE.Vector2(w + 2.8, h + 2.8);
  const halo = new THREE.ShaderMaterial({ vertexShader: BB_VS, fragmentShader: BB_HALO_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: Object.assign({ uHalf: { value: new THREE.Vector2(w / 2, h / 2) }, uSize: { value: size } }, m.shared) });
  part(H.plane, halo, size.x, size.y, 1, 0, y + h / 2, 0.05);
  const spill = part(H.plane, H.spill[k % HOLO_TINTS.length], w * 1.35, 6.2, 1, 0, 0.19, 2.0); spill.rotation.x = -Math.PI / 2;
  scene.add(g); PLACES.groups.push({ g, x: q.x, z: q.z });
  colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 0.35 });
  (HOLO.boards || (HOLO.boards = [])).push({ x: q.x, z: q.z, tint: m.tint });
}

buildBillboards = function (scene) {
  const H = holoMaterials(), r = localRand(8086);
  const soft = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 63); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#555'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { repeat: false });
  H.spill = HOLO_TINTS.map(hex => new THREE.MeshBasicMaterial({ map: soft, color: C(hex), transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }));
  let k = 0;
  const nyc = W.map.city === 'nyc';
  for (let s = 55; s < W.L - 40;) {
    const f = s / W.L, square = nyc && (f < 0.13 || (f > 0.29 && f < 0.36));
    for (const side of square ? [-1, 1] : [k % 2 ? 1 : -1]) {
      if (goldenGate(s, 20) || placeClear(s, side, 8)) continue;
      const big = square || r() < 0.22, w = big ? 11 + r() * 3 : 7.2 + r() * 1.6;
      holoBoard(scene, s, side * (WALK - (big ? 0.35 : 1.05)), w, big ? 8.5 + r() * 5.5 : 5 + r() * 1.8, k++);
    }
    s += square ? 38 : 62 + r() * 36;
  }
};

updateBillboards = function (dt) {
  HOLO.time.value += dt;
  const night = W.tod ? W.tod.night : 1;
  HOLO.power.value = 0.62 + 0.38 * sstep(0.1, 0.8, night);
  if (W.scene && W.scene.fog) { HOLO.fogColor.value.copy(W.scene.fog.color); HOLO.fogDensity.value = W.scene.fog.density; }
  if (HOLO.spill) for (const m of HOLO.spill) m.opacity = 0.03 + 0.20 * night;
};
