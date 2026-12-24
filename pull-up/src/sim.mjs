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
  // Waterfalls hang on the canyon walls, from the rim to the floor.
  const falls=[];for(const [z,side,w] of [[2480,-1,5],[2700,1,7],[3110,-1,6],[3480,1,8],[3730,-1,5]]){const f=world.height(centre(z),z),pts=[];for(let i=0;i<=22;i++){const y=f+235*(1-i/22),x=wallAt(z,side,y)-side*(1.6+(i/22)*2.5);if(pts.length&&Math.abs(x-pts[pts.length-1][0])>13)break;pts.push([x,y,z]);}falls.push({points:pts,w,side});}
  return {props,bars,falls};
}
export function createRun(world,start=0,scenery=createProps(world)){
  const {bars,props}=scenery,n=[0,1,0];
  const s={t:0,x:centre(start),y:0,z:start,a:0,g:-.25,bank:0,v:34,ix:0,iy:0,vx:0,vy:0,vz:0,scenery,
    clear:99,side:0,score:0,line:0,mult:1,hold:0,best:{line:0,close:99,speed:0,time:0},hits:0,scraped:0,section:0,mode:"fly",events:[],done:false,dead:0,passed:new Set(),low:0};
  const emit=(type,e)=>s.events.push({type,...e});
  const heading=z=>Math.atan2(centre(z+60)-centre(z),60);
  function place(z){s.z=z;s.x=centre(z);s.y=Math.max(floorY(z),world.height(s.x,z))+(z<20?5:42);s.a=heading(z);s.g=z<20?.02:-.38;s.v=z<20?30:52;s.bank=0;s.trim=-.34;s.mode="fly";s.line=0;s.mult=1;s.hold=0;s.grace=1.2;s.dead=0;s.clear=99;}
  place(start);
  s.restart=()=>{let z=0;for(const q of SECTIONS)if(q.z<=s.z)z=q.z;place(z);emit("restart");};
  function bank(){if(s.line>0){const got=Math.round(s.line*s.mult);s.score+=got;s.best.line=Math.max(s.best.line,got);if(got>=150)emit("bank",{got,mult:s.mult});}s.line=0;s.mult=1;}
  function crash(why){s.mode="crash";s.dead=0;s.hits++;const lost=Math.round(s.line*s.mult);s.line=0;s.mult=1;emit("crash",{why,lost,v:s.v});}
  // Distance to the nearest solid thing around the flyer, and on which side it is.
  function sense(){
    const h=world.height(s.x,s.z);world.normal(s.x,s.z,n);let d=(s.y-h)*n[1],side=0;const rx=-Math.cos(s.a),rz=Math.sin(s.a);
    for(const q of [-1,1])for(let r=3;r<27;r+=3){const hh=world.height(s.x+rx*q*r,s.z+rz*q*r);if(hh>s.y){const prev=world.height(s.x+rx*q*(r-3),s.z+rz*q*(r-3)),w=r-3+3*clamp((s.y-prev)/(hh-prev||1),0,1);if(w<d){d=w;side=q;}break;}}
    let what="ground";
    world.near(s.x,s.z,t=>{const top=t[1]+t[3],y=clamp((top-s.y)/t[3],0,1),r=y>0?.24*t[3]*y:0,e=hypot(s.x-t[0],s.z-t[2],Math.max(0,s.y-top))-r;if(e<d){d=e;what="tree";side=0;}});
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
  s.step=(dt,ix,iy)=>{
    if(s.done)return;s.t+=dt;
    if(s.mode==="crash"){s.dead+=dt;tumble(dt);return;}
    s.grace=Math.max(0,s.grace-dt);
    if(s.mode==="canopy"){s.dead+=dt;s.v+=(11-s.v)*Math.min(1,dt*1.6);s.g+=(-.32-s.g)*Math.min(1,dt*1.5);s.bank+=(ix*.5-s.bank)*Math.min(1,dt*2);s.a-=Math.sin(s.bank)*.5*dt;move(dt);const floor=Math.max(0,world.height(s.x,s.z))+1.2;if(s.y<floor){s.y=floor;}if(s.dead>6.5){s.done=true;emit("finish");}return;}
    s.best.time+=dt;const k=1-Math.exp(-dt*7);s.ix+=(clamp(ix,-1,1)-s.ix)*k;s.iy+=(clamp(iy,-1,1)-s.iy)*k;
    s.bank+=(s.ix*1.2-s.bank)*(1-Math.exp(-dt*4.2));s.a-=Math.sin(s.bank)*(.95+18/s.v)*.72*dt;
    // Diving buys speed, pulling up spends it. Slow wings cannot hold the nose up.
    // High above the mountain the suit sinks faster, so letting go brings you back to where the flying is.
    const trim=s.trim=-.34-.20*smooth(30,110,s.y-world.height(s.x,s.z));
    const lift=smooth(27,48,s.v),want=s.iy>0?mix(trim,-1.12,s.iy):mix(trim,.22,-s.iy*lift);
    s.g+=(want-s.g)*(1-Math.exp(-dt*2.7));
    s.v+=(-Math.sin(s.g)*15.5-.00205*s.v*s.v-Math.abs(Math.sin(s.bank))*1.2)*dt;s.v=clamp(s.v,22,92);
    move(dt);
    const d=s.clear=sense();s.best.speed=Math.max(s.best.speed,s.v);
    if(d<1.05&&s.grace<=0){
      if(s.what!=="ground")return crash(s.what==="tree"?"Timber":s.what==="cable"?"Out of order":s.what==="bridge"?"Mind the gap":"Arch enemy");
      const vn=-(s.vx*n[0]+s.vy*n[1]+s.vz*n[2]);
      if(s.side||vn>11||n[1]<.45)return crash(s.side?"Wall":vn>25?"Crater":"Pull up");
      // A shallow touch only scrapes: the snow or grass throws you off again.
      s.y=world.height(s.x,s.z)+1.15/n[1];s.g=Math.max(s.g,Math.asin(clamp(-(Math.sin(s.a)*n[0]+Math.cos(s.a)*n[2])/hypot(n[1],Math.sin(s.a)*n[0]+Math.cos(s.a)*n[2]),-1,1))+.10);s.v*=1-1.1*dt;s.scraped+=dt;if(s.t-(s.lastScrape||-9)>.35)emit("scrape");s.lastScrape=s.t;
    }else if(d<1.05)s.y+=20*dt;
    // Closer is worth more. The line is banked once you have been clear of things for a moment.
    if(d<14&&s.t>2){const q=1-d/14;s.line+=(20+260*q*q)*(s.v/60)*dt;s.hold=1.15;s.low+=dt;if(s.low>1.6){s.low=0;s.mult=Math.min(9,s.mult+1);emit("mult",{mult:s.mult});}if(d<4&&d>1.05&&s.t-(s.lastClose||-9)>1.4){s.lastClose=s.t;s.line+=60;emit("close",{d,side:s.side});}if(d>1.05)s.best.close=Math.min(s.best.close,d);}
    else{s.hold-=dt;if(s.hold<=0){s.low=0;bank();}}
    for(const p of props){if(s.passed.has(p)||p.kind==="cable")continue;const z=p.points[0][2];if(s.z>z){s.passed.add(p);const q=p.points;let y=1e9;for(let i=1;i<q.length;i++)if((q[i][0]-s.x)*(q[i-1][0]-s.x)<=0)y=mix(q[i-1][1],q[i][1],(s.x-q[i-1][0])/(q[i][0]-q[i-1][0]||1));if(y<1e8&&s.y<y){s.line+=350;s.hold=1.6;emit("under",{name:p.name});}}}
    for(const q of TOWERS)if(!s.passed.has(q)&&s.z>q.z){s.passed.add(q);const e=Math.abs(s.x-q.x)-q.r;if(e<16&&s.y<floorY(q.z)+q.h){s.line+=120;s.hold=1.4;emit("tower",{d:e});}}
    const i=SECTIONS.findLastIndex(q=>s.z>=q.z);if(i>s.section){s.section=i;emit("section",{name:SECTIONS[i].name,i});}
    if(s.z>FINISH||(s.z>5560&&s.y<26)){bank();s.mode="canopy";s.dead=0;s.g=.15;s.y=Math.max(s.y,34);emit("canopy");}
  };
  function move(dt){const c=Math.cos(s.g);s.vx=Math.sin(s.a)*c*s.v;s.vy=Math.sin(s.g)*s.v;s.vz=Math.cos(s.a)*c*s.v;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
    // The valley closes softly at its outer edge.
    const o=s.x-centre(s.z),lim=900;if(Math.abs(o)>lim){const t=Math.atan2(-o,400);s.a+=(t-s.a)*dt;}}
  return s;
}
// A pilot who follows the middle of the route at a chosen height: the partner with the smoke, and the test flights.
export function createPilot(world,height=16,wander=0){
  let k=0,tx=0;
  return s=>{
    const look=s.v*1.1;
    if(k++%6===0){let best=1e9;const w=Math.min(90,width(s.z+look)*.9);
      for(let i=-6;i<=6;i++){const end=centre(s.z+look*2)+wander*Math.sin(s.z/170)+i*w/6,x0=s.x;let cost=Math.abs(i)*2.2;
        for(let q=.15;q<=1.01;q+=.07){const z=s.z+look*2*q,x=mix(x0+Math.tan(clamp(s.a,-1.2,1.2))*look*2*q*(1-q)*.6,end,q*(2-q)),over=Math.max(world.height(x,z),world.height(x+7,z),world.height(x-7,z))-floorY(z)-10;if(over>0)cost+=over*(1.4-q*.6);}
        if(cost<best){best=cost;tx=end;}}}
    let e=Math.atan2(tx-s.x,look*2)*1.5-s.a;e=Math.atan2(Math.sin(e),Math.cos(e));
    let top=-1e9;for(let k=.3;k<=1.7;k+=.2){const d=s.v*k,x=s.x+Math.sin(s.a)*d,q=s.z+Math.cos(s.a)*d;let h=world.height(x,q)+height;world.near(x,q,t=>{if(Math.hypot(t[0]-x,t[2]-q)<9)h=Math.max(h,t[1]+t[3]+7);});top=Math.max(top,(h-s.y)/d);}
    let want=Math.atan(top);for(const p of s.scenery.props){const q=p.points[0][2]-s.z;if(p.kind!=="cable"&&q>0&&q<s.v*2.6){const y=p.points[p.points.length>>1][1]-p.r-9;want=Math.min(want,Math.atan((y-s.y)/Math.max(q,20)));}}
    const err=want-s.g;return [clamp(-e*2.6,-1,1),clamp(want<s.trim?(s.trim-want)/(1.12+s.trim)-err*1.5:-(want-s.trim)/(.22-s.trim)-err*1.5,-1,1)];
  };
}
