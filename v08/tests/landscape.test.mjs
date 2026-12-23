import assert from "node:assert/strict";
import test from "node:test";
import {TRACKS,courseTrack} from "../tracks.mjs";
import {THEMES} from "../themes.mjs";
import {createSurface,ROAD_HALF} from "../surface.mjs";
import {createLand,HALF,CENTER} from "../land.mjs";
import {dressCourse} from "../scenery.mjs";
import {buildProps} from "../props.mjs";
import {createRace,stepRace} from "../race.mjs";
import {createViews} from "../views.mjs";
import {raceButtons} from "./circuit-driver.mjs";

const props=buildProps();
const scenes=TRACKS.flatMap(({id})=>[false,true].map(reverse=>{
  const surface=createSurface(courseTrack(id,reverse)),land=createLand(surface,THEMES[id]);
  return {id,reverse,surface,land,lists:dressCourse(surface,land).lists};
}));

test("drawn ground equals the physics surface wherever the road is driven",()=>{
  for(const {surface,land} of scenes)for(let s=0;s<surface.lap;s+=3)for(const lat of [-ROAD_HALF,0,ROAD_HALF]){
    const p=surface.sampleRoad(s,lat);
    assert.equal(land.relief(p.x,p.z),0);
  }
});

test("the whole course fits inside the drawn land",()=>{
  for(const {surface} of scenes)for(const row of surface.rows)
    assert(Math.abs(row.x-CENTER.x)<HALF-120&&Math.abs(row.z-CENTER.z)<HALF-120);
});

test("no scenery on the road or in the water; only the start arch spans the road",()=>{
  for(const {id,land,lists} of scenes)for(const [name,items] of Object.entries(lists)){
    assert(props[name]?.mesh.verts.length>0,name);
    for(const o of items){
      assert([o.x,o.y,o.z,o.scale].every(Number.isFinite),name);
      if(name==="arch"||name==="pebbles")continue;
      const d=land.distance(o.x,o.z);
      assert(d>ROAD_HALF+.6,`${id} ${name} ${d.toFixed(1)} m from the centre line`);
      if(["barn","villa","cottage","shed","logs","van"].includes(name))
        // Gravel Ridge has a boat shed on the shore.
        assert(d>13&&(id==="ridge"||land.lakeAt(o.x,o.z)<-3),`${id} ${name} at ${o.x.toFixed()},${o.z.toFixed()}: ${d.toFixed(1)} m`);
    }
  }
});

test("scenery is deterministic, and buildings stand in the same place both ways",()=>{
  for(const {surface,land,lists} of scenes.slice(0,1))assert.deepEqual(dressCourse(surface,land).lists,lists);
  for(let i=0;i<scenes.length;i+=2)for(const name of ["barn","villa","cottage"]){
    const [a,b]=[scenes[i],scenes[i+1]].map(({lists})=>lists[name]??[]);
    assert.equal(a.length,b.length);
    a.forEach((o,k)=>assert(Math.hypot(o.x-b[k].x,o.z-b[k].z)<.01,name));
  }
});

test("the camera reads the drive but never changes it",()=>{
  const {surface}=scenes[2];
  const run=watch=>{
    const race=createRace(surface,null,true),views=createViews(),ground={car:0,eye:()=>0};
    for(let i=0;i<1500;i++){
      stepRace(surface,race,raceButtons(surface,race.drive.state));
      if(!watch)continue;
      views.step(race.drive.state,1/120,0);
      views.chase(race.drive.state,race.drive.body.y,ground,.46);
      assert(views.view.matrix.every(Number.isFinite));
    }
    return JSON.stringify([race.drive.state,race.drive.body,race.drive.camera]);
  };
  assert.equal(run(true),run(false));
});
