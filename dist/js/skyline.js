'use strict';
// ---------- the far city and the hills behind it: five instanced solids and one ridge mesh ----------
const FAR_U = { uHor: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uNight: { value: 0 }, uHaze: { value: 0.0006 },
  uSunI: { value: 2 }, uTime: { value: 0 }, uGlow: { value: new THREE.Color(0.16, 0.09, 0.06) } };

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

// share of glass curtain, art-deco stone, concrete residential and dark corporate towers
const FAR_MIX = { nyc: [.25, .45, .1, .2], tokyo: [.25, .05, .45, .25], hongkong: [.2, .02, .6, .18], dubai: [.7, .1, .05, .15], london: [.35, .4, .1, .15], paris: [.05, .8, .1, .05], miami: [.4, .35, .2, .05], rio: [.2, .2, .55, .05], sf: [.35, .3, .15, .2], sydney: [.5, .2, .15, .15], rain: [.35, .15, .2, .3] };

const FAR_VS = `attribute vec4 info; varying vec3 vW, vN; varying vec4 vInfo; varying vec3 vFace; varying float vSide;
void main(){
  // atan(0,0) on roofs and undersides is NaN on some GPUs
  vSide = abs(normal.x)+abs(normal.z) > 0.01 ? floor(fract(atan(normal.x, normal.z)/6.28318 + 1.001)*20.0 + 0.5) : 0.0;
  mat4 m = modelMatrix*instanceMatrix;
  vec3 size = vec3(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz));
  vec4 w = m*vec4(position,1.0); vW = w.xyz;
  vN = normalize(mat3(m)*(normal/(size*size)));
  vec3 t = normalize(vec3(vN.z, 0.0, -vN.x) + vec3(1e-5, 0.0, 0.0));
  // distance along this face, its height above the tier's base, and the tier's height
  vFace = vec3(dot(w.xz - m[3].xz, t.xz), w.y - m[3].y, size.y);
  vInfo = info;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FAR_FS = `uniform vec3 uHor,uMid,uSun,uSunDir,uCrown,uGlow; uniform float uNight,uHaze,uSunI,uTime,uPhoto,uNyc;
uniform sampler2D uC0,uC1,uC2,uC3,uN0,uN1,uN2,uN3;
varying vec3 vW,vN; varying vec4 vInfo; varying vec3 vFace; varying float vSide;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
// box-filtered pulse train: 1 inside [a,b] of each period, settling to its coverage far away
float pint(float x,float d){return floor(x)*d+min(fract(x),d);}
float pulse(float x,float a,float b,float w){w=max(w,1e-4);return (pint(x+w*0.5-a,b-a)-pint(x-w*0.5-a,b-a))/w;}
void main(){
  vec3 n=normalize(vN), v=normalize(cameraPosition-vW);
  float seed=vInfo.x, style=vInfo.y, kind=vInfo.z, towerH=vInfo.w;
  float landmark=vInfo.z >= 3.0 ? vInfo.z-2.0 : 0.0;
  kind=landmark>0.0 ? 0.0 : kind;
  float nyNight=uNyc*smoothstep(0.45,0.95,uNight);
  float roof=step(0.6,n.y);
  float u=vFace.x, y=vW.y;
  float s2=fract(seed*7.31), s3=fract(seed*13.77), s4=fract(seed*29.3);

  // ---- layered materials ----
  float glassTower=step(style,0.5), deco=step(0.5,style)*step(style,1.5), resi=step(1.5,style)*step(style,2.5), corp=step(2.5,style);
  float BW=glassTower*1.7+deco*2.9+resi*3.3+corp*2.1, FH=glassTower*3.9+deco*3.6+resi*3.1+corp*4.0;
  vec3 wall=glassTower*mix(vec3(0.30,0.33,0.36),vec3(0.55,0.56,0.55),s2)
    + deco*mix(mix(vec3(0.55,0.44,0.31),vec3(0.66,0.60,0.50),s2),vec3(0.36,0.15,0.09),step(0.7,s3))
    + resi*mix(vec3(0.50,0.48,0.44),vec3(0.60,0.46,0.38),s2*s2)
    + corp*mix(vec3(0.075,0.066,0.055),vec3(0.20,0.14,0.08),s2);
  vec3 tintG=mix(mix(vec3(0.45,0.62,0.80),vec3(0.40,0.70,0.66),step(0.55,s3)),vec3(0.85,0.66,0.40),step(0.84,s4));
  tintG=mix(tintG,vec3(0.55,0.58,0.62),resi+deco);

  float cx=u/BW+0.5, cy=y/FH, wx=fwidth(cx), wy=fwidth(cy);
  float gw=glassTower*0.92+deco*0.46+resi*0.72+corp*0.66, gh=glassTower*0.80+deco*0.62+resi*0.60+corp*0.74;
  float px=pulse(cx,0.5-gw*0.5,0.5+gw*0.5,wx), py=pulse(cy,0.5-gh*0.5,0.5+gh*0.5,wy);
  float pane=px*py;
  // structure big enough to read across the city: pier rhythm, mechanical floors, corner columns
  float PB=3.0+floor(s2*3.0);
  float pier=pulse(cx/PB,0.0,0.11+0.07*deco,wx/PB)*(1.0-glassTower*0.65);
  float MF=12.0+floor(s3*9.0);
  float mech=pulse((cy+floor(s4*MF))/MF,0.0,1.4/MF,wy/MF);
  pane*=(1.0-pier)*(1.0-mech);

  vec3 alb=wall;
  alb*=1.0-0.45*mech*(0.6+0.4*pulse(y*1.6,0.0,0.5,fwidth(y*1.6))); // louvred plant floors
  alb*=1.0+0.22*pier;
  alb=mix(alb,alb*1.25,pulse(cy,0.0,0.08,wy)*(deco+resi)); // string courses, slab edges
  alb*=1.0-resi*0.55*pulse(cy,0.10,0.24,wy)*pulse(cx/2.0,0.12,0.88,wx/2.0); // balcony shadow
  // weathering: broad staining and rain streaks
  float fine=clamp(1.0-max(wx,wy)*2.0,0.0,1.0);
  alb*=0.84+0.3*vn(vec2(u*0.06,y*0.028)+seed*50.0);
  alb*=1.0-0.22*smoothstep(0.55,0.85,vn(vec2(u*0.55,y*0.035)+seed*9.0))*(1.0-glassTower);
  alb*=1.0-0.18*(1.0-py)*(1.0-px)*deco*fine;

  // ---- photographed facade: one picture per style, its own lit windows and glass (photo-world.js) ----
  vec4 sw=vec4(glassTower,deco,resi,corp);
  vec2 tile=glassTower*vec2(27.0,39.0)+deco*vec2(18.0,21.0)+resi*vec2(18.0,19.0)+corp*vec2(19.0,22.0); // metres
  vec2 bays=glassTower*vec2(16.0,10.0)+(1.0-glassTower)*vec2(6.0,6.0);
  vec2 puv=vec2(u,y)/tile+floor(vec2(s2,s3)*16.0)/bays;
  vec3 ph=texture2D(uC0,puv).rgb*sw.x+texture2D(uC1,puv).rgb*sw.y+texture2D(uC2,puv).rgb*sw.z+texture2D(uC3,puv).rgb*sw.w;
  vec3 nm=texture2D(uN0,puv).rgb*sw.x+texture2D(uN1,puv).rgb*sw.y+texture2D(uN2,puv).rgb*sw.z+texture2D(uN3,puv).rgb*sw.w;
  ph=pow(ph,vec3(2.2))*mix(vec3(0.85,0.9,1.0),vec3(1.55,1.4,1.2),s2*s2)*(0.85+0.3*s4);
  alb=mix(alb,ph*(0.85+0.3*vn(vec2(u*0.06,y*0.028)+seed*50.0))*(1.0-0.4*mech),uPhoto);
  pane=mix(pane,nm.b*(1.0-mech),uPhoto);

  // ---- light ----
  float day=1.0-uNight*0.92;
  float diff=max(dot(n,uSunDir),0.0)*(1.0+0.5*(1.0-smoothstep(0.1,0.5,uSunDir.y)));
  vec3 sunL=uSun*uSunI*0.42*day;
  vec3 sky=mix(uHor,uMid,0.55);
  vec3 amb=sky*(0.75+0.35*max(n.y,0.0))+vec3(0.035,0.038,0.05)+uGlow*exp(-y/55.0)*uNight*0.55;
  float ao=mix(0.5,1.0,smoothstep(0.0,70.0,y));
  // piers and reveals catch the sun on one edge and shade the other
  vec3 tg=normalize(vec3(n.z,0.0,-n.x)+vec3(1e-5,0.0,0.0));
  float edge=(pulse(cx/PB,0.0,0.05,wx/PB)-pulse(cx/PB,0.06,0.11,wx/PB))*sign(dot(uSunDir,tg))*(1.0-glassTower);
  float lintel=pulse(cy,0.5+gh*0.5-0.14,0.5+gh*0.5,wy)*pane*(1.0-uPhoto);
  edge*=1.0-uPhoto;
  vec3 c=alb*(sunL*max(diff+edge*0.5*step(0.02,diff),0.0)+amb)*ao;

  // ---- glass: sky, the city opposite and the sun, each pane sitting a little differently ----
  vec2 id=floor(vec2(cx,cy))+vec2(floor(vSide+0.5)*61.0,0.0);
  float near=clamp(1.3-max(wx,wy)*1.8,0.0,1.0);
  vec3 jit=vec3(h21(id+seed)-0.5,h21(id+seed+7.0)-0.5,h21(id+seed+13.0)-0.5)*0.05*near;
  vec3 ng=normalize(n+jit+(vn(vec2(u,y)*0.045+seed*31.0)-0.5)*0.09*tg);
  vec3 r=reflect(-v,ng);
  float fres=0.09+0.91*pow(1.0-max(dot(ng,v),0.0),4.0);
  vec2 az=r.xz/max(length(r.xz),1e-4);
  float horizon=0.02+0.22*vn(az*9.0+seed*3.0)*vn(az*31.0+5.0);
  vec3 env=mix(uHor*1.15,uMid,smoothstep(0.0,0.45,r.y));
  env=mix(env,uMid*0.6+uGlow*uNight*0.3,smoothstep(0.45,0.95,r.y));
  vec3 cityR=(uHor*0.16+uSun*uSunI*0.025*day+vec3(0.012,0.013,0.018))*(0.6+0.8*vn(az*40.0+r.y*60.0));
  env=mix(cityR,env,smoothstep(horizon-0.02,horizon+0.02,r.y));
  vec3 refl=env*tintG*(fres+0.22*glassTower+0.08*corp)*1.5;
  float spec=pow(max(dot(r,uSunDir),0.0),90.0)*4.0+pow(max(dot(r,uSunDir),0.0),9.0)*0.28;
  refl+=sunL*spec*mix(vec3(1.0),tintG,0.4)*step(0.001,diff);
  vec3 interior=vec3(0.012,0.014,0.018)+vec3(0.10,0.09,0.075)*step(0.8,h21(id*1.3+seed))*near; // blinds
  interior=mix(interior,ph*0.6,uPhoto);
  c=mix(c,(interior*(sunL*diff+amb*2.0)+refl)*mix(0.75,1.0,ao)*(1.0-0.5*lintel),pane*(1.0-roof));
  // curtain walls still mirror faintly across their frames
  c+=refl*0.18*glassTower*(1.0-pane)*(1.0-mech);

  // ---- lit windows: single rooms near, lit floors and wings far off ----
  float office=glassTower+corp;
  float share=min(mix(0.06,0.44,uNight)*(0.32+1.25*s4*s4),0.28);
  float wing=h21(vec2(floor(id.x/5.0),id.y)+seed*71.0), room=h21(id+seed*157.0), flr=h21(vec2(id.y,seed*91.0));
  float onNear=step(1.0-share,mix(room*0.55+wing*0.45,flr*0.6+wing*0.4,office));
  float onMid=clamp(share+(mix(wing,flr,office)-0.5)*share*2.6,0.0,1.0);
  float blockLit=share*(0.55+1.25*h21(floor(vec2(id.x/11.0,cy/6.0))+seed*17.0));
  float on=mix(onNear,onMid,clamp(max(wx,wy)*1.7-0.5,0.0,1.0));
  on=mix(on,blockLit,clamp(wy*1.6-0.7,0.0,1.0));
  vec3 lampC=mix(vec3(1.0,0.62,0.30),vec3(0.72,0.86,1.0),step(1.0-0.14-0.32*office,h21(vec2(seed,floor(id.y/3.0)+7.0))));
  float win=step(0.08,uNight)*(0.28+uNight*1.18)*mix(1.0,0.68,smoothstep(0.35,1.6,max(wx,wy))); // realistic lit windows that keep mullions & spandrels legible
  vec3 lights=lampC*pane*on*win*(0.62+0.78*h21(id*1.7+seed))*(1.0-roof);
  float bay=mix(0.28+0.72*h21(floor(vec2(id.x/3.0,cy))+seed*3.0),0.72,clamp(wx*2.0-0.4,0.0,1.0));
  lights*=bay*1.08*(1.0-0.3*office)*(1.0-0.6*pulse(cx/PB,0.0,0.14,wx/PB));
  // photographed rooms: a share of the picture's windows are on, by the window near and on average far off
  vec2 pc=puv*bays+0.5*(1.0-glassTower), room2=floor(pc);
  float keep=glassTower>0.5?min(0.18+1.05*share,0.48):share*1.15;
  float gate=step(1.0-keep,mix(h21(room2+seed*37.0),h21(vec2(room2.y,seed*53.0)),0.38*office));
  gate=mix(gate,keep,clamp(max(fwidth(pc.x),fwidth(pc.y))*1.7-0.5,0.0,1.0));
  vec3 glow=pow(vec3(nm.r,mix(nm.r,nm.g,0.5)*0.94,nm.g),vec3(2.2))*mix(vec3(1.0,0.72,0.44),vec3(0.84,0.93,1.0),step(1.0-0.16-0.32*office,h21(vec2(seed,floor(room2.y/3.0)+7.0))));
  lights=mix(lights,glow*gate*win*(glassTower>0.5?0.88:1.05)*(1.0-roof)*(1.0-mech),uPhoto);
  // whole floor blocks go dark and no two towers burn alike
  lights*=mix(0.22,1.08,step(0.36,h21(vec2(floor(room2.y/4.0),seed*11.0))))*(0.56+0.68*s3);
  // Strong dark structural spandrel bands + subtle floor-by-floor tonal relief so facades read as textured architecture
  float spandrel=1.0-0.42*pulse(y/3.8,0.0,0.22,fwidth(y/3.8));
  c*=spandrel;
  // Dark office wings and warm residential rooms break up the rows of lights.
  float occupancy=mix(0.28,0.94,smoothstep(0.18,0.72,wing*0.42+flr*0.58));
  lights*=mix(1.0,occupancy,nyNight);
  c*=mix(1.0,0.74,nyNight);
  // Grounding contact AO along the base of every tower; NO bright striped lobby barcode!
  c*=0.48+0.52*smoothstep(3.0,18.0,y);
  // Subtle, sporadic dark-framed storefront glass on a few bases (no glowing pillars)
  float lobby=(1.0-smoothstep(4.5,8.2,y))*smoothstep(3.4,4.2,y)*(1.0-roof);
  float storeOn=step(0.66,h21(vec2(floor(u/9.0),seed*19.0)))*pulse(u/9.0,0.22,0.68,fwidth(u/9.0));
  vec3 lobbyCol=mix(vec3(0.95,0.66,0.36),uCrown,step(0.76,fract(seed*17.0))*0.45);
  lights+=lobbyCol*lobby*storeOn*uNight*0.18;

  // ---- crown light, architectural edge fins, and media walls ----
  float crownH=mix(2.6,10.5,s3);
  float top=step(vFace.z-crownH,vFace.y)*step(towerH-crownH-4.8,y)*(1.0-roof);
  lights+=mix(vec3(1.0,0.78,0.48),uCrown,0.58)*top*step(0.28,fract(seed*41.0))*pulse(u/3.2,0.18,0.82,fwidth(u/3.2))*uNight*0.72*mix(1.0,0.72,nyNight);
  // Crisp vertical LED corner accent fins on modern glass towers
  float fin=step(0.78,fract(seed*79.0))*glassTower*(1.0-roof)*smoothstep(10.0,24.0,y);
  float finEdge=step(abs(vFace.x),1.5);
  lights+=uCrown*fin*finEdge*uNight*0.36;
  if(kind<0.5 && vSide<0.5 && fract(seed*53.0)>0.975 && towerH>70.0){
    vec2 q=vec2(u/9.0,(y-towerH*0.42)/(towerH*0.11+6.0));
    float screen=step(abs(q.x),1.0)*step(abs(q.y),1.0)*(1.0-roof);
    float band=vn(vec2(q.x*2.2+uTime*0.12,q.y*3.0-uTime*0.21)+seed*20.0);
    vec3 ad=mix(uCrown,vec3(0.25,0.75,1.0),smoothstep(0.35,0.65,band))*(0.35+1.3*smoothstep(0.55,0.8,vn(vec2(q.x*5.0,q.y*7.0+uTime*0.4))));
    c*=1.0-screen*0.8;
    lights=mix(lights,ad*(0.25+uNight*1.3),screen);
  }

  // ---- roofs, plant and cornices ----
  if(kind>0.5){
    vec3 m=kind>1.5?vec3(0.20,0.12,0.07)*(0.7+0.6*pulse(atan(n.z,n.x)*5.0,0.0,0.8,0.1))
      : mix(wall*0.75,vec3(0.34,0.33,0.31),0.4)*(0.75+0.5*s2)*(0.8+0.2*pulse(y*1.3,0.0,0.6,fwidth(y*1.3)));
    c=m*(sunL*diff+amb)*ao; lights=vec3(0.0);
  }
  if(roof>0.5){
    float g=vn(vW.xz*0.35+seed*11.0)*0.6+vn(vW.xz*1.7)*0.4;
    c=mix(wall*0.45,vec3(0.22,0.21,0.2),0.5)*(0.7+0.6*g)*(sunL*diff+amb); lights=vec3(0.0);
  }

  c+=uGlow*uNight*0.25*step(vFace.z-0.8,vFace.y)*(1.0-roof); // faint roofline rim

  // ---- atmospheric scattering: rich urban skyglow base, crisp silhouette contrast, height-thinned haze ----
  float d=length(cameraPosition-vW);
  float dens=uHaze*(1.0-0.55*smoothstep(10.0,300.0,y));
  vec3 T=max(exp(-d*dens*vec3(0.84,1.0,1.16)),vec3(0.18));
  float mie=pow(max(dot(-v,uSunDir),0.0),6.0);
  vec3 air=mix(uHor*0.82,uMid,smoothstep(18.0,360.0,y)*0.72)+uSun*mie*0.26*day;
  c=c*T*0.94+air*(1.0-T);
  // Subtle warm/city-tinted horizon mist rising off the streets around the base of distant towers
  float baseMist=exp(-max(y,0.0)*0.028)*smoothstep(220.0,780.0,d)*uNight;
  c+=mix(vec3(0.22,0.12,0.08),uCrown*0.24,0.45)*baseMist*0.52;
  if(landmark>0.0){
    float above=smoothstep(towerH-42.0,towerH-5.0,y);
    float facing=0.58+0.42*abs(n.z);
    vec3 crown=landmark<1.5 ? vec3(0.42,0.64,0.94)
      : landmark<2.5 ? vec3(0.92,0.61,0.31) : vec3(0.78,0.83,0.91);
    float uplight=above*facing*(1.0-roof);
    if(landmark<1.5){
      // Blue-white parapet and a softer wash below the top of the glass shaft.
      uplight=uplight*0.25+smoothstep(towerH-4.0,towerH-1.0,y)*0.72;
    }else{
      // Read the masonry ribs in the light falling over the stepped crowns.
      uplight*=0.39+0.27*pulse(u/2.9,0.15,0.46,fwidth(u/2.9));
    }
    lights+=crown*uplight*nyNight;
  }
  c+=lights*mix(vec3(1.0),T,0.52);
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
  const cfg = FAR_CITY[W.map.theme] || FAR_CITY.rain, mixW = FAR_MIX[W.map.theme] || FAR_MIX.rain, r = localRand(2718);
  let cx = 0, cz = 0; for (const p of W.P) { cx += p[0]; cz += p[1]; } cx /= W.P.length; cz /= W.P.length;
  let reach = 0; for (const p of W.P) reach = Math.max(reach, Math.hypot(p[0] - cx, p[1] - cz));
  const downtown = Array.from({ length: 5 }, (_, i) => ({ a: i / 5 * TAU + r(), d: reach + 360 + r() * 340 }));

  // flat-shaded unit solids, one instanced draw each
  const flat = g => { const f = g.toNonIndexed(); f.computeVertexNormals(); return f.translate(0, 0.5, 0); };
  const shapes = {
    box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    oct: flat(new THREE.CylinderGeometry(0.54, 0.54, 1, 8).rotateY(Math.PI / 8)),
    round: flat(new THREE.CylinderGeometry(0.52, 0.52, 1, 20)),
    taper: flat(new THREE.CylinderGeometry(0.3, 0.54, 1, 8).rotateY(Math.PI / 8)),
    mansard: flat(new THREE.CylinderGeometry(0.55, 0.707, 1, 4).rotateY(Math.PI / 4)),
    cone: flat(new THREE.CylinderGeometry(0.02, 0.6, 1, 4).rotateY(Math.PI / 4)),
  };
  if (W.map.theme === 'nyc') {
    // Eight triangles connect a square base to a smaller square turned 45 degrees.
    const base = [[-0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5]];
    const top = [[0, 1, -0.5], [-0.5, 1, 0], [0, 1, 0.5], [0.5, 1, 0]];
    const vertices = [];
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      vertices.push(...base[i], ...top[next], ...top[i], ...base[i], ...base[next], ...top[next]);
    }
    vertices.push(...top[0], ...top[1], ...top[2], ...top[0], ...top[2], ...top[3]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    shapes.wtc = geo;
  }
  const lists = {}; for (const k in shapes) lists[k] = [];
  let T = null; // the tower being built
  // one solid in the tower's own frame: u across, v deep, standing on y
  const put = (shape, u, y, v, w, h, d, kind = 0, spin = 0) => {
    const c = Math.cos(T.a), s = Math.sin(T.a);
    lists[shape].push([T.x + u * c - v * s, y, T.z + u * s + v * c, w, h, d, T.a + spin, T.seed, T.style, kind, T.h]);
  };
  const roofKit = (y, w, d, n) => {
    if (T.h > 90) { put('box', 0, y, 0, w * 0.56, 4.5, d * 0.56, 1); return; }
    for (let i = 0; i < n; i++) put('box', (r() - 0.5) * w * 0.7, y, (r() - 0.5) * d * 0.7, 2 + r() * 5, 1.2 + r() * 2.6, 2 + r() * 4, 1);
  };
  const tier = (shape, y, w, h, d, lighting = 0) => {
    put(shape, 0, y, 0, w, h, d, lighting);
    if (shape !== 'taper') put(shape === 'box' ? 'box' : shape, 0, y + h - 0.7, 0, w * 1.045, 1.3, d * 1.045, 1); // cornice
  };

  const isNyc = W.map.theme === 'nyc';
  const nearNycWaterfront = (x, z) => W.farShores?.some(sh => Math.hypot(sh.x - x, sh.z - z) < 290);
  const spires = [];
  // Route-compressed views of the Lower Manhattan skyline. Preserve the rooflines
  // and the height hierarchy as the camera moves along the East River.
  const nycWaterfront = (sh, u, v, style, h, seed) => {
    const c = Math.cos(sh.a), s = Math.sin(sh.a);
    T = { x: sh.x + u * c - v * s, z: sh.z + u * s + v * c, a: sh.a, h, style, seed };
  };
  const buildNycWaterfront = sh => {
    if (sh.f === 0.50) {
      // One World Trade Center: square plinth, alternating chamfered facets and mast.
      nycWaterfront(sh, -28, -78, 0, 214, 0.31);
      put('box', 0, 4, 0, 34, 27, 34);
      put('wtc', 0, 31, 0, 34, 183, 34, 3);
      put('box', 0, 213, 0, 15, 2, 15, 3, Math.PI / 4);
      spires.push([T.x, 214, T.z, 1.35, 57]);

      // Woolworth Building: pale shaft, stepped Gothic shoulders and copper pinnacle.
      nycWaterfront(sh, 54, -55, 1, 145, 0.44);
      tier('box', 4, 42, 43, 29);
      tier('box', 47, 24, 76, 23, 4);
      tier('box', 123, 17, 13, 16, 4);
      for (const u of [-8, 8]) put('cone', u, 125, 0, 5, 15, 6, 4);
      put('cone', 0, 136, 0, 15, 18, 15, 4);

      // 70 Pine Street: narrow Art Deco tower with a lit lantern and needle.
      nycWaterfront(sh, 113, -76, 1, 162, 0.67);
      tier('box', 4, 34, 67, 29);
      tier('box', 71, 25, 49, 23);
      tier('box', 120, 16, 34, 16, 5);
      tier('box', 154, 9, 8, 9, 5);
      spires.push([T.x, 162, T.z, 0.8, 19]);

    }

    // Build from the quay inward: masonry lofts, glass slabs and recessed penthouses.
    const sr = localRand(sh.seed);
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 9; i++) {
        const u = (i - 4) * 34 + (sr() - 0.5) * 8;
        const v = 25 - row * 40 + (sr() - 0.5) * 9;
        if (sh.f === 0.50 && row === 2 && [-28, 54, 113].some(x => Math.abs(x - u) < 29)) continue;
        if (sh.f === 0.50 && row === 1 && Math.abs(u - 54) < 23) continue;
        const width = 17 + sr() * 11, depth = 17 + sr() * 8;
        const height = 21 + row * 18 + sr() * (20 + row * 13);
        const style = row === 0 || sr() < 0.48 ? 1 : sr() < 0.65 ? 0 : 3;
        nycWaterfront(sh, u, v, style, height, sr());
        tier('box', 4, width, height - 4, depth);
        if (row > 0 || sr() < 0.45) tier('box', height, width * 0.67, 4 + sr() * 15, depth * 0.72);
        else {
          put('round', width * 0.25, height, 0, 4.3, 4.6, 4.3, 2);
          put('cone', width * 0.25, height + 4.6, 0, 4.3, 1.7, 4.3, 2);
        }
      }
    }
  };

  for (let tries = 0, made = 0; made < cfg.n && tries < cfg.n * 8; tries++) {
    // two thirds gather into downtowns, the rest fill the ring
    const hot = r() < 0.66, core = downtown[r() * downtown.length | 0];
    let x, z;
    if (hot) { x = cx + Math.cos(core.a) * core.d + (r() - 0.5) * 420; z = cz + Math.sin(core.a) * core.d + (r() - 0.5) * 420; }
    else { const a = r() * TAU, d = r() < 0.2 ? r() * reach * 0.7 : reach + 250 + r() * 800; x = cx + Math.cos(a) * d; z = cz + Math.sin(a) * d; }
    if (roadClearance(x, z) < (hot ? 330 : 270)) continue;
    if (isNyc && nearNycWaterfront(x, z)) continue;
    made++;
    const tall = Math.pow(r(), hot ? 1.15 : 2.1), h = 44 + tall * (cfg.top - 30) * (hot ? 1.12 : 0.72);
    const needle = h > 110 && r() < (cfg.needle || 0.22);
    const w = needle ? 20 + r() * 11 : 24 + r() * 32, d = needle ? w : 22 + r() * 28, a = (r() < 0.7 ? 0 : r() * 1.5) + (hot ? core.a : 0);
    let pick = r(), style = 0; while (style < 3 && pick > mixW[style]) pick -= mixW[style++];
    T = { x, z, a, h, seed: r(), style };
    const form = r(), round = Math.min(w, d);
    let plain = false; // a single flat roof, with room for a tank
    if (h > 120 && style === 0 && form < 0.22) { // tapered crystal shaft
      put('taper', 0, 0, 0, round, h, round); put('cone', 0, h, 0, round * 0.3, 10 + r() * 16, round * 0.3, 1);
    } else if (h > 90 && (style === 0 || style === 3) && form < 0.5) { // cylinder or cut-corner tower on a podium
      const sh = form < 0.34 ? 'oct' : 'round';
      put('box', 0, 0, 0, w * 1.25, 12, d * 1.25);
      tier(sh, 12, round, h * 0.8 - 12, round); tier(sh, h * 0.8, round * 0.82, h * 0.2, round * 0.82);
      roofKit(h, round * 0.6, round * 0.6, 2);
    } else if (h > 70 && (style === 1 || r() < 0.55)) { // wedding-cake setbacks
      tier('box', 0, w, h * 0.56, d); roofKit(h * 0.56, w, d, 2);
      tier('box', h * 0.56, w * 0.76, h * 0.26, d * 0.76); roofKit(h * 0.82, w * 0.76, d * 0.76, 2);
      tier('box', h * 0.82, w * 0.5, h * 0.18, d * 0.5);
      if (style === 1) { // wings, then a stepped or pyramid crown
        for (const sg of [-1, 1]) put('box', sg * w * 0.56, 0, 0, w * 0.2, h * (0.3 + r() * 0.15), d * 0.7);
        if (r() < 0.6) put('cone', 0, h, 0, w * 0.36, 9 + r() * 22, d * 0.36, 1); else tier('box', h, w * 0.28, 8, d * 0.28);
      } else put('box', 0, h, 0, w * 0.26, 5, d * 0.26, 1);
    } else if (style === 2 && r() < 0.6) { // residential slabs in a stepped pair
      for (const sg of [-1, 1]) {
        const hh = sg < 0 ? h : h * (0.72 + r() * 0.2);
        put('box', sg * w * 0.3, 0, sg * 2.5, w * 0.56, hh, d * 0.7); put('box', sg * w * 0.3, hh, sg * 2.5, w * 0.2, 4, d * 0.3, 1);
        roofKit(hh, w * 0.5, d * 0.6, 2);
      }
      put('box', 0, 0, 0, w * 0.14, h * 0.94, d * 0.4, 1);
    } else {
      plain = true;
      tier('box', 0, w, h, d); put('box', w * 0.12, h, -d * 0.1, w * 0.36, 3.5 + r() * 4, d * 0.32, 1);
      roofKit(h, w, d, 3 + (r() * 3 | 0));
    }
    if (h < 110 && (W.map.theme === 'nyc' ? r() < 0.55 : r() < 0.12) && plain) { // timber water tank on stilts
      const u = w * 0.22, v = d * 0.2, y = h;
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put('box', u + i * 1.6, y, v + j * 1.6, 0.4, 3.4, 0.4, 1);
      put('round', u, y + 3.4, v, 5, 4.6, 5, 2); put('cone', u, y + 8, v, 4.6, 2, 4.6, 2);
    }
    if (needle || (h > 130 && r() < 0.4)) spires.push([x, h, z, 0.9, 18 + r() * (needle ? 70 : 30)]);
    else if (r() < 0.35) spires.push([x + (r() - 0.5) * 6, h, z + (r() - 0.5) * 6, 0.35, 6 + r() * 14]);
  }
  // low and mid-rise fabric, so no tower stands on a bare horizon
  for (let tries = 0, made = 0; made < 1500 && tries < 6000; tries++) {
    const core = downtown[r() * downtown.length | 0], ring = r() < 0.55;
    const a = r() * TAU, d = ring ? reach + 290 + r() * 620 : 0;
    const x = ring ? cx + Math.cos(a) * d : cx + Math.cos(core.a) * core.d + (r() - 0.5) * 760, z = ring ? cz + Math.sin(a) * d : cz + Math.sin(core.a) * core.d + (r() - 0.5) * 760;
    if (roadClearance(x, z) < 290 || (isNyc && nearNycWaterfront(x, z))) continue;
    made++;
    const h = 9 + r() * r() * 30, w = 18 + r() * 28, dp = 16 + r() * 22, old = W.map.theme === 'paris' || W.map.theme === 'london';
    T = { x, z, a: (ring ? a : core.a) + (r() < 0.8 ? 0 : r()), h, seed: r(), style: old || r() < 0.4 ? 1 : 2 };
    put('box', 0, 0, 0, w, h, dp);
    if (old) { put('mansard', 0, h, 0, w, 3.5 + r() * 3, dp, 1); put('box', w * 0.28, h + 2, 0, 2, 4.5, 3, 1); }
    else if (r() < 0.4) put('box', (r() - 0.5) * w * 0.5, h, 0, w * 0.3, 3, dp * 0.4, 1);
  }
  if (cfg.tower) { // one dark landmark block stands alone on the low skyline
    T = { x: cx + reach + 620, z: cz - reach - 180, a: 0.4, h: cfg.tower, seed: 0.31, style: 3 };
    tier('box', 0, 34, cfg.tower, 46); roofKit(cfg.tower, 34, 46, 5);
  }
  // Waterfront far-shore skyline clusters queued by cities.js (skylineAcross):
  // real photographed facades, varied architectural silhouettes, podiums, spires & water tanks — ZERO extra draw calls!
  if (W.farShores && W.farShores.length) {
    const isMiami = W.map.theme === 'miami';
    const oldMix = { london: 0.45, paris: 0.8, rio: 0.25, miami: 0.12, sf: 0.35 }[W.map.theme] || 0.25;
    for (const sh of W.farShores) {
      if (isNyc) {
        buildNycWaterfront(sh);
        continue;
      }
      const sr = localRand(sh.seed), cc = Math.cos(sh.a), ss = Math.sin(sh.a);
      // 26 staggered towers across 3 depth rows (front mid-rise + midtown high-rise + supertall peak)
      for (let k = 0; k < 26; k++) {
        const row = k >= 18 ? 2 : k >= 9 ? 1 : 0;
        const idx = row === 2 ? k - 18 : row === 1 ? k - 9 : k;
        const span = row === 2 ? 3.5 : 4.0;
        const uOff = (idx - span) * (row === 2 ? 42 : row === 1 ? 35 : 32) + (sr() - 0.5) * 14;
        const vOff = row === 2 ? -76 - sr() * 34 : row === 1 ? -38 - sr() * 28 : -4 - sr() * 22;
        const wx = sh.x + uOff * cc - vOff * ss;
        const wz = sh.z + uOff * ss + vOff * cc;
        const tall = Math.pow(sr(), row === 2 ? 0.85 : row === 1 ? 1.15 : 1.55);
        const hMul = isMiami ? 1.38 : 1.16;
        const h = ((row === 2 ? 120 : row === 1 ? 74 : 40) + tall * Math.min(cfg.top * (row === 2 ? 1.12 : row === 1 ? 0.82 : 0.54), row === 2 ? 255 : row === 1 ? 175 : 115)) * hMul;
        const w = (20 + sr() * 20) * (isMiami ? 1.16 : 1.0), d = 17 + sr() * 17;
        const style = sr() < oldMix ? 1 : sr() < 0.42 ? 0 : sr() < 0.76 ? 2 : 3;
        T = { x: wx, z: wz, a: sh.a + (sr() < 0.82 ? 0 : (sr() - 0.5) * 0.28), h, seed: sr(), style };
        const form = sr(), round = Math.min(w, d);
        // Waterfront podium plinth grounding the tower solidly onto the landfill quay deck (y = 3.85)
        put('box', 0, 3.2, 0, w * 1.12, 6.8, d * 1.12, 0);
        if (h > 125 && style === 0 && form < 0.24) {
          put('taper', 0, 8, 0, round, h - 8, round);
          put('cone', 0, h, 0, round * 0.34, 14 + sr() * 18, round * 0.34, 1);
          spires.push([wx, h + 14, wz, 0.75, 22 + sr() * 34]);
        } else if (h > 95 && form >= 0.24 && form < 0.38) {
          // Twin linked skybridge towers
          const sep = round * 0.62, hw = round * 0.58;
          for (const sg of [-1, 1]) {
            put('box', sg * sep, 8, 0, hw, h - 8, d * 0.78);
            put('box', sg * sep, h, 0, hw * 0.72, 4.5, d * 0.55, 1);
          }
          put('box', 0, h * 0.62, 0, sep * 2, 4.2, d * 0.42, 1);
          put('box', 0, h * 0.86, 0, sep * 2, 3.2, d * 0.36, 1);
          spires.push([wx + sep * cc, h + 4, wz + sep * ss, 0.6, 18 + sr() * 24]);
        } else if (h > 85 && (style === 0 || style === 3) && form < 0.58) {
          const shape = form < 0.4 ? 'oct' : 'round';
          tier(shape, 8, round, h * 0.72 - 8, round);
          tier(shape, h * 0.72, round * 0.78, h * 0.28, round * 0.78);
          roofKit(h, round * 0.6, round * 0.6, 2);
          if (h > 110) spires.push([wx, h, wz, 0.65, 16 + sr() * 28]);
        } else if (h > 65 && (style === 1 || form < 0.78)) {
          tier('box', 8, w, h * 0.52 - 8, d);
          roofKit(h * 0.52, w, d, 2);
          tier('box', h * 0.52, w * 0.76, h * 0.28, d * 0.76);
          tier('box', h * 0.80, w * 0.54, h * 0.20, d * 0.54);
          if (style === 1 && sr() < 0.55) put('cone', 0, h, 0, w * 0.36, 10 + sr() * 18, d * 0.36, 1);
          else put('box', 0, h, 0, w * 0.3, 4.5, d * 0.3, 1);
          if (h > 100) spires.push([wx, h + 6, wz, 0.55, 12 + sr() * 24]);
        } else {
          tier('box', 8, w, h - 8, d);
          roofKit(h, w, d, 3);

        }
      }
    }
  }

  const uniforms = Object.assign({ uCrown: { value: C(cfg.crown) }, uNyc: { value: isNyc ? 1 : 0 } }, FAR_U);
  const mat = new THREE.ShaderMaterial({ vertexShader: FAR_VS, fragmentShader: FAR_FS, uniforms, extensions: { derivatives: true } });
  const o = new THREE.Object3D();
  const towers = new THREE.Group(); towers.count = 0;
  for (const k in shapes) {
    const list = lists[k]; if (!list.length) continue;
    list.sort((p, q) => Math.hypot(p[0] - cx, p[2] - cz) - Math.hypot(q[0] - cx, q[2] - cz));
    const info = new Float32Array(list.length * 4);
    const mesh = new THREE.InstancedMesh(shapes[k], mat, list.length);
    list.forEach(([px, py, pz, w, h, d, a, seed, style, kind, th], i) => {
      o.position.set(px, py, pz); o.rotation.y = -a; o.scale.set(w, h, d); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      info.set([seed, style, kind, th], i * 4);
    });
    shapes[k].setAttribute('info', new THREE.InstancedBufferAttribute(info, 4));
    mesh.frustumCulled = false; mesh.renderOrder = 40; towers.add(mesh); towers.count += list.length;
  }
  towers.children[0].onBeforeRender = () => { FAR_U.uTime.value = performance.now() % 1e6 / 1000; };
  scene.add(towers);

  const masts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 1, 1, 5).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: C(0x22262c) }), spires.length);
  const beacons = [];
  spires.forEach(([x, y, z, w, h], i) => { o.position.set(x, y, z); o.rotation.y = 0; o.scale.set(w, h, w); o.updateMatrix(); masts.setMatrixAt(i, o.matrix); if (w > 0.5) beacons.push(x, y + h, z); });
  masts.frustumCulled = false; scene.add(masts);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(beacons, 3));
  const beacon = new THREE.PointsMaterial({ color: new THREE.Color(2.8, 0.14, 0.09), size: 2.6, alphaTest: 0.4, map: canvasTex(32, 32, x => { x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 14, 0, TAU); x.fill(); }, { repeat: false }), sizeAttenuation: false, fog: false, transparent: true });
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
      float az=atan(vW.z,vW.x);
      vec2 p=vec2(az*260.0, vW.y*0.11);
      float tex=vn(p)*0.5+vn(p*3.1)*0.3+vn(p*9.0)*0.2;
      float rockMask=smoothstep(0.45,0.82,1.0-n.y); // steeper cliffs show paler granite
      vec3 canopy=uRock*uRock*0.42+uRock*0.24;
      vec3 granite=vec3(0.28,0.25,0.22)*(0.75+0.4*tex);
      vec3 c=mix(canopy,granite,rockMask*0.55)*(0.58+tex*0.92);
      float ndl=max(dot(n,uSunDir),0.0);
      c*=uMid*1.15+uHor*0.52+uSun*ndl*1.85*(1.0-uNight*0.86)+0.035;
      // Clustered terraced hillside neighbourhood lights (Rio favelas / HK Mid-Levels)
      float hood=smoothstep(0.46,0.74,vn(vec2(az*18.0,vW.y*0.018)));
      vec2 cell=floor(vec2(az*620.0,vW.y/4.2));
      float lamp=step(mix(0.985,0.88,hood),h21(cell))*smoothstep(165.0,8.0,vW.y);
      vec3 lampCol=mix(vec3(1.0,0.68,0.34),vec3(0.85,0.92,1.0),step(0.86,h21(cell+9.1)));
      float d=length(cameraPosition-vW);
      vec3 T=max(exp(-d*uHaze*(1.0-0.55*smoothstep(10.0,280.0,vW.y))*vec3(0.84,1.0,1.16)),vec3(0.16));
      vec3 air=mix(uHor*0.82,uMid,smoothstep(18.0,360.0,vW.y)*0.72)+uSun*pow(max(dot(normalize(vW-cameraPosition),uSunDir),0.0),6.0)*0.24*(1.0-uNight*0.92);
      c=c*T+air*(1.0-T);
      // Warm urban skyglow climbing softly up lower mountain slopes at night
      c+=vec3(0.26,0.16,0.09)*smoothstep(95.0,0.0,vW.y)*hood*uNight*0.45*T;
      c+=lampCol*lamp*uNight*1.6*mix(1.0,T.g,0.3);
      gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 41; scene.add(m);
}

// the Sugarloaf as weathered striated granite above a skirt of tropical forest (no giant painted dots)
function graniteTex() {
  return canvasTex(512, 512, (x, w, h) => {
    const r = localRand(1212);
    const img = x.createImageData(w, h), d = img.data;
    const h2 = (ix, iy) => { const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453; return n - Math.floor(n); };
    const vn = (px, py) => {
      const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      return h2(ix, iy) * (1 - ux) * (1 - uy) + h2(ix + 1, iy) * ux * (1 - uy) + h2(ix, iy + 1) * (1 - ux) * uy + h2(ix + 1, iy + 1) * ux * uy;
    };
    for (let y = 0; y < h; y++) for (let px = 0; px < w; px++) {
      const u = px / w, v = y / h;
      // Vertically stretched rain streaks + fine crystalline mineral grain + diagonal joint strata
      const fbm = vn(u * 18, v * 4) * 0.45 + vn(u * 42, v * 12) * 0.3 + vn(u * 96, v * 48) * 0.17 + vn(u * 180, v * 180) * 0.08;
      const streak = vn(u * 64 + 3.1, v * 3.5) * 0.55 + vn(u * 140, v * 6.0) * 0.45;
      const joint = Math.pow(Math.abs(Math.sin((u * 9 + v * 5.2 + fbm * 1.4) * Math.PI)), 20);
      const shade = 0.52 + fbm * 0.46 - (streak > 0.62 ? (streak - 0.62) * 0.65 : 0) - joint * 0.18;
      const i = (y * w + px) * 4;
      d[i]     = Math.max(0, Math.min(255, (148 * shade + (fbm - 0.5) * 26) | 0));
      d[i + 1] = Math.max(0, Math.min(255, (134 * shade + (fbm - 0.5) * 20) | 0));
      d[i + 2] = Math.max(0, Math.min(255, (122 * shade + (fbm - 0.5) * 14) | 0));
      d[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    // Fine vertical water-runoff fissures
    for (let i = 0; i < 650; i++) {
      x.fillStyle = r() < 0.65 ? `rgba(28,24,20,${0.04 + r() * 0.09})` : `rgba(220,205,180,${0.03 + r() * 0.07})`;
      x.fillRect(r() * w, r() * h, 1 + r() * 1.5, 16 + r() * 68);
    }
  }, { repeat: true, aniso: 8 });
}
sugarloaf = function (t) {
  const gMap = graniteTex(); gMap.repeat.set(3, 2);
  const rock = new THREE.MeshStandardMaterial({ map: gMap, vertexColors: true, roughness: 0.94, envMapIntensity: 0.14 });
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
  if (typeof loadPropModels === 'function') loadPropModels(p => {
    const s = p.sailboat; if (!s) return;
    const im = new THREE.InstancedMesh(s.geo, s.mat, 3), o = new THREE.Object3D();
    t.group.updateMatrixWorld(true);
    [[-70, 100, 0.35], [30, 125, -0.45], [105, 85, 0.9]].forEach(([x, z, ry], i) => {
      o.position.set(x, -0.35, z); o.rotation.set(0, ry, 0); o.scale.setScalar(1.3); o.updateMatrix();
      im.setMatrixAt(i, o.matrix.clone().premultiply(t.group.matrixWorld));
    });
    im.frustumCulled = false; W.scene.add(im);
  });
};

applyTod = (base => function () {
  base();
  const t = W.tod;
  FAR_U.uHor.value.copy(t.fog); FAR_U.uMid.value.copy(t.mid); FAR_U.uSun.value.copy(t.sun); FAR_U.uSunDir.value.copy(W.sunDir); FAR_U.uNight.value = t.night; FAR_U.uSunI.value = t.sunI;
  // thicker air in rain and fog, but a city is never wholly lost
  FAR_U.uHaze.value = clamp(t.fogD * 0.34, 0.00028, 0.0019);
})(applyTod);

buildDressing = (base => function (scene) { base(scene); buildSkyline(scene); })(buildDressing);
