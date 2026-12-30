import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createCourse} from "../course.mjs";
import {createRace,stepRace,recoverRace,endRace,bestLap,tapeUntil} from "../race.mjs";
import {encodeReplay,decodeReplay,verifyReplay} from "../replay.mjs";
import {CARS,TYRES,carById} from "../cars.mjs";
import {GROUNDS} from "../ground.mjs";
import {STOCK,stepHandling} from "../handling.mjs";
import {raceButtons} from "./circuit-driver.mjs";
import {hardLap} from "./hard-driver.mjs";
import {ENGINES} from "../engine.mjs";

const {surface}=createCourse("frost",false);
function drive(car,recover=false){
  const race=createRace(surface,null,car);
  while(!race.laps.length){
    if(recover&&race.tick===2400)recoverRace(surface,race);
    stepRace(surface,race,raceButtons(surface,race.drive.state));
  }
  endRace(race);
  const best=bestLap(race);
  return {race,run:{course:"frost",reverse:false,car,name:"Test",bestTicks:best.ticks,tape:tapeUntil(race.tape,best.end)}};
}

test("KETTU drives on the released numbers themselves",()=>{
  assert.equal(TYRES.kettu,GROUNDS);
  assert.equal(createRace(surface).car,"kettu");
  assert.equal(carById("nobody").id,"kettu");
  for(const key of Object.keys(STOCK))assert.equal(CARS[0][key],STOCK[key]);
  // This lap keeps the numbers of a released car from drifting unnoticed.
  assert.equal(drive("kettu").run.bestTicks,10424);
});

test("every car's replay names it and drives to the same time",async()=>{
  const times=new Set();
  for(const {id,number} of CARS){
    const {run}=drive(id,true),replay=await decodeReplay(await encodeReplay(run));
    assert.equal(replay.car,id);
    assert.equal(verifyReplay(surface,replay).ok,true,id);
    times.add(run.bestTicks);
    // The same buttons in another car are another lap.
    const other=CARS[(number+1)%CARS.length].id;
    assert.equal(verifyReplay(surface,{...replay,car:other}).ok,false,other);
  }
  assert.equal(times.size,CARS.length);
  assert(Math.max(...times)/Math.min(...times)<1.2,"no car is hopeless");
});

test("SUSI steps out under power, and every car straightens again",()=>{
  const slides={};
  for(const {id} of CARS){
    const {drive:{state}}=createRace(surface,null,id),road={onRoad:true,grade:0,bank:0,curve:0,theta:0,tyre:TYRES[id].gravel};
    Object.assign(state,{theta:0,vx:0,vz:30,speed:30});
    const slip=()=>Math.abs(Math.sin(Math.atan2(state.vx,state.vz)-state.theta));
    let most=0;
    for(let i=0;i<80;i++){stepHandling(state,{right:true},1/120,road,1,carById(id));most=Math.max(most,slip());}
    for(let i=0;i<240;i++)stepHandling(state,{},1/120,road,1,carById(id));
    assert(slip()<.05,id);
    slides[id]=most;
  }
  assert(slides.susi>slides.kettu*1.1);
  assert(slides.karhu<slides.kettu);
});

test("cars' numbers are frozen: listed runs depend on them",()=>{
  const {kettu,...grounds}=TYRES,others=[grounds,CARS.slice(1).map(car=>Object.keys(STOCK).map(key=>car[key]))];
  assert.equal(createHash("sha256").update(JSON.stringify(others)).digest("hex").slice(0,16),"8186d58928d83578");
});

// One second in one car on one ground; press says which buttons are down.
function second(id,kind,press,speed=28,onRoad=true){
  const spec=carById(id),state={x:0,z:0,theta:0,vx:0,vz:speed,speed,steer:0,yawRate:0,traction:1,sideAccel:0,flick:0};
  let quick=null;
  for(let i=0;i<120;i++){
    stepHandling(state,press(i),1/120,{onRoad,grade:0,bank:0,curve:0,theta:0,tyre:TYRES[id][kind]},1,spec);
    if(quick===null&&state.yawRate>1.3)quick=i/120;
  }
  return {turned:Math.atan2(state.vx,state.vz),speed:state.speed,quick};
}
const turn=()=>({right:true}), tap=i=>({right:true,brake:i<24}), straight=()=>({});

test("each car has a trick of its own",()=>{
  // SUSI, rear drive: a slide on the throttle keeps its speed.
  assert(second("susi","gravel",turn).speed>second("kettu","gravel",turn).speed*1.1);
  // ILVES, light front drive: a tap on the brake throws it into the bend.
  assert(second("ilves","gravel",tap).turned>second("kettu","gravel",tap).turned*1.1);
  // KARHU, heavy: the nose answers late, but grass and bog hardly slow it.
  assert(second("karhu","gravel",turn).quick>second("kettu","gravel",turn).quick+.06);
  for(const [kind,onRoad] of [["bog",true],["gravel",false]])
    assert(second("karhu",kind,straight,28,onRoad).speed>second("kettu",kind,straight,28,onRoad).speed+2.5,kind);
});

test("mud has a way through for every car",()=>{
  // SUSI digs through it sliding, ILVES planes over it at speed.
  const lost=(id,speed,press)=>second(id,"gravel",press,speed).speed-second(id,"mud",press,speed).speed;
  assert(lost("ilves",32,straight)<lost("kettu",32,straight)*.8);
  assert(lost("ilves",14,straight)>lost("kettu",14,straight));
  assert(lost("susi",28,turn)<lost("kettu",28,turn));
});

test("driven hard, ILVES and KARHU win at home and no car is hopeless anywhere",()=>{
  for(const [id,winner] of [["lynx","ilves"],["bear","karhu"],["rain",null],["salmon",null]]){
    const {surface}=createCourse(id,false),laps=CARS.map(({id:car})=>[car,hardLap(surface,car,[30,36,42,49,57],[16,26,38])]).sort((a,b)=>a[1]-b[1]);
    console.log(id,laps.map(([car,time])=>`${car} ${time.toFixed(2)}`).join("  "));
    if(winner)assert.equal(laps[0][0],winner);
    assert(laps[3][1]/laps[0][1]<1.065,"nobody is hopeless");
  }
});

test("every car has an engine sound of its own",()=>{
  assert.deepEqual(Object.keys(ENGINES).sort(),CARS.map(({id})=>id).sort());
});
