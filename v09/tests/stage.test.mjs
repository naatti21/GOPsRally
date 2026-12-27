import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import test from "node:test";
import data from "../ouninpohja.mjs";
import {SEA} from "../stage.mjs";
import {courseTrack} from "../tracks.mjs";
import {createCourse} from "../course.mjs";
import {dressCourse} from "../scenery.mjs";
import {buildProps} from "../props.mjs";
import {createRace,stepRace,recoverRace,readBest,saveBest,addToBoard,readBoard,boardId,tapeUntil,RECOVERY_SECONDS} from "../race.mjs";
import {encodeReplay,decodeReplay,createPlayer,verifyReplay} from "../replay.mjs";
import {writeNotes,notesAhead} from "../notes.mjs";
import {CARS} from "../cars.mjs";
import {medalFor} from "../medals.mjs";
import {raceButtons} from "./circuit-driver.mjs";
import {humanButtons} from "./human-driver.mjs";

const here=join(dirname(fileURLToPath(import.meta.url)),"..");
const ways=[false,true].map(reverse=>createCourse("ouninpohja",reverse));
const props=buildProps();
const plain=value=>JSON.parse(JSON.stringify(value));
function drive(course,car="kettu",buttons=raceButtons,look=()=>{}){
  const race=createRace(course.surface,null,car);
  while(!race.finished&&race.tick<120*200){stepRace(course.surface,race,buttons(course.surface,race.drive.state));look(race);}
  return race;
}
const runs=ways.map(course=>drive(course));

test("the game's road is the packed real road, 2.5 km from A to B",()=>{
  const {start,finish,lap,centerline,relief}=courseTrack("ouninpohja"),count=data.road.length/3;
  assert(finish-start>2485&&finish-start<2501,`${finish-start} m`);
  // Real road goes on past both lines.
  assert(start>150&&lap-finish>150);
  const line=[0,1,2].map(k=>{let sum=0;return data.road.slice(k*count,(k+1)*count).map(v=>(sum+=v)/100);});
  // Heights keep the shape of the hills; only bumps are taller than the real ones.
  let side=0,up=0,at=0;
  for(let s=0;s<lap;s+=1){
    const p=centerline(s);
    let best=1e9,near=at;
    for(let i=Math.max(0,at-4);i<Math.min(count-1,at+6);i++){
      const dx=line[0][i+1]-line[0][i],dz=line[1][i+1]-line[1][i],t=Math.max(0,Math.min(1,((p.x-line[0][i])*dx+(p.z-line[1][i])*dz)/(dx*dx+dz*dz)));
      const d=Math.hypot(p.x-line[0][i]-dx*t,p.z-line[1][i]-dz*t);
      if(d<best){best=d;near=i;}
    }
    at=near;side=Math.max(side,best);up=Math.max(up,Math.abs(relief(s).height+SEA-(line[2][at]+line[2][at+1])/2));
  }
  assert(side<.1,`${side.toFixed(3)} m beside the packed road`);
  assert(up<1.6,`${up.toFixed(3)} m above or below it`);
});

test("both directions drive the same road and land",()=>{
  const [a,b]=ways.map(way=>way.surface);
  assert(Math.abs(a.finish-a.start-b.finish+b.start)<1e-9);
  for(let s=5;s<a.lap-5;s+=7)for(const lateral of [-7,0,5]){
    const p=a.sampleRoad(s,lateral),q=b.sample(p.x,p.z);
    assert(Math.abs(p.y-q.y)<.05,`${s} ${lateral}: ${(p.y-q.y).toFixed(3)}`);
    assert(Math.abs(p.lateral+q.lateral)<.25);
  }
});

test("no seam: road, verge and land meet at one height the whole way",()=>{
  for(const {surface,land,reverse} of ways){
    const edge=surface.track.offsets.at(-1),hit={};
    let ribbon=0,drawn=0;
    for(let s=2;s<surface.lap-2;s+=1.5)for(const side of [-1,1]){
      // Across the outer edge of the road ribbon, from its last to the land's first centimetre.
      const c=surface.track.centerline(s),at=lateral=>[c.x+Math.cos(c.theta)*lateral*side,c.z-Math.sin(c.theta)*lateral*side];
      const step=(from,to,read)=>Math.abs(read(...at(from))-read(...at(to)));
      const base=(x,z)=>surface.sample(x,z,hit).y;
      ribbon=Math.max(ribbon,step(edge-.05,edge+.05,base));
      // The drawn land from the road out: no wall and no gap anywhere.
      for(let lateral=0;lateral<edge+6;lateral+=.5)drawn=Math.max(drawn,step(lateral,lateral+.5,land.height));
    }
    // 42 m from the road, where the 8 m grid of the elevation model bends most.
    assert(ribbon<.2,`${reverse} ribbon edge ${ribbon.toFixed(3)} m`);
    assert(drawn<.75,`${reverse} drawn step ${drawn.toFixed(3)} m in half a metre`);
  }
});

test("the drawn road is the driven road, and the lakes lie below it",()=>{
  for(const {surface,land} of ways)for(let s=1;s<surface.lap-1;s+=3)for(const lateral of [-10,-7.5,0,7.5,10]){
    const p=surface.sampleRoad(s,lateral);
    assert.equal(land.relief(p.x,p.z),0);
    assert(land.water(p.x,p.z)<p.y-.15,`water on the road at ${s.toFixed()}`);
  }
});

test("nothing stands on the road, and buildings leave room to run wide",()=>{
  for(const {surface,land,lists} of ways){
    for(const [name,items] of Object.entries(lists)){
      assert(props[name]?.mesh.verts.length>0,name);
      for(const o of items){
        assert([o.x,o.y,o.z,o.scale].every(Number.isFinite),name);
        if(name==="arch"||name==="pebbles")continue;
        const d=land.distance(o.x,o.z)-land.inset;
        assert(d>surface.half+.6,`${name} ${d.toFixed(1)} m from the centre line`);
        if(["barn","villa","cottage","shed","camper","caravan","parked","van","logs"].includes(name))assert(d>11,`${name} ${d.toFixed(1)} m`);
      }
    }
    for(let s=0;s<surface.lap;s+=1)for(let lateral=-surface.half;lateral<=surface.half;lateral+=1.5){
      const p=surface.sampleRoad(s,lateral);
      for(const o of surface.solids.at(p.x,p.z)??[])assert(Math.hypot(o.x-p.x,o.z-p.z)>o.r,`solid on the road at ${s} ${lateral}`);
    }
  }
});

test("scenery is the same every time, and buildings stand still when the direction turns",()=>{
  assert.deepEqual(dressCourse(ways[0].surface,ways[0].land).lists,ways[0].lists);
  for(const name of ["barn","villa","cottage","shed"]){
    const [a,b]=ways.map(({lists})=>lists[name]);
    assert.equal(a.length,b.length);
    a.forEach((o,k)=>assert(Math.hypot(o.x-b[k].x,o.z-b[k].z)<.01,name));
  }
});

test("every car reaches the finish both ways without a rescue",()=>{
  for(const course of ways)for(const {id} of CARS){
    const race=id==="kettu"?runs[ways.indexOf(course)]:drive(course,id);
    assert.equal(race.laps.length,1,id);
    assert(race.laps[0]>55&&race.laps[0]<72,`${id} ${race.laps[0]}`);
    assert.equal(race.rescues,0);
    assert.equal(medalFor("ouninpohja",race.laps[0]),3);
  }
});

test("a driver with a slow foot gets through too, and the crests lift the car",()=>{
  for(const course of ways){
    let flights=0,up=0,highest=0;
    const race=drive(course,"kettu",humanButtons(),({drive:{body}})=>{
      if(body.airborne&&body.tyreGap>.08){up++;highest=Math.max(highest,body.tyreGap);}
      else{if(up>18)flights++;up=0;}
    });
    assert.equal(race.laps.length,1);assert.equal(race.rescues,0);
    assert(flights>=2,`${flights} flights`);assert(highest<2.5,`${highest} m`);
  }
});

test("the run goes from the start line to the finish line and ends there",()=>{
  const {surface}=ways[0],race=createRace(surface);
  assert(Math.abs(race.lastS-surface.start)<1e-9);
  // Straight to the finish line without the stage in between: no time.
  race.safeS=surface.finish-20;race.safeProgress=0;recoverRace(surface,race);
  assert.equal(race.lapTicks,RECOVERY_SECONDS*120);
  while(race.lastS<surface.finish+60)stepRace(surface,race,raceButtons(surface,race.drive.state));
  assert.equal(race.laps.length,0);
  for(const run of runs){assert(run.finished&&!run.timedOut);assert.equal(run.lapEnds[0],run.tick);}
});

test("replays repeat the run step by step in both directions",async()=>{
  for(const [i,course] of ways.entries()){
    // A recovery on the way, as a player would do.
    const race=createRace(course.surface,null,"susi"),path=[];
    while(!race.finished){
      if(race.tick===2400)recoverRace(course.surface,race);
      stepRace(course.surface,race,raceButtons(course.surface,race.drive.state));
      if(race.tick%600===0)path.push(plain(race.drive.state));
    }
    const code=await encodeReplay({course:"ouninpohja",reverse:i===1,car:"susi",name:"Testi",bestTicks:race.lapCounts[0],tape:tapeUntil(race.tape,race.lapEnds[0])});
    const replay=await decodeReplay("https://example.com/#"+code);
    assert.equal(replay.reverse,i===1);assert.equal(replay.car,"susi");
    // A course built anew, as another visit would.
    const {surface}=createCourse("ouninpohja",i===1),player=createPlayer(surface,replay),again=[];
    while(player.step()){if(player.race.tick%600===0)again.push(plain(player.race.drive.state));}
    assert.deepEqual(again,path);
    assert.deepEqual(plain(player.race.drive.body),plain(race.drive.body));
    assert.equal(verifyReplay(surface,replay).ok,true);
    // The same buttons the other way round are another run.
    assert.equal(verifyReplay(ways[1-i].surface,replay).ok,false);
  }
});

test("times and codes are kept apart from the released games",async()=>{
  const kept=new Map(),storage={getItem:key=>kept.get(key)??null,setItem:(key,value)=>kept.set(key,value)};
  saveBest(storage,70,boardId("ouninpohja",false));addToBoard(storage,boardId("ouninpohja",true),"Testi",71);
  assert.equal(readBest(storage,boardId("ouninpohja",true)),null);
  assert.equal(readBoard(storage,boardId("ouninpohja",false)).length,0);
  for(const key of kept.keys())assert.match(key,/^gops\.rally09\./);
  const old=await import("../../v08/replay.mjs");
  const run={reverse:false,name:"A",bestTicks:100,tape:[[0,100]]};
  await assert.rejects(old.encodeReplay({...run,course:"ridge"}).then(decodeReplay),/another game version/);
  await assert.rejects(encodeReplay({...run,course:"ouninpohja"}).then(old.decodeReplay),/another game version/);
  // No server, and no key or file of another version.
  for(const file of readdirSync(here).filter(name=>/\.(mjs|html)$/.test(name))){
    const text=readFileSync(join(here,file),"utf8");
    assert.doesNotMatch(text,/\bfetch\(|workers\.dev|gops\.rally0[78]|\.\.\/v0[78]/,file);
  }
});

test("the co-driver reads the stage once, from start to finish",()=>{
  for(const {surface} of ways){
    const notes=writeNotes(surface);
    assert(notes.filter(note=>note.turn).length>=12);
    assert.equal(notes.filter(note=>note.icon==="jump").length,3);
    assert(notes.every(note=>note.s>=surface.start&&note.s<=surface.finish));
    assert.deepEqual(notesAhead(notes,surface.finish,200),notes.filter(note=>note.s>=surface.finish-6));
  }
});

test("the car drives with the released handling, file for file",()=>{
  for(const name of ["contact","handling","ground","cars","suspension","solids"])
    assert.equal(readFileSync(join(here,name+".mjs"),"utf8"),readFileSync(join(here,"../v08",name+".mjs"),"utf8"),name);
});
