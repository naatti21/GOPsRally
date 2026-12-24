// Rules and physics of one run. No drawing, no clock and no Math.random: a seed repeats a run.
import {surface,frame,faceAt} from "./wave.mjs";
export const SPOTS=[
  {id:"glass",name:"Glass Morning",line:"Head-high, clean, forgiving",H:4.5,peel:9.6,g:9.8,hollow:[.05,.6],goals:[["score",20000],["tube",2],["spin",360]]},
  {id:"ember",name:"Ember Ledge",line:"Big barrels and an old pier",H:5.4,peel:10.4,g:9.8,hollow:[.2,.85],pier:true,goals:[["score",35000],["tube",5],["pier",1]]},
  {id:"ring",name:"Ring Swell",line:"Low gravity, plasma tide",H:6.2,peel:10.8,g:7.2,hollow:[.1,.8],space:true,goals:[["score",50000],["glide",4],["spin",720]]},
];
export const GOAL_TEXT={score:n=>`Score ${n.toLocaleString("en-US")}`,tube:n=>`${n} s in one tube`,spin:n=>`Land a ${n}`,pier:()=>"Shoot the pier",glide:n=>`Glide ${n} s in one flight`};
export const RUN_TIME=75;
export const MAX_MULT=10;
// Pier posts stand in a row across the wave.
export const PIER_GAP=4.6;
export const PIER_Z=1.5;
// The window to add the next trick shrinks as the multiplier grows.
export const comboWindow=m=>Math.max(1.2,3.5-.26*m);
export function random(seed){let s=seed>>>0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const clamp=(v,a,b)=>v<a?a:v>b?b:v, ease=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};

export function createRun(spot,seed=1){
  const rnd=random(seed),f={},q={},phase=rnd()*6;
  const s={
    spot,time:RUN_TIME,t:0,over:false,mode:"ride",
    xc:0,d:17,p:7.2,y:0,z:0,V:12,h:-.7,w:0,H:spot.H,k:spot.hollow[0],peel:spot.peel,
    vx:0,vy:0,vz:0,air:0,spin:0,spinV:0,flip:0,flips:0,flipT:0,glide:0,wing:0,hold:0,fresh:false,wasT:false,
    switch:1,yaw:0,stall:0,tube:0,tubeOut:0,covered:false,depth:0,safe:0,wipe:0,far:0,snapT:0,hi:0,peak:0,
    score:0,base:0,mult:0,comboT:0,names:[],used:{},
    best:{tube:0,spin:0,glide:0,pier:0,combo:0,air:0,shells:0,wipes:0},
    objects:[],events:[],nextX:70,pierAt:spot.pier?[RUN_TIME-24,RUN_TIME-54]:[],
    f,
  };
  const emit=(type,extra)=>s.events.push({type,...extra});
  function trick(name,points){
    const n=s.used[name]=(s.used[name]||0)+1;points=Math.round(points/n/10)*10;
    if(points<10)points=10;
    s.base+=points;s.mult=Math.min(MAX_MULT,s.mult+1);s.comboT=comboWindow(s.mult);s.names.push(name);emit("trick",{name,points});
  }
  function bank(){
    if(!s.mult)return;
    const total=s.base*s.mult;s.score+=total;s.best.combo=Math.max(s.best.combo,total);
    emit("bank",{total,mult:s.mult});s.base=0;s.mult=0;s.comboT=0;s.names=[];s.used={};
  }
  function wipe(why){
    if(s.safe>0||s.mode==="wipe")return false;
    if(s.mult>1)emit("lost",{total:s.base*(s.mult-1)});
    s.score+=s.base;s.base=0;s.mult=0;s.comboT=0;s.names=[];s.used={};
    s.mode="wipe";s.wipe=0;s.best.wipes++;s.tube=0;s.covered=false;s.wing=0;s.stall=0;
    surface(s.d,s.p,s.H,s.k,q);emit("wipe",{why});return true;
  }
  function respawn(){
    Object.assign(s,{mode:"ride",d:20,p:7,V:12.5,h:-.7,w:0,spin:0,spinV:0,flip:0,flipT:0,glide:0,wing:0,yaw:0,tube:0,tubeOut:0,safe:2.2,far:0,stall:0,hi:0});emit("respawn");
  }
  function spawn(){
    const r=rnd(),x=s.nextX;
    if(r<.42){ // a line of shells along the face, showing a good path
      const from=5+rnd()*1.2,up=rnd()<.5?1:-1,id=x;
      for(let i=0;i<7;i++)s.objects.push({kind:"shell",x:x+i*3.1,p:clamp(from+up*Math.sin(i/6*Math.PI)*1.7,4.4,7.7),set:id});
      s.nextX+=46;
    }else if(r<.68){ // an arch above the lip
      for(let i=0;i<7;i++)s.objects.push({kind:"shell",x:x+i*2.7,air:s.H*.3+Math.sin(i/6*Math.PI)*(spot.space?5:2.6),p:8,set:x});
      s.nextX+=44;
    }else{ // something to avoid
      s.objects.push({kind:rnd()<.5?"buoy":"crate",x,p:4.3+rnd()*2.6,turn:rnd()*6});
      s.nextX+=26+rnd()*16;
    }
  }
  const setCount={};
  function objects(){
    while(s.nextX<s.xc+s.d+95&&s.time>2)spawn();
    if(s.pierAt.length&&s.time<s.pierAt[0]){
      s.pierAt.shift();const x=s.xc+s.d+90;s.objects=s.objects.filter(o=>o.x<x-14);s.nextX=x+22;
      s.objects.push({kind:"pier",x});emit("pierAhead");
    }
    for(let i=s.objects.length-1;i>=0;i--){
      const o=s.objects[i],d=o.x-s.xc,rel=d-s.d;o.d=d;
      if(d<-22){s.objects.splice(i,1);continue;}
      if(o.kind==="pier"){
        if(rel<=0&&!o.done&&s.mode!=="wipe"){
          o.done=true;const n=(s.z-PIER_Z)/PIER_GAP,gap=Math.abs(n-Math.round(n))*PIER_GAP;
          if(gap<.62&&s.y<9.4){if(wipe("Hit the pier"))continue;}
          s.best.pier++;trick(s.covered?"Pier tube":"Pier shot",s.covered?1500:700);emit("pier");
        }
        continue;
      }
      if(d>75)continue;
      surface(d,o.p,s.H,s.k,q);o.z=q.z;o.y=q.y+(o.air||0);
      if(Math.abs(rel)>2.4||s.mode==="wipe")continue;
      const dist=Math.hypot(rel,o.z-s.z,o.y-s.y-(o.kind==="shell"?.8:.3));
      if(o.kind==="shell"){
        if(dist<1.9){
          s.objects.splice(i,1);s.best.shells++;s.base+=30;if(!s.mult)s.mult=1;s.comboT=Math.max(s.comboT,comboWindow(s.mult)*.6);
          setCount[o.set]=(setCount[o.set]||0)+1;emit("shell",{n:setCount[o.set]});
          if(setCount[o.set]===7)trick("Full string",400);
        }
      }else if(dist<1.05){if(wipe(o.kind==="buoy"?"Buoy to the shins":"Crate expectations")){o.hit=true;s.objects.splice(i,1);emit("smash",{d,y:o.y,z:o.z});}}
      else if(dist<2.1&&!o.near&&rel<0&&s.mode==="ride"){o.near=true;trick("Close shave",150);}
    }
  }
  function ride(dt,steer,hold){
    frame(s.d,s.p,s.H,s.k,f);
    const slope=f.ty,pocket=1-ease(16,44,s.d),upper=ease(4.3,6,s.p);
    const flat=1-ease(3.2,4.2,s.p);
    s.stall+=((hold?1:0)-s.stall)*Math.min(1,dt*8);
    // Steering: the nose follows the thumb and settles back to a level line.
    const want=steer?steer*(2.9+.05*s.V):clamp(-s.h*2.6,-2,2);
    s.w+=(want-s.w)*Math.min(1,dt*11);
    const before=s.h;s.h=clamp(s.h+s.w*dt,-1.25,1.32);if(s.h===1.32||s.h===-1.25)s.w=0;
    const rate=(s.h-before)/dt;
    let a=-spot.g*slope*Math.sin(s.h)*(s.h>0?.82:1.05)-.0125*s.V*s.V+.7+1.7*pocket*(.35+.65*upper);
    if(s.p<5.4&&rate>.4)a+=5.5*Math.min(1,rate/2);     // a bottom turn drives forward
    // Stalling bleeds speed but never stops the board; near the curl the wave shoves back.
    a-=.35*Math.abs(rate)*s.V/12+s.stall*7.5*ease(s.peel-3.5,s.peel+.5,s.V)+flat*4.5;
    if(s.V<15)a+=3*(1-ease(-3,3.5,s.d))*(1-s.stall)*(1-flat);
    s.V=clamp(s.V+a*dt,3.6,23);
    // Snap: a hard turn down from high on the face.
    s.snapT-=dt;if(s.h>.55)s.hi=.7;else s.hi-=dt;
    if(s.hi>0&&s.p>6.5&&rate<-1.6&&s.h<.1&&s.snapT<=0&&s.V>6.5&&!s.covered){s.snapT=1.1;s.hi=0;trick(s.p>7.4?"Lip snap":"Snap",120+s.V*12);emit("snap");}
    const vx=s.V*Math.cos(s.h);let up=s.V*Math.sin(s.h)-(.35+Math.max(0,8.5-s.V)*.35)*slope*(steer>0?.3:1);
    s.d+=(vx-s.peel)*dt;s.xc+=s.peel*dt;
    s.p+=up*dt/f.metric;
    surface(s.d,10,s.H,s.k,q);const tipZ=q.z,tipY=q.y;
    surface(s.d,8,s.H,s.k,q);const thrown=tipZ-q.z;
    const open=thrown<s.H*.27;
    if(!open&&s.p>6.7){s.p=6.7;if(s.h>0){s.h*=1-dt*9;s.w=Math.min(0,s.w);}}
    if(s.p<2.5){s.p=2.5;if(s.h<0)s.h*=1-dt*6;}
    if(open&&s.p>8.3){
      if(up>3.2){launch(vx,up);return;}
      s.p=8.3;s.h=Math.min(s.h,.1)-dt*3;
    }
    surface(s.d,s.p,s.H,s.k,q);s.y=q.y;s.z=q.z;
    // Inside the tube: the lip hangs in front of and over the rider.
    const cover=tipY<s.y+1.75&&tipY<s.H*.8&&s.z<tipZ-.2&&s.d<16;
    if(cover){
      if(!s.covered)emit("tubeIn");
      s.covered=true;s.tubeOut=0;s.tube+=dt;s.depth=1-ease(-3,7,s.d);
      s.base+=dt*(120+360*s.depth);if(!s.mult)s.mult=1;s.comboT=comboWindow(s.mult);
    }else if(s.covered){s.tubeOut+=dt;if(s.tubeOut>.28){
      s.covered=false;if(s.tube>.5){s.best.tube=Math.max(s.best.tube,s.tube);trick(s.tube>4?"Cathedral":s.tube>2?"Deep tube":"Tube",200+s.tube*180);emit("tubeOut",{time:s.tube});}
      s.tube=0;}}
    if(!cover&&s.z>tipZ-.6&&tipY<s.H*.3&&s.d<6)return void(wipe("Lip on the head")||(s.d=Math.max(s.d,9)));
    if(s.d<-4.5)return void(wipe("Eaten by the foam")||(s.d=-3,s.V=Math.max(s.V,13)));
    s.far=s.d>34?s.far+dt:0;
    if(s.d>60)s.d=60;
  }
  function launch(vx,up){
    s.mode="air";s.air=0;s.vx=Math.max(vx,s.peel*.8);s.vy=up*.82+1;s.spin=0;s.spinV=0;s.flip=0;s.flips=0;s.flipT=0;s.glide=0;s.wing=0;s.hold=0;s.fresh=false;s.peak=0;
    surface(s.d,8.3,s.H,s.k,q);s.y=q.y;s.z=q.z;s.lipY=q.y;s.vz=.5;emit("launch",{v:s.vy});
  }
  function fly(dt,steer,hold){
    s.air+=dt;s.xc+=s.peel*dt;
    // Tap flips, holding opens the wings.
    if(hold){if(!s.wasT)s.fresh=true;s.hold+=dt;}else{if(s.wasT&&s.fresh&&s.hold<.2&&s.flipT<=0){s.flipT=1;emit("flip");}s.hold=0;}
    const open=hold&&s.hold>.2&&s.flipT<=0;
    s.wing+=((open?1:0)-s.wing)*Math.min(1,dt*9);
    if(open){if(!s.glide)emit("wings");s.glide+=dt;}
    let g=spot.g*1.06;if(s.vy<0)g*=1-.86*s.wing;
    s.vy-=g*dt;if(s.wing>.1&&s.vy<-4.2)s.vy+=(-4.2-s.vy)*Math.min(1,dt*5*s.wing);
    s.y+=s.vy*dt;s.peak=Math.max(s.peak,s.y-s.lipY);
    s.vx+=((s.wing>.5?s.peel+2.2:s.vx)-s.vx)*Math.min(1,dt*1.5);
    s.d=Math.min(58,s.d+(s.vx-s.peel)*dt);
    if(s.flipT>0){const rate=Math.PI*2/(spot.space?.95:.78);s.flip+=rate*dt;if(s.flip>=Math.PI*2*(s.flips+1)){s.flips++;s.flip=Math.PI*2*s.flips;s.flipT=0;}}
    const top=s.wing>.4?4.4:9.4;
    if(steer)s.spinV+=(steer*top-s.spinV)*Math.min(1,dt*9);
    else{ // Without input the board eases to the nearest straight landing.
      const near=Math.round(s.spin/Math.PI+Math.sign(s.spinV)*Math.min(.32,Math.abs(s.spinV)*.045))*Math.PI;
      s.spinV+=(clamp((near-s.spin)*8,-7,7)-s.spinV)*Math.min(1,dt*10);
    }
    s.spin+=s.spinV*dt;
    // Drift from the lip out over the face.
    surface(s.d,6.6,s.H,s.k,q);s.vz+=(clamp((q.z-s.z)*1.3,-2,3.2)-s.vz)*Math.min(1,dt*3);s.z+=s.vz*dt;
    faceAt(s.d,s.z,s.H,s.k,q);
    if(s.vy<0&&s.y<=q.y)land(q.p);
  }
  function land(p){
    const half=Math.round(s.spin/Math.PI),off=Math.abs(s.spin-half*Math.PI),turned=s.flip-Math.PI*2*s.flips;
    s.p=clamp(p,4.2,8);
    if(s.d<2.5){s.mode="ride";if(!wipe("Landed in the pit")){s.d=9;}else return;}
    if(turned>.9&&turned<5.4){s.mode="ride";if(wipe("Half a flip"))return;}
    if(off>1.05){s.mode="ride";if(wipe("Landed sideways"))return;}
    const deg=Math.abs(half)*180,clean=off<.42&&turned<.05;
    const parts=[];let pts=80+s.air*110+s.peak*45;
    if(s.flips){parts.push(s.flips>1?"Double flip":"Flip");pts+=600*s.flips*s.flips;}
    if(deg){parts.push(String(deg));pts+={180:180,360:520,540:950,720:1600}[deg]||1600+(deg-720)*4;}
    if(s.glide>.5){parts.push("Glide");pts+=s.glide*320;}
    if(!parts.length)parts.push(s.air>1.5?"Big air":"Air");
    s.best.spin=Math.max(s.best.spin,deg);s.best.glide=Math.max(s.best.glide,s.glide);s.best.air=Math.max(s.best.air,s.air);
    if(half%2)s.switch=-s.switch;
    s.yaw=s.spin-half*Math.PI;s.V=clamp(Math.hypot(s.vx,s.vy*.75)*(clean?1:.72),9,20);s.h=-Math.min(1,Math.max(.35,-s.vy/12));s.w=0;
    s.mode="ride";s.spin=0;s.flip=0;s.flips=0;s.flipT=0;s.wing=0;s.hi=0;
    trick(parts.join(" "),pts*(clean?1.15:.7));emit("land",{clean});
  }
  s.step=(dt,input)=>{
    if(s.over)return;
    const steer=(input.left?1:0)-(input.right?1:0),hold=!!input.act;
    s.t+=dt;s.time-=dt;s.safe=Math.max(0,s.safe-dt);s.yaw*=Math.exp(-dt*7);
    const wave=Math.sin(s.t*.23+phase)*.5+.5+.18*Math.sin(s.t*.61+phase*2);
    s.k=clamp(spot.hollow[0]+(spot.hollow[1]-spot.hollow[0])*wave,0,1);
    s.H=spot.H*(1+.07*Math.sin(s.t*.31+phase));s.peel=spot.peel*(1+.05*Math.sin(s.t*.4));
    if(s.mode==="ride")ride(dt,steer,hold);
    else if(s.mode==="air")fly(dt,steer,hold);
    else{s.wipe+=dt;s.xc+=s.peel*dt;s.d-=dt*(3+s.wipe*5);if(s.wipe>1.5&&s.time>0)respawn();}
    s.wasT=hold;
    objects();
    if(s.mode==="ride"&&!s.covered&&s.mult){s.comboT-=dt;if(s.comboT<=0)bank();}
    // The horn lets a flight or a tube finish.
    if(s.time<=0&&((s.mode==="ride"&&!s.covered)||s.time<-9)||s.time<=0&&s.mode==="wipe"){bank();s.score=Math.round(s.score);s.over=true;emit("over");}
  };
  return s;
}
export function goalsMet(s){return s.spot.goals.map(([k,n])=>k==="score"?s.score>=n:s.best[k]>=n);}

// A simple rider for the title screen and the tests.
export function createBot(seed=3,skill=1){
  const rnd=random(seed);let plan="drop",flip=false,spin=1,glide=false,leave=0;
  return s=>{
    const o={left:false,right:false,act:false};
    if(s.mode==="air"){
      if(s.air<.05){flip=rnd()<.35*skill;glide=!flip&&rnd()<.5;spin=rnd()<.5?1:-1;}
      const falling=s.vy<0,near=falling&&s.y-s.lipY<1.2;
      if(flip&&s.air>.12&&s.air<.2&&s.vy>5)o.act=true;
      else if(glide&&s.vy<2)o.act=true;
      const target=s.vy>3||glide?Math.PI*(s.spot.space?2:1)*.8:0;
      if(!near&&!flip&&Math.abs(s.spin)<target)o[spin>0?"left":"right"]=true;
      plan="drop";return o;
    }
    if(s.mode!=="ride")return o;
    if(s.tube>3.5)leave=6;leave-=1/60;
    if(s.d<(leave>0?17:s.k>.45?10:6)){ // tube: hold a line through the middle, then run for the shoulder
      const e=(5.7-s.p)*.6-s.h;if(e>.12)o.left=true;else if(e<-.12)o.right=true;o.act=leave<=0&&s.d>7&&s.k>.5&&s.V>s.peel;return o;
    }
    if(s.d>30)o.act=true;
    if(plan==="drop"){if(s.h>-.8)o.right=true;if(s.p<4.7)plan="climb";}
    else{if(s.h<1.15)o.left=true;if(s.p>7.6&&s.V*Math.sin(s.h)<3.4){plan="drop";}if(s.h<-.2&&s.p>6.8)plan="drop";}
    return o;
  };
}
