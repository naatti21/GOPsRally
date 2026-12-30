import assert from "node:assert/strict";
import test from "node:test";
import {TRACKS,courseTrack} from "../tracks.mjs";
import {GROUNDS,PLAIN} from "../ground.mjs";
import {createSurface,ROAD_HALF} from "../surface.mjs";
import {createDrive,stepDrive} from "../drive.mjs";
import {stepHandling} from "../handling.mjs";
import {createCourse} from "../course.mjs";
import {createSolids,stepSolids} from "../solids.mjs";
import {createRace,stepRace,recoverRace,endRace,bestLap,tapeUntil,boardId,FLOAT_SECONDS,RECOVERY_SECONDS} from "../race.mjs";
import {encodeReplay,decodeReplay,verifyReplay} from "../replay.mjs";
import {hardLap} from "./hard-driver.mjs";
import {raceButtons} from "./circuit-driver.mjs";

const DT=1/120, courses=new Map();
const courseOf=(id,reverse)=>{
  const key=id+reverse;
  if(!courses.has(key))courses.set(key,createCourse(id,reverse));
  return courses.get(key);
};
const surfaceOf=(id,reverse)=>courseOf(id,reverse).surface;
const every=TRACKS.flatMap(({id})=>[[id,false],[id,true]]);

test("every course can be driven both ways without touching anything or leaving the road",()=>{
  for(const [id,reverse] of every){
    const surface=surfaceOf(id,reverse),race=createRace(surface);
    let off=0,top=-1e9,low=1e9;
    for(let i=0;i<40000&&race.laps.length<2;i++){
      stepRace(surface,race,raceButtons(surface,race.drive.state));
      const {state}=race.drive;
      if(id!=="ridge"&&state.material==="grass")off++;
      assert.equal(state.hit,0,`${id} ${reverse} hit something at ${surface.sample(state.x,state.z,{},state.y).s}`);
      top=Math.max(top,state.y);low=Math.min(low,state.y);
    }
    assert.equal(race.laps.length,2,`${id} ${reverse}`);
    assert.equal(off,0);
    if(id!=="ridge")assert(top-low>45,"real climbs");
    console.log(id,reverse?"reverse":"forward",race.laps.map(n=>n.toFixed(2)).join(" / "),"climbs",(top-low).toFixed(0),"m");
  }
});

test("roads come close to each other only at a bridge, with room to drive under it",()=>{
  for(const {id} of TRACKS){
    const surface=surfaceOf(id,false),{rows}=surface;
    let crossings=0;
    for(let i=0;i<rows.length;i+=6)for(let j=i;j<rows.length;j+=6){
      const a=rows[i],b=rows[j],gap=Math.abs(a.s-b.s),d=Math.hypot(a.x-b.x,a.z-b.z);
      if(Math.min(gap,surface.lap-gap)<170||d>54)continue;
      assert(id!=="ridge",`${id}: roads meet at ${a.s.toFixed()} and ${b.s.toFixed()}`);
      if(d<6){crossings++;assert(a.deck!==b.deck&&Math.abs(a.height-b.height)>7,`${id}: ${Math.abs(a.height-b.height).toFixed(1)} m of clearance`);}
    }
    assert.equal(crossings>0,Boolean(surface.track.bridges));
  }
});

test("a bridge carries the car above and lets it pass below",()=>{
  for(const [id,over,under] of [["rain",1547,2773],["frost",1193,1624]]){
    const surface=surfaceOf(id,false),top=surface.sampleRoad(over),bottom=surface.sampleRoad(under);
    assert(top.deck&&!bottom.deck);
    assert(!surface.sample(top.x,top.z).deck,"without a height the land answers");
    for(const [s,deck] of [[over,true],[under,false]]){
      const drive=createDrive(surface,{s:s-45,speed:30});
      let seen=false;
      for(let i=0;i<360;i++){
        stepDrive(surface,drive,raceButtons(surface,drive.state));
        if(Math.abs(surface.sample(drive.state.x,drive.state.z,{},drive.state.y).s-s)<3)seen=drive.state.deck===deck;
      }
      assert(seen,`${id} ${s}`);
    }
    // The rails hold a car that slides into them.
    const drive=createDrive(surface,{s:over-20,speed:26,lateral:5}),{state}=drive;
    state.vx+=Math.cos(state.theta)*9;state.vz-=Math.sin(state.theta)*9;
    let hit=0;
    for(let i=0;i<110;i++){stepDrive(surface,drive,{right:i<25});hit=Math.max(hit,state.hit);assert(state.deck,"still on the bridge");}
    assert(hit>.2);
  }
});

test("nothing solid stands on any road, and trees and houses really stop a car",()=>{
  for(const [id,reverse] of every){
    const surface=surfaceOf(id,reverse);
    assert(surface.solids.list.length>1000);
    for(let s=0;s<surface.lap;s+=3)for(let lateral=-9;lateral<=9;lateral+=3){
      const p=surface.sampleRoad(s,lateral);
      for(const o of surface.solids.at(p.x,p.z)??[])
        assert(Math.hypot(p.x-o.x,p.z-o.z)>o.r+1.5||p.y>o.top||p.y+2<o.foot,`${id} ${reverse}: ${s} ${lateral}`);
    }
  }
  const run=(offset,speed)=>{
    const solids=createSolids([{x:offset,z:20,r:.4,top:9,foot:-1}]);
    const state={x:0,z:0,theta:0,vx:0,vz:speed,speed,yawRate:0,hit:0},body={y:1};
    for(let i=0;i<180;i++){state.x+=state.vx*DT;state.z+=state.vz*DT;stepSolids(solids,state,body);}
    return state;
  };
  const straight=run(0,30),glance=run(1.7,30),miss=run(2.2,30);
  assert(straight.z<18&&straight.vz<0&&straight.hit===1);
  assert(glance.z>30&&glance.speed<30&&glance.yawRate!==0);
  assert(miss.speed===30&&miss.hit===0);
});

test("jumps land on straights: never less than 65 m to the next bend, either way",()=>{
  for(const [id,reverse] of every.filter(([id])=>id!=="ridge")){
    const surface=surfaceOf(id,reverse),race=createRace(surface);
    let since=0,jumps=0;
    for(let i=0;i<40000&&race.laps.length<2;i++){
      stepRace(surface,race,raceButtons(surface,race.drive.state));
      const {state,body}=race.drive;
      if(body.airborne){since++;continue;}
      if(since>24&&race.laps.length){
        jumps++;
        const {s}=surface.sample(state.x,state.z,{},state.y);
        for(let d=0;d<65;d+=2)assert(Math.abs(surface.track.centerline((s+d)%surface.lap).curve)<.009,`${id} ${reverse}: lands at ${s.toFixed()}, bend after ${d} m`);
      }
      since=0;
    }
    assert(jumps<=surface.track.jumps.length);
  }
});

test("driven hard on the racing line, a car flies only at the jumps that are signposted",()=>{
  for(const [id,reverse] of every){
    const surface=surfaceOf(id,reverse),{lap,track}=surface;let flown=0,from=0;
    const time=hardLap(surface,"kettu",[30,36],[16,26],undefined,(race,s)=>{
      if(race.drive.body.airborne){if(!flown)from=s;flown++;return;}
      if(flown>18)assert(track.jumps.some(at=>{const past=(from-at+lap)%lap;return past<75||past>lap-45;}),`${id} ${reverse}: flies ${(flown/120).toFixed(2)} s at ${from.toFixed()}`);
      flown=0;
    });
    assert(time<120,id+" finishes");
  }
});

test("real hills rise beside the new courses, and a car that leaves the road drives on them",()=>{
  for(const id of ["rain","frost"]){
    const {surface,land}=courseOf(id,false);
    let steepSides=0,n=0;
    for(let s=0;s<surface.lap;s+=20){
      n++;
      const at=surface.sampleRoad(s).y,rise=[-70,-55,55,70].map(lat=>{const p=land.beside(s,lat);return Math.abs(land.base(p.x,p.z)-at);});
      if(Math.max(...rise)>10)steepSides++;
    }
    assert(steepSides/n>.5,`${id}: ${steepSides} of ${n}`);
    for(let s=10;s<surface.lap;s+=130)for(const turn of [-1,1]){
      const drive=createDrive(surface,{s,speed:25}),{state,body}=drive;
      state.theta+=turn*1.1;state.vx=Math.sin(state.theta)*25;state.vz=Math.cos(state.theta)*25;
      for(let i=0;i<600;i++){
        stepDrive(surface,drive,{});
        const ground=surface.sample(state.x,state.z,{},state.y).y;
        assert(Number.isFinite(body.y)&&body.y-ground>-.6&&body.y-ground<15,`${id} ${s} ${turn}: ${(body.y-ground).toFixed(1)}`);
      }
    }
  }
});

test("backing up, the car backs towards the pressed side; going forward nothing changes",()=>{
  const surface=createSurface(courseTrack("ridge"));
  for(const [key,side] of [["right",1],["left",-1]]){
    const drive=createDrive(surface,{s:900,speed:0}),{state}=drive,theta=state.theta,x=state.x,z=state.z;
    for(let i=0;i<150;i++)stepDrive(surface,drive,{brake:true,[key]:i>40});
    const across=(state.x-x)*Math.cos(theta)-(state.z-z)*Math.sin(theta);
    const turned=Math.atan2(Math.sin(state.theta-theta),Math.cos(state.theta-theta));
    assert(across*side>.5&&turned*side<-.2,`${key}: moved ${across.toFixed(2)}, turned ${turned.toFixed(2)}`);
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
    for(let i=0;i<ticks;i++)stepHandling(state,input,DT,{...road,tyre:GROUNDS[kind]},1);
    return state;
  };
  const turned=kind=>{const s=run(kind,{right:true});return Math.atan2(s.vx,s.vz);};
  const stopped=kind=>run(kind,{brake:true},36,60).speed;
  const order=["asphalt","gravel","mud","snow","ice"];
  for(let i=1;i<order.length;i++)assert(turned(order[i-1])>turned(order[i]),order[i]);
  assert(stopped("asphalt")<stopped("gravel")&&stopped("gravel")<stopped("snow")&&stopped("snow")<stopped("ice"));
  const coast=kind=>run(kind,{},36,240).speed;
  assert(coast("mud")<coast("gravel")-1.5&&coast("bog")<coast("mud")-3&&coast("water")<coast("mud"));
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
  const surface=surfaceOf("rain",true),race=createRace(surface);
  for(let i=0;i<20000&&!race.laps.length;i++){
    if(i===2500)recoverRace(surface,race);
    stepRace(surface,race,raceButtons(surface,race.drive.state));
  }
  endRace(race);
  const best=bestLap(race);
  const replay=await decodeReplay(await encodeReplay({course:"rain",reverse:true,name:"A",bestTicks:best.ticks,tape:tapeUntil(race.tape,best.end)}));
  assert.deepEqual([replay.course,replay.reverse],["rain",true]);
  assert.equal(verifyReplay(surface,replay).ok,true);
  assert.equal(verifyReplay(surfaceOf("rain",false),replay).ok,false);
  assert.equal(new Set(every.map(([id,reverse])=>boardId(id,reverse))).size,every.length);
  const {encodeReplay:encodeOld}=await import("../../v07/replay.mjs");
  await assert.rejects(decodeReplay(await encodeOld({classic:false,name:"A",bestTicks:1,tape:[[0,2000]]})),/another game version/);
});

test("open water floats the car and puts it back on the road; a frozen lake carries it",()=>{
  for(const [id,x,z] of [["salmon",-436,-62],["ridge",228,-42],["rain",55,205]])for(const reverse of [false,true]){
    const surface=surfaceOf(id,reverse),race=createRace(surface),{state,body}=race.drive;
    Object.assign(state,{x,z,vx:12,vz:0,speed:12});state.y=body.y=surface.sample(x,z).y+1;
    const ticks=race.lapTicks;
    let waited=0;
    while(!race.rescues&&waited<1200){stepRace(surface,race,{left:true});waited++;}
    assert(Math.abs(waited*DT-FLOAT_SECONDS)<.5,`${id} ${waited*DT}`);
    assert.equal(race.drive.state.material,"road");
    assert.equal(race.drive.state.afloat,0);
    assert.equal(race.lapTicks-ticks,waited+Math.round(RECOVERY_SECONDS/DT));
    // Nothing extra on the tape: a replay gets here by driving.
    assert.deepEqual(race.tape,[[1,waited]]);
  }
  const lake=courseOf("frost",false);
  assert.equal(lake.surface.depth(80,-262),0);
  for(const [id,reverse] of every)for(let s=0,{surface}=courseOf(id,reverse);s<surface.lap;s+=4)for(const lateral of [-ROAD_HALF,0,ROAD_HALF]){
    const p=surface.sampleRoad(s,lateral);
    if(p.deck)continue;
    const near=surface.track.fords?.some(at=>Math.abs(at-s)<27);
    if(!near)assert.equal(surface.depth(p.x,p.z),0,id+" road under water at "+s);
    // The road is drawn where the car drives: no lake, wall or hill may lift it.
    const {land}=courseOf(id,reverse);
    if(!near&&!land.theme.look.snow)assert(Math.abs(land.height(p.x,p.z)-p.y)<.05,`${id} road drawn ${(land.height(p.x,p.z)-p.y).toFixed(2)} m off at ${s}`);
  }
});

test("a ford is water from edge to edge: it slows every car and floats none",()=>{
  for(const reverse of [false,true]){
    const surface=surfaceOf("bear",reverse),{fords}=surface.track;
    assert.equal(fords.length,3);
    for(const at of fords){
      for(const lateral of [-9,-5,0,5,9]){const p=surface.sampleRoad(at,lateral),deep=surface.depth(p.x,p.z);assert(deep>.12&&deep<.55,`${at} ${lateral}: ${deep}`);}
      for(const car of ["kettu","karhu"]){
        const drive=createDrive(surface,{s:at-45,speed:38,car});let wet=0,air=0;
        for(let i=0;i<240;i++){stepDrive(surface,drive,raceButtons(surface,drive.state,60));if(drive.state.wade>0)wet++;if(drive.body.airborne)air++;assert(!drive.state.afloat);if(wet&&!drive.state.wade)break;}
        console.log("ford",reverse,at|0,car,"out at",drive.state.speed.toFixed(1),"wet",(wet/120).toFixed(2),"air",(air/120).toFixed(2));
        assert(drive.state.speed<(car==="karhu"?34.5:31),`${car} leaves at ${drive.state.speed}`);assert(drive.state.speed>12);
      }
    }
  }
});

test("a lap that visits the sea replays to the same time",async()=>{
  const surface=surfaceOf("salmon",false),race=createRace(surface);
  for(let i=0;i<40000&&!race.laps.length;i++){
    // Off the coast road once, past the end of the guard rail.
    const {x,z}=race.drive.state,dive=!race.rescues&&i>60;
    stepRace(surface,race,dive?{left:i%240<60}:raceButtons(surface,race.drive.state));
    if(dive&&i>3000)assert.fail(`never reached the sea: ${x.toFixed()},${z.toFixed()}`);
  }
  assert.equal(race.rescues,1);
  const best=bestLap(race);
  const replay=await decodeReplay(await encodeReplay({course:"salmon",reverse:false,name:"A",bestTicks:best.ticks,tape:tapeUntil(race.tape,best.end)}));
  assert.equal(verifyReplay(surface,replay).ok,true);
});
