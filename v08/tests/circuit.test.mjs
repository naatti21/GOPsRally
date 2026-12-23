import assert from "node:assert/strict";
import test from "node:test";
import {circuit} from "../circuit.mjs";
import {createDrive,stepDrive} from "../drive.mjs";
import {createRace,stepRace,recoverRace,endRace,bestLap,tapeUntil,readBest,saveBest,readBoard,addToBoard,boardRank,boardId,cleanName,BOARD_SIZE,RACE_LAPS,NAME_LENGTH,SESSION_TICKS} from "../race.mjs";
import {encodeReplay,decodeReplay,verifyReplay,createPlayer,MAX_TICKS} from "../replay.mjs";
import {createSurface,ROAD_HALF,SHOULDER} from "../surface.mjs";
import {raceButtons} from "./circuit-driver.mjs";

const surface=createSurface(circuit);
const A=boardId("ridge",false,false), B=boardId("ridge",false,true);
const round=n=>Number(n.toFixed(5));

test("all circuit rows, including the seam, meet the road and both grass boundaries",()=>{
  assert(surface.lap>=1800&&surface.lap<=2400);
  let gap=0;
  for(const row of surface.rows) for(const edge of [ROAD_HALF,SHOULDER,31,42]){
    for(const sign of [-1,1]){
      const before=surface.sampleRoad(row.s,sign*(edge-.001));
      const after=edge===42
        ? surface.sample(before.x+sign*.002*Math.cos(row.theta),before.z-sign*.002*Math.sin(row.theta))
        : surface.sampleRoad(row.s,sign*(edge+.001));
      gap=Math.max(gap,Math.abs(before.y-after.y));
      assert.equal(surface.sample(before.x,before.z).y,before.y);
    }
  }
  for(const row of surface.rows) for(const point of row.vertices){
    assert(Math.abs(surface.sample(point.x,point.z).y-point.y)<1e-5);
  }
  for(const lateral of circuit.offsets){
    const a=surface.sampleRoad(surface.lap-.001,lateral),b=surface.sampleRoad(.001,lateral);
    assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.004);
  }
  assert(gap<.002);
  console.log("circuit mesh",{length:round(surface.lap),triangles:surface.triangles.length,edgeGap:round(gap)});
});

test("one driven lap with steering and braking, takeoffs only at the two crests",()=>{
  assert.equal(RACE_LAPS,5);
  const race=createRace(surface);
  let takeoffs=0, landings=0, brakes=0;
  for(let i=0;i<20000&&!race.laps.length;i++){
    const {state,body}=race.drive;
    const old=body.takeoffs;
    const input=raceButtons(surface,state);
    if(input.brake)brakes++;
    stepRace(surface,race,input);
    if(body.takeoffs!==old){
      takeoffs++;
      const s=surface.sample(state.x,state.z).s;
      assert(Math.abs(s-circuit.crest)<40||Math.abs(s-circuit.crest2)<40,"takeoff outside a crest");
    }
    landings=body.landings;
  }
  assert(!race.finished&&race.laps.length===1);
  assert(endRace(race));
  assert.equal(takeoffs,2);
  assert.equal(landings,2);
  assert(brakes>100);
  const t=race.lapTicks;
  stepRace(surface,race,{});
  assert.equal(race.lapTicks,t);
  console.log("race",{lap:round(race.laps[0]),takeoffs,landings,brakes});
});

test("slower full lap and repeated grass crossings have no false flight",()=>{
  const race=createRace(surface);
  for(let i=0;i<27000&&race.laps.length===0;i++){
    stepRace(surface,race,raceButtons(surface,race.drive.state,18));
  }
  assert.equal(race.laps.length,1);
  assert.equal(race.drive.body.takeoffs,0);
  let climb=0,air=0,crossings=0;
  for(let s=2;s<surface.lap;s+=46)for(const direction of [-1,1]){
    const drive=createDrive(surface,{s,speed:12,lateral:direction*7.5});
    const {state,body}=drive;
    state.theta+=direction*.63;
    state.vx=Math.sin(state.theta)*12;state.vz=Math.cos(state.theta)*12;
    for(let i=0;i<170;i++){
      stepDrive(surface,drive,{},undefined,true,false);
      climb=Math.max(climb,body.rideClearance??0);
      air=Math.max(air,body.maxAirTime);
    }
    assert.equal(state.material,"grass");
    crossings++;
  }
  console.log("no false flight",{slowLap:round(race.laps[0]),crossings,air:round(air),excessClearance:round(climb)});
  assert(air<.15&&climb<.3);
});

test("crest is bidirectional at speed and real banking changes chassis attitude",()=>{
  for(const direction of [-1,1]){
    const drive=createDrive(surface,{s:circuit.crest-direction*62,direction,speed:48});
    for(let i=0;i<410;i++)stepDrive(surface,drive,{});
    const {body}=drive;
    assert.equal(body.takeoffs,1);
    assert.equal(body.landings,1);
    assert(body.peakTyreGap>2);
    console.log("bidirectional crest",{direction,air:round(body.maxAirTime),gap:round(body.peakTyreGap)});
  }
  const drive=createDrive(surface,{s:circuit.bankCenter,speed:18});
  for(let i=0;i<85;i++)stepDrive(surface,drive,raceButtons(surface,drive.state,18));
  assert(Math.abs(drive.body.roll)>.1);
  assert(drive.body.contacts>=3);
});

test("no gates: finish camping and reversing never count, a short grass cut still does",()=>{
  const race=createRace(surface);
  for (const direction of [-1,1]){
    race.drive=createDrive(surface,{s:surface.finish-direction*3,direction,speed:15});
    race.lastS=surface.finish-direction*3;
    for(let i=0;i<50;i++)stepRace(surface,race,{});
  }
  assert.deepEqual(race.laps,[]);
  assert(race.progress<20);
  // Teleporting across the course (a cut far off the ribbon) adds no coverage.
  const before=race.progress;
  race.drive=createDrive(surface,{s:surface.lap/2,speed:20});
  for(let i=0;i<10;i++)stepRace(surface,race,{});
  assert(race.progress-before<5);
  // A full lap that crosses grass beside the road still counts.
  const cut=createRace(surface);
  let grass=0;
  for(let i=0;i<20000&&!cut.laps.length;i++){
    const input=raceButtons(surface,cut.drive.state);
    const at=surface.sample(cut.drive.state.x,cut.drive.state.z);
    if(Math.abs(at.s-surface.lap*.15)<10){input.left=false;input.right=true;}
    stepRace(surface,cut,input);
    if(cut.drive.state.material==="grass")grass++;
  }
  assert(grass>20,"the lap really left the road");
  assert.equal(cut.laps.length,1);
  // Driving on grass and recovering repeatedly never adds coverage.
  const loop=createRace(surface);
  for(let i=0;i<240;i++)stepRace(surface,loop,raceButtons(surface,loop.drive.state));
  for(let round=0;round<3;round++){
    let grassTicks=0;
    for(let i=0;i<1500&&grassTicks<120;i++){
      stepRace(surface,loop,{right:i%200<40});
      if(loop.drive.state.material==="grass")grassTicks++;
    }
    assert.equal(grassTicks,120);
    assert(loop.progress>loop.safeProgress+5,"grass driving added coverage before recover");
    recoverRace(surface,loop);
    assert.equal(loop.progress,loop.safeProgress);
    // Coverage matches the real distance from the grid to the recovery point.
    const real=(loop.safeS-(surface.finish+5)+surface.lap)%surface.lap;
    assert(Math.abs(loop.progress-real)<3,"recover rewinds coverage");
  }
  const duration=cut.lapTicks;
  recoverRace(surface,cut);
  assert.equal(cut.lapTicks,duration+360);
  assert.equal(cut.drive.state.speed,0);
});

test("arcade top 10 keeps the ten fastest with initials, per mode",()=>{
  const values=new Map();
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  assert.equal(cleanName(" Teemu <b>N"),"Teemu bN");
  assert.equal(cleanName("x".repeat(30)).length,NAME_LENGTH);
  for(let i=0;i<12;i++)addToBoard(storage,A,"a"+i,60-i,i);
  const board=readBoard(storage,A);
  assert.equal(board.length,BOARD_SIZE);
  assert.equal(board[0].time,49);
  assert.equal(board.at(-1).time,58);
  assert.equal(boardRank(board,70),-1);
  assert.equal(boardRank(board,48),0);
  assert.equal(addToBoard(storage,A,"zz",80).rank,-1);
  assert.deepEqual(readBoard(storage,B),[]);
  values.set("gops.rally08.top10.v1."+A+"","{bad");
  assert.deepEqual(readBoard(storage,A),[]);
  const denied={getItem(){throw Error();},setItem(){throw Error();}};
  assert.deepEqual(readBoard(denied,A),[]);
  assert.equal(addToBoard(denied,A,"AB",40).rank,0);
});

test("best lap in local storage survives restarts and invalid storage is safe",()=>{
  const values=new Map();
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  assert.equal(readBest(storage,A),null);
  saveBest(storage,51.234,A);
  assert.equal(createRace(surface,readBest(storage,A)).best,51.234);
  saveBest(storage,Infinity,A);
  assert.equal(readBest(storage,A),null);
  const denied={getItem(){throw Error();},setItem(){throw Error();}};
  assert.equal(readBest(denied,A),null);
  assert.doesNotThrow(()=>saveBest(denied,50,A));
});

test("TURN++ drives the same course and keeps a separate record",()=>{
  const race=createRace(surface,null,true);
  for(let i=0;i<20000&&!race.laps.length;i++){
    stepRace(surface,race,raceButtons(surface,race.drive.state));
  }
  assert.equal(race.laps.length,1);
  assert.equal(race.drive.body.landings,2);
  const values=new Map();
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  saveBest(storage,race.best,B);
  assert.equal(readBest(storage,A),null);
  assert.equal(readBest(storage,B),race.best);
  recoverRace(surface,race);
  assert.equal(race.classic,true);
});

test("contact mode slides a little more than TURN++ over a driven lap",()=>{
  const mean={};
  for(const classic of [true,false]){
    const race=createRace(surface,null,classic);
    let sum=0,n=0;
    for(let i=0;i<20000&&!race.laps.length;i++){
      stepRace(surface,race,raceButtons(surface,race.drive.state));
      const {state}=race.drive,fx=Math.sin(state.theta),fz=Math.cos(state.theta);
      if(state.speed>15){sum+=Math.abs(state.vx*fz-state.vz*fx)/state.speed;n++;}
    }
    assert.equal(race.laps.length,1);
    mean[classic?"turnpp":"contact"]=sum/n;
  }
  assert(mean.contact>mean.turnpp);
  assert(mean.contact<mean.turnpp*1.4,"only a touch more slide");
  console.log("mean slip ratio",{turnpp:round(mean.turnpp),contact:round(mean.contact)});
});

test("contact mode releases steering in flight, classic maintains authority",()=>{
  const a=createDrive(surface,{s:circuit.crest-62,speed:48});
  const b=createDrive(surface,{s:circuit.crest-62,speed:48});
  for(let i=0;i<300&&!a.body.airborne;i++){
    stepDrive(surface,a,{},undefined,true,false,false);
    stepDrive(surface,b,{},undefined,true,false,true);
  }
  assert(a.body.airborne&&b.body.airborne);
  const before=a.state.yawRate;
  for(let i=0;i<12;i++){
    stepDrive(surface,a,{right:true},undefined,true,false,false);
    stepDrive(surface,b,{right:true},undefined,true,false,true);
  }
  assert.equal(a.state.yawRate,before);
  assert(b.state.yawRate>.5);
});

test("dust needs contact, expires and clears on recovery",async()=>{
  const {createDust}=await import("../dust.mjs");
  const dust=createDust(),state={speed:24,sideAccel:5,material:"road"};
  const body={airborne:true,wheels:[{x:1,y:1,z:0,load:5},{x:2,y:1,z:0,load:5}]};
  dust.step(state,body,.04);assert.equal(dust.data[3],0);
  body.airborne=false;dust.step(state,body,.04);assert.equal(dust.data[3],1);
  body.airborne=true;dust.step(state,body,.7);assert.equal(dust.data[3],0);
  body.airborne=false;dust.step(state,body,.04);
  dust.step({...state},body,0);assert(dust.data.every(n=>n===0));
});

test("five laps at most, best lap counts, flying laps are faster, early end keeps best",()=>{
  const race=createRace(surface);
  assert.equal(endRace(race),false,"cannot end before a lap");
  for(let i=0;i<60000&&!race.finished;i++)stepRace(surface,race,raceButtons(surface,race.drive.state));
  assert(race.finished);
  assert.equal(race.laps.length,5);
  const best=bestLap(race);
  assert.equal(best.ticks,Math.min(...race.lapCounts));
  assert(race.lapCounts.slice(1).every(n=>n<race.lapCounts[0]),"flying laps beat the standing start");
  const t=race.tick;stepRace(surface,race,{});assert.equal(race.tick,t);
  console.log("five laps",race.laps.map(round),"best lap",best.lap);
});

test("replay code round trip re-drives to the same best lap, fast",async()=>{
  const race=createRace(surface,null,false);
  for(let i=0;i<30000&&race.laps.length<2;i++){
    if(i===2500)recoverRace(surface,race);
    stepRace(surface,race,raceButtons(surface,race.drive.state));
  }
  endRace(race);
  const best=bestLap(race);
  const tape=tapeUntil(race.tape,best.end);
  assert.equal(tape.reduce((n,[v,c])=>n+(v===8?0:c),0),best.end);
  const code=await encodeReplay({course:"ridge",reverse:false,classic:false,name:"Teemu N ÄÖ",bestTicks:best.ticks,tape});
  assert.match(code,/^z[A-Za-z0-9_-]+$/);
  const replay=await decodeReplay("GOPs Rally replay: https://example.test/v05/#"+code);
  assert.equal((await decodeReplay("[▶ GOPs Rally replay · A · 00:44.15](https://example.test/#"+code+")")).bestTicks,best.ticks);
  assert.equal(replay.name,"Teemu N ÄÖ");
  assert.equal(replay.code,code);
  const started=performance.now();
  const result=verifyReplay(surface,replay);
  const ms=performance.now()-started;
  assert.deepEqual(result,{ok:true,ticks:best.ticks,lap:best.lap,laps:race.lapCounts.slice(0,best.lap)});
  assert(ms<3000,"verification runs far faster than real time");
  // A player steps the same run frame by frame for the viewer.
  const player=createPlayer(surface,replay);
  let steps=0;while(!player.done()){player.step();steps++;}
  assert.equal(steps,best.end);
  assert.deepEqual(player.race.lapCounts,result.laps);
  console.log("replay",{chars:code.length,verifyMs:Math.round(ms),bestLap:round(best.seconds)});
});

test("a slow session's late best lap still fits a replay code; laps past 15 min do not count",async()=>{
  assert.equal(MAX_TICKS,SESSION_TICKS);
  const race=createRace(surface,null,false);
  // Four slow laps, then a normal one: the best lap ends past 6 minutes.
  for(let i=0;i<SESSION_TICKS&&race.laps.length<5;i++)
    stepRace(surface,race,raceButtons(surface,race.drive.state,race.laps.length<4?18:53));
  const best=bestLap(race);
  assert.equal(best.lap,5);
  assert(best.end>45000,"best lap ends late in the session");
  const code=await encodeReplay({course:"ridge",reverse:false,classic:false,name:"Slow",bestTicks:best.ticks,tape:tapeUntil(race.tape,best.end)});
  const result=verifyReplay(surface,await decodeReplay(code));
  assert.equal(result.ok,true);
  assert.equal(result.ticks,best.ticks);
  const late=createRace(surface);
  late.tick=SESSION_TICKS-50;
  for(let i=0;i<20000&&late.progress<surface.lap;i++)stepRace(surface,late,raceButtons(surface,late.drive.state));
  assert.deepEqual(late.laps,[]);
  assert.equal(late.finished,true);
  assert.equal(late.timedOut,true);
  assert.equal(bestLap(late),null);
  // With a lap done, the time limit ends the session and keeps the lap.
  const kept=createRace(surface);
  for(let i=0;i<20000&&!kept.laps.length;i++)stepRace(surface,kept,raceButtons(surface,kept.drive.state));
  kept.tick=SESSION_TICKS-1;
  stepRace(surface,kept,{});
  assert(kept.finished&&kept.timedOut&&bestLap(kept).ticks===kept.lapCounts[0]);
  console.log("slow session",{bestEnd:best.end,chars:code.length});
});

test("tampered, cut, foreign and oversized replay codes are rejected",async()=>{
  const race=createRace(surface,null,true);
  for(let i=0;i<20000&&!race.laps.length;i++)stepRace(surface,race,raceButtons(surface,race.drive.state));
  const best=bestLap(race), tape=tapeUntil(race.tape,best.end);
  const code=await encodeReplay({course:"ridge",reverse:false,classic:true,name:"A",bestTicks:best.ticks,tape});
  await assert.rejects(decodeReplay(code.slice(0,-20)));
  await assert.rejects(decodeReplay("hello there"));
  // A false claimed time fails the re-drive even with a valid checksum.
  const liar=await decodeReplay(await encodeReplay({course:"ridge",reverse:false,classic:true,name:"B",bestTicks:best.ticks-600,tape}));
  assert.equal(verifyReplay(surface,liar).ok,false);
  // Same inputs in the other mode do not reproduce the time.
  const swapped=await decodeReplay(await encodeReplay({course:"ridge",reverse:false,classic:false,name:"C",bestTicks:best.ticks,tape}));
  assert.equal(verifyReplay(surface,swapped).ok,false);
  // Changed inputs: hold brake for one second in the middle of the lap.
  const edited=tape.map(([v,c])=>[v,c]);
  const middle=Math.floor(edited.length/2);
  edited.splice(middle,0,[4,120]);
  const cheat=await decodeReplay(await encodeReplay({course:"ridge",reverse:false,classic:true,name:"D",bestTicks:best.ticks,tape:edited}));
  assert.equal(verifyReplay(surface,cheat).ok,false);
  await assert.rejects(decodeReplay(await encodeReplay({course:"ridge",reverse:false,classic:true,name:"E",bestTicks:1,tape:[[0,MAX_TICKS+1]]})),/too long/);
  // A compressed bomb (16 MiB of zeros) is cut off while inflating.
  const zeros=new Uint8Array(16*1024*1024);
  const bombBytes=new Uint8Array(await new Response(new Blob([zeros]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
  let text="";for(const b of bombBytes)text+=String.fromCharCode(b);
  const bomb="z"+btoa(text).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const before=process.memoryUsage().arrayBuffers, started=performance.now();
  await assert.rejects(decodeReplay(bomb),/too long/);
  assert(performance.now()-started<1000);
  assert(process.memoryUsage().arrayBuffers-before<8*1024*1024);
  await assert.rejects(decodeReplay("z"+"A".repeat(400000)),/too long/);
  // The same code is added once.
  const values=new Map(), storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  assert.equal(addToBoard(storage,B,"A",best.seconds,1,code).rank,0);
  assert.equal(addToBoard(storage,B,"A",best.seconds,2,code).duplicate,true);
  assert.equal(readBoard(storage,B)[0].code,code);
});

test("sliding on loaded tyres leaves tracks and denser dust, recovery clears both",async()=>{
  const {createDust}=await import("../dust.mjs");
  const d=createDust(),s={speed:20,vx:0,vz:20,theta:0,material:"road"};
  const body={wheels:[{x:1,y:1,z:1,load:100},{load:0}]};
  d.step(s,body,.04);
  const light=d.data[6];
  assert(d.marks.every(v=>v===0));
  s.vx=12;s.vz=16;
  d.step(s,body,.04);
  assert(d.data[15]>light && d.marks[3]>0 && d.marks[12]===0);
  d.step({...s},body,0);
  assert(d.marks.every(v=>v===0));
});
