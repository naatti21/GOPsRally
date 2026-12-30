import { ROAD_HALF } from "./surface.mjs";
import { DT, createContact, stepContact } from "./contact.mjs";
import { stepHandling } from "./handling.mjs";
import { stepSolids } from "./solids.mjs";
import { stepTyre } from "./ground.mjs";
import { TYRES, carById } from "./cars.mjs";

// Bridge rails: the car slides along them and loses a little speed.
const RAIL=8.4;
// Share of sideways grip that a lean of one metre in one adds.
const CAMBER=1.3;
const HEADROOM=2, LAUNCH=7;
// Snow banks line a winter road. They push the car back softly and slow it,
// so a wide slide costs time but not the lap. A hard hit still goes through.
const BANK_FROM=8.7, BANK_DEPTH=2.4, BANK_PUSH=36, BANK_DRAG=9;

// Water: it drags at the wheels first, then the car floats and nothing steers.
const FLOATS=.6, WATER_DRAG=1.7;

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function createDrive(surface,{s=surface.finish,direction=1,speed=0,lateral=0,car="kettu"}={}) {
  const at=surface.sampleRoad(s,lateral);
  const theta=at.theta+(direction<0?Math.PI:0);
  const state={x:at.x,y:at.y+1,z:at.z,theta,vx:Math.sin(theta)*speed,vz:Math.cos(theta)*speed,
    speed,steer:0,yawRate:0,traction:1,sideAccel:0,lap:1,lapTime:0,best:null,safeS:s,
    material:at.material,ground:surface.groundAt(at.s,lateral),bank:0,deck:Boolean(at.deck),hit:0,wade:0,afloat:0,flick:0};
  const grounds=TYRES[car];
  return {state,car,grounds,spec:carById(car),body:createContact(surface,state),tyre:{...grounds.gravel},leaning:{},camera:{x:state.x,y:at.y,z:state.z},
    scratch:{},road:{},finish:surface.sampleRoad(surface.finish)};
}

function slow(state,amount) {
  const keep=Math.exp(-amount);
  state.vx*=keep;state.vz*=keep;state.speed=Math.hypot(state.vx,state.vz);
}
function drift(state,dt) {
  slow(state,WATER_DRAG*dt);
  state.steer=0;state.sideAccel=0;state.yawRate*=Math.exp(-1.2*dt);
  const angle=state.theta+state.yawRate*dt;
  state.theta=Math.atan2(Math.sin(angle),Math.cos(angle));
  state.x+=state.vx*dt;state.z+=state.vz*dt;
}

export function stepDrive(surface,drive,input,dt=DT,portrait=true,trackLabLaps=true) {
  const {state,body,camera,scratch,road,finish}=drive;
  const before=surface.sample(state.x,state.z,scratch,state.y);
  road.onRoad=Boolean(before && Math.abs(before.lateral)<ROAD_HALF+.6);
  road.theta=before?.theta??state.theta;
  road.bank=before?.bank??0; road.curve=before?.curve??0;
  road.grade=road.onRoad ? before.gx*Math.sin(road.theta)+before.gz*Math.cos(road.theta) : 0;
  // Hillsides beside the road slow a climbing car down, more than the road does.
  if (!road.onRoad && before && surface.terrain) {
    road.theta=state.theta;
    road.grade=1.6*(before.gx*Math.sin(state.theta)+before.gz*Math.cos(state.theta));
  }
  if (road.onRoad && Math.abs(before.lateral)<ROAD_HALF*.7 && body.grip>0) state.safeS=before.s;
  const acrossFinish=finish.tangent;
  const pre=(state.x-finish.x)*acrossFinish[0]+(state.z-finish.z)*acrossFinish[2];
  stepTyre(drive.tyre,body.wheels,dt,drive.grounds);
  // Gravity helps in a bend that leans in and pulls outwards in one that leans out.
  road.tyre=drive.tyre;
  if(road.onRoad&&surface.track.lean){
    const help=clamp(-road.bank*state.steer*CAMBER,-.16,.18);
    road.tyre=Object.assign(drive.leaning,drive.tyre);
    road.tyre.side*=1+help;road.tyre.yaw*=1+help*.6;
  }
  state.bank=0;
  if(surface.track.snowBanks && road.onRoad && !before.deck && body.contacts>0){
    const deep=clamp((Math.abs(before.lateral)-BANK_FROM)/BANK_DEPTH,0,1);
    if(deep>0){
      const push=-Math.sign(before.lateral)*BANK_PUSH*deep*dt, slow=1-BANK_DRAG*deep*dt/Math.max(9,state.speed);
      state.vx=(state.vx+push*Math.cos(road.theta))*slow;
      state.vz=(state.vz-push*Math.sin(road.theta))*slow;
      state.bank=deep;
    }
  }
  state.wade=!surface.depth||before?.deck||(body.airborne&&!state.afloat)?0:surface.depth(state.x,state.z);
  if(state.afloat||state.wade>FLOATS){
    state.afloat+=dt;
    drift(state,dt);
  }else{
    stepHandling(state,input,dt,road,body.grip,drive.spec);
    if(state.wade>0)slow(state,WATER_DRAG*state.wade/FLOATS*dt);
  }
  if(before?.deck){
    const over=Math.abs(before.lateral)-RAIL, side=Math.sign(before.lateral);
    const rx=Math.cos(before.theta)*side, rz=-Math.sin(before.theta)*side, out=state.vx*rx+state.vz*rz;
    if(over>0&&out>0){
      state.vx-=rx*out*1.15;state.vz-=rz*out*1.15;
      state.vx*=1-.9*dt;state.vz*=1-.9*dt;
      state.x-=rx*over;state.z-=rz*over;
      state.hit=Math.max(state.hit,Math.min(1,out/14));
    }
  }
  if(surface.solids)stepSolids(surface.solids,state,body);
  state.hit=Math.max(0,state.hit-dt*4);
  stepContact(surface,state,body,dt);
  // Steep hillsides throw a car up, but not over the treetops.
  if(surface.terrain&&!road.onRoad&&body.airborne)body.vy=Math.min(body.vy,LAUNCH);
  if(surface.decks.length){
    // The underside of a bridge stops a car thrown up from the hillside below.
    const above=surface.sample(state.x,state.z,scratch,Infinity);
    if(above?.deck&&body.y<above.y&&body.y>above.y-HEADROOM){
      body.y=above.y-HEADROOM;
      body.vy=Math.min(0,body.vy);
    }
  }
  state.y=body.y;
  state.lapTime+=dt;
  const after=surface.sample(state.x,state.z,scratch,state.y);
  state.material=after?.material??"grass";
  state.deck=Boolean(after?.deck);
  state.ground=after?surface.groundAt(after.s,after.lateral):"gravel";
  const post=(state.x-finish.x)*acrossFinish[0]+(state.z-finish.z)*acrossFinish[2];
  if (trackLabLaps && after?.s!=null) {
    const d=Math.abs(after.s-surface.finish);
    if (pre<0&&post>=0&&Math.min(d,surface.lap-d)<8&&Math.abs(after.lateral)<ROAD_HALF+.6&&
        state.vx*acrossFinish[0]+state.vz*acrossFinish[2]>3&&state.lapTime>15) {
      state.best=Math.min(state.best??Infinity,state.lapTime);
      state.lap++;state.lapTime=0;
    }
  }
  // V11.1 velocity lookahead and smoothing. Sample terrain, never vehicle height.
  const lead=Math.min(9+clamp(state.speed/50,0,1)*25,portrait?34:26);
  const speed=Math.max(1,state.speed);
  const follow=1-Math.exp(-dt*(5.5+6*clamp(state.speed/55,0,1)));
  camera.x+=(state.x+state.vx/speed*lead-camera.x)*follow;
  camera.z+=(state.z+state.vz/speed*lead-camera.z)*follow;
  const ground=surface.sample(camera.x,camera.z,scratch);
  if (ground) camera.y+=(ground.y-camera.y)*follow;
}
