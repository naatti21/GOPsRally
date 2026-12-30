import {PLAIN} from "./ground.mjs";
// The 0.7 Contact handling. Coefficients and update order come from V11.1.
export const SPEED_SCALE = .80;
const TARGET_MPS = 195/(3.6*SPEED_SCALE);
const AERO = (17-.015*TARGET_MPS)/(TARGET_MPS*TARGET_MPS);
const TUNE = {yawGain:2.22,yawResponse:31,steerResponse:58,yawMax:2.58,yawReserve:57,
  sideForce:39.2,damping:3.7*.95,breakaway:.13,align:1};
const OFFROAD_FORCE = 13;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const lerp = (a,b,k) => a+(b-a)*k;

// What a car adds to the released handling. These values add nothing.
export const STOCK={air:1,rough:1,align:1,tail:0,quick:1,flick:0,carry:0,spin:0,dig:0,skim:0,off:1};
// Seconds the nose keeps swinging in after a tap on the brake in a bend.
const FLICK=.55;

export function stepHandling(state,input,dt,roadInfo,grip=1,car=STOCK) {
  const {onRoad:road, grade, bank, curve, theta:roadHeading, tyre=PLAIN} = roadInfo;
  const tune = TUNE;
  const turn = Number(Boolean(input.right))-Number(Boolean(input.left));
  state.steer=lerp(state.steer,turn,1-Math.exp(-dt*tune.steerResponse));
  let {vx,vz}=state;
  let speed=Math.hypot(vx,vz);
  const speedAuthority=1-.18*clamp((speed-15)/35,0,1);
  const fOldX=Math.sin(state.theta), fOldZ=Math.cos(state.theta);
  const oldSide=vx*fOldZ-vz*fOldX, oldForward=vx*fOldX+vz*fOldZ;
  const oldSlip=Math.atan2(oldSide,Math.max(3,Math.abs(oldForward)));
  // Backing up at walking pace: the wheels point the same way, so the nose
  // swings the other way and the car backs towards the pressed side.
  const gear=oldForward<-.3&&speed<9&&Math.abs(oldSide)<-oldForward?-1:1;
  // Rear drive steps out while it pulls.
  // The throttle swings the tail out to a drift angle and holds it there: past that it lets go.
  const hold=state.steer*oldSlip<0?clamp(1.9-Math.abs(oldSlip)/.30,0,1):1;
  const push=Math.abs(state.steer)*clamp(speed/14,0,1), slideOut=input.brake?0:car.tail*push*Math.min(1,tyre.side)*hold;
  let flick=0;
  if(car.flick){
    // A light front-drive car: weight goes to the front wheels and stays there a moment.
    const loaded=input.brake&&state.steer!==0?1:0;
    flick=state.flick=lerp(state.flick??0,loaded,1-Math.exp(-dt*(loaded?14:1/FLICK)));
  }
  const swing=1+slideOut+car.flick*flick*push;
  const correctiveYaw=tune.align*car.align*clamp(oldSlip,-.52,.52)*(1-.85*Math.abs(state.steer));
  const steerYaw=state.steer*(.96+.36*clamp(speed/25,0,1))
    *speedAuthority*clamp(speed/3,0,1)*(road?1:.82)*tune.yawGain*swing;
  const capForce=road?tune.sideForce*tyre.side*(1+car.flick*.5*flick):OFFROAD_FORCE*car.off;
  const yawCap=road ? Math.min(tune.yawMax,.30+tune.yawReserve*tyre.yaw/Math.max(17,speed))
    : Math.min(1.9,.20+capForce/Math.max(17,speed));
  const targetYaw=clamp(gear*(steerYaw+correctiveYaw),-yawCap*swing,yawCap*swing);
  const countersteering=state.yawRate*state.steer<-.06;
  const yawResponse=speed<9?24:Math.abs(state.steer)<.05?7.2
    :(countersteering?28:tune.yawResponse)*car.quick;
  // Zero grip preserves angular momentum. Gradual loading restores authority.
  state.yawRate=lerp(state.yawRate,targetYaw,1-Math.exp(-dt*yawResponse*grip));
  state.yawRate=clamp(state.yawRate,-tune.yawMax,tune.yawMax);
  const angle=state.theta+state.yawRate*dt;
  state.theta=Math.atan2(Math.sin(angle),Math.cos(angle));
  const fX=Math.sin(state.theta), fZ=Math.cos(state.theta), rX=fZ, rZ=-fX;
  const forward=vx*fX+vz*fZ, lateral=vx*rX+vz*rZ;
  const banking=road&&Math.sign(state.steer)===Math.sign(curve)?Math.abs(bank)*5.5:0;
  const slipAngle=Math.atan2(lateral,Math.max(3,Math.abs(forward)));
  const turnDemand=Math.abs(state.yawRate*forward);
  const overload=clamp((turnDemand-capForce*.85)/(capForce*.8),0,1);
  const sliding=clamp((Math.abs(slipAngle)-.13)/.42,0,1);
  const targetTraction=road?1-tune.breakaway*Math.max(overload,sliding):.76;
  const gripResponse=targetTraction<state.traction?3:2.2;
  state.traction=lerp(state.traction,targetTraction,1-Math.exp(-dt*gripResponse));
  const sideCap=(capForce*state.traction+(road?banking*.3:0))*grip*(1-.3*slideOut);
  state.sideAccel=clamp(-lateral*(road?tune.damping*tyre.damping:1.7),-sideCap,sideCap);
  vx+=state.sideAccel*rX*dt; vz+=state.sideAccel*rZ*dt;
  speed=Math.hypot(vx,vz);
  const goingForward=Math.cos(state.theta-roadHeading);
  const forwardSpeed=vx*fX+vz*fZ;
  // Keep the original operation order when the tyres carry full load.
  const drag=AERO*car.air*speed*speed*Math.sign(forwardSpeed||1);
  const gradeForce=grade*13*goingForward;
  let drive=input.brake?-32.3*tyre.brake:17*tyre.drive;
  let wade=tyre.drag*clamp(forwardSpeed/20,-1,1);
  if(!input.brake&&road){
    const slide=clamp((Math.abs(slipAngle)-.05)/.17,0,1);
    // Two driven wheels scrabble out of slow bends on loose ground; four do not.
    if(car.spin)drive*=1-car.spin*(1-clamp(speed/24,0,1))*clamp(1-(tyre.side/car.side-1)/.3,0,1);
    // Rear drive keeps its speed in a slide, and spinning wheels dig through mud.
    if(car.carry)drive+=car.carry*Math.abs(state.sideAccel*Math.sin(slipAngle));
    if(car.dig)wade*=1+car.dig*(.25-slide);
  }
  // A light car planes over mud at speed and bogs down when it is slow.
  if(car.skim)wade*=1+car.skim*(.35-1.35*clamp((speed-17)/14,0,1));
  const a=drive*grip-drag-gradeForce*grip-wade*grip;
  vx+=fX*a*dt; vz+=fZ*a*dt;
  if (!road) {
    const slow=Math.max(0,1-13*car.rough*dt*grip/Math.max(.001,Math.hypot(vx,vz)));
    vx*=slow; vz*=slow;
  }
  if (input.brake&&grip>0) {
    const back=vx*fX+vz*fZ;
    if (back < -7) { vx+=(-7-back)*fX*grip; vz+=(-7-back)*fZ*grip; }
  }
  vx*=Math.exp(-dt*.015); vz*=Math.exp(-dt*.015);
  state.vx=vx; state.vz=vz;
  state.x+=vx*dt; state.z+=vz*dt;
  state.speed=Math.hypot(vx,vz);
  return state;
}
