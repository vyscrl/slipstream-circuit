'use strict';
// ---------- the far city and the hills behind it: five instanced solids and one ridge mesh ----------
const FAR_U = { uHor: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uNight: { value: 0 }, uHaze: { value: 0.0006 },
  uSunI: { value: 2 }, uTime: { value: 0 }, uGlow: { value: new THREE.Color(0.16, 0.09, 0.06) } };

// tallest tower, share of glass needles, clusters of downtown, ridge height, ridge colour
const FAR_CITY = {
  rio: { n: 260, top: 110, crown: 0xff9d55, ridge: 330, rough: 1.0, hill: 0x1d3324 },
  tokyo: { n: 620, top: 230, crown: 0xff3fa0, ridge: 60, rough: 0.4, hill: 0x141428 },
  nyc: { n: 620, top: 300, crown: 0xffd08a, ridge: 0, rough: 0.2, hill: 0x151a22 },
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
const FAR_MIX = { nyc: [.48, .28, .08, .16], tokyo: [.25, .05, .45, .25], hongkong: [.2, .02, .6, .18], dubai: [.7, .1, .05, .15], london: [.35, .4, .1, .15], paris: [.05, .8, .1, .05], miami: [.4, .35, .2, .05], rio: [.2, .2, .55, .05], sf: [.35, .3, .15, .2], sydney: [.5, .2, .15, .15], rain: [.35, .15, .2, .3] };

const FAR_VS = `attribute vec4 info; varying vec3 vW, vN; varying vec4 vInfo; varying vec3 vFace; varying float vSide, vFW; varying vec3 vLoc;
void main(){
  vLoc = position;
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
  vFW = abs(normal.x) > abs(normal.z) ? size.z : size.x;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FAR_FS = `uniform vec3 uHor,uMid,uSun,uSunDir,uCrown,uGlow; uniform float uNight,uHaze,uSunI,uTime,uPhoto,uNyc,uMi;
uniform sampler2D uC0,uC1,uC2,uC3,uN0,uN1,uN2,uN3;
varying vec3 vW,vN; varying vec4 vInfo; varying vec3 vFace; varying float vSide, vFW; varying vec3 vLoc;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
// box-filtered pulse train: 1 inside [a,b] of each period, settling to its coverage far away
float pint(float x,float d){return floor(x)*d+min(fract(x),d);}
float pulse(float x,float a,float b,float w){w=max(w,1e-4);return (pint(x+w*0.5-a,b-a)-pint(x-w*0.5-a,b-a))/w;}
// a window grid: x = glass coverage, y = lit share of it (single rooms near, the average far off)
vec2 panes(float u,float y,vec2 cell,vec2 glass,float share,float seed){
  vec2 q=vec2(u/cell.x+0.5,y/cell.y), w=max(fwidth(q),vec2(1e-4));
  float cover=pulse(q.x,0.5-glass.x*0.5,0.5+glass.x*0.5,w.x)*pulse(q.y,0.5-glass.y*0.5,0.5+glass.y*0.5,w.y);
  vec2 id=floor(q);
  float room=h21(id+vec2(seed*157.0,vSide*61.0)), wing=h21(vec2(floor(id.x/4.0)+vSide*7.0,id.y)+seed*71.0);
  float on=step(1.0-share,room*0.6+wing*0.4);
  return vec2(cover,mix(on,share,clamp(max(w.x,w.y)*1.6-0.6,0.0,1.0)));
}
void main(){
  vec3 n=normalize(vN), v=normalize(cameraPosition-vW);
  float seed=vInfo.x, style=vInfo.y, kind=floor(vInfo.z+0.5), towerH=vInfo.w;
  float landmark=kind >= 3.0 ? kind-2.0 : 0.0; // rounded: an interpolated 3.0 can arrive as 2.9999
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

  // ---- glass: sky, the city opposite (with crisp reflected window bands) and the sun, each pane sitting a little differently ----
  vec2 id=floor(vec2(cx,cy))+vec2(floor(vSide+0.5)*61.0,0.0);
  float near=clamp(1.3-max(wx,wy)*1.8,0.0,1.0);
  vec3 jit=vec3(h21(id+seed)-0.5,h21(id+seed+7.0)-0.5,h21(id+seed+13.0)-0.5)*0.058*near;
  vec3 ng=normalize(n+jit+(vn(vec2(u,y)*0.045+seed*31.0)-0.5)*0.08*tg);
  vec3 r=reflect(-v,ng);
  float fres=0.07+0.93*pow(1.0-max(dot(ng,v),0.0),4.2);
  vec2 az=r.xz/max(length(r.xz),1e-4);
  float horizon=0.03+0.24*vn(az*9.0+seed*3.0)*vn(az*31.0+5.0);
  vec3 env=mix(uHor*1.28+uGlow*uNight*0.22,uMid*1.08,smoothstep(0.0,0.42,r.y));
  env=mix(env,uMid*0.62+uGlow*uNight*0.32,smoothstep(0.42,0.95,r.y));
  // Opposite-tower reflection silhouette + crisp horizontal/vertical window bands (ported from canyon-of-glass)
  float reflFloor=smoothstep(0.32,0.52,abs(fract(r.y*22.0)-0.5)*1.25);
  float reflCol=smoothstep(0.30,0.48,abs(fract((az.x+az.y)*18.0)-0.5));
  float reflLit=step(0.76,h21(floor(vec2((az.x+az.y)*18.0,r.y*22.0))+seed*13.0))*uNight;
  vec3 cityR=(uHor*0.22+uSun*uSunI*0.035*day+vec3(0.016,0.022,0.036))*(0.55+0.72*vn(az*36.0+r.y*54.0));
  cityR*=0.68+0.55*max(reflFloor,reflCol);
  cityR+=mix(vec3(1.0,0.68,0.34),vec3(0.68,0.84,1.0),h21(floor(vec2(az.x*16.0,r.y*20.0))))*reflLit*0.28;
  env=mix(cityR,env,smoothstep(horizon-0.02,horizon+0.02,r.y));
  vec3 glassTint=mix(tintG,mix(vec3(0.68,0.84,0.96),vec3(0.92,0.82,0.68),step(0.62,s2)),glassTower*0.45);
  vec3 refl=env*glassTint*(fres+0.28*glassTower+0.10*corp)*1.65;
  float spec=pow(max(dot(r,uSunDir),0.0),120.0)*5.2+pow(max(dot(r,uSunDir),0.0),14.0)*0.34;
  refl+=sunL*spec*mix(vec3(1.0),glassTint,0.35)*step(0.001,diff);
  // Soft feathered roller shades and ceiling-to-sill interior gradient per visible window bay
  float roomY=clamp(fract(cy),0.0,1.0);
  float hasShade=step(0.54,h21(id*2.3+seed*11.7))*near;
  float shadeEdge=0.35+0.55*h21(id*1.7+seed*23.1);
  float shade=hasShade*smoothstep(shadeEdge-0.08,shadeEdge+0.08,roomY);
  vec3 interior=vec3(0.012,0.014,0.018)+vec3(0.10,0.095,0.082)*shade*(0.72+0.28*roomY);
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
  // Brighter toward the ceiling fixture, softer behind drawn shades; grazing glass favours sky reflection
  vec3 lights=lampC*pane*on*win*(0.62+0.78*h21(id*1.7+seed))*(0.66+0.44*roomY)*(1.0-shade*0.38)*(1.0-roof);
  lights*=mix(1.0,1.0-fres*0.58,glassTower*0.90+corp*0.40);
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
  // New York: Canyon-of-Glass contrast — vivid warm amber offices & cool cyan glass curtain towers
  float pick=fract(seed*91.7), used=mix(0.18,1.65,pow(fract(seed*57.1),1.35));
  vec3 lamp=pick<0.32?vec3(1.0,0.62,0.28):pick<0.52?vec3(1.0,0.85,0.60):pick<0.82?vec3(0.50,0.82,1.0):pick<0.93?vec3(0.62,1.0,0.92):vec3(1.0,0.48,0.18);
  lights=mix(lights,dot(lights,vec3(0.3,0.55,0.15))*lamp*1.52*used,nyNight);
  c*=mix(1.0,0.82,nyNight);
  // Crisp reflective sky sheen along Manhattan glass curtain towers at night
  c+=refl*nyNight*glassTower*pane*0.42;
  // Grounding contact AO along the base of every tower; NO bright striped lobby barcode!
  c*=0.48+0.52*smoothstep(3.0,18.0,y);
  // City-tinted street bounce washing the lower facade so every skyline seats into its own quay/avenue light
  vec3 streetBounce=uGlow*0.28+mix(vec3(0.16,0.12,0.08),uHor*0.24,0.35);
  c+=alb*(1.0-pane)*streetBounce*uNight*exp(-max(y-3.0,0.0)/16.0)*mix(0.42,0.65,nyNight)*(1.0-roof);
  // Subtle, sporadic dark-framed storefront glass on a few bases (no glowing pillars)
  float lobby=(1.0-smoothstep(4.5,8.2,y))*smoothstep(3.4,4.2,y)*(1.0-roof);
  float storeOn=step(0.66,h21(vec2(floor(u/9.0),seed*19.0)))*pulse(u/9.0,0.22,0.68,fwidth(u/9.0));
  vec3 lobbyCol=mix(vec3(0.95,0.66,0.36),uCrown,step(0.76,fract(seed*17.0))*0.45);
  lights+=lobbyCol*lobby*storeOn*uNight*0.18;

  // ---- crown light, architectural edge fins, and media walls ----
  float crownH=mix(2.2,6.5,s3);
  float top=step(vFace.z-crownH,vFace.y)*step(towerH-crownH-4.2,y)*(1.0-roof);
  vec3 nyCrown=fract(seed*63.0)<0.5?vec3(0.95,0.93,0.86):fract(seed*63.0)<0.78?vec3(1.0,0.68,0.32):fract(seed*63.0)<0.9?vec3(0.38,0.64,0.98):vec3(0.96,0.46,0.28);
  vec3 crownC=mix(mix(vec3(1.0,0.78,0.48),uCrown,0.58),nyCrown,uNyc);
  lights+=crownC*top*step(mix(0.28,0.72,uNyc),fract(seed*41.0))*pulse(u/3.2,0.18,0.82,fwidth(u/3.2))*uNight*mix(0.68,0.58,nyNight)*step(mix(0.0,75.0,uNyc),towerH);
  // Crisp vertical LED corner accent fins on modern glass towers
  float fin=step(0.78,fract(seed*79.0))*glassTower*(1.0-roof)*smoothstep(10.0,24.0,y);
  float finEdge=step(abs(vFace.x),1.5);
  lights+=uCrown*fin*finEdge*uNight*0.36*(1.0-uNyc);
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
    // Anti-aliased rooftop ballast, mechanical bays and stone parapet edge (single draw, no pan shimmer)
    vec2 rXZ=vW.xz;
    float g=vn(rXZ*0.32+seed*13.0)*0.6+vn(rXZ*1.45+seed*5.0)*0.4;
    vec3 rBase=mix(wall*0.44,vec3(0.21,0.205,0.20),0.5)*(0.72+0.56*g);
    vec2 bayUV=rXZ/4.8; vec2 bayID=floor(bayUV); vec2 bw=fwidth(bayUV);
    float bayMask=pulse(bayUV.x,0.16,0.84,bw.x)*pulse(bayUV.y,0.18,0.82,bw.y);
    float hasUnit=step(0.68,h21(bayID*1.9+seed*29.0));
    rBase=mix(rBase,vec3(0.33,0.34,0.36)*(0.85+0.25*h21(bayID+seed)),bayMask*hasUnit*0.78);
    float parapet=smoothstep(0.43,0.485,max(abs(vLoc.x),abs(vLoc.z)));
    rBase=mix(rBase,mix(wall*0.62,vec3(0.33,0.32,0.30),0.45),parapet*0.75);
    c=rBase*(sunL*diff+amb); lights=vec3(0.0);
  }

  c+=uGlow*uNight*0.25*step(vFace.z-0.8,vFace.y)*(1.0-roof); // faint roofline rim

  // ---- New York landmarks: each one drawn on its own, so it reads by shape, rhythm and crown light ----
  float cut=0.0;
  float miNight=uMi*smoothstep(0.2,0.6,uNight);
  if(landmark>0.0 && landmark<8.5){
    float hy=vFace.y/0.70, hh=vFace.z/0.70, on=smoothstep(0.1,0.6,uNight), fullY=y, fullH=towerH, fw=vFW/0.86;
    float u=vFace.x/0.86, y=fullY/0.70, towerH=fullH/0.70, au=abs(u);
    vec3 stone=vec3(0.16,0.15,0.14); vec3 L=vec3(0.0); float glassy=0.0;
    vec3 sheen=mix(uHor*0.22,vec3(0.06,0.10,0.19),nyNight)*(0.25+0.75*smoothstep(0.0,towerH,y))*(0.35+0.65*fres);
    if(landmark<1.5){ // One World Trade: dark blue glass, chamfers catching different light, lit parapet and mast
      vec2 g=panes(u,y,vec2(2.6,4.2),vec2(0.82,0.62),0.13,seed);
      stone=vec3(0.07,0.11,0.17); glassy=1.0;
      float face=0.55+0.9*pow(abs(sin(atan(n.z,n.x)*2.0)),2.0);
      sheen*=1.9*face;
      L=vec3(0.62,0.80,1.0)*g.x*g.y*1.1 + vec3(0.06,0.11,0.2)*pulse(y/4.2,0.0,0.16,fwidth(y/4.2))*face;
      L+=vec3(0.75,0.88,1.0)*smoothstep(towerH-6.0,towerH-3.0,y)*1.5;
      if(hh>40.0 && hh<60.0) L=vec3(0.55,0.72,1.0)*(0.25+1.6*pulse(hy/7.0,0.0,0.18,fwidth(hy/7.0)));
      if(hh<30.0 && y<32.0){ L=vec3(0.45,0.62,0.9)*pulse(u/3.4,0.35,0.65,fwidth(u/3.4))*0.35; glassy=0.0; }
    }else if(landmark<2.5){ // Woolworth: floodlit cream terracotta and a green copper crown
      vec2 g=panes(u,y,vec2(3.4,3.8),vec2(0.42,0.6),0.12,seed);
      stone=vec3(0.42,0.36,0.27);
      float rib=pulse(u/3.4,0.40,0.60,fwidth(u/3.4));
      float wash=hy<60.0&&y>45.0?exp(-hy/20.0):0.0;
      L=vec3(1.0,0.78,0.48)*(wash*(0.5+0.7*rib)+g.x*g.y*0.9);
      if(y>124.0 || kind>0.5) L=vec3(0.16,0.46,0.37)*(0.25+0.45*rib)+vec3(1.0,0.8,0.5)*pulse(y/5.0,0.0,0.2,fwidth(y/5.0))*0.5;
    }else if(landmark<3.5){ // 70 Pine: slender limestone, white lantern
      vec2 g=panes(u,y,vec2(2.8,3.7),vec2(0.46,0.62),0.16,seed);
      stone=vec3(0.24,0.2,0.16);
      L=vec3(1.0,0.72,0.42)*g.x*g.y;
      L+=vec3(1.0,0.9,0.72)*step(0.5*towerH,y-hy)*exp(-hy/14.0)*(0.5+0.8*pulse(u/2.9,0.25,0.6,fwidth(u/2.9)));
      if(y>153.0) L=vec3(1.0,0.93,0.78)*1.4;
    }else if(landmark<4.5){ // Empire State: limestone piers, every upper setback washed, a solid lit crown and mast
      vec2 g=panes(u,y,vec2(3.6,3.9),vec2(0.44,0.74),0.17,seed);
      stone=vec3(0.25,0.22,0.19);
      float pier=pulse(u/3.6,0.40,0.60,fwidth(u/3.6));
      L=vec3(1.0,0.76,0.48)*g.x*g.y*1.05*(1.0-pier);
      float base=y-hy;
      vec3 white=vec3(1.0,0.88,0.66);
      if(base>45.0) L+=white*exp(-hy/13.0)*(0.45+1.0*pier);
      if(base>138.0) L=white*(0.28+1.25*pulse(u/3.1,0.28,0.72,fwidth(u/3.1)))*(0.65+0.55*exp(-hy/9.0))*(1.0-0.75*pulse(y/3.9,0.0,0.18,fwidth(y/3.9)));
      if(base>178.0) L=white*(0.5+0.9*pulse(y/4.0,0.0,0.55,fwidth(y/4.0)));
      if(base>208.0) L=vec3(1.0,0.34,0.22)*(0.35+1.4*pulse(y/6.0,0.0,0.3,fwidth(y/6.0)));
    }else if(landmark<5.5){ // Chrysler: steel shaft, the sunburst of stacked arches, and the needle
      vec2 g=panes(u,y,vec2(3.0,3.8),vec2(0.46,0.62),0.15,seed);
      stone=vec3(0.22,0.23,0.25);
      L=vec3(1.0,0.80,0.55)*g.x*g.y;
      if(y-hy>100.0 && y-hy<138.0){ // the crown box, cut to its arches
        float found=0.0; vec3 art=vec3(0.0);
        for(int i=0;i<5;i++){
          float f=float(i), half_=12.0-f*2.25, sill=f<0.5?0.0:f*7.4, rise=half_*1.18;
          float k=au/half_, dome=sill+rise*sqrt(max(1.0-k*k,0.0));
          if(found<0.5 && au<half_ && hy<dome){
            found=1.0;
            vec2 q=vec2(u/half_,(hy-sill)/rise); float rad=length(q), ang=atan(q.x,max(q.y,0.0001));
            float ray=fract(ang*3.4+0.5), spoke=step(abs(ray-0.5),0.40*(1.0-smoothstep(0.52,0.86,rad)));
            spoke=mix(spoke,0.4,clamp(fwidth(ang*3.4)*1.5-0.5,0.0,1.0));
            float win=spoke*step(0.50,rad)*step(rad,0.86)*step(0.0,q.y);
            float rim=1.0-smoothstep(0.0,1.3,dome-hy);
            art=vec3(1.0,0.94,0.80)*win*1.8+vec3(0.72,0.80,0.92)*rim*0.95+vec3(0.10,0.12,0.16);
          }
        }
        cut=1.0-found; L=art; stone=vec3(0.3,0.31,0.33);
      }else if(y-hy>160.0){ L=vec3(0.86,0.92,1.0)*(0.7+0.5*pulse(y/5.0,0.0,0.5,fwidth(y/5.0))); }
      else if(y>122.0 && y<133.0) L+=vec3(0.9,0.92,1.0)*pulse(y/4.0,0.0,0.3,fwidth(y/4.0))*0.5;
    }else if(landmark<6.5){ // 432 Park: a white concrete grid of square windows, open plant floors every twelfth
      vec2 g=panes(u,y,vec2(fw/4.0,8.4),vec2(0.64,0.68),0.11,seed);
      float gap=pulse(y/(8.4*8.0),0.0,0.13,fwidth(y/(8.4*8.0)));
      stone=vec3(0.62,0.64,0.68);
      float frame=(1.0-g.x)*(1.0-gap*0.9);
      L=vec3(0.22,0.245,0.30)*frame*(0.6+0.55*n.x*n.x)+vec3(1.0,0.78,0.5)*g.x*g.y*1.2*(1.0-gap);
      glassy=g.x; sheen*=0.6;
    }else if(landmark<7.5){ // Central Park Tower: thin blue glass, bright edges and cap
      vec2 g=panes(u,y,vec2(2.2,4.3),vec2(0.86,0.6),0.11,seed);
      stone=vec3(0.05,0.075,0.12); glassy=1.0; sheen*=1.1;
      L=vec3(0.70,0.84,1.0)*g.x*g.y*1.1+vec3(0.05,0.09,0.17)*pulse(u/2.2,0.0,0.18,fwidth(u/2.2));
      L+=vec3(0.65,0.82,1.0)*smoothstep(fw*0.5-1.4,fw*0.5-0.4,au)*0.55;
      L+=vec3(0.85,0.93,1.0)*smoothstep(towerH-6.0,towerH-3.0,y)*1.4;
    }else{ // Steinway: a needle of bronze and terracotta fins, feathered at the top
      vec2 g=panes(u,y,vec2(3.0,4.4),vec2(0.6,0.62),0.09,seed);
      stone=vec3(0.28,0.18,0.11);
      float fin=pulse(u/2.6,0.30,0.62,fwidth(u/2.6));
      L=vec3(1.0,0.62,0.30)*fin*(0.10+0.55*smoothstep(90.0,towerH,y))+vec3(1.0,0.8,0.55)*g.x*g.y*(1.0-fin);
      if(y-hy>140.0) L+=vec3(1.0,0.76,0.46)*smoothstep(hh-2.5,hh-1.0,hy)*1.2;
    }
    c=stone*(sunL*diff+amb*0.75)*ao*mix(1.0,0.7,glassy)+sheen*(0.4+0.6*glassy);
    L*=on*(1.0-roof);
    lights=L;
    if(roof>0.5){ c=stone*0.25*(sunL*diff+amb); lights=vec3(0.0); }
    c*=0.6+0.4*smoothstep(3.0,16.0,fullY);
  }

  // ---- Miami: condo towers of balcony slabs and glass, sail crowns, LED light on chosen towers, Brickell landmarks ----
  if(landmark>8.5){
    float on=smoothstep(0.1,0.6,uNight), acc=floor(vInfo.y+0.5), rise=vFace.y, au=abs(vLoc.x);
    vec3 led=acc<0.5?vec3(0.0):acc<1.5?vec3(1.0,0.05,0.46):acc<2.5?vec3(0.02,0.78,0.86):vec3(0.36,0.10,1.0);
    float lod=exp2(ceil(log2(max(1.0,fwidth(y)*0.9))));
    float pick=fract(seed*91.7), share=0.05+0.36*pow(fract(seed*57.1),1.7);
    vec3 lamp=pick<0.48?vec3(1.0,0.62,0.30):pick<0.68?vec3(1.0,0.86,0.66):vec3(0.52,0.74,1.0);
    float treat=floor(fract(seed*41.0)*3.0);
    float face=0.55+0.75*pow(abs(dot(n.xz,vec2(0.80,0.60))),2.0);
    vec3 stone=vec3(0.030,0.040,0.075), L=vec3(0.0), add=vec3(0.0); float glassy=1.0;
    vec3 sheen=(uMid*0.20+uHor*0.07)*(0.25+0.75*smoothstep(0.0,towerH,y))*(0.35+0.65*fres)*face;
    float corner=max(step(0.43,au)*step(0.43,abs(vLoc.z)), step(0.502,au));
    float capB=smoothstep(towerH-5.5,towerH-4.0,y);
    if(landmark<9.5 || (landmark>10.5 && landmark<11.5)){ // glass between pale slab edges
      vec2 g=panes(u,y,vec2(3.2*lod,3.4*lod),vec2(0.80,0.58),share,seed);
      float fy=y/(3.4*lod), slab=pulse(fy,0.0,0.22,fwidth(fy));
      float fin=pulse(u/11.0+seed,0.0,0.07,fwidth(u/11.0));
      L=lamp*g.x*g.y*1.35*(1.0-slab)*(1.0-fin);
      add=vec3(0.070,0.062,0.105)*slab*face;
      if(landmark<9.5){
        if(treat<0.5 || treat>1.5) L+=led*corner*1.35;
        if(treat>0.5) L+=led*capB*1.5;
      }else{ // the sail: one long curve from the high edge down to the low
        float sx=vLoc.x*(fract(seed*3.7)<0.5?1.0:-1.0)+0.5, top_=1.0-0.30*sx*sx;
        if(vLoc.y>top_) cut=1.0;
        float under=(top_-vLoc.y)*vFace.z;
        vec3 edge=acc<0.5?vec3(0.75,0.82,0.95)*0.8:led*1.7;
        L=mix(L,edge,1.0-smoothstep(2.0,3.2,under));
        if(acc>0.5) L+=led*smoothstep(0.43,0.47,au)*step(0.43,abs(vLoc.z))*0.9;
      }
    }else if(landmark<10.5){ // a balcony slab standing proud of the tower
      stone=vec3(0.16,0.15,0.18); glassy=0.0; sheen*=0.4;
      add=vec3(0.026,0.019,0.046)*face;
      L=lamp*0.16*step(0.62,h21(vec2(floor(u/7.0),floor(y)+seed*31.0)));
      if(acc>0.5){
        L+=led*step(towerH-12.0,y)*1.25;
        if(treat<0.5) L+=led*corner*1.2;
      }
    }else if(landmark<12.5){ // Freedom Tower: floodlit cream stone, arched bays, a lit lantern
      stone=vec3(0.40,0.30,0.20); glassy=0.0; sheen*=0.0;
      vec2 g=panes(u,y,vec2(4.2,6.4),vec2(0.36,0.60),0.2,seed);
      float pil=pulse(u/4.2,0.93,1.07,fwidth(u/4.2));
      float wash=0.26+0.55*exp(-max(rise,0.0)/10.0);
      L=vec3(1.0,0.70,0.40)*wash*(0.75+0.6*pil)*(1.0-0.85*g.x*(1.0-0.0))*face+vec3(1.0,0.62,0.28)*g.x*g.y*1.1;
      L+=vec3(1.0,0.82,0.55)*step(vFace.z-1.4,rise)*0.75;
      if(y>96.0) L=vec3(1.0,0.86,0.58)*(0.75+0.6*pulse(u/1.6,0.2,0.65,fwidth(u/1.6)));
    }else if(landmark<13.5){ // Miami Tower: three curved tiers washed whole in one colour
      float fy=y/(3.8*lod), band=pulse(fy,0.30,0.80,fwidth(fy));
      L=led*(0.09+0.62*band)*(0.55+0.65*smoothstep(0.0,vFace.z,rise))*face;
      L+=mix(led,vec3(1.0),0.45)*step(vFace.z-2.4,rise)*1.3;
    }else{ // One Thousand Museum: a white exoskeleton bending up dark glass
      vec2 g=panes(u,y,vec2(3.2*lod,3.6*lod),vec2(0.8,0.6),0.12,seed);
      float a=au/0.52, bend=0.30+0.52*abs(sin(y*0.030)), fa=max(fwidth(a),0.02);
      float rib=max(1.0-smoothstep(0.05,0.05+fa*1.5,abs(a-bend)), step(0.94,a));
      L=lamp*g.x*g.y*1.2*(1.0-rib)+vec3(0.62,0.68,0.86)*rib*0.62;
      L+=led*capB*1.2;
    }
    L*=1.0+0.9*smoothstep(420.0,950.0,length(cameraPosition-vW)); // the far bank keeps its sparkle
    c=stone*(sunL*diff+amb*0.8)*ao*mix(1.0,0.55,glassy)+sheen*(0.25+0.75*glassy)+add*on;
    L*=on*(1.0-roof);
    lights=L;
    if(roof>0.5){ c=stone*0.3*(sunL*diff+amb); lights=vec3(0.0); }
    c*=0.6+0.4*smoothstep(3.0,16.0,y);
  }

  // ---- Strada-inspired directional fogTint aerial haze: crisp midground silhouettes fading softly into sky-tinted horizon ----
  float d=length(cameraPosition-vW);
  float dens=uHaze*(1.0-0.55*smoothstep(10.0,300.0,y))*mix(1.0,0.72,nyNight)*mix(1.0,0.72,miNight);
  vec3 T=max(exp(-d*dens*vec3(0.84,1.0,1.16)),vec3(0.18));
  float mie=pow(max(dot(-v,uSunDir),0.0),4.0);
  vec3 fogT=mix(uHor*0.82,uMid,smoothstep(18.0,360.0,y)*0.72);
  vec3 air=fogT*(0.84+0.16*mie)+uSun*mie*0.28*day;
  air=mix(air,vec3(0.030,0.046,0.092),0.75*nyNight);
  air=mix(air,mix(vec3(0.13,0.045,0.16),vec3(0.035,0.022,0.10),smoothstep(10.0,190.0,y)),0.7*miNight); // violet night air, rose at the water
  float horizonFalloff=smoothstep(950.0,2100.0,d)*0.38;
  vec3 hazeMix=clamp((1.0-T)+horizonFalloff*T,0.0,1.0);
  c=c*(1.0-hazeMix)*mix(mix(0.94,0.88,nyNight),0.88,miNight)+air*hazeMix;
  // New York in three depths: black-crisp near, blue behind it, and a dim flat silhouette at the back
  float far=smoothstep(380.0,1100.0,d)*nyNight*(landmark>0.0?0.35:1.0);
  c=mix(c,vec3(0.016,0.027,0.058)*(1.25-0.5*smoothstep(0.0,220.0,y)),far*0.72);
  // Subtle warm/city-tinted horizon mist rising off the streets around the base of distant towers
  float baseMist=exp(-max(y,0.0)*0.028)*smoothstep(220.0,780.0,d)*uNight;
  c+=mix(vec3(0.22,0.12,0.08),uCrown*0.24,0.45)*baseMist*0.52*mix(1.0,0.3,nyNight)*mix(1.0,0.35,miNight);
  c+=lights*mix(vec3(1.0),T,mix(0.52,0.18,miNight))*(1.0-0.34*far);
  #ifdef FAR_CUT
  if(cut>0.5) discard;
  #endif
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
  if (W.map.passo) return;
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
  // Billionaires' Row stands on dry ground beyond Central Park, as far back as the loop of the road allows
  let row = null;
  for (let d = 340; isNyc && d <= 500 && !row; d += 40) for (const f of [0.06, 0.04, 0.08]) {
    const q = posAt(f * W.L, -d);
    if (roadClearance(q.x, q.z) > 300) { row = { f: 'park', x: q.x, z: q.z, a: Math.atan2(q.tz, -q.tx), seed: 911 }; break; } // the nearest clear spot, so it shows over the trees
  }
  const nearNycWaterfront = (x, z) => W.farShores?.some(sh => Math.hypot(sh.x - x, sh.z - z) < 290) || (row && Math.hypot(row.x - x, row.z - z) < 230);
  const spires = [];
  // Route-compressed views of the Lower Manhattan skyline. Preserve the rooflines
  // and the height hierarchy as the camera moves along the East River.
  // A quay's own frame, matching the one cities.js lays the seawall in: u along it, v toward the road.
  const LW = 0.86, LH = 0.70; // landmark width and height; FAR_FS divides them back out
  const onQuay = (sh, u, v) => [sh.x + u * Math.cos(sh.a) + v * Math.sin(sh.a), sh.z - u * Math.sin(sh.a) + v * Math.cos(sh.a)];
  const nycWaterfront = (sh, u, v, style, h, seed) => {
    const [x, z] = onQuay(sh, u, v);
    T = { x, z, a: -sh.a, h, style, seed };
  };
  const mast = (h, len, w = 0.8, u = 0) => spires.push([T.x + u * LW * Math.cos(T.a), h * LH, T.z + u * LW * Math.sin(T.a), w, len * LH]);
  // Each landmark keeps its own roofline; kind 3..10 picks its facade in FAR_FS.
  const LANDMARKS = {
    wtc(sh, u, v) {
      nycWaterfront(sh, u, v, 0, 214, 0.31);
      put('box', 0, 4, 0, 34, 27, 34, 3);
      put('wtc', 0, 31, 0, 34, 183, 34, 3);
      put('box', 0, 213, 0, 15, 2, 15, 3, Math.PI / 4);
      put('cone', 0, 215, 0, 3.6, 46, 3.6, 3);
      mast(258, 12, 0.7);
    },
    woolworth(sh, u, v) {
      nycWaterfront(sh, u, v, 1, 145, 0.44);
      put('box', 0, 4, 0, 40, 44, 27, 4);
      put('box', 0, 48, 0, 23, 76, 23, 4);
      put('box', 0, 124, 0, 17, 13, 16, 4);
      for (const du of [-8, 8]) for (const dv of [-7.5, 7.5]) put('cone', du, 124, dv, 4, 16, 4, 4);
      put('cone', 0, 137, 0, 16, 24, 16, 4);
      mast(159, 9, 0.5);
    },
    pine(sh, u, v) {
      nycWaterfront(sh, u, v, 1, 162, 0.67);
      put('box', 0, 4, 0, 32, 66, 28, 5); put('box', 0, 70, 0, 25, 50, 23, 5);
      put('box', 0, 120, 0, 16, 34, 16, 5); put('box', 0, 154, 0, 9, 9, 9, 5);
      mast(163, 24, 0.8);
    },
    empire(sh, u, v) {
      nycWaterfront(sh, u, v, 1, 182, 0.52);
      put('box', 0, 4, 0, 60, 20, 42, 6);
      put('box', 0, 24, 0, 46, 30, 34, 6);
      put('box', 0, 54, 0, 30, 92, 27, 6);
      for (const sg of [-1, 1]) put('box', sg * 18, 54, 0, 7, 62, 22, 6);
      put('box', 0, 146, 0, 24, 14, 22, 6);
      put('box', 0, 160, 0, 18, 12, 17, 6);
      put('box', 0, 172, 0, 13, 10, 13, 6);
      put('round', 0, 182, 0, 9, 18, 9, 6);
      put('round', 0, 200, 0, 6, 8, 6, 6);
      put('cone', 0, 208, 0, 7, 7, 7, 6);
      put('taper', 0, 214, 0, 3.4, 30, 3.4, 6);
      mast(244, 10, 0.8);
    },
    chrysler(sh, u, v) {
      nycWaterfront(sh, u, v, 1, 168, 0.83);
      put('box', 0, 4, 0, 40, 40, 34, 7);
      put('box', 0, 44, 0, 30, 46, 27, 7);
      put('box', 0, 90, 0, 24, 44, 24, 7);
      put('box', 0, 134, 0, 24, 35, 24, 7);
      put('cone', 0, 166, 0, 5, 44, 5, 7);
      mast(208, 12, 0.5);
    },
    park432(sh, u, v) {
      nycWaterfront(sh, u, v, 2, 216, 0.19);
      put('box', 0, 4, 0, 23, 212, 23, 8);
      mast(216, 5, 0.7);
    },
    cpt(sh, u, v) {
      nycWaterfront(sh, u, v, 0, 228, 0.73);
      put('box', 0, 4, 0, 27, 142, 22, 9);
      put('box', 2.5, 146, 0, 20, 68, 20, 9);
      put('box', 4, 214, 0, 14, 14, 16, 9);
      mast(228, 18, 0.8, 4);
    },
    steinway(sh, u, v) {
      nycWaterfront(sh, u, v, 1, 220, 0.91);
      put('box', 0, 4, 0, 17, 150, 22, 10);
      for (let i = 0; i < 6; i++) put('box', -i * 1.2, 154 + i * 11, 0, 17 - i * 2.4, 11, 20 - i, 10);
      mast(220, 14, 0.6, -6);
    },
  };
  // Midtown, then downtown, then Midtown again as seen from DUMBO. [name, u along the quay, v]
  const SKYLINE_AT = {
    0.44: [['steinway', -132, -62], ['park432', -84, -74], ['empire', -6, -70], ['cpt', 92, -66]],
    0.50: [['woolworth', -96, -55], ['wtc', -18, -78], ['pine', 88, -66]],
    0.70: [['chrysler', -92, -60], ['empire', 16, -74], ['park432', 104, -66]],
    park: [['park432', -118, -20], ['steinway', -52, 10], ['chrysler', 30, -10], ['cpt', 108, -30]],
  };
  const buildNycWaterfront = sh => {
    const marks = SKYLINE_AT[sh.f] || [];
    const lh = sh.f === 'park' ? 0.88 : LH;
    for (const [name, u, v] of marks) {
      if (sh === row) { nycWaterfront(sh, u, v, 1, 8, 0.4); put('box', 0, 0, 0, 44, 6, 40); } // plinth from the street up
      const from = {}; for (const k in lists) from[k] = lists[k].length;
      LANDMARKS[name](sh, u, v);
      for (const k in lists) for (const it of lists[k].slice(from[k])) { // scale about the tower's own axis
        it[0] = T.x + (it[0] - T.x) * LW; it[2] = T.z + (it[2] - T.z) * LW;
        it[1] *= lh; it[3] *= LW; it[4] *= lh; it[5] *= LW; it[10] *= lh;
      }
    }

    // Masonry lofts, mid-rise shoulders and glass towers from the quay inward, dense enough to read as Manhattan without hiding the landmarks.
    const sr = localRand(sh.seed);
    for (let row = 0; sh.f !== 'park' && row < 3; row++) {
      for (let i = 0; i < 11; i++) {
        const u = (i - 5) * 31 + (sr() - 0.5) * 8;
        const v = 25 - row * 38 + (sr() - 0.5) * 9;
        const width = 19 + sr() * 13, depth = 17 + sr() * 9;
        const tall = Math.pow(sr(), 1.9), style = row === 0 || sr() < 0.44 ? 1 : sr() < 0.65 ? 0 : 3;
        const penthouse = sr(), seed = sr(), near = marks.some(([, lu]) => Math.abs(lu - u) < 28);
        const height = near
          ? (row === 2 ? 18 + tall * 22 : 14 + row * 6 + tall * 14)
          : 16 + row * 12 + tall * (28 + row * 38);
        nycWaterfront(sh, u, v, style, height, seed);
        tier('box', 4, width, height - 4, depth);
        if (penthouse < 0.42) tier('box', height, width * 0.6, 3 + penthouse * 22, depth * 0.72);
        else if (row < 2) {
          put('round', width * 0.25, height, 0, 4.3, 4.6, 4.3, 2);
          put('cone', width * 0.25, height + 4.6, 0, 4.3, 1.7, 4.3, 2);
        }
      }
    }
  };

  // ---- Miami's own towers. T.style carries the LED colour (0 none, 1 magenta, 2 cyan, 3 violet). kind 11..16 ----
  const isMiami = W.map.theme === 'miami';
  const slabsUp = (shape, u, w, d, from, to, gap, over) => {
    for (let y = from; y < to; y += gap) put(shape, u, y, 0, w + over, 0.8, d + over * 1.6, 12);
  };
  const beaconAt = (y, len) => spires.push([T.x, y, T.z, 0.65, len]);
  // form: 0 slab condo, 1 oval, 2 sail, 3 twin sails, 4 slim setback crown
  const condo = (form, base, h, w, d, detail) => {
    const gap = Math.max(detail ? 6.6 : 10.5, h / 24), over = detail ? 2.6 : 2.2;
    const round = detail ? 'round' : 'oct';
    if (form === 0) {
      put('box', 0, base, 0, w, h - base, d, 11);
      slabsUp('box', 0, w, d, base + gap, h - 6, gap, over);
      put('box', 0, h, 0, w * 0.5, 5, d * 0.6, 11);
      for (const sg of [-1, 1]) put('box', sg * w * 0.48, h, 0, 0.8, 7, d * 0.9, 12); // open frame on the roof
      put('box', 0, h + 6.4, 0, w * 0.98, 0.8, d * 0.9, 12);
    } else if (form === 1) {
      put(round, 0, base, 0, w * 1.08, h - base, d * 0.82, 11);
      slabsUp(round, 0, w * 1.08, d * 0.82, base + gap, h - 3, gap, over);
      put(round, 0, h, 0, w * 0.72, 5.5, d * 0.52, 11);
      put(round, 0, h + 5.5, 0, w * 0.84, 0.9, d * 0.62, 12);
    } else if (form === 2) {
      put('box', 0, base, 0, w * 1.12, h - base, d * 0.72, 13);
      slabsUp('box', 0, w * 1.12, d * 0.72, base + gap, base + (h - base) * 0.68, gap, over);
    } else if (form === 3) {
      const seed = T.seed, tall = T.h;
      for (const sg of [-1, 1]) {
        T.seed = sg < 0 ? 0.81 : 0.04; T.h = sg < 0 ? tall : tall * 0.82; // high edges meet in the middle
        put('box', sg * w * 0.44, base, sg * 2, w * 0.74, T.h - base, d * 0.62, 13);
        slabsUp('box', sg * w * 0.44, w * 0.74, d * 0.62, base + gap, base + (T.h - base) * 0.68, gap, over);
      }
      T.seed = seed; T.h = tall;
    } else {
      const a = base + (h - base) * 0.72, b = base + (h - base) * 0.9;
      put('box', 0, base, 0, w, a - base, d, 11); put('box', -w * 0.1, a, 0, w * 0.78, b - a, d * 0.86, 11); put(round, -w * 0.18, b, 0, w * 0.54, h - b, d * 0.7, 11);
      slabsUp('box', 0, w, d, base + gap, a, gap, over);
      beaconAt(h, 16);
    }
  };
  const MIAMI_LANDMARKS = {
    freedom() {
      T.h = 112; T.style = 0;
      put('box', 0, 3.2, 0, 54, 20, 30, 14);
      for (const sg of [-1, 1]) put('box', sg * 19, 23.2, 0, 13, 9, 26, 14);
      put('box', 0, 23.2, 0, 22, 43, 22, 14);
      put('box', 0, 66.2, 0, 25, 2.2, 25, 14);
      put('box', 0, 68.4, 0, 15, 16, 15, 14);
      for (const du of [-9.5, 9.5]) for (const dv of [-9.5, 9.5]) put('cone', du, 68.4, dv, 4.5, 9, 4.5, 14);
      put('oct', 0, 84.4, 0, 12.5, 12, 12.5, 14);
      put('taper', 0, 96.4, 0, 12, 8, 12, 14);
      put('oct', 0, 104.4, 0, 5, 7, 5, 14);
      put('cone', 0, 111.4, 0, 5.4, 9, 5.4, 14);
    },
    miamiTower(acc) {
      T.h = 168; T.style = acc;
      put('box', 0, 3.2, 0, 50, 13, 34, 11);
      put('round', 0, 16, 0, 44, 70, 30, 15);
      put('round', -6, 86, 0, 34, 44, 26, 15);
      put('round', -11, 130, 0, 24, 38, 22, 15);
    },
    museum() {
      T.h = 186; T.style = 2; T.seed = 0.37;
      put('box', 0, 3.2, 0, 34, 12, 30, 11);
      put('round', 0, 15, 0, 26, 171, 23, 16);
      put('round', 0, 186, 0, 17, 6, 15, 16);
      beaconAt(192, 12);
    },
  };
  // [u along the quay, v, form | landmark, height, width, LED]. Gaps between them are left as sky.
  const MIAMI_QUAYS = [
    [[-150, -30, 0, 104, 20, 0], [-116, -86, 1, 150, 24, 3], [-82, -14, 'freedom'], [-40, -92, 2, 176, 24, 0], [-8, -46, 0, 88, 19, 0], [26, -78, 'museum'], [62, -20, 1, 78, 22, 2], [96, -84, 3, 148, 30, 1], [138, -34, 4, 116, 20, 0]],
    [[-148, -74, 2, 138, 22, 2], [-112, -18, 0, 72, 22, 0], [-74, -80, 4, 170, 22, 0], [-42, -30, 1, 112, 21, 0], [4, -72, 'miamiTower', 2], [50, -16, 0, 66, 18, 0], [76, -88, 0, 182, 18, 1], [108, -40, 2, 122, 24, 0], [146, -80, 1, 146, 23, 0]],
    [[-146, -24, 1, 90, 24, 0], [-108, -80, 3, 166, 30, 3], [-62, -28, 0, 98, 18, 0], [-24, -86, 4, 188, 24, 2], [12, -20, 2, 94, 24, 1], [48, -76, 0, 136, 19, 0], [86, -36, 1, 124, 22, 0], [124, -84, 2, 172, 22, 0], [154, -14, 0, 62, 20, 0]],
  ];
  const buildMiamiWaterfront = (sh, i) => {
    const sr = localRand(sh.seed);
    for (const [u, v, form, h, w, led] of MIAMI_QUAYS[i % 3]) {
      const [x, z] = onQuay(sh, u, v);
      const named = typeof form === 'string';
      T = { x, z, a: -sh.a + (named ? 0 : (sr() - 0.5) * 0.5), h: named ? 100 : h, style: named ? 0 : led, seed: sr() };
      if (named) { MIAMI_LANDMARKS[form](h); continue; }
      put('box', 0, 3.2, 0, w * 1.45, 9, 24, 11); // garage podium on the quay deck
      condo(form, 12, h, w, 13 + sr() * 7, true);
    }
    // low waterfront blocks between the towers, so every base meets the quay in a lit street
    for (let k = 0; k < 11; k++) {
      const [x, z] = onQuay(sh, (k - 5) * 30 + (sr() - 0.5) * 12, -2 - (k % 3) * 22);
      const h = 14 + sr() * 16;
      T = { x, z, a: -sh.a, h, style: 0, seed: sr() };
      put('box', 0, 3.2, 0, 17 + sr() * 9, h - 3.2, 14, 11);
    }
  };
  for (let tries = 0, made = 0; made < cfg.n && tries < cfg.n * 8; tries++) {
    // two thirds gather into downtowns, the rest fill the ring
    const hot = r() < 0.66, core = downtown[r() * downtown.length | 0];
    let x, z;
    if (hot) { x = cx + Math.cos(core.a) * core.d + (r() - 0.5) * 420; z = cz + Math.sin(core.a) * core.d + (r() - 0.5) * 420; }
    else { const a = r() * TAU, d = r() < 0.2 ? r() * reach * 0.7 : reach + 250 + r() * 800; x = cx + Math.cos(a) * d; z = cz + Math.sin(a) * d; }
    if (roadClearance(x, z) < (isMiami ? 450 : hot ? 330 : 270)) continue; // Miami's bay reaches 420 m: build beyond it, on land
    if (isMiami) {
      if (W.farShores?.some(sh => Math.hypot(sh.x - x, sh.z - z) < 260)) continue;
      made++;
      const tall = Math.pow(r(), hot ? 1.5 : 2.4), h = 46 + tall * (hot ? 150 : 96), pick = r(), w = 16 + r() * 12;
      T = { x, z, a: r() * TAU, h, seed: r(), style: r() < 0.17 ? 1 + (r() * 3 | 0) : 0 };
      condo(pick < 0.38 ? 0 : pick < 0.6 ? 1 : pick < 0.75 ? 2 : pick < 0.83 ? 3 : 4, 0, h, w, 13 + r() * 9, false);
      continue;
    }
    if (isNyc && nearNycWaterfront(x, z)) continue;
    made++;
    const tall = Math.pow(r(), isNyc ? (hot ? 1.55 : 2.3) : hot ? 1.15 : 2.1), h = (isNyc ? 36 : 44) + tall * (cfg.top - 30) * (hot ? (isNyc ? 1.02 : 1.12) : (isNyc ? 0.58 : 0.72));
    const needle = h > 110 && r() < (cfg.needle || 0.22);
    const w = needle ? 20 + r() * 11 : (isNyc ? 21 + r() * 26 : 24 + r() * 32), d = needle ? w : (isNyc ? 19 + r() * 24 : 22 + r() * 28), a = (r() < 0.7 ? 0 : r() * 1.5) + (hot ? core.a : 0);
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
    if (roadClearance(x, z) < (isMiami ? 445 : 290) || (isNyc && nearNycWaterfront(x, z))) continue;
    made++;
    const h = 9 + r() * r() * 30, w = 18 + r() * 28, dp = 16 + r() * 22, old = W.map.theme === 'paris' || W.map.theme === 'london';
    T = { x, z, a: (ring ? a : core.a) + (r() < 0.8 ? 0 : r()), h, seed: r(), style: old || r() < 0.4 ? 1 : 2 };
    if (isMiami) T.style = 0; // dim warm rooms between slab edges, like the towers above them
    put('box', 0, 0, 0, w, h, dp, isMiami ? 11 : 0);
    if (old) { put('mansard', 0, h, 0, w, 3.5 + r() * 3, dp, 1); put('box', w * 0.28, h + 2, 0, 2, 4.5, 3, 1); }
    else if (r() < 0.4) put('box', (r() - 0.5) * w * 0.5, h, 0, w * 0.3, 3, dp * 0.4, 1);
  }
  if (cfg.tower) { // one dark landmark block stands alone on the low skyline
    T = { x: cx + reach + 620, z: cz - reach - 180, a: 0.4, h: cfg.tower, seed: 0.31, style: 3 };
    tier('box', 0, 34, cfg.tower, 46); roofKit(cfg.tower, 34, 46, 5);
  }
  if (row) buildNycWaterfront(row);
  // Waterfront far-shore skyline clusters queued by cities.js (skylineAcross):
  // real photographed facades, varied architectural silhouettes, podiums, spires & water tanks — ZERO extra draw calls!
  if (W.farShores && W.farShores.length) {
    const oldMix = { london: 0.45, paris: 0.8, rio: 0.25, miami: 0.12, sf: 0.35 }[W.map.theme] || 0.25;
    for (const sh of W.farShores) {
      if (isNyc) {
        buildNycWaterfront(sh);
        continue;
      }
      if (isMiami) { buildMiamiWaterfront(sh, W.farShores.indexOf(sh)); continue; }
      const sr = localRand(sh.seed), cc = Math.cos(sh.a), ss = -Math.sin(sh.a);
      // 26 staggered towers across 3 depth rows (front mid-rise + midtown high-rise + supertall peak)
      for (let k = 0; k < 26; k++) {
        const row = k >= 18 ? 2 : k >= 9 ? 1 : 0;
        const idx = row === 2 ? k - 18 : row === 1 ? k - 9 : k;
        const span = row === 2 ? 3.5 : 4.0;
        const uOff = (idx - span) * (row === 2 ? 42 : row === 1 ? 35 : 32) + (sr() - 0.5) * 14;
        const vOff = row === 2 ? -76 - sr() * 34 : row === 1 ? -38 - sr() * 28 : -4 - sr() * 22;
        const [wx, wz] = onQuay(sh, uOff, vOff);
        const tall = Math.pow(sr(), row === 2 ? 0.85 : row === 1 ? 1.15 : 1.55);
        const hMul = 1.16;
        const h = ((row === 2 ? 120 : row === 1 ? 74 : 40) + tall * Math.min(cfg.top * (row === 2 ? 1.12 : row === 1 ? 0.82 : 0.54), row === 2 ? 255 : row === 1 ? 175 : 115)) * hMul;
        const w = 20 + sr() * 20, d = 17 + sr() * 17;
        const style = sr() < oldMix ? 1 : sr() < 0.42 ? 0 : sr() < 0.76 ? 2 : 3;
        T = { x: wx, z: wz, a: -sh.a + (sr() < 0.82 ? 0 : (sr() - 0.5) * 0.28), h, seed: sr(), style };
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

  const uniforms = Object.assign({ uCrown: { value: C(cfg.crown) }, uNyc: { value: isNyc ? 1 : 0 }, uMi: { value: isMiami ? 1 : 0 } }, FAR_U);
  const mat = new THREE.ShaderMaterial({ vertexShader: FAR_VS, fragmentShader: FAR_FS, uniforms, extensions: { derivatives: true },
    defines: isNyc || isMiami ? { FAR_CUT: 1 } : {} }); // discard costs early depth rejection, so only the maps that cut shapes get it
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
