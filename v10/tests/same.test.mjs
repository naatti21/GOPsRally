// 0.10 gives SUSI, ILVES and KARHU characters of their own and makes mud something to
// drive in. KETTU is the yardstick: outside mud it moves exactly as it did in 0.9.
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import * as now from "../handling.mjs";
import * as then from "../../v09/handling.mjs";
import {GROUNDS} from "../ground.mjs";
import {GROUNDS as OLD} from "../../v09/ground.mjs";

const read=(version,name)=>readFile(new URL(`../../${version}/${name}`,import.meta.url),"utf8");

test("contact, roads and terrain are the ones of 0.9",async()=>{
  for(const name of ["contact","surface","terrain","spline","noise","solids","bridges"])
    assert.equal(await read("v10",name+".mjs"),await read("v09",name+".mjs"),name);
});

test("KETTU drives as in 0.9 on everything but mud",()=>{
  for(const [kind,tyre] of Object.entries(OLD))if(kind!=="mud"){
    assert.deepEqual(GROUNDS[kind],tyre,kind);
    for(const onRoad of [true,false]){
      const start=()=>({x:0,z:0,theta:0,vx:0,vz:20,speed:20,steer:0,yawRate:0,traction:1,sideAccel:0}),a=start(),b=start();
      const road={onRoad,grade:.03,bank:.02,curve:.01,theta:0,tyre};
      for(let i=0;i<1200;i++){
        const input={left:i%170<40,right:i%130>90,brake:i%210>180};
        now.stepHandling(a,input,1/120,road);then.stepHandling(b,input,1/120,road);
      }
      for(const key of Object.keys(b))assert.equal(a[key],b[key],kind+" "+key);
    }
  }
});

test("times and replays of the changed courses never mix with those of 0.9",async()=>{
  for(const name of ["race","preview","community"])assert(!(await read("v10",name+".mjs")).includes("rally9"),name);
  const version=text=>text.match(/VERSION=(\d+), CAR_VERSION=(\d+)/).slice(1).map(Number);
  const old=version(await read("v09","replay.mjs"));
  for(const number of version(await read("v10","replay.mjs")))assert(!old.includes(number));
});
