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
  assert(slides.susi>slides.kettu*1.15);
  assert(slides.karhu<slides.kettu);
});

test("cars' numbers are frozen: listed runs depend on them",()=>{
  const {kettu,...grounds}=TYRES,others=[grounds,CARS.slice(1).map(car=>Object.keys(STOCK).map(key=>car[key]))];
  assert.equal(createHash("sha256").update(JSON.stringify(others)).digest("hex").slice(0,16),"35c00c5e129cfa38");
});

test("ILVES and KARHU each have a course of their own, driven hard",()=>{
  for(const [id,winner] of [["lynx","ilves"],["bear","karhu"]]){
    const {surface}=createCourse(id,false),laps=CARS.map(({id:car})=>[car,hardLap(surface,car,[30,36,42,49,57],[16,26,38])]).sort((a,b)=>a[1]-b[1]);
    console.log(id,laps.map(([car,time])=>`${car} ${time.toFixed(2)}`).join("  "));
    assert.equal(laps[0][0],winner);
    assert(laps[1][1]/laps[0][1]>1.015,"a clear lead");
    assert(laps[3][1]/laps[0][1]<1.14,"nobody is hopeless");
  }
});

test("every car has an engine sound of its own",()=>{
  assert.deepEqual(Object.keys(ENGINES).sort(),CARS.map(({id})=>id).sort());
});
