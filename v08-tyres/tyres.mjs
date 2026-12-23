// Per-wheel tyre forces driven by the wheel loads the suspension already
// computes. Written from published principles (normalised tyre load, load
// sensitivity, a slip curve with a peak, and a friction ellipse shared by
// braking and cornering). No third-party code.
//
// Accelerations are per car mass. Top speed, brake and throttle equal 0.7, and so,
// roughly, does the cornering force of a held button. What is new is that each
// wheel has to find its share from its own load, surface and slip.
import {WHEELS,G,WHEEL_LOAD} from "./contact.mjs";
import {SPEED_SCALE} from "./turnpp.mjs";
const TARGET_MPS=195/(3.6*SPEED_SCALE);
const AERO=(17-.015*TARGET_MPS)/(TARGET_MPS*TARGET_MPS);
export const TYRES={
  grip:46,             // m/s² of peak grip, all four tyres evenly loaded on gravel. Uneven load
                       // brings a held corner down to about the 39 m/s² of 0.7.
  lengthwise:1.05,     // the ellipse is slightly longer than it is wide
  share:.6,            // grip grows with load to this power: twice the load, 1.5 times the grip
  loadCap:2.4,         // a landing spike never gives more than this many static loads
  loadTime:.035,       // s, contact patch settling
  letGo:.07,           // s, grip fades over a small hop instead of cutting out
  peak:.15,rearPeak:.36, // slip angle of best grip (rad); the wider rear one is the drift
  slide:.82,           // share of grip left in a full slide
  rear:1.2,            // rear tyres hold a little more, so the limit is a mild push
  throttle:17,frontDrive:.45,
  brake:32.3,frontBrake:.68,reverse:7,pedalRate:22,steerFirst:.6,
  inertia:2,           // yaw inertia per mass, m²
  steerRate:26,lock:.62,caster:.55,held:.8,
  airReach:.3,         // rad: a held button points the nose of a flying car this far off its path
  air:6,airAlign:12,   // 1/s and 1/s²: air flow straightens a flying car
  damping:5            // 1/s, scaled by the load on the tyres
};
// Share of gravel grip, and rolling loss in m/s² with all four wheels on it.
const GROUND={road:[1,0],shoulder:[.72,5],grass:[.42,13]};
const HILL=13/G;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function slipCurve(angle,peak=TYRES.peak){
  const x=Math.abs(angle)/peak;
  // Smooth rise to 1 at the peak, then an easy fall towards the sliding share.
  const y=x<1?x*(1.5-.5*x*x):TYRES.slide+(1-TYRES.slide)/(1+(x-1)*(x-1)*.35);
  return angle<0?-y:y;
}

export function stepTyres(state,input,dt,body){
  const T=TYRES,wheels=body.wheels;
  const turn=Number(Boolean(input.right))-Number(Boolean(input.left));
  state.steer+=(turn-state.steer)*(1-Math.exp(-dt*T.steerRate));
  const fX=Math.sin(state.theta),fZ=Math.cos(state.theta);
  const forward=state.vx*fX+state.vz*fZ,lateral=state.vx*fZ-state.vz*fX;
  const speed=Math.hypot(state.vx,state.vz);
  // Buttons ask for a front slip angle rather than a wheel angle: full lock is
  // always the best grip the front tyres have, and letting go lets them follow
  // the slide. In reverse the buttons still point the nose, as in 0.7.
  const rolling=clamp((forward-2)/6,0,1);
  const drift=Math.atan2(lateral+state.yawRate*WHEELS[2][1],Math.max(3,Math.abs(forward)));
  const reach=T.lock+(T.peak*1.05-T.lock)*rolling;
  // A held button gets its full slip angle on top of any slide, also when countersteering.
  const follow=T.caster+(T.held-T.caster)*Math.abs(state.steer);
  const angle=clamp(drift*follow*rolling+state.steer*reach*(forward<-.3?-1:1),-T.lock,T.lock);
  const c=Math.cos(angle),s=Math.sin(angle);
  const fade=1-Math.exp(-dt/T.letGo),settle=1-Math.exp(-dt/T.loadTime);
  let along=0,side=0,moment=0,press=0,hillX=0,hillZ=0,used=0;
  const braking=Boolean(input.brake);
  // The pedal moves in about a tenth of a second, so a tap of the brake does not jerk the grip.
  body.pedal+=(Number(braking)-body.pedal)*(1-Math.exp(-dt*T.pedalRate));
  const ask=T.throttle+((forward>-T.reverse?-T.brake:0)-T.throttle)*body.pedal;
  const frontShare=T.frontDrive+(T.frontBrake-T.frontDrive)*body.pedal;
  for(let i=0;i<4;i++){
    const wheel=wheels[i],right=WHEELS[i][0],ahead=WHEELS[i][1],front=ahead>0;
    // Grip builds up on landing and fades when a wheel lifts. Bumps unload a
    // wheel for a few steps at a time: an instant cut there makes steering stutter.
    wheel.press+=(Math.min(wheel.load/WHEEL_LOAD,T.loadCap)-wheel.press)*(wheel.load>0?settle:fade);
    if(wheel.press<.01)wheel.press=0;
    const n=wheel.press;
    if(n<=0){wheel.use=0;continue;}
    press+=n;
    const ground=GROUND[wheel.material]??GROUND.grass;
    const limit=T.grip/4*Math.pow(n,T.share)*ground[0]*(front?1:T.rear);
    const vl=forward-state.yawRate*right,vs=lateral+state.yawRate*ahead;
    const wl=front?vl*c+vs*s:vl,ws=front?vs*c-vl*s:vs;
    // Below walking pace the slip angle loses meaning, so force fades with speed.
    let y=-slipCurve(Math.atan2(ws,Math.max(3,Math.abs(wl))),front?T.peak:T.rearPeak);
    let x=ask*(front?frontShare:1-frontShare)/2/(limit*T.lengthwise);
    const sum=Math.hypot(x,y);
    if(sum>1){
      // Over the limit the button keeps steering first and the brake takes what is left.
      y/=Math.pow(sum,T.steerFirst);
      x=Math.sign(x)*Math.min(Math.abs(x),Math.sqrt(Math.max(0,1-y*y)));
    }
    wheel.use=Math.min(1,sum);used=Math.max(used,sum);
    let fl=x*limit*T.lengthwise,fs=y*limit;
    fl-=ground[1]/4*Math.min(n,1.5)*clamp(wl/2,-1,1);
    fs-=ground[1]/4*Math.min(n,1.5)*clamp(ws/4,-1,1)*.5;
    const a=front?fl*c-fs*s:fl,b=front?fl*s+fs*c:fs;
    along+=a;side+=b;moment+=b*ahead-a*right;
    hillX-=wheel.gx*n;hillZ-=wheel.gz*n;
  }
  const contact=Math.min(1,press/4);
  state.yawRate+=moment/T.inertia*dt;
  // Tyre scrub settles rotation in proportion to the load carrying the car.
  state.yawRate*=Math.exp(-dt*T.damping*contact*(1-.7*Math.abs(state.steer)));
  if(contact<1&&forward>0){
    const drifting=Math.atan2(lateral,Math.max(3,forward)),fly=1-contact;
    state.yawRate+=(T.airAlign*clamp(drifting+state.steer*T.airReach,-.6,.6)-T.air*state.yawRate)*fly*dt;
  }
  state.yawRate=clamp(state.yawRate,-3,3);
  const heading=state.theta+state.yawRate*dt;
  state.theta=Math.atan2(Math.sin(heading),Math.cos(heading));
  const drag=AERO*speed*forward+.015*forward;
  state.vx+=(fX*(along-drag)+fZ*side+hillX*G*HILL/4)*dt;
  state.vz+=(fZ*(along-drag)-fX*side+hillZ*G*HILL/4)*dt;
  // The body leans and dives from the forces the tyres really gave.
  body.pushLong=along;body.pushSide=side;
  state.sideAccel=side;state.traction=clamp(2-used,0,1);
  state.x+=state.vx*dt;state.z+=state.vz*dt;
  state.speed=Math.hypot(state.vx,state.vz);
  return state;
}
