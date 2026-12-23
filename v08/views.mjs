// Two ways to look at the same drive. "chase" turns softly with the car.
// "hero" shows off the car behind the menu.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const turnTo=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

const offset=(axis,eye)=>-(axis[0]*eye[0]+axis[1]*eye[1]+axis[2]*eye[2]);

export function createViews(){
  const view={matrix:new Float32Array(16),eye:[0,0,0],right:[1,0,0],up:[0,1,0],forward:[0,0,1],
    tanX:1,tanY:1,far:0,minX:0,maxX:0,minZ:0,maxZ:0};
  let owner=null,angle=0,push=0,shake=0,clock=0;
  const target=[0,0,0];
  function step(state,dt,impact){
    if(owner!==state){owner=state;angle=state.theta;push=0;shake=0;}
    const speed=Math.max(.1,state.speed), moving=clamp((speed-6)/12,0,1);
    const course=Math.atan2(state.vx,state.vz);
    const reverse=Math.cos(turnTo(state.theta,course))<0?0:1;
    const wanted=state.theta+turnTo(state.theta,course)*.55*moving*reverse;
    angle+=turnTo(angle,wanted)*(1-Math.exp(-dt*(2.1+1.5*moving)));
    push+=(clamp(state.speed/55,0,1)-push)*(1-Math.exp(-dt*1.6));
    shake=Math.max(shake*Math.exp(-dt*7),impact*.55);clock+=dt;
  }
  function perspective(tan,aspect,far,ox,oy){
    const {eye,right,up,forward,matrix:m}=view,near=1;
    const f=Math.hypot(target[0]-eye[0],target[1]-eye[1],target[2]-eye[2]);
    for(let i=0;i<3;i++)forward[i]=(target[i]-eye[i])/f;
    const flat=Math.hypot(forward[0],forward[2]);
    right[0]=forward[2]/flat;right[1]=0;right[2]=-forward[0]/flat;
    up[0]=-forward[1]*forward[0]/flat;up[1]=flat;up[2]=-forward[1]*forward[2]/flat;
    const tx=tan*aspect,a=(far+near)/(far-near),b=-2*far*near/(far-near);
    const dr=offset(right,eye),du=offset(up,eye),df=offset(forward,eye);
    for(let i=0;i<3;i++){
      m[i*4]=right[i]/tx+ox*forward[i];m[i*4+1]=up[i]/tan+oy*forward[i];m[i*4+2]=a*forward[i];m[i*4+3]=forward[i];
    }
    m[12]=dr/tx+ox*df;m[13]=du/tan+oy*df;m[14]=a*df+b;m[15]=df;
    view.tanX=tx;view.tanY=tan;view.far=far;
    // Ground area to keep: the eye plus the far corners.
    const w=tx*(1+Math.abs(ox))*far;
    view.minX=view.maxX=eye[0];view.minZ=view.maxZ=eye[2];
    for(let side=-1;side<=1;side+=2){
      const x=eye[0]+forward[0]/flat*far+right[0]*w*side,z=eye[2]+forward[2]/flat*far+right[2]*w*side;
      view.minX=Math.min(view.minX,x);view.maxX=Math.max(view.maxX,x);view.minZ=Math.min(view.minZ,z);view.maxZ=Math.max(view.maxZ,z);
    }
  }
  function chase(state,height,ground,aspect,far=250){
    const tall=aspect<1, back=(tall?23.5:17.5)+push*4.5, high=(tall?14.5:8.6)+push*1.2, rise=high+(5.3-high)*ground.duck;
    const fx=Math.sin(angle),fz=Math.cos(angle),lead=tall?11:9;
    const jolt=shake*Math.sin(clock*47);
    view.eye[0]=state.x-fx*back;view.eye[2]=state.z-fz*back;
    const y=height*.45+ground.car*.55;
    view.eye[1]=Math.max(y+rise+jolt,ground.eye(view.eye[0],view.eye[2])+3.5);
    target[0]=state.x+fx*lead;target[1]=y+(tall?.6:1.2)+jolt*.5;target[2]=state.z+fz*lead;
    perspective((tall?.70:.50)+push*.055,aspect,far,0,tall?.10:0);
  }
  function hero(state,height,ground,aspect,time){
    const tall=aspect<.8, swing=state.theta+2.45+Math.sin(time*.22)*.30, back=tall?11.8:12.4;
    view.eye[0]=state.x+Math.sin(swing)*back*-1;view.eye[2]=state.z+Math.cos(swing)*back*-1;
    view.eye[1]=Math.max(height+3.5,ground.eye(view.eye[0],view.eye[2])+1.2);
    target[0]=state.x;target[1]=height-.1;target[2]=state.z;
    perspective(tall?.62:.40,aspect,250,tall?0:aspect>1.2?.36:0,tall?.50:.02);
  }
  return {view,step,chase,hero};
}
