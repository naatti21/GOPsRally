// All light, sky and water colours. Colours are linear until finish().
const HEAD="#version 300 es\nprecision highp float;\nprecision highp int;\n";
const SKY=`
uniform vec3 uSun,uSunC,uZenith,uHorizon,uGlow,uLand,uDeep,uClear,uFoamC,uAmb; uniform float uTime,uSpace; uniform sampler2D uNoise;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 skyBase(vec3 d){
  float up=max(d.y,0.);
  vec3 c=mix(uHorizon,uZenith,1.-exp(-up*3.2));
  float s=max(dot(d,uSun),0.);
  return c+uGlow*(pow(s,5.)*.45+pow(s,48.)*.9);
}
vec3 finish(vec3 c){
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(.4545));
  float l=dot(c,vec3(.3,.55,.15));return mix(vec3(l),c,1.12);
}
vec3 haze(vec3 c,vec3 ray,float dist){
  vec3 h=skyBase(normalize(vec3(ray.x,abs(ray.y)*.3+.01,ray.z)));
  return mix(c,h,(1.-exp(-dist*dist*.000022))*.92);
}`;
export const skyVS=HEAD+`out vec2 vP;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vP=p;gl_Position=vec4(p,.99999,1.);}`;
export const skyFS=HEAD+SKY+`
in vec2 vP;out vec4 o;uniform vec3 uRight,uUp,uFwd;uniform vec2 uTan;uniform float uTravel;
float ridge(float a,float s){return sin(a*3.1+s)*.5+sin(a*7.3+s*2.)*.28+sin(a*17.+s)*.13+sin(a*41.)*.05;}
void main(){
  vec3 d=normalize(uFwd+uRight*vP.x*uTan.x+uUp*vP.y*uTan.y);
  vec3 c=skyBase(d);float s=dot(d,uSun);
  if(uSpace>.5){
    vec4 n=texture(uNoise,d.yz*.45+d.x*.2),m=texture(uNoise,d.zy*1.1+.3);
    float neb=smoothstep(.42,.9,n.r*.7+m.r*.4);
    c+=neb*mix(vec3(.01,.16,.19),vec3(.62,.13,.08),smoothstep(-.5,.5,d.z))*.42;
    vec2 g=vec2(atan(d.z,d.x)*95.,d.y*95.);float h=hash(floor(g));vec2 q=fract(g)-.5;
    c+=step(.955,h)*smoothstep(.22,.0,length(q))*(.5+.5*sin(uTime*2.+h*90.))*vec3(1.6,1.7,1.9);
    // A ringed planet low over the wave.
    vec3 pc=normalize(vec3(.86,.30,.42));vec3 px=normalize(cross(pc,vec3(.25,1.,.1))),py=cross(px,pc);
    vec2 u=vec2(dot(d,px),dot(d,py))/.21;float r=length(u);
    float front=dot(d,pc);
    if(front>0.){
      vec2 e=vec2(u.x,u.y*4.2);float er=length(e);float band=smoothstep(1.35,1.4,er)*smoothstep(2.35,2.25,er)*(.55+.45*sin(er*34.))*(1.-smoothstep(1.72,1.76,er)*smoothstep(1.86,1.82,er));
      if(r<1.){
        vec3 nn=vec3(u,sqrt(1.-r*r));float li=max(dot(nn,normalize(vec3(-.75,.45,.45))),0.);
        float st=u.y+.12*u.x+(texture(uNoise,vec2(u.x*.12,u.y*.6)).r-.5)*.16;
        vec3 pcol=mix(vec3(.95,.46,.18),vec3(.98,.80,.52),.5+.5*sin(st*17.));
        c=pcol*(li*1.25+.03)+vec3(.9,.4,.2)*pow(1.-nn.z,3.)*.5*li;
      }
      if(r>1.||u.y<0.)c=mix(c,vec3(1.,.78,.52)*(.9),band*.8);
    }
  }else{
    float up=max(d.y,.02);vec2 w=d.xz/(up+.12);
    vec4 n=texture(uNoise,w*.035+vec2(uTime*.0006,0.)),m=texture(uNoise,w*.13+vec2(uTime*.0012,.4));
    float cl=smoothstep(.50,.78,n.r*.72+m.r*.32)*smoothstep(.0,.16,d.y);
    float lit=smoothstep(.35,.8,m.g);
    vec3 cc=mix(uHorizon*.75+uAmb*.35,uSunC*.62+uHorizon*.35,.35+.65*lit);cc+=uGlow*pow(max(s,0.),10.)*.6;
    c=mix(c,cc,cl*.8);
    c+=uSunC*smoothstep(.9988,.9993,s)*9.;
    // Far headlands. They slide slowly as the wave runs along the coast.
    float az=atan(d.z,d.x)+uTravel*.00002;
    float a1=.034+.028*ridge(az*1.4,1.7),a2=.018+.02*ridge(az*2.3+uTravel*.00004,4.2);
    float gate=smoothstep(-.25,.15,d.z+.25);
    a1*=gate;a2*=smoothstep(.0,.35,d.z);
    c=mix(c,mix(uLand,uHorizon,.62),smoothstep(.0015,-.0015,d.y-a1));
    c=mix(c,mix(uLand,uHorizon,.28),smoothstep(.0015,-.0015,d.y-a2));
  }
  o=vec4(finish(c),1.);
}`;
export const waterVS=HEAD+`
layout(location=0) in vec2 aDP;layout(location=1) in vec4 aZY;layout(location=2) in vec3 aN;layout(location=3) in vec3 aM;layout(location=4) in float aArc;
uniform mat4 uVP;uniform float uH,uK,uTime,uX;out vec3 vW,vN;out vec4 vI;
void main(){
  vec2 zy=mix(aZY.xy,aZY.zw,uK)*uH;vec3 n=normalize(mix(aN,aM,uK));vec3 w=vec3(aDP.x,zy.y,zy.x);
  float xw=aDP.x+uX,out_=smoothstep(8.6,10.,aDP.y)*(1.-smoothstep(13.,15.,aDP.y));
  // Broken water churns; open water carries a small chop.
  float churn=smoothstep(5.,-8.,aDP.x)*out_*smoothstep(-85.,-30.,aDP.x);
  float b=sin(xw*1.9+uTime*5.)*sin(w.z*2.3-uTime*6.1)+.6*sin(xw*4.3-uTime*8.)*sin(w.z*3.9+uTime*7.)+.7*sin(xw*.8+w.z);
  w+=n*churn*b*.34;
  float chop=1.-smoothstep(2.4,4.2,aDP.y)*(1.-smoothstep(13.5,14.5,aDP.y));
  w.y+=chop*(.10*sin(xw*.35+uTime*1.1+w.z*.2)+.07*sin(w.z*.6-uTime*1.5+xw*.13));
  // The lip edge is ragged.
  float tip=smoothstep(1.1,.0,abs(aDP.y-10.))*smoothstep(24.,10.,aDP.x)*smoothstep(-14.,-6.,aDP.x);
  w.y-=tip*(.16+.16*sin(xw*2.7+uTime*3.)+.12*sin(xw*6.1-uTime*4.));w.z+=tip*.12*sin(xw*3.7-uTime*2.);
  vW=w;vN=n;vI=vec4(xw,aDP.y,aArc*uH,aDP.x);gl_Position=uVP*vec4(w,1.);
}`;
export const waterFS=HEAD+SKY+`
in vec3 vW,vN;in vec4 vI;out vec4 o;uniform vec3 uEye,uRider;uniform float uH,uK,uGlowFoam,uShade;uniform sampler2D uRipple;
void main(){
  float d=vI.w,p=vI.y;vec3 V=vW-uEye;float dist=length(V);V/=dist;
  float flow=uTime*2.6*smoothstep(2.6,5.,p);
  vec2 uv=vec2(vI.x,vI.z-flow);
  float fade=1./(1.+dist*dist*.0012);
  vec3 r1=texture(uRipple,uv*vec2(.0625,.11)).xyz*2.-1.,r2=texture(uRipple,uv*vec2(.1875,.27)+vec2(0.,uTime*.05)).xyz*2.-1.;
  vec3 N=normalize(vN),X=normalize(vec3(1.,0.,0.)-N*N.x),T=cross(N,X);
  vec2 rp=(r1.xy*.34+r2.xy*.26)*(.25+.75*fade);
  vec3 n=normalize(N+X*rp.x+T*rp.y);
  if(dot(n,V)>0.)n=normalize(n-V*dot(n,V)*1.02);
  float nv=max(-dot(n,V),0.),fr=.025+.975*pow(1.-nv,5.);
  vec3 R=reflect(V,n);
  // Water thickness: the upper wall and the thrown lip let the sun through.
  float wall=smoothstep(4.3,8.2,p)*(1.-smoothstep(12.,13.6,p));
  float thin=wall*smoothstep(75.,18.,d);
  float through=pow(max(dot(V,uSun),0.),2.5);
  float hgt=clamp(vW.y/uH,0.,1.2);
  vec3 body=mix(uDeep,uClear,clamp(.10+.55*thin*hgt+.12*(r1.x+r2.y)*wall,0.,1.));
  body*=.55+.45*max(N.y*.5+.5,0.);
  body+=uClear*thin*(.22+1.5*through)*uSunC*.42*(.75+.5*r1.y);
  // Roof of the tube over the camera is dim, its mouth is bright.
  float inside=smoothstep(8.,2.,d)*smoothstep(4.2,5.5,p)*(1.-smoothstep(9.3,10.2,p));
  body*=1.-.35*inside;
  vec3 refl=skyBase(vec3(R.x,abs(R.y),R.z));
  float block=smoothstep(.12,-.25,R.y);refl=mix(refl,uDeep*1.2+uClear*.12,block*.85);
  if(p>4.&&p<9.)refl=mix(refl,uClear*.35,smoothstep(12.,3.,d)*.6);
  vec3 c=mix(body,refl,fr*.92);
  float sp=pow(max(dot(R,uSun),0.),220.);c+=uSunC*sp*(3.2*fade+.6);
  c+=uSunC*pow(max(dot(R,uSun),0.),24.)*.10;
  // Foam: lace drawn up the face, a white lip and broken water behind the curl.
  vec4 f1=texture(uNoise,uv*vec2(.0625,.075)),f2=texture(uNoise,uv*vec2(.25,.19)+.37),f3=texture(uNoise,uv*vec2(.5,.055));
  float lace=f1.g*.55+f2.g*.45;
  float face=smoothstep(3.4,4.6,p)*(1.-smoothstep(9.,9.8,p));
  float a=face*(.03+.30*smoothstep(16.,-3.,d))+face*.16*f3.r*smoothstep(40.,5.,d);
  vec4 st=texture(uNoise,vec2(vI.x*.375,p*.11-uTime*.35)),sm=texture(uNoise,vec2(vI.x*.125+.3,p*.05-uTime*.18));
  float strand=st.r*.6+sm.r*.5,edge=abs(p-10.),curt=smoothstep(8.8,9.6,p)*(1.-smoothstep(10.8,12.2,p))*smoothstep(24.,14.,d);
  if(edge<.62*smoothstep(12.+7.*uK,7.+7.*uK,d)*smoothstep(-6.,0.,d)*(1.35-strand*1.5)&&d<26.&&d>-6.)discard;
  // Water between the camera and the rider thins out instead of filling the view.
  if(p>9.2&&p<14.&&d>-8.&&smoothstep(7.5,2.5,dist)*1.25>.25+st.g*.5+sm.r*.45)discard;
  float tip=1.-smoothstep(.1,1.1,edge);a=max(a,tip*smoothstep(25.,11.,d)*(.25+1.25*strand));
  float crest=(1.-smoothstep(.2,1.3,abs(p-9.8)))*smoothstep(48.,22.,d);a=max(a,crest*.55);
  float outer=smoothstep(10.2,11.,p)*(1.-smoothstep(13.2,15.,p));a=max(a,outer*(.12+.30*strand+.8*smoothstep(4.,-4.,d)));
  float foot=smoothstep(1.5,3.2,p)*(1.-smoothstep(4.,4.8,p));a=max(a,foot*smoothstep(9.,-1.,d)*1.1);
  float pit=smoothstep(2.6,3.4,p)*(1.-smoothstep(3.4,4.1,p));a=max(a,pit*smoothstep(4.,1.,d)*1.2);
  a=max(a,smoothstep(-10.,-24.,d)*(1.-smoothstep(13.5,15.4,p))*smoothstep(.8,2.5,p)*1.1);
  a*=smoothstep(-200.,-60.,d);
  float foam=smoothstep(1.02-a,1.32-a,lace+.28*f1.r);
  float web=smoothstep(.50,.66,lace)*face*smoothstep(48.,4.,d)*.26*smoothstep(.35,.62,f1.r);foam=max(foam,web);
  vec3 fn=normalize(N+X*(f2.r-.5)*1.1+T*(f1.r-.5)*1.1);
  float li=max(dot(fn,uSun),0.)*.75+.35*through*wall+.12;
  vec3 fc=uFoamC*(uAmb*(.62+.38*fn.y)+uSunC*li*.62)*(.72+.42*f2.r);
  fc+=uFoamC*uGlowFoam*(.35+.9*lace);
  fc*=1.-.35*inside;
  c=mix(c,c*(.55+.9*strand)+uFoamC*uSunC*.10*smoothstep(.5,.8,strand),curt);
  c=mix(c,fc*(1.-curt*.45*(1.-strand)),foam*.94);
  // Soft contact shadow under the board.
  vec3 q=vW-uRider;float sh=1.-uShade*exp(-dot(q,q)*1.3);c*=sh;
  c=haze(c,V,dist);
  o=vec4(finish(c),1.);
}`;
export const solidVS=HEAD+`
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;
uniform mat4 uVP,uM;out vec3 vW,vN,vC;
void main(){vec4 w=uM*vec4(aPos,1.);vW=w.xyz;mat3 m=mat3(uM);vN=normalize(m*(aN/max(vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])),vec3(1e-6))));vC=aC;gl_Position=uVP*w;}`;
export const solidFS=HEAD+SKY+`
in vec3 vW,vN,vC;out vec4 o;uniform vec3 uEye,uTint;uniform float uEmit,uAlpha;
void main(){
  vec3 V=vW-uEye;float dist=length(V);V/=dist;vec3 n=normalize(vN);if(dot(n,V)>0.)n=-n;
  vec3 b=vC*uTint;float l=max(dot(n,uSun),0.);l=smoothstep(.02,.45,l);
  float rim=pow(1.-max(-dot(n,V),0.),3.);
  vec3 c=b*(uAmb*(.62+.38*n.y)*1.05+uSunC*l*.72)+uSunC*rim*.28*(.4+.6*max(dot(V,uSun),0.))+b*uEmit;
  c+=b*uClear*.18*max(-n.y,0.);
  o=vec4(finish(haze(c,V,dist)),uAlpha);
}`;
export const dropVS=HEAD+`
layout(location=0) in vec4 aP;layout(location=1) in vec2 aS;uniform mat4 uVP;uniform float uPx;out float vA;out float vR;
void main(){gl_Position=uVP*vec4(aP.xyz,1.);vA=aS.y*smoothstep(1.2,4.5,gl_Position.w);vR=aP.w;gl_PointSize=clamp(aP.w*uPx/gl_Position.w,1.,uPx*.07);}`;
export const dropFS=HEAD+SKY+`
in float vA,vR;out vec4 o;uniform float uGlowFoam;
void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;
  float soft=mix(1.-r*r,pow(1.-r,1.5)*.55,smoothstep(.25,.8,vR));
  vec3 c=uFoamC*(uAmb*.75+uSunC*.42*(1.-.4*q.y)+uGlowFoam*.8);o=vec4(finish(c),soft*vA);}`;
export const trailVS=HEAD+`layout(location=0) in vec3 aP;layout(location=1) in vec3 aQ;uniform mat4 uVP;out vec3 vQ;void main(){vQ=aQ;gl_Position=uVP*vec4(aP,1.);vQ.z*=smoothstep(2.,6.,gl_Position.w);gl_Position.z-=.0006*gl_Position.w;}`;
export const trailFS=HEAD+SKY+`
in vec3 vQ;out vec4 o;uniform float uGlowFoam;
void main(){float e=1.-abs(vQ.x);vec4 n=texture(uNoise,vec2(vQ.y*.125,vQ.x*.22+.2));
  float edge=smoothstep(.0,.25,e)*(.45+.75*smoothstep(.65,.1,e));
  float a=smoothstep(.95-vQ.z*1.05,1.25-vQ.z*1.05,n.g*.75+edge*.45);
  o=vec4(finish(uFoamC*(uAmb*.8+uSunC*.35+uGlowFoam*.9)),a*.62*min(1.,vQ.z*2.)*smoothstep(0.,.2,e));}`;
