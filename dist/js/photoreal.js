'use strict';
// ---------- photographs: a real sky overhead and real facades on the far city (assets: photo-world.js) ----------
// Loads after weather.js (sky) and skyline.js (FAR_U). Everything keeps its drawn look until the images arrive.

// hour: [photograph, brightness, colour kept from the hour's own palette, share of the photograph, how much of that colour is the sun's]
const SKY_PICS = {
  Morning: ['day', 1.0, 0.3, 0.92], Midday: ['day', 1.0, 0.0, 0.95], Sunset: ['sunset', 0.95, 0.2, 0.92], Night: ['night', 0.16, 0.7, 0.8],
  Downpour: ['grey', 0.34, 0.65, 0.85], Dawn: ['sunset', 0.9, 0.35, 0.9], 'Golden Hour': ['day', 1.15, 0.5, 0.95, 0.75], 'Blue Hour': ['sunset', 0.28, 0.65, 0.85],
  Overcast: ['grey', 0.9, 0.0, 0.95], Fog: ['grey', 0.95, 0.25, 0.55], 'Neon Night': ['night', 0.2, 0.8, 0.75], 'Neon Sunset': ['sunset', 0.75, 0.4, 0.85],
  'Rio Dusk': ['sunset', 0.7, 0.3, 0.9], 'Tokyo Rain': ['grey', 0.16, 0.85, 0.8], 'New York Night': ['sunset', 0.22, 0.5, 0.88], 'Bay Fog': ['sunset', 0.9, 0.5, 0.75],
  'Miami Twilight': ['sunset', 0.7, 0.4, 0.85], 'Skyway Blue': ['dusk', 0.3, 0.6, 0.8],
};

const PHOTO_SKY = { uPicA: { value: null }, uPicB: { value: null }, uOffA: { value: 0 }, uOffB: { value: 0 }, uFade: { value: 1 },
  uPic: { value: 0 }, uGain: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintK: { value: 0 } };
const PHONE = window.matchMedia('(pointer: coarse)').matches; // half-size pictures there, to stay inside its memory

function loadPhoto(uri, done) {
  const img = new Image();
  img.onload = () => {
    let src = img;
    if (PHONE) { src = document.createElement('canvas'); src.width = img.width / 2; src.height = img.height / 2; src.getContext('2d').drawImage(img, 0, 0, src.width, src.height); }
    const t = new THREE.Texture(src); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; done(t);
  };
  img.src = uri;
}

// ---- far city ----
for (let i = 0; i < 4; i++) { FAR_U['uC' + i] = { value: null }; FAR_U['uN' + i] = { value: null }; }
FAR_U.uPhoto = { value: 0 };
function loadFacades() {
  let left = 8;
  PHOTO_WORLD.facades.forEach((f, i) => ['map', 'night'].forEach(slot => loadPhoto(f[slot], t => {
    t.anisotropy = 8; FAR_U[(slot === 'map' ? 'uC' : 'uN') + i].value = t;
    if (--left === 0) FAR_U.uPhoto.value = 1;
  })));
}

// ---- sky ----
const SKY_LOADED = {}; // key: texture, or null while it decodes. Only the pictures on screen are kept.
let skyPick = null, skyShown = null, skyFrom = null, skyStart = 0, skySettled = true;
const skyMix = new THREE.Color();
const photosHere = () => typeof PHOTO_WORLD !== 'undefined';
function needSky(key) {
  if (!photosHere() || key in SKY_LOADED) return;
  SKY_LOADED[key] = null;
  loadPhoto(PHOTO_WORLD.skies[key].map, t => {
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapT = THREE.ClampToEdgeWrapping;
    SKY_LOADED[key] = t;
  });
}
// runs as the sky is drawn: swap in the hour's picture once it has decoded, then fade picture and grade together
function tickSky() {
  if (!skyPick || !photosHere()) return;
  const [key, gain, tintK, share, warm = 0] = skyPick;
  needSky(key);
  const now = performance.now();
  if (skyShown !== skyPick && SKY_LOADED[key]) {
    const k = PHOTO_SKY.uFade.value;
    skyFrom = skyShown ? { gain: PHOTO_SKY.g, tintK: PHOTO_SKY.uTintK.value, share: PHOTO_SKY.uPic.value, warm: PHOTO_SKY.w } : null;
    if (PHOTO_SKY.b !== key) {
      const from = !PHOTO_SKY.b ? key : k < 0.5 ? PHOTO_SKY.a : PHOTO_SKY.b;
      PHOTO_SKY.a = from; PHOTO_SKY.b = key;
      PHOTO_SKY.uPicA.value = SKY_LOADED[from] || SKY_LOADED[key]; PHOTO_SKY.uPicB.value = SKY_LOADED[key];
    } else { PHOTO_SKY.a = key; PHOTO_SKY.uPicA.value = SKY_LOADED[key]; }
    skyShown = skyPick; skyStart = skyFrom ? now : now - 2200; skySettled = false;
  }
  if (!skyShown) return;
  const k = Math.min(1, (now - skyStart) / 2200), to = skyShown, mix = (a, b) => (skyFrom ? lerp(a, b, k) : b);
  PHOTO_SKY.uFade.value = k;
  PHOTO_SKY.g = mix(skyFrom && skyFrom.gain, to[1]); PHOTO_SKY.w = mix(skyFrom && skyFrom.warm, to[4] || 0);
  PHOTO_SKY.uTintK.value = mix(skyFrom && skyFrom.tintK, to[2]); PHOTO_SKY.uPic.value = mix(skyFrom && skyFrom.share, to[3]);
  const m = skyMix.copy(W.tod.mid).lerp(W.tod.sun, PHOTO_SKY.w), lum = Math.max(0.004, m.r * 0.2126 + m.g * 0.7152 + m.b * 0.0722);
  PHOTO_SKY.uTint.value.setRGB(m.r / lum, m.g / lum, m.b / lum);
  // the renderer multiplies by exposure / 0.6 before the filmic curve, so undo that for the photograph
  PHOTO_SKY.uGain.value = PHOTO_SKY.g * 0.66 / W.tod.exp;
  // turn each photograph so its sun stands where the light comes from
  const az = Math.atan2(W.sunDir.z, W.sunDir.x) / TAU;
  PHOTO_SKY.uOffA.value = PHOTO_WORLD.skies[PHOTO_SKY.a].sun - az; PHOTO_SKY.uOffB.value = PHOTO_WORLD.skies[PHOTO_SKY.b].sun - az;
  if (k === 1 && !skySettled) {
    skySettled = true; PHOTO_SKY.a = PHOTO_SKY.b; PHOTO_SKY.uPicA.value = PHOTO_SKY.uPicB.value; PHOTO_SKY.uOffA.value = PHOTO_SKY.uOffB.value;
    for (const old in SKY_LOADED) if (old !== PHOTO_SKY.b && SKY_LOADED[old]) { SKY_LOADED[old].dispose(); delete SKY_LOADED[old]; }
    setTimeout(() => { if (W.envRT) regenEnv(); }, 0); // reflections pick up the new sky, outside this draw
  }
}

// the pictures are 3 MB, so they are fetched after the game has started
{
  const s = document.createElement('script'); s.src = 'js/photo-world.js';
  s.onload = () => { loadFacades(); if (skyPick) needSky(skyPick[0]); };
  document.head.appendChild(s);
}

const PHOTO_SKY_GLSL = `uniform sampler2D uPicA, uPicB; uniform float uOffA, uOffB, uFade, uPic, uGain, uTintK; uniform vec3 uTint;
vec3 skyPhoto(sampler2D s, float off, vec3 d){
  vec2 uv=vec2(fract(atan(d.z,d.x)/6.2831853+off), 1.0-(0.5-asin(clamp(d.y,-0.05,1.0))/3.14159265)/0.53);
  return pow(texture2D(s,uv).rgb, vec3(2.2));
}
`;
const PHOTO_SKY_MIX = `if(uPic>0.0){
    vec3 p=mix(skyPhoto(uPicA,uOffA,d), skyPhoto(uPicB,uOffB,d), uFade);
    float pl=dot(p,vec3(0.2126,0.7152,0.0722));
    p=mix(p, pl*uTint, uTintK)*(1.0+1.6*smoothstep(0.7,1.0,pl))*uGain; // bright cloud edges and the sun still bloom
    p+=uSun*pow(sd,40.0)*0.12;
    c=mix(c,p,uPic);
    c+=vec3(0.7,0.76,1.0)*uFlash*0.25;
  }
  // haze band`;

buildSky = (base => function (scene) {
  base(scene);
  const m = W.sky.mat;
  Object.assign(m.uniforms, PHOTO_SKY);
  W.sky.mesh.onBeforeRender = tickSky;
  m.fragmentShader = m.fragmentShader.replace('void main(){', PHOTO_SKY_GLSL + 'void main(){').replace('// haze band', PHOTO_SKY_MIX);
})(buildSky);

applyTod = (base => function () {
  base();
  const hour = TODS[W.todIdx];
  skyPick = (hour && SKY_PICS[hour.name]) || skyPick;
  if (skyPick) needSky(skyPick[0]);
})(applyTod);
