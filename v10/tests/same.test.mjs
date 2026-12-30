// 0.10 has new looks, sounds and courses, but a car must feel exactly like it
// did in 0.9: everything that moves it is the same, letter for letter.
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const read=(version,name)=>readFile(new URL(`../../${version}/${name}`,import.meta.url),"utf8");

test("steering, tyres, springs and cars are the ones of 0.9",async()=>{
  for(const name of ["handling","drive","suspension","contact","cars","ground","surface","terrain","spline","noise","solids","bridges"])
    assert.equal(await read("v10",name+".mjs"),await read("v09",name+".mjs"),name);
});

test("times and replays of the changed courses never mix with those of 0.9",async()=>{
  for(const name of ["race","preview","community"])assert(!(await read("v10",name+".mjs")).includes("rally9"),name);
  const version=text=>text.match(/VERSION=(\d+), CAR_VERSION=(\d+)/).slice(1).map(Number);
  const old=version(await read("v09","replay.mjs"));
  for(const number of version(await read("v10","replay.mjs")))assert(!old.includes(number));
});
