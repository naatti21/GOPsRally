// WebGL 2 drawing in the look of a two-colour print: paper, two inks and black, each laid
// down as halftone dots. Shaders output ink coverage, never a colour of their own.
import {height} from "./sim.mjs";
const HEAD="#version 300 es\nprecision highp float;\nprecision highp int;\n";
const PRINT=`
uniform vec3 uPaper,uA,uB,uK;uniform float uCell;
float dots(float c,float ang,vec2 off){
  float s=sin(ang),k=cos(ang);vec2 p=mat2(k,s,-s,k)*(gl_FragCoord.xy+off)*6.28318/uCell;
  float v=.5+.25*(cos(p.x)+cos(p.y)),w=.9/uCell;
  c=clamp(c,0.,1.);return c<=.015?0.:c>=.985?1.:smoothstep(1.-c-w,1.-c+w,v);
}
// a, b: the two inks, c.z: black. Overprinting multiplies, as ink does.
vec3 ink(vec3 c){
  vec3 o=uPaper;
  o*=mix(vec3(1.),uA,dots(c.x,.26,vec2(0.)));
  o*=mix(vec3(1.),uB,dots(c.y,1.31,vec2(uCell*.3)));
  return o*mix(vec3(1.),uK,dots(c.z,.785,vec2(0.)));
}`;
const RADIUS=`uniform float uR,uPh,uRot;uniform vec3 uW;
float lift(float b){float a=b-uRot;return uW.x*sin(3.*a+uPh)+uW.y*sin(5.*a+uPh*2.)+uW.z*sin(9.*a+uPh*3.);}
float tilt(float b){float a=b-uRot;return 3.*uW.x*cos(3.*a+uPh)+5.*uW.y*cos(5.*a+uPh*2.)+9.*uW.z*cos(9.*a+uPh*3.);}`;
const planetVS=HEAD+RADIUS+`
layout(location=0) in vec2 aS;uniform mat4 uVP;uniform vec3 uC;uniform float uGrow,uSquash;out vec3 vN,vL,vW;
void main(){
  float st=sin(aS.y),ct=cos(aS.y);float w=st*st*st;vec3 u=vec3(cos(aS.x)*st,sin(aS.x)*st,ct);
  float r=uR+lift(aS.x)*w+uGrow;vec3 t=vec3(-sin(aS.x),cos(aS.x),0.);
  vN=normalize(u-t*tilt(aS.x)*w/uR);float c=cos(uRot),s=sin(uRot);vL=vec3(c*u.x+s*u.y,-s*u.x+c*u.y,u.z);
  vec3 p=u*r;p.z*=uSquash;vW=uC+p;gl_Position=uVP*vec4(vW,1.);
}`;
const planetFS=HEAD+PRINT+`
in vec3 vN,vL,vW;out vec4 o;uniform int uKind;uniform float uTime,uSeed,uFlash;uniform vec3 uEye;uniform vec4 uGlow;
float hash(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.7))+uSeed*9.)*43758.5);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  float a=mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);return a;}
void main(){
  vec3 n=normalize(vN),v=normalize(uEye-vW);float l=dot(n,normalize(vec3(-.5,.72,.62)));float shade=smoothstep(.55,-.55,l);
  vec3 c=vec3(0.);float nz=noise(vL*2.6),nf=noise(vL*7.);
  if(uKind==0||uKind==1){ // rock: craters
    c=vec3(.0,.30+.7*shade,.55*shade*shade);
    for(int i=0;i<7;i++){vec3 q=normalize(vec3(hash(vec3(i,1,2))-.5,hash(vec3(i,3,4))-.5,hash(vec3(i,5,6))*.9-.15));float r=.10+.17*hash(vec3(i,7,8)),d=distance(vL,q);
      if(d<r){float e=dot(vL-q,vec3(-.5,.72,.3))/r;c.y=clamp(c.y+.28+.5*e,0.,1.);}else if(d<r*1.18)c.y*=.35;}
  }else if(uKind==2){ // gum: glossy, both inks
    c=vec3(.92,.10+.75*shade,.35*shade*shade);float s=pow(max(dot(reflect(-v,n),normalize(vec3(-.5,.75,.5))),0.),26.);if(s>.35)c=vec3(0.);
    c.x-=.4*smoothstep(.62,.7,nz);
  }else if(uKind==3){ // ice: paper white with facets
    float f=floor(noise(vL*3.4+4.)*5.)/5.;c=vec3(0.,.55*shade+.28*step(.62,f),.25*shade*shade);float cr=abs(noise(vL*3.4+4.)*5.-floor(noise(vL*3.4+4.)*5.+.5));c.z=max(c.z,.9*(1.-smoothstep(.02,.05,cr)));
  }else if(uKind==4){ // soda: fizzy liquid
    float w=vL.y+.05*sin(vL.x*9.+uTime*3.);c=vec3(.55,.12+.5*shade+.2*step(0.,sin(w*16.-uTime*2.)),.0);
    vec3 b=vL*9.+vec3(0.,-uTime*1.6,0.);vec3 q=fract(b)-.5;if(length(q)<.12+.2*hash(floor(b)))c=vec3(.0,.0,.0);
  }else if(uKind==5){ // spinning: beach-ball stripes
    float a=atan(vL.y,vL.x),k=step(0.,sin(a*6.));c=vec3(.95*k,.10+.75*shade,.5*shade*shade);
  }else if(uKind==6){ // the exit: checkered
    float a=atan(vL.y,vL.x),k=step(0.,sin(a*8.)*sin(acos(clamp(vL.z,-1.,1.))*9.));c=vec3(.0,.5*shade,k*.97);
  }else{ // headquarters: brick
    vec2 b=vec2(atan(vL.y,vL.x)*9.,acos(clamp(vL.z,-1.,1.))*9.);b.x+=.5*mod(floor(b.y),2.);vec2 q=fract(b);float m=step(.08,q.x)*step(.12,q.y);c=vec3(.75*m,(.35+.65*shade)*m,.6*shade*shade);
  }
  c.y+=.10*(nf-.5);
  float rim=dot(n,v);c.z=max(c.z,step(rim,.17));
  c=mix(c,vec3(0.),uFlash*.8);o=vec4(ink(c),1.);
}`;
const skyVS=HEAD+`out vec2 vP;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vP=p;gl_Position=vec4(p,.9999,1.);}`;
const skyFS=HEAD+PRINT+`
in vec2 vP;out vec4 o;uniform vec2 uCam,uSpan;uniform float uTime,uGap,uGuard,uDark;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float star(vec2 p,float r){float a=atan(p.y,p.x),d=length(p);float k=r*(.55+.45*cos(a*4.));return step(d,k);}
void main(){
  vec2 w=uCam*.35+vP*uSpan;vec3 c=vec3(.86,0.,0.);
  // Big slow swirls: lighter rings of ink.
  vec2 g=floor(w/46.),q=w-(g+.5)*46.;float h=hash(g);vec2 off=(vec2(h,hash(g+7.))-.5)*20.;float d=length(q-off),R=7.+13.*hash(g+3.);
  if(h>.35){float a=atan(q.y-off.y,q.x-off.x);float ring=sin(d*1.5-a*2.+uTime*.15);c.x-=.5*smoothstep(R,R*.35,d)*step(0.,ring);}
  for(int i=0;i<2;i++){float z=i==0?7.:13.;vec2 s=uCam*(i==0?.12:.2)+vP*uSpan;vec2 e=floor(s/z),r=s-(e+.5)*z;float k=hash(e+float(i)*31.);
    if(k>.45){vec2 o2=(vec2(hash(e+2.),hash(e+5.))-.5)*z*.6;float t=.5+.5*sin(uTime*1.3+k*50.);if(star(r-o2,(i==0?.42:1.05)*(.7+.5*k)*(.8+.2*t))>.5)c=vec3(0.);}}
  c.y+=uDark*(.55+.2*vP.y);
  // The guard's shadow rises before the guard does.
  float gy=(uGuard-vP.y*uSpan.y-uCam.y)/uSpan.y;c.z=max(c.z,smoothstep(-.35,1.1,gy)*.9);
  o=vec4(ink(c),1.);
}`;
const solidVS=HEAD+`
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;uniform mat4 uVP,uM;uniform float uGrow;out vec3 vN,vC;
void main(){mat3 m=mat3(uM);vN=normalize(m*(aN/max(vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])),vec3(1e-6))));vec4 w=uM*vec4(aPos,1.);w.xyz+=vN*uGrow;w.z-=uGrow*2.6;vC=aC;gl_Position=uVP*w;}`;
const solidFS=HEAD+PRINT+`
in vec3 vN,vC;out vec4 o;uniform vec3 uTint;uniform float uLine,uUse;
void main(){if(uLine>.5){o=vec4(uPaper*uK,1.);return;}
  float l=dot(normalize(vN),normalize(vec3(-.5,.72,.62))),s=smoothstep(.35,-.5,l);vec3 c=mix(vC,uTint,uUse);c.y+=.55*s*(1.-c.z);c.z+=.25*s*s;o=vec4(ink(c),1.);}`;
const bitVS=HEAD+`layout(location=0) in vec4 aP;layout(location=1) in vec4 aI;uniform mat4 uVP;uniform float uPx;out vec4 vI;out float vA;void main(){gl_Position=uVP*vec4(aP.xyz,1.);gl_PointSize=max(1.5,aP.w*uPx/gl_Position.w);vI=aI;vA=aI.w;}`;
const bitFS=HEAD+PRINT+`in vec4 vI;in float vA;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;
  if(vA>50.){float a=atan(q.y,q.x);if(length(q)>.55+.45*cos(a*4.+vA))discard;o=vec4(ink(vI.xyz),1.);if(length(q)>.36+.36*cos(a*4.+vA))o=vec4(uPaper*uK,1.);return;}
  if(vA>9.){if(dot(q,q)>1.)discard;o=vec4(ink(vI.xyz),1.);return;}
  float c=cos(vA*6.3),s=sin(vA*6.3);q=mat2(c,s,-s,c)*q;if(abs(q.x)>.7||abs(q.y)>.45)discard;o=vec4(ink(vI.xyz),1.);if(abs(q.x)>.5||abs(q.y)>.25)o=vec4(uPaper*uK,1.);}`;

const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
class Kit{
  constructor(){this.v=[];}
  tri(a,b,c,col,na,nb,nc){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];const n=norm([u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]);this.v.push(...a,...(na||n),...col,...b,...(nb||n),...col,...c,...(nc||n),...col);return this;}
  quad(a,b,c,d,col){return this.tri(a,b,c,col).tri(a,c,d,col);}
  box(x,y,z,w,h,l,col){const X=[x-w/2,x+w/2],Y=[y-h/2,y+h/2],Z=[z-l/2,z+l/2],p=(i,j,k)=>[X[i],Y[j],Z[k]];
    return this.quad(p(0,0,1),p(1,0,1),p(1,1,1),p(0,1,1),col).quad(p(1,0,0),p(0,0,0),p(0,1,0),p(1,1,0),col).quad(p(0,1,1),p(1,1,1),p(1,1,0),p(0,1,0),col).quad(p(0,0,0),p(1,0,0),p(1,0,1),p(0,0,1),col).quad(p(1,0,1),p(1,0,0),p(1,1,0),p(1,1,1),col).quad(p(0,0,0),p(0,0,1),p(0,1,1),p(0,1,0),col);}
  lathe(rings,n=12,at=[0,0,0],sz=1){
    for(let r=0;r<rings.length-1;r++)for(let i=0;i<n;i++){
      const [ra,ya]=rings[r],[rb,yb,col]=rings[r+1],t=k=>k/n*Math.PI*2,q=(R,y,k)=>[at[0]+Math.cos(t(k))*R,at[1]+y,at[2]+Math.sin(t(k))*R*sz],nr=k=>norm([Math.cos(t(k)),(ra-rb)/((yb-ya)||1e-3),Math.sin(t(k))]);
      const a=q(ra,ya,i),b=q(ra,ya,i+1),c=q(rb,yb,i+1),d=q(rb,yb,i);
      if(ra>1e-4)this.tri(a,c,b,col,nr(i),nr(i+1),nr(i+1));if(rb>1e-4)this.tri(a,d,c,col,nr(i),nr(i),nr(i+1));}
    return this;}
  ball(R,col,n=14,at=[0,0,0],sy=1){const r=[];for(let i=0;i<=8;i++){const t=-Math.PI/2+Math.PI*i/8;r.push([Math.cos(t)*R,Math.sin(t)*R*sy,col]);}return this.lathe(r,n,at);}
  disc(R,z,col,at=[0,0],n=24,sy=1){for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832;this.tri([at[0],at[1],z],[at[0]+Math.cos(a)*R,at[1]+Math.sin(a)*R*sy,z],[at[0]+Math.cos(b)*R,at[1]+Math.sin(b)*R*sy,z],col);}return this;}
}
const W=[0,0,0],K=[0,0,1],A=[1,0,0],B=[0,.85,0],AB=[1,.85,0];
const bar=(k,x0,y0,x1,y1,w,z,col)=>{const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy),nx=-dy/l*w/2,ny=dx/l*w/2;return k.quad([x0+nx,y0+ny,z],[x0-nx,y0-ny,z],[x1-nx,y1-ny,z],[x1+nx,y1+ny,z],col);};
const MESHES={
  limb:()=>new Kit().lathe([[0,0,W],[.85,.02,W],[1,.14,W],[.94,.5,W],[.8,.88,W],[.6,.99,W],[0,1,W]],10).v,
  ball:()=>new Kit().ball(1,W).v,
  torso:()=>new Kit().lathe([[0,-.05,W],[.74,0,W],[.80,.25,W],[.95,.6,W],[1,.84,W],[.6,1,W],[0,1.05,W]],12).v,
  board:()=>{const k=new Kit(),n=14;const y=t=>{const e=Math.max(0,Math.abs(t)-.66)/.34;return e*e*.17;},hw=t=>.21*Math.pow(1-Math.pow(Math.abs(t),6),.5);
    for(let i=0;i<n;i++){const a=i/n*2-1,b=(i+1)/n*2-1,p=(t,s,u)=>[t*.86,y(t)+u,s*Math.max(.03,hw(t))];k.quad(p(a,-1,.05),p(a,1,.05),p(b,1,.05),p(b,-1,.05),K).quad(p(a,1,-.05),p(a,-1,-.05),p(b,-1,-.05),p(b,1,-.05),i%4<2?AB:W).quad(p(a,1,.05),p(a,1,-.05),p(b,1,-.05),p(b,1,.05),W).quad(p(a,-1,-.05),p(a,-1,.05),p(b,-1,.05),p(b,-1,-.05),W);}
    for(const x of [-.5,.5]){k.box(x,-.075,0,.12,.07,.24,K);for(const z of [-.16,.16])k.ball(.085,W,10,[x,-.135,z]);}return k.v;},
  sign:()=>{const k=new Kit(),plate=new Kit();plate.disc(1.05,.09,K,[0,2.5],8).disc(.96,.12,W,[0,2.5],24).disc(1.05,-.09,K,[0,2.5],8);
    for(let i=0;i<26;i++){const a=i/26*6.2832,b=(i+1)/26*6.2832,p=(t,r)=>[Math.cos(t)*r,2.5+Math.sin(t)*r,.14];plate.quad(p(a,.94),p(b,.94),p(b,.72),p(a,.72),AB);}
    bar(plate,-.42,2.42,.42,2.42,.13,.15,K);bar(plate,-.42,2.42,-.55,2.55,.12,.15,K);bar(plate,.42,2.42,.55,2.55,.12,.15,K);plate.disc(.11,.16,K,[-.25,2.26],10).disc(.11,.16,K,[.25,2.26],10);
    bar(plate,-.55,3.05,.55,1.95,.2,.18,AB);k.box(0,.7,0,.17,1.7,.14,K);return k.v.concat(plate.v);},
  fence:()=>{const k=new Kit();for(let i=-1;i<=1;i++){k.box(i*.62,.75,0,.32,1.5,.16,W);k.tri([i*.62-.16,1.5,.08],[i*.62+.16,1.5,.08],[i*.62,1.85,.08],W);}k.box(0,.5,.02,2.1,.2,.2,A).box(0,1.1,.02,2.1,.2,.2,A);return k.v;},
  can:()=>new Kit().lathe([[0,-.9,K],[.5,-.9,K],[.5,-.75,K],[.5,.45,A],[.5,.55,W],[.34,.72,W],[.18,.76,K],[.18,1,W],[0,1,W]],14).box(0,-.1,.47,.5,.5,.1,W).v,
  ticket:()=>{const k=new Kit();k.box(0,0,0,1.5,2,.08,W).box(0,.72,.06,1.2,.24,.04,AB);for(let i=0;i<4;i++)k.box(-.05,.3-i*.27,.06,1.05-(i%2)*.3,.09,.04,K);return k.v;},
  eye:()=>new Kit().ball(1,W,16).v,
  lid:()=>new Kit().box(0,0,0,2.3,.5,.5,K).v,
  flag:()=>{const k=new Kit();k.box(0,3,0,.18,6,.18,K);for(let i=0;i<4;i++)for(let j=0;j<3;j++)k.box(.5+i*.75,5.6-j*.7,0,.75,.7,.08,(i+j)%2?K:W);return k.v;},
  ring:()=>{const k=new Kit();k.box(.5,0,0,1,.55,.8,K).box(.5,0,.42,1,.26,.1,W);return k.v;},
  band:()=>{const k=new Kit(),n=64;for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,p=(t,R)=>[Math.cos(t)*R,Math.sin(t)*R,0];for(const [r,s,c] of [[1.2,1.26,K],[1.26,1.4,W],[1.4,1.47,K],[1.47,1.72,B],[1.72,1.79,K],[1.79,1.93,W],[1.93,2,K]])k.quad(p(a,r),p(a,s),p(b,s),p(b,r),c);}return k.v;},
  hole:()=>{const k=new Kit(),n=30;for(let r=0;r<5;r++)for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,s=.35+r*.17,e=s+.1,tw=r*.5,p=(t,R)=>[Math.cos(t+tw)*R,Math.sin(t+tw)*R,-r*.12];if((i+r*3)%10<7)k.quad(p(a,s),p(a,e),p(b,e),p(b,s),r%2?W:AB);}k.disc(.33,.02,K,[0,0],20);return k.v;},
  // The guard: a planet-sized head with a cap and a moustache.
  guard:()=>{const k=new Kit(),S=[.0,.16,0];k.ball(1,S,28).ball(.17,[.6,.4,0],14,[0,-.04,1]);
    k.lathe([[1.0,.36,AB],[1.05,.44,K],[1.05,.60,K],[1.26,.82,B],[1.18,1.05,B],[.5,1.18,B],[0,1.2,B]],28);
    const n=18;for(let i=0;i<n;i++){const a=i/n*Math.PI,b=(i+1)/n*Math.PI,p=(t,R,y)=>[Math.cos(t)*R*1.02,y,Math.sin(t)*R];k.quad(p(a,1,.44),p(b,1,.44),p(b,1.27,.41),p(a,1.27,.41),K).quad(p(a,1,.38),p(a,1.27,.36),p(b,1.27,.36),p(b,1,.38),K);}
    k.disc(.17,1.28,W,[0,.78],10).disc(.10,1.31,A,[0,.78],5);
    for(const s of [-1,1]){for(let i=0;i<6;i++){const t=i/6;k.ball(.17-.02*i,K,8,[s*(.08+t*.42),-.26-t*t*.16,.96-t*.18]);}k.ball(.16,S,8,[s*1.0,-.05,.05]);}
    k.box(0,-.56,.80,.34,.07,.12,K);return k.v;},
  cone:()=>new Kit().lathe([[0,0,K],[.6,0,K],[.6,.12,K],[.42,.12,A],[.3,.5,A],[.22,.75,W],[.1,1.1,A],[0,1.1,A]],12).v,
};
export function createGfx(canvas){
  const gl=canvas.getContext("webgl2",{antialias:true,alpha:false,powerPreference:"high-performance"});if(!gl)return null;
  const program=(vs,fs)=>{const p=gl.createProgram();for(const [t,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name);}return {p,u};};
  const planet=program(planetVS,planetFS),sky=program(skyVS,skyFS),solid=program(solidVS,solidFS),bit=program(bitVS,bitFS);
  const attrs=(stride,list)=>{let o=0;list.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,o*4);o+=n;});};
  const empty=gl.createVertexArray(),ball=gl.createVertexArray();const NA=128,NB=26,sv=[],si=[];
  for(let i=0;i<=NA;i++)for(let j=0;j<=NB;j++)sv.push(i/NA*Math.PI*2,j/NB*Math.PI*.62);
  for(let i=0;i<NA;i++)for(let j=0;j<NB;j++){const a=i*(NB+1)+j,b=a+NB+1;si.push(a,a+1,b,b,a+1,b+1);}
  gl.bindVertexArray(ball);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(sv),gl.STATIC_DRAW);attrs(2,[2]);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(si),gl.STATIC_DRAW);
  const mesh={};for(const [k,f] of Object.entries(MESHES)){const v=new Float32Array(f()),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);attrs(9,[3,3,3]);mesh[k]={vao,n:v.length/9};}
  const dyn=(floats,layout)=>{const data=new Float32Array(floats),vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);attrs(layout.reduce((a,b)=>a+b),layout);return {data,vao,buf};};
  const MAXB=700,bits=dyn(MAXB*8,[4,4]),wings=dyn(12*9,[3,3,3]);
  const P=[];for(let i=0;i<420;i++)P.push({t:0});let head=0;
  const vp=new Float32Array(16),cam={x:0,y:0,z:80,roll:0,tan:.364},R=[1,0,0],U=[0,1,0],F=[0,0,-1];let WW=1,HH=1,ink=null,time=0,n=0,grow=0,lines=false;
  const g={
    gl,cam,wings:wings.data,
    get inks(){return ink;},set inks(v){ink=v;},
    resize(w,h){if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}WW=w;HH=h;},
    get aspect(){return WW/HH;},
    bitAt(x,y,z,size,a,b,k,rot){if(n>=MAXB)return;const D=bits.data,o=n++*8;D[o]=x;D[o+1]=y;D[o+2]=z;D[o+3]=size;D[o+4]=a;D[o+5]=b;D[o+6]=k;D[o+7]=rot;},
    burst(x,y,count,speed,size,col,vx=0,vy=0,life=.8){for(let i=0;i<count;i++){const q=P[head=(head+1)%P.length],a=Math.random()*6.283,v=speed*(.3+Math.random()*.9);q.x=x;q.y=y;q.z=1+Math.random()*2;q.vx=vx+Math.cos(a)*v;q.vy=vy+Math.sin(a)*v;q.vz=Math.random()*8;q.t=q.life=life*(.6+Math.random()*.7);q.s=size*(.5+Math.random()*.8);q.c=col[Math.floor(Math.random()*col.length)];q.r=Math.random();q.w=(Math.random()-.5)*4;}},
    clear(){for(const q of P)q.t=0;},
    set(prog){const u=prog.u;gl.useProgram(prog.p);gl.uniform3fv(u.uPaper,ink.paper);gl.uniform3fv(u.uA,ink.a);gl.uniform3fv(u.uB,ink.b);gl.uniform3fv(u.uK,ink.k);gl.uniform1f(u.uCell,g.cell);if(u.uVP)gl.uniformMatrix4fv(u.uVP,false,vp);if(u.uTime)gl.uniform1f(u.uTime,time);},
    begin(dt,guardTop,dark){
      time+=dt;n=0;const c=Math.cos(cam.roll),s=Math.sin(cam.roll);R[0]=c;R[1]=s;U[0]=-s;U[1]=c;
      const ty=cam.tan,tx=ty*WW/HH,near=2,far=400,a=(far+near)/(near-far),b=2*far*near/(near-far),e=[cam.x,cam.y,cam.z],d=v=>-(v[0]*e[0]+v[1]*e[1]+v[2]*e[2]);
      for(let i=0;i<3;i++){vp[i*4]=R[i]/tx;vp[i*4+1]=U[i]/ty;vp[i*4+2]=-F[i]*a;vp[i*4+3]=F[i];}vp[12]=d(R)/tx;vp[13]=d(U)/ty;vp[14]=-d(F)*a+b;vp[15]=d(F);
      gl.viewport(0,0,WW,HH);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
      g.set(sky);const h=cam.z*ty;gl.uniform2f(sky.u.uCam,cam.x,cam.y);gl.uniform2f(sky.u.uSpan,h*WW/HH,h);gl.uniform1f(sky.u.uGuard,guardTop);gl.uniform1f(sky.u.uDark,dark);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);
    },
    planets(ps,kinds){g.set(planet);const u=planet.u;gl.bindVertexArray(ball);gl.uniform3f(u.uEye,cam.x,cam.y,cam.z);
      for(const p of ps){gl.uniform1f(u.uR,p.R);gl.uniform1f(u.uPh,p.ph);gl.uniform1f(u.uRot,p.rot);gl.uniform3f(u.uW,p.w[0],p.w[1],p.w[2]);gl.uniform3f(u.uC,p.x,p.y,-p.R*.12);gl.uniform1f(u.uGrow,p.puff||0);gl.uniform1f(u.uSquash,.9);gl.uniform1i(u.uKind,kinds[p.kind]);gl.uniform1f(u.uSeed,p.i%17);gl.uniform1f(u.uFlash,p.flash||0);gl.drawElements(gl.TRIANGLES,si.length,gl.UNSIGNED_SHORT,0);}},
    // Solids are drawn twice: a slightly swollen black copy first gives the drawn outline.
    solids(line,fn){g.set(solid);const u=solid.u;for(const pass of [1,0]){lines=!!pass;gl.uniform1f(u.uLine,pass);grow=pass?line:0;gl.uniform1f(u.uGrow,grow);gl.uniform1f(u.uUse,0);fn(pass);}},
    line(w){if(lines)gl.uniform1f(solid.u.uGrow,w);},
    tint(c){if(lines)return;if(c){gl.uniform3fv(solid.u.uTint,c);gl.uniform1f(solid.u.uUse,1);}else gl.uniform1f(solid.u.uUse,0);},
    draw(name,m){const k=mesh[name];gl.bindVertexArray(k.vao);gl.uniformMatrix4fv(solid.u.uM,false,m);gl.drawArrays(gl.TRIANGLES,0,k.n);},
    fabric(count,m){gl.bindVertexArray(wings.vao);gl.bindBuffer(gl.ARRAY_BUFFER,wings.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,wings.data,0,count*9);gl.uniformMatrix4fv(solid.u.uM,false,m);gl.drawArrays(gl.TRIANGLES,0,count);},
    finish(dt){
      for(const q of P)if(q.t>0){q.t-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vx*=1-dt*1.2;q.vy*=1-dt*1.2;q.r+=q.w*dt;g.bitAt(q.x,q.y,q.z,q.s*Math.min(1,q.t/q.life*2),q.c[0],q.c[1],q.c[2],((q.r%1)+1)%1);}
      if(!n)return;g.set(bit);gl.uniform1f(bit.u.uPx,HH/cam.tan*.5);gl.bindVertexArray(bits.vao);gl.bindBuffer(gl.ARRAY_BUFFER,bits.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,bits.data,0,n*8);gl.drawArrays(gl.POINTS,0,n);
    },
    cell:8,surface:height,
  };
  return g;
}
