import test from "node:test";
import assert from "node:assert/strict";
import {createLocal} from "./local.mjs";
import {encodeReplay} from "../../../v07/replay.mjs";
import {drive,pack,drive08,pack08} from "./drive.mjs";

function setup(vars){
  const {db,handle}=createLocal(vars);
  let caller=0;
  const call=async(path,{method="GET",body,headers={},ip=String(caller++)}={})=>{
    const response=await handle(new Request("https://board.test"+path,{method,body,headers:{"cf-connecting-ip":ip,...headers}}));
    return {status:response.status,headers:response.headers,body:response.status===204?null:await response.json()};
  };
  return {db,call,send:(body,options)=>call("/run",{method:"POST",body,...options})};
}
const slow=drive({maxSpeed:30}), fast=drive({laps:2}), contact=drive({classic:false});

test("runs from many drivers land on one list, one best time each",async()=>{
  const {call,send}=setup();
  const first=await send(await pack(slow,"Teemu"));
  assert.equal(first.status,200);
  assert.deepEqual([first.body.rank,first.body.drivers,first.body.improved,first.body.ticks],[1,1,true,slow.bestTicks]);
  const rival=await send(await pack(fast,"Mika"));
  assert.deepEqual([rival.body.rank,rival.body.drivers],[1,2]);
  // Same driver, other phone, different capitals: the time improves in place and the link stays.
  const better=await send(await pack(fast,"TEEMU"));
  assert.deepEqual([better.body.id,better.body.rank,better.body.improved],[first.body.id,2,true]);
  const worse=await send(await pack(slow,"Teemu"));
  assert.deepEqual([worse.body.improved,worse.body.ticks],[false,fast.bestTicks]);
  const {body}=await call("/board?mode=turnpp");
  assert.deepEqual(body.runs.map(run=>run.name),["Mika","TEEMU"]);
  assert.equal(body.runs[0].code,undefined);
  assert.equal((await send(await pack(contact,"Teemu"))).body.rank,1);
  assert.equal((await call("/board?mode=contact")).body.drivers,1);
  const run=(await call("/run/"+first.body.id)).body;
  assert.equal(run.mode,"turnpp");assert.match(run.code,/^z/);assert.equal(run.rank,2);
});

test("the list shows twenty, and a driver below it still learns the rank",async()=>{
  const {db,call,send}=setup();
  const add=db.prepare("INSERT INTO runs VALUES (?,?,?,?,?,?,?)");
  for(let i=0;i<24;i++)add.run("A"+i,"turnpp","D"+i,"d"+i,1000+i,i,"z");
  const mine=(await send(await pack(slow,"Last"))).body;
  assert.deepEqual([mine.rank,mine.drivers],[25,25]);
  assert.equal((await call("/board?mode=turnpp")).body.runs.length,20);
});

test("a full list drops its slowest driver and never hands out a link to a run it did not keep",async()=>{
  const {db,call,send}=setup();
  const add=db.prepare("INSERT INTO runs VALUES (?,?,?,?,?,?,?)");
  for(let i=0;i<500;i++)add.run("F"+i,"turnpp","D"+i,"d"+i,fast.bestTicks-1+(i===499?2:0),i,"z");
  const late=await send(await pack(slow,"Late"));
  assert.equal(late.status,200);
  assert.deepEqual([late.body.improved,late.body.full,late.body.id],[false,500,undefined]);
  const kept=(await send(await pack(fast,"Quick"))).body;
  assert.deepEqual([kept.rank,kept.improved],[500,true]);
  assert.equal((await call("/run/"+kept.id)).status,200);
  assert.equal((await call("/board?mode=turnpp")).body.drivers,500);
});

test("made-up times, nameless and broken runs are refused",async()=>{
  const {call,send}=setup();
  const lie=await send(await pack({...slow,bestTicks:slow.bestTicks-600},"Liar"));
  assert.equal(lie.status,422);assert.match(lie.body.error,/does not match/);
  assert.equal((await send(await pack({...slow,classic:false},"Swap"))).status,422);
  assert.equal((await send(await encodeReplay({...slow,name:""}))).status,422);
  assert.equal((await send("hello")).status,422);
  assert.equal((await send((await pack(slow,"Cut")).slice(0,-20))).status,422);
  assert.equal((await send("x".repeat(400000),{headers:{"content-length":"400000"}})).status,413);
  assert.equal((await call("/board?mode=turnpp")).body.drivers,0);
  // A last-digit difference between browsers is fine; the time measured here counts.
  const near=await send(await pack({...slow,bestTicks:slow.bestTicks-1},"Near"));
  assert.equal(near.body.ticks,slow.bestTicks);
});

test("dry run checks without saving",async()=>{
  const {call}=setup();
  const answer=await call("/run?dry=1",{method:"POST",body:await pack(slow,"Check")});
  assert.deepEqual(answer.body,{ok:true,ticks:slow.bestTicks});
  assert.equal((await call("/board?mode=turnpp")).body.drivers,0);
});

test("one caller cannot flood the list",async()=>{
  const {send}=setup();
  for(let i=0;i<8;i++)assert.equal((await send("junk",{ip:"same"})).status,422);
  assert.equal((await send("junk",{ip:"same"})).status,429);
  assert.equal((await send("junk",{ip:"other"})).status,422);
});

test("only the owner's key removes a run; other routes and origins",async()=>{
  const open=setup(), {call,send}=setup({ADMIN_KEY:"secret"});
  const {id}=(await send(await pack(slow,"Teemu"))).body;
  assert.equal((await open.call("/run/"+id,{method:"DELETE",headers:{"x-admin-key":"undefined"}})).status,403);
  assert.equal((await call("/run/"+id,{method:"DELETE",headers:{"x-admin-key":"wrong"}})).status,403);
  assert.equal((await call("/run/"+id,{method:"DELETE",headers:{"x-admin-key":"secret"}})).status,200);
  assert.equal((await call("/run/"+id)).status,404);
  assert.equal((await call("/board?mode=other")).status,400);
  assert.equal((await call("/nothing")).status,404);
  const options=await call("/run",{method:"OPTIONS"});
  assert.equal(options.status,204);assert.equal(options.headers.get("access-control-allow-origin"),"https://game.test");
});

test("0.8 keeps a list for every course and direction, apart from 0.7",async()=>{
  const {call,send}=setup();
  const send08=(body,path="/v08/run")=>call(path,{method:"POST",body});
  for(const course of ["ridge","rain","frost","salmon"])for(const reverse of [false,true]){
    const run=drive08({course,reverse}), {status,body}=await send08(await pack08(run,"Teemu"));
    assert.equal(status,200,course);
    assert.deepEqual([body.mode,body.rank,body.drivers,body.ticks],[`${course}.${reverse?"reverse":"forward"}`,1,1,run.bestTicks]);
    assert.equal((await call("/board?mode="+body.mode)).body.drivers,1);
    assert.equal((await call("/run/"+body.id)).body.mode,body.mode);
  }
  await send(await pack(slow,"Teemu"));
  assert.equal((await call("/board?mode=turnpp")).body.drivers,1);
  assert.equal((await call("/board?mode=contact")).body.drivers,0);
  // A run cannot be moved to another course or sent as another version of the game.
  const easy=drive08({course:"ridge"});
  assert.equal((await send08(await pack08({...easy,reverse:true},"Swap"))).status,422);
  assert.equal((await send08(await pack08({...easy,course:"salmon"},"Swap"))).status,422);
  assert.equal((await send08(await pack08(easy,"Old"),"/run")).status,422);
  assert.equal((await send08(await pack(slow,"New"))).status,422);
  assert.equal((await send08(await pack08({...easy,bestTicks:easy.bestTicks-600},"Liar"))).status,422);
});

test("0.8 lists name the car, and a driver's better run replaces it",async()=>{
  const {call}=setup(), send08=async run=>(await call("/v08/run",{method:"POST",body:await pack08(run,"Teemu")})).body;
  const first=await send08(drive08({car:"karhu",maxSpeed:30}));
  assert.equal((await call("/board?mode=ridge.forward")).body.runs[0].car,"karhu");
  const second=await send08(drive08({maxSpeed:46}));
  assert.equal(second.id,first.id);
  assert.equal((await call("/board?mode=ridge.forward")).body.runs[0].car,null);
  // A run driven in one car cannot be sent as another.
  const run=drive08({car:"susi"});
  assert.equal((await call("/v08/run",{method:"POST",body:await pack08({...run,car:"ilves"},"Swap")})).status,422);
});
