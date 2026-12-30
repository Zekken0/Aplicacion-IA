"""Sombreadores GLSL 3.30.

La simulación es una función pura del tiempo: el vertex shader calcula dónde
está cada partícula en el instante uT. Así la línea de tiempo puede saltar a
cualquier punto sin recalcular nada y 10 000 partículas no cargan la CPU.
"""

from .paths import LIB

PARTICLE_VS = """#version 330 core
uniform mat4 uVP; uniform vec3 uCam, uRight, uUp;
uniform float uT, uClock; uniform int uCycle, uSeed, uAmount, uBurst;
uniform int uShape, uDir, uRender; uniform ivec2 uGrid;
uniform float uLife, uLifeR, uExpl, uRadius, uShapeH, uSpeed, uSpeedR, uSpread, uGravity, uDrag;
uniform float uOrbit, uTurb, uTurbS, uSize, uSizeR, uS0, uS1, uSMid, uSMidAt, uEase, uAspect, uTaper, uStretch;
uniform mat3 uRot; uniform vec3 uPos; uniform sampler2D uNoise; uniform int uCollide;
uniform int uFrames; uniform float uArc, uThick, uSweep, uDepth, uRim, uRough;
uniform float uAngle, uAngleR, uSpin, uFadeIn, uFadeOut, uFlicker, uFlip;
uniform int uPath, uSort; uniform float uFlare, uPathRnd, uPathK, uPathR, uPathL, uPathV, uTwist, uWave, uWaveF, uWaveV; uniform sampler2D uModel;
out vec3 vPos, vObj, vN; out float vDig; out float vWorldY; out vec2 vUV; out float vU, vAlpha, vHeight, vRim; out vec2 vSeed; flat out float vFrame;
const float TAU = 6.28318530718;
//PATHLIB

uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
uint gKey;
float rnd(uint salt){ return float(pcg(gKey + salt*7919u) >> 8) / 16777216.0; }

vec3 noise3(vec3 p){
  return vec3(sin(p.y*1.7+1.3)+sin(p.z*2.3+p.x*.7+4.1)*.6+sin(p.y*4.1+p.z*1.9)*.3,
              sin(p.z*1.5+2.7)+sin(p.x*2.1+p.y*.8+0.6)*.6+sin(p.z*3.7+p.x*2.2)*.3,
              sin(p.x*1.9+5.2)+sin(p.y*2.5+p.z*.6+2.2)*.6+sin(p.x*4.3+p.y*1.6)*.3)/1.9;
}
vec3 origin(){
  float a=rnd(1u)*TAU, z=rnd(2u)*2.0-1.0, r=rnd(3u), h=rnd(4u)*uShapeH;
  vec3 s=vec3(sqrt(1.0-z*z)*vec2(cos(a),sin(a)), z).xzy;
  if(uShape==0) return vec3(0);
  if(uShape==1) return s*uRadius*pow(r,1.0/3.0);
  if(uShape==2) return s*uRadius;
  if(uShape==3) return vec3((rnd(1u)*2.0-1.0)*uRadius, h, z*uRadius);
  if(uShape==4){                       // reparto áureo: evita que se amontonen
    a=(fract(float(gl_InstanceID)*.618034)+rnd(1u)*.07)*TAU;
    return vec3(cos(a)*uRadius, h, sin(a)*uRadius);
  }
  return vec3(cos(a), 0, sin(a))*uRadius*sqrt(r)+vec3(0,h,0);
}
vec3 gP0, gV0; float gSpeed;
void setup(){
  gP0=origin();
  vec3 c=vec3(0, uShape>=3 ? gP0.y : 0.0, 0), o=gP0-c, axis;
  float zz=rnd(5u)*2.0-1.0, aa=rnd(6u)*TAU;
  vec3 any=vec3(sqrt(1.0-zz*zz)*vec2(cos(aa),sin(aa)),zz).xzy;
  vec3 radial=length(o)>1e-4 ? normalize(o) : any;
  axis = uDir==0 ? vec3(0,1,0) : uDir==1 ? vec3(0,-1,0) : uDir==2 ? radial : uDir==3 ? -radial : vec3(1,0,0);
  float ct=mix(cos(uSpread),1.0,rnd(7u)), st=sqrt(max(0.0,1.0-ct*ct)), ph=rnd(8u)*TAU;
  vec3 t=normalize(cross(axis, abs(axis.y)<.9 ? vec3(0,1,0) : vec3(1,0,0))), b=cross(axis,t);
  gSpeed=uSpeed*(1.0-uSpeedR*rnd(9u));
  gV0=(axis*ct+(t*cos(ph)+b*sin(ph))*st)*gSpeed;
}
vec3 position(float age){
  float e = uDrag>1e-3 ? (1.0-exp(-uDrag*age))/uDrag : age;
  float g = uDrag>1e-3 ? (age-e)/uDrag : .5*age*age;
  vec3 v=gV0*e;
  if(uDir==3){ float m=length(gP0-vec3(0,uShape>=3?gP0.y:0.0,0)), d=length(v); if(d>m) v*=m/max(d,1e-5); }
  vec3 p=gP0+v;
  if(uOrbit!=0.0){ float a=uOrbit*TAU*age, c=cos(a), s=sin(a); p.xz=mat2(c,-s,s,c)*p.xz; }
  if(uTurb>0.0){
    vec3 q=gP0*uTurbS+vec3(rnd(10u),rnd(11u),rnd(12u))*min(uTurbS,3.0)+uClock*.15;
    p+=(noise3(q+age*(.6+uTurbS*.5)*vec3(1,.8,1.1))-noise3(q))*uTurb*.6;
  }
  p.y-=uGravity*g;
  return p;
}
vec3 tilt(vec3 p){ return uRot*p; }
// Tiempo de contacto con el suelo: búsqueda gruesa y bisección (solo si la capa choca).
float gHit=-1.0;
float worldY(float t){ return (uRot*position(t)).y+uPos.y; }
void findHit(float age, float rest){
  if(uCollide==0) return;
  float dt=age/20.0, prev=worldY(0.0);
  for(int i=1;i<=20;i++){
    float t=dt*float(i), y=worldY(t);
    if(y<rest&&y<prev){
      float a=t-dt, b=t; for(int j=0;j<7;j++){ float m=(a+b)*.5; if(worldY(m)<rest&&worldY(m+.001)<worldY(m)) b=m; else a=m; }
      gHit=b; return;
    }
    prev=y;
  }
}
// Posición final en el mundo, con bote y deslizamiento.
vec3 place(float t){
  if(gHit<0.0||t<=gHit) return uRot*position(t)+uPos;
  vec3 h=uRot*position(gHit)+uPos, v=(uRot*position(gHit)-uRot*position(max(gHit-.01,0.0)))/.01;
  float d=t-gHit, k=uCollide==2?.45:.15;
  h.xz+=v.xz*k*(1.0-exp(-4.0*d))/4.0;
  if(uCollide==2){ float g=max(uGravity,2.0), u0=min(-v.y,12.0)*.35; h.y+=max(0.0,u0*d-.5*g*d*d); }
  return h;
}
float restTime(float t){ return gHit<0.0?t:min(t,gHit+(uCollide==2?.35:.03)); }
mat3 turn(vec3 a, float r){ float c=cos(r), s=sin(r), k=1.0-c;
  return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s, a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s, a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k); }

void main(){
  int id=gl_InstanceID; float fi=float(id)/float(uAmount);
  float birth=fi*uLife*(1.0-uExpl), age; int k;
  if(uBurst==1){ k=uCycle; age=uT-birth; }
  else { float x=(uT-birth)/uLife; k=int(floor(x)); age=fract(x)*uLife; if(x<0.0) age=-1.0; }
  gKey=pcg(uint(id)+pcg(uint(k)*1973u+uint(uSeed)*9277u));
  float life=uLife*(1.0-uLifeR*rnd(0u)*.95);
  gl_Position=vec4(2,2,2,1); vUV=vec2(0); vU=0.0; vAlpha=0.0; vSeed=vec2(0); vFrame=0.0; vHeight=.5; vRim=0.0; vWorldY=0.0; vPos=vec3(0); vObj=vec3(0); vDig=0.0; vN=vec3(0,1,0);
  if(age<0.0||age>=life) return;
  setup();
  float u=age/life;
  int cell=gl_VertexID/6, cx=cell%uGrid.x, cy=cell/uGrid.x;
  vec2 corner[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));
  vec2 uv=(vec2(cx,cy)+corner[gl_VertexID%6])/vec2(uGrid);
  float ue=1.0-pow(1.0-u,uEase), uu=u;
  float animatedScale=mix(uS0,uS1,ue);
  float middle=uSMidAt*.01;
  if(middle>0.0){
    if(u<=middle){ float seg=u/middle; animatedScale=mix(uS0,uSMid,1.0-pow(1.0-seg,uEase)); }
    else { float seg=(u-middle)/(1.0-middle); animatedScale=mix(uSMid,uS1,1.0-pow(1.0-seg,uEase)); }
  }
  float s=uSize*(1.0-uSizeR*rnd(13u)*.9)*animatedScale;
  findHit(age, uRender==8?s*.28:s*.1);
  float ang=uAngle+(rnd(14u)-.5)*TAU*uAngleR+uSpin*restTime(age)*(uAngleR>0.0&&rnd(15u)<.5?-1.0:1.0);
  float ca=cos(ang), sa=sin(ang); vec2 q=uv-.5;
  vec3 off=uPos, P=position(age), C=place(age), W; float extra=1.0; vHeight=uv.y;
  if(uRender==0){
    vec2 r=vec2(q.x, q.y*uAspect)*s; r=vec2(r.x*ca-r.y*sa, r.x*sa+r.y*ca);
    W=C+uRight*r.x+uUp*r.y;
  } else if(uRender==1){
    vec3 v=(place(age+.004)-place(max(age-.004,0.0)))/(age<.004?.004+age:.008);
    float sp=length(v); vec3 d=sp>1e-4?v/sp:uUp;
    vec3 c=C, side=cross(d,normalize(uCam-c)); float sl=length(side); side=sl>1e-3?side/sl:uRight;
    W=c+side*q.x*s+d*q.y*(s*uAspect+sp*uStretch);
  } else if(uRender==2){
    vec2 r=vec2(q.x, q.y*uAspect)*s; r=vec2(r.x*ca-r.y*sa, r.x*sa+r.y*ca);
    W=tilt(P+vec3(r.x,0.0,-r.y))+off+vec3(0,.01,0);
  } else if(uRender==3){
    float back=(1.0-uv.y)*uStretch, ta=max(age-back,0.0);
    vec3 c=tilt(position(ta))+off, n=tilt(position(ta+.01))+off, d=n-c;
    d=length(d)>1e-5?normalize(d):uUp;
    vec3 side=cross(d,normalize(uCam-c)); float sl=length(side); side=sl>1e-3?side/sl:uRight;
    W=c+side*q.x*s*(.15+.85*uv.y); extra=uv.y*uv.y*(age<back?0.0:1.0);
  } else if(uRender==6){                 // arco: x recorre el tajo, y va del interior al filo
    float a=ang+uArc*(uv.x-.5), w=uThick*pow(max(sin(3.14159265*clamp(uv.x,.02,.98)),0.0),.6);
    float r=s*.5*(1.0-w*(1.0-uv.y));
    W=tilt(P+vec3(cos(a)*r,0,-sin(a)*r))+off;
    uu=(u-uv.x*uSweep)/(1.0-uSweep);       // cada punto vive desde que pasa la hoja
    extra=uu<0.0?0.0:(1.0+1.6*exp(-uu*12.0))*smoothstep(0.0,.06,uv.x)*smoothstep(1.0,.94,uv.x);
    uu=clamp(uu,0.0,1.0);
  } else if(uRender==7){                 // terreno: hueco, borde y transición
    float a=uv.x*TAU, r=uv.y; vec2 d=vec2(cos(a),sin(a))*r;
    float grow=clamp(s/max(uSize,1e-3),0.0,1.0), life=1.0-smoothstep(1.0-max(uFadeOut,1e-3),1.0,u);
    float n=textureLod(uNoise,d*uSize*.16+vec2(rnd(16u),rnd(17u)),0.0).a-.5;
    float n2=textureLod(uNoise,d*uSize*.55+vec2(rnd(17u),rnd(16u)),0.0).a-.5, rr=r*(1.0+n*uRough*.5);
    float h=-uDepth*(1.0-smoothstep(0.0,.58,rr))+uRim*exp(-pow((rr-.64)/.14,2.0))*(1.0+n2*uRough*2.6);
    h+=n2*uRough*(uDepth+uRim)*.35*(1.0-smoothstep(.6,.95,r));
    h*=grow*life*(1.0-smoothstep(.8,1.0,r));
    vDig=clamp(-h/max(uDepth,.05),0.0,1.0);
    W=tilt(P+vec3(d.x*s*.5,h,-d.y*s*.5))+off+vec3(0,.006,0);
    extra=1.0-smoothstep(.72,.98,r+n*.25);
    uv=d*.5+.5;
  } else if(uRender==8){                 // bloque: esfera de pocas caras, deformada por instancia
    ivec2 g=ivec2(round(uv*vec2(uGrid))); g.x%=uGrid.x; bool pole=g.y==0||g.y==uGrid.y;
    uint vk=pcg(gKey+uint(pole?97*g.y:g.x*13+g.y*131)); float hr=float(vk>>8)/16777216.0;
    float a=float(g.x)/float(uGrid.x)*TAU, t=(float(g.y)/float(uGrid.y)-.5)*3.14159265;
    vec3 n=vec3(cos(t)*cos(a),sin(t),cos(t)*sin(a)); n/=mix(1.0,max(abs(n.x),max(abs(n.y),abs(n.z))),.7);
    vec3 l=n*s*.5*(.72+.4*hr); l.y*=uAspect; vObj=l;
    if(uAngleR>0.0) l=turn(normalize(vec3(rnd(20u),rnd(21u),rnd(22u))-.5),ang)*l;
    else { vec3 y=length(gV0)>1e-3?normalize(gV0):vec3(0,1,0), x=normalize(cross(y,vec3(.31,.2,.93))); l=mat3(x,y,cross(x,y))*turn(vec3(0,1,0),rnd(20u)*TAU)*l; }
    W=C+uRot*l;
  } else if(uRender==9){                 // cubo suelto o eslabón de una cadena
    int f=gl_VertexID/6; vec2 c=corner[gl_VertexID%6]-.5; vec3 l;
    l = f<2 ? vec3(c.x,c.y,.5) : f<4 ? vec3(.5,c.x,c.y) : vec3(c.y,.5,c.x); if(f%2==1) l=-l;
    vObj=l; l.y*=uAspect; uv=c+.5;
    if(uPath>0){
      float sp=curve_head(uPath,age,uPathV,0.0)-fi*uPathL; vec3 p,t,b,n;
      if(!curve_closed(uPath)) extra=step(0.0,sp);
      curve_frame(uPath,sp,uPathR,uWave,uWaveF,uClock*uWaveV*TAU,p,t,b,n);
      l=turn(vec3(1,0,0),ang+uTwist*TAU*fi)*(l*s);
      W=C+uRot*(p+t*l.x+n*l.y+b*l.z);
    } else {
      l=turn(uAngleR>0.0?normalize(vec3(rnd(20u),rnd(21u),rnd(22u))-.5):vec3(0,1,0),ang)*(l*s);
      W=C+uRot*l;
    }
  } else if(uRender==10){                // cinta: los pliegues juntan las líneas y las hacen brillar
    vec3 p; float r1=mix(1.0,.55+.75*rnd(23u),uPathRnd), r2=mix(1.0,.7+.6*rnd(24u),uPathRnd), g=curve_ribbon(uPath,uv.x,uv.y,s,uPathR*r1,uPathL,curve_head(uPath,age,uPathV*r2,fi),ang+uTwist*TAU*uv.x,uWave,uWaveF,uClock*uWaveV*TAU*.5,rnd(19u),p);
    W=C+uRot*p; extra=g;
  } else if(uRender==11){                // modelo 3D: cada vértice se ancla a un punto del recorrido
    int i=gl_VertexID*3; vec4 m0=texelFetch(uModel,ivec2(i%1536,i/1536),0), m1=texelFetch(uModel,ivec2((i+1)%1536,(i+1)/1536),0), m2=texelFetch(uModel,ivec2((i+2)%1536,(i+2)/1536),0);
    mat3 yw=turn(vec3(0,1,0),ang);
    if(uPath==0){ W=C+uRot*(yw*(m0.xyz*vec3(1,uAspect,1)*s)); vN=uRot*(yw*m1.xyz); }
    else {
      float r1=mix(1.0,.55+.75*rnd(23u),uPathRnd), r2=mix(1.0,.7+.6*rnd(24u),uPathRnd), a=m0.w, K=uPathK*r1;
      float sp=curve_head(uPath,age,uPathV*r2,fi)-a*uPathL, ph=uClock*uWaveV*TAU+rnd(25u)*TAU*uPathRnd; vec3 p,t,b,n;
      float bend=uSort==1?1.0-min(a,1.0):smoothstep(-.1,.35,a+.05);
      curve_frame(uPath,sp,uPathR*r1,uWave*bend,uWaveF,ph,p,t,b,n);
      float open=curve_closed(uPath)?1.0:smoothstep(-.002,.03,sp);
      vec3 l=m0.xyz*K*s*vec3(open,open,1.0);
      float sw=m1.w*K*.05; l+=vec3(sin(ph*1.6+m0.z*46.0+m0.x*60.0),cos(ph*1.3+m0.z*38.0+m0.y*50.0),0)*sw;
      W=C+uRot*(yw*(p+b*l.x+n*l.y+t*l.z)); vN=uRot*(yw*(b*m1.x+n*m1.y+t*m1.z)); extra=open>.01?1.0:0.0; vDig=a;
    }
    vObj=m2.xyz; uv=vec2(m2.z,m0.w);
  } else if(uRender==12){                // tornado: embudo con escalones y vaivén
    float a=uv.x*TAU+ang, side, r=tornado_radius(uv.y,a,uTaper,uFlare,uWave,uWaveF,uClock*uWaveV*TAU)*s*.5, H=s*uAspect;
    vec2 o=tornado_axis(uv.y,uWave,uClock*uWaveV*TAU)*s; vec3 l=vec3(cos(a)*r+o.x,uv.y*H,sin(a)*r+o.y);
    vec3 n=normalize(vec3(cos(a),-(uTaper-1.0)*.4/max(uAspect,.05),sin(a)));
    W=tilt(P+l)+off; n=tilt(n); vRim=abs(dot(n,normalize(uCam-W))); uv.x+=uv.y*uTwist;
  } else {
    float a=uv.x*TAU+ang; vec3 l,n;
    if(uRender==4){ float t=(uv.y-.5)*3.14159265; n=vec3(cos(t)*cos(a),sin(t),cos(t)*sin(a)); l=n*s*.5; l.y*=uAspect; }
    else { float w=mix(1.0,uTaper,uv.y)*s*.5; l=vec3(cos(a)*w,uv.y*s*uAspect,sin(a)*w);
           n=normalize(vec3(cos(a),(1.0-uTaper)*.5/max(uAspect,.05),sin(a))); }
    W=tilt(P+l)+off; n=tilt(n);
    vRim=abs(dot(n,normalize(uCam-W)));
  }
  vPos=W; vUV=uv; vU=u=uu; vSeed=vec2(rnd(16u),rnd(17u));
  float f=smoothstep(0.0,max(uFadeIn,1e-4),u+(uFadeIn<=0.0?1.0:0.0))*(uFadeOut<=0.0?1.0:1.0-smoothstep(1.0-uFadeOut,1.0,u));
  float fl=.5+.5*sin(uClock*23.0+vSeed.x*50.0)*sin(uClock*37.0+vSeed.y*70.0+1.0);
  vAlpha=f*extra*(1.0-uFlicker*fl);
  float N=float(uFrames);
  vFrame=uFlip<=0.0 ? floor(rnd(18u)*N) : uFlip>1.0 ? mod(u*uFlip*N+floor(rnd(18u)*N),N) : min(u*uFlip*N,N-1.001);
  vWorldY=W.y; gl_Position=uVP*vec4(W,1);
}
""".replace("//PATHLIB", LIB)

# Color del cubo y del dragón: el mismo texto se usa al exportar a Godot.
SOLID_LIB = """
vec3 cube_color(vec3 o, vec3 n, vec3 v, vec3 l, vec3 edge, vec3 lit, vec3 dark, float power) {
	if (dot(n, v) < 0.0) n = -n;
	vec3 q = abs(o) * 2.0;
	float hi = max(q.x, max(q.y, q.z));
	float mid = max(min(q.x, q.y), max(min(q.x, q.z), min(q.y, q.z)));
	float e = smoothstep(0.84, 0.92, mid);
	float d = smoothstep(-0.35, 0.95, dot(n, l));
	vec3 r = reflect(-v, n);
	float s = pow(max(dot(r, l), 0.0), 12.0);
	return mix(dark * 0.60, lit * 0.95, smoothstep(0.35, 0.95, d)) * (0.60 + 0.40 * hi) + (edge * (0.35 + 0.65 * d) * e * 0.7 + edge * s * 0.6) * power;
}
vec3 dragon_color(vec3 k, float run, vec3 n, vec3 v, vec3 l, vec3 body, vec3 mane, vec3 horn, float power) {
	if (dot(n, v) < 0.0) n = -n;
	float part = floor(k.x + 0.5);
	float d = 0.20 + 0.80 * smoothstep(-0.40, 1.0, dot(n, l));
	float rim = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.4);
	float spec = pow(max(dot(normalize(l + v), n), 0.0), 36.0);
	vec3 c;
	vec3 glow = mix(mane, vec3(1.0), 0.25);
	if (part < 0.5) {
		float belly = smoothstep(0.62, 0.86, abs(k.z - floor(k.z) - 0.5) * 2.0);
		vec2 g = vec2(k.z * 16.0, run * 150.0);
		g.x += 0.5 * mod(floor(g.y), 2.0);
		vec2 f = fract(g) - vec2(0.5, 0.0);
		float m = smoothstep(0.30, 0.62, length(f * vec2(1.0, 0.62))) * step(0.004, run);
		c = body * mix(vec3(0.62, 0.55, 0.80), vec3(1.0), 0.5 + 0.5 * sin(run * 21.0 + k.z * 6.28)) * (1.0 - m * 0.55) * d;
		c = mix(c, mix(body, vec3(1.0), 0.45) * d * (0.72 + 0.28 * smoothstep(0.15, 0.5, abs(fract(run * 75.0) - 0.5) * 2.0)), belly * 0.75);
		c += mane * m * (1.0 - belly) * 0.42 * power * (0.35 + 0.65 * d);
		c += (vec3(1.0) * spec * 0.55 + mix(body, glow, 0.6) * rim * 0.85) * power;
	} else if (part < 1.5) {
		float vein = 0.5 + 0.5 * sin(k.z * 25.0 + k.y * 6.0);
		c = mix(body * 0.42, mane, smoothstep(0.05, 0.85, k.y)) * d * (0.80 + 0.35 * vein);
		c += glow * (rim * 0.55 + smoothstep(0.55, 1.0, k.y) * 0.45) * power + vec3(spec * 0.35);
	} else if (part < 2.5) {
		c = horn * d * 0.9 + (horn * rim * 0.8 + vec3(1.0, 0.95, 0.8) * spec * 1.2) * power;
	} else if (part < 3.5) {
		c = mix(vec3(1.0), glow, rim) * 3.2 * power;
	} else if (part < 4.5) {
		c = vec3(1.0, 0.96, 0.88) * (d + spec * 0.6);
	} else if (part < 5.5) {
		c = vec3(0.30, 0.03, 0.05) * d + mane * 0.35 * power;
	} else if (part < 6.5) {
		// superficie lisa con vetas: base encendida, cuerpo y puntas claras
		float up = clamp(k.y, 0.0, 1.0);
		float vein = 0.5 + 0.5 * sin(k.z * 37.7 + sin(up * 23.0) * 1.5);
		vec3 skin = mix(body, mix(body, horn, 0.55), smoothstep(0.45, 1.0, up)) * (0.55 + 0.55 * vein);
		skin = mix(skin, horn, smoothstep(1.02, 1.2, k.y) * 0.8);
		float root = (1.0 - smoothstep(0.0, 0.55, up));
		c = skin * d + mane * root * (0.25 + 0.6 * d) * (0.5 + 0.5 * vein) * power;
		c += (mix(body, mane, 0.6) * rim * 0.75 + vec3(spec * 0.35)) * power;
	} else {
		c = mix(mane, vec3(1.0), 0.25 + 0.35 * abs(dot(n, v))) * (0.9 + 0.8 * abs(dot(n, v))) * power;
	}
	return c;
}
"""

PARTICLE_FS = """#version 330 core
in vec3 vPos, vObj, vN; in float vDig; in float vWorldY; in vec2 vUV; in float vU, vAlpha, vHeight, vRim; in vec2 vSeed; flat in float vFrame;
uniform sampler2D uTex, uNoise; uniform vec3 uC0, uC1, uC2;
uniform float uOpacity, uEmit, uCore, uErosion, uErosionSoft, uDistort, uFresnel, uEnds, uAdd, uClock;
uniform vec2 uScroll, uTile; uniform int uFlipbook, uRender;
out vec4 frag;
uniform vec2 uCells; uniform float uFlip, uHeat; uniform sampler2D uSurf; uniform int uSurface;
uniform float uToon, uDisp; uniform int uGrad, uMasked; uniform sampler2D uMask; uniform int uRefract; uniform sampler2D uScene;
uniform int uWorld; uniform float uWorldYaw; uniform sampler2D uPano; uniform vec3 uCam;
vec3 world(vec2 wobble){               // panorama visto en la dirección de la mirada: queda infinitamente lejos
  vec3 d=normalize(vPos-uCam); d.xy+=wobble; d=normalize(d);
  return textureLod(uPano,vec2(atan(d.z,d.x)/6.2831853+uWorldYaw,.5+asin(clamp(d.y,-1.0,1.0))/3.14159265),0.0).rgb;
}
vec2 cell(vec2 uv, float f){
  float i=mod(floor(f),uCells.x*uCells.y);
  return (vec2(mod(i,uCells.x),uCells.y-1.0-floor(i/uCells.x))+clamp(uv,.006,.994))/uCells;
}
float next(float f){ return uFlip>1.0 ? f+1.0 : min(f+1.0,uCells.x*uCells.y-1.0); }
vec4 surface(vec3 n){
  if(uRender==7) return texture(uSurf,vPos.xz*.3);
  vec3 w=pow(abs(normalize(vObj)),vec3(5.0)); w/=w.x+w.y+w.z; vec3 q=vObj*.55+vSeed.xyx;
  return texture(uSurf,q.zy)*w.x+texture(uSurf,q.xz)*w.y+texture(uSurf,q.xy)*w.z;
}
//SOLIDLIB
void main(){
  if(vAlpha<=0.0||((uRender==4||uRender==8)&&vWorldY<0.0)) discard;   // esferas y bloques se cortan en el suelo
  if(uRender==9||uRender==11){
    float n=texture(uNoise,uRender==9?vSeed+vObj.xy*.3:vec2(vUV.x*2.0,vUV.y*9.0)).a, al=clamp(vAlpha,0.0,1.0)*uOpacity;
    float th=max(1.0-al,uErosion*vU*(1.0+uErosionSoft)-uErosionSoft), glow=1.0-smoothstep(0.0,.10,n-th*1.02);
    if(n<th*1.02||vAlpha<=0.0||vWorldY<0.0) discard;     // aparece y desaparece deshaciéndose
    vec3 v=normalize(uCam-vPos), L=normalize(vec3(.45,.8,.55)), c;
    if(uRender==9){ c=cube_color(vObj,normalize(cross(dFdx(vPos),dFdy(vPos))),v,L,uC0,uC1,uC2,uEmit); }
    else c=dragon_color(vObj,vDig,normalize(vN),v,L,uC0,uC1,uC2,uEmit);
    frag=vec4(c+uC1*glow*step(.001,th)*uEmit*1.6,1); return;
  }
  if(uRender==7||uRender==8){            // superficies sólidas: caras planas con luz
    vec3 n=normalize(cross(dFdx(vPos),dFdy(vPos))); if(n.y<0.0&&uRender==7) n=-n;
    float grain=texture(uNoise,uRender==7?vPos.xz*.35:vPos.xy*.5+vSeed).a;
    vec4 sf=vec4(.5,.5,.5,0);
    if(uSurface>0){
      sf=surface(n); if(uSurface==1) sf.a=0.0;   // solo la lava emite luz
      float h=dot(sf.rgb,vec3(.333));
      vec3 sx=dFdx(vPos), sy=dFdy(vPos), r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1);
      n=normalize(abs(det)*n-.05*sign(det)*(dFdx(h)*r1+dFdy(h)*r2)); grain=.5;
    }
    vec3 ramp=vU<.5?mix(uC0,uC1,vU*2.0):mix(uC1,uC2,vU*2.0-1.0);
    float lit=.32+.85*max(dot(n,normalize(vec3(.45,.75,.5))),0.0)+.18*max(-n.x,0.0);
    float al=min(1.0,vAlpha*uOpacity*(uRender==8?1.6:1.0));
    vec3 c=(uRender==7?uC0:ramp)*sf.rgb*2.0*(.65+.7*grain)*lit;
    if(uRender==7){                      // fisuras: del color medio al final al enfriarse
      float g=texture(uTex,vUV).a; c*=1.0-.55*vDig;
      c+=mix(uC1,uC2,smoothstep(0.0,.8,vU))*g*uEmit*(1.0-smoothstep(.25,1.0,vU)*.85);
    } else c*=uEmit;
    c+=sf.rgb*sf.a*2.0*uEmit*(1.0-smoothstep(.3,1.0,vU)*.9);   // superficies con luz propia
    if(al<.01) discard;
    frag=vec4(c*al,al); return;
  }
  vec2 uv=vUV*uTile-uScroll*uClock;
  if(uDistort>0.0) uv+=(vec2(texture(uNoise,vUV*.7+vec2(vSeed.x,-uClock*.35)).a,
                            texture(uNoise,vUV*.7+vec2(uClock*.13,vSeed.y-uClock*.27)).a)-.5)*uDistort*.6;
  if(uTile==vec2(1)&&uScroll==vec2(0)&&uFlipbook==0) uv=clamp(uv,.004,.996);   // sin mosaico, la distorsión no trae el borde contrario
  if(uRender==6) uv.y=clamp(uv.y,.01,.99);   // el filo no debe repetirse por arriba
  // Los flipbooks no usan mipmaps: evita que se mezclen cuadros vecinos.
  vec4 t = uFlipbook==1 ? mix(textureLod(uTex,cell(fract(uv),vFrame),0.0),textureLod(uTex,cell(fract(uv),next(vFrame)),0.0),FRAMEMIX)
                        : texture(uTex,uv);
  vec3 split=vec3(1);
  if(uDisp>0.0&&uFlipbook==0){           // prisma: cada color se lee a una escala un poco distinta
    vec2 o=uTile==vec2(1)?(uv-.5)*uDisp*.075:vec2(uDisp*.02,uDisp*.03);
    vec4 tr=texture(uTex,uv+o), tb=texture(uTex,uv-o); split=vec3(tr.a,t.a,tb.a); t=max(t,max(tr,tb)); split/=max(t.a,1e-3);
  }
  float a=t.a;
  if(uMasked==1) a*=texture(uMask,vUV).a;
  if(uErosion>0.0){
    float n=texture(uNoise,vUV*.8+vSeed).a, th=uErosion*vU*(1.0+uErosionSoft)-uErosionSoft;
    a*=smoothstep(th,th+uErosionSoft,n);
  }
  if(uRender==4||uRender==5||uRender==12){
    float rim=pow(1.0-clamp(vRim,0.0,1.0),2.2);
    a*= uFresnel>=0.0 ? mix(1.0,rim+.06,uFresnel) : mix(1.0,pow(clamp(vRim,0.0,1.0),1.6),-uFresnel);
    a*= mix(1.0,smoothstep(0.0,.12,vHeight)*(1.0-smoothstep(.35,1.0,vHeight)),uEnds);
  }
  if(uRender!=2&&uRender!=4&&uRender!=7&&uRender!=10) a*=smoothstep(-.14,.02,vWorldY);   // se funde al tocar el suelo
  if(uToon>0.0){                         // bandas de color con borde nítido
    float w=fwidth(a)*.75+.012;
    a=mix(a,.52*smoothstep(.24-w,.24+w,a)+.48*smoothstep(.56-w,.56+w,a),uToon);
    t.rgb=mix(t.rgb,(floor(t.rgb*2.99)+.5)/2.5,uToon);
  }
  if(uRefract==1){                       // desplaza la imagen de detrás según la pendiente de la textura
    vec2 px=vec2(textureSize(uScene,0)); float m=a*vAlpha*uOpacity;
    vec2 g=vec2(dFdx(m),dFdy(m));
    if(uFlipbook==0){                    // pendiente en la textura llevada a pantalla: sin ruido de píxel
      const float e=.025; vec2 d=vec2(texture(uTex,uv+vec2(e,0)).a-texture(uTex,uv-vec2(e,0)).a, texture(uTex,uv+vec2(0,e)).a-texture(uTex,uv-vec2(0,e)).a)/(2.0*e);
      g=vec2(dot(d,dFdx(vUV*uTile)),dot(d,dFdy(vUV*uTile)))*vAlpha*uOpacity;
    }
    g*=px.y*.02; g/=1.0+length(g);
    float k=smoothstep(0.0,.12,m); if(k<.01) discard;
    float reach=min(.06,.08/max(length(vec2(dFdx(vUV.x),dFdy(vUV.x)))*px.y,1e-4));   // proporcional al tamaño en pantalla
    vec2 o=g*uEmit*reach*vec2(px.y/px.x,1.0), s=gl_FragCoord.xy/px;
    vec3 c=vec3(texture(uScene,s-o*1.15).r,texture(uScene,s-o).g,texture(uScene,s-o*.85).b);
    frag=vec4(c*k,k); return;
  }
  if(uWorld==1){
    vec2 w=uDistort>0.0?(vec2(texture(uNoise,vUV*1.3+vec2(uClock*.06,0)).a,texture(uNoise,vUV*1.3+vec2(.4,uClock*.07)).a)-.5)*uDistort*.35:vec2(0);
    vec3 c=(vU<.5?mix(uC0,uC1,vU*2.0):mix(uC1,uC2,vU*2.0-1.0))*world(w)*uEmit; a*=vAlpha*uOpacity;
    if(a<.002) discard;
    frag=vec4(c*a,a*uAdd); return;
  }
  if(uDistort>0.0&&uTile==vec2(1)&&uScroll==vec2(0)&&uFlipbook==0&&(uRender==0||uRender==2)){   // el brillo desplazado no se corta en el borde del plano
    vec2 m=min(vUV,1.0-vUV); a*=smoothstep(0.0,.07,min(m.x,m.y));
  }
  float body=a; a*=vAlpha*uOpacity;
  if(a<.002) discard;
  float cu=uGrad==0?vU:uRender==4||uRender==5||uRender==12?vHeight:uRender==6||uRender==10?vUV.x:uRender==3?1.0-vUV.y:min(1.0,length(vUV-.5)*2.0);
  vec3 c=cu<.5?mix(uC0,uC1,cu*2.0):mix(uC1,uC2,cu*2.0-1.0);
  float heat=max(t.r,max(t.g,t.b))*smoothstep(0.0,.9,t.a);
  c=mix(c,heat<.5?mix(uC2,uC1,heat*2.0):mix(uC1,uC0,heat*2.0-1.0),uHeat);
  c=mix(c,vec3(1),uCore*smoothstep(.45,1.0,body)*(1.0-vU*.6))*mix(t.rgb,vec3(1),uHeat*.6)*uEmit;
  frag=vec4(c*split*a, min(1.0,a*uAdd));            // alfa premultiplicado: 0 = suma pura
}
""".replace("//SOLIDLIB", SOLID_LIB).replace("FRAMEMIX", "uFlipMix*fract(vFrame)").replace("uniform vec2 uScroll", "uniform float uFlipMix; uniform vec2 uScroll")

SCREEN_VS = """#version 330 core
out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.0-1.0,0,1); }
"""
DOWN_FS = """#version 330 core
in vec2 uv; out vec4 o; uniform sampler2D uSrc; uniform vec2 uPx; uniform int uFirst;
vec3 s(vec2 d){ vec3 c=texture(uSrc,uv+d*uPx).rgb; if(uFirst==1){ float m=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,1.6,m); c=min(c,vec3(24)); } return c; }
void main(){ o=vec4((s(vec2(0))*4.0+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))/8.0,1); }
"""
UP_FS = """#version 330 core
in vec2 uv; out vec4 o; uniform sampler2D uSrc; uniform vec2 uPx;
vec3 s(float x,float y){ return texture(uSrc,uv+vec2(x,y)*uPx).rgb; }
void main(){ o=vec4((s(-1,-1)+s(1,-1)+s(-1,1)+s(1,1)+2.0*(s(0,-1)+s(0,1)+s(-1,0)+s(1,0))+4.0*s(0,0))/16.0,1); }
"""
FINAL_FS = """#version 330 core
in vec2 uv; out vec4 o; uniform sampler2D uSrc, uBloom; uniform float uAmt, uFlash, uChroma;
vec3 scene(vec2 p){ return texture(uSrc,p).rgb+texture(uBloom,p).rgb*uAmt; }
void main(){
  vec3 c=scene(uv);
  if(uChroma>.002){ vec2 d=(uv-.5)*uChroma*.05; c=vec3(scene(uv+d).r,scene(uv).g,scene(uv-d).b)*.6+vec3(scene(uv+d*2.0).r,scene(uv).g,scene(uv-d*2.0).b)*.4; }
  // Comprime por el canal más fuerte para conservar el tono; solo la luz extrema tiende a blanco.
  float m=max(c.r,max(c.g,c.b)), k=.65, n=m<k?m:k+(1.0-k)*(1.0-exp(-(m-k)/(1.0-k)*.45));
  c*=n/max(m,1e-4); c=mix(c,vec3(n),.75*smoothstep(1.6,9.0,m));
  if(uFlash>0.0){                        // fotograma de impacto: dos tonos
    float l=dot(texture(uSrc,uv).rgb,vec3(.3,.55,.15));
    c=mix(c,mix(vec3(.93,.94,.97),vec3(.02,.02,.04),smoothstep(.16,.22,l)),uFlash);
  }
  o=vec4(c,1);
}
"""
GROUND_VS = """#version 330 core
uniform mat4 uVP; out vec2 p;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.0-1.0; p=q*30.0; gl_Position=uVP*vec4(p.x,-.002,p.y,1); }
"""
GROUND_FS = """#version 330 core
in vec2 p; out vec4 o; uniform vec3 uBg; uniform float uGridOn;
float ln(vec2 q){ vec2 g=abs(fract(q-.5)-.5)/fwidth(q); return 1.0-min(min(g.x,g.y),1.0); }
void main(){
  float r=length(p), f=exp(-r*.16);
  vec3 base=uBg*.75+vec3(.028,.034,.045);
  vec3 c=base+vec3(.12,.16,.22)*(ln(p)*.35+ln(p/5.0)*.5)*uGridOn*f;
  o=vec4(mix(uBg,c,smoothstep(0.0,.9,f*1.4)),1);
}
"""
DUMMY_VS = """#version 330 core
uniform mat4 uVP; out vec3 n; out float h;
void main(){                                        // silueta de 1,8 m por revolución
  int c=gl_VertexID/6, x=c%24, y=c/24;
  vec2 k[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));
  vec2 q=vec2(x,y)+k[gl_VertexID%6];
  float R[13]=float[13](.10,.13,.12,.15,.19,.16,.20,.21,.07,.12,.135,.09,0.0);
  float H[13]=float[13](0.0,.05,.45,.8,.95,1.12,1.32,1.45,1.53,1.60,1.70,1.79,1.82);
  int i=int(q.y); float a=q.x/24.0*6.2831853;
  vec3 p=vec3(cos(a)*R[i],H[i],sin(a)*R[i]*.75); n=vec3(cos(a),(H[i]-1.0)*.3,sin(a)); h=H[i];
  gl_Position=uVP*vec4(p,1);
}
"""
DUMMY_FS = """#version 330 core
in vec3 n; in float h; out vec4 o; uniform vec3 uCam;
void main(){ vec3 N=normalize(n); float l=.5+.5*dot(N,normalize(vec3(.4,.8,.5))); float r=pow(1.0-abs(dot(N,normalize(uCam))),3.0);
  o=vec4(vec3(.13,.16,.21)*(.35+l)+vec3(.10,.14,.2)*r,1); }
"""
