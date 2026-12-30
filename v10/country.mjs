// Farm lanes and timber roads: hedges, silos and a village church for Lynx
// Lanes, a sawmill with its yard for Bear Mire. All shapes are made in code.
import {createMesh,mixColor} from "./mesh.mjs";
import {createRandom} from "./noise.mjs";
const STONE=[.72,.69,.62],SLATE=[.25,.27,.31],DARK=[.10,.12,.15],WOOD=[.50,.35,.23],STEEL=[.70,.73,.76],WHITE=[.93,.91,.85];

// A clipped farm hedge: one piece is a little longer than its step, so rows close up.
export function hedge(seed){
  const m=createMesh(),r=createRandom(seed),low=[.10,.17,.08],high=[.36,.47,.19],n=5,L=1.75;
  m.paint(low,"leaf",p=>mixColor(low,high,Math.max(0,Math.min(1,p[1]/1.25))));
  const rows=[];
  for(let i=0;i<=n;i++){
    const z=-L+i/n*2*L,h=1.02+r()*.30,w=.52+r()*.14,j=()=>(r()-.5)*.12;
    rows.push([[-w,-.1,z],[-w*1.05,h*.62,z+j()],[-w*.55,h,z+j()],[w*.55,h,z+j()],[w*1.05,h*.62,z+j()],[w,-.1,z]]);
  }
  for(let i=0;i<n;i++)for(let k=0;k<5;k++)m.quad(rows[i][k],rows[i+1][k],rows[i+1][k+1],rows[i][k+1]);
  return m;
}
export function silo(){
  const m=createMesh();
  for(const [x,h,R] of [[-2.1,10.5,1.9],[2.1,8.6,1.9]]){
    for(let i=0;i<5;i++)m.paint(STEEL.map(c=>c*(i%2?.90:1)),"metal").tube(x,h*i/5-.4*(i===0),0,R,h*(i+1)/5,R,12);
    m.paint(STEEL,"metal").tube(x,h,0,R+.1,h+1.3,.25,12,true);
    m.paint(DARK).box(x,h*.5,R+.1,.5,h,.16);
  }
  m.paint(STEEL,"metal").box(0,9.6,0,4.4,.3,.3);
  return m;
}
export function church(){
  const m=createMesh(),w=8,d=15,h=6.2,a=w/2,b=d/2,rise=5;
  m.paint(STONE).box(0,h/2-.6,0,w,h+1.2,d);
  for(const s of [-1,1]){
    m.paint(STONE);
    if(s>0)m.tri([a,h,b],[0,h+rise,b],[-a,h,b]);else m.tri([-a,h,-b],[0,h+rise,-b],[a,h,-b]);
    const p=[(a+.4)*s,h-.4,-b-.4],q=[(a+.4)*s,h-.4,b+.4],t=[0,h+rise+.15,b+.4],u=[0,h+rise+.15,-b-.4];
    m.paint(SLATE).quad(p,q,t,u).quad(u,t,q,p);
    for(const z of [-5,-1.7,1.7,5]){
      m.paint([.62,.59,.53]).box(s*(a+.25),2.1,z+1.65,.6,4.6,.7,.8);
      m.paint([1,.74,.38],"lamp").box(s*(a+.02),3.6,z,.10,2.6,.8);
    }
  }
  // The tower stands at the west end, with a slate spire and a clock on every side.
  m.paint(STONE.map(c=>c*.96)).box(0,8,-b-2,5,17.2,5,.95);
  m.paint([.60,.57,.51]).box(0,11.4,-b-2,5.1,.3,5.1).box(0,16.6,-b-2,5.2,.4,5.2);
  m.paint(SLATE).tube(0,16.7,-b-2,3.7,27,.01,4);
  m.paint([.95,.78,.32],"metal").box(0,27.6,-b-2,.12,1.6,.12).box(0,27.8,-b-2,.8,.12,.12);
  for(const s of [-1,1]){
    m.paint(WHITE).box(s*2.42,13.3,-b-2,.12,1.7,1.7).box(0,13.3,-b-2+s*2.42,1.7,1.7,.12);
    m.paint(DARK).box(s*2.49,13.6,-b-2,.06,.75,.12).box(0,13.6,-b-2+s*2.49,.12,.75,.06);
    m.paint(DARK).box(s*2.40,15.3,-b-2,.12,1.5,1.2).box(0,15.3,-b-2+s*2.40,1.2,1.5,.12);
  }
  m.paint(WOOD).box(0,1.5,b+.05,1.8,3,.14);
  return m;
}
// An open saw hall, a conveyor and the heap of sawdust under its end.
export function sawmill(){
  const m=createMesh(),w=11,d=22,h=5.4,a=w/2,b=d/2;
  for(const x of [-a+.3,a-.3])for(let i=0;i<=4;i++)m.paint(WOOD).box(x,h/2-.3,-b+.3+i*(d-.6)/4,.36,h+.6,.36);
  m.paint([.46,.20,.14]).box(-a+.2,h/2,-b*.45,.16,h,d*.5).box(0,h/2,-b+.1,w,h,.16);
  m.paint([.55,.53,.50]).box(0,.05,0,w+1,.5,d+1);
  for(const s of [-1,1]){
    const p=[(a+.9)*s,h-.3,-b-.8],q=[(a+.9)*s,h-.3,b+.8],t=[0,h+2.3,b+.8],u=[0,h+2.3,-b-.8];
    for(let i=0;i<6;i++){
      const k=(A,B,f)=>A.map((v,j)=>v+(B[j]-v)*f),f=i/6,g=(i+1)/6;
      m.paint(i%2?[.47,.45,.44]:[.55,.36,.27],"metal").quad(k(p,q,f),k(p,q,g),k(u,t,g),k(u,t,f)).quad(k(u,t,f),k(u,t,g),k(p,q,g),k(p,q,f));
    }
  }
  m.paint([.95,.70,.10],"paint").box(0,1.5,1,1.6,1.5,9);m.paint(STEEL,"metal").tube(0,1.2,-1.6,.9,2.6,.9,12,true);
  m.paint([.86,.64,.40]);for(let i=0;i<4;i++)m.box(2.7,.75+i*.42,4+i*.1,1.9,.34,5.2);
  m.paint([.30,.31,.33],"metal");for(let i=0;i<8;i++)m.box(a+1+i*.95,2.0+i*.62,5,1.2,.34,1.0);
  m.paint([.88,.70,.44]).tube(a+9,-.3,5,4.4,2.0,2.2,11).tube(a+9,2.0,5,2.2,4.0,.1,11);
  return m;
}
// Sawn boards, stacked with gaps to dry.
export function boards(){
  const m=createMesh();
  for(const x of [-1.5,1.5])for(let i=0;i<5;i++){
    m.paint(i%2?[.86,.66,.42]:[.80,.58,.36]).box(x,.45+i*.52,0,2.3,.40,5.4);
    m.paint(WOOD);for(const z of [-2,0,2])m.box(x,.18+i*.52,z,2.3,.12,.16);
  }
  return m;
}
