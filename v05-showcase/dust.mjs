// Fixed pool, one point draw. Emit only from loaded rear wheels and age in
// simulation time, so pausing freezes the trail and a reset clears it.
const N=64;
export function createDust(){
  const data=new Float32Array(N*9);
  let head=0,previous=null,elapsed=0,seed=1543;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function step(state,body,dt){
    if(previous!==state){
      previous=state;head=elapsed=0;data.fill(0);
    }
    for(let i=0;i<data.length;i+=9){
      if(data[i+3]<=0)continue;
      data[i+3]=Math.max(0,data[i+3]-dt*1.65);
      data[i]+=data[i+4]*dt;
      data[i+1]+=dt*1.45;
      data[i+2]+=data[i+5]*dt;
    }
    elapsed+=dt;
    if(elapsed<.027)return;
    elapsed=0;
    if(state.speed<7||body.airborne||state.material==="grass")return;
    const strength=Math.min(1,.26+Math.abs(state.sideAccel)/46+state.speed*.005);
    for(let k=0;k<2;k++){
      const wheel=body.wheels[k];
      if(!(wheel.load>0))continue;
      const i=head*9;
      head=(head+1)%N;
      data[i]=wheel.x;data[i+1]=wheel.y-.18;data[i+2]=wheel.z;
      data[i+3]=1;data[i+4]=(random()-.5)*5;data[i+5]=(random()-.5)*5;
      data[i+6]=strength;data[i+7]=random();data[i+8]=0;
    }
  }
  return {data,step};
}
