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
const BB_FS = `uniform sampler2D uA,uB; uniform float uTime,uPhase,uPower,uFogD; uniform vec3 uTint,uFog; varying vec2 vUv; varying float vD;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  float t=uTime*0.16+uPhase, k=fract(t), flip=mod(floor(t),2.0);
  float cut=smoothstep(0.9,1.0,k);                                   // the last tenth wipes to the next campaign
  vec2 uv=vUv; uv=(uv-0.5)*(1.0-0.05*k)+0.5;                          // slow push in
  float row=floor(uv.y*38.0), tear=cut*(1.0-cut)*4.0*(h(vec2(row,floor(uTime*18.0)))-0.5)*0.12; uv.x+=tear;
  float wipe=step(1.0-uv.x,cut*1.15-0.05*h(vec2(row,3.0)));
  float split=0.002+abs(tear)*0.4;
  vec3 a=vec3(texture2D(uA,uv+vec2(split,0.0)).r,texture2D(uA,uv).g,texture2D(uA,uv-vec2(split,0.0)).b);
  vec3 b=vec3(texture2D(uB,uv+vec2(split,0.0)).r,texture2D(uB,uv).g,texture2D(uB,uv-vec2(split,0.0)).b);
  vec3 c=pow(mix(mix(a,b,flip),mix(b,a,flip),wipe),vec3(2.2));
  float near=1.0-smoothstep(12.0,45.0,vD);                             // the diodes only resolve close up
  vec2 led=abs(fract(vUv*vec2(256.0,128.0))-0.5); c*=mix(1.0,smoothstep(0.52,0.2,max(led.x,led.y))*1.45,near);
  float sweep=exp(-pow((fract(vUv.y*0.7+vUv.x*0.25-uTime*0.22)-0.5)*14.0,2.0));
  c*=(1.0+0.35*sweep)*(0.96+0.04*sin(vUv.y*420.0-uTime*9.0));
  float edge=max(abs(vUv.x-0.5)*2.0-0.965,abs(vUv.y-0.5)*2.0-0.93);     // running lights round the frame
  if(edge>0.0){ float run=step(0.5,fract((vUv.x+vUv.y)*11.0-uTime*1.4)); c=uTint*(0.7+1.9*run); }
  c*=uPower*1.5;
  float f=1.0-exp(-pow(vD*uFogD*0.6,2.0)); c=mix(c,uFog,f);
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
// light standing in the air round the panel: nothing inside the screen, falling off outside it
const BB_HALO_FS = `uniform vec3 uTint; uniform float uTime,uPhase,uPower; uniform vec2 uHalf,uSize; varying vec2 vUv; varying float vD;
void main(){ vec2 p=(vUv-0.5)*uSize; vec2 q=abs(p)-uHalf; float d=length(max(q,0.0))+min(max(q.x,q.y),0.0);
  float a=d<=0.0?0.0:exp(-d*2.1)*0.75+exp(-d*0.75)*0.22;
  float lines=0.86+0.14*sin(p.y*22.0-uTime*5.0);
  a*=lines*(0.92+0.08*sin(uTime*2.3+uPhase*9.0))*uPower*smoothstep(0.0,1.2,min(uSize.x*0.5-abs(p.x),uSize.y*0.5-abs(p.y)));
  gl_FragColor=vec4(uTint*a,1.0); }`;

function holoMaterials() {
  if (HOLO.art) return HOLO;
  HOLO.art = adArt().concat([
    viceArt('#1a0a5c', '#ff2f86', '#ff2f86', ['NEON', 'TIDE'], '96.6 FM  ·  ALL NIGHT RADIO', '#28e6ff', 'palms'),
    viceArt('#050626', '#6a1a8a', '#ff6a3a', ['CLUB', 'FLAMINGO'], 'ROOFTOP  ·  DOORS 11PM', '#ff4fb0', 'palms'),
    viceArt('#02141f', '#0a7a80', '#ffb43a', ['MIRAGE', 'MARINA'], 'YACHT NIGHTS ON THE BAY', '#3affd0', 'palms'),
    viceArt('#12021f', '#c02860', '#ff9a2a', ['HOTEL', 'SOLANA'], 'OCEAN SUITES  ·  VACANCY', '#ffb02e', 'city'),
    viceArt('#02030f', '#243a9a', '#ff3a8a', ['AFTER', 'HOURS'], 'LATE KITCHEN  ·  LIVE DJ', '#9a6cff', 'city'),
  ]);
  const n = HOLO.art.length, geo = new THREE.PlaneGeometry(1, 1);
  HOLO.plane = geo;
  HOLO.steel = new THREE.MeshStandardMaterial({ color: C(0x14161c), roughness: 0.4, metalness: 0.85 });
  for (let i = 0; i < 10; i++) {
    const tint = new THREE.Color(HOLO_TINTS[i % HOLO_TINTS.length]), phase = (i * 0.37) % 1 + i % 2;
    const shared = { uTime: HOLO.time, uPower: HOLO.power, uTint: { value: tint.convertSRGBToLinear() }, uPhase: { value: phase } };
    const screen = new THREE.ShaderMaterial({ vertexShader: BB_VS, fragmentShader: BB_FS, uniforms: Object.assign({ uA: { value: HOLO.art[(i * 3 + 10) % n] }, uB: { value: HOLO.art[(i * 7 + 1) % n] }, uFog: HOLO.fogColor, uFogD: HOLO.fogDensity }, shared) });
    HOLO.mats.push({ screen, shared, tint });
  }
  return HOLO;
}

function holoBoard(scene, s, lat, w, y, k) {
  const H = holoMaterials(), m = H.mats[k % H.mats.length], q = posAt(s, lat), side = Math.sign(lat), h = w / 2, g = new THREE.Group();
  g.position.set(q.x, 0, q.z); g.rotation.y = Math.atan2(-q.tx - side * -q.tz * 0.5, -q.tz - side * q.tx * 0.5); // faces the oncoming driver
  const part = (geo, mat, sx, sy, sz, px, py, pz) => { const o = new THREE.Mesh(geo, mat); o.scale.set(sx, sy, sz); o.position.set(px, py, pz); g.add(o); return o; };
  const box = holoBoard.box || (holoBoard.box = new THREE.BoxGeometry(1, 1, 1));
  part(box, H.steel, 0.3, y, 0.3, 0, y / 2, -0.35);
  part(box, H.steel, w + 0.24, h + 0.24, 0.3, 0, y + h / 2, -0.17);
  part(H.plane, m.screen, w, h, 1, 0, y + h / 2, 0.01);
  const size = new THREE.Vector2(w + 5, h + 5);
  const halo = new THREE.ShaderMaterial({ vertexShader: BB_VS, fragmentShader: BB_HALO_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: Object.assign({ uHalf: { value: new THREE.Vector2(w / 2, h / 2) }, uSize: { value: size } }, m.shared) });
  part(H.plane, halo, size.x, size.y, 1, 0, y + h / 2, 0.06);
  const spill = part(H.plane, H.spill[k % HOLO_TINTS.length], w * 1.5, 7, 1, 0, 0.19, 2.2); spill.rotation.x = -Math.PI / 2;
  scene.add(g); PLACES.groups.push({ g, x: q.x, z: q.z });
  colliderAdd({ kind: 'circle', x: q.x, z: q.z, r: 0.3 });
  (HOLO.boards || (HOLO.boards = [])).push({ x: q.x, z: q.z, tint: m.tint });
}

buildBillboards = function (scene) {
  const H = holoMaterials(), r = localRand(8086);
  const soft = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 63); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#555'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { repeat: false });
  H.spill = HOLO_TINTS.map(hex => new THREE.MeshBasicMaterial({ map: soft, color: C(hex), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }));
  let k = 0;
  const nyc = W.map.city === 'nyc';
  for (let s = 55; s < W.L - 40;) {
    const f = s / W.L, square = nyc && (f < 0.13 || (f > 0.29 && f < 0.36));
    for (const side of square ? [-1, 1] : [k % 2 ? 1 : -1]) {
      if (goldenGate(s, 20) || placeClear(s, side, 8)) continue;
      const big = square || r() < 0.22, w = big ? 11 + r() * 3 : 7.2 + r() * 1.6;
      holoBoard(scene, s, side * (WALK - (big ? 0.4 : 1.1)), w, big ? 8 + r() * 6 : 5 + r() * 1.8, k++);
    }
    s += square ? 34 : 58 + r() * 36;
  }
};

updateBillboards = function (dt) {
  HOLO.time.value += dt;
  const night = W.tod ? W.tod.night : 1;
  HOLO.power.value = 0.55 + 0.45 * sstep(0.1, 0.8, night);
  if (W.scene && W.scene.fog) { HOLO.fogColor.value.copy(W.scene.fog.color); HOLO.fogDensity.value = W.scene.fog.density; }
  if (HOLO.spill) for (const m of HOLO.spill) m.opacity = 0.06 + 0.46 * night;
};
