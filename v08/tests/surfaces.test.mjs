import assert from "node:assert/strict";
import test from "node:test";
import {circuit as old} from "../../v07/circuit.mjs";
import {createSurface as oldSurface} from "../../v07/surface.mjs";
import {createRace as oldRace,stepRace as oldStep} from "../../v07/race.mjs";
import {TRACKS,courseTrack} from "../tracks.mjs";
import {GROUNDS,PLAIN} from "../ground.mjs";
import {createSurface,ROAD_HALF} from "../surface.mjs";
import {createDrive,stepDrive} from "../drive.mjs";
import {stepTurnPP} from "../turnpp.mjs";
import {createRace,stepRace,recoverRace,endRace,bestLap,tapeUntil,boardId} from "../race.mjs";
import {encodeReplay,decodeReplay,verifyReplay} from "../replay.mjs";
import {raceButtons} from "./circuit-driver.mjs";

const DT=1/120, surfaces=new Map();
const surfaceOf=(id,reverse)=>{
  const key=id+reverse;
  if(!surfaces.has(key))surfaces.set(key,createSurface(courseTrack(id,reverse)));
  return surfaces.get(key);
};
const every=TRACKS.flatMap(({id})=>[[id,false],[id,true]]);

test("Gravel Ridge drives bit for bit as in 0.7, in both modes",()=>{
  const before=oldSurface(old), now=surfaceOf("ridge",false);
  assert.equal(now.lap,before.lap);
  for(const classic of [true,false]){
    const a=oldRace(before,null,classic),b=createRace(now,null,classic);
    for(let i=0;i<20000&&!a.laps.length;i++){
      const input=raceButtons(before,a.drive.state);
      // Wander over the grass now and then, too.
      if(i%2400<50)input.left=true;
      oldStep(before,a,input);stepRace(now,b,input);
      for(const key of ["x","z","theta","vx","vz","yawRate","traction"])assert.equal(b.drive.state[key],a.drive.state[key],key+" at "+i);
      assert.equal(b.drive.body.y,a.drive.body.y);
    }
    assert.equal(a.laps.length,1);
    assert.deepEqual(b.lapCounts,a.lapCounts);
  }
});

test("every course can be driven both ways in both modes, and never overlaps itself",()=>{
  for(const [id,reverse] of every){
    const surface=surfaceOf(id,reverse),{rows}=surface;
    for(let i=0;i<rows.length;i+=6)for(let j=i;j<rows.length;j+=6){
      const gap=Math.abs(rows[i].s-rows[j].s);
      if(Math.min(gap,surface.lap-gap)<170)continue;
      assert(Math.hypot(rows[i].x-rows[j].x,rows[i].z-rows[j].z)>84,`${id} road ribbons meet`);
    }
    const times=[];
    for(const classic of [true,false]){
      const race=createRace(surface,null,classic);
      for(let i=0;i<20000&&!race.laps.length;i++)stepRace(surface,race,raceButtons(surface,race.drive.state));
      assert.equal(race.laps.length,1,`${id} ${reverse} ${classic}`);
      times.push(+race.laps[0].toFixed(2));
    }
    console.log(id,reverse?"reverse":"forward",times.join(" / "));
  }
});

test("reverse is the same road: heights, ground and puddles mirror exactly",()=>{
  for(const {id} of TRACKS){
    const a=courseTrack(id),b=courseTrack(id,true);
    for(let s=3;s<a.lap;s+=11)for(const lateral of [-8,-3,0,4,9]){
      const p=a.centerline(s),q=b.centerline(a.lap-s);
      assert(Math.hypot(p.x-q.x,p.z-q.z)<1e-6);
      assert(Math.abs(a.relief(s).bank*lateral-b.relief(a.lap-s).bank*-lateral)<1e-9);
      if(a.ground)assert.equal(b.ground.groundAt(a.lap-s,-lateral),a.ground.groundAt(s,lateral));
    }
  }
});

test("both new courses mix their surfaces, and every patch leaves a clean line",()=>{
  const kinds=id=>{
    const {ground,lap}=courseTrack(id),seen=new Set();
    for(let s=0;s<lap;s+=2){
      const across=[];
      for(let lateral=-8.5;lateral<=8.5;lateral+=.5)across.push(ground.groundAt(s,lateral));
      across.forEach(kind=>seen.add(kind));
      const base=ground.kindAt(s);
      let run=0,longest=0;
      for(const kind of across){run=kind===base?run+1:0;longest=Math.max(longest,run);}
      assert(longest*.5>=5,`${id} ${s}: no way past a patch`);
    }
    return [...seen].sort();
  };
  assert.deepEqual(kinds("rain"),["asphalt","gravel","mud","water"]);
  assert.deepEqual(kinds("frost"),["ice","snow"]);
});

test("each ground has its own character, and the car always answers the button",()=>{
  const road={onRoad:true,grade:0,bank:0,curve:0,theta:0};
  const run=(kind,input,speed=36,ticks=120)=>{
    const state={x:0,z:0,theta:0,vx:0,vz:speed,speed,steer:0,yawRate:0,traction:1};
    for(let i=0;i<ticks;i++)stepTurnPP(state,input,DT,{...road,tyre:GROUNDS[kind]},1,false);
    return state;
  };
  const turned=kind=>{const s=run(kind,{right:true});return Math.atan2(s.vx,s.vz);};
  const stopped=kind=>run(kind,{brake:true},36,60).speed;
  const order=["asphalt","gravel","mud","snow","ice"];
  for(let i=1;i<order.length;i++)assert(turned(order[i-1])>turned(order[i]),order[i]);
  assert(stopped("asphalt")<stopped("gravel")&&stopped("gravel")<stopped("snow")&&stopped("snow")<stopped("ice"));
  const coast=kind=>run(kind,{},36,240).speed;
  assert(coast("mud")<coast("gravel")-5&&coast("water")<coast("mud"));
  for(const kind of Object.keys(GROUNDS))for(const speed of [15,30,45]){
    // The nose follows within a tenth of a second on everything, ice included.
    assert(run(kind,{right:true},speed,12).theta>.04,`${kind} ${speed}`);
  }
  assert(Object.values(PLAIN).every((n,i)=>n===[1,1,1,1,1,0][i]));
});

test("a snow bank turns a wide slide back, but only while the tyres touch it",()=>{
  const surface=surfaceOf("frost",false), s=2650;
  const drift=(track,push)=>{
    const drive=createDrive(track,{s,speed:24,lateral:6});
    const {state}=drive;
    state.vx+=Math.cos(state.theta)*push;state.vz-=Math.sin(state.theta)*push;
    let widest=0;
    for(let i=0;i<150;i++){stepDrive(track,drive,{});widest=Math.max(widest,track.sample(state.x,state.z).lateral);}
    return widest;
  };
  const open=createSurface({...courseTrack("frost"),snowBanks:false});
  assert(drift(surface,13)<drift(open,13)-.5);
  assert(drift(surface,13)<ROAD_HALF+1.5);
});

test("the handling follows the ground within a moment and rests in the air",()=>{
  const surface=surfaceOf("rain",false);
  const drive=createDrive(surface,{s:585,speed:30});
  assert.equal(drive.state.ground,"asphalt");
  let most=0,previous=drive.tyre.side;
  for(let i=0;i<120;i++){
    stepDrive(surface,drive,{});
    most=Math.max(most,Math.abs(drive.tyre.side-previous));previous=drive.tyre.side;
  }
  assert.equal(drive.state.ground,"gravel");
  assert(Math.abs(drive.tyre.side-1)<.02&&most<.03,"no step in grip");
  const kept=drive.tyre.side;
  for(const wheel of drive.body.wheels)Object.assign(wheel,{load:0,ground:"ice"});
  stepDrive(surface,drive,{});
  assert.equal(drive.tyre.side,kept);
});

test("replays carry the course and direction, and only that course reproduces the time",async()=>{
  const surface=surfaceOf("rain",true),race=createRace(surface,null,false);
  for(let i=0;i<20000&&!race.laps.length;i++){
    if(i===2500)recoverRace(surface,race);
    stepRace(surface,race,raceButtons(surface,race.drive.state));
  }
  endRace(race);
  const best=bestLap(race);
  const replay=await decodeReplay(await encodeReplay({course:"rain",reverse:true,classic:false,name:"A",bestTicks:best.ticks,tape:tapeUntil(race.tape,best.end)}));
  assert.deepEqual([replay.course,replay.reverse,replay.classic],["rain",true,false]);
  assert.equal(verifyReplay(surface,replay).ok,true);
  assert.equal(verifyReplay(surfaceOf("rain",false),replay).ok,false);
  assert.equal(new Set(every.flatMap(([id,reverse])=>[true,false].map(classic=>boardId(id,reverse,classic)))).size,12);
  const {encodeReplay:encodeOld}=await import("../../v07/replay.mjs");
  await assert.rejects(decodeReplay(await encodeOld({classic:false,name:"A",bestTicks:1,tape:[[0,2000]]})),/another game version/);
});
