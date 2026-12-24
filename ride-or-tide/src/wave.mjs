// The breaking wave as one static sheet in the wave's own frame.
// d: metres ahead of the falling curl. p: position across the sheet, 0 open water
// in front, 4 trough, 8 top of the face, 10 tip of the thrown lip, 16 far behind.
// Heights and cross-sections are in units of the wave height H.
export const ROWS=16;
const front=[[60,0],[14,0],[4,0]], back=[[-15,0],[-60,0]];
const shape=(...mid)=>[...front,...mid,...back];
const WALL=shape([1.7,-.01],[.85,-.03],[.3,.07],[-.08,.36],[-.26,.72],[-.31,.9],[-.32,.96],[-.33,1],[-.37,1.015],[-.45,1],[-1,.72],[-2.6,.22]);
const PITCH=shape([1.7,-.01],[.85,-.03],[.22,.07],[-.18,.38],[-.26,.76],[-.1,.97],[.12,1],[.36,.9],[.16,1.06],[-.14,1.08],[-.9,.8],[-2.5,.25]);
const THROW=shape([1.7,-.01],[.8,-.03],[.18,.06],[-.22,.37],[-.24,.76],[0,1],[.34,.97],[.68,.55],[.46,1.03],[.02,1.11],[-.85,.84],[-2.45,.27]);
const TUBE=shape([1.7,-.01],[.78,-.02],[.15,.06],[-.25,.36],[-.24,.76],[.06,1],[.52,.9],[.86,-.02],[.68,.95],[.16,1.13],[-.8,.88],[-2.4,.28]);
const PILE=shape([2,0],[1.5,0],[1.1,.18],[.8,.38],[.5,.52],[.25,.6],[0,.62],[-.15,.62],[-.3,.6],[-.5,.57],[-1.2,.4],[-2.6,.15]);
const SWELL=shape([1.9,0],[1.3,0],[.7,.06],[.2,.22],[-.15,.38],[-.32,.45],[-.42,.475],[-.52,.485],[-.62,.48],[-.8,.46],[-1.5,.3],[-3,.08]);
const mix=(a,b,t)=>a.map((q,i)=>[q[0]+(b[i][0]-q[0])*t,q[1]+(b[i][1]-q[1])*t]);
const low=(s,k)=>s.map(q=>[q[0],q[1]*k]);
const STEEP=mix(WALL,SWELL,.35), RIPPLE=low(SWELL,.35), FLAT=low(SWELL,.03);
const MELLOW=[[-200,FLAT],[-80,low(PILE,.35)],[-34,PILE],[-13,TUBE],[0,TUBE],[3.5,THROW],[6.5,PITCH],[10.5,WALL],[26,STEEP],[55,SWELL],[130,RIPPLE],[330,FLAT]];
const HOLLOW=[[-200,FLAT],[-80,low(PILE,.35)],[-34,PILE],[-13,TUBE],[3,TUBE],[9.5,THROW],[14.5,PITCH],[20,WALL],[34,STEEP],[64,SWELL],[130,RIPPLE],[330,FLAT]];

export const columns=[];
for(let d=-200;d<330;){columns.push(d);const a=Math.abs(d-6);d+=a<22?.6:a<45?1.5:a<90?4:16;}
columns.push(330);
const SUB=[1,2,3,6,8,9,9,9,8,8,7,6,6,4,2,1];
export const rows=[];
SUB.forEach((n,i)=>{for(let k=0;k<n;k++)rows.push(i+k/n);});rows.push(ROWS);

// Slope of a monotone cubic at each key, so the lip line has no steps or overshoot.
function slopes(xs,ys){
  const n=xs.length,s=[],m=new Array(n).fill(0);
  for(let i=0;i<n-1;i++)s.push((ys[i+1]-ys[i])/(xs[i+1]-xs[i]));
  for(let i=1;i<n-1;i++)if(s[i-1]*s[i]>0){const a=xs[i]-xs[i-1],b=xs[i+1]-xs[i];m[i]=3*(a+b)/((2*b+a)/s[i-1]+(b+2*a)/s[i]);}
  return m;
}
const hermite=(a,b,ma,mb,t)=>{const u=t*t,v=u*t;return a*(2*v-3*u+1)+ma*(v-2*u+t)+b*(3*u-2*v)+mb*(v-u);};
function along(keys){
  const xs=keys.map(k=>k[0]),tracks=[];
  for(let c=0;c<=ROWS;c++)for(let q=0;q<2;q++){const ys=keys.map(k=>k[1][c][q]);tracks.push([ys,slopes(xs,ys)]);}
  return d=>{
    let i=0;while(i<xs.length-2&&d>xs[i+1])i++;
    const w=xs[i+1]-xs[i],t=(d-xs[i])/w,pts=[];
    for(let c=0;c<=ROWS;c++){const v=q=>{const [y,m]=tracks[c*2+q];return hermite(y[i],y[i+1],m[i]*w,m[i+1]*w,t);};pts.push([v(0),v(1)]);}
    return pts;
  };
}
function across(pts,p){
  const i=Math.min(ROWS-1,Math.floor(p)),t=p-i;
  const seg=k=>[pts[k+1][0]-pts[k][0],pts[k+1][1]-pts[k][1]];
  const tan=k=>{
    if(k<1||k>ROWS-1)return [0,0];
    const a=seg(k-1),b=seg(k),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const lim=1.4*Math.min(Math.hypot(...a),Math.hypot(...b)),len=Math.hypot(...m)||1,s=Math.min(1,lim/len);
    return [m[0]*s,m[1]*s];
  };
  const a=tan(i),b=tan(i+1);
  return [0,1].map(q=>hermite(pts[i][q],pts[i+1][q],a[q],b[q],t));
}
const NC=columns.length,NR=rows.length;
function table(keys){
  const f=along(keys),out=new Float32Array(NC*NR*2);
  columns.forEach((d,c)=>{const pts=f(d);rows.forEach((p,r)=>{const [z,y]=across(pts,p);out[(c*NR+r)*2]=z;out[(c*NR+r)*2+1]=y;});});
  return out;
}
const mellow=table(MELLOW), hollow=table(HOLLOW);

// Constant-time lookup from d or p to a cell.
const colAt=new Int16Array(531);for(let i=0,c=0;i<531;i++){while(c<NC-2&&columns[c+1]<=i-200)c++;colAt[i]=c;}
const rowAt=[];{let r=0;SUB.forEach(n=>{rowAt.push(r);r+=n;});}
// Writes z and y in metres.
export function surface(d,p,H,k,out){
  d=Math.max(-199.9,Math.min(329.9,d));p=Math.max(0,Math.min(ROWS-.001,p));
  let c=colAt[Math.floor(d+200)];while(c<NC-2&&columns[c+1]<=d)c++;
  const i=Math.floor(p),f=(p-i)*SUB[i],r=rowAt[i]+Math.floor(f),v=f-Math.floor(f);
  const u=(d-columns[c])/(columns[c+1]-columns[c]);
  const a=(c*NR+r)*2,b=a+NR*2;
  const wa=(1-u)*(1-v),wb=(1-u)*v,wc=u*(1-v),wd=u*v;
  const lerp=(t,o)=>t[a+o]*wa+t[a+2+o]*wb+t[b+o]*wc+t[b+2+o]*wd;
  out.z=(lerp(mellow,0)*(1-k)+lerp(hollow,0)*k)*H;
  out.y=(lerp(mellow,1)*(1-k)+lerp(hollow,1)*k)*H;
  return out;
}
const s0={z:0,y:0},s1={z:0,y:0},s2={z:0,y:0};
// Point plus unit tangent up the face, normal, and metres of face per unit of p.
export function frame(d,p,H,k,out){
  surface(d,p,H,k,s0);surface(d,p+.12,H,k,s1);surface(d,p-.12,H,k,s2);
  let ty=s1.y-s2.y,tz=s1.z-s2.z;const len=Math.hypot(ty,tz)||1e-6;
  out.z=s0.z;out.y=s0.y;out.metric=Math.max(.25,len/.24);ty/=len;tz/=len;out.ty=ty;out.tz=tz;
  surface(d+.5,p,H,k,s1);surface(d-.5,p,H,k,s2);
  const ay=s1.y-s2.y,az=s1.z-s2.z,al=Math.hypot(1,ay,az);
  const X=1/al,Y=ay/al,Z=az/al;out.X=X;out.Y=Y;out.Z=Z;
  let nx=Y*tz-Z*ty,ny=-X*tz,nz=X*ty;const nl=Math.hypot(nx,ny,nz)||1;
  out.nx=nx/nl;out.ny=ny/nl;out.nz=nz/nl;return out;
}
// Height of the rideable face at a given z (trough to crest).
export function faceAt(d,z,H,k,out){
  let a=1.2,b=8.6;
  for(let i=0;i<14;i++){const m=(a+b)/2;surface(d,m,H,k,s0);if(s0.z>z)a=m;else b=m;}
  out.p=(a+b)/2;surface(d,out.p,H,k,s0);out.y=s0.y;return out;
}
// Static vertex data: d, p, then z,y and normal for both shapes, and arc length.
export const STRIDE=13;
export function buildMesh(){
  const v=new Float32Array(NC*NR*STRIDE),idx=new Uint16Array((NC-1)*(NR-1)*6);
  const normal=(t,c,r,o)=>{
    const at=(cc,rr)=>{cc=Math.max(0,Math.min(NC-1,cc));rr=Math.max(0,Math.min(NR-1,rr));const i=(cc*NR+rr)*2;return [columns[cc],t[i+1]*5,t[i]*5];};
    let q=1,a,b,T;do{a=at(c,r+q);b=at(c,r-q);T=[0,a[1]-b[1],a[2]-b[2]];}while(Math.hypot(T[1],T[2])<.12&&++q<5);
    const e=at(c+1,r),f=at(c-1,r),X=[e[0]-f[0],e[1]-f[1],e[2]-f[2]];
    const n=[X[1]*T[2]-X[2]*T[1],-X[0]*T[2],X[0]*T[1]],l=Math.hypot(...n)||1;
    v[o]=n[0]/l;v[o+1]=n[1]/l;v[o+2]=n[2]/l;
  };
  for(let c=0;c<NC;c++){
    let arc=0;const trough=rowAt[4];
    for(let r=0;r<NR;r++){
      const o=(c*NR+r)*STRIDE,i=(c*NR+r)*2;
      if(r)arc+=Math.hypot(mellow[i]-mellow[i-2],mellow[i+1]-mellow[i-1]);
      v[o]=columns[c];v[o+1]=rows[r];v[o+2]=mellow[i];v[o+3]=mellow[i+1];v[o+4]=hollow[i];v[o+5]=hollow[i+1];
      normal(mellow,c,r,o+6);normal(hollow,c,r,o+9);v[o+12]=arc;
    }
    const base=v[(c*NR+trough)*STRIDE+12];for(let r=0;r<NR;r++)v[(c*NR+r)*STRIDE+12]-=base;
  }
  let n=0;for(let c=0;c<NC-1;c++)for(let r=0;r<NR-1;r++){const a=c*NR+r,b=a+NR;idx[n++]=a;idx[n++]=b;idx[n++]=a+1;idx[n++]=a+1;idx[n++]=b;idx[n++]=b+1;}
  return {v,idx};
}
