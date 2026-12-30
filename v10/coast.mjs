// The coast of Salmonsnake Tail: trees, stone houses, boats and the beast that gave the course its name.
import {createMesh,mixColor} from "./mesh.mjs";
import {createRandom} from "./noise.mjs";
const STONE=[.80,.74,.63],TILE=[.72,.33,.19],WHITE=[.95,.93,.87],DARK=[.10,.12,.15],BARK=[.36,.28,.21],WOOD=[.50,.35,.23];
const byHeight=(low,high,y0,y1)=>p=>mixColor(low,high,Math.max(0,Math.min(1,(p[1]-y0)/(y1-y0))));

export function olive(seed,detail=1){
  const m=createMesh(),r=createRandom(seed),low=[.24,.29,.18],high=[.58,.62,.42];
  m.paint(BARK).tube(0,-.3,0,.34,1.5,.22,5,false,.18,0).tube(.18,1.4,0,.20,2.6,.10,4,false,.9,.3).tube(.18,1.4,0,.18,2.7,.10,4,false,-.6,-.3);
  m.paint(low,"leaf",byHeight(low,high,1.8,4.6));
  for(const [x,y,z,k] of [[.1,3.5,0,1.35],[1.15,3.0,.4,1.05],[-1.0,3.1,-.4,1.1]])m.blob(x,y,z,k*1.15,k*.85,k*1.1,r,.24,.5,k>1.3?detail:0);
  return m;
}
export function cypress(seed,sides=7){
  const m=createMesh(),r=createRandom(seed),low=[.07,.15,.10],high=[.24,.34,.18];
  m.paint(BARK).tube(0,-.3,0,.18,1,.15,4);
  m.paint(low,"leaf",byHeight(low,high,.5,9));
  let y=.5,w=.62;
  for(const [top,wide] of [[2.6,1.02],[5.4,.88],[7.8,.52],[9.6,.01]]){m.tube(0,y,0,w,top,wide,sides,false,(r()-.5)*.1,(r()-.5)*.1);y=top;w=wide;}
  return m;
}
export function umbrella(seed,detail=1){
  const m=createMesh(),r=createRandom(seed),lean=(r()-.5)*1.2,low=[.10,.20,.11],high=[.38,.48,.20];
  m.paint([.52,.33,.23]).tube(0,-.3,0,.30,6.4,.17,detail?6:4,false,lean,.2);
  for(const [x,z] of [[1.6,.4],[-1.5,-.5]])m.tube(lean*.8,4.9,.1,.13,6.8,.07,4,false,lean+x,z);
  m.paint(low,"leaf",byHeight(low,high,6,8.4));
  for(const [x,y,z,k] of [[0,7.4,.1,2.0],[1.8,7.0,.5,1.45],[-1.7,7.1,-.6,1.5],[.3,6.9,-1.6,1.3]])m.blob(lean+x,y,z,k*1.15,k*.46,k*1.1,r,.20,.55,k>1.9?detail:0);
  return m;
}
export function palm(seed,fronds=9){
  const m=createMesh(),r=createRandom(seed);
  m.paint([.50,.40,.28]);
  for(let i=0;i<4;i++)m.tube(.10*i*i,i*1.6-.3,0,.27-.03*i,(i+1)*1.6-.3,.20-.02*i,5,false,.10*(i+1)**2,0);
  m.paint([.20,.32,.13],"leaf",byHeight([.18,.29,.12],[.50,.58,.24],5,7.4));
  const top=[1.6,6.1,0];
  for(let i=0;i<fronds;i++){
    const a=i/fronds*6.283+r()*.3,c=Math.cos(a),s=Math.sin(a),L=2.5+r()*.5;
    const P=(d,side,y)=>[top[0]+c*d-s*side,top[1]+y,top[2]+s*d+c*side];
    const spine=[P(.1,0,.1),P(L*.5,0,.8),P(L,0,-.7)];
    for(const e of [-1,1]){
      const edge=P(L*.5,e*.58,.35),A=[spine[0],edge,spine[1]],B=[spine[1],edge,spine[2]];
      for(const [p,q,t] of [A,B]){m.tri(p,q,t);m.tri(t,q,p);}
    }
  }
  return m;
}
export function agave(seed){
  const m=createMesh(),r=createRandom(seed);
  m.paint([.30,.42,.34],"leaf",byHeight([.24,.36,.28],[.62,.70,.54],0,1));
  for(let i=0;i<11;i++){
    const a=i/11*6.283+r()*.3,k=.55+r()*.5,c=Math.cos(a),s=Math.sin(a),tip=[c*k*1.2,1.25-k*.55,s*k*1.2],p=[c*.1-s*.17,.05,s*.1+c*.17],q=[c*.1+s*.17,.05,s*.1-c*.17];
    m.tri(p,q,tip);m.tri(q,p,tip);
  }
  return m;
}
export function lavender(seed){
  const m=createMesh(),r=createRandom(seed);
  m.paint([.36,.40,.28],"leaf",byHeight([.34,.40,.26],[.62,.46,.74],.15,.7));
  for(const [x,z,k] of [[0,0,.55],[.75,.3,.45],[-.6,.45,.42]])m.blob(x,.32,z,k,.48,k,r,.25,.4,0);
  return m;
}
export function limestone(seed){
  const m=createMesh(),r=createRandom(seed),low=[.56,.52,.45],high=[.88,.84,.75];
  m.paint(low,"matte",byHeight(low,high,0,1));
  m.blob(0,.3,0,1.1,.95,.90,r,.32,0,1);m.blob(.95,.1,.5,.52,.45,.46,r,.28,0,0);
  return m;
}
// Two floors of pale stone, a red tiled roof and green shutters.
export function stonehouse(){
  const m=createMesh(),w=6.6,d=8.6,h=5.4,a=w/2,b=d/2,e=.4,rise=1.6;
  m.paint(STONE,"matte",byHeight([.70,.63,.52],[.88,.83,.73],0,h)).box(0,h/2-.6,0,w,h+1.2,d);
  for(const s of [-1,1]){
    m.paint(STONE);
    if(s>0)m.tri([a,h,b],[0,h+rise,b],[-a,h,b]);else m.tri([-a,h,-b],[0,h+rise,-b],[a,h,-b]);
    const x=(a+e)*s,y=h-e*rise/a,R=[0,h+rise+.14];
    m.paint(TILE);
    const p=[x,y+.1,-b-e],q=[x,y+.1,b+e],t=[R[0],R[1],b+e],u=[R[0],R[1],-b-e];
    m.quad(p,q,t,u).quad(u,t,q,p);
    for(const side of [-1,1])for(const [y0,zs] of [[1.6,[-2.6,2.6]],[4.0,[-2.6,0,2.6]]])if(side===s)for(const z of zs){
      m.paint([.16,.20,.24],"glass").box(s*(a+.02),y0,z,.08,1.2,.8);
      m.paint([.22,.42,.36]).box(s*(a+.06),y0,z-.62,.08,1.25,.38).box(s*(a+.06),y0,z+.62,.08,1.25,.38);
    }
    m.paint([1,.76,.40],"lamp").box(s*1.5,4.0,s*(b+.02),.8,1.1,.06);
    m.paint([.40,.27,.18]).box(-s*.6,1.05,s*(b+.03),1.2,2.1,.1);
  }
  m.paint(STONE).box(1.3,h+1.6,-2.4,.7,1.5,.7);m.paint(TILE).box(1.3,h+2.4,-2.4,.9,.16,.9);
  return m;
}
export function stonetower(){
  const m=createMesh();
  m.paint(STONE,"matte",byHeight([.68,.61,.50],[.90,.85,.75],0,14)).box(0,6.2,0,4.2,14,4.2,.94);
  m.paint([.66,.60,.50]).box(0,9.2,0,4.3,.3,4.3).box(0,13.3,0,4.5,.35,4.5);
  for(const s of [-1,1]){m.paint(DARK).box(s*1.98,11.2,0,.14,2.0,1.1).box(0,11.2,s*1.98,1.1,2.0,.14);}
  m.paint(TILE).tube(0,13.4,0,3.2,16.4,.01,4);
  m.paint([.95,.78,.32],"metal").box(0,16.9,0,.12,1.1,.12);
  return m;
}
export function lighthouse(){
  const m=createMesh(),bands=[[.94,.90,.82],[.93,.42,.30]];
  m.paint(STONE).tube(0,-3,0,4.0,1.1,3.6,10,true);
  for(let i=0;i<5;i++)m.paint(bands[i%2]).tube(0,1.1+i*2.7,0,2.2-i*.18,1.1+(i+1)*2.7,2.02-i*.18,10,i===4);
  m.paint(DARK).tube(0,14.6,0,2.0,14.9,2.0,10,true);
  for(let i=0;i<10;i++){const a=i/10*6.283;m.box(Math.cos(a)*1.85,15.4,Math.sin(a)*1.85,.08,1.0,.08);}
  m.paint([1,.86,.50],"lamp").tube(0,14.9,0,1.0,16.7,1.0,8);
  m.paint([.93,.42,.30]).tube(0,16.7,0,1.45,17.9,.01,8);
  m.paint(STONE).box(4.4,1.4,0,4.0,3.4,3.4);m.paint(TILE).box(4.4,3.3,0,4.5,.4,3.9,.6);
  return m;
}
export function stonewall(){
  const m=createMesh(),r=createRandom(5);
  for(let i=0;i<4;i++){const t=.86+r()*.24;m.paint(STONE.map(c=>c*t*.94)).box(-1.2+i*.8,.36,0,.82,.95+r()*.22,.52,.88);}
  return m;
}
export function sailboat(){
  const m=createMesh();
  m.paint(WHITE,"paint").box(0,.35,-.4,2.0,1.1,5.6,1.18);
  m.paint([1,1,1],"tint").box(0,.72,-.4,2.38,.24,6.6);
  m.paint(WHITE,"paint").tri([-1.18,.9,2.9],[0,.95,5.0],[1.18,.9,2.9]).tri([1.0,-.2,2.4],[1.18,.9,2.9],[0,.95,5.0]).tri([0,.95,5.0],[-1.18,.9,2.9],[-1.0,-.2,2.4]).tri([1.0,-.2,2.4],[0,.95,5.0],[-1.0,-.2,2.4]);
  m.paint(WOOD).box(0,1.2,-1.0,1.3,.7,2.2).box(0,5.6,.9,.12,9.4,.12).box(0,2.0,-1.0,.10,.10,3.8);
  m.paint([.97,.95,.90]);
  const A=[0,2.1,.75],B=[.35,2.1,-2.9],C=[0,10,.75],D=[0,1.3,4.9],E=[0,9.4,1.05],F=[.3,1.6,1.1];
  m.tri(A,B,C).tri(C,B,A).tri(D,F,E).tri(E,F,D);
  return m;
}
export function searock(seed){
  const m=createMesh(),r=createRandom(seed),low=[.40,.38,.34],high=[.86,.81,.70];
  m.paint(low,"matte",byHeight(low,high,0,5));
  m.blob(0,1.0,0,4.2,6.4,3.6,r,.34,0,1);m.blob(4.2,.3,1.4,2.4,3.0,2.1,r,.32,0,1);m.blob(-3.4,.1,-2.2,1.8,1.9,1.7,r,.30,0,0);
  return m;
}
// A sea serpent in three humps with the tail of a salmon.
export function salmonsnake(){
  const m=createMesh(),back=[.93,.42,.30],belly=[1.0,.76,.62],n=8;
  const coil=(points,radius)=>{
    const rings=points.map(([x,y],i)=>{
      const p=points[Math.max(0,i-1)],q=points[Math.min(points.length-1,i+1)],d=Math.hypot(q[0]-p[0],q[1]-p[1]),c=(q[0]-p[0])/d,s=(q[1]-p[1])/d,R=radius(i/(points.length-1));
      return Array.from({length:n+1},(_,k)=>{const a=k/n*6.2832;return [x+s*Math.cos(a)*R,y-c*Math.cos(a)*R,Math.sin(a)*R];});
    });
    for(let i=0;i<rings.length-1;i++)for(let k=0;k<n;k++){
      const under=Math.cos((k+.5)/n*6.2832)>.35;
      m.paint(under?belly:i%2?back:[.84,.33,.25],"paint").quad(rings[i][k+1],rings[i][k],rings[i+1][k],rings[i+1][k+1]);
    }
  };
  const arch=(x0,x1,top)=>Array.from({length:11},(_,i)=>{const t=i/10*Math.PI;return [(x0+x1)/2-(x1-x0)/2*Math.cos(t),-1.2+Math.sin(t)*top];});
  coil(arch(4,13,5.6),()=>1.25);coil(arch(-7,1,4.4),()=>1.05);
  // The neck rises into a friendly head.
  coil([[17,-1.5],[16.4,1.5],[16.6,4.2],[17.6,6.6],[19.4,8.0],[21.4,8.2],[23.0,7.7],[23.9,7.4]],t=>t<.55?1.3-.25*t:t<.8?1.45:t<.95?.95:.35);
  for(const s of [-1,1]){
    m.paint(WHITE,"paint").box(21.0,9.2,s*.85,.75,.75,.55);m.paint(DARK).box(21.3,9.25,s*1.05,.36,.42,.30);
  }
  // Fins along the back, and the forked tail.
  const fin=(a,b,c)=>m.paint([.98,.58,.36]).tri(a,b,c).tri(c,b,a);
  fin([6.6,5.2,0],[10.4,5.2,0],[7.6,7.6,0]);fin([-4.6,4.0,0],[-1.4,4.0,0],[-3.9,6.0,0]);fin([16.2,4.4,0],[18.2,7.8,0],[15.0,7.6,0]);
  coil([[-10.5,-1.5],[-11.2,.8],[-12.4,3.0],[-14.0,4.9]],t=>.95-.55*t);
  for(const s of [-1,1]){fin([-13.6,4.4,0],[-15.6,8.4,s*2.6],[-14.7,5.6,0]);fin([-14.7,5.6,0],[-15.6,8.4,s*2.6],[-17.6,6.6,s*1.4]);}
  return m;
}
