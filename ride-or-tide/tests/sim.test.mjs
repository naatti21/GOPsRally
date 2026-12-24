import test from "node:test";
import assert from "node:assert/strict";
import {SPOTS,createRun,createBot,RUN_TIME} from "../src/sim.mjs";
import {surface,frame,faceAt} from "../src/wave.mjs";
const DT=1/120;
function play(spot,seed,control,limit=RUN_TIME+12){
  const s=createRun(SPOTS[spot],seed),log=[];let t=0;
  while(!s.over&&t<limit){s.step(DT,control(s,t));log.push(...s.events.splice(0));t+=DT;
    for(const k of ["d","p","y","z","V","h","score"])assert.ok(Number.isFinite(s[k]),k);}
  return {s,log};
}
test("the sheet is continuous and the frame points out of the water",()=>{
  const a={},b={};
  for(let d=-20;d<70;d+=1.7)for(let p=3;p<8;p+=.23)for(const k of [0,.5,1]){
    surface(d,p,5,k,a);surface(d+.05,p,5,k,b);assert.ok(Math.hypot(a.z-b.z,a.y-b.y)<.12);
    frame(d,p,5,k,a);assert.ok(Math.abs(Math.hypot(a.nx,a.ny,a.nz)-1)<1e-6);if(p<4)assert.ok(a.ny>.8);
  }
  for(let z=-1;z<6;z+=.5){faceAt(25,z,5,.4,a);surface(25,a.p,5,.4,b);assert.ok(Math.abs(b.z-z)<.05);}
});
test("the bot finishes a heat on every spot with tricks, air and tubes",()=>{
  SPOTS.forEach((spot,i)=>{for(const seed of [1,2,3]){
    const {s,log}=play(i,seed,createBot(seed));
    const n=t=>log.filter(e=>e.type===t).length;
    console.log(spot.id,seed,"score",s.score,"air",n("launch"),"land",n("land"),"wipe",n("wipe"),"tube",s.best.tube.toFixed(1),"glide",s.best.glide.toFixed(1),"maxair",s.best.air.toFixed(2),"spin",s.best.spin,"pier",s.best.pier,"shells",s.best.shells,log.filter(e=>e.type==="wipe").map(e=>e.why).join("|"));
    assert.ok(s.over);assert.ok(s.score>1000);assert.ok(n("launch")>=3);
  }});
});
test("the same seed and thumbs repeat a run exactly",()=>{
  assert.equal(play(1,7,createBot(7)).s.score,play(1,7,createBot(7)).s.score);
});
test("hands off the controls never soft-locks",()=>{SPOTS.forEach((_,i)=>assert.ok(play(i,4,()=>({})).s.over));});
test("holding any one button never soft-locks",()=>{for(const b of ["left","right","act"])assert.ok(play(0,4,()=>({[b]:true})).s.over);});
test("a tap in the air flips, a hold opens the wings, a hold from the water does not flip",()=>{
  const fly=held=>{const s=createRun(SPOTS[0],2),bot=createBot(2);while(s.mode!=="air")s.step(DT,bot(s));const at=s.t;let flip=false,wing=0;
    while(s.mode==="air"){s.step(DT,{act:held(s.t-at)});wing=Math.max(wing,s.wing);flip||=s.flip>0;}return {flip,wing,air:s.t-at};};
  const tap=fly(t=>t>.2&&t<.3),wings=fly(t=>t>.3&&t<3),none=fly(()=>false);
  assert.ok(tap.flip&&tap.wing<.05);assert.ok(!wings.flip&&wings.wing>.9&&wings.air>none.air+.3);
  const s=createRun(SPOTS[0],2),bot=createBot(2);while(s.p<7||s.h<.5)s.step(DT,bot(s));while(s.mode!=="air")s.step(DT,{left:true,act:true});
  for(let i=0;i<8;i++)s.step(DT,{act:true});s.step(DT,{});assert.equal(s.flipT,0);
});
test("a wipeout keeps the points but loses the multiplier and banked on the water",()=>{
  const s=createRun(SPOTS[0],1);s.base=500;s.mult=3;s.comboT=.005;s.step(DT,{});assert.equal(s.score,1500);
  s.base=500;s.mult=3;s.comboT=3;s.d=-9;s.p=5;s.step(DT,{});assert.equal(s.mode,"wipe");assert.equal(s.mult,0);assert.ok(Math.abs(s.score-2000)<20);
});
