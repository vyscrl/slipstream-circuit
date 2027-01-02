'use strict';
// ---------- photographs: a real sky overhead and real facades on the far city (assets: photo-world.js) ----------
// Loads after weather.js (sky) and skyline.js (FAR_U). Everything keeps its drawn look until the images arrive.

// LIGHT LOOKS. Every hour in TODS (world.js) gets a sky photograph and a handful of light levels here, by name.
// Another file can light its own hour without touching this one: put the same keys in a `look` object on its TODS row,
// for example { name: 'New York Night', ..., look: { sky: 'evening', level: 0.012, glow: '#ff9a5a', glowI: 0.05 } }.
// A row with no look and no entry here gets the plain night or day one.
//   sky    picture in js/skies/ (SKY_META lists them)
//   level  average brightness of that sky, in the same units as sunI. About 0.9 by day, 0.3 at dusk, 0.01-0.03 at night
//   tint, tintK   colour the picture is pulled towards, and how far (0 leaves the photograph alone)
//   glow, glowI   light the city throws up at the bottom of the sky, and how strong
//   stars  0-1
//   moon   most the directional light may reach at night (0.24); sunLimit can cap a mixed twilight
//   hemi   optional sky fill color for a photographed look
//   fill   multiplies the hemisphere light (the row's hemiI); env multiplies the lit street in reflections after dark
//   bloom  multiplies the bloom; lamps multiplies the lamp pools and shop light drawn on the road and pavement
// LIGHT holds live multipliers on top of all that, for a map or an event: set LIGHT.ambient = 0.6 at any time.
const LIGHT = { ambient: 1, sky: 1, sun: 1, bloom: 1, lamps: 1, exposure: 1 };
const LOOKS = {
  Morning: { sky: 'morning', level: 0.8 }, Midday: { sky: 'day', level: 0.85 }, Overcast: { sky: 'overcast', level: 0.8 },
  'Golden Hour': { sky: 'golden', level: 0.6, fill: 1.10 }, Fog: { sky: 'white', level: 0.75 },
  Dawn: { sky: 'miami', level: 0.55, tint: '#ffc8b0', tintK: 0.15, glow: '#ffb48a', glowI: 0.06 }, Sunset: { sky: 'desert', level: 0.42, tint: '#ffb080', tintK: 0.24, fill: 1.15 },
  'Rio Dusk': { sky: 'rio', level: 0.3, tint: '#ffb890', tintK: 0.1, glow: '#ff9a5a', glowI: 0.05 },
  'Bay Fog': { sky: 'bay', level: 0.5, tint: '#ffd8b8', tintK: 0.1 }, 'Neon Sunset': { sky: 'neonset', level: 0.3, tint: '#ff9c78', tintK: 0.3 },
  Night: { sky: 'night', level: 0.016, tint: '#8ea6e0', tintK: 0.6, glow: '#ffa66a', glowI: 0.05, stars: 1 },
  Downpour: { sky: 'rain', level: 0.05, tint: '#8fb0ba', tintK: 0.5, glow: '#d8a468', glowI: 0.09 },
  'Blue Hour': { sky: 'dusk', level: 0.07, tint: '#7f9cf0', tintK: 0.45, glow: '#ffb080', glowI: 0.06, stars: 0.35 },
  'Skyway Blue': { sky: 'dusk', level: 0.04, tint: '#7f9cf0', tintK: 0.5, glow: '#c08cff', glowI: 0.05, stars: 0.5 },
  'Neon Night': { sky: 'rain', level: 0.016, tint: '#9c9ce0', tintK: 0.5, glow: '#ff9a84', glowI: 0.07 },
  'Tokyo Rain': { sky: 'rain', level: 0.022, tint: '#94a4dc', tintK: 0.55, glow: '#ff7cb4', glowI: 0.14 },
  'Harbour Rain': { sky: 'rain', level: 0.02, tint: '#64c8d8', tintK: 0.58, glow: '#40e8d0', glowI: 0.14 },
  'London Drizzle': { sky: 'evening', level: 0.024, tint: '#8c9ec4', tintK: 0.62, glow: '#ffb478', glowI: 0.1, stars: 0.1 },
  'New York Night': { sky: 'dusk', level: 0.028, tint: '#7a9cf4', tintK: 0.48, glow: '#ff9e5c', glowI: 0.155, fill: 0.82, stars: 0.55 },
  'Miami Twilight': { sky: 'miami', level: 0.072, tint: '#9a54ec', tintK: 0.62, glow: '#ff6ca0', glowI: 0.24, fill: 0.88, stars: 0.24 },
  'Passo Sera': { sky: 'golden', level: 0.52, tint: '#ffd69a', tintK: 0.18, glow: '#ffb864', glowI: 0.12, fill: 1.16, env: 1.18, bloom: 0.92, lamps: 0.5 },
  'Miami Evening': { sky: 'miami', level: 0.052, tint: '#8e85cc', tintK: 0.42, glow: '#ed769f', glowI: 0.135, stars: 0.25, sunLimit: 0.48, hemi: '#939ed8', fill: 0.88 },
  'Miami Night': { sky: 'miami', level: 0.048, tint: '#904ce8', tintK: 0.72, glow: '#ff4c9c', glowI: 0.2, stars: 0.4 },
};
// where each picture's sun stands (share of its width, and height), its horizon and mid-sky colours against a mean of 1,
// and how bright its sun is. Printed by tools/bake-skies.py.
const SKY_META = {
  day: { sun: 0.594, el: 0.75, hor: [0.967, 1.048, 1.286], mid: [0.591, 0.756, 1.257], peak: 11902 },
  morning: { sun: 0.599, el: 0.63, hor: [0.968, 1.038, 1.095], mid: [1.070, 1.176, 1.355], peak: 5610 },
  golden: { sun: 0.637, el: 0.14, hor: [2.147, 2.610, 2.746], mid: [1.021, 1.136, 1.427], peak: 14478 },
  dawn: { sun: 0.513, el: 0.60, hor: [0.417, 0.462, 0.552], mid: [1.060, 1.091, 1.214], peak: 5 },
  desert: { sun: 0.637, el: 0.10, hor: [1.575, 1.529, 1.487], mid: [0.998, 1.158, 1.619], peak: 935 },
  rio: { sun: 0.610, el: 0.14, hor: [1.236, 1.133, 1.026], mid: [1.017, 1.285, 1.688], peak: 10 },
  miami: { sun: 0.605, el: 0.04, hor: [1.531, 1.362, 1.246], mid: [0.986, 0.967, 1.377], peak: 21 },
  bay: { sun: 0.599, el: 0.10, hor: [1.589, 1.461, 1.121], mid: [1.181, 1.220, 1.263], peak: 190 },
  evening: { sun: 0.610, el: 0.30, hor: [0.994, 1.089, 1.056], mid: [1.002, 1.218, 1.411], peak: 10 },
  neonset: { sun: 0.599, el: 0.14, hor: [1.577, 1.598, 1.199], mid: [0.796, 1.189, 1.477], peak: 178 },
  night: { sun: 0.637, el: 0.24, hor: [1.951, 2.393, 2.802], mid: [1.005, 1.142, 1.551], peak: 18617 },
  dusk: { sun: 0.605, el: 0.20, hor: [1.144, 0.767, 0.868], mid: [1.232, 1.116, 1.614], peak: 5 },
  rain: { sun: 0.599, el: 0.63, hor: [0.975, 0.981, 1.017], mid: [0.955, 1.054, 1.208], peak: 10 },
  overcast: { sun: 0.470, el: 0.57, hor: [0.528, 0.497, 0.467], mid: [0.931, 0.922, 0.924], peak: 3 },
  grey: { sun: 0.583, el: 0.40, hor: [0.556, 0.596, 0.672], mid: [1.030, 1.095, 1.253], peak: 4 },
  white: { sun: 0.255, el: 0.88, hor: [0.565, 0.566, 0.607], mid: [0.870, 0.891, 1.010], peak: 1 },
};
const lumOf = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
// the hour's row with its look worked in: haze, far city, sea and glass all take the photograph's own colours
todCopy = (base => function (t) {
  const c = base(t); if (t.look === null) return c;
  const look = Object.assign({ tint: '#ffffff', tintK: 0, glow: '#ffa66a', glowI: 0, stars: 0, fill: lerp(1, 0.62, t.night), env: 1, bloom: 1, lamps: 1 },
    LOOKS[t.name] || LOOKS[t.night > 0.6 ? 'Night' : 'Midday'], t.look), m = SKY_META[look.sky];
  c.look = null; c.sky = look.sky; c.level = look.level; c.tint = C(look.tint); c.tintK = look.tintK; c.stars = look.stars;
  c.tint.multiplyScalar(1 / Math.max(0.01, lumOf(c.tint)));
  c.glow = C(look.glow).multiplyScalar(look.glowI); c.fill = look.fill; c.env = look.env; c.bloom = look.bloom; c.lamps = look.lamps;
  const shade = (rgb, k) => { const q = new THREE.Color(rgb[0], rgb[1], rgb[2]), l = lumOf(q); return q.lerp(c.tint.clone().multiplyScalar(l), c.tintK).multiplyScalar(c.level * k); };
  c.mid = shade(m.mid, 1); c.top = shade(m.mid, 0.8); c.hor = shade(m.hor, Math.min(1, 1.5 / lumOf({ r: m.hor[0], g: m.hor[1], b: m.hor[2] })));
  // after dark the sun's place is taken by the moon: cool, and never strong enough to compete with the lamps
  const dark = sstep(0.55, 0.85, t.night); c.sunI = lerp(c.sunI, Math.min(c.sunI, look.moon || 0.24), dark); c.sun.lerp(C('#a9bcf0'), dark * 0.75);
  if (look.sunLimit !== undefined) c.sunI = Math.min(c.sunI, look.sunLimit);
  if (look.hemi) c.hemiS = C(look.hemi);
  c.fog = c.hor.clone().add(c.glow.clone().multiplyScalar(0.22));
  return c;
})(todCopy);

const PHOTO_SKY = { uPicA: { value: null }, uPicB: { value: null }, uOffA: { value: 0 }, uOffB: { value: 0 }, uFade: { value: 1 },
  uPic: { value: 0 }, uGain: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintK: { value: 0 }, uGlow: { value: new THREE.Color(0, 0, 0) },
  uStars: { value: 0 }, uDisc: { value: 1 }, uEnv: { value: 0 } };
const PHONE = window.matchMedia('(pointer: coarse)').matches; // half-size pictures there, to stay inside its memory

function loadPhoto(uri, done, failed) {
  const img = new Image();
  if (failed) img.onerror = failed;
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
    t.anisotropy = 16; FAR_U[(slot === 'map' ? 'uC' : 'uN') + i].value = t;
    if (--left === 0) FAR_U.uPhoto.value = 1;
  })));
}

// ---- sky ----
const SKY_LOADED = {}; // key: texture, or null while it decodes. Only the pictures on screen are kept.
let skyShown = null, skyStart = 0, skySettled = true;
const PHOTO_SKIES = {}; // filled by js/skies/*.js, which work from file:// as well
const SKY_RETRY = {};
function needSky(key) {
  if (key in SKY_LOADED || performance.now() < (SKY_RETRY[key] || 0)) return;
  SKY_LOADED[key] = null;
  const failed = () => {
    delete SKY_LOADED[key];
    delete PHOTO_SKIES[key];
    SKY_RETRY[key] = performance.now() + 3000;
  };
  const decode = () => {
    const picture = PHOTO_SKIES[key];
    if (!picture?.map) return failed();
    loadPhoto(picture.map, t => {
      t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapT = THREE.ClampToEdgeWrapping;
      SKY_LOADED[key] = t;
      delete SKY_RETRY[key];
    }, failed);
  };
  if (PHOTO_SKIES[key]) return decode();
  const script = document.createElement('script');
  script.src = 'js/skies/' + key + '.js';
  script.onload = () => { script.remove(); decode(); };
  script.onerror = () => { script.remove(); failed(); };
  document.head.appendChild(script);
}
// runs as the sky is drawn: swap in the hour's picture once it has decoded, and fade to it
function tickSky() {
  const key = W.tod.sky, P = PHOTO_SKY, t = W.tod, now = performance.now();
  if (!key) return;
  needSky(key);
  if (skyShown !== key && SKY_LOADED[key]) {
    P.a = skyShown && SKY_LOADED[skyShown] ? skyShown : key; P.b = key;
    P.uPicA.value = SKY_LOADED[P.a]; P.uPicB.value = SKY_LOADED[key]; P.uPic.value = 1;
    skyStart = skyShown ? now : now - 2200; skyShown = key; skySettled = false;
  }
  P.uGain.value = t.level * LIGHT.sky; P.uTint.value.copy(t.tint); P.uTintK.value = t.tintK; P.uGlow.value.copy(t.glow); P.uStars.value = t.stars;
  if (!skyShown) return;
  const k = P.uFade.value = Math.min(1, (now - skyStart) / 2200);
  // turn each photograph so its sun stands where the light comes from
  const az = Math.atan2(W.sunDir.z, W.sunDir.x) / TAU;
  P.uOffA.value = SKY_META[P.a].sun - az; P.uOffB.value = SKY_META[P.b].sun - az;
  P.uDisc.value = SKY_META[P.b].peak > 100 ? 1 : 0;
  if (k === 1 && !skySettled) {
    skySettled = true; P.a = P.b; P.uPicA.value = P.uPicB.value; P.uOffA.value = P.uOffB.value;
    for (const old in SKY_LOADED) if (old !== P.b && SKY_LOADED[old]) { SKY_LOADED[old].dispose(); delete SKY_LOADED[old]; }
    setTimeout(() => { if (W.envRT) regenEnv(); }, 0); // reflections pick up the new sky, outside this draw
  }
}

// the facades are 1.7 MB, so they are fetched after the game has started
{
  const s = document.createElement('script'); s.src = 'js/photo-world.js';
  s.onload = loadFacades;
  document.head.appendChild(s);
}

const SKY_PHOTO_SAMPLE = `vec3 skyPhoto(sampler2D s, float off, vec3 d){
  vec2 uv=vec2(fract(atan(d.z,d.x)/6.2831853+off), 1.0-(0.5-asin(clamp(d.y,-0.05,1.0))/3.14159265)/0.53);
  vec3 e=pow(texture2D(s,uv).rgb, vec3(2.2)); return 4.0*e/max(1.0-e, vec3(0.065)); // bake-skies.py squeezed it with x/(x+4)
}`;

const SKY_PHOTO_FS = `varying vec3 vP; uniform vec3 uTop,uMid,uHor,uSun,uSunDir,uTint,uGlow; uniform float uNight,uTime,uFlash,uOffA,uOffB,uFade,uPic,uGain,uTintK,uStars,uDisc,uEnv;
uniform sampler2D uPicA,uPicB,uNoise;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
${SKY_PHOTO_SAMPLE}
void main(){
  vec3 d=normalize(vP); float h=d.y, sd=max(dot(d,uSunDir),0.0);
  vec3 c=mix(uHor,uMid,smoothstep(0.0,0.26,h)); c=mix(c,uTop,smoothstep(0.18,0.8,h));
  float cloud=0.5;
  if(uPic>0.0){
    // the clouds slide slowly past; the air round the sun stays put, so the light never leaves its source
    float turn=0.1*sin(uTime*0.0035)*(1.0-smoothstep(0.86,0.985,sd)); vec3 q=vec3(d.x*cos(turn)-d.z*sin(turn), d.y, d.x*sin(turn)+d.z*cos(turn));
    vec3 p=mix(skyPhoto(uPicA,uOffA,q), skyPhoto(uPicB,uOffB,q), uFade);
    cloud=dot(p,vec3(0.2126,0.7152,0.0722));
    c=mix(p, cloud*uTint, uTintK)*uGain;
  }
  if(uEnv<0.5){
    // sun, or a cratered moon with soft atmospheric corona once it is dark
    float moon=smoothstep(0.7,0.95,uNight), disc=smoothstep(mix(0.99988,0.99982,moon),mix(0.99994,0.99986,moon),sd);
    vec3 side=normalize(cross(uSunDir,vec3(0.0,1.0,0.0))); vec2 face=vec2(dot(d,side),dot(d,cross(side,uSunDir)))*55.0;
    float sea=texture2D(uNoise,face*0.11+0.3).r;
    c+=mix(uSun*24.0*uDisc*disc, vec3(0.95,0.97,1.0)*disc*(0.35+1.3*smoothstep(0.3,0.62,sea))*uStars, moon);
    c+=mix(uSun*0.5*uDisc*(pow(sd,900.0)*1.5+pow(sd,60.0)*0.12), vec3(0.45,0.56,0.82)*uStars*(pow(sd,2400.0)*0.22+pow(sd,280.0)*0.048+pow(sd,48.0)*0.014*(1.0-smoothstep(0.6,1.6,cloud))), moon);
    if(h>0.03 && uStars>0.0){ // pinpoint stars with subtle color-temp tint, hidden by bright clouds
      vec2 sg=d.xz/(h+0.4)*210.0; vec2 sc=floor(sg); float sr=h21(sc), big=h21(sc+7.0), temp=h21(sc+19.0);
      vec3 scol=mix(vec3(1.0,0.88,0.74),vec3(0.76,0.88,1.0),temp);
      float star=step(0.990,sr)*smoothstep(0.28,0.0,length(fract(sg)-0.5))*(0.25+1.25*big*big*big)*(0.78+0.22*sin(uTime*2.3+sr*90.0));
      c+=scol*star*uStars*smoothstep(0.05,0.38,h)*(1.0-smoothstep(0.45,1.4,cloud))*0.62;
    }
  } else c=min(c,vec3(uGain*7.0+0.02)); // the sun itself is the directional light
  float up=max(h,0.0);
  // Subtle zenith Rayleigh richness at dusk/night without shifting horizon fog seam
  float zenith=smoothstep(0.18,0.88,up);
  c=mix(c, c*mix(vec3(1.0),vec3(0.86,0.92,1.12),uNight*0.42), zenith);
  // Long paths through humid air lose cloud contrast. The warm forward lobe stays close to the sun.
  float horizon = exp(-up * mix(15.0, 23.0, uNight));
  float forward = pow(max(sd, 0.0), 5.0) * (1.0 - uNight);
  vec3 haze = uHor + uSun * (0.014 * forward);
  c = mix(c, haze, horizon * mix(0.78, 0.54, uNight));
  // Cloud undersides catch warm city bounce; thinner sky above keeps darker blue-hour contrast
  float cMask=smoothstep(0.12,0.85,cloud);
  c+=uGlow*(exp(-up*9.0)*0.6+exp(-up*2.6)*0.4)*(0.44+0.56*mix(0.35,min(cloud,2.0),cMask));
  c+=vec3(0.5,0.55,0.75)*uFlash*(0.25+0.5*cloud);
  if(h<0.0) c=mix(uHor,uHor*0.35,smoothstep(0.0,0.3,-h));
  // Triangular-like dither removes subtle 8-bit sky gradient banding
  c+=(h21(gl_FragCoord.xy)+h21(gl_FragCoord.xy+17.13)-1.0)*(0.0022+max(c.r,max(c.g,c.b))*0.012);
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

buildSky = (base => function (scene) {
  base(scene);
  const m = W.sky.mat;
  Object.assign(m.uniforms, PHOTO_SKY, { uNoise: { value: cloudNoise() }, uFlash: SKYFX.flash });
  m.fragmentShader = SKY_PHOTO_FS;
  W.sky.mesh.onBeforeRender = tickSky;
})(buildSky);

// ---- what shiny things see, and what fills the shade: the sky above, two rows of buildings and the ground ----
const STREET_ENV = { scene: null, u: { uWall: { value: new THREE.Color() }, uFloor: { value: new THREE.Color() }, uLampA: { value: new THREE.Color() }, uLampB: { value: new THREE.Color() } } };
function streetEnv() {
  const E = STREET_ENV, t = W.tod;
  if (!E.scene) {
    E.scene = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), W.sky.mat);
    dome.onBeforeRender = () => { PHOTO_SKY.uEnv.value = 1; W.sky.mat.uniformsNeedUpdate = true; }; dome.onAfterRender = () => { PHOTO_SKY.uEnv.value = 0; };
    const street = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: E.u, vertexShader: SKY_VS,
      fragmentShader: `varying vec3 vP; uniform vec3 uWall,uFloor,uLampA,uLampB;
      float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      void main(){ vec3 d=normalize(vP); float a=atan(d.z,d.x)*3.1831+10.0, b=floor(a*1.7);
        float roof=0.16+0.3*h21(vec2(b,3.0)); if(d.y>roof) discard;
        vec3 c=uWall*(0.55+0.9*h21(vec2(b,7.0)))*(0.6+0.4*smoothstep(0.0,0.3,d.y));
        vec2 w=vec2(a*6.0,d.y*42.0); float on=step(0.72,h21(floor(w)))*step(0.2,fract(w.x))*step(0.3,fract(w.y));
        vec3 lit=mix(uLampA,uLampB,step(0.6,h21(floor(w)+9.0))); c+=lit*on*0.5;
        float shop=smoothstep(-0.02,0.0,d.y)*(1.0-smoothstep(0.045,0.06,d.y)); c+=lit*shop*(0.4+1.6*h21(vec2(floor(a*3.0),1.0)));
        if(d.y<0.0) c=uFloor+uLampA*0.05;
        gl_FragColor=vec4(c,1.0);
        #include <encodings_fragment>
      }` }));
    E.scene.add(dome, street);
  }
  // sunlit and shaded fronts mix; the floor is the road
  const sun = t.sun.clone().multiplyScalar(t.sunI * LIGHT.sun), sky = t.mid.clone().lerp(t.hor, 0.4);
  E.u.uWall.value.copy(sun).multiplyScalar(0.1).add(sky.clone().multiplyScalar(0.2));
  E.u.uFloor.value.copy(sun).multiplyScalar(0.05).add(sky.clone().multiplyScalar(0.06));
  const N = typeof CY !== 'undefined' && CY.neon, night = sstep(0.15, 0.9, t.night) * t.env, lamp = (out, m, base, k) => { out.copy(base); if (m) { const c = m.color, p = Math.max(c.r, c.g, c.b, 1e-3); out.lerp(new THREE.Color(c.r / p, c.g / p, c.b / p), 0.35); } out.multiplyScalar(k * night); };
  lamp(E.u.uLampA.value, N && N.a[0], C('#ffb878'), 0.5); lamp(E.u.uLampB.value, N && N.b[0], C('#cfe0ff'), 0.42);
  tickSky();
  return E.scene;
}

applyTod = (base => function () {
  base();
  const t = W.tod, k = t.fill * LIGHT.ambient;
  if (t.sky) needSky(t.sky);
  // by day the sun does more of the work and the sky fill less, so a lit face and a shaded one read apart
  const day = 1 - sstep(0.1, 0.6, t.night);
  const clear = sstep(0.25, 1.15, t.sunI);
  const direct = (0.06 + 0.16 * clear) * day;
  const fill = 1 + (0.04 - 0.20 * clear) * day;
  W.sun.intensity = t.sunI * LIGHT.sun * (1 + direct); W.hemi.intensity = W.hemiBase = t.hemiI * k * fill; W.renderer.toneMappingExposure = t.exp * LIGHT.exposure;
  if (W.sunFar) { // light off the street (grounding.js): shops and lamps after dark, the sunlit ground by day
    const lamp = t.lamp * (t.lamps === undefined ? 1 : t.lamps) * LIGHT.lamps, spill = C('#ffa866');
    if (t.glow) { const p = Math.max(t.glow.r, t.glow.g, t.glow.b); if (p > 1e-4) spill.lerp(t.glow.clone().multiplyScalar(1 / p), 0.45); }
    W.sunFar.color.copy(spill).multiplyScalar(1.45 * lamp).add(C('#ffe2bc').multiply(t.sun).multiplyScalar(t.sunI * 0.075 * day * LIGHT.sun));
  }
  if (W.poolMat) W.poolMat.opacity *= 0.6;
})(applyTod);

// lamps are off by day: their real lights follow the same switch as the pools drawn on the road, and so does the
// light that rides with the camera, which would otherwise wash the night out round the car
updateCanyon = (base => function (dt, view, ps) {
  base(dt, view, ps);
  const t = W.tod, k = t.lamp * (t.lamps === undefined ? 1 : t.lamps) * LIGHT.lamps;
  for (const p of CY.lights) p.intensity = 0.95 * k;
  CY.key.intensity *= 0.3 * t.night;
  CY.spill.material.color.setScalar(0.12 + 0.5 * t.night); // brake light on the road shows in the dark, not in the sun
})(updateCanyon);
