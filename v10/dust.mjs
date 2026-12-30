// Fixed pools: dust clouds, flying stones and tyre tracks. No allocation while driving.
// Clouds, 9 floats: x y z life vx vz density size, and seed plus a whole tone. Tracks, 9 floats:
// x y z strength fromX fromY fromZ halfWidth spare.
// tone: colour in the shader, see TONES.
// cloud: how thick, stones: how many, mark: 0 gravel 1 mud 2 snow 3 rubber or ice, -1 none.
const SPRAY={
  gravel:{tone:0,cloud:1,stones:1,mark:0}, damp:{tone:1,cloud:.42,stones:1.5,mark:0},
  asphalt:{tone:4,cloud:.85,stones:0,mark:3,slides:true}, mud:{tone:1,cloud:.62,stones:3.2,mark:1}, bog:{tone:1,cloud:.80,stones:7,mark:1},
  snow:{tone:2,cloud:1.15,stones:.7,mark:2}, ice:{tone:2,cloud:.30,stones:.25,mark:3},
  water:{tone:3,cloud:1.5,stones:5,mark:-1}
};
// Numbers match the SHADE and LIT lists of the puff shader.
export const TONES={gravel:0,wet:1,snow:2,water:3,smoke:4,wood:5,gold:6,green:7,straw:8,petal:9,red:10,blue:11,flash:12,flame:13};
const CLOUDS=320, STONES=240, TRACKS=2600;
export function createDust(lift=()=>0){
  const data=new Float32Array(CLOUDS*9), marks=new Float32Array(TRACKS*9), stones=new Float32Array(STONES*9);
  const rise=new Float32Array(CLOUDS), fade=new Float32Array(CLOUDS), grow=new Float32Array(CLOUDS), flutter=new Uint8Array(STONES), trail=new Float64Array(8);
  let wet=0, off=0, swim=false;
  let head=0,stone=0,stamp=0,previous=null,elapsed=0,travel=0,seed=1543,slip=0,flying=false,fall=0,impact=0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function puff(tone,x,y,z,vx,vz,up,density,size,life,swell){
    const k=head++%CLOUDS,i=k*9;
    data[i]=x;data[i+1]=y;data[i+2]=z;data[i+3]=1;data[i+4]=vx;data[i+5]=vz;
    data[i+6]=density;data[i+7]=size;data[i+8]=tone+.01+random()*.98;
    rise[k]=up;fade[k]=1/life;grow[k]=swell;
  }
  // leaf: a light thing that sails down instead of dropping.
  function pebble(tone,x,y,z,vx,vy,vz,leaf=false){
    const k=stone++%STONES,i=k*9;flutter[k]=leaf?1:0;
    stones[i]=x;stones[i+1]=y;stones[i+2]=z;stones[i+3]=1;stones[i+4]=vx;stones[i+5]=vz;stones[i+6]=vy;
    stones[i+7]=.07+random()*.11;stones[i+8]=tone+random()*.99;
  }
  // A burst of leaves, splinters or confetti around a point.
  function scatter(tone,x,y,z,vx,vz,count,power,leaf=true){
    for(let n=0;n<count;n++){
      const a=random()*6.283,p=power*(.3+random()*.7);
      pebble(tone,x+(random()-.5),y+random()*.8,z+(random()-.5),vx+Math.cos(a)*p,power*(.4+random()*.9),vz+Math.sin(a)*p,leaf);
    }
  }
  const sprayOf=wheel=>SPRAY[swim?"water":wet&&(wheel.ground??"gravel")==="gravel"?"damp":wheel.ground??"gravel"];
  // Forget everything and take on another course's weather.
  function reset(look){wet=look.wet;off=look.snow?2:look.wet?1:0;previous=null;}
  function step(state,body,dt){
    if(previous!==state){
      previous=state;head=stone=stamp=elapsed=travel=slip=fall=impact=0;seed=1543;flying=false;
      data.fill(0);marks.fill(0);stones.fill(0);trail.fill(0);swim=false;
    }
    impact=Math.max(0,impact-dt*3);
    const drag=Math.max(0,1-dt*2.1);
    for(let k=0,i=0;k<CLOUDS;k++,i+=9){
      if(data[i+3]<=0)continue;
      data[i+3]=Math.max(0,data[i+3]-dt*fade[k]);
      data[i]+=(data[i+4]+.9)*dt;data[i+2]+=(data[i+5]+.35)*dt;data[i+1]+=rise[k]*dt;
      data[i+4]*=drag;data[i+5]*=drag;rise[k]*=Math.max(0,1-dt*.9);
      data[i+7]+=grow[k]*dt;grow[k]*=Math.max(0,1-dt*1.5);
    }
    for(let k=0,i=0;k<STONES;k++,i+=9){
      if(stones[i+3]<=0)continue;
      if(flutter[k]){
        const slow=Math.exp(-dt*2.4);
        stones[i+3]=Math.max(0,stones[i+3]-dt*.42);
        stones[i+4]=stones[i+4]*slow+Math.sin(elapsed*3+k)*dt*3;stones[i+5]*=slow;stones[i+6]=(stones[i+6]+1.4)*Math.exp(-dt*2.8)-1.4;
        stones[i]+=stones[i+4]*dt;stones[i+1]+=stones[i+6]*dt;stones[i+2]+=stones[i+5]*dt;
        continue;
      }
      stones[i+3]=Math.max(0,stones[i+3]-dt*1.1);
      stones[i+6]-=15*dt;
      stones[i]+=stones[i+4]*dt;stones[i+1]+=stones[i+6]*dt;stones[i+2]+=stones[i+5]*dt;
      if(stones[i+6]<-9.5)stones[i+3]=0;
    }
    const x=Math.cos(state.theta||0),z=-Math.sin(state.theta||0),fx=-z,fz=x;
    const vx=state.vx||0,vz=state.vz||0,lateral=vx*x+vz*z;
    if(body.airborne){flying=true;fall=Math.min(fall,body.vy||0);}
    else if(flying){
      flying=false;
      // Landing: a ring of dust and a burst of stones scaled by the fall.
      impact=Math.min(1,Math.max(0,-fall-1)/7);fall=0;
      if(impact>.12&&state.material!=="grass"){
        for(let n=0;n<26;n++){
          const a=n/26*6.283+random()*.2,p=3+impact*9*(.6+random()*.6),w=body.wheels[n%body.wheels.length],{tone}=sprayOf(w);
          puff(tone,w.x+Math.cos(a)*.5,w.y-.2+lift(w.x,w.z),w.z+Math.sin(a)*.5,Math.cos(a)*p+vx*.35,Math.sin(a)*p+vz*.35,1.5+random()*1.6,.55+impact*.35,.8+random()*.5,1.3+random()*.8,2.4);
          if(n%2&&tone!==4)pebble(tone,w.x,w.y-.2+lift(w.x,w.z),w.z,Math.cos(a)*p*.9+vx*.5,3.5+random()*5*impact,Math.sin(a)*p*.9+vz*.5);
        }
      }
    }
    if(state.wade>.1&&!swim&&state.speed>4){
      // Into the water: a crown of spray, bigger the faster the car comes.
      const size=Math.min(1,state.speed/28);impact=Math.max(impact,size);
      for(let n=0;n<34;n++){
        const a=n/30*6.283,p=2+size*8*(.5+random()*.6),w=body.wheels[n%4],y=w.y-.2+lift(w.x,w.z);
        puff(3,w.x+Math.cos(a)*.6,y,w.z+Math.sin(a)*.6,Math.cos(a)*p+vx*.45,Math.sin(a)*p+vz*.45,2.5+size*5*random(),.30,.5+random()*.5,.6+random()*.4,1.8);
        for(let k=0;k<3;k++)pebble(3,w.x,y,w.z,Math.cos(a+k)*p*(.5+random()*.6)+vx*.5,4+random()*9*size,Math.sin(a+k)*p*(.5+random()*.6)+vz*.5);
      }
    }
    swim=state.wade>.1;
    if(state.speed<7||body.airborne||state.material==="grass"){
      slip=0;trail.fill(0);
      if(state.material==="grass"&&!body.airborne&&state.speed>9){
        elapsed+=dt;
        if(elapsed>.05){elapsed=0;const w=body.wheels[head%2];
          const tone=state.wade>0?3:off;
          puff(tone,w.x,w.y-.2+lift(w.x,w.z),w.z,vx*.2,vz*.2,.8,.24,.6,.8,1.5);
          pebble(tone,w.x,w.y+lift(w.x,w.z),w.z,vx*.3+(random()-.5)*4,2+random()*4,vz*.3+(random()-.5)*4);}
      }
      return;
    }
    slip=Math.min(1,Math.max(0,Math.abs(lateral)/state.speed-.055)*4);
    elapsed+=dt;travel+=state.speed*dt;
    const mark=travel>=.5, spray=elapsed>=.026-slip*.010;
    if(!mark&&!spray)return;
    const moved=travel;
    if(mark)travel=0;
    if(spray)elapsed=0;
    for(let k=0;k<2;k++){
      const wheel=body.wheels[k];
      if(!(wheel.load>0)){trail[k*4+3]=0;continue;}
      const up=lift(wheel.x,wheel.z), kind=sprayOf(wheel);
      if(mark){
        const t=k*4,foot=wheel.y-.48+up;
        if(slip>.12&&kind.mark>=0){
          const j=(stamp++%TRACKS)*9,joined=trail[t+3]>0;
          marks[j]=wheel.x;marks[j+1]=foot;marks[j+2]=wheel.z;marks[j+3]=(.22+slip*.70)*(kind.mark===3?.72:1)+kind.mark*2;
          marks[j+4]=joined?trail[t]:wheel.x-vx/state.speed*moved;
          marks[j+5]=joined?trail[t+1]:foot;
          marks[j+6]=joined?trail[t+2]:wheel.z-vz/state.speed*moved;
          marks[j+7]=.34+slip*.26;
        }
        trail[t]=wheel.x;trail[t+1]=foot;trail[t+2]=wheel.z;trail[t+3]=slip>.12&&kind.mark>=0?1:0;
      }
      if(!spray||kind.slides&&slip<.25)continue;
      const kick=lateral*(.34+random()*.22), jitter=(random()-.5)*4.2;
      // Loose clouds hang in the air; a straight run leaves only a thin veil.
      if(kind.tone===3){
        // A puddle is thrown out in two low sheets, one from each side of the car.
        // Deep water stands up higher and hangs longer.
        const side=k?1:-1,deep=swim?1.7:1,push=side*(4+random()*7)*Math.min(1.3,state.speed/26)*(swim?1.25:1);
        for(let n=0;n<(swim?4:2);n++)puff(3,wheel.x+x*side*.4-fx*random(),wheel.y-.25+up+(state.wade||0),wheel.z+z*side*.4-fz*random(),
          vx*.42+push*x,vz*.42+push*z,(2.2+random()*2.4)*deep,.50,.34+random()*.26,.42+random()*.22,2.6);
      } else puff(kind.tone,wheel.x-fx*.5,wheel.y-.15+up,wheel.z-fz*.5,vx*.16+(kick+jitter)*x,vz*.16+(kick+jitter)*z,
        (.9+random()*.8+slip*1.3),Math.min(.78,(.20+state.speed*.0040+slip*.36)*kind.cloud),.75+random()*.45+slip*.75,.68+slip*(1.3+random()*.9),1.7+slip*3.6);
      // Water leaves in a fan to both sides; clods and stones fly off the tyre.
      for(let shots=(.10+slip*.62)*kind.stones;random()<shots;shots--){
        const out=lateral*(.3+random()*.5)+(kind.tone===3?(k?1:-1)*(3+random()*7):0);
        pebble(kind.tone,wheel.x,wheel.y-.25+up,wheel.z,vx*.35+out*x-fx*random()*5,2.2+random()*4.5*(.5+slip),vz*.35+out*z-fz*random()*5);
      }
    }
  }
  return {data,marks,stones,step,reset,puff,scatter,get slip(){return slip;},get impact(){return impact;}};
}
