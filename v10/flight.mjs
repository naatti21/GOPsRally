// The camera helicopter. Its line over the road is worked out when a course opens:
// the road itself smoothed until a helicopter could fly it, so it cuts the corners.
// Speed follows the car softly, and every lean comes from how the path really
// bends and quickens. Drawing only; nothing here is read by the simulation.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const smoother=t=>{const k=clamp(t,0,1);return k*k*k*(k*(6*k-15)+10);};
const FLIGHTS=[[.07,.40,1],[.55,.88,-1]], STEP=10, SPREAD=100, LEAD=92, SIDE=17, UP=15, G=9.81, COME=12, GO=13, FAR=230;
export function createFlight(){
  const data=new Float32Array(8),o={x:0,y:0,z:0,vx:0,vy:0,vz:0,heading:0,spin:0,pitch:0,roll:0,on:false,away:0};
  const lines={};let course=null,time=0,u=0,pace=0,phase=0,leaving=-1,side=1,lastS=0,dx=0,dz=0,ax=0,az=0,fresh=0,from=[0,0],lift=0,ground=0,beat=0;
  function reset(){o.on=false;}
  // One side of the road as points every STEP metres: x, z and height to fly at.
  function plan(side){
    const {land,surface}=course,lap=surface.lap,n=Math.round(lap/STEP),raw=[],reach=Math.ceil(SPREAD*2.6/STEP);
    for(let i=0;i<n;i++){const p=surface.track.centerline(i/n*lap);raw.push([p.x+Math.cos(p.theta)*side*SIDE,p.z-Math.sin(p.theta)*side*SIDE,land.height(p.x,p.z)]);}
    const soft=(list,wide)=>list.map((_,i)=>{const sum=list[0].map(()=>0);let all=0;for(let k=-reach;k<=reach;k++){const w=Math.exp(-((k*STEP/wide)**2)/2),q=list[(i+k+n*4)%n];all+=w;q.forEach((v,j)=>sum[j]+=v*w);}return sum.map(v=>v/all);});
    const path=soft(raw,SPREAD),high=path.map(([x,z],i)=>[Math.max(raw[i][2],land.height(x,z),land.height(x+18,z),land.height(x-18,z),land.height(x,z+18),land.height(x,z-18))]);
    const top=high.map((_,i)=>[Math.max(...[-4,-3,-2,-1,0,1,2,3,4].map(k=>high[(i+k+n)%n][0]))]),calm=soft(top,34);
    return path.map(([x,z],i)=>[x,z,calm[i][0]+UP]);
  }
  // Smooth in place, speed and lean: a uniform cubic B-spline.
  const on=(list,s)=>{
    const n=list.length,f=((s/course.surface.lap)%1+1)%1*n,i=Math.floor(f),t=f-i,w=[(1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6];
    return [0,1,2].map(k=>w.reduce((sum,v,j)=>sum+v*list[(i+j-1+n)%n][k],0));
  };
  // Where it comes from or goes to, seen from the road at s: one fixed direction.
  const aside=(s,side,ahead)=>{const p=course.surface.track.centerline((s%course.surface.lap+course.surface.lap)%course.surface.lap),c=Math.cos(p.theta),n=Math.sin(p.theta);return [c*side*FAR+n*ahead,-n*side*FAR+c*ahead];};
  function step(state,s,dt){
    if(!course||s==null||!(dt>0))return;
    time+=dt;
    const {surface}=course,lap=surface.lap,part=s/lap,leg=FLIGHTS.find(([a,b])=>part>a&&part<b);
    const moved=((s-lastS+lap*1.5)%lap)-lap/2;lastS=s;
    if(o.on&&Math.abs(moved)>25)reset();
    if(!o.on){
      if(!leg)return;
      side=leg[2];
      Object.assign(o,{on:true,spin:0,pitch:0,roll:0});u=s+LEAD;pace=state.speed;phase=0;leaving=-1;fresh=2;lift=0;ground=-1e9;beat=1;from=aside(s+LEAD+COME*30,side,-60);dx=dz=ax=az=0;
    }
    if(!leg&&leaving<0&&phase>=COME){leaving=0;from=aside(u+40,side,120);}
    phase+=dt;if(leaving>=0){leaving+=dt;if(leaving>GO){reset();return;}}
    // Its own speed: the car's, softened, plus a gentle pull back to its place.
    const gap=((s+LEAD-u+lap*2.5)%lap)-lap/2;
    pace+=(clamp(state.speed*.97+gap*.45,-6,62)-pace)*(1-Math.exp(-dt*.75));u+=pace*dt;
    const list=lines[side],[px,pz,py]=on(list,u);
    // Comes from beyond the trees on its own side and goes back there.
    const out=leaving>=0?smoother(leaving/GO):1-smoother(phase/COME);
    const x=px+from[0]*out+Math.sin(time*.47)*1.1,z=pz+from[1]*out+Math.cos(time*.39)*1.1;let y=py+out*46;
    // Hills and trees on the way in and out.
    beat+=dt;if(beat>.12){beat=0;ground=-1e9;for(const t of [-.6,0,.8,1.8])ground=Math.max(ground,course.land.height(x+o.vx*t,z+o.vz*t));}
    lift+=(Math.max(0,ground+16-y)-lift)*(1-Math.exp(-dt*1.6));y+=lift+Math.sin(time*.83)*.45+Math.sin(time*.31)*.6;
    if(!fresh){
      const vx=(x-o.x)/dt,vz=(z-o.z)/dt,k=1-Math.exp(-dt*5);
      if(fresh===0&&(dx||dz)){ax+=((vx-dx)/dt-ax)*k;az+=((vz-dz)/dt-az)*k;}
      dx=vx;dz=vz;o.vx=vx;o.vy=(y-o.y)/dt;o.vz=vz;
    }else{fresh--;o.heading=Math.atan2(-from[0],-from[1]);}
    Object.assign(o,{x,y,z});
    const c=Math.cos(o.heading),n=Math.sin(o.heading),along=o.vx*n+o.vz*c,across=o.vx*c-o.vz*n,ease=1-Math.exp(-dt*3.2);
    o.pitch+=(clamp((ax*n+az*c)/G+along*.0048,-.40,.55)+Math.sin(time*.9)*.012-o.pitch)*ease;
    o.roll+=(clamp((ax*c-az*n)/G+across*.0048,-.80,.80)+Math.sin(time*.73+2)*.016-o.roll)*ease;
    // Nose along the way it flies, part of the way round to the car for the camera.
    const speed=Math.hypot(o.vx,o.vz),way=speed>7?Math.atan2(o.vx,o.vz):o.heading,look=Math.atan2(state.x-x,state.z-z);
    const wanted=way+(1-out)*clamp(turn(way,look),-1.1,1.1)*.55;
    o.spin+=(clamp(turn(o.heading,wanted)*1.4,-.7,.7)-o.spin)*(1-Math.exp(-dt*2));o.heading+=o.spin*dt;
    o.away=Math.hypot(x-state.x,z-state.z);
    data.set([x,y,z,1.35,Math.cos(o.heading),Math.sin(o.heading),o.pitch,o.roll]);
  }
  return {data,step,reset,// Both lines are worked out here, while the course loads: they would cost a frame or two on the road.
    load(next){course=next;for(const [,,side] of FLIGHTS)lines[side]=plan(side);reset();},get shown(){return o.on?o:null;}};
}
