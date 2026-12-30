// A test driver that uses the grip there is, for comparing cars. The careful one
// in circuit-driver.mjs takes bends so gently that grip hardly counts.
import {GROUNDS} from "../ground.mjs";
import {createRace,stepRace} from "../race.mjs";

// The best flying lap of a car over a few ways to drive, from steady to brave.
export function hardLap(surface,car,braveness=[24,30,36,42,50],brakes=[16,28]){
  const size=Math.ceil(surface.lap),{track}=surface,turn=[],grip=[],line=[];
  for(let s=0;s<size;s++){
    turn.push(Math.abs(track.centerline(s).curve));line.push(surface.sampleRoad(s));
    grip.push(GROUNDS[track.ground?.kindAt(s)??"gravel"].side);
  }
  let best=Infinity;
  for(const side of braveness)for(const stop of brakes)best=Math.min(best,drive(side,stop));
  return best;
  function drive(side,stop){
    const race=createRace(surface,null,car),limit=Math.min(40000,(best*2+4)*120);
    let off=0;
    while(race.laps.length<2&&race.tick<limit){
      const {state}=race.drive,at=surface.sample(state.x,state.z,{},state.y);
      if(at.s==null)return Infinity;
      const target=line[Math.floor(at.s+Math.max(9,state.speed*.72))%size];
      const away=Math.atan2(target.x-state.x,target.z-state.z)-state.theta,steer=Math.atan2(Math.sin(away),Math.cos(away))-.16*state.yawRate;
      let want=99;
      for(let d=2;d<=130;d+=5){
        const there=Math.floor(at.s+d)%size,mean=grip[Math.floor(at.s+d/2)%size];
        want=Math.min(want,Math.sqrt(side*grip[there]/Math.max(.0008,turn[there])+2*stop*Math.min(1,mean)*d));
      }
      stepRace(surface,race,{left:steer<-.028,right:steer>.028,brake:state.speed>want});
      if(state.material==="grass"&&race.laps.length)off++;
      if(state.hit>.3||off>30||race.rescues)return Infinity;
    }
    return race.laps[1]??Infinity;
  }
}
