// 0.10 is a new look, new sounds and two new courses. On the four courses of
// 0.9 every car drives to the same tick as before.
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {CARS} from "../cars.mjs";

const read=(version,name)=>readFile(new URL(`../../${version}/${name}`,import.meta.url),"utf8");

test("what the simulation is made of is the same as in 0.9",async()=>{
  for(const name of ["handling","drive","suspension","contact","cars","ground","surface","terrain","widths","spline","noise","solids","scenery","bridges","race","replay","land","course",
    "circuit","rain","frost","salmon","coast","camp"])
    assert.equal(await read("v10",name+".mjs"),await read("v09",name+".mjs"),name);
});

test("the same buttons give the same lap in 0.9 and 0.10",async()=>{
  const laps=async(version,id,car)=>{
    const [{createCourse},{createRace,stepRace},{raceButtons}]=await Promise.all(["course","race","tests/circuit-driver"].map(name=>import(`../../${version}/${name}.mjs`)));
    const {surface}=createCourse(id),race=createRace(surface,null,car);
    while(!race.laps.length)stepRace(surface,race,raceButtons(surface,race.drive.state));
    const {x,y,z}=race.drive.state;
    return [race.laps[0],race.tick,x,y,z];
  };
  for(const [i,id] of ["ridge","rain","frost","salmon"].entries())
    assert.deepEqual(await laps("v10",id,CARS[i].id),await laps("v09",id,CARS[i].id),id);
});
