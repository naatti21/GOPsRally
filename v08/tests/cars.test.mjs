import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createCourse} from "../course.mjs";
import {createRace,stepRace,recoverRace,endRace,bestLap,tapeUntil} from "../race.mjs";
import {encodeReplay,decodeReplay,verifyReplay} from "../replay.mjs";
import {CARS,TYRES,carById} from "../cars.mjs";
import {GROUNDS} from "../ground.mjs";
import {raceButtons} from "./circuit-driver.mjs";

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
  assert(Math.max(...times)/Math.min(...times)<1.06,"no car is far ahead");
});

test("cars' numbers are frozen: listed runs depend on them",()=>{
  const {kettu,...others}=TYRES;
  assert.equal(createHash("sha256").update(JSON.stringify(others)).digest("hex").slice(0,16),"c00d09eef1cddc8a");
});
