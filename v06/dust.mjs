// Fixed pools for the rear wheels. Track stamps survive until overwritten.
const CLOUDS=104, TRACKS=2048;
export function createDust(){
  const data=new Float32Array(CLOUDS*9), marks=new Float32Array(TRACKS*9);
  let head=0,stamp=0,previous=null,elapsed=0,travel=0,seed=1543,slip=0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function step(state,body,dt){
    if(previous!==state){
      previous=state;head=stamp=elapsed=travel=slip=0;seed=1543;
      data.fill(0);marks.fill(0);
    }
    for(let i=0;i<data.length;i+=9){
      if(data[i+3]<=0)continue;
      data[i+3]=Math.max(0,data[i+3]-dt*1.65);
      data[i]+=data[i+4]*dt;
      data[i+1]+=dt*1.65;
      data[i+2]+=data[i+5]*dt;
    }
    if(state.speed<7||body.airborne||state.material==="grass"){slip=0;return;}
    const x=Math.cos(state.theta||0),z=-Math.sin(state.theta||0);
    const lateral=(state.vx||0)*x+(state.vz||0)*z;
    slip=Math.min(1,Math.max(0,Math.abs(lateral)/state.speed-.055)*4);
    elapsed+=dt;travel+=state.speed*dt;
    const mark=travel>=.5, puff=elapsed>=.023;
    if(!mark&&!puff)return;
    if(mark)travel=0;
    if(puff)elapsed=0;
    for(let k=0;k<2;k++){
      const wheel=body.wheels[k];
      if(!(wheel.load>0))continue;
      if(mark&&slip>.12){
        const j=(stamp++%TRACKS)*9;
        marks[j]=wheel.x;marks[j+1]=wheel.y-.41;marks[j+2]=wheel.z;
        marks[j+3]=.16+slip*.32;
      }
      if(!puff)continue;
      const i=(head++%CLOUDS)*9;
      const spray=(random()-.5)*3+lateral*.38;
      data[i]=wheel.x;data[i+1]=wheel.y-.18;data[i+2]=wheel.z;
      data[i+3]=1;data[i+4]=spray*x;data[i+5]=spray*z;
      data[i+6]=Math.min(1,.14+state.speed*.005+slip*.75);
      data[i+7]=random()+slip*1.8;
    }
  }
  return {data,marks,step,get slip(){return slip;}};
}
