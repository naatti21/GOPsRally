import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {circuit} from "../circuit.mjs";
import {createSurface,ROAD_HALF} from "../surface.mjs";
import {createLand} from "../land.mjs";
import {dressCourse} from "../scenery.mjs";
import {buildProps} from "../props.mjs";
import {createRace,stepRace} from "../race.mjs";
import {createViews} from "../views.mjs";
import {raceButtons} from "./circuit-driver.mjs";

const surface=createSurface(circuit), land=createLand(surface), {lists}=dressCourse(surface,land);

test("simulation files are byte for byte the ones from 0.6",async()=>{
  const digest=async url=>createHash("sha256").update(await readFile(new URL(url,import.meta.url))).digest("hex");
  for(const name of ["circuit","contact","drive","turnpp","surface","replay"])
    assert.equal(await digest(`../${name}.mjs`),await digest(`../../v06/${name}.mjs`),name);
});

test("drawn ground equals the physics surface on the road and shoulder",()=>{
  for(let s=0;s<surface.lap;s+=3)for(const lat of [-12,-ROAD_HALF,0,ROAD_HALF,12]){
    const p=surface.sampleRoad(s,lat);
    assert.equal(land.relief(p.x,p.z),0);
  }
});

test("no scenery on the road; only the start arch spans it",()=>{
  for(const [name,items] of Object.entries(lists)){
    if(name==="arch"||name==="pebbles")continue;
    for(const o of items){
      const d=land.distance(o.x,o.z);
      assert(d>ROAD_HALF+.6,`${name} ${d.toFixed(1)} m from the centre line`);
      assert([o.x,o.y,o.z,o.scale].every(Number.isFinite),name);
    }
  }
});

test("trees south of the road never cover it in the fixed camera",()=>{
  // The camera sees height h shift 1.07 h north. Trees near the road must stay clear of the driving line.
  const tall={spruceTall:10.5,spruceWide:7.4,pine:9.5,birchGold:8.4,birchGreen:8.4,rowan:8.4};
  for(const [name,h] of Object.entries(tall))for(const o of lists[name]){
    if(land.distance(o.x,o.z)>34)continue;
    for(let t=0;t<=h*o.scale*1.07;t+=1)assert(land.distance(o.x,o.z+t)>ROAD_HALF,name);
  }
});

test("scenery is deterministic and every placed prop has a model",()=>{
  const again=dressCourse(surface,land).lists,props=buildProps();
  assert.deepEqual(again,lists);
  for(const name of Object.keys(lists))assert(props[name]?.mesh.verts.length>0,name);
});

test("cameras read the drive but never change it",()=>{
  const run=watch=>{
    const race=createRace(surface,null,true),views=createViews(),ground={car:0,eye:()=>0};
    for(let i=0;i<1500;i++){
      stepRace(surface,race,raceButtons(surface,race.drive.state));
      if(!watch)continue;
      views.step(race.drive.state,1/120,0);
      views.chase(race.drive.state,race.drive.body.y,ground,.46);
      assert(views.view.matrix.every(Number.isFinite));
      views.classic(race.drive.state,race.drive.camera,.46);
    }
    return JSON.stringify([race.drive.state,race.drive.body,race.drive.camera]);
  };
  assert.equal(run(true),run(false));
});
