// WebGL2 drawing. Everything on screen is generated here; there are no image or model files.
import {buildMesh,STRIDE,surface,frame} from "./wave.mjs";
import {random,PIER_GAP,PIER_Z} from "./sim.mjs";
import * as S from "./shaders.mjs";
const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
export const LOOKS={
  glass:{sun:norm([.80,.40,-.46]),sunC:[1.35,1.22,1.0],zenith:[.025,.17,.52],horizon:[.36,.68,.86],glow:[.50,.36,.16],land:[.06,.20,.17],deep:[.004,.085,.13],clear:[.03,.55,.47],foam:[.97,1,1],amb:[.52,.66,.76],glowFoam:0},
  ember:{sun:norm([.90,.15,-.34]),sunC:[1.75,.86,.36],zenith:[.05,.13,.27],horizon:[1.0,.47,.20],glow:[1.1,.48,.14],land:[.07,.05,.07],deep:[.006,.034,.060],clear:[.07,.40,.33],foam:[1,.95,.90],amb:[.47,.42,.46],glowFoam:0},
  ring:{sun:norm([.72,.34,-.60]),sunC:[.80,.95,1.15],zenith:[.004,.006,.014],horizon:[.012,.045,.06],glow:[.03,.13,.15],land:[0,0,0],deep:[.004,.020,.035],clear:[.02,.62,.52],foam:[.62,1,.90],amb:[.20,.28,.32],glowFoam:.55},
};
function tileNoise(size,cells,rnd){ // tileable value noise
  const g=new Float32Array(cells*cells).map(()=>rnd()),out=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size*cells,v=y/size*cells,i=u|0,j=v|0,a=u-i,b=v-j,s=a*a*(3-2*a),t=b*b*(3-2*b),I=(i+1)%cells,J=(j+1)%cells;
    out[y*size+x]=(g[j*cells+i]*(1-s)+g[j*cells+I]*s)*(1-t)+(g[J*cells+i]*(1-s)+g[J*cells+I]*s)*t;
  }
  return out;
}
function textures(){
  const N=256,rnd=random(77),oct=[4,8,16,32,64].map(c=>tileNoise(N,c,rnd)),fbm=new Float32Array(N*N);
  for(let i=0;i<N*N;i++)fbm[i]=oct[0][i]*.42+oct[1][i]*.27+oct[2][i]*.16+oct[3][i]*.1+oct[4][i]*.05;
  // Lace: bright along the borders between random cells.
  const lace=new Float32Array(N*N);
  for(const [c,amt] of [[9,.62],[21,.38]]){
    const pts=[];for(let j=0;j<c;j++)for(let i=0;i<c;i++)pts.push([(i+rnd())/c,(j+rnd())/c]);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const wob=(oct[2][y*N+x]-.5)*.05,u=(x/N+wob+1)%1,v=(y/N+wob*.8+1)%1,ci=u*c|0,cj=v*c|0;let a=9,b=9;
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const q=pts[((cj+j+c)%c)*c+(ci+i+c)%c];let dx=Math.abs(q[0]-u),dy=Math.abs(q[1]-v);dx=Math.min(dx,1-dx);dy=Math.min(dy,1-dy);const r=Math.hypot(dx,dy)*c;if(r<a){b=a;a=r;}else if(r<b)b=r;}
      lace[y*N+x]+=amt*Math.pow(1-Math.min(1,(b-a)*1.25),1.7);
    }
  }
  const A=new Uint8Array(N*N*4),B=new Uint8Array(N*N*4),h=i=>oct[2][i]*.5+oct[3][i]*.32+oct[4][i]*.12+oct[1][i]*.6;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x,X=y*N+(x+1)%N,Y=((y+1)%N)*N+x;
    A[i*4]=Math.min(255,Math.max(0,(fbm[i]-.5)*1.7+.5)*255);A[i*4+1]=Math.min(255,lace[i]*255);A[i*4+2]=oct[3][i]*255;A[i*4+3]=255;
    B[i*4]=Math.max(0,Math.min(255,128+(h(i)-h(X))*900));B[i*4+1]=Math.max(0,Math.min(255,128+(h(i)-h(Y))*900));B[i*4+2]=255;B[i*4+3]=255;
  }
  return [A,B,N];
}
// Small mesh kit: position, normal, colour.
class Kit{
  constructor(){this.v=[];}
  tri(a,b,c,col,na,nb,nc){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];const n=norm([u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]);this.v.push(...a,...(na||n),...col,...b,...(nb||n),...col,...c,...(nc||n),...col);return this;}
  quad(a,b,c,d,col){return this.tri(a,b,c,col).tri(a,c,d,col);}
  box(x,y,z,w,h,l,col){const X=[x-w/2,x+w/2],Y=[y-h/2,y+h/2],Z=[z-l/2,z+l/2],p=(i,j,k)=>[X[i],Y[j],Z[k]];
    return this.quad(p(0,0,1),p(1,0,1),p(1,1,1),p(0,1,1),col).quad(p(1,0,0),p(0,0,0),p(0,1,0),p(1,1,0),col).quad(p(0,1,1),p(1,1,1),p(1,1,0),p(0,1,0),col).quad(p(0,0,0),p(1,0,0),p(1,0,1),p(0,0,1),col).quad(p(1,0,1),p(1,0,0),p(1,1,0),p(1,1,1),col).quad(p(0,0,0),p(0,0,1),p(0,1,1),p(0,1,0),col);}
  // Surface of revolution about y from [radius, y, colour] rings.
  lathe(rings,n=10,at=[0,0,0]){
    for(let r=0;r<rings.length-1;r++)for(let i=0;i<n;i++){
      const [ra,ya]=rings[r],[rb,yb,col]=rings[r+1],q=(R,y,k)=>{const t=k/n*Math.PI*2;return [at[0]+Math.cos(t)*R,at[1]+y,at[2]+Math.sin(t)*R];};
      const nr=k=>{const t=k/n*Math.PI*2,s=(ra-rb)/((yb-ya)||1e-3);return norm([Math.cos(t),s,Math.sin(t)]);};
      const a=q(ra,ya,i),b=q(ra,ya,i+1),c=q(rb,yb,i+1),d=q(rb,yb,i);
      if(ra>1e-4)this.tri(a,c,b,col,nr(i),nr(i+1),nr(i+1));if(rb>1e-4)this.tri(a,d,c,col,nr(i),nr(i),nr(i+1));
    }
    return this;
  }
  ball(R,col,n=10,at=[0,0,0],sy=1){const r=[];for(let i=0;i<=6;i++){const t=-Math.PI/2+Math.PI*i/6;r.push([Math.cos(t)*R,Math.sin(t)*R*sy,col]);}return this.lathe(r,n,at);}
}
function board(){
  const k=new Kit(),N=20,top=[.96,.80,.18],stripe=[.88,.16,.12],under=[.95,.95,.90],rail=[.10,.13,.16];
  const half=t=>.27*Math.pow(Math.max(0,1-Math.pow(Math.abs(t*2-1.06)/1.06,2.5)),.62), rock=t=>.20*Math.pow(Math.max(0,t-.55)/.45,2)+.05*Math.pow(Math.max(0,.2-t)/.2,2);
  for(let i=0;i<N;i++){
    const a=i/N,b=(i+1)/N,xa=a*2-1,xb=b*2-1,wa=half(a),wb=half(b),ya=rock(a),yb=rock(b);
    for(const s of [-1,1]){
      const e=[.35,1];const p=(x,w,y,f,up)=>[x*1.02,y+up,s*w*f];
      const col=(a>.62&&a<.72)?stripe:top;
      const Q=(q,w,e2,r,c)=>s>0?k.quad(q,w,e2,r,c):k.quad(r,e2,w,q,c);
      Q(p(xa,wa,ya,0,.045),p(xa,wa,ya,e[0],.045),p(xb,wb,yb,e[0],.045),p(xb,wb,yb,0,.045),i>13?top:stripe);
      Q(p(xa,wa,ya,e[0],.045),p(xa,wa,ya,.88,.035),p(xb,wb,yb,.88,.035),p(xb,wb,yb,e[0],.045),col);
      Q(p(xa,wa,ya,.88,.035),p(xa,wa,ya,1,0),p(xb,wb,yb,1,0),p(xb,wb,yb,.88,.035),rail);
      Q(p(xa,wa,ya,1,0),p(xa,wa,ya,0,-.03),p(xb,wb,yb,0,-.03),p(xb,wb,yb,1,0),i%6<2?stripe:under);
    }
  }
  for(const [x,z] of [[-.84,0],[-.66,.16],[-.66,-.16]])k.tri([x+.09,-.02,z],[x-.07,-.02,z],[x-.10,-.17,z],[.08,.09,.1]);
  return k.v;
}
const WOOD=[.42,.28,.17],WHITE=[.93,.93,.88],RED=[.86,.17,.12],DARK=[.10,.11,.13];
const MESHES={
  board,
  limb:()=>new Kit().lathe([[0,-.0,WHITE],[.8,.02,WHITE],[1,.12,WHITE],[.94,.5,WHITE],[.78,.9,WHITE],[.6,.99,WHITE],[0,1,WHITE]],9).v,
  ball:()=>new Kit().ball(1,WHITE,12).v,
  torso:()=>new Kit().lathe([[0,-.05,WHITE],[.72,0,WHITE],[.80,.2,WHITE],[.92,.55,WHITE],[1,.8,WHITE],[.7,.97,WHITE],[.3,1.04,WHITE],[0,1.06,WHITE]],12).v,
  shell:()=>{const k=new Kit(),c=[1,.74,.22],n=9;for(const s of [-1,1])for(let i=0;i<n;i++){const a=(i/n-.5)*2.5,b=((i+1)/n-.5)*2.5,m=(a+b)/2,q=(t,r,z)=>[Math.sin(t)*r,Math.cos(t)*r-.35,z*s];k.tri([0,-.4,0],q(a,.8,.03),q(m,.86,.17),c).tri([0,-.4,0],q(m,.86,.17),q(b,.8,.03),[1,.62,.14]);}return k.v;},
  buoy:()=>new Kit().lathe([[0,-.6,RED],[.5,-.5,RED],[.62,-.1,RED],[.62,.12,WHITE],[.55,.35,WHITE],[.38,.8,RED],[.2,1.2,WHITE],[.08,1.3,DARK],[.05,1.75,DARK],[0,1.75,DARK]],12).ball(.13,[1,.8,.2],8,[0,1.8,0]).v,
  crate:()=>{const k=new Kit();k.box(0,0,0,.98,.98,.98,[.36,.24,.14]);for(const y of [-.38,0,.38]){k.box(0,y,.5,1.1,.24,.08,WOOD).box(0,y,-.5,1.1,.24,.08,WOOD).box(.5,y,0,.08,.24,1.1,WOOD).box(-.5,y,0,.08,.24,1.1,WOOD);}k.box(0,.5,0,1.1,.08,1.1,[.52,.36,.22]);return k.v;},
  gull:()=>{const k=new Kit();k.ball(.16,WHITE,8,[0,0,0],.8).tri([.12,0,0],[.36,.02,.0],[.12,.07,.05],[1,.6,.1]);k.tri([.1,.03,.0],[-.14,.03,0],[-.05,.16,.62],WHITE).tri([-.14,.03,0],[-.32,.02,1.15],[-.05,.16,.62],DARK);k.tri([.1,.03,0],[-.05,.16,-.62],[-.14,.03,0],WHITE).tri([-.14,.03,0],[-.05,.16,-.62],[-.32,.02,-1.15],DARK);return k.v;},
  boat:()=>{const k=new Kit(),b=[.12,.34,.42];const s=[[-3,1.0],[-1,1.35],[1.4,1.2],[3.4,.05]];for(let i=0;i<3;i++)for(const m of [-1,1]){const [xa,wa]=s[i],[xb,wb]=s[i+1];k.quad([xa,-.3,m*wa*.6],[xb,-.3,m*wb*.6],[xb,1.0+i*.12,m*wb],[xa,1.0+i*.05,m*wa],i===1?WHITE:b);k.quad([xa,.8,0],[xb,.85,0],[xb,.85,m*wb],[xa,.8,m*wa],WOOD);}k.quad([-3,-.3,-.6],[-3,-.3,.6],[-3,1,1],[-3,1,-1],b);k.box(-.6,1.6,0,2,1.6,1.5,WHITE).box(-.5,1.9,0,2.06,.6,1.56,DARK).box(-.6,2.5,0,2.4,.12,1.8,RED).box(-.9,4,0,.08,3,.08,DARK);k.tri([-.86,5.4,0],[-.86,4.8,0],[-2,5.1,0],[1,.75,.15]);return k.v;},
  pier:()=>{const k=new Kit();for(let i=-5;i<=9;i++){const z=PIER_Z+i*PIER_GAP;k.lathe([[.34,-6,[.15,.12,.1]],[.34,.8,[.12,.2,.12]],[.3,9.2,WOOD]],8,[0,0,z]).lathe([[.34,-6,[.15,.12,.1]],[.34,.8,[.12,.2,.12]],[.3,9.2,WOOD]],8,[4.4,0,z]);k.box(2.2,8.6,z,5.2,.4,.3,WOOD);if(i%2)k.box(2.2,11.3,z,.1,3,.1,DARK).ball(.22,[1.6,1.2,.6],8,[2.2,12.9,z]);}
    for(let i=0;i<46;i++)k.box(2.2,9.05,PIER_Z-5.3*PIER_GAP+i*1.46,5.6,.16,1.36,i%3?WOOD:[.5,.35,.22]);
    for(const x of [-.5,4.9])k.box(x,10.1,PIER_Z+2*PIER_GAP,.1,.12,66,WHITE);return k.v;},
  rock:()=>{const k=new Kit(),r=random(9),g=[];for(let i=0;i<=5;i++){g.push([]);for(let j=0;j<8;j++){const t=-Math.PI/2+Math.PI*i/5,a=j/8*Math.PI*2,R=.75+r()*.35;g[i].push([Math.cos(t)*Math.cos(a)*R,Math.sin(t)*R,Math.cos(t)*Math.sin(a)*R]);}}
    for(let i=0;i<5;i++)for(let j=0;j<8;j++){const s=.30+.15*r();k.quad(g[i][j],g[i+1][j],g[i+1][(j+1)%8],g[i][(j+1)%8],[s,s*.86,s*.78]);}return k.v;},
};
const M=()=>new Float32Array(16);
export function createGfx(canvas){
  const gl=canvas.getContext("webgl2",{antialias:true,alpha:false,powerPreference:"high-performance"});
  if(!gl)return null;
  const program=(vs,fs)=>{
    const p=gl.createProgram();for(const [t,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error(gl.getProgramInfoLog(p));
    const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name);}
    return {p,u};
  };
  const sky=program(S.skyVS,S.skyFS),water=program(S.waterVS,S.waterFS),solid=program(S.solidVS,S.solidFS),drop=program(S.dropVS,S.dropFS),trail=program(S.trailVS,S.trailFS);
  const all=[sky,water,solid,drop,trail];
  const [A,B,N]=textures();[A,B].forEach((px,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);const e=gl.getExtension("EXT_texture_filter_anisotropic");if(e)gl.texParameterf(gl.TEXTURE_2D,e.TEXTURE_MAX_ANISOTROPY_EXT,4);});
  for(const q of all){gl.useProgram(q.p);if(q.u.uNoise)gl.uniform1i(q.u.uNoise,0);if(q.u.uRipple)gl.uniform1i(q.u.uRipple,1);}
  const attrs=(stride,list)=>{let o=0;list.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,o*4);o+=n;});};
  const empty=gl.createVertexArray();
  const wave=buildMesh(),waveVAO=gl.createVertexArray();gl.bindVertexArray(waveVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,wave.v,gl.STATIC_DRAW);attrs(STRIDE,[2,4,3,3,1]);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,wave.idx,gl.STATIC_DRAW);
  const mesh={};for(const [name,make] of Object.entries(MESHES)){const v=new Float32Array(make()),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);attrs(9,[3,3,3]);mesh[name]={vao,n:v.length/9};}
  const dynamic=(floats,layout)=>{const data=new Float32Array(floats),vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);attrs(layout.reduce((a,b)=>a+b),layout);return {data,vao,buf};};
  const MAXP=1100,drops=dynamic(MAXP*6,[4,2]),TR=70,wake=dynamic(TR*2*6,[3,3]),wings=dynamic(12*9*3,[3,3,3]);

  // Spray. Positions are in the wave's frame; water left behind drifts back with it.
  const P={x:new Float32Array(MAXP),y:new Float32Array(MAXP),z:new Float32Array(MAXP),vx:new Float32Array(MAXP),vy:new Float32Array(MAXP),vz:new Float32Array(MAXP),t:new Float32Array(MAXP),life:new Float32Array(MAXP),size:new Float32Array(MAXP)};
  let head=0;const rnd=Math.random;
  function spray(x,y,z,vx,vy,vz,life,size){const i=head;head=(head+1)%MAXP;P.x[i]=x;P.y[i]=y;P.z[i]=z;P.vx[i]=vx;P.vy[i]=vy;P.vz[i]=vz;P.t[i]=life;P.life[i]=life;P.size[i]=size;}
  const wx=new Float32Array(TR),wp=new Float32Array(TR),wa=new Float32Array(TR);let wn=0,wt=0;
  const cam={eye:[0,3,6],look:[20,1,0],up:[0,1,0],fov:1,shake:0,ready:false};
  const vp=M(),R=[0,0,0],U=[0,0,0],F=[0,0,0],tan=[1,1];
  function camera(aspect){
    for(let i=0;i<3;i++)F[i]=cam.look[i]-cam.eye[i];let l=Math.hypot(...F);for(let i=0;i<3;i++)F[i]/=l;
    const u=cam.up;R[0]=F[1]*u[2]-F[2]*u[1];R[1]=F[2]*u[0]-F[0]*u[2];R[2]=F[0]*u[1]-F[1]*u[0];l=Math.hypot(...R);for(let i=0;i<3;i++)R[i]/=l;
    U[0]=R[1]*F[2]-R[2]*F[1];U[1]=R[2]*F[0]-R[0]*F[2];U[2]=R[0]*F[1]-R[1]*F[0];
    // Keep at least the same width of view on a tall phone.
    let ty=Math.tan(cam.fov/2),tx=ty*aspect;const min=.56*(cam.fov/1.05);if(tx<min){tx=min;ty=tx/aspect;}
    tan[0]=tx;tan[1]=ty;
    const n=.12,f=700,A=(f+n)/(n-f),B=2*f*n/(n-f),e=cam.eye,d=v=>-(v[0]*e[0]+v[1]*e[1]+v[2]*e[2]);
    for(let i=0;i<3;i++){vp[i*4]=R[i]/tx;vp[i*4+1]=U[i]/ty;vp[i*4+2]=-F[i]*A;vp[i*4+3]=F[i];}
    vp[12]=d(R)/tx;vp[13]=d(U)/ty;vp[14]=-d(F)*A+B;vp[15]=d(F);
  }
  let look=LOOKS.glass,space=0,time=0,W=0,Ht=0;
  function common(q){const u=q.u,s=(n,v)=>u[n]&&gl.uniform3fv(u[n],v);s("uSun",look.sun);s("uSunC",look.sunC);s("uZenith",look.zenith);s("uHorizon",look.horizon);s("uGlow",look.glow);s("uLand",look.land);s("uDeep",look.deep);s("uClear",look.clear);s("uFoamC",look.foam);s("uAmb",look.amb);s("uEye",cam.eye);
    if(u.uTime)gl.uniform1f(u.uTime,time);if(u.uSpace)gl.uniform1f(u.uSpace,space);if(u.uVP)gl.uniformMatrix4fv(u.uVP,false,vp);if(u.uGlowFoam)gl.uniform1f(u.uGlowFoam,look.glowFoam);}
  const white=[1,1,1];
  const g={
    gl,cam,mesh,spray,
    look(id,isSpace){look=LOOKS[id];space=isSpace?1:0;cam.ready=false;P.t.fill(0);wn=0;},
    resize(w,h){if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}W=w;Ht=h;},
    clearWake(){wn=0;},
    effects(dt,s){
      time+=dt;
      // Curl: thrown water lands, bursts and hangs behind the lip.
      const q=g.q,rate=dt*60;
      for(let i=0;i<7*rate;i++){const d=-10+rnd()*14;surface(d,10,s.H,s.k,q);if(q.y<s.H*.4)spray(d,.2,q.z+(rnd()-.3)*1.6,-3-rnd()*3,2.5+rnd()*5.5,1+rnd()*4.5,.7+rnd()*.5,.12+rnd()*.5);}
      for(let i=0;i<2.4*rate;i++){const d=3+rnd()*22;surface(d,10,s.H,s.k,q);spray(d,q.y,q.z,-1.5-rnd()*2,.8+rnd()*2.4,-2.5-rnd()*3,.6+rnd()*.7,.05+rnd()*.28);}
      for(let i=0;i<1.5*rate;i++){const d=-30+rnd()*24;surface(d,8+rnd()*5,s.H,s.k,q);spray(d,q.y,q.z,-6,2+rnd()*4,rnd()*3,.7+rnd()*.5,.4+rnd()*.7);}
      // Water thrown off the rail in a turn.
      if(s.mode==="ride"){const turn=Math.abs(s.w)*s.V/36,side=s.w>0?1:-1;for(let i=0;i<turn*7*rate*rnd();i++)spray(s.d-.5-rnd()*.6,s.y+.1,s.z+side*.15,-1-rnd()*4,1+rnd()*4.5*turn,side*(1.5+rnd()*4),.35+rnd()*.5,.05+rnd()*.24);}
      const grav=s.spot.space?5:9.8;
      for(let i=0;i<MAXP;i++)if(P.t[i]>0){P.t[i]-=dt;P.vy[i]-=grav*dt;const k=1-dt*.7;P.vx[i]*=k;P.vz[i]*=k;P.x[i]+=P.vx[i]*dt;P.y[i]+=P.vy[i]*dt;P.z[i]+=P.vz[i]*dt;if(P.y[i]<-.4)P.t[i]=0;}
      // Wake: points stay with the water, which is drawn up the face.
      wt-=dt;
      if(wt<=0&&s.mode!=="air"){wt=.022;for(let i=Math.min(wn,TR-1);i>0;i--){wx[i]=wx[i-1];wp[i]=wp[i-1];wa[i]=wa[i-1];}wn=Math.min(TR,wn+1);wx[0]=s.xc+s.d-.7;wp[0]=s.p;wa[0]=s.mode==="wipe"?0:1;}
      else if(wt<=0){wt=.022;for(let i=Math.min(wn,TR-1);i>0;i--){wx[i]=wx[i-1];wp[i]=wp[i-1];wa[i]=wa[i-1];}wn=Math.min(TR,wn+1);wx[0]=s.xc+s.d;wp[0]=s.p;wa[0]=0;}
      for(let i=0;i<wn;i++)wp[i]+=dt*.35*Math.max(0,Math.min(1,wp[i]-3.6));
    },
    q:{z:0,y:0},
    begin(s){
      camera(W/Ht);gl.viewport(0,0,W,Ht);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
      gl.useProgram(solid.p);common(solid);gl.uniform1f(solid.u.uAlpha,1);g.tint(white,0);
    },
    tint(c,emit){gl.uniform3fv(solid.u.uTint,c);gl.uniform1f(solid.u.uEmit,emit);},
    draw(name,m){const k=mesh[name];gl.bindVertexArray(k.vao);gl.uniformMatrix4fv(solid.u.uM,false,m);gl.drawArrays(gl.TRIANGLES,0,k.n);},
    fabric(count,m){gl.bindVertexArray(wings.vao);gl.bindBuffer(gl.ARRAY_BUFFER,wings.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,wings.data,0,count*9);gl.uniformMatrix4fv(solid.u.uM,false,m);gl.drawArrays(gl.TRIANGLES,0,count);},
    wings:wings.data,
    finish(s,shade){
      gl.useProgram(water.p);common(water);const u=water.u;gl.uniform1f(u.uH,s.H);gl.uniform1f(u.uK,s.k);gl.uniform1f(u.uX,s.xc%512);gl.uniform3f(u.uRider,s.d,s.y,s.z);gl.uniform1f(u.uShade,shade);
      gl.bindVertexArray(waveVAO);gl.drawElements(gl.TRIANGLES,wave.idx.length,gl.UNSIGNED_SHORT,0);
      gl.useProgram(sky.p);common(sky);gl.uniform3fv(sky.u.uRight,R);gl.uniform3fv(sky.u.uUp,U);gl.uniform3fv(sky.u.uFwd,F);gl.uniform2fv(sky.u.uTan,tan);if(sky.u.uTravel)gl.uniform1f(sky.u.uTravel,s.xc);
      gl.bindVertexArray(empty);gl.depthFunc(gl.LEQUAL);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE);gl.depthMask(false);
      if(wn>2){
        const D=wake.data,base=Math.floor(s.xc/512)*512;let o=0;const f=g.f;
        for(let i=0;i<wn;i++){
          const d=wx[i]-s.xc;frame(d,Math.min(8.4,wp[i]),s.H,s.k,f);const w=.12+i*.011;
          const a=Math.max(0,i<wn-1?Math.min(wa[i],wa[i+1]):0)*(1-i/TR)*Math.max(0,Math.min(1,(8-wp[i])*2))*Math.min(1,i/5);
          for(const e of [-1,1]){D[o++]=d+f.nx*.04;D[o++]=f.y+f.ny*.04+f.ty*w*e;D[o++]=f.z+f.nz*.04+f.tz*w*e;D[o++]=e;D[o++]=wx[i]-base;D[o++]=a;}
        }
        gl.useProgram(trail.p);common(trail);gl.bindVertexArray(wake.vao);gl.bindBuffer(gl.ARRAY_BUFFER,wake.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,D,0,o);gl.drawArrays(gl.TRIANGLE_STRIP,0,wn*2);
      }
      const D=drops.data;let n=0;
      for(let i=0;i<MAXP;i++)if(P.t[i]>0){const l=P.t[i]/P.life[i],o=n*6;D[o]=P.x[i];D[o+1]=P.y[i];D[o+2]=P.z[i];D[o+3]=P.size[i]*(1.7-l*.7);D[o+4]=0;D[o+5]=Math.min(1,l*1.6)*(P.size[i]>.35?.5:.9);n++;}
      if(n){gl.useProgram(drop.p);common(drop);gl.uniform1f(drop.u.uPx,Ht/tan[1]*.5);gl.bindVertexArray(drops.vao);gl.bindBuffer(gl.ARRAY_BUFFER,drops.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,D,0,n*6);gl.drawArrays(gl.POINTS,0,n);}
      gl.depthMask(true);
    },
    f:{},
  };
  return g;
}
