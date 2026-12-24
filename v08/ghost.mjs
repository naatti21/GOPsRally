// The ghost car: a lap that was driven before, kept as places in time. Making
// one from a replay drives the tape again; showing it costs next to nothing.
import {createPlayer} from "./replay.mjs";

// One row every EVERY steps: lap ticks, progress, x, y, z, theta, roll, pitch, on a bridge.
const ROW=9, EVERY=4, JUMP=12;
const between=(a,b,t)=>a+(b-a)*t;
const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

// Follows a race and hands over each lap as it is completed.
export function createTrace(){
  let rows=[],laps=0,wait=0;
  return {
    reset(){rows=[];laps=0;wait=0;},
    // Call after every step. Returns a finished lap or null.
    follow(race){
      let lap=null;
      if(race.laps.length!==laps){
        laps=race.laps.length;
        lap={car:race.car,ticks:race.lapCounts.at(-1),rows:Float32Array.from(rows)};
        rows=[];wait=0;
      }
      if(wait--<=0){
        const {state,body}=race.drive;wait=EVERY-1;
        rows.push(race.lapTicks,race.progress,state.x,body.y,state.z,state.theta,body.roll,body.pitch,state.deck?1:0);
      }
      return lap;
    }
  };
}

// Drives a replay in small slices so the menu stays alive. Resolves to its best
// lap, or null when "current" says that nobody waits for it any more.
export async function lapFromReplay(surface,replay,current=()=>true,slice=14){
  const player=createPlayer(surface,replay),trace=createTrace();
  let best=null;
  while(!player.done()){
    if(!current())return null;
    const end=performance.now()+slice;
    while(!player.done()&&performance.now()<end){
      if(!player.step())break;
      const lap=trace.follow(player.race);
      if(lap&&(!best||lap.ticks<best.ticks))best=lap;
    }
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  return current()?best:null;
}

export function createGhost(){
  let lap=null,name="",at=0,mark=0;
  const pose={x:0,y:0,z:0,theta:0,roll:0,pitch:0,deck:false,car:"kettu"};
  const count=()=>lap.rows.length/ROW;
  return {
    get name(){return lap?name:"";},
    get ticks(){return lap?.ticks??0;},
    set(next,who=""){lap=next;name=who;at=mark=0;},
    rename(who){name=who;},
    restart(){at=mark=0;},
    // Where the ghost is at this lap time, or null before and after its lap.
    pose(ticks){
      if(!lap||ticks>lap.ticks)return null;
      const {rows}=lap;pose.car=lap.car;
      if(rows[at*ROW]>ticks)at=0;
      while(at<count()-2&&rows[(at+1)*ROW]<=ticks)at++;
      const a=at*ROW,b=a+ROW,t=Math.max(0,Math.min(1,(ticks-rows[a])/Math.max(1,rows[b]-rows[a])));
      // Put back on the road: it waits there instead of sliding across the land.
      const still=Math.hypot(rows[b+2]-rows[a+2],rows[b+4]-rows[a+4])>JUMP?1:t;
      pose.x=between(rows[a+2],rows[b+2],still);pose.y=between(rows[a+3],rows[b+3],still);pose.z=between(rows[a+4],rows[b+4],still);
      pose.theta=turn(rows[a+5],rows[b+5],still);pose.roll=between(rows[a+6],rows[b+6],still);pose.pitch=between(rows[a+7],rows[b+7],still);
      pose.deck=rows[a+8]>0;
      return pose;
    },
    // Ticks behind (+) or ahead (-) of the ghost at the same place on the lap.
    gap(progress,ticks){
      if(!lap||progress<20)return null;
      const {rows}=lap;
      if(rows[mark*ROW+1]>progress)mark=0;
      while(mark<count()-2&&rows[(mark+1)*ROW+1]<progress)mark++;
      const a=mark*ROW,b=a+ROW,t=Math.max(0,Math.min(1,(progress-rows[a+1])/Math.max(.01,rows[b+1]-rows[a+1])));
      return ticks-between(rows[a],rows[b],t);
    }
  };
}
