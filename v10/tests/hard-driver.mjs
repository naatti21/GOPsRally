// A test driver that uses the grip there is, on a racing line, for comparing
// cars and finding places that throw them. The careful one in circuit-driver.mjs
// takes bends so gently that grip hardly counts, and never leaves the middle.
import {GROUNDS} from "../ground.mjs";
import {createRace,stepRace} from "../race.mjs";

const GAP=6, KEEP=2.3;
// The line that bends least between the edges of the road.
// With avoid the line goes round bog instead of through it.
export function racingLine(surface,avoid=false){
  const {track,lap}=surface,n=Math.round(lap/GAP),step=lap/n,at=[],off=new Float64Array(n);
  for(let i=0;i<n;i++){
    const c=track.centerline(i*step),w=track.width?.(i*step)??{left:9.5,right:9.5};
    at.push({x:c.x,z:c.z,rx:Math.cos(c.theta),rz:-Math.sin(c.theta),low:KEEP-w.left,high:w.right-KEEP});
  }
  if(avoid)for(let i=0;i<n;i++){
    const wet=off=>surface.groundAt(i*step,off)==="bog",p=at[i],middle=(p.low+p.high)/2;
    while(p.high>middle&&wet(p.high+.8))p.high-=.3;
    while(p.low<middle&&wet(p.low-.8))p.low+=.3;
  }
  const X=i=>{const j=(i+n)%n;return at[j].x+at[j].rx*off[j];},Z=i=>{const j=(i+n)%n;return at[j].z+at[j].rz*off[j];};
  for(let round=0;round<2500;round++)for(let k=0;k<n;k++){
    const i=round%2?n-1-k:k,p=at[i];
    // Least squares of the second differences around one point.
    const wx=(4*(X(i-1)+X(i+1))-X(i-2)-X(i+2))/6-p.x,wz=(4*(Z(i-1)+Z(i+1))-Z(i-2)-Z(i+2))/6-p.z;
    off[i]=Math.max(p.low,Math.min(p.high,off[i]+1.3*(wx*p.rx+wz*p.rz-off[i])));
  }
  const line=[];
  for(let i=0;i<n;i++){
    const ax=X(i)-X(i-1),az=Z(i)-Z(i-1),bx=X(i+1)-X(i),bz=Z(i+1)-Z(i),a=Math.hypot(ax,az),b=Math.hypot(bx,bz);
    line.push({x:X(i),z:Z(i),off:off[i],curve:Math.abs((az*bx-ax*bz)/(a*b))/((a+b)/2),ground:GROUNDS[surface.groundAt(i*step,off[i])]});
  }
  return {line,step};
}
// The best flying lap of a car over a few ways to drive, from steady to brave.
export function hardLap(surface,car,braveness=[24,30,36,42,49,57],brakes=[16,26,38],path=racingLine(surface,car!=="karhu"),watch=null){
  const {line,step}=path,n=line.length;
  let best=Infinity;
  for(const side of braveness)for(const stop of brakes)best=Math.min(best,drive(side,stop));
  return best;
  function drive(side,stop){
    const race=createRace(surface,null,car),limit=Math.min(40000,(best*2+6)*120);
    let off=0;
    while(race.laps.length<2&&race.tick<limit){
      const {state}=race.drive,at=surface.sample(state.x,state.z,{},state.y);
      if(at.s==null)return Infinity;
      const ahead=(at.s+Math.max(9,state.speed*.5))/step,i=Math.floor(ahead),f=ahead-i,p=line[i%n],q=line[(i+1)%n];
      const away=Math.atan2(p.x+(q.x-p.x)*f-state.x,p.z+(q.z-p.z)*f-state.z)-state.theta,steer=Math.atan2(Math.sin(away),Math.cos(away))-.16*state.yawRate;
      let want=99;
      for(let d=0;d<=132;d+=GAP){
        const there=line[Math.floor((at.s+d)/step)%n],mean=line[Math.floor((at.s+d/2)/step)%n].ground.side;
        want=Math.min(want,Math.sqrt(side*there.ground.side/Math.max(.0008,there.curve)+2*stop*Math.min(1,mean)*d));
      }
      stepRace(surface,race,{left:steer<-.028,right:steer>.028,brake:state.speed>want});
      watch?.(race,at.s);
      if(state.material==="grass"&&race.laps.length)off++;
      if(state.hit>.3||off>30||race.rescues)return Infinity;
    }
    return race.laps[1]??Infinity;
  }
}
