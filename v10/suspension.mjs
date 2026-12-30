// How the car's body moves on its springs. Drawing only: the simulation never
// reads this, so times, replays and lists are what they were.
//
// The simulated chassis is stiff. The drawn body is a second, softer one on the same
// wheels: it has its own weight, so on landing it keeps falling, sinks to the bump
// stops, comes back up over its rest height and settles. It leans and dives the same
// way. Each wheel is placed in the body's own space between full bump and full
// droop, so it can never leave its arch, whatever the ground does.
import {MOUNT,TYRE_RADIUS} from "./contact.mjs";
import {CAR_SCALE,WHEEL_X,WHEEL_Z,WHEEL_REST,WHEEL_VISUAL,SEAT,BUMP,DROOP} from "./car.mjs";

const G=9.81;
// Spring rate (1/s²) of the whole car, about 1.4 Hz, and its damping (1/s), which
// is firmer on the way back up, as in a real damper.
const SPRING=76, DAMPER=5.4, REBOUND=8.6;
// In the air the body only drifts back to the simulated chassis.
const AIR=[16,8];
// Lean per side acceleration and dive per braking, in radians, and their limits.
const LEAN=.0030, DIVE=.0026, LEAN_MAX=.11, DIVE_MAX=.075, SQUAT_MAX=.050;
// The rubber stop starts before the end of the travel.
const STOP=.6, STOP_RATE=110;
// Shortest and longest leg of the simulated chassis: outside them its wheel is not on the road.
const SHORTEST=.0451, LONGEST=.7399;
// How rough each ground is under the tyres, in metres.
const ROUGH={gravel:.013,asphalt:.002,mud:.016,bog:.026,snow:.009,ice:.002,water:.008};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function createSuspension(floorAt=()=>null){
  // heave, pitch, roll: the body against the simulated chassis. wheels: axle height in body space.
  const ride={heave:0,pitch:0,roll:0,wheels:new Float32Array(4).fill(WHEEL_REST),bump:0,push:0,up:0};
  const reach=new Float64Array(4), floors=new Float64Array(4), pebbles=new Float64Array(4), squeezed=new Float64Array(4);
  const touching=[false,false,false,false], touched=[false,false,false,false];
  let owner=null,vh=0,vp=0,vr=0,lastY=0,lastP=0,lastR=0,far=0;

  // How far the body has sunk on wheel i from its rest height, in metres.
  function squeeze(i,centre,body){
    const side=i%2?WHEEL_X:-WHEEL_X,front=i>1?WHEEL_Z:-WHEEL_Z;
    const roll=body.roll+ride.roll,pitch=body.pitch+ride.pitch;
    const y=(floors[i]+WHEEL_VISUAL*CAR_SCALE-centre-ride.heave)/CAR_SCALE;
    return (((y-side*Math.sin(roll))/Math.cos(roll)+front*Math.sin(pitch))/Math.cos(pitch)-WHEEL_REST)*CAR_SCALE;
  }

  // rise(wheel): how much higher the drawn ground is than the simulated one there.
  function step(state,body,dt,rise){
    const fresh=owner!==state;
    if(fresh){
      owner=state;vh=vp=vr=far=0;ride.heave=ride.pitch=ride.roll=ride.bump=ride.push=0;
      lastY=body.vy;lastP=body.pitchV;lastR=body.rollV;touched.fill(false);
    }else if(!dt)return;
    let up=0,on=0;
    const sp=Math.sin(body.pitch),cp=Math.cos(body.pitch),sr=Math.sin(body.roll),cr=Math.cos(body.roll);
    far=(far+state.speed*dt)%1e4;
    const shake=Math.min(1,state.speed/22);
    for(let i=0;i<4;i++){
      const wheel=body.wheels[i],extra=rise(wheel),side=i%2?WHEEL_X:-WHEEL_X,front=i>1?WHEEL_Z:-WHEEL_Z;
      up+=extra/4;floors[i]=wheel.y-TYRE_RADIUS+extra;
      const leg=body.y+side*sr+(MOUNT*cp-front*sp)*cr-wheel.y;
      touching[i]=leg<LONGEST&&!state.afloat;
      if(touching[i])on++;
      // Squeezed to its end the simulated wheel dips into the road: ask where the road is.
      if(leg<SHORTEST){
        const floor=floorAt(wheel.x,wheel.z,body.y);
        if(floor!=null)floors[i]=floor+extra;
      }
      const at=far*2.3+(i>1?WHEEL_Z*4.6:0)+(i%2)*2.1;
      pebbles[i]=wheel.load>0?(ROUGH[wheel.ground]??.014)*shake*(1+Math.sin(at)*.6+Math.sin(at*2.63+1)*.4):0;
    }
    const centre=body.y+up+SEAT, X=WHEEL_X*CAR_SCALE, Z=WHEEL_Z*CAR_SCALE, END=BUMP*CAR_SCALE;
    if(dt){
      // The body has its own weight: what the chassis does it does not feel at once.
      vh-=body.vy-lastY;vp-=body.pitchV-lastP;vr-=body.rollV-lastR;
      vh-=G*dt;
      if(on){
        // Weight moves out in a bend and forward under braking: the rest height of each
        // corner moves with it, never further than its spring has travel for.
        let lean=clamp((state.sideAccel||0)*LEAN,-LEAN_MAX,LEAN_MAX),dive=clamp(ride.push*-DIVE,-SQUAT_MAX,DIVE_MAX);
        const room=Math.min(1,END*.92/Math.max(.001,Math.abs(lean)*X+Math.abs(dive)*Z));lean*=room;dive*=room;
        for(let i=0;i<4;i++){
          if(!touching[i]){touched[i]=false;continue;}
          const deep=squeeze(i,centre,body),speed=touched[i]?clamp((deep-squeezed[i])/dt,-8,8):0;
          squeezed[i]=deep;touched[i]=true;
          // A spring pushes, it never pulls the wheel off the road.
          const rest=(i>1?1:-1)*Z*dive-(i%2?1:-1)*X*lean;
          const kick=Math.max(0,G+SPRING*(deep-rest)+(speed>0?DAMPER:REBOUND)*speed+STOP_RATE*Math.max(0,deep-END*STOP))*dt/4;
          vh+=kick;vr+=(i%2?1:-1)*kick/X;vp-=(i>1?1:-1)*kick/Z;
        }
      }else{
        touched.fill(false);
        vh-=(ride.heave*AIR[0]+vh*AIR[1])*dt;
        vp-=(ride.pitch*AIR[0]+vp*AIR[1])*dt;
        vr-=(ride.roll*AIR[0]+vr*AIR[1])*dt;
      }
      vh=clamp(vh,-9,9);vp=clamp(vp,-3,3);vr=clamp(vr,-3,3);
      const h=ride.heave,p=ride.pitch,r=ride.roll;
      ride.heave+=vh*dt;ride.pitch+=vp*dt;ride.roll+=vr*dt;
      // End of the travel: the wheels carry the body, it cannot sink further.
      let stopped=false;
      for(let pass=0;pass<4;pass++)for(let i=0;i<4;i++){
        if(!touching[i])continue;
        const over=squeeze(i,centre,body)-END;
        if(over<=0)continue;
        stopped=true;
        ride.heave+=over*.5;ride.roll+=(i%2?1:-1)*over*.25/X;ride.pitch-=(i>1?1:-1)*over*.25/Z;
      }
      if(stopped){vh=clamp((ride.heave-h)/dt,-9,9);vp=clamp((ride.pitch-p)/dt,-3,3);vr=clamp((ride.roll-r)/dt,-3,3);}
      // Whatever happens to the chassis, the body stays near it.
      ride.heave=clamp(ride.heave,-.5,.6);ride.pitch=clamp(ride.pitch,-.2,.2);ride.roll=clamp(ride.roll,-.2,.2);
      lastY=body.vy;lastP=body.pitchV;lastR=body.rollV;
    }
    ride.bump=0;
    for(let i=0;i<4;i++){
      const want=clamp(WHEEL_REST+(squeeze(i,centre,body)+pebbles[i])/CAR_SCALE,WHEEL_REST-DROOP,WHEEL_REST+BUMP);
      // Up at once with the ground, down as fast as the spring pushes.
      reach[i]=fresh||want>reach[i]?want:reach[i]+(want-reach[i])*(1-Math.exp(-dt*40));
      ride.wheels[i]=reach[i];ride.bump=Math.max(ride.bump,(reach[i]-WHEEL_REST)/BUMP);
    }
    ride.up=up;
  }
  return {ride,step};
}
