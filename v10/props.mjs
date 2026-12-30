// Low-poly prop library. Every shape is original and generated in code.
// Origin is on the ground; +z is the front of anything that faces somewhere.
import {createMesh,mixColor} from "./mesh.mjs";
import {camper,caravan,parked,dome,campfire,table,snowman,turbine,blades,tower,tractor} from "./camp.mjs";
import * as coast from "./coast.mjs";
import * as country from "./country.mjs";
import {createRandom} from "./noise.mjs";
const BARK=[.30,.21,.16],WOOD=[.52,.37,.24],WHITE=[.95,.91,.82],RED=[.55,.17,.13],ROOF=[.23,.22,.25],DARK=[.09,.10,.12];
const byHeight=(low,high,y0,y1)=>(p)=>mixColor(low,high,Math.max(0,Math.min(1,(p[1]-y0)/(y1-y0))));

function spruce(seed,tiers,height,width,low,high,n=7){
  const m=createMesh(),r=createRandom(seed);
  m.paint(BARK).tube(0,-.3,0,.24,height*.24,.16,5);
  m.paint(low,"leaf",byHeight(low,high,height*.1,height));
  for(let t=0;t<tiers;t++){
    const f=t/tiers,y=height*(.13+f*.72),R=width*(1-f*.80),H=height*(.30-.08*f),spin=r()*6;
    const rim=[];
    for(let i=0;i<n*2;i++){
      const a=spin+i/(n*2)*Math.PI*2,k=(i%2?.66:1)*(0.88+r()*.24);
      rim.push([Math.cos(a)*R*k,y-(i%2?-.10:.16)*R*.9,Math.sin(a)*R*k]);
    }
    const top=[(r()-.5)*.12,y+H,(r()-.5)*.12],under=[0,y+H*.16,0];
    for(let i=0;i<n*2;i++){m.tri(rim[(i+1)%(n*2)],rim[i],top);if(t<2)m.tri(rim[i],rim[(i+1)%(n*2)],under);}
  }
  return m;
}
function pine(seed,detail=1){
  const m=createMesh(),r=createRandom(seed),lean=(r()-.5)*.8;
  m.paint([.62,.33,.20],"matte",byHeight([.33,.23,.19],[.78,.42,.22],.5,6.5));
  m.tube(0,-.3,0,.25,7.2,.13,detail?6:4,false,lean,lean*.5);
  const low=[.12,.21,.14],high=[.38,.46,.22];
  m.paint(low,"leaf",byHeight(low,high,5,10));
  for(const [x,y,z,s] of [[0,8.7,0,1.55],[1.35,7.5,.4,1.2],[-1.2,7.8,-.6,1.15],[.2,6.7,-1.2,.95],[-.5,6.5,1.1,.9]])
    m.blob(lean+x,y,lean*.5+z,s*1.12,s*.72,s,r,.24,.5,s>1.5?detail:0);
  return m;
}
function birch(seed,low,high,detail=1){
  const m=createMesh(),r=createRandom(seed),lean=(r()-.5)*.7;
  m.paint(WHITE,"matte",p=>Math.sin(p[1]*9.7)>.6?[.18,.16,.17]:[.93,.90,.84]);
  const n=detail?6:3;
  for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n;m.tube(lean*a,a*6.2-.2,0,.17-.09*a,b*6.2-.2,.17-.09*b,detail?4:3,false,lean*b,0);}
  m.paint(low,"leaf",byHeight(low,high,2.6,8.6));
  m.blob(lean,5.9,0,1.42,2.25,1.42,r,.20,.55,detail);
  for(const [x,y,z,k] of [[.95,4.5,.45,1.05],[-.95,4.9,-.35,1.0],[.25,7.6,.3,.85],[-.35,4.0,.8,.8]])m.blob(lean+x,y,z,k,k*1.15,k,r,.22,.6,0);
  return m;
}
function shrub(seed,low,high,flat=.75){
  const m=createMesh(),r=createRandom(seed);
  m.paint(low,"leaf",byHeight(low,high,0,1.3));
  m.blob(0,.45,0,1,flat,1,r,.25,.45,0);
  m.blob(-.55,.35,.45,.7,flat*.8,.7,r,.25,.45,0);
  m.blob(.85,.3,.35,.6,flat*.62,.6,r,.25,.45,0);
  return m;
}
function rock(seed,moss){
  const m=createMesh(),r=createRandom(seed),a=[.40,.39,.42],b=[.66,.62,.59];
  m.paint(a,"matte",p=>moss&&p[1]>.62?[.40,.44,.22]:mixColor(a,b,Math.max(0,Math.min(1,p[1]))));
  m.blob(0,.25,0,1.15,.85,.92,r,.24,.05,1);
  m.blob(1.0,.08,.5,.52,.40,.46,r,.24,.05,0);
  return m;
}
function tuft(seed,blades,height){
  // Colour comes from the ground map; only the light-to-dark ramp is stored here.
  const m=createMesh(),r=createRandom(seed);
  m.paint([1,1,1],"grass",p=>{const k=.50+.62*Math.min(1,p[1]/height);return [k*.94,k*.92,k*.8];});
  for(let i=0;i<blades;i++){
    const a=r()*6.3,d=r()*.42,x=Math.cos(a)*d,z=Math.sin(a)*d,h=height*(.6+r()*.5),w=.085+r()*.06,b=r()*3.14;
    const cx=Math.cos(b)*w,cz=Math.sin(b)*w,tx=x+Math.cos(a)*h*.35,tz=z+Math.sin(a)*h*.35;
    m.tri([x-cx,-.05,z-cz],[x+cx,-.05,z+cz],[tx,h,tz]);
  }
  for(const v of m.verts)v.n=[0,1,0];
  return m;
}
function crop(seed){
  const m=createMesh(),r=createRandom(seed);
  m.paint([.80,.60,.24],"leaf",byHeight([.40,.27,.12],[.86,.66,.34],0,.9));
  for(let i=0;i<13;i++){
    const x=(i%5-2)*.52+(r()-.5)*.3,z=(Math.floor(i/5)-1)*.75+(r()-.5)*.5,h=.72+r()*.32,w=.20,t=(r()-.3)*.4;
    m.tri([x-w,-.1,z],[x+w,-.1,z+.05],[x+t,h,z+.1]);m.tri([x,-.1,z-w],[x,-.1,z+w],[x+t,h*.92,z]);
  }
  for(const v of m.verts)v.n=[-.35,.9,-.2];
  return m;
}
function reeds(seed){
  const m=createMesh(),r=createRandom(seed);
  m.paint([.5,.5,.2],"leaf",byHeight([.30,.32,.16],[.80,.68,.36],0,2));
  for(let i=0;i<14;i++){const a=r()*6.3,d=r()*.9,x=Math.cos(a)*d,z=Math.sin(a)*d,h=1.1+r()*1.1;
    m.tri([x-.07,-.6,z],[x+.07,-.6,z+.04],[x+(r()-.5)*.5,h,z]);}
  for(const v of m.verts)v.n=[-.4,.85,-.2];
  return m;
}
function heather(seed){
  const m=createMesh(),r=createRandom(seed);
  m.paint([.5,.2,.4],"leaf",byHeight([.24,.20,.16],[.70,.32,.50],0,.6));
  for(let i=0;i<4;i++)m.blob((r()-.5)*1.5,.18,(r()-.5)*1.5,.45+r()*.3,.34,.45+r()*.3,r,.3,.5,0);
  return m;
}
function bale(){
  const m=createMesh(),n=14;
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,P=(t,x,r=.85)=>[x,.82+Math.sin(t)*r,Math.cos(t)*r];
    m.paint(i%2?[.86,.68,.36]:[.80,.61,.30]).quad(P(b,-.75),P(b,.75),P(a,.75),P(a,-.75));
    for(const s of [-1,1])for(const [r0,r1,c] of [[0,.42,[.70,.52,.26]],[.42,.85,[.92,.76,.44]]]){
      m.paint(c);const x=s*.75;
      if(s>0)m.quad(P(a,x,r1),P(b,x,r1),P(b,x,r0),P(a,x,r0));else m.quad(P(b,x,r1),P(a,x,r1),P(a,x,r0),P(b,x,r0));
    }
  }
  return m;
}
function logs(seed){
  const m=createMesh(),r=createRandom(seed),L=2.7;
  for(let row=0;row<4;row++)for(let i=0;i<7-row;i++){
    const R=.36+r()*.07,z=(i-(6-row)/2)*.80,y=.36+row*.68,e=(r()-.5)*.5,n=7;
    const P=(t,x)=>[x+e,y+Math.sin(t)*R,z+Math.cos(t)*R];
    for(let k=0;k<n;k++){
      const a=k/n*Math.PI*2,b=(k+1)/n*Math.PI*2;
      m.paint(mixColor([.34,.23,.17],[.50,.33,.22],r())).quad(P(b,-L),P(b,L),P(a,L),P(a,-L));
      m.paint([.90,.68,.42]).tri([L+e,y,z],P(a,L),P(b,L)).tri([-L+e,y,z],P(b,-L),P(a,-L));
    }
  }
  m.paint(WOOD);for(const s of [-1,1])m.box(s*1.7,1.0,3.1,.14,2.2,.14).box(s*1.7,1.0,-3.1,.14,2.2,.14);
  return m;
}
// Gabled house: walls, trim, roof overhang, windows.
function house(w,d,h,rise,wall,roof,{doors=false,chimney=false,windows=3}={}){
  const m=createMesh(),a=w/2,b=d/2,e=.45;
  m.paint([.52,.50,.50]).box(0,.0,0,w+.16,.7,d+.16);
  m.paint(wall,"matte").box(0,h/2,0,w,h,d);
  for(const s of [-1,1]){
    if(s>0)m.tri([a,h,b],[0,h+rise,b],[-a,h,b]);else m.tri([-a,h,-b],[0,h+rise,-b],[a,h,-b]);
    // Roof slabs with a thin cream barge board.
    const y0=h-e*rise/a,x0=(a+e)*s,T=.16;
    const q=[[x0,y0,-b-e],[0,h+rise,-b-e],[0,h+rise,b+e],[x0,y0,b+e]],up=q.map(p=>[p[0],p[1]+T,p[2]]);
    m.paint(roof);if(s>0)m.quad(up[0],up[1],up[2],up[3]);else m.quad(up[3],up[2],up[1],up[0]);
    m.paint(DARK);if(s>0)m.quad(q[3],q[2],q[1],q[0]);else m.quad(q[0],q[1],q[2],q[3]);
    m.paint(WHITE);
    for(const [i,j,f] of [[0,1,s<0],[2,3,s<0],[3,0,s<0]])f?m.quad(up[i],up[j],q[j],q[i]):m.quad(q[i],q[j],up[j],up[i]);
  }
  m.paint(WHITE);
  for(const x of [-a,a])for(const z of [-b,b])m.box(x,h/2,z,.24,h,.24);
  const pane=(x,y,z,W,H,side)=>{
    m.paint(WHITE);side?m.box(x,y,z,.10,H+.28,W+.28):m.box(x,y,z,W+.28,H+.28,.10);
    m.paint([1,.72,.34],"lamp");side?m.box(x,y,z,.14,H,W):m.box(x,y,z,W,H,.14);
  };
  for(const s of [-1,1])for(let i=0;i<windows;i++)pane(s*a,h*.56,(i-(windows-1)/2)*d/windows,.9,1.05,true);
  for(const s of [-1,1]){
    if(doors){
      m.paint(WHITE).box(0,1.75,s*b,3.5,3.5,.10);m.paint(mixColor(wall,DARK,.35)).box(0,1.70,s*b,3.1,3.3,.16);
      m.paint(WHITE).box(0,1.7,s*b,.14,3.3,.20).box(0,1.7,s*b,3.1,.14,.20);
      pane(0,h+rise*.38,s*b,.9,.9,false);
    } else {pane(-w*.24,h*.56,s*b,.9,1.05,false);m.paint([.20,.34,.36]).box(w*.2,1.15,s*b,1.05,2.2,.14);}
  }
  if(chimney)m.paint([.60,.32,.25]).box(w*.18,h+rise*.95,d*.18,.7,1.7,.7);
  return m;
}
function pole(){
  const m=createMesh();
  m.paint([.44,.35,.29]).tube(0,-.5,0,.19,9.4,.13,6,true);
  m.box(0,8.6,0,3.2,.18,.18);m.paint(WHITE);for(const x of [-1.4,0,1.4])m.box(x,8.82,0,.14,.28,.14);
  return m;
}
function person(seed,arms){
  const m=createMesh(),r=createRandom(seed),skin=[.93,.70,.54];
  const trousers=[[.16,.20,.32],[.28,.24,.24],[.36,.33,.26]][seed%3];
  m.paint(trousers).box(-.13,.42,0,.20,.86,.24).box(.13,.42,0,.20,.86,.24);
  m.paint([1,1,1],"tint").box(0,1.16,0,.58,.68,.36,.86);
  for(const s of [-1,1]){
    if(arms)m.box(s*.42,1.72,.02,.15,.66,.16);else m.box(s*.37,1.12,.10,.15,.60,.18);
  }
  m.paint(skin).box(0,1.66,0,.27,.30,.27);
  m.paint(r()<.5?[.95,.82,.3]:[.85,.22,.16]).box(0,1.86,0,.32,.16,.32,.7);
  return m;
}
function van(){
  const m=createMesh(),c=[.95,.92,.84];
  m.paint(c,"paint").box(0,1.35,-.5,2.2,1.9,4.2,.94);
  m.paint(c,"paint").box(0,1.0,2.2,2.2,1.1,1.4,.92);
  m.paint([.12,.18,.24],"glass").box(0,1.85,1.72,1.96,.72,.6,.72);
  m.paint(DARK,"rubber").box(0,.42,.2,2.14,.32,5.4);
  for(const s of [-1,1]){
    for(const z of [-1.7,1.9])m.paint(DARK,"rubber").box(s*1.0,.38,z,.34,.76,.76);
    const n=s>0?-2.3:1.3,f=s>0?1.3:-2.3;
    m.print("routa",[s*1.115,1.0,n],[s*1.115,1.0,f],[s*1.08,1.8,f],[s*1.08,1.8,n]);
    m.paint([1,.9,.7],"lamp").box(s*.8,.95,2.9,.34,.24,.08);
    m.paint([1,.1,.05]).box(s*.95,1.1,-2.62,.18,.5,.06);
  }
  return m;
}
function tent(print,color){
  const m=createMesh();
  m.paint(WHITE);for(const x of [-2.1,2.1])for(const z of [-2.1,2.1])m.box(x,1.25,z,.10,2.5,.10);
  const A=[-2.35,2.5,-2.35],B=[2.35,2.5,-2.35],C=[2.35,2.5,2.35],D=[-2.35,2.5,2.35],T=[0,3.9,0];
  m.paint(color).tri(B,A,T).tri(D,C,T);m.paint(WHITE).tri(A,D,T).tri(C,B,T);
  m.print(print,[-2.35,2.05,-2.37],[2.35,2.05,-2.37],[2.35,2.5,-2.37],[-2.35,2.5,-2.37]);
  m.print(print,[2.35,2.05,2.37],[-2.35,2.05,2.37],[-2.35,2.5,2.37],[2.35,2.5,2.37]);
  m.paint(WOOD).box(0,.85,1.2,3.2,.10,.8);
  m.paint([.18,.20,.26],"rubber").tube(1.3,0,-1,.42,.9,.42,8,true);
  return m;
}
function feather(print){
  const m=createMesh();
  m.paint([.8,.8,.82],"metal").tube(0,0,0,.05,5.2,.03,4);
  for(const flip of [0,1]){
    const a=[.06,1.3,0],b=[1.25,1.5,0],c=[1.15,4.7,0],d=[.06,5.2,0];
    // Turn the wide print upright on the flag.
    if(flip)m.print(print,a,d,c,b,"cloth");else m.print(print,b,c,d,a,"cloth");
  }
  return m;
}
function board(print="arrow"){
  const m=createMesh();
  m.paint(WOOD).box(-.6,.6,.06,.10,1.4,.10).box(.6,.6,.06,.10,1.4,.10);
  m.paint(DARK).box(0,1.35,.03,1.78,1.28,.05);
  m.print(print,[-.84,.76,-.005],[.84,.76,-.005],[.84,1.94,-.005],[-.84,1.94,-.005]);
  return m;
}
function fence(){
  const m=createMesh();
  m.paint([.60,.52,.44]).box(-1.5,.6,0,.13,1.4,.13).box(1.5,.6,0,.13,1.4,.13);
  m.box(0,1.05,0,3.3,.12,.07).box(0,.62,0,3.3,.12,.07);
  return m;
}
function tape(print="tape"){
  const m=createMesh();
  m.paint(WOOD).box(-2,.55,0,.08,1.25,.08);
  m.print(print,[-2,.82,-.02],[2,.82,-.02],[2,1.04,-.02],[-2,1.04,-.02]);
  m.print(print,[2,.82,.02],[-2,.82,.02],[-2,1.04,.02],[2,1.04,.02]);
  return m;
}
function banner(print){
  const m=createMesh();
  m.paint(WOOD).box(-2.9,.75,0,.12,1.6,.12).box(2.9,.75,0,.12,1.6,.12);
  m.print(print,[-2.9,.35,-.07],[2.9,.35,-.07],[2.9,1.45,-.07],[-2.9,1.45,-.07]);
  m.print(print,[2.9,.35,.07],[-2.9,.35,.07],[-2.9,1.45,.07],[2.9,1.45,.07]);
  return m;
}
function marker(){
  const m=createMesh();
  m.paint(WHITE).box(0,.55,0,.17,1.2,.17);m.paint([1,.34,.10]).box(0,1.02,0,.20,.28,.20);
  return m;
}
function tyres(){
  const m=createMesh();
  for(let i=0;i<3;i++){m.paint(i===1?[.92,.88,.80]:[.10,.10,.12],"rubber").tube(0,i*.42,0,.50,i*.42+.40,.50,9,true);}
  return m;
}
function moose(){
  const m=createMesh(),fur=[.30,.20,.15];
  m.paint(fur).box(0,1.75,0,.80,.95,2.1,.88).box(0,2.05,1.0,.62,.8,.7,.8);
  m.box(0,2.45,1.5,.42,.5,.6).box(0,2.28,1.95,.34,.38,.66,.8);
  m.paint([.66,.58,.50]);for(const x of [-.26,.26])for(const z of [-.8,.8])m.box(x,.65,z,.16,1.4,.18);
  m.paint([.82,.68,.46]);
  for(const s of [-1,1]){m.tri([s*.15,2.7,1.45],[s*1.05,3.2,1.2],[s*1.0,2.85,1.75]);m.tri([s*1.0,2.85,1.75],[s*1.05,3.2,1.2],[s*.15,2.7,1.45]);}
  return m;
}
function cow(){
  const m=createMesh();
  m.paint([.55,.29,.17],"matte",p=>Math.sin(p[2]*3.1+p[0]*2)>.45?[.95,.90,.82]:[.55,.29,.17]);
  for(let i=0;i<4;i++)m.box(0,1.15,-.75+i*.5,.78,.78,.5);
  m.box(0,1.45,1.3,.40,.46,.56);m.paint([.40,.24,.17]);
  for(const x of [-.27,.27])for(const z of [-.75,.7])m.box(x,.4,z,.17,.85,.17);
  return m;
}
function jetty(){
  const m=createMesh();
  m.paint([.62,.52,.42]);for(let i=0;i<11;i++)m.box(0,.45,i*.62,1.9,.12,.54);
  for(const s of [-1,1])for(const z of [1,3.6,6.2])m.box(s*.85,0,z,.16,1.6,.16);
  // A small rowing boat tied alongside.
  m.paint([.94,.90,.80]).box(2.0,.05,4.4,.95,.42,2.7,1.25);m.paint([.24,.42,.46]).box(2.0,.27,4.4,1.0,.05,2.4);
  m.paint(WOOD).box(2,.33,3.9,1.1,.08,.3).box(2,.33,5,1.1,.08,.3);
  return m;
}
export const ARCH_LEG=12.6;
function arch(){
  // Spans the whole road: only the legs stand near the driving line's edge.
  const m=createMesh(),w=ARCH_LEG;
  for(const s of [-1,1]){
    m.paint([.10,.15,.27],"paint").box(s*w,3.6,0,1.1,7.2,1.1);
    m.paint([1,.36,.05],"paint").box(s*w,1.0,0,1.3,2.0,1.3);
  }
  m.paint([.10,.15,.27],"paint").box(0,7.0,0,w*2+1.1,1.9,.7);
  for(const [name,a,b] of [["ridge",-6.2,6.2],["routa",-12,-6.8],["halla",6.8,12]]){
    m.print(name,[a,6.2,-.37],[b,6.2,-.37],[b,7.8,-.37],[a,7.8,-.37]);
    m.print(name,[b,6.2,.37],[a,6.2,.37],[a,7.8,.37],[b,7.8,.37]);
  }
  return m;
}
function stump(){
  const m=createMesh();
  m.paint(BARK).tube(0,-.1,0,.48,.55,.40,8);m.paint([.88,.67,.42]);
  for(let i=0;i<8;i++){const a=i/8*6.2832,b=(i+1)/8*6.2832;m.tri([0,.55,0],[Math.cos(b)*.4,.55,Math.sin(b)*.4],[Math.cos(a)*.4,.55,Math.sin(a)*.4]);}
  return m;
}
function pebbles(seed){
  const m=createMesh(),r=createRandom(seed);
  for(let i=0;i<7;i++){
    const a=r()*6.3,d=r()*1.1,x=Math.cos(a)*d,z=Math.sin(a)*d,k=.05+r()*.10;
    m.paint(mixColor([.40,.33,.29],[.70,.60,.52],r())).tube(x,-.02,z,k,k*1.1,0,4);
  }
  return m;
}
// low: lighter mesh for distant and small-on-screen trees.
// shadow: metres of ambient darkening around the foot; 0 means none.
// A handful of blooms; the tint picks the colour of the whole patch.
function flowers(seed){
  const m=createMesh(),r=createRandom(seed);
  for(let i=0;i<9;i++){
    const a=r()*6.283,d=Math.sqrt(r())*.8,x=Math.cos(a)*d,z=Math.sin(a)*d,h=.26+r()*.30,b=.05+r()*.03;
    m.paint([.26,.38,.16],"leaf").tri([x-.015,0,z],[x,h,z],[x+.015,0,z]);
    m.paint([1,1,1],"tint").tri([x-b,h,z-b],[x,h+.05,z+b],[x+b,h,z-b]).tri([x-b,h-.03,z+b],[x+b,h-.03,z+b],[x,h+.05,z-b]);
  }
  return m;
}
function fern(seed){
  const m=createMesh(),r=createRandom(seed);
  for(let i=0;i<7;i++){
    const a=i/7*6.283+r()*.5,l=.62+r()*.35,c=Math.cos(a),s=Math.sin(a),h=.38+r()*.25,w=.13;
    m.paint([.20,.34,.12],"leaf",(p,base)=>mixColor(base,[.44,.56,.20],Math.min(1,p[1]*1.6)));
    m.tri([0,0,0],[c*l*.55-s*w,h,s*l*.55+c*w],[c*l*.55+s*w,h,s*l*.55-c*w]).tri([c*l*.55-s*w,h,s*l*.55+c*w],[c*l,h*.72,s*l],[c*l*.55+s*w,h,s*l*.55-c*w]);
  }
  return m;
}
export function buildProps(){
  const LOWG=[.07,.17,.16],HIGHG=[.27,.42,.24];
  return {
    spruceTall:{mesh:spruce(11,6,10.5,2.25,LOWG,HIGHG),low:spruce(11,5,10.5,2.25,LOWG,HIGHG,5),shadow:3},
    spruceWide:{mesh:spruce(23,5,7.4,2.35,[.08,.19,.16],[.35,.47,.24]),low:spruce(23,4,7.4,2.35,[.08,.19,.16],[.35,.47,.24],5),shadow:3},
    pine:{mesh:pine(31),low:pine(31,0),shadow:2.6},
    birchGold:{mesh:birch(41,[.58,.30,.10],[.95,.68,.24]),low:birch(41,[.58,.30,.10],[.95,.68,.24],0),shadow:2.6},
    birchGreen:{mesh:birch(43,[.27,.31,.13],[.64,.62,.26]),low:birch(43,[.27,.31,.13],[.64,.62,.26],0),shadow:2.6},
    birchFrost:{mesh:birch(43,[.62,.66,.74],[.92,.94,.98]),low:birch(43,[.62,.66,.74],[.92,.94,.98],0),shadow:2.6},
    shrubFrost:{mesh:shrub(51,[.46,.42,.42],[.90,.92,.96]),shadow:1.5},
    rowan:{mesh:birch(47,[.46,.13,.08],[.88,.34,.14]),low:birch(47,[.46,.13,.08],[.88,.34,.14],0),shadow:2.4},
    shrub:{mesh:shrub(51,[.20,.26,.12],[.52,.54,.22]),shadow:1.5},
    shrubRed:{mesh:shrub(53,[.42,.16,.09],[.86,.40,.16]),shadow:1.5},
    rock:{mesh:rock(61,false),shadow:1.5},
    rockMoss:{mesh:rock(63,true),shadow:1.5},
    pebbles:{mesh:pebbles(67),shadow:0,flat:true},
    tuft:{mesh:tuft(71,11,.78),shadow:0,flat:true},
    flowers:{mesh:flowers(79),shadow:0,flat:true},
    fern:{mesh:fern(83),shadow:0,flat:true},
    crop:{mesh:crop(73),shadow:0,flat:true},
    reeds:{mesh:reeds(75),shadow:0},
    heather:{mesh:heather(77),shadow:.9},
    bale:{mesh:bale(),shadow:1.5},
    logs:{mesh:logs(81),shadow:3.6},
    barn:{mesh:house(9,14,4.4,3.4,RED,ROOF,{doors:true,windows:4}),shadow:9},
    cottage:{mesh:house(6.4,8.4,3.0,2.5,RED,[.42,.23,.19],{chimney:true}),shadow:6},
    villa:{mesh:house(6.8,8.6,4.4,2.6,[.90,.74,.42],ROOF,{chimney:true}),shadow:6},
    shed:{mesh:house(3.6,4.4,2.2,1.5,[.50,.40,.32],[.36,.34,.34],{windows:1}),shadow:3.4},
    pole:{mesh:pole(),shadow:.6},
    fan:{mesh:person(1,false),shadow:.55},
    fanCheer:{mesh:person(2,true),shadow:.55},
    van:{mesh:van(),shadow:2.8},
    tent:{mesh:tent("korpi",[.12,.42,.33]),shadow:2.8},
    tentOrange:{mesh:tent("gops",[1,.36,.05]),shadow:2.8},
    flagFox:{mesh:feather("gops"),shadow:0},
    flagSun:{mesh:feather("routa"),shadow:0},
    board:{mesh:board(),shadow:.8},
    boardLeft:{mesh:board("arrowLeft"),shadow:.8},
    fence:{mesh:fence(),shadow:.5},
    tape:{mesh:tape(),shadow:0},
    bannerA:{mesh:banner("halla"),shadow:.8},
    bannerB:{mesh:banner("korpi"),shadow:.8},
    marker:{mesh:marker(),shadow:.4},
    tyres:{mesh:tyres(),shadow:.8},
    moose:{mesh:moose(),shadow:1.2},
    cow:{mesh:cow(),shadow:1.1},
    jetty:{mesh:jetty(),shadow:0},
    arch:{mesh:arch(),shadow:0},
    camper:{mesh:camper(),shadow:3.4},
    caravan:{mesh:caravan(),shadow:2.6},
    parked:{mesh:parked(),shadow:2.4},
    dome:{mesh:dome(),shadow:1.8},
    campfire:{mesh:campfire(),shadow:.8},
    table:{mesh:table(),shadow:1.2},
    snowman:{mesh:snowman(),shadow:1},
    turbine:{mesh:turbine(),shadow:2},
    blades:{mesh:blades(),shadow:0,motion:1},
    tower:{mesh:tower(),shadow:3.4},
    tractor:{mesh:tractor(),shadow:2.2},
    stump:{mesh:stump(),shadow:.9},
    olive:{mesh:coast.olive(91),low:coast.olive(91,0),shadow:2.4},
    cypress:{mesh:coast.cypress(93),low:coast.cypress(93,5),shadow:1.4},
    umbrella:{mesh:coast.umbrella(95),low:coast.umbrella(95,0),shadow:3.2},
    palm:{mesh:coast.palm(97),low:coast.palm(97,6),shadow:2.2},
    agave:{mesh:coast.agave(99),shadow:.8},
    lavender:{mesh:coast.lavender(101),shadow:.9},
    limestone:{mesh:coast.limestone(103),shadow:1.5},
    stonehouse:{mesh:coast.stonehouse(),shadow:6},
    stonetower:{mesh:coast.stonetower(),shadow:4},
    lighthouse:{mesh:coast.lighthouse(),shadow:4},
    stonewall:{mesh:coast.stonewall(),shadow:1},
    sailboat:{mesh:coast.sailboat(),shadow:0,motion:5},
    searock:{mesh:coast.searock(105),shadow:0},
    salmonsnake:{mesh:coast.salmonsnake(),shadow:0},
    hedge:{mesh:country.hedge(107),shadow:1},
    silo:{mesh:country.silo(),shadow:4.4},
    church:{mesh:country.church(),shadow:9},
    sawmill:{mesh:country.sawmill(),shadow:12},
    boards:{mesh:country.boards(),shadow:3.4}
  };
}
