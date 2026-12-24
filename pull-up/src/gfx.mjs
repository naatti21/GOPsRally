// WebGL 2 drawing: terrain, cloud sea, trees, flyer, water and the finishing pass.
import {S,NX,NZ,X0,SUN,farHeight,random,mix} from "./world.mjs";
const LEN=(NZ-1)*S;
const HEAD="#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n";
const v3=a=>`vec3(${a.map(x=>x.toFixed(5)).join(",")})`;
const COMMON=`
const vec3 SUN=${v3(SUN)};const vec3 SUNC=vec3(5.6,3.95,2.55);const vec3 SKYC=vec3(.52,.74,1.18);
uniform sampler2D uN;uniform vec3 uEye;uniform float uTime;
// Sun shadows of trees, bridges and arches, from one map that is redrawn now and then.
uniform highp sampler2DShadow uShade;uniform mat4 uSM;
float sunAt(vec3 p,float bias){vec3 q=(uSM*vec4(p,1.)).xyz;float e=max(abs(q.x),abs(q.y));if(e>.995)return 1.;q=q*.5+.5;q.z-=bias;float s=0.,k=.75/2048.;s+=texture(uShade,q+vec3(-k,-k*.4,0.));s+=texture(uShade,q+vec3(k*.4,-k,0.));s+=texture(uShade,q+vec3(k,k*.4,0.));s+=texture(uShade,q+vec3(-k*.4,k,0.));return mix(s*.25,1.,smoothstep(.86,.99,e));}
const float CY=1255.,CT=30.;
float cdf(float y){return 1./(1.+exp(clamp(-(y-CY)/CT,-30.,30.)));}
vec3 skyCol(vec3 d){
  float y=max(d.y,0.),mu=max(dot(d,SUN),0.);vec3 c=mix(vec3(.80,.72,.70),vec3(.13,.27,.60),1.-exp(-y*4.2));
  c=mix(c,vec3(1.75,1.02,.52),pow(mu,5.)*.62*exp(-y*1.8));c+=vec3(1.9,1.25,.65)*pow(mu,48.)*.75+vec3(3.,2.4,1.6)*pow(mu,700.)*2.;return c;
}
float puff(vec2 p){vec2 q=p+uTime*vec2(5.,2.);q=mat2(.8,.6,-.6,.8)*q;return texture(uN,q/5200.).r*.56+texture(uN,q.yx/1500.+.3).r*.32+texture(uN,q/430.).r*.12;}
// Air between the eye and a point: blue haze, warm toward the sun, and the sea of cloud.
vec3 air(vec3 c,vec3 p,float far){
  vec3 d=p-uEye;float L=length(d);d/=L;float mu=max(dot(d,SUN),0.),dy=p.y-uEye.y;
  float k=1./1100.,H=abs(dy)<1.?exp(-uEye.y*k):(exp(-uEye.y*k)-exp(-p.y*k))/(k*dy);
  float f=1.-exp(-L*(.00003+.000165*H));vec3 hz=mix(vec3(.46,.58,.80),vec3(1.7,1.08,.62),pow(mu,4.)*.8);
  c=mix(c,hz,f*.93);
  float t=abs(d.y)<1e-4?0.:(CY-uEye.y)/d.y;float cap=60.+abs(CY-uEye.y)*13.,T=t<cap?max(t,0.):cap*exp(1.-t/cap);vec2 q=uEye.xz+d.xz*min(T,L);
  float in_=smoothstep(420.,110.,abs(CY-uEye.y));float n=mix(puff(q),.5,in_),cover=mix(smoothstep(.24,.52,n),.62,in_);
  float od=(abs(dy)<2.?cdf(uEye.y)*(1.-cdf(uEye.y))/CT*L:abs(cdf(p.y)-cdf(uEye.y))/max(abs(d.y),1e-5))*3.4*cover;
  float a=1.-exp(-od);if(a>.002){
    float lit=in_>.99?.6:clamp((puff(q)-puff(q+SUN.xz*110.))*5.5*(1.-in_)+.50+(n-.45)*.9,0.,1.);
    vec3 cc=mix(vec3(.50,.58,.78),vec3(1.65,1.28,1.02),lit)+vec3(1.3,.8,.4)*pow(mu,9.)*.8;if(uEye.y<CY-20.)cc=mix(vec3(.62,.66,.78),vec3(1.5,1.1,.8),pow(mu,6.));
    float fd=1.-exp(-clamp(t,0.,L)*.00012);c=mix(c,mix(cc,hz,fd*.75),a);}
  return c;
}
vec3 grade(vec3 c){c*=.78;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
`;
const FIELD=`uniform sampler2D uH,uTex,uNor;
float hAt(ivec2 c){return texelFetch(uH,clamp(c,ivec2(0),ivec2(${NX-1},${NZ-1})),0).r;}
float hSm(vec2 p){vec2 c=(p-vec2(${X0}.,0.))/${S}.,f=fract(c);ivec2 i=ivec2(floor(c));return mix(mix(hAt(i),hAt(i+ivec2(1,0)),f.x),mix(hAt(i+ivec2(0,1)),hAt(i+ivec2(1,1)),f.x),f.y);}
vec2 uvAt(vec2 p){return (vec2(p.x-(${X0}.),p.y)/${S}.+.5)/vec2(${NX}.,${NZ}.);}`;
const groundVS=HEAD+FIELD+`
layout(location=0) in vec3 aG;uniform mat4 uVP;uniform vec2 uTile;out vec3 vW;
void main(){ivec2 c=ivec2(aG.xy+uTile);float h=hAt(c)-aG.z*30.;vW=vec3(float(c.x)*${S}.+(${X0}.),h,float(c.y)*${S}.);gl_Position=uVP*vec4(vW,1.);}`;
const farVS=HEAD+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;uniform mat4 uVP;out vec3 vW,vFN;void main(){vW=aP;vFN=aN;gl_Position=uVP*vec4(aP,1.);}`;
const SURFACE=`
// Rock, snow, grass and forest floor from height, slope and a little noise.
vec3 surface(vec3 p,vec3 n,vec4 m,vec4 g,out vec3 N){
  float dist=length(p-uEye);vec3 w=abs(n);w=pow(w,vec3(4.));w/=w.x+w.y+w.z;
  vec4 nx=texture(uN,p.zy/37.),ny=texture(uN,p.xz/41.),nz=texture(uN,p.xy/37.);vec4 d=mix(vec4(.5),nx*w.x+ny*w.y+nz*w.z,.22+.78*exp(-dist/900.));
  vec4 fx=texture(uN,p.zy/7.3),fy=texture(uN,p.xz/6.7),fz=texture(uN,p.xy/7.3);vec4 f=fx*w.x+fy*w.y+fz*w.z;
  float big=texture(uN,p.xz/610.).r;
  float near=exp(-dist/170.),mid=exp(-dist/900.);
  vec3 b=vec3(0.,nx.g-.5,nx.b-.5).zyx*w.x+vec3(ny.g-.5,0.,ny.b-.5)*w.y+vec3(nz.g-.5,nz.b-.5,0.)*w.z;
  vec3 b2=vec3(0.,fx.g-.5,fx.b-.5).zyx*w.x+vec3(fy.g-.5,0.,fy.b-.5)*w.y+vec3(fz.g-.5,fz.b-.5,0.)*w.z;
  float st=p.y/9.+d.r*2.2+big*5.;float band=texture(uN,vec2(st*.043,.37)).r,band2=texture(uN,vec2(st*.21,.71)).a;
  vec3 rock=mix(vec3(.17,.135,.115),vec3(.46,.37,.29),smoothstep(.25,.75,band));rock=mix(vec3(.31,.255,.21),rock,.30+.70*mid);rock=mix(rock,vec3(.30,.27,.27),smoothstep(.5,.8,band2)*.55*(.2+.8*mid));rock*=.62+.75*d.r;rock*=1.-.35*near*(1.-f.r);
  float ck=texture(uN,vec2(dot(p.xz,vec2(.8,.6)),p.y*.30)/131.).a,ck2=texture(uN,vec2(dot(p.xz,vec2(-.6,.8)),p.y*.35)/47.).a;float crack=smoothstep(.0,.055,abs(ck-.5)+(d.r-.5)*.03)*mix(1.,smoothstep(.0,.07,abs(ck2-.52)),near);rock*=mix(1.,.55+.45*crack,.6*mid*(1.-w.y*.6));
  rock=mix(rock,vec3(.20,.22,.10)*(.5+d.r),smoothstep(.56,.74,big+d.r*.25)*.55*(1.-smoothstep(900.,1300.,p.y)));
  float flat_=n.y+(d.r-.5)*.30+(f.r-.5)*.12*near;
  float snowline=1500.+(big-.5)*520.-g.a*60.;float snow=smoothstep(-60.,190.,p.y-snowline)*smoothstep(.52,.70,flat_+(p.y-1900.)*.00016);
  float grassy=smoothstep(.60,.76,flat_)*(1.-smoothstep(900.,1420.,p.y+(big-.5)*500.));
  vec3 scree=vec3(.34,.29,.245)*(.55+.8*f.r);vec3 c=mix(rock,scree,smoothstep(.62,.78,flat_)*.8);
  vec3 grass=mix(vec3(.065,.098,.030),vec3(.20,.165,.062),clamp(d.r*1.3-.1+big*.3,0.,1.))*(.6+.75*f.r);grass=mix(grass,vec3(.27,.135,.055)*(.5+.9*f.r),smoothstep(.55,.72,texture(uN,p.xz/173.+.2).r)*.55);grass=mix(grass,vec3(.055,.105,.030)*(.6+.8*f.r),smoothstep(.52,.70,texture(uN,p.zx/97.).r)*.6);c=mix(c,grass,grassy);
  c=mix(c,vec3(.045,.062,.028)*(.6+.8*f.r),m.b*smoothstep(.45,.65,flat_)*.85);
  c=mix(c,vec3(.32,.30,.27)*(.5+f.r),g.a*(1.-snow)*.35*(1.-m.b));
  c=mix(c,vec3(.44,.475,.535)*(.86+.28*d.r)*(1.-.22*near*(1.-f.r)),snow);
  vec4 hx=texture(uN,p.zy/910.),hy=texture(uN,p.xz/870.),hz=texture(uN,p.xy/910.);vec3 b3=vec3(0.,hx.g-.5,hx.b-.5).zyx*w.x+vec3(hy.g-.5,0.,hy.b-.5)*w.y+vec3(hz.g-.5,hz.b-.5,0.)*w.z;c*=mix(1.,.62+.8*(hx.r*w.x+hy.r*w.y+hz.r*w.z),.8*(1.-mid));
  N=normalize(n+(b3*2.1*(1.-mid)+b*1.5*mid*(1.-snow*.72)+b2*1.15*near*(1.-snow*.55)));
  return c;
}
vec3 light(vec3 alb,vec3 N,vec3 n,float sh,float ao,vec3 V,float spec){
  float d=max(dot(N,SUN),0.)*smoothstep(-.05,.12,dot(n,SUN)+.04);vec3 c=alb*(SUNC*d*sh+SKYC*(.42+.40*N.y+.30*(1.-sh)*smoothstep(1500.,900.,uEye.y))*ao+vec3(.55,.36,.22)*(.25-.25*N.y+.10)*ao);
  vec3 h=normalize(SUN+V);c+=SUNC*sh*pow(max(dot(N,h),0.),42.)*spec;return c;
}`;
const groundFS=(far)=>HEAD+COMMON+FIELD+SURFACE+`
in vec3 vW;${far?"in vec3 vFN;":""}out vec4 o;uniform vec3 uFly;uniform float uFlyR;
void main(){
  vec4 m=vec4(1.,1.,0.,0.),g=vec4(.5);vec3 n;
  ${far?`n=normalize(vFN);m.r=smoothstep(-.05,.25,dot(n,SUN));m.b=smoothstep(1000.,700.,vW.y)*smoothstep(.6,.8,n.y)*.9;m.g=.85;`
  :`vec2 u=uvAt(vW.xz);m=texture(uTex,u);g=texture(uNor,u);n.xz=(g.xy-.5)*2.;n.y=sqrt(max(.02,1.-dot(n.xz,n.xz)));n=normalize(n);`}
  vec3 N;vec3 a=surface(vW,n,m,g,N),V=normalize(uEye-vW);float sh=m.r;
  ${far?'':'sh*=sunAt(vW,.0006);'}
  // The flyer's own shadow says how high you are.
  vec3 q=uFly-vW;float t=dot(q,SUN);if(t>0.&&t<160.){float e=length(q-SUN*t);sh*=1.-.88*(1.-smoothstep(uFlyR*.45,uFlyR+t*.012,e));}
  
  float under=smoothstep(CY+40.,CY-90.,vW.y);sh*=mix(1.,smoothstep(.72,.42,puff(vW.xz+SUN.xz/SUN.y*(CY-vW.y))),under*.62);
  float wet=m.a;if(wet>.02){float r=mix(.5,texture(uN,vW.xz/5.7).r,exp(-length(vW-uEye)/90.)),q=texture(uN,vW.xz/23.).r;vec3 stones=mix(vec3(.10,.095,.085),vec3(.36,.34,.31),smoothstep(.35,.75,r))*(.6+.6*q);a=mix(a,stones,smoothstep(.15,.6,wet+(q-.5)*.5));a*=1.-.45*smoothstep(.7,1.,wet);}
  if(vW.y<2.)a*=mix(.45,1.,smoothstep(-1.,2.,vW.y));
  vec3 c=light(a,N,n,sh,m.g,V,.10*a.b*a.b+wet*wet*.12);
  o=vec4(grade(air(c,vW,0.)),1.);
}`;
const skyVS=HEAD+`out vec2 vP;void main(){vP=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(vP,.99999,1.);}`;
const skyFS=HEAD+COMMON+`in vec2 vP;out vec4 o;uniform mat3 uR;uniform vec2 uTan;
void main(){vec3 d=normalize(uR*vec3(vP*uTan,1.));vec3 c=skyCol(d);
  if(d.y>.02){vec2 q=d.xz/(d.y+.10);float n=texture(uN,q*.055+vec2(uTime*.0006,0.)).r*.6+texture(uN,q*vec2(.21,.10)+.4).r*.4;float k=smoothstep(.50,.80,n)*smoothstep(.02,.20,d.y);c=mix(c,vec3(1.35,1.02,.86)+vec3(1.,.6,.3)*pow(max(dot(d,SUN),0.),6.),k*.6);}
  float m=max(dot(d,SUN),0.);c+=vec3(30.,24.,15.)*smoothstep(.99985,.99994,m);
  vec3 p=uEye+d*(d.y<0.?min(16000.,(uEye.y+200.)/-d.y):16000.);c=air(c,p,1.);
  o=vec4(grade(c),1.);}`;
const waterVS=HEAD+`uniform mat4 uVP;out vec3 vW;void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vW=vec3(mix(-5200.,5200.,q.x),0.,mix(5100.,13000.,q.y));gl_Position=uVP*vec4(vW,1.);}`;
const waterFS=HEAD+COMMON+FIELD+`in vec3 vW;out vec4 o;
void main(){float bed=hSm(vW.xz);if(bed>.15&&abs(vW.x)<1530.&&vW.z<6650.)discard;vec3 V=normalize(uEye-vW);float L=length(uEye-vW),k=1./(1.+L*.0016);vec2 a=texture(uN,vW.xz/83.+uTime*vec2(.010,.014)).gb-.5,b=texture(uN,vW.xz/19.-uTime*vec2(.022,.011)).gb-.5,e=texture(uN,vW.xz/310.+uTime*.002).gb-.5;
  vec3 N=normalize(vec3((a+b*.8+e*.6).x*.30*k,1.,(a+b*.8+e*.6).y*.30*k)),R=reflect(-V,N);R.y=abs(R.y);float f=.03+.97*pow(1.-max(dot(N,V),0.),5.);
  // Mountains mirrored roughly: march the height field a few steps along the reflection.
  vec3 r=skyCol(R);float t=30.;for(int i=0;i<9;i++){vec3 p=vW+R*t;vec2 c=(p.xz-vec2(${X0}.,0.))/${S}.;if(c.x>1.&&c.y>1.&&c.x<${NX-2}.&&c.y<${NZ-2}.&&hSm(p.xz)>p.y){vec4 m=texture(uTex,uvAt(p.xz));r=mix(vec3(.10,.12,.11),vec3(.55,.40,.26),m.r*.6)*m.g;break;}t*=1.62;}
  float depth=smoothstep(0.,-12.,bed);vec3 c=mix(vec3(.16,.30,.27),vec3(.015,.055,.075),depth);
  c=mix(c,r,clamp(f+.10,0.,1.));c+=SUNC*3.*pow(max(dot(R,SUN),0.),420.*k+30.);o=vec4(grade(air(c,vW,0.)),1.);}`;
const treeVS=HEAD+COMMON+FIELD+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aI;uniform mat4 uVP;out vec3 vW,vN;out vec4 vM;
void main(){float r=fract(aI.x*7.31+aI.z*3.17),c=cos(r*6.28),s=sin(r*6.28);vec3 p=aP;p.xz=mat2(c,s,-s,c)*p.xz;vec3 n=aN;n.xz=mat2(c,s,-s,c)*n.xz;p*=vec3(aI.w*(.85+.4*r),aI.w,aI.w*(.85+.4*r));p.x+=sin(uTime*1.7+aI.x)*aP.y*aP.y*.18;
  vW=p+aI.xyz;vN=n;vM=vec4(textureLod(uTex,uvAt(aI.xz),0.).rg,aP.y,r);gl_Position=uVP*vec4(vW,1.);}`;
const treeFS=HEAD+COMMON+`in vec3 vW,vN;in vec4 vM;out vec4 o;
void main(){vec3 n=normalize(vN);float d=texture(uN,vec2(atan(vN.x,vN.z)*1.9,vW.y*.33)).r,larch=smoothstep(.80,.84,vM.w)*smoothstep(1000.,700.,vW.y);
  vec3 a=mix(vec3(.012,.030,.014),vec3(.058,.092,.034),d*.65+vM.z*.35);a=mix(a,a*vec3(.7,.95,1.15),fract(vM.w*7.3)*.8);a=mix(a,vec3(.36,.185,.028)*(.45+.8*d),larch);a=mix(a,vec3(.8,.85,.92),smoothstep(1000.,1350.,vW.y)*smoothstep(.35,.6,d)*step(.2,n.y)*.8);if(vM.z<.09)a=vec3(.10,.062,.038);
  float sh=vM.x*mix(sunAt(vW+n*.5,.0016),1.,.18),back=pow(max(dot(normalize(vW-uEye),SUN),0.),3.);float dif=max(dot(n,SUN)*.8+.2,0.);
  vec3 c=a*(SUNC*(dif+back*(1.1+larch))*sh+SKYC*(.22+.62*vM.z)*(.6+.4*n.y)*vM.y);o=vec4(grade(air(c,vW,0.)),1.);}`;
// Stones and grass tufts share one instanced program; far ones shrink away.
const bitVS=HEAD+COMMON+FIELD+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aI;uniform mat4 uVP;uniform float uKind;out vec3 vW,vN;out vec4 vM;
void main(){float r=fract(aI.x*3.71+aI.z*5.13),c=cos(r*6.28),s=sin(r*6.28),L=length(aI.xyz-uEye),k=aI.w*(uKind>.5?smoothstep(170.,95.,L):smoothstep(420.,220.,L));vec3 p=aP*mix(vec3(1.,.7+.5*r,1.2),vec3(1.),uKind);p.xz=mat2(c,s,-s,c)*p.xz;vec3 n=aN;n.xz=mat2(c,s,-s,c)*n.xz;p*=k;if(uKind>.5)p.x+=sin(uTime*3.1+aI.x*.4)*aP.y*.16*k;
  vW=p+aI.xyz;vN=n;vM=vec4(textureLod(uTex,uvAt(aI.xz),0.).rg,aP.y,r);gl_Position=uVP*vec4(vW,1.);}`;
const bitFS=HEAD+COMMON+`in vec3 vW,vN;in vec4 vM;out vec4 o;uniform float uKind;
void main(){vec3 n=normalize(vN);float d=texture(uN,vW.xz/3.7+vW.y*.3).r;vec3 a;
  if(uKind>.5)a=mix(vec3(.05,.075,.022),mix(vec3(.23,.21,.07),vec3(.30,.16,.06),step(.7,vM.w)),clamp(vM.z,0.,1.));
  else{a=mix(vec3(.13,.115,.10),vec3(.42,.38,.33),d);a=mix(a,vec3(.44,.475,.535),smoothstep(1420.,1560.,vW.y)*smoothstep(.35,.6,n.y+d*.2));}
  float sh=vM.x*sunAt(vW+n*.2,.001);vec3 c=a*(SUNC*max(dot(n,SUN)*(uKind>.5?.4:1.)+(uKind>.5?.45:0.),0.)*sh+SKYC*(.45+.3*n.y)*vM.y);o=vec4(grade(air(c,vW,0.)),1.);}`;
const castVS=HEAD+`layout(location=0) in vec3 aP;layout(location=2) in vec4 aI;uniform mat4 uSM;uniform float uInst;void main(){vec3 p=aP;if(uInst>.5){float r=fract(aI.x*7.31+aI.z*3.17),c=cos(r*6.28),s=sin(r*6.28);p.xz=mat2(c,s,-s,c)*p.xz;p=p*vec3(aI.w*(.85+.4*r),aI.w,aI.w*(.85+.4*r))+aI.xyz;}gl_Position=uSM*vec4(p,1.);}`;
const castFS=HEAD+`void main(){}`;
const solidVS=HEAD+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;uniform mat4 uVP,uM;uniform vec4 uFlex;uniform float uT;out vec3 vW,vN;out vec4 vC;
void main(){vec3 p=aP;if(uFlex.w>0.){float w=smoothstep(.16,1.,abs(p.x));p.y+=w*w*(uFlex.x+uFlex.y*sign(p.x))+w*sin(uT*31.+p.z*9.+p.x*4.)*.018*uFlex.z;float l=smoothstep(-.2,-1.,p.z);p.y+=l*l*uFlex.x*-.35+l*sin(uT*27.+p.x*11.)*.012*uFlex.z;}
  vec4 q=uM*vec4(p,1.);vW=q.xyz;vN=mat3(uM)*aN;vC=aC;gl_Position=uVP*q;}`;
const solidFS=HEAD+COMMON+FIELD+SURFACE+`in vec3 vW,vN;in vec4 vC;out vec4 o;uniform float uLocal;
void main(){vec3 n=normalize(vN),V=normalize(uEye-vW),N=n;if(!gl_FrontFacing)N=n=-n;vec3 a=vC.rgb;float sp=.12,sh=mix(texture(uTex,uvAt(vW.xz)).r*sunAt(vW+n*.3,.001),1.,uLocal);
  if(vC.a<.3){a=surface(vW,n,vec4(1.,1.,0.,0.),vec4(.5),N);sp=0.;sh=mix(.15,1.,texture(uTex,uvAt(vW.xz)).r)*sunAt(vW+n*1.5,.004);}
  else if(vC.a>1.5){o=vec4(grade(air(a*(1.6+.9*max(dot(n,V),0.)),vW,0.)),1.);return;}
  vec3 c=light(a,N,n,sh,.95,V,sp);if(vC.a>.85){float r=pow(1.-max(dot(n,V),0.),3.);c+=skyCol(reflect(-V,n))*(.05+.5*r)*(vC.a-.8)*4.;}
  c+=a*SUNC*.22*pow(max(dot(-V,SUN),0.),3.)*uLocal;o=vec4(grade(air(c,vW,0.)),1.);}`;
const softVS=HEAD+`layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;uniform mat4 uVP;uniform mat3 uR;out vec2 vQ;out vec3 vW;out vec4 vC;void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;vQ=q;vC=aC;vW=aP.xyz+(uR*vec3(q,0.))*aP.w;gl_Position=uVP*vec4(vW,1.);}`;
const softFS=HEAD+COMMON+`in vec2 vQ;in vec3 vW;in vec4 vC;out vec4 o;void main(){float r=dot(vQ,vQ);if(r>1.)discard;float n=texture(uN,vQ*.16+vW.xz*.013).r;float a=vC.a*(1.-r)*smoothstep(.15,.65,n+.35*(1.-r));vec3 c=vC.rgb*(SKYC*.55+SUNC*(.32+.25*vQ.y));o=vec4(grade(air(c,vW,0.)),a);}`;
const fallVS=HEAD+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aU;uniform mat4 uVP;out vec3 vW;out vec3 vU;void main(){vW=aP;vU=aU;gl_Position=uVP*vec4(aP,1.);}`;
const fallFS=HEAD+COMMON+`in vec3 vW;in vec3 vU;out vec4 o;void main(){float a=texture(uN,vec2(vU.x*.18,vU.y*.011-uTime*.24)).r,b=texture(uN,vec2(vU.x*.5+.3,vU.y*.03-uTime*.55)).r;float e=1.-pow(abs(vU.x*2.-1.),2.5);float k=smoothstep(.30,.62,a*.6+b*.4)*e;o=vec4(grade(air(vec3(.86,.90,.95)*(.62+.6*b),vW,0.)),k*.92*smoothstep(1.,.72,vU.z)*smoothstep(0.,.04,vU.z));}`;
// Rivers: the surface is drawn as a ribbon and its foam is carried along it, faster where it is steep.
const riverVS=HEAD+`layout(location=0) in vec3 aP;layout(location=1) in vec4 aU;uniform mat4 uVP;out vec3 vW;out vec4 vU;void main(){vW=aP;vU=aU;gl_Position=uVP*vec4(aP,1.);}`;
const riverFS=HEAD+COMMON+FIELD+`in vec3 vW;in vec4 vU;out vec4 o;
void main(){float side=vU.x,s=vU.y,st=vU.z,half_=vU.w,deep=vW.y-hSm(vW.xz),shore=smoothstep(.0,.55,deep);if(shore<.01)discard;
  float L=length(uEye-vW),v=3.5+26.*clamp(st,0.,.7),mid=1.-.45*side*side;
  // Two copies of the pattern slide down the river in turns, so the speed may differ from place to place.
  float T=1.6,p0=fract(uTime/T),p1=fract(uTime/T+.5),w=abs(p0*2.-1.);vec2 q=vec2(side*half_,s);
  vec4 a0=texture(uN,(q-vec2(0.,v*mid*(p0-.5)*T))/vec2(9.,21.)),a1=texture(uN,(q-vec2(0.,v*mid*(p1-.5)*T))/vec2(9.,21.)+.37),a=mix(a0,a1,w);
  vec4 b0=texture(uN,(q-vec2(0.,v*mid*(p0-.5)*T))/vec2(2.7,5.3)),b1=texture(uN,(q-vec2(0.,v*mid*(p1-.5)*T))/vec2(2.7,5.3)+.61),b=mix(b0,b1,w);
  float near=exp(-L/140.);vec3 N=normalize(vec3((a.g-.5)*.8+(b.g-.5)*.7*near,1.,st+(a.b-.5)*.8+(b.b-.5)*.7*near)),V=normalize(uEye-vW),R=reflect(-V,N);R.y=abs(R.y);
  vec4 m=texture(uTex,uvAt(vW.xz));m.r*=sunAt(vW,.0006);float f=.03+.97*pow(1.-max(dot(N,V),0.),5.);
  float churn=smoothstep(.20,.95,st)*(.75+.5*texture(uN,vec2(s/310.,.3)).r),foam=smoothstep(.80-.70*churn,1.02-.50*churn,a.r*.62+b.r*.42+.16*smoothstep(.55,.0,deep));
  vec3 c=mix(vec3(.10,.23,.21),vec3(.025,.115,.13),smoothstep(.3,1.8,deep))*(SKYC*.55*m.g+SUNC*.22*m.r);
  c=mix(c,skyCol(R)*mix(.45,.9,m.g),clamp(f+.05,0.,.8)*(1.-foam));c+=SUNC*m.r*pow(max(dot(R,SUN),0.),180.)*1.5*(1.-foam);
  c=mix(c,vec3(.80,.86,.90)*(SKYC*.62*m.g+SUNC*.30*m.r)*(.72+.5*b.r),foam*.92);
  o=vec4(grade(air(c,vW,0.)),shore*mix(.90,1.,foam));}`;
const windVS=HEAD+`uniform mat4 uVP;uniform vec3 uEye,uVel;uniform float uAmt;out float vA;
void main(){float i=float(gl_VertexID/2);vec3 s=fract(vec3(i*.7548,i*.5698,i*.3819)*vec3(1.,1.7,2.3)),B=vec3(26.,20.,46.);vec3 p=(fract(s-uEye/B)-.5)*B;float e=float(gl_VertexID&1);p+=uVel*e*.022;vA=(1.-e)*uAmt*smoothstep(1.5,5.,length(p))*smoothstep(23.,12.,length(p));gl_Position=uVP*vec4(uEye+p,1.);}`;
const windFS=HEAD+`in float vA;out vec4 o;void main(){o=vec4(1.,.96,.9,vA);}`;
const quadVS=HEAD+`out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const downFS=HEAD+`in vec2 vU;out vec4 o;uniform sampler2D uS;uniform vec2 uPx;uniform float uCut;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);vec3 q=texture(uS,vU+vec2(x,y)*uPx).rgb;c+=w*max(q-uCut,0.)/(1.-uCut);}o=vec4(c/16.,1.);}`;
const finalFS=HEAD+`in vec2 vU;out vec4 o;uniform sampler2D uS,uB1,uB2;uniform vec2 uFocus,uSunP;uniform float uBlur,uAsp,uSunA,uFade,uT;
void main(){vec2 d=vU-uFocus;float r=length(d*vec2(uAsp,1.)),k=uBlur*smoothstep(.16,.85,r);vec3 c=vec3(0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);
  for(int i=0;i<7;i++)c+=texture(uS,vU-d*k*(float(i)+j)/7.).rgb;c/=7.;
  vec3 b=texture(uB1,vU).rgb*.40+texture(uB2,vU).rgb*.55;
  // Shafts: light smeared away from the sun.
  if(uSunA>0.){vec2 s=(uSunP-vU);vec3 g=vec3(0.);for(int i=1;i<=8;i++)g+=texture(uB2,vU+s*float(i)*.11).rgb;b+=g*.055*uSunA;}
  c=1.-(1.-c)*(1.-clamp(b,0.,1.)*vec3(1.,.86,.70));
  vec2 v=vU-.5;c*=1.-dot(v,v)*.55;c=mix(c,c*c*(3.-2.*c),.35);c+=(j-.5)*.018;o=vec4(c*uFade,1.);}`;

export class Kit{
  constructor(){this.v=[];}
  tri(a,b,c,col,na,nb,nc){let n=na;if(!n){const u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]);n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n)||1;n=n.map(x=>x/l);}this.v.push(...a,...n,...col,...b,...(nb||n),...col,...c,...(nc||n),...col);return this;}
  quad(a,b,c,d,col){return this.tri(a,b,c,col).tri(a,c,d,col);}
  box(x,y,z,w,h,l,col){const p=(i,j,k)=>[x+(i-.5)*w,y+(j-.5)*h,z+(k-.5)*l];return this.quad(p(0,0,1),p(1,0,1),p(1,1,1),p(0,1,1),col).quad(p(1,0,0),p(0,0,0),p(0,1,0),p(1,1,0),col).quad(p(0,1,1),p(1,1,1),p(1,1,0),p(0,1,0),col).quad(p(0,0,0),p(1,0,0),p(1,0,1),p(0,0,1),col).quad(p(1,0,1),p(1,0,0),p(1,1,0),p(1,1,1),col).quad(p(0,0,0),p(0,0,1),p(0,1,1),p(0,1,0),col);}
  tube(pts,rad,n,col,rough=0){const rings=pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],d=b.map((x,k)=>x-a[k]),l=Math.hypot(...d)||1,t=d.map(x=>x/l),u=Math.abs(t[1])>.9?[1,0,0]:[0,1,0];let e=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]];const q=Math.hypot(...e);e=e.map(x=>x/q);const f=[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]];
      return Array.from({length:n},(_,k)=>{const g=k/n*6.2832,R=(typeof rad==="function"?rad(i/(pts.length-1)):rad)*(1+rough*Math.sin(i*5.3+k*7.7)),dd=e.map((x,m)=>x*Math.cos(g)+f[m]*Math.sin(g));return {p:p.map((x,m)=>x+dd[m]*R),n:dd};});});
    for(let i=0;i<rings.length-1;i++)for(let k=0;k<n;k++){const a=rings[i][k],b=rings[i][(k+1)%n],c=rings[i+1][(k+1)%n],d=rings[i+1][k];this.tri(a.p,b.p,c.p,col,a.n,b.n,c.n).tri(a.p,c.p,d.p,col,a.n,c.n,d.n);}return this;}
  ball(at,r,col,sx=1,sy=1,sz=1,n=12){const p=(i,k)=>{const t=i/n*3.1416,g=k/n*6.2832,d=[Math.sin(t)*Math.cos(g),Math.cos(t),Math.sin(t)*Math.sin(g)];return [[at[0]+d[0]*r*sx,at[1]+d[1]*r*sy,at[2]+d[2]*r*sz],d];};for(let i=0;i<n;i++)for(let k=0;k<n;k++){const a=p(i,k),b=p(i,k+1),c=p(i+1,k+1),d=p(i+1,k);this.tri(a[0],b[0],c[0],col,a[1],b[1],c[1]).tri(a[0],c[0],d[0],col,a[1],c[1],d[1]);}return this;}
}
// The suit: a skin over an outline seen from above, thick where the body is.
function suit(A,B,C){
  const k=new Kit(),nz=34,nx=26,half=z=>z<-1?.30:z<-.12?mix(.36,.27,Math.min(1,(z+1)/.7)):z<.30?mix(.42,1.02,Math.pow((z+.12)/.42,.8)):z<.44?mix(1.02,.90,(z-.30)/.14):mix(.90,.17,Math.pow((z-.44)/.22,.75));
  const y=(x,z,up)=>{const w=half(z),e=Math.max(0,1-Math.pow(Math.abs(x)/w,3)),leg=z<-.12?Math.exp(-(((Math.abs(x)-.17-(-z-.12)*.10)/.075)**2))*.085:0,body=Math.exp(-((x/.19)**2))*(z<-.12?.03:.135)*(z<-.12?1:Math.min(1,(z+.35)/.3)),arm=z>.24?Math.exp(-(((z-.42+Math.abs(x)*.06)/.055)**2))*.055*Math.min(1,Math.abs(x)/.2):0;return ((leg+body+arm+.022)*(up?1:-.75))*Math.sqrt(e);};
  const col=(x,z)=>{const a=Math.abs(x);if(z<-.12)return a>.27?B:a<.06?A:A;if(a<.15)return B;const s=a*.8-z*.45;return s>.52&&s<.60?C:a>.72?B:A;};
  for(const up of [1,0]){const P=(i,j)=>{const z=mix(-1.08,.66,i/nz),x=(j/nx*2-1)*half(z);return [x,y(x,z,up),z];};const Nn=(i,j)=>{const p=P(i,j),e=.02,gx=(y(p[0]+e,p[2],up)-y(p[0]-e,p[2],up))/(2*e)||0,gz=(y(p[0],p[2]+e,up)-y(p[0],p[2]-e,up))/(2*e)||0,q=up?1:-1,l=Math.hypot(gx,1,gz);return [-gx*q/l,q/l,-gz*q/l];};
    for(let i=0;i<nz;i++)for(let j=0;j<nx;j++){const a=P(i,j),b=P(i,j+1),c=P(i+1,j+1),d=P(i+1,j),m=[...col((a[0]+c[0])/2,(a[2]+c[2])/2),.7],na=Nn(i,j),nb=Nn(i,j+1),nc=Nn(i+1,j+1),nd=Nn(i+1,j);if(up)k.tri(a,c,b,m,na,nc,nb).tri(a,d,c,m,na,nd,nc);else k.tri(a,b,c,m,na,nb,nc).tri(a,c,d,m,na,nc,nd);}}
  k.ball([0,.05,.78],.145,[...C,1],.92,.95,1.15,14);k.ball([0,.03,.86],.115,[.02,.02,.03,1.05],1,.72,.95,12);
  k.box(0,.155,.20,.27,.11,.42,[.05,.05,.06,.7]);k.box(0,.215,.20,.20,.02,.30,[...C,.7]);
  for(const s of [-1,1]){k.ball([s*.99,0,.37],.055,[.03,.03,.03,.7],1.3,.8,1.2,8);k.ball([s*.31,-.01,-1.15],.075,[.03,.03,.03,.7],.8,.9,1.7,8);}
  return k.v;
}
// A ring to fly through, one metre in radius: a lit tube with darker clamps.
function hoop(c,w=.038){const k=new Kit(),P=(a,r=1)=>[Math.cos(a)*r,Math.sin(a)*r,0],arc=(a,b,n)=>Array.from({length:n+1},(_,i)=>P(a+(b-a)*i/n));for(let i=0;i<6;i++){const a=i*1.0472;k.tube(arc(a+.09,a+.957,8),w,6,c);k.tube(arc(a-.10,a+.10,2),.062,6,[.04,.045,.06,.7]);}return k.v;}
const MESH={
  you:()=>suit([.50,.055,.012],[.03,.035,.05],[.62,.60,.57]),
  mate:()=>suit([.03,.16,.42],[.03,.035,.05],[1,.62,.05]),
  ring:()=>hoop([.60,.55,.48,2],.045),next:()=>hoop([.85,.115,.008,2],.065),gold:()=>hoop([.80,.40,.03,2],.06),
  canopy:()=>{const k=new Kit(),n=18,A=[[.55,.06,.015,.7],[.62,.60,.57,.7]];const p=(i,z,u)=>{const t=(i/n*2-1),a=t*1.15;return [Math.sin(a)*4.4,3.2+Math.cos(a)*3.6+u*(z>-.2?.42:.12),z];};for(let i=0;i<n;i++){const c=A[(i>>1)%2];for(const u of [0,1])k.quad(p(i,-1.3,u),p(i,.9,u),p(i+1,.9,u),p(i+1,-1.3,u),c);k.quad(p(i,.9,0),p(i+1,.9,0),p(i+1,.9,1),p(i,.9,1),[.05,.05,.06,.7]);if(i%3===0)for(const z of [-1,.6])k.tube([[Math.sign(i-n/2)*.18,.25,0],p(i,z,0)],.012,3,[.1,.1,.1,.7]);}return k.v;},
};
export function createGfx(canvas,world,scenery){
  const gl=canvas.getContext("webgl2",{antialias:false,alpha:false,depth:false,powerPreference:"high-performance"});if(!gl)return null;
  const program=(vs,fs)=>{const p=gl.createProgram();for(const [t,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name);}return {p,u};};
  const P={ground:program(groundVS,groundFS(false)),far:program(farVS,groundFS(true)),sky:program(skyVS,skyFS),water:program(waterVS,waterFS),tree:program(treeVS,treeFS),bit:program(bitVS,bitFS),cast:program(castVS,castFS),solid:program(solidVS,solidFS),soft:program(softVS,softFS),fall:program(fallVS,fallFS),river:program(riverVS,riverFS),wind:program(windVS,windFS),down:program(quadVS,downFS),final:program(quadVS,finalFS)};
  // ---- Textures ----
  const tex=(w,h,int,fmt,type,data,wrap,mip,unit)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,int,w,h,0,fmt,type,data);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);const near=int===gl.R32F;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,near?gl.NEAREST:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,near?gl.NEAREST:mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(mip)gl.generateMipmap(gl.TEXTURE_2D);return t;};
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  tex(NX,NZ,gl.R32F,gl.RED,gl.FLOAT,world.H,gl.CLAMP_TO_EDGE,false,1);tex(NX,NZ,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,world.tex,gl.CLAMP_TO_EDGE,true,2);tex(NX,NZ,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,world.nor,gl.CLAMP_TO_EDGE,true,3);
  {const N=256,r=random(3),lat=Array.from({length:9},()=>Float32Array.from({length:4096},()=>r())),A=new Float32Array(N*N),B=new Float32Array(N*N);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){let a=0,w=.5,b=0;for(let o=0;o<6;o++){const f=4<<o,L=lat[o],u=x/N*f,v=y/N*f,i=u|0,j=v|0,s=u-i,t=v-j,p=s*s*(3-2*s),q=t*t*(3-2*t),g=(m,n)=>L[((m%f)*37+(n%f)*101*(o+1))%4096],h=(g(i,j)*(1-p)+g(i+1,j)*p)*(1-q)+(g(i,j+1)*(1-p)+g(i+1,j+1)*p)*q;a+=w*h;if(o>2)b+=w*h*4.5;w*=.55;}A[y*N+x]=a;B[y*N+x]=b;}
    const norm=Q=>{let lo=9,hi=-9;for(const v of Q){lo=Math.min(lo,v);hi=Math.max(hi,v);}for(let i=0;i<Q.length;i++)Q[i]=(Q[i]-lo)/(hi-lo);};norm(A);norm(B);const D=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=y*N+x,X=(x+1)%N,Y=(y+1)%N;D[k*4]=A[k]*255;D[k*4+1]=Math.max(0,Math.min(255,127.5-(A[y*N+X]-A[k])*1500));D[k*4+2]=Math.max(0,Math.min(255,127.5-(A[Y*N+x]-A[k])*1500));D[k*4+3]=B[k]*255;}
    tex(N,N,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,D,gl.REPEAT,true,0);const an=gl.getExtension("EXT_texture_filter_anisotropic");if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4);}
  // ---- Geometry ----
  const vao=()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);return v;},buf=(d,t=gl.ARRAY_BUFFER,use=gl.STATIC_DRAW)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,use);return b;},attrs=(stride,list,from=0,div=0,off=0)=>{let o=off;list.forEach((n,i)=>{gl.enableVertexAttribArray(from+i);gl.vertexAttribPointer(from+i,n,gl.FLOAT,false,stride*4,o*4);if(div)gl.vertexAttribDivisor(from+i,div);o+=n;});};
  const empty=vao(),Q=64,W=Q+1,tile={};
  {const v=[];for(let j=0;j<=Q;j++)for(let i=0;i<=Q;i++)v.push(i,j,0);const edge=[];for(let i=0;i<=Q;i++)edge.push([i,0]);for(let j=0;j<=Q;j++)edge.push([Q,j]);for(let i=Q;i>=0;i--)edge.push([i,Q]);for(let j=Q;j>=0;j--)edge.push([0,j]);const base=v.length/3;edge.forEach(e=>v.push(e[0],e[1],1));
    tile.lod=[1,2,4,8].map(st=>{const a=[];for(let j=0;j<Q;j+=st)for(let i=0;i<Q;i+=st){const p=j*W+i,q=p+st,r=p+st*W,s=r+st;a.push(p,r,q,q,r,s);}for(let e=0;e<4;e++)for(let i=0;i<Q;i+=st){const m=e*W+i,n=m+st,A=edge[m],B=edge[n],a0=A[1]*W+A[0],b0=B[1]*W+B[0];a.push(a0,b0,base+m,b0,base+n,base+m);}const v2=vao();if(!tile.b)tile.b=buf(new Float32Array(v));gl.bindBuffer(gl.ARRAY_BUFFER,tile.b);attrs(3,[3]);buf(new Uint16Array(a),gl.ELEMENT_ARRAY_BUFFER);return {vao:v2,n:a.length};});}
  const tiles=[];for(let j=0;j<NZ-1;j+=Q)for(let i=0;i<NX-1;i+=Q){let lo=1e9,hi=-1e9;for(let b=0;b<=Q;b+=2)for(let a=0;a<=Q;a+=2){const h=world.H[Math.min(NZ-1,j+b)*NX+Math.min(NX-1,i+a)];lo=Math.min(lo,h);hi=Math.max(hi,h);}tiles.push({i,j,x:X0+(i+Q/2)*S,z:(j+Q/2)*S,y:(lo+hi)/2,r:Math.hypot(Q*S*.71,(hi-lo)/2+20),trees:[],from:0,d:0});}
  const across=Math.ceil((NX-1)/Q);for(const t of world.trees){const k=tiles[Math.floor(t[2]/S/Q)*across+Math.floor((t[0]-X0)/S/Q)];k?.trees.push(t);}
  const inst=[];for(const t of tiles){t.from=inst.length/4;for(const q of t.trees)inst.push(...q);t.n=t.trees.length;t.trees=null;}
  const treeInst=buf(new Float32Array(inst)),cone=(tiers,n)=>{const v=[];for(const [y0,y1,r] of tiers)for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,p=(t,R,y)=>[Math.cos(t)*R,y,Math.sin(t)*R],N=t=>[Math.cos(t)*.86,.5,Math.sin(t)*.86],m=(a+b)/2;v.push(...p(a,r,y0),...N(a),0,y1,0,...N(m),...p(b,r,y0),...N(b));}return new Float32Array(v);};
  // Each tier is a ring of drooping branches: long points with deep notches between them.
  const pine=(tiers,n,notch)=>{const v=[],N=(t,y)=>{const l=Math.hypot(1,y);return [Math.cos(t)/l,y/l,Math.sin(t)/l];};tiers.forEach(([y0,y1,r],q)=>{const m=n*2,rim=i=>{const t=(i+q*.73)/m*6.2832,o=i%2,R=r*(o?notch:1+.16*Math.sin(i*2.7+q*2.3));return [Math.cos(t)*R,y0+(o?(y1-y0)*(1-notch)*.62:-.018),Math.sin(t)*R,t,o];};for(let i=0;i<m;i++){const a=rim(i),b=rim((i+1)%m),c=(a[3]+rim(i+1)[3])/2;v.push(a[0],a[1],a[2],...N(a[3],a[4]?-.1:.7),0,y1,0,...N(c,1.1),b[0],b[1],b[2],...N(b[3],b[4]?-.1:.7));}});
    for(let i=0;i<4;i++){const a=i*1.5708,b=a+1.5708,w=.016,A=[Math.cos(a)*w,-.02,Math.sin(a)*w],B=[Math.cos(b)*w,-.02,Math.sin(b)*w];v.push(...A,...N(a,0),A[0],.16,A[2],...N(a,0),...B,...N(b,0));}return new Float32Array(v);};
  const tiers=(k,r)=>Array.from({length:k},(_,i)=>{const t=i/k;return [.09+t*.80,Math.min(1,.09+t*.80+.34*(1-t*.55)),r*Math.pow(1-t,.82)+.018];});
  const treeMesh=[pine(tiers(9,.215),9,.52),pine(tiers(5,.21),6,.60),cone([[.05,.62,.19],[.36,1,.125]],5)].map(d=>{const v=vao();buf(d);attrs(6,[3,3]);return {vao:v,n:d.length/6};});
  const bits=(()=>{const rock=[],tuft=[],r=random(12),jit=Array.from({length:60},()=>.72+r()*.5),R=(i,k)=>{const t=i/5*3.1416,g=k/7*6.2832,q=i?jit[i*7+(k%7)]:.8;return [Math.sin(t)*Math.cos(g)*q,Math.cos(t)*.8*q,Math.sin(t)*Math.sin(g)*q];};
    const tri=(a,b,c)=>{const u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]),m=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...m)||1,s=(m[0]*a[0]+m[1]*a[1]+m[2]*a[2])<0?-1:1;for(const p of [a,b,c])rock.push(...p,...m.map(x=>x/l*s));};
    for(let i=0;i<4;i++)for(let k=0;k<7;k++){const a=R(i,k),b=R(i,k+1),c=R(i+1,k+1),d=R(i+1,k);tri(a,b,c);tri(a,c,d);}
    for(let i=0;i<9;i++){const g=i*2.4,o=.10+.22*r(),t=g+r(),h=.65+r()*.5,x=Math.cos(t)*o,z=Math.sin(t)*o,w=.055,lx=Math.cos(t)*.38,lz=Math.sin(t)*.38;for(const [px,py,pz] of [[x-Math.sin(g)*w,0,z+Math.cos(g)*w],[x+lx*h,h,z+lz*h],[x+Math.sin(g)*w,0,z-Math.cos(g)*w]])tuft.push(px,py,pz,Math.cos(t)*.4,.9,Math.sin(t)*.4);}
    return [rock,tuft].map((d,q)=>{const list=(q?world.tufts:world.stones).slice().sort((a,b)=>a[2]-b[2]),row=128,rows=[];list.forEach((p,i)=>{const k=Math.floor(p[2]/row);(rows[k]??={from:i,n:0}).n++;});const v=vao();buf(new Float32Array(d));attrs(6,[3,3]);gl.enableVertexAttribArray(2);gl.vertexAttribDivisor(2,1);return {vao:v,n:d.length/6,rows,row,inst:buf(new Float32Array(list.flat())),reach:q?180:430,kind:q};});})();
  const farMesh=(()=>{const N=236,v=new Float32Array((N+1)*(N+1)*6),id=[],px=i=>{const t=i/N*2-1;return Math.sign(t)*(Math.abs(t)*3200+Math.pow(Math.abs(t),3)*12000);},pz=j=>{const t=j/N;return -6500+t*13500+Math.pow(t,3)*16000;};
    for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const x=px(i),z=pz(j),inside=Math.abs(x)<1536-150&&z>150&&z<LEN-150,h=inside?-900:Math.max(-40,farHeight(x,z)-(Math.abs(x)<1560&&z>-20&&z<LEN?45:0)),e=60,gx=(farHeight(x+e,z)-farHeight(x-e,z))/(2*e),gz=(farHeight(x,z+e)-farHeight(x,z-e))/(2*e),l=Math.hypot(gx,1,gz),k=(j*(N+1)+i)*6;v.set([x,h,z,-gx/l,1/l,-gz/l],k);if(i<N&&j<N){const p=j*(N+1)+i;id.push(p,p+N+1,p+1,p+1,p+N+1,p+N+2);}}
    const a=vao();buf(v);attrs(6,[3,3]);buf(new Uint16Array(id),gl.ELEMENT_ARRAY_BUFFER);return {vao:a,n:id.length};})();
  const solid=d=>{const f=new Float32Array(d),v=vao();buf(f);attrs(10,[3,3,4]);return {vao:v,n:f.length/10};};
  const mesh={};for(const k in MESH)mesh[k]=solid(MESH[k]());
  // Everything that stands still in the valley, in one mesh.
  {const k=new Kit(),ROCK=[1,1,1,0],WOOD=[.20,.12,.07,.7],STEEL=[.12,.12,.13,.7];
    for(const p of scenery.props){
      if(p.kind==="arch")k.tube(p.points,t=>p.r*(1.2+1.1*Math.pow(Math.abs(t*2-1),3)),14,ROCK,.10);
      if(p.kind==="bridge")for(let i=1;i<p.points.length;i++){const a=p.points[i-1],b=p.points[i],c=a.map((x,q)=>(x+b[q])/2),l=Math.hypot(b[0]-a[0],b[1]-a[1]);k.quad([a[0],a[1],a[2]-.9],[a[0],a[1],a[2]+.9],[b[0],b[1],b[2]+.9],[b[0],b[1],b[2]-.9],WOOD);k.quad([a[0],a[1]-.25,a[2]-.9],[b[0],b[1]-.25,b[2]-.9],[b[0],b[1],b[2]-.9],[a[0],a[1],a[2]-.9],WOOD);for(const s of [-1,1]){k.tube([[a[0],a[1]+1.3,a[2]+s],[b[0],b[1]+1.3,b[2]+s]],.07,4,STEEL);k.tube([[a[0],a[1],a[2]+s],[a[0],a[1]+1.3,a[2]+s]],.04,3,STEEL);}
        if(l&&i%1===0){const col=[[.9,.12,.08],[.95,.75,.1],[.1,.35,.8],[.9,.9,.88],[.1,.5,.25]][i%5];k.quad([c[0]-.5,c[1]+1.3,c[2]-1.05],[c[0]+.5,c[1]+1.3,c[2]-1.05],[c[0]+.5,c[1]+.5,c[2]-1.15],[c[0]-.5,c[1]+.5,c[2]-1.15],[...col,.7]);}}
      if(p.kind==="cable"){k.tube(p.points,.12,4,STEEL);p.points.forEach((q,i)=>{const h=world.height(q[0],q[2]);k.tube([[q[0],h,q[2]],[q[0],q[1]+1,q[2]]],.55,5,STEEL);if(i<p.points.length-1){const n=p.points[i+1],m=q.map((x,j)=>mix(x,n[j],.45));k.box(m[0],m[1]-3.4,m[2],2.4,2.6,3.4,[.80,.10,.06,.7]);k.box(m[0],m[1]-3.0,m[2],2.5,1,2.8,[.03,.05,.07,1]);k.box(m[0],m[1]-1,m[2],.15,2.2,.15,STEEL);}});}}
    // The village, prayer flags at the exit and balloons over the valley.
    world.houses.forEach(([x,y,z,w,l,h,paint],i)=>{if(!i){k.box(x,y+8,z,6,18,6,[.8,.76,.68,.7]);for(const [a,b] of [[-1,-1],[-1,1],[1,1],[1,-1]])k.tri([x+a*3.6,y+17,z+b*3.6],[x,y+31,z],[x+(a===b?a:-a)*3.6,y+17,z+(a===b?-b:b)*3.6],[.14,.17,.16,.7]);return;}
      const c=paint?[.72,.66,.56,.7]:[.30,.18,.10,.7],R=[.16,.10,.08,.7],t=y+h,e=.8;k.box(x,y+h/2-1,z,w,h+2,l,c);k.quad([x-w/2-e,t-.4,z-l/2-e],[x-w/2-e,t-.4,z+l/2+e],[x,t+w*.45,z+l/2+e],[x,t+w*.45,z-l/2-e],R).quad([x+w/2+e,t-.4,z+l/2+e],[x+w/2+e,t-.4,z-l/2-e],[x,t+w*.45,z-l/2-e],[x,t+w*.45,z+l/2+e],R).tri([x-w/2,t,z-l/2],[x,t+w*.42,z-l/2],[x+w/2,t,z-l/2],c).tri([x-w/2,t,z+l/2],[x,t+w*.42,z+l/2],[x+w/2,t,z+l/2],c);
      for(const q of [-1,1])for(const s of [-.25,.25])k.quad([x+s*w-.6,y+h*.45,z+q*(l/2+.05)],[x+s*w-.6,y+h*.45+1.5,z+q*(l/2+.05)],[x+s*w+.6,y+h*.45+1.5,z+q*(l/2+.05)],[x+s*w+.6,y+h*.45,z+q*(l/2+.05)],[1,.62,.25,2]);k.box(x+w*.2,t+w*.42,z+l*.2,1,2.2,1,[.35,.25,.2,.7]);});
    for(const s of [-1,1]){const x=s*7,z=17,y=world.height(x,z);k.tube([[x,y-2,z],[x,y+5.5,z]],.09,5,WOOD);}
    {const a=[-7,world.height(-7,17)+5.4,17],b=[7,world.height(7,17)+5.4,17];for(let i=0;i<18;i++){const p=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-Math.sin(t*3.14)*1.2,17],u=p(i/18),w=p((i+.85)/18),c=[[.9,.12,.08],[.95,.75,.1],[.1,.35,.8],[.9,.9,.88],[.1,.5,.25]][i%5];k.quad([u[0],u[1],17],[w[0],w[1],17],[w[0],w[1]-.75,16.75],[u[0],u[1]-.75,16.75],[...c,.7]);}}
    for(const [x,y,z,s,c1,c2] of [[230,1500,1500,11,[.85,.12,.06],[.95,.85,.6]],[-330,1430,2150,13,[.06,.25,.5],[.95,.7,.1]],[-180,205,5250,12,[.9,.45,.05],[.9,.88,.8]],[210,250,5900,13,[.5,.06,.16],[.95,.8,.3]],[40,330,6350,12,[.05,.35,.33],[.95,.9,.8]]]){
      const prof=[[.12,-1.25],[.34,-1.02],[.72,-.55],[.96,0],[.86,.5],[.55,.84],[0,1]],n=16;for(let i=0;i<prof.length-1;i++)for(let j=0;j<n;j++){const p=(q,g)=>{const t=g/n*6.2832;return [x+Math.cos(t)*q[0]*s,y+q[1]*s,z+Math.sin(t)*q[0]*s];},N=(q,g)=>{const t=g/n*6.2832,l=Math.hypot(q[0],q[1]*.8);return [Math.cos(t)*q[0]/l,q[1]*.8/l,Math.sin(t)*q[0]/l];},a=prof[i],b=prof[i+1],c=[...((j>>1)%2?c1:c2),.7];k.tri(p(a,j),p(b,j),p(b,j+1),c,N(a,j),N(b,j),N(b,j+1)).tri(p(a,j),p(b,j+1),p(a,j+1),c,N(a,j),N(b,j+1),N(a,j+1));}
      k.box(x,y-s*1.62,z,s*.24,s*.18,s*.24,WOOD);for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])k.tube([[x+a*s*.1,y-s*1.5,z+b*s*.1],[x+a*s*.1,y-s*1.2,z+b*s*.1]],.06,3,STEEL);}
    mesh.still=solid(k.v);}
  const falls=(()=>{const v=[];for(const q of scenery.falls){const pts=q.points,w=q.w;let u=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),A=(p,s,uu)=>[p[0],p[1],p[2]+s*w*(1+uu*.003),s*.5+.5,uu,(p===a?i-1:i)/(pts.length-1)];v.push(...A(a,-1,u),...A(b,-1,u+l),...A(b,1,u+l),...A(a,-1,u),...A(b,1,u+l),...A(a,1,u));u+=l;}}const d=new Float32Array(v),a=vao();buf(d);attrs(6,[3,3]);return {vao:a,n:d.length/6};})();
  const rivers=(()=>{const v=[];for(const r of world.streams)for(let i=1;i<r.length;i++){const E=j=>{const a=r[Math.max(0,j-1)],b=r[Math.min(r.length-1,j+1)],l=Math.hypot(b[0]-a[0],b[2]-a[2])||1,nx=(b[2]-a[2])/l,nz=-(b[0]-a[0])/l,p=r[j];return s=>[p[0]+nx*s*p[3],p[1],p[2]+nz*s*p[3],s,p[4],p[5],p[3]];},A=E(i-1),B=E(i);v.push(...A(-1),...B(-1),...B(1),...A(-1),...B(1),...A(1));}const d=new Float32Array(v),a=vao();buf(d);attrs(7,[3,4]);return {vao:a,n:d.length/7};})();
  const SOFT=420,soft={data:new Float32Array(SOFT*8),vao:vao(),n:0};soft.buf=buf(soft.data.byteLength,gl.ARRAY_BUFFER,gl.DYNAMIC_DRAW);attrs(8,[4,4],0,1);
  const SH=2048,shadow=(()=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SH,SH);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);return {t,f,m:new Float32Array(16),x:1e9,y:0,z:0};})();
  // Nothing that casts these shadows moves, so the map is drawn again only after about two seconds of flight.
  function shadows(){
    const f=cam.f,l=Math.hypot(f[0],f[2])||1,cx=cam.x+f[0]/l*210,cz=cam.z+f[2]/l*210,cy=Math.max(0,world.height(cx,cz));if(Math.hypot(cx-shadow.x,cz-shadow.z,cy-shadow.y)<95)return;Object.assign(shadow,{x:cx,y:cy,z:cz});
    const W=340,D=900,a=SUN,k=Math.hypot(a[0],a[2]),r=[a[2]/k,0,-a[0]/k],u=[a[1]*r[2]-a[2]*r[1],a[2]*r[0]-a[0]*r[2],a[0]*r[1]-a[1]*r[0]],m=shadow.m,dot=v=>v[0]*cx+v[1]*cy+v[2]*cz;for(let i=0;i<3;i++){m[i*4]=r[i]/W;m[i*4+1]=u[i]/W;m[i*4+2]=-a[i]/D;m[i*4+3]=0;}m[12]=-dot(r)/W;m[13]=-dot(u)/W;m[14]=dot(a)/D;m[15]=1;
    gl.bindFramebuffer(gl.FRAMEBUFFER,shadow.f);gl.viewport(0,0,SH,SH);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(P.cast.p);gl.uniformMatrix4fv(P.cast.u.uSM,false,m);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);
    gl.uniform1f(P.cast.u.uInst,1);for(const t of tiles){if(!t.n||Math.hypot(t.x-cx,t.z-cz)>W*1.45+t.r)continue;const q=treeMesh[1];gl.bindVertexArray(q.vao);gl.bindBuffer(gl.ARRAY_BUFFER,treeInst);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,16,t.from*16);gl.vertexAttribDivisor(2,1);gl.drawArraysInstanced(gl.TRIANGLES,0,q.n,t.n);}
    gl.uniform1f(P.cast.u.uInst,0);gl.bindVertexArray(mesh.still.vao);gl.drawArrays(gl.TRIANGLES,0,mesh.still.n);gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  // ---- Targets ----
  let WW=2,HH=2,T=null;
  function target(w,h){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return {t,f,w,h};}
  const vp=new Float32Array(16),R3=new Float32Array(9),cam={x:0,y:0,z:0,f:[0,0,1],roll:0,tan:.8},planes=[];
  const mat=new Float32Array(16),I4=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);let time=0;
  const use=p=>{gl.useProgram(p.p);const u=p.u;if(u.uVP)gl.uniformMatrix4fv(u.uVP,false,vp);if(u.uEye)gl.uniform3f(u.uEye,cam.x,cam.y,cam.z);if(u.uTime)gl.uniform1f(u.uTime,time);if(u.uN)gl.uniform1i(u.uN,0);if(u.uH)gl.uniform1i(u.uH,1);if(u.uTex)gl.uniform1i(u.uTex,2);if(u.uNor)gl.uniform1i(u.uNor,3);if(u.uR)gl.uniformMatrix3fv(u.uR,false,R3);if(u.uShade)gl.uniform1i(u.uShade,8);if(u.uSM)gl.uniformMatrix4fv(u.uSM,false,shadow.m);return u;};
  function matrix(){
    const f=cam.f,l=Math.hypot(...f);for(let i=0;i<3;i++)f[i]/=l;let r=[-f[2],0,f[0]],q=Math.hypot(...r)||1;r=r.map(x=>x/q);let u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];const c=Math.cos(cam.roll),s=Math.sin(cam.roll),r2=r.map((x,i)=>x*c-u[i]*s);u=u.map((x,i)=>x*c+r[i]*s);r=r2;
    const ty=cam.tan,tx=ty*WW/HH,n=.7,fa=30000,a=(fa+n)/(fa-n),b=-2*fa*n/(fa-n),e=[cam.x,cam.y,cam.z],D=v=>-(v[0]*e[0]+v[1]*e[1]+v[2]*e[2]);
    for(let i=0;i<3;i++){vp[i*4]=r[i]/tx;vp[i*4+1]=u[i]/ty;vp[i*4+2]=f[i]*a;vp[i*4+3]=f[i];R3[i]=r[i];R3[3+i]=u[i];R3[6+i]=f[i];}vp[12]=D(r)/tx;vp[13]=D(u)/ty;vp[14]=D(f)*a+b;vp[15]=D(f);
    planes.length=0;for(const [v,t] of [[r,tx],[u,ty]])for(const s of [1,-1]){const k=Math.hypot(1,t);planes.push([(f[0]*t+v[0]*s)/k,(f[1]*t+v[1]*s)/k,(f[2]*t+v[2]*s)/k]);}
  }
  const seen=(x,y,z,r)=>planes.every(p=>p[0]*(x-cam.x)+p[1]*(y-cam.y)+p[2]*(z-cam.z)>-r);
  const g={
    gl,cam,world,mat,
    resize(w,h){if(T&&w===WW&&h===HH)return;canvas.width=w;canvas.height=h;WW=w;HH=h;if(T){for(const k of [T.scene,T.b1,T.b2]){gl.deleteTexture(k.t);gl.deleteFramebuffer(k.f);}gl.deleteRenderbuffer(T.c);gl.deleteRenderbuffer(T.d);gl.deleteFramebuffer(T.ms);}
      const ms=gl.createFramebuffer(),c=gl.createRenderbuffer(),d=gl.createRenderbuffer(),n=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));gl.bindRenderbuffer(gl.RENDERBUFFER,c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.RGBA8,w,h);gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,w,h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,ms);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);
      T={ms,c,d,scene:target(w,h),b1:target(Math.max(1,w>>2),Math.max(1,h>>2)),b2:target(Math.max(1,w>>4),Math.max(1,h>>4))};},
    get aspect(){return WW/HH;},
    // Where a point falls on the screen, -1 to 1, and whether it lies ahead.
    project(x,y,z){const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15],k=1/Math.max(1e-3,Math.abs(w));return {x:(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])*k,y:(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])*k,ahead:w>1};},
    puff(x,y,z,r,c,a){if(soft.n>=SOFT)return;soft.data.set([x,y,z,r,c[0],c[1],c[2],a],soft.n++*8);},
    begin(dt,fly){
      time=(time+dt)%3600;soft.n=0;matrix();shadows();gl.bindFramebuffer(gl.FRAMEBUFFER,T.ms);gl.viewport(0,0,WW,HH);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
      let u=use(P.ground);gl.uniform3f(u.uFly,fly.x,fly.y,fly.z);gl.uniform1f(u.uFlyR,fly.r);
      for(const t of tiles){t.d=Math.max(0,Math.hypot(t.x-cam.x,t.y-cam.y,t.z-cam.z)-t.r*.6);t.on=seen(t.x,t.y,t.z,t.r);}
      const list=tiles.filter(t=>t.on).sort((a,b)=>a.d-b.d);
      for(const t of list){const m=tile.lod[t.d<330?0:t.d<900?1:t.d<2200?2:3];gl.uniform2f(u.uTile,t.i,t.j);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0);}
      u=use(P.far);gl.uniform3f(u.uFly,0,-9999,0);gl.uniform1f(u.uFlyR,1);gl.bindVertexArray(farMesh.vao);gl.drawElements(gl.TRIANGLES,farMesh.n,gl.UNSIGNED_SHORT,0);
      use(P.tree);for(const t of list){if(!t.n||t.d>2600)continue;const m=treeMesh[t.d<150?0:t.d<650?1:2],n=t.d>1400?Math.ceil(t.n*.6):t.n;gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,treeInst);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,16,t.from*16);gl.vertexAttribDivisor(2,1);gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,n);}
      u=use(P.bit);for(const b of bits){gl.uniform1f(u.uKind,b.kind);gl.bindVertexArray(b.vao);gl.bindBuffer(gl.ARRAY_BUFFER,b.inst);const z0=Math.max(0,Math.floor((cam.z-b.reach)/b.row)),z1=Math.floor((cam.z+b.reach)/b.row);for(let k=z0;k<=z1;k++){const w=b.rows[k];if(!w||cam.f[2]>.35&&(k+1)*b.row<cam.z-8)continue;gl.vertexAttribPointer(2,4,gl.FLOAT,false,16,w.from*16);gl.drawArraysInstanced(gl.TRIANGLES,0,b.n,w.n);}}
      if(cam.y<1500||cam.z>2500){use(P.water);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-24);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disable(gl.POLYGON_OFFSET_FILL);}
      g.solid("still",I4,null,0);
      u=use(P.sky);gl.uniform2f(u.uTan,cam.tan*WW/HH,cam.tan);gl.depthFunc(gl.LEQUAL);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthFunc(gl.LESS);
    },
    solid(name,m,flex,local=1){const u=use(P.solid);gl.uniformMatrix4fv(u.uM,false,m);gl.uniform1f(u.uT,time);gl.uniform1f(u.uLocal,local);if(flex)gl.uniform4f(u.uFlex,flex[0],flex[1],flex[2],1);else gl.uniform4f(u.uFlex,0,0,0,0);gl.bindVertexArray(mesh[name].vao);gl.drawArrays(gl.TRIANGLES,0,mesh[name].n);},
    finish(o){
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      use(P.river);gl.bindVertexArray(rivers.vao);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-4);gl.drawArrays(gl.TRIANGLES,0,rivers.n);gl.disable(gl.POLYGON_OFFSET_FILL);
      use(P.fall);gl.bindVertexArray(falls.vao);gl.drawArrays(gl.TRIANGLES,0,falls.n);
      if(soft.n){use(P.soft);gl.bindVertexArray(soft.vao);gl.bindBuffer(gl.ARRAY_BUFFER,soft.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,soft.data,0,soft.n*8);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,soft.n);}
      if(o.wind>.01){const u=use(P.wind);gl.uniform3f(u.uVel,o.vx,o.vy,o.vz);gl.uniform1f(u.uAmt,o.wind);gl.bindVertexArray(empty);gl.drawArrays(gl.LINES,0,440);}
      gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,T.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,T.scene.f);gl.blitFramebuffer(0,0,WW,HH,0,0,WW,HH,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
      gl.bindVertexArray(empty);const pass=(from,to,cut)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,to.f);gl.viewport(0,0,to.w,to.h);const u=use(P.down);gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,from.t);gl.uniform1i(u.uS,4);gl.uniform2f(u.uPx,1.3/to.w,1.3/to.h);gl.uniform1f(u.uCut,cut);gl.drawArrays(gl.TRIANGLES,0,3);};pass(T.scene,T.b1,.90);pass(T.b1,T.b2,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,WW,HH);const u=use(P.final);[T.scene,T.b1,T.b2].forEach((t,i)=>{gl.activeTexture(gl.TEXTURE4+i);gl.bindTexture(gl.TEXTURE_2D,t.t);});gl.uniform1i(u.uS,4);gl.uniform1i(u.uB1,5);gl.uniform1i(u.uB2,6);
      const sx=SUN[0]*R3[0]+SUN[1]*R3[1]+SUN[2]*R3[2],sy=SUN[0]*R3[3]+SUN[1]*R3[4]+SUN[2]*R3[5],sz=SUN[0]*R3[6]+SUN[1]*R3[7]+SUN[2]*R3[8];
      gl.uniform2f(u.uSunP,sz>0?sx/sz/(cam.tan*WW/HH)*.5+.5:.5,sz>0?sy/sz/cam.tan*.5+.5:2);gl.uniform1f(u.uSunA,Math.max(0,sz-.3)*1.6);gl.uniform2f(u.uFocus,o.fx,o.fy);gl.uniform1f(u.uBlur,o.blur);gl.uniform1f(u.uAsp,WW/HH);gl.uniform1f(u.uFade,o.fade);gl.drawArrays(gl.TRIANGLES,0,3);
    },
  };
  return g;
}
