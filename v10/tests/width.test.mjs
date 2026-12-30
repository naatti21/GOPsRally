// The road breathes and leans, but it never takes the racing line away.
import test from "node:test";
import assert from "node:assert/strict";
import {TRACKS,courseTrack} from "../tracks.mjs";
import {createSurface,ROAD_HALF} from "../surface.mjs";
import {createDrive,stepDrive} from "../drive.mjs";
import {place} from "../widths.mjs";

const every=TRACKS.flatMap(({id})=>[[id,false],[id,true]]);
const span=(track,s)=>{const {left,right}=track.width(s);return left+right;};

test("every course has narrow and wide parts, and the width changes gently",()=>{
  for(const [id,reverse] of every){
    const track=courseTrack(id,reverse),all=[];
    for(let s=0;s<track.lap;s+=2){
      all.push(span(track,s));
      for(const side of ["left","right"])
        assert(Math.abs(track.width(s+2)[side]-track.width(s)[side])<.5,`${id} jumps at ${s}`);
    }
    const least=Math.min(...all),most=Math.max(...all);
    assert(least>=13.9&&least<16,`${id} narrowest ${least}`);
    assert(most>22&&most<=27,`${id} widest ${most}`);
    assert(Math.abs(track.width(0).left-track.width(track.lap).left)<1e-6,"the lap closes");
  }
});

test("a bend leaves room for more than one line",()=>{
  for(const [id] of every){
    const track=courseTrack(id,false);
    for(let s=0;s<track.lap;s+=2)if(Math.abs(track.centerline(s).curve)>.012)
      assert(span(track,s)>=16.5,`${id} is ${span(track,s).toFixed(1)} m in the bend at ${s}`);
  }
});

test("the other direction has the same width, lean and crown",()=>{
  for(const {id} of TRACKS){
    const there=courseTrack(id,false),back=courseTrack(id,true);
    for(let s=5;s<there.lap;s+=37){
      const a=there.width(s),b=back.width(there.lap-s),h=there.relief(s),r=back.relief(there.lap-s);
      assert(Math.abs(a.left-b.right)<1e-6&&Math.abs(a.right-b.left)<1e-6,id+" width at "+s);
      assert(Math.abs(h.bank+r.bank)<1e-6&&Math.abs(h.crown-r.crown)<1e-6&&Math.abs(h.height-r.height)<1e-6,id+" lean at "+s);
    }
  }
});

test("no two courses, and few bends in one, lean alike: some hold the car, some let it go",()=>{
  for(const {id} of TRACKS){
    const track=courseTrack(id,false),leans=[];
    let most=0,sign=0;
    for(let s=0;s<track.lap;s+=2){
      const {curve}=track.centerline(s),{bank}=track.relief(s),turn=Math.abs(curve)>.008?Math.sign(curve):0;
      if(turn!==sign){if(sign)leans.push(most);most=0;sign=turn;}
      if(turn&&Math.abs(bank)>Math.abs(most))most=-bank*turn;
    }
    // A road engineer's numbers: nothing is a wall, and most bends are nearly flat.
    assert(Math.max(...leans)<=.125&&Math.max(...leans)>=.075,`${id} steepest ${Math.max(...leans)}`);
    assert(leans.filter(lean=>lean>.075).length<=3,`${id} leans hard everywhere`);
    assert(leans.filter(lean=>lean<.045).length>=leans.length*.45,`${id} has too few flat bends`);
    assert(new Set(leans.map(lean=>Math.round(lean*100))).size>=5,`${id} bends are all alike`);
  }
});

test("steps across the road reach its edge wherever the edge is",()=>{
  assert.equal(place(ROAD_HALF,12),12);
  assert.equal(place(-ROAD_HALF,7),-7);
  assert.equal(place(ROAD_HALF+3,12),15);
  assert.equal(place(0,12),0);
});

test("a bend that leans in turns the car harder than one that leans out",()=>{
  const track=courseTrack("ridge",false),turn=bank=>{
    const flat={...track,relief:s=>({...track.relief(s),bank,crown:0})},surface=createSurface(flat);
    let s=0;while(Math.abs(track.centerline(s).curve)>.001||Math.abs(track.centerline(s+60).curve)>.001)s+=5;
    const drive=createDrive(surface,s);
    Object.assign(drive.state,{vx:Math.sin(drive.state.theta)*30,vz:Math.cos(drive.state.theta)*30,speed:30});
    const from=drive.state.theta;
    for(let i=0;i<60;i++)stepDrive(surface,drive,{right:true},1/120);
    return Math.abs(drive.state.theta-from);
  };
  const angles=[-.12,0,.12].map(turn);
  assert(Math.abs(angles[0]-angles[2])>angles[1]*.05,angles.join());
  assert((angles[0]-angles[1])*(angles[1]-angles[2])>0,"flat is in between "+angles.join());
});

test("the road turns over slowly from one lean to the next: no ramp at its edge",()=>{
  for(const {id} of TRACKS){
    const track=courseTrack(id,false);
    for(let s=0;s<track.lap;s++){
      const twist=Math.abs(track.relief(s+4).bank-track.relief(s).bank)/4;
      assert(twist<.0045,`${id} twists ${twist.toFixed(4)} at ${s}`);
    }
  }
});

test("jumps are short and land on the road, whichever line the car takes",()=>{
  for(const [id,reverse] of every){
    const surface=createSurface(courseTrack(id,reverse)),{track}=surface;
    for(const jump of track.jumps)for(const lateral of [-6,0,6]){
      const drive=createDrive(surface,{s:jump-75,speed:52,lateral}),{state,body}=drive;
      for(let i=0;i<360&&!body.landings;i++){
        // Keeps to its own line, as a player would.
        const {s}=surface.sample(state.x,state.z,{},state.y),ahead=surface.sampleRoad(s+24);
        const x=ahead.x+Math.cos(ahead.theta)*lateral-state.x,z=ahead.z-Math.sin(ahead.theta)*lateral-state.z;
        const off=Math.atan2(x,z)-state.theta,turn=Math.atan2(Math.sin(off),Math.cos(off))-.16*state.yawRate;
        stepDrive(surface,drive,{left:turn<-.028,right:turn>.028});
      }
      const at=surface.sample(state.x,state.z,{},state.y);
      assert(body.maxAirTime<1,`${id} ${reverse} flies ${body.maxAirTime.toFixed(2)} s at ${jump}`);
      assert(Math.abs(at.lateral)<ROAD_HALF,`${id} ${reverse} leaves the road at ${jump} from ${lateral}`);
    }
  }
});
