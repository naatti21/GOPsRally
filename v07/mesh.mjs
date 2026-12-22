// Small mesh toolkit. Vertices pack into 24 bytes:
// position f32x3, normal i8x3 + material u8, colour u8x4, uv u16x2.
import {ATLAS} from "./textures.mjs";
export const STRIDE=24;
export const MAT={matte:0,paint:1,glass:2,lamp:3,brake:4,leaf:5,print:6,rubber:7,cloth:8,metal:9,tint:10,grass:11};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const d=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/d,a[1]/d,a[2]/d];};

export function createMesh(){
  const verts=[]; // {p,n,c,m,u}
  let color=[1,1,1],mat=0,shade=null,origin=[0,0,0],turn=0,size=1;
  const place=p=>{
    const c=Math.cos(turn),s=Math.sin(turn),x=p[0]*size,z=p[2]*size;
    return [origin[0]+x*c+z*s,origin[1]+p[1]*size,origin[2]-x*s+z*c];
  };
  const api={
    verts,
    paint(c,m="matte",f=null){color=c;mat=MAT[m];shade=f;return api;},
    at(x=0,y=0,z=0,angle=0,scale=1){origin=[x,y,z];turn=angle;size=scale;return api;},
    tri(a,b,c,ua=[0,0],ub=[0,0],uc=[0,0]){
      const P=[place(a),place(b),place(c)],n=unit(cross(sub(P[1],P[0]),sub(P[2],P[0])));
      const U=[ua,ub,uc];
      for(let i=0;i<3;i++)verts.push({p:P[i],n,c:shade?shade(P[i],color):color,m:mat,u:U[i]});
      return api;
    },
    // Counter-clockwise seen from outside.
    quad(a,b,c,d,ua,ub,uc,ud){api.tri(a,b,c,ua,ub,uc);return api.tri(a,c,d,ua,uc,ud);},
    // A printed panel from the atlas: lower left, lower right, upper right, upper left.
    print(name,a,b,c,d,material="print"){
      const [x,y,w,h]=ATLAS[name],l=(x+1.5)/1024,r=(x+w-1.5)/1024,t=(y+1.5)/512,o=(y+h-1.5)/512;
      const keep=[color,mat,shade];color=[1,1,1];mat=MAT[material];shade=null;
      // The game shows +x right, +y up, +z away, so a panel read from the front winds backwards.
      api.quad(b,a,d,c,[r,o],[l,o],[l,t],[r,t]);
      [color,mat,shade]=keep;return api;
    },
    box(x,y,z,w,h,d,taper=1){
      const a=w/2,b=d/2,y0=y-h/2,y1=y+h/2,ta=a*taper,tb=b*taper;
      const A=[x-a,y0,z-b],B=[x+a,y0,z-b],C=[x+a,y0,z+b],D=[x-a,y0,z+b];
      const E=[x-ta,y1,z-tb],F=[x+ta,y1,z-tb],G=[x+ta,y1,z+tb],H=[x-ta,y1,z+tb];
      api.quad(B,A,E,F);api.quad(D,C,G,H);api.quad(A,D,H,E);api.quad(C,B,F,G);api.quad(H,G,F,E);
      return api;
    },
    // Open tube or cone between two rings on the y axis.
    tube(x,y0,z,r0,y1,r1,sides,cap=false,x1=x,z1=z){
      for(let i=0;i<sides;i++){
        const a=i/sides*Math.PI*2,b=(i+1)/sides*Math.PI*2;
        const p=[x+Math.cos(a)*r0,y0,z+Math.sin(a)*r0],q=[x+Math.cos(b)*r0,y0,z+Math.sin(b)*r0];
        const u=[x1+Math.cos(b)*r1,y1,z1+Math.sin(b)*r1],v=[x1+Math.cos(a)*r1,y1,z1+Math.sin(a)*r1];
        if(r1>.001)api.quad(q,p,v,u);else api.tri(q,p,[x1,y1,z1]);
        if(cap)api.tri([x1,y1,z1],u,v);
      }
      return api;
    },
    // Lumpy ball; "round" pulls the shading towards a smooth sphere.
    blob(x,y,z,rx,ry,rz,random,rough=.2,round=.6,detail=1){
      const start=verts.length,points=new Map();
      const push=v=>{
        const u=unit(v),key=u.map(n=>n.toFixed(3)).join();
        if(!points.has(key))points.set(key,1+(random()-.5)*2*rough);
        const k=points.get(key);
        return [x+u[0]*rx*k,y+u[1]*ry*k,z+u[2]*rz*k];
      };
      const split=(a,b,c,n)=>{
        if(!n){api.tri(push(a),push(b),push(c));return;}
        const m=(p,q)=>unit([p[0]+q[0],p[1]+q[1],p[2]+q[2]]),ab=m(a,b),bc=m(b,c),ca=m(c,a);
        split(a,ab,ca,n-1);split(ab,b,bc,n-1);split(ca,bc,c,n-1);split(ab,bc,ca,n-1);
      };
      const t=(1+Math.sqrt(5))/2;
      const V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(unit);
      for(const [a,b,c] of [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
        [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]])split(V[a],V[b],V[c],detail);
      const o=place([x,y,z]);
      for(let i=start;i<verts.length;i++){
        const v=verts[i],s=unit(sub(v.p,o));
        v.n=unit([v.n[0]*(1-round)+s[0]*round,v.n[1]*(1-round)+s[1]*round,v.n[2]*(1-round)+s[2]*round]);
      }
      return api;
    },
    // Average normals across shared points unless the edge is sharper than the crease.
    soften(from=0,degrees=38){
      const map=new Map(),limit=Math.cos(degrees*Math.PI/180);
      for(let i=from;i<verts.length;i++){
        const key=verts[i].p.map(n=>n.toFixed(3)).join();
        if(!map.has(key))map.set(key,[]);
        map.get(key).push(verts[i]);
      }
      const next=[];
      for(const group of map.values())for(const v of group){
        const n=[0,0,0];
        for(const w of group)if(w.n[0]*v.n[0]+w.n[1]*v.n[1]+w.n[2]*v.n[2]>limit)for(let k=0;k<3;k++)n[k]+=w.n[k];
        next.push([v,unit(n)]);
      }
      for(const [v,n] of next)v.n=n;
      return api;
    },
    pack(){return packVertices(verts);}
  };
  return api;
}
export function packVertices(verts){
  const buffer=new ArrayBuffer(verts.length*STRIDE),view=new DataView(buffer);
  verts.forEach((v,i)=>{
    const o=i*STRIDE;
    for(let k=0;k<3;k++){
      view.setFloat32(o+k*4,v.p[k],true);
      view.setInt8(o+12+k,Math.round(v.n[k]*127));
      view.setUint8(o+16+k,Math.max(0,Math.min(255,Math.round(v.c[k]*255))));
    }
    view.setUint8(o+15,v.m);view.setUint8(o+19,255);
    view.setUint16(o+20,Math.round(v.u[0]*65535),true);view.setUint16(o+22,Math.round(v.u[1]*65535),true);
  });
  return buffer;
}
export const mixColor=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
