import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {circuit} from "../circuit.mjs";
import {createSurface} from "../surface.mjs";
import {createDrive,stepDrive} from "../drive.mjs";
import {createDrive as oldCreate,stepDrive as oldStep} from "../../v07/drive.mjs";
import {createRace,stepRace} from "../race.mjs";
import {encodeReplay,decodeReplay,verifyReplay} from "../replay.mjs";
import {TYRES,stepTyres,slipCurve} from "../tyres.mjs";
import {createContact} from "../contact.mjs";
import {cars,driver,repeatability} from "./compare.mjs";

const surface=createSurface(circuit),DT=1/120;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const slip=s=>wrap(Math.atan2(s.vx,s.vz)-s.theta);
const side=s=>s.vx*Math.cos(s.theta)-s.vz*Math.sin(s.theta);
const go=(start,seconds,input,watch)=>{
  const drive=createDrive(surface,start);
  for(let i=0;i<seconds*120;i++){stepDrive(surface,drive,input(i*DT,drive),DT,true,false,true);watch?.(drive,i*DT);}
  return drive;
};
// One tyre step with chosen wheel loads, on flat gravel unless told otherwise.
function push(loads,{input={},press=null,vx=0,vz=30,material=["road","road","road","road"],yawRate=0,steps=30}={}){
  const state={x:0,z:0,theta:0,vx,vz,speed:Math.hypot(vx,vz),steer:0,yawRate,traction:1,sideAccel:0};
  const body=createContact({sample:(x,z,o={})=>Object.assign(o,{y:0,gx:0,gz:0,material:"road"})},state);
  if(press!==null)body.wheels.forEach(w=>{w.press=press;});
  // Hold the motion so only the force is measured.
  for(let i=0;i<steps;i++){
    body.wheels.forEach((w,k)=>{w.load=loads[k]*2280.825;w.material=material[k];w.gx=w.gz=0;});
    Object.assign(state,{theta:0,vx,vz,yawRate});
    stepTyres(state,input,DT,body);
  }
  return {long:body.pushLong,side:body.pushSide,spin:state.yawRate-yawRate,use:body.wheels.map(w=>w.use)};
}

test("track, Contact mode and its coefficients are still 0.7",async()=>{
  const digest=async url=>createHash("sha256").update(await readFile(new URL(url,import.meta.url))).digest("hex");
  for(const name of ["circuit","surface","turnpp"])
    assert.equal(await digest(`../${name}.mjs`),await digest(`../../v07/${name}.mjs`),name);
  const a=createDrive(surface,{s:30}),b=oldCreate(surface,{s:30});
  for(let i=0;i<6000;i++){
    const input=driver(surface,a.state,20)??{};
    stepDrive(surface,a,input,DT,true,false,false);oldStep(surface,b,input,DT,true,false,false);
    assert.deepEqual(a.state,b.state);
    assert.equal(a.body.y,b.body.y);assert.equal(a.body.pitch,b.body.pitch);assert.equal(a.body.roll,b.body.roll);
  }
});

test("grip follows the load of each wheel and an unloaded wheel gives none",()=>{
  const even=push([1,1,1,1],{vx:4}),light=push([.5,.5,.5,.5],{vx:4}),heavy=push([2,2,2,2],{vx:4});
  assert(even.side<0,"force opposes the slide");
  assert(Math.abs(light.side)<Math.abs(even.side)&&Math.abs(heavy.side)>Math.abs(even.side));
  assert(Math.abs(heavy.side)<2*Math.abs(even.side),"grip grows slower than load");
  assert(Math.abs(push([.2,1.8,.2,1.8],{vx:4}).side)<Math.abs(even.side),"uneven load costs grip");
  const none=push([0,0,0,0],{vx:4,press:0});
  assert.deepEqual([none.long,none.side],[0,0]);
  assert(Math.abs(none.spin)<.02,"only the air flow turns it");
  // Weight on the nose swings the car into the slide, weight on the tail holds it straight.
  assert(push([.5,.5,1.5,1.5],{vx:4}).spin<push([1.5,1.5,.5,.5],{vx:4}).spin);
});

test("braking and cornering share one tyre",()=>{
  const turn=push([1,1,1,1],{input:{right:true}}),brake=push([1,1,1,1],{input:{brake:true}}),both=push([1,1,1,1],{input:{right:true,brake:true}});
  assert(turn.side>0&&both.side<turn.side*.95);
  assert(Math.abs(both.long)<=Math.abs(brake.long)+1e-9);
  assert(both.side>turn.side*.4,"still steers under braking");
  for(const u of both.use)assert(u<=1);
});

test("slip curve is smooth, odd, best at the chosen angle and never reaches zero in a slide",()=>{
  assert.equal(slipCurve(0),0);
  assert.equal(slipCurve(TYRES.peak),1);
  assert.equal(slipCurve(-.1),-slipCurve(.1));
  assert(slipCurve(1.5)>=TYRES.slide&&slipCurve(1.5)<1);
  for(let a=0;a<1.5;a+=.001)assert(Math.abs(slipCurve(a+.001)-slipCurve(a))<.02);
});

test("grass under two wheels pulls towards it and slows less than under four",()=>{
  const two=push([1,1,1,1],{material:["road","grass","road","grass"]}),four=push([1,1,1,1],{material:["grass","grass","grass","grass"]}),none=push([1,1,1,1]);
  assert(two.spin>0&&Math.abs(none.spin)<1e-9&&Math.abs(four.spin)<1e-9);
  assert(none.long>two.long&&two.long>four.long);
});

test("braking in a held corner turns the nose in without spinning the car",()=>{
  let most=0;
  const drive=go({s:80,speed:42},1.3,t=>({right:true,brake:t>.5}),d=>most=Math.max(most,Math.abs(slip(d.state))));
  assert(most<.7,`slip ${most}`);
  assert(drive.state.speed<25);
  assert(drive.body.pushLong<-15);
});

test("grip fades over a small hop, is gone in a real jump and builds up after landing",()=>{
  const hop=push([0,0,0,0],{vx:4,press:1,steps:4}),jump=push([0,0,0,0],{vx:4,press:1,steps:60});
  assert(Math.abs(hop.side)>8,"a 33 ms hop keeps some steering");
  assert(jump.long===0&&jump.side===0,`${jump.long} ${jump.side}`);
  let down=0,previous=false;
  go({s:circuit.crest-70,speed:52},4,()=>({}),d=>{
    const air=d.body.contacts===0&&d.body.airTime>.4;
    if(d.body.contacts>0&&previous){down++;assert(d.body.wheels.every(w=>w.press<TYRES.loadCap*.6),"no full grip in the first step");previous=false;}
    if(air)previous=true;
  });
  assert(down>0);
});

test("a button points the nose in flight but never swings the car round",()=>{
  let most=0,yaw=0;
  go({s:circuit.crest-70,speed:52},2.6,(t,d)=>({right:d.body.airborne}),d=>{
    if(d.body.airTime>.5){most=Math.max(most,Math.abs(slip(d.state)));yaw=Math.max(yaw,d.state.yawRate);}
  });
  assert(yaw>.15,`turns ${yaw}`);assert(most<TYRES.airReach+.1,`slip ${most}`);
});

test("steering never goes dead or jerks while a button is held on the ground",()=>{
  // Regression for the first phone test (2026-12-23): short load dips and brake taps cut the side grip at once.
  for(const seed of [101,102,103]){
    const race=createRace(surface,null,true),queue=[];
    let noise=seed*7919+1,now={},held=0,last=0,old=0,jerks=0,dead=0,longest=0;
    const random=()=>(noise=(noise*48271)%2147483647)/2147483647-.5;
    for(let t=0;t<120*100;t++){
      const {state,body}=race.drive;
      if(t%10===0){
        queue.push(driver(surface,{...state,theta:state.theta+random()*.09,speed:state.speed*(1+random()*.12)},20,14)??{});
        if(queue.length>2)now=queue.shift();
      }
      const dir=Number(!!now.right)-Number(!!now.left),path=Math.atan2(state.vx,state.vz);
      held=dir&&dir===last?held+1:0;last=dir;
      stepRace(surface,race,now);
      if(held>24&&state.speed>8&&body.contacts){
        if(Math.abs(state.sideAccel-old)>5)jerks++;
        dead=wrap(Math.atan2(state.vx,state.vz)-path)*120*dir<.05?dead+1:0;longest=Math.max(longest,dead);
      }else dead=0;
      old=state.sideAccel;
    }
    assert(jerks<20,`${jerks} jerks`);
    assert(longest*DT<.1,`no turn for ${longest*DT} s`);
  }
});

test("standing still, reversing, grass starts and sideways slides stay finite and calm",()=>{
  let jitter=0;
  const back=go({s:80,speed:20},4,()=>({brake:true}),(d,t)=>{if(t>3)jitter=Math.max(jitter,Math.abs(side(d.state)));});
  const fx=Math.sin(back.state.theta),fz=Math.cos(back.state.theta),speed=back.state.vx*fx+back.state.vz*fz;
  assert(speed<-5&&speed>-8,`reverse ${speed}`);assert(jitter<.3);
  // The buttons point the nose the same way in reverse, as in 0.7.
  const nose=go({s:80},2.5,()=>({brake:true,right:true}));
  assert(nose.state.yawRate>.1);
  assert(go({s:80,lateral:20},3,()=>({})).state.speed>6,"drives off the grass by itself");
  for(const v of [6,20,45]){
    const spun=createDrive(surface,{s:80,speed:v});
    spun.state.theta+=Math.PI/2;
    for(let i=0;i<360;i++)stepDrive(surface,spun,{},DT,true,false,true);
    assert(Object.values(spun.state).every(n=>typeof n!=="number"||Number.isFinite(n)));
    assert(Math.abs(slip(spun.state))<.3,"straightens out by itself");
  }
});

test("five laps repeat: same inputs give the same run and flying laps stay close",async()=>{
  const run=()=>{
    const race=createRace(surface,null,true);
    for(let i=0;i<40000&&!race.finished;i++)stepRace(surface,race,driver(surface,race.drive.state,20));
    return race;
  };
  const a=run(),b=run();
  assert.equal(a.laps.length,5);
  assert.deepEqual(a.lapCounts,b.lapCounts);assert.deepEqual(a.drive.state,b.drive.state);
  const flying=a.laps.slice(1);
  assert(Math.max(...flying)-Math.min(...flying)<.25);
  const ticks=Math.min(...a.lapCounts),code=await encodeReplay({tyres:true,name:"T",bestTicks:ticks,tape:a.tape});
  assert.equal(verifyReplay(surface,await decodeReplay(code)).ok,true);
});

test("a driver with a slow thumb repeats laps without spins and more evenly than in Contact",()=>{
  const tyres=repeatability(cars.TYRES,16,3,101),contact=repeatability(cars["0.7 CONTACT"],16,3,101);
  assert.equal(tyres.lostRuns,0);
  assert(tyres.spinSeconds<1);
  assert(tyres.spread<contact.spread&&tyres.meanLap<contact.meanLap);
});
