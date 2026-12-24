// Flight, near misses and scoring. No drawing and no clock: the same steps give the same flight.
import {centre,floorY,width,SECTIONS,TOWERS,clamp,mix,smooth} from "./world.mjs";
export const STEP=1/120;
export const FINISH=5760;
const hypot=Math.hypot;
// Everything that is not in the height field is a chain of round bars: arches, bridges, cables.
export function createProps(world){
  const bars=[],props=[],add=(kind,list,r,name)=>{const p={kind,r,name,points:list,taken:false};props.push(p);for(let i=1;i<list.length;i++)bars.push({a:list[i-1],b:list[i],r,p});};
  const wallAt=(z,side,y)=>{const c=centre(z);let d=4;while(d<240&&world.height(c+side*d,z)<y)d+=2;return c+side*d;};
  for(const [z,up,r,name] of [[2590,64,7,"Under the arch"],[3330,46,6,"Under the low arch"]]){
    const y=floorY(z)+up,l=wallAt(z,-1,y-14)-8,h=wallAt(z,1,y-14)+8,pts=[];for(let i=0;i<=10;i++){const t=i/10;pts.push([mix(l,h,t),y-16+Math.sin(t*3.1416)*26+(i%2)*2,z+Math.sin(i*2.1)*4]);}add("arch",pts,r,name);}
  for(const [z,up,name] of [[2770,92,"Rope bridge"],[3600,58,"Footbridge"]]){const y=floorY(z)+up,l=wallAt(z,-1,y)-3,h=wallAt(z,1,y)+3,pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push([mix(l,h,t),y-Math.sin(t*3.1416)*9,z]);}add("bridge",pts,1.1,name);}
  {const pts=[];for(let i=0;i<=7;i++){const z=3960+i*170;pts.push([centre(3960)*(1-i/7)+(centre(5150)-60)*i/7+24,Math.max(floorY(z)+52,world.height(centre(z)+24,z)+44),z]);}add("cable",pts,.35,"Cable car");}
  return {props,bars,falls:world.falls};
}
// Modes: "line" scores closeness, "gates" is rings against the clock, "nerve" ends when you stay clear of the mountain, "free" has an engine and no end.
export function createRun(world,start=0,scenery=createProps(world),{mode:game="line",rings=null,found=0}={}){
  const {bars,props}=scenery,n=[0,1,0];
  const s={t:0,x:centre(start),y:0,z:start,a:0,g:-.25,bank:0,v:34,ix:0,iy:0,vx:0,vy:0,vz:0,scenery,game,rings,ring:0,ringsHit:0,streak:0,clock:0,splits:[],over:0,nerve:1,lap:0,dist:0,found,boost:0,
    clear:99,side:0,score:0,line:0,mult:1,hold:0,best:{line:0,close:99,speed:0,time:0},hits:0,scraped:0,section:0,mode:"fly",events:[],done:false,dead:0,passed:new Set(),low:0};
  const emit=(type,e)=>s.events.push({type,...e});
  const heading=z=>Math.atan2(centre(z+60)-centre(z),60);
  function place(z){s.z=z;s.x=centre(z);s.y=Math.max(floorY(z),world.height(s.x,z))+(z<20?5:42);s.a=heading(z);s.g=z<20?.02:-.38;s.v=z<20?30:52;s.bank=0;s.trim=-.34;s.mode="fly";s.line=0;s.mult=1;s.hold=0;s.grace=1.2;s.dead=0;s.clear=99;}
  function put(x,y,z,a,g,v){place(z);Object.assign(s,{x,y,z,a,g,v});}
  place(start);
  s.restart=()=>{
    if(game==="gates"&&s.ring>0){const q=rings[s.ring-1];put(q.x,q.y,q.z,q.a,q.g,Math.max(46,s.sp||0));s.grace=.8;emit("restart");return;}
    if(game==="free"&&s.safe){const [x,y,z,a]=s.safe;put(x,Math.max(y,world.height(x,z)+30),z,a,0,48);s.grace=2;emit("restart");return;}
    if(game==="gates"){place(start);emit("restart");return;}
    let z=0;for(const q of SECTIONS)if(q.z<=s.z)z=q.z;place(z);emit("restart");};
  function bank(){if(s.line>0){const got=Math.round(s.line*s.mult);s.score+=got;s.best.line=Math.max(s.best.line,got);if(got>=150)emit("bank",{got,mult:s.mult});}s.line=0;s.mult=1;}
  function crash(why){s.mode="crash";s.dead=0;if(!s.over)s.hits++;s.why=why;if(game==="nerve")s.over=.01;const lost=Math.round(s.line*s.mult);s.line=0;s.mult=1;emit("crash",{why,lost,v:s.v});}
  // Distance to the nearest solid thing around the flyer, and on which side it is.
  function sense(){
    const h=world.height(s.x,s.z);world.normal(s.x,s.z,n);let d=(s.y-h)*n[1],side=0;const rx=-Math.cos(s.a),rz=Math.sin(s.a);
    for(const q of [-1,1])for(let r=3;r<27;r+=3){const hh=world.height(s.x+rx*q*r,s.z+rz*q*r);if(hh>s.y){const prev=world.height(s.x+rx*q*(r-3),s.z+rz*q*(r-3)),w=r-3+3*clamp((s.y-prev)/(hh-prev||1),0,1);if(w<d){d=w;side=q;}break;}}
    let what="ground";
    world.around(s.x,s.z,t=>{const top=t[1]+t[3],y=clamp((top-s.y)/t[3],0,1),r=y>0?.24*t[3]*y:0,e=hypot(s.x-t[0],s.z-t[2],Math.max(0,s.y-top))-r;if(e<d){d=e;what="tree";side=0;}});
    if(s.z>5000)for(const [x,y,z,w,l,h] of world.houses){const e=hypot(Math.max(0,Math.abs(s.x-x)-w/2),Math.max(0,s.y-y-h-w*.3),Math.max(0,Math.abs(s.z-z)-l/2));if(e<d){d=e;what="house";side=0;}}
    for(const b of bars){if(Math.abs((b.a[2]+b.b[2])/2-s.z)>110)continue;const ax=b.b[0]-b.a[0],ay=b.b[1]-b.a[1],az=b.b[2]-b.a[2],px=s.x-b.a[0],py=s.y-b.a[1],pz=s.z-b.a[2],t=clamp((px*ax+py*ay+pz*az)/(ax*ax+ay*ay+az*az),0,1),e=hypot(px-ax*t,py-ay*t,pz-az*t)-b.r;if(e<d){d=e;what=b.p.kind;side=0;}}
    s.what=what;s.side=side;return d;
  }
  s.sense=sense;
  // After a crash the body keeps bouncing down the slope until the restart.
  function tumble(dt){
    s.vy-=22*dt;const drag=1-dt*.45;s.vx*=drag;s.vz*=drag;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;const h=world.height(s.x,s.z)+.9;if(s.y>=h)return;
    s.y=h;const q=world.normal(s.x,s.z,n),vn=s.vx*q[0]+s.vy*q[1]+s.vz*q[2];if(vn>=0)return;
    const e=vn<-5?1.45:1;s.vx=(s.vx-q[0]*vn*e)*.86;s.vy=(s.vy-q[1]*vn*e)*.86;s.vz=(s.vz-q[2]*vn*e)*.86;if(vn<-5)emit("thud",{hit:-vn});
  }
  const px={x:0,y:0,z:0};
  s.step=(dt,ix,iy,boost=0)=>{
    if(s.done)return;s.t+=dt;if(game==="gates"&&!s.over)s.clock+=dt;
    if(s.over&&s.mode!=="canopy"){s.over+=dt;if(s.over>(s.mode==="crash"?1.7:1.9)){s.done=true;emit("finish");return;}}
    px.x=s.x;px.y=s.y;px.z=s.z;
    if(s.mode==="crash"){s.dead+=dt;tumble(dt);return;}
    s.grace=Math.max(0,s.grace-dt);
    if(s.mode==="canopy"){s.dead+=dt;s.v+=(11-s.v)*Math.min(1,dt*1.6);s.g+=(-.32-s.g)*Math.min(1,dt*1.5);s.bank+=(ix*.5-s.bank)*Math.min(1,dt*2);s.a-=Math.sin(s.bank)*.5*dt;move(dt);const floor=Math.max(0,world.height(s.x,s.z))+1.2;if(s.y<floor){s.y=floor;}if(s.dead>6.5){s.done=true;emit("finish");}return;}
    s.best.time+=dt;const k=1-Math.exp(-dt*7);s.ix+=(clamp(ix,-1,1)-s.ix)*k;s.iy+=(clamp(iy,-1,1)-s.iy)*k;
    s.bank+=(s.ix*1.2-s.bank)*(1-Math.exp(-dt*4.2));s.a-=Math.sin(s.bank)*(.95+18/s.v)*.72*dt;
    // Diving buys speed, pulling up spends it. Slow wings cannot hold the nose up.
    // High above the mountain the suit sinks faster, so letting go brings you back to where the flying is.
    const free=game==="free",trim=s.trim=free?-.30:-.34-.20*smooth(30,110,s.y-world.height(s.x,s.z));s.boost+=((free&&boost?1:0)-s.boost)*(1-Math.exp(-dt*5));
    const lift=smooth(27,48,s.v),want=s.iy>0?mix(trim,-1.12,s.iy):mix(trim,mix(.22,.80,s.boost),-s.iy*lift);
    s.g+=(want-s.g)*(1-Math.exp(-dt*2.7));
    s.v+=(s.boost*(17-Math.max(0,s.v-58)*.8)-Math.sin(s.g)*15.5-.00205*s.v*s.v-Math.abs(Math.sin(s.bank))*1.2)*dt;s.v=clamp(s.v,22,92);
    move(dt);s.dist+=s.v*dt;
    if(rings&&game==="gates"&&!s.over)gates();if(rings&&game==="free")hunt();
    const d=s.clear=sense();s.best.speed=Math.max(s.best.speed,s.v);
    if(d<1.05&&s.grace<=0){
      if(s.what!=="ground")return crash(s.what==="tree"?"Timber":s.what==="house"?"Nobody home":s.what==="cable"?"Out of order":s.what==="bridge"?"Mind the gap":"Arch enemy");
      const vn=-(s.vx*n[0]+s.vy*n[1]+s.vz*n[2]);
      if(s.side||vn>11||n[1]<.45)return crash(s.side?"Wall":vn>25?"Crater":"Pull up");
      // A shallow touch only scrapes: the snow or grass throws you off again.
      s.y=world.height(s.x,s.z)+1.15/n[1];s.g=Math.max(s.g,Math.asin(clamp(-(Math.sin(s.a)*n[0]+Math.cos(s.a)*n[2])/hypot(n[1],Math.sin(s.a)*n[0]+Math.cos(s.a)*n[2]),-1,1))+.10);s.v*=1-1.1*dt;s.scraped+=dt;if(s.t-(s.lastScrape||-9)>.35)emit("scrape");s.lastScrape=s.t;
    }else if(d<1.05)s.y+=20*dt;
    if(game==="free"){if(d>18&&s.t-(s.safeT||-9)>1.5){s.safeT=s.t;s.safe=s.next;s.next=[s.x,s.y,s.z,s.a];}if(d<4&&d>1.05&&s.t-(s.lastClose||-9)>1.4){s.lastClose=s.t;emit("close",{d,side:s.side});}return;}
    if(game==="gates"){s.sp=s.v;if(s.z>FINISH+120&&!s.over)s.over=.01;return;}
    if(game==="nerve"){
      // Nerve runs out in clear air and comes back beside rock, snow and trees. Every trip down the mountain drains it faster.
      const q=1-Math.min(1,d/14);s.nerve=clamp(s.nerve+(d<14?.10+.75*q*q:s.t<5?0:-(.105+.03*s.lap)*(1+Math.min(1,s.t/150)*.5))*dt,0,1);if(d<4&&d>1.05&&s.t-(s.lastClose||-9)>1.4){s.lastClose=s.t;emit("close",{d,side:s.side});}if(d>1.05)s.best.close=Math.min(s.best.close,d);
      if(s.nerve<=0){s.why="Lost your nerve";s.over=.01;s.mode="canopy";s.dead=0;s.g=.15;emit("canopy");return;}
      const i=SECTIONS.findLastIndex(q=>s.z>=q.z);if(i>s.section){s.section=i;emit("section",{name:SECTIONS[i].name,i});}
      if(s.z>5560){s.lap++;const v=s.v;place(0);s.v=Math.max(40,v*.8);s.section=0;s.grace=2;emit("lap",{lap:s.lap});}return;
    }
    // Closer is worth more. The line is banked once you have been clear of things for a moment.
    if(d<14&&s.t>2){const q=1-d/14;s.line+=(20+260*q*q)*(s.v/60)*dt;s.hold=1.15;s.low+=dt;if(s.low>1.6){s.low=0;s.mult=Math.min(9,s.mult+1);emit("mult",{mult:s.mult});}if(d<4&&d>1.05&&s.t-(s.lastClose||-9)>1.4){s.lastClose=s.t;s.line+=60;emit("close",{d,side:s.side});}if(d>1.05)s.best.close=Math.min(s.best.close,d);}
    else{s.hold-=dt;if(s.hold<=0){s.low=0;bank();}}
    for(const p of props){if(s.passed.has(p)||p.kind==="cable")continue;const z=p.points[0][2];if(s.z>z){s.passed.add(p);const q=p.points;let y=1e9;for(let i=1;i<q.length;i++)if((q[i][0]-s.x)*(q[i-1][0]-s.x)<=0)y=mix(q[i-1][1],q[i][1],(s.x-q[i-1][0])/(q[i][0]-q[i-1][0]||1));if(y<1e8&&s.y<y){s.line+=350;s.hold=1.6;emit("under",{name:p.name});}}}
    for(const q of TOWERS)if(!s.passed.has(q)&&s.z>q.z){s.passed.add(q);const e=Math.abs(s.x-q.x)-q.r;if(e<16&&s.y<floorY(q.z)+q.h){s.line+=120;s.hold=1.4;emit("tower",{d:e});}}
    const i=SECTIONS.findLastIndex(q=>s.z>=q.z);if(i>s.section){s.section=i;emit("section",{name:SECTIONS[i].name,i});}
    if(s.z>FINISH||(s.z>5560&&s.y<26)){bank();s.mode="canopy";s.dead=0;s.g=.15;s.y=Math.max(s.y,34);emit("canopy");}
  };
  // A ring counts when the flight crosses its plane inside the hoop. A miss costs three seconds.
  function gates(){
    const q=rings[s.ring],nx=Math.sin(q.a)*Math.cos(q.g),ny=Math.sin(q.g),nz=Math.cos(q.a)*Math.cos(q.g),a=(px.x-q.x)*nx+(px.y-q.y)*ny+(px.z-q.z)*nz,b=(s.x-q.x)*nx+(s.y-q.y)*ny+(s.z-q.z)*nz;let hit=null;
    if(a<=0&&b>0){const t=a/(a-b),e=hypot(mix(px.x,s.x,t)-q.x,mix(px.y,s.y,t)-q.y,mix(px.z,s.z,t)-q.z);if(e<q.r+.5)hit=true;else if(e<240)hit=false;}else if(s.z>q.z+70)hit=false;
    if(hit===null)return;s.ring++;if(hit){s.ringsHit++;s.streak++;s.v=Math.min(92,s.v+3.2);}else{s.streak=0;s.clock+=3;}
    s.splits.push(s.clock);emit("ring",{hit,i:s.ring-1,streak:s.streak,split:s.clock,x:q.x,y:q.y,z:q.z});if(s.ring>=rings.length)s.over=.01;
  }
  function hunt(){rings.forEach((q,i)=>{if(!(s.found>>i&1)&&hypot(s.x-q.x,s.y-q.y,s.z-q.z)<q.r+1.5){s.found|=1<<i;emit("star",{i,name:q.name,x:q.x,y:q.y,z:q.z});}});}
  function move(dt){const c=Math.cos(s.g);s.vx=Math.sin(s.a)*c*s.v;s.vy=Math.sin(s.g)*s.v;s.vz=Math.cos(s.a)*c*s.v;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
    if(game==="free"){const e=s.x<-1250||s.x>1250||s.z<70||s.z>6350;if(e){const t=Math.atan2(clamp(s.x,-1000,1000)-s.x,clamp(s.z,400,6000)-s.z),q=Math.atan2(Math.sin(t-s.a),Math.cos(t-s.a));s.a+=clamp(q,-1,1)*dt*2.4;s.x=clamp(s.x,-1420,1420);s.z=clamp(s.z,12,6560);}s.y=Math.min(s.y,2950);return;}
    // The valley closes softly at its outer edge.
    const o=s.x-centre(s.z),lim=900;if(Math.abs(o)>lim){const t=Math.atan2(-o,400);s.a+=(t-s.a)*dt;}}
  return s;
}
// A pilot who follows the middle of the route at a chosen height: the partner with the smoke, and the test flights.
export function createPilot(world,height=16,wander=0){
  let k=0,tx=0;const at=typeof height==="function"?height:()=>height;
  return s=>{const height=at(s.z);
    const look=s.v*1.1;
    if(k++%6===0){let best=1e9;const w=Math.min(90,width(s.z+look)*.9);
      for(let i=-6;i<=6;i++){const end=centre(s.z+look*2)+wander*Math.sin(s.z/170)+i*w/6,x0=s.x;let cost=Math.abs(i)*2.2;
        for(let q=.15;q<=1.01;q+=.07){const z=s.z+look*2*q,x=mix(x0+Math.tan(clamp(s.a,-1.2,1.2))*look*2*q*(1-q)*.6,end,q*(2-q)),over=Math.max(world.height(x,z),world.height(x+7,z),world.height(x-7,z))-floorY(z)-10;if(over>0)cost+=over*(1.4-q*.6);}
        if(cost<best){best=cost;tx=end;}}}
    let e=Math.atan2(tx-s.x,look*2)*1.5-s.a;e=Math.atan2(Math.sin(e),Math.cos(e));
    let top=-1e9;for(let k=.3;k<=1.7;k+=.2){const d=s.v*k,x=s.x+Math.sin(s.a)*d,q=s.z+Math.cos(s.a)*d;let h=world.height(x,q)+height;world.around(x,q,t=>{if(Math.hypot(t[0]-x,t[2]-q)<9)h=Math.max(h,t[1]+t[3]+7);});for(const t of world.houses)if(Math.hypot(t[0]-x,t[2]-q)<14)h=Math.max(h,t[1]+t[5]+12);top=Math.max(top,(h-s.y)/d);}
    let want=Math.atan(top);for(const p of s.scenery.props){const q=p.points[0][2]-s.z;if(p.kind!=="cable"&&q>0&&q<s.v*2.6){const y=p.points[p.points.length>>1][1]-p.r-9;want=Math.min(want,Math.atan((y-s.y)/Math.max(q,20)));}}
    const err=want-s.g;return [clamp(-e*2.6,-1,1),clamp(want<s.trim?(s.trim-want)/(1.12+s.trim)-err*1.5:-(want-s.trim)/(.22-s.trim)-err*1.5,-1,1)];
  };
}
// Flies from ring to ring: medal times and tests.
export function createRingPilot(world){return s=>{
  const q=s.rings[Math.min(s.ring,s.rings.length-1)],d=hypot(q.x-s.x,q.z-s.z),k=Math.min(d*.35,40),x=q.x-Math.sin(q.a)*k,z=q.z-Math.cos(q.a)*k,y=q.y-Math.sin(q.g)*k,near=d<30;let e=Math.atan2((near?q.x:x)-s.x,(near?q.z:z)-s.z)-s.a;e=Math.atan2(Math.sin(e),Math.cos(e));
  // Something in the way: take the nearest open side.
  const reach=Math.min(d+15,s.v*2),slope=(q.y-s.y)/Math.max(d,20);let best=1e9,turn=0;for(let i=-9;i<=9;i++){const a=s.a+e+i*.09;let cost=Math.abs(i);for(let D=8;D<reach;D+=8){const x=s.x+Math.sin(a)*D,z=s.z+Math.cos(a)*D,over=Math.max(world.height(x-6,z),world.height(x+6,z),world.height(x,z))+3-(s.y+slope*D);if(over>0)cost+=Math.min(over,25)*(1.3-D/reach);}if(cost<best){best=cost;turn=i*.09;}}e+=turn;
  let want=Math.atan2((near?q.y:y)-s.y,Math.max(8,hypot((near?q.x:x)-s.x,(near?q.z:z)-s.z)));for(const f of [.35,.7,1]){const D=s.v*f,h=world.height(s.x+Math.sin(s.a)*D,s.z+Math.cos(s.a)*D)+4;want=Math.max(want,Math.atan2(h-s.y,D));}
  const err=want-s.g;return [clamp(-e*3.2,-1,1),clamp(want<s.trim?(s.trim-want)/(1.12+s.trim)-err*1.8:-(want-s.trim)/(.22-s.trim)-err*1.8,-1,1)];
};}
