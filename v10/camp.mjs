// Campers, tents, parked cars and other things people bring to a rally.
import {createMesh} from "./mesh.mjs";
import {createRandom} from "./noise.mjs";
const WHITE=[.95,.92,.86],DARK=[.09,.10,.12],GLASS=[.13,.19,.26],WOOD=[.52,.37,.24],STEEL=[.62,.64,.68];
const wheels=(m,x,zs,r=.40)=>{for(const s of [-1,1])for(const z of zs)m.paint(DARK,"rubber").box(s*x,r,z,.30,r*2,r*2);};

export function camper(){
  const m=createMesh();
  m.paint(WHITE,"paint").box(0,1.95,-.6,2.35,2.5,5.0).box(0,2.75,2.35,2.3,1.0,1.5,.92);
  m.paint(WHITE,"paint").box(0,1.15,2.75,2.15,1.35,1.7,.92);
  m.paint(GLASS,"glass").box(0,1.85,3.05,2.0,.62,1.0,.72);
  m.paint([1,1,1],"tint").box(0,1.25,-.6,2.40,.34,5.04).box(0,2.95,-.6,2.40,.16,5.04);
  for(const s of [-1,1]){
    m.paint(GLASS,"glass").box(s*1.18,2.2,-1.9,.06,.72,1.3).box(s*1.18,2.2,.6,.06,.72,1.1);
    m.paint([1,.9,.7],"lamp").box(s*.8,1.0,3.62,.34,.24,.08);
  }
  m.paint([1,.72,.34],"lamp").box(1.19,2.2,.6,.06,.58,.94);
  // Awning on the right-hand side with two poles.
  const A=[1.2,2.95,1.2],B=[1.2,2.95,-2.6],C=[3.6,2.45,-2.6],D=[3.6,2.45,1.2];
  m.paint([1,1,1],"tint").quad(A,B,C,D).quad(D,C,B,A);
  m.paint(STEEL).box(3.5,1.22,-2.5,.07,2.45,.07).box(3.5,1.22,1.1,.07,2.45,.07);
  wheels(m,1.05,[-2.0,2.3]);
  return m;
}
export function caravan(){
  const m=createMesh();
  m.paint([.93,.90,.82],"paint").box(0,1.55,0,2.2,1.9,4.3,.93);
  m.paint([1,1,1],"tint").box(0,1.2,0,2.24,.42,4.32);
  for(const s of [-1,1])m.paint(GLASS,"glass").box(s*1.08,1.9,.7,.08,.62,1.3).box(s*1.08,1.9,-1.1,.08,.62,.8);
  m.paint([1,.72,.34],"lamp").box(0,1.9,2.10,1.3,.6,.10);
  m.paint(STEEL).box(0,.55,2.8,.12,.12,1.4);
  wheels(m,1.0,[0],.36);
  return m;
}
export function parked(){
  const m=createMesh();
  m.paint([1,1,1],"tint").box(0,.72,0,1.8,.62,4.2,.95);
  m.paint(GLASS,"glass").box(0,1.25,-.25,1.62,.58,2.1,.80);
  m.paint([1,1,1],"tint").box(0,1.55,-.3,1.34,.07,1.6);
  for(const s of [-1,1]){m.paint([1,.9,.7],"lamp").box(s*.6,.78,2.10,.34,.18,.06);m.paint([.9,.10,.06]).box(s*.62,.82,-2.10,.32,.16,.06);}
  wheels(m,.82,[-1.3,1.3],.33);
  return m;
}
export function dome(){
  const m=createMesh();
  const N=8,ring=(r,y)=>Array.from({length:N},(_,i)=>[Math.cos(i/N*6.2832)*r,y,Math.sin(i/N*6.2832)*r]);
  const a=ring(1.55,0),b=ring(1.25,.75),top=[0,1.35,0];
  for(let i=0;i<N;i++){
    const j=(i+1)%N;
    m.paint(i===2?DARK:[1,1,1],i===2?"matte":"tint").quad(a[j],a[i],b[i],b[j]);
    m.paint(i%2?[1,1,1]:[.86,.86,.86],"tint").tri(b[j],b[i],top);
  }
  return m;
}
export function campfire(){
  const m=createMesh(),r=createRandom(5);
  for(let i=0;i<8;i++){const a=i/8*6.28;m.paint([.38,.37,.38]).box(Math.cos(a)*.62,.12,Math.sin(a)*.62,.26,.24,.26);}
  m.paint([.26,.16,.10]);for(const a of [0,1,2])m.box(Math.cos(a*2.1)*.12,.22,Math.sin(a*2.1)*.12,.85-.2*a,.13,.15);
  m.paint([1,.52,.12],"lamp");
  for(let i=0;i<5;i++){const a=r()*6.28,d=r()*.22,x=Math.cos(a)*d,z=Math.sin(a)*d,h=.7+r()*.5;
    for(let k=0;k<3;k++){const p=k*2.09,q=p+2.09;m.tri([x+Math.cos(q)*.17,.24,z+Math.sin(q)*.17],[x+Math.cos(p)*.17,.24,z+Math.sin(p)*.17],[x,.24+h,z]);}}
  return m;
}
export function table(){
  const m=createMesh();
  m.paint(WOOD).box(0,.78,0,.9,.08,2.0).box(-.8,.46,0,.30,.07,2.0).box(.8,.46,0,.30,.07,2.0);
  for(const z of [-.7,.7])m.box(0,.4,z,1.7,.09,.10).box(-.3,.38,z,.09,.78,.09).box(.3,.38,z,.09,.78,.09);
  m.paint([.90,.26,.16]).box(.1,.94,.3,.34,.26,.34);m.paint([.95,.92,.86]).box(-.15,.90,-.4,.16,.18,.16);
  return m;
}
export function snowman(){
  const m=createMesh(),r=createRandom(3);
  m.paint([.93,.95,.98]);m.blob(0,.62,0,.72,.68,.72,r,.03,.1,1);m.blob(0,1.52,0,.50,.48,.50,r,.03,.1,1);m.blob(0,2.15,0,.33,.33,.33,r,.03,.1,0);
  m.paint([1,.45,.08]).box(0,2.15,.42,.09,.09,.42,.4);
  m.paint(DARK).tube(0,2.40,0,.36,2.46,.36,8,true).tube(0,2.46,0,.23,2.86,.23,8,true);
  m.paint([.85,.16,.12]).box(0,1.86,0,.70,.14,.70);
  return m;
}
export function turbine(){
  const m=createMesh();
  m.paint([.93,.93,.92]).tube(0,-.5,0,.95,30,.50,8).box(0,30.4,.4,1.5,1.5,3.6);
  return m;
}
export function blades(){
  const m=createMesh();
  m.paint([.93,.93,.92]);
  for(let k=0;k<3;k++){
    const a=k*2.0944+.35,c=Math.cos(a),n=Math.sin(a),at=(u,v,z)=>[u*c-v*n,30.4+u*n+v*c,2.4+z];
    const A=at(0,-.55,0),B=at(4,-.95,0),C=at(14.5,-.10,0),D=at(14.5,.12,0),E=at(0,.55,0);
    m.tri(A,B,C).tri(C,B,A).tri(A,C,D).tri(D,C,A).tri(A,D,E).tri(E,D,A);
  }
  return m;
}
export function tower(){
  // Bird-watching tower: four legs, a cabin and a flat roof.
  const m=createMesh();
  m.paint(WOOD);
  for(const x of [-1.6,1.6])for(const z of [-1.6,1.6])m.box(x,4.2,z,.26,8.8,.26);
  for(const y of [2.4,5.2])for(const s of [-1.6,1.6])m.box(0,y,s,3.4,.16,.14).box(s,y,0,.14,.16,3.4);
  m.paint([.45,.31,.21]).box(0,8.3,0,4.3,.22,4.3);
  for(const s of [-1,1])m.box(0,8.95,s*2.0,4.2,.95,.12).box(s*2.0,8.95,0,.12,.95,4.2);
  for(const x of [-1.9,1.9])for(const z of [-1.9,1.9])m.box(x,9.8,z,.16,2.8,.16);
  m.paint([.23,.22,.25]).box(0,11.3,0,5.0,.24,5.0,.8);
  return m;
}
export function tractor(){
  const m=createMesh();
  m.paint([.82,.16,.10],"paint").box(0,1.15,1.1,.95,.85,2.1,.92).box(0,1.0,-.7,1.3,.5,1.5);
  m.paint(GLASS,"glass").box(0,2.0,-.6,1.35,1.2,1.4,.86);m.paint([.90,.88,.82]).box(0,2.68,-.6,1.5,.12,1.6);
  for(const s of [-1,1]){m.paint(DARK,"rubber").box(s*.95,.85,-.9,.48,1.7,1.7).box(s*.75,.48,1.6,.34,.95,.95);m.paint([.95,.78,.24]).box(s*1.2,.85,-.9,.04,.7,.7);}
  m.paint(DARK).box(.35,1.95,1.2,.10,.9,.10);
  return m;
}
