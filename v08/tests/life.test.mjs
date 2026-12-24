// What was added for looks must stay out of the driving, and work by itself.
import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createCourse} from "../course.mjs";
import {TRACKS} from "../tracks.mjs";
import {buildProps} from "../props.mjs";
import {createWreck,shatter,BREAKABLE,SOFT} from "../wreck.mjs";
import {createAlive} from "../alive.mjs";
import {createRace,stepRace,bestLap,tapeUntil} from "../race.mjs";
import {createGhost,lapFromReplay} from "../ghost.mjs";
import {writeNotes,notesAhead} from "../notes.mjs";
import {TARGETS,PAINTS,medalFor,medalPoints,unlocked,nextPaint} from "../medals.mjs";
import {boardId,saveBest} from "../race.mjs";
import {raceButtons} from "./circuit-driver.mjs";

// The solid scenery of the released 0.8. Listed replays were driven against
// exactly this: a change here breaks them and belongs in a new game version.
const RELEASED={ridge:["783aeedbedbf","b89ee58ea5d6"],rain:["615c6b595c86","7390dedea551"],frost:["66269e650f9d","e0bc7a7d2be6"],salmon:["73e53de372d0","ec3b6ecf99ff"]};
const courses=new Map();
const course=(id,reverse=false)=>{
  const key=id+reverse;
  if(!courses.has(key))courses.set(key,createCourse(id,reverse));
  return courses.get(key);
};

test("solid scenery is the released one on every course",()=>{
  for(const {id} of TRACKS)for(const reverse of [false,true]){
    const {surface:{solids}}=course(id,reverse);
    const text=solids.list.map(o=>[o.x,o.z,o.r,o.top,o.foot].map(n=>n.toFixed(6)).join()).join(";");
    assert.equal(createHash("sha1").update(text).digest("hex").slice(0,12),RELEASED[id][reverse?1:0],`${id} ${reverse}`);
  }
});

test("props break into pieces that together are the whole prop",()=>{
  const kinds=buildProps(),area=verts=>{
    let sum=0;
    for(let i=0;i<verts.length;i+=3){
      const [a,b,c]=[0,1,2].map(k=>verts[i+k].p),u=b.map((v,k)=>v-a[k]),v=c.map((n,k)=>n-a[k]);
      sum+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
    }
    return sum;
  };
  const wreck=createWreck(kinds);
  for(const [type,{cut}] of Object.entries(BREAKABLE)){
    const {verts}=kinds[type].mesh,pieces=shatter(verts,cut);
    assert(pieces.length>1,type);
    assert(Math.abs(pieces.reduce((sum,p)=>sum+area(p.verts),0)/area(verts)-1)<1e-6,type);
    for(const p of pieces)assert(p.verts.length<=wreck.ROOM,`${type} ${p.verts.length}`);
  }
  for(const type of Object.keys(SOFT))assert(kinds[type],type);
});

test("a hit sign flies, comes to rest on the ground and stands again",()=>{
  const wreck=createWreck(buildProps()),item={x:0,y:0,z:0,scale:1,angle:0};
  wreck.load({board:[item]},()=>0);
  const state={x:0,z:-2,theta:0,vx:0,vz:30,speed:30};
  assert.equal(wreck.hit({...state,x:9},1).length,0);
  assert.equal(wreck.hit(state,1).length,1);
  assert.equal(wreck.hit(state,1).length,0,"only once");
  for(let i=0;i<120*8;i++)wreck.step(1/120);
  assert.equal(wreck.moving,0);
  for(const p of wreck.pieces.filter(p=>p.live)){assert(p.y>0&&p.y<1.2,String(p.y));assert(p.z>0);}
  assert(wreck.pose());
  assert.equal(wreck.mend().length,1);
  assert.equal(wreck.hit(state,1).length,1);
});

test("animals and birds are around on every course and keep to the instance limits",()=>{
  for(const {id} of TRACKS){
    const built=course(id),alive=createAlive(),race=createRace(built.surface),seen=new Set();
    alive.load(built);
    for(let i=0;i<120*70&&!race.laps.length;i++){
      const {state}=race.drive;
      stepRace(built.surface,race,raceButtons(built.surface,state));
      if(i%4)continue;
      alive.step(state,race.lastS,1/30);
      for(const [name,group] of Object.entries(alive.groups)){
        if(group.count)seen.add(name);
        assert(group.count*8<=group.data.length);
        for(let k=0;k<group.count*8;k++)assert(Number.isFinite(group.data[k]),`${id} ${name}`);
      }
    }
    assert(seen.has("heli")&&seen.size>=4,`${id}: ${[...seen]}`);
  }
});

test("the ghost drives the replayed lap and measures the gap to it",async()=>{
  const {surface}=course("ridge"),race=createRace(surface),places=[];
  while(!race.laps.length){
    stepRace(surface,race,raceButtons(surface,race.drive.state,48));
    if(!race.laps.length)places[race.lapTicks]=[race.drive.state.x,race.drive.state.z,race.progress];
  }
  const best=bestLap(race);
  const lap=await lapFromReplay(surface,{tape:tapeUntil(race.tape,best.end)});
  assert.equal(lap.ticks,best.ticks);
  const ghost=createGhost();ghost.set(lap,"x");
  for(const ticks of [40,700,2500,best.ticks-40]){
    const pose=ghost.pose(ticks),[x,z,progress]=places[ticks];
    assert(Math.hypot(pose.x-x,pose.z-z)<.4,String(ticks));
    if(progress>20)assert(Math.abs(ghost.gap(progress,ticks+60)-60)<2.5);
  }
  assert.equal(ghost.pose(best.ticks+1),null);
  assert.equal(await lapFromReplay(surface,{tape:race.tape},()=>false),null);
});

test("the co-driver knows every course both ways",()=>{
  for(const {id} of TRACKS){
    const [there,back]=[false,true].map(way=>writeNotes(course(id,way).surface));
    const bends=notes=>notes.filter(note=>note.turn);
    assert(bends(there).length>=6,id);
    assert(Math.abs(bends(there).length-bends(back).length)<=2,id);
    for(const note of [...there,...back]){assert(note.say);assert(note.turn?note.grade>=1&&note.grade<=6:note.word);}
    const first=there[1],{lap}=course(id).surface;
    assert.equal(notesAhead(there,first.s-30,lap,60)[0],first);
    // Across the finish line too.
    assert.equal(notesAhead(there,lap-5,lap,there[0].s+20)[0],there[0]);
  }
});

test("medals follow the best times and unlock paint in order",()=>{
  const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v)};
  assert.equal(medalPoints(storage),0);
  assert.deepEqual(unlocked(0).map(p=>p.id),["kettu"]);
  for(const {id} of TRACKS){
    const [bronze,silver,gold]=TARGETS[id];
    assert(bronze>silver&&silver>gold);
    assert.deepEqual([null,bronze+.01,bronze,silver,gold].map(t=>medalFor(id,t)),[0,0,1,2,3]);
    for(const way of [false,true])saveBest(storage,gold-1,boardId(id,way));
  }
  assert.equal(medalPoints(storage),24);
  assert.equal(unlocked(24).length,PAINTS.length);
  assert.equal(nextPaint(24),null);
  assert.equal(nextPaint(0).id,"halla");
});
