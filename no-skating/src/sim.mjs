// Rules and physics of one run. No drawing, no clock, no Math.random: a seed repeats a run.
// One control: hold to grip the planet and speed up, let go to fly off along the tangent.
export const G=22;
export const GRIP=2.7;
export const STEP=1/120;
export const GUARD_R=17;
export const BOARDS=[
  {id:"stock",name:"Stock",note:"Does what it should",stars:0,accel:1,top:1,float:1,grip:1},
  {id:"feather",name:"Feather",note:"Long flights, light grip",stars:6,accel:.95,top:.97,float:.76,grip:.9},
  {id:"anvil",name:"Anvil",note:"Quick speed, drops like a rock",stars:14,accel:1.4,top:.98,float:1.12,grip:1.35},
  {id:"comet",name:"Comet",note:"Slow start, silly top speed",stars:24,accel:.72,top:1.2,float:1,grip:1.15},
  {id:"ironing",name:"Ironing board",note:"Tricks pay double, falls hurt more",stars:38,accel:.9,top:1,float:.92,grip:1,pay:2,hurt:1.6},
  {id:"warrant",name:"The Warrant",note:"Everything at once. Good luck",stars:56,accel:1.35,top:1.15,float:.84,grip:1.25},
];
export const TRICKS={up:{name:"Kickflip",time:.42,points:150},left:{name:"Backflip",time:.72,points:350},right:{name:"Spin 360",time:.56,points:240},down:{name:"Grab",time:.5,points:180}};
const TRICK_NAMES=/flip|Spin|Grab/;
export function random(seed){let s=seed>>>0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const wrap=a=>a-Math.PI*2*Math.round(a/(Math.PI*2));

// Surface height at an angle, and its slope.
export const height=(p,b,a=b-(p.rot||0))=>p.R+p.w[0]*Math.sin(3*a+p.ph)+p.w[1]*Math.sin(5*a+p.ph*2)+p.w[2]*Math.sin(9*a+p.ph*3);
export const slope=(p,b,a=b-(p.rot||0))=>3*p.w[0]*Math.cos(3*a+p.ph)+5*p.w[1]*Math.cos(5*a+p.ph*2)+9*p.w[2]*Math.cos(9*a+p.ph*3);

// Endless play mixes in a new kind of planet every few hops; levels say exactly what they contain.
const ENDLESS={gap:[8.5,12.5],grow:.28,fences:.2,cans:false,mix:i=>[["ring",i>2?.2:0],["gum",i>4?.15:0],["ice",i>6?.15:0],["soda",i>8?.11:0],["spin",i>11?.14:0],["hole",i>14?.07:0]]};
export function createWorld(seed,cfg=ENDLESS){
  const rnd=random(seed),planets=[],mix=typeof cfg.mix==="function"?cfg.mix:()=>cfg.mix||[];
  function add(){
    const i=planets.length,last=planets[i-1],exit=cfg.count&&i===cfg.count;if(cfg.count&&i>cfg.count)return null;
    let kind="rock";let r=rnd();
    if(exit)kind=cfg.boss?"hq":"exit";
    else if(i>(cfg.first??0))for(const [k,w] of mix(i)){if(r<w){kind=k;break;}r-=w;}
    if(kind==="hole"&&(last.kind==="hole"||cfg.count&&i>cfg.count-3))kind="rock";
    const R=i===0?11:kind==="hq"?17:kind==="exit"?10:kind==="hole"?3.2:kind==="soda"?9+rnd()*3:7+rnd()*(i%5===4?7:4.5);
    const b=(kind==="rock"||kind==="ring"||kind==="spin"?1:kind==="gum"?.5:0)*(cfg.bump??1);
    const p={i,kind,R,x:0,y:0,ph:rnd()*6.28,w:[R*.018*b,R*.015*b*rnd(),R*.007*b*rnd()],things:[],rails:[],mood:0,seen:false,tint:rnd(),rot:0,spin:kind==="spin"?(rnd()<.5?-1:1)*(.7+rnd()*.5):0,face:rnd()};
    if(last){
      const gap=cfg.gap[0]+rnd()*(cfg.gap[1]-cfg.gap[0])+Math.min(8,i*(cfg.grow??0))+(kind==="hole"?4:0);let a=(rnd()-.5)*1.5;const D=last.R+R+gap;
      let x=last.x+Math.sin(a)*D;if(Math.abs(x)>10){a=-a;x=last.x+Math.sin(a)*D;}x=clamp(x,-11,11);
      p.x=x;p.y=last.y+Math.sqrt(Math.max(D*D*.3,D*D-(x-last.x)**2));
    }
    // Things on the ground keep apart from each other.
    const used=[];const spot=()=>{for(let k=0;k<12;k++){const a=rnd()*6.283;if(used.every(u=>Math.abs(wrap(u-a))*R>5.2)){used.push(a);return a;}}return null;};
    if(i===0)used.push(Math.PI/2);
    if(kind==="hq"){for(let k=0;k<7;k++)p.things.push({kind:"sign",a:k*Math.PI*2/7+.3});for(let k=0;k<3;k++)p.things.push({kind:"fence",a:k*Math.PI*2/3+.75});}
    else if(kind!=="soda"&&kind!=="hole"&&kind!=="exit"){
      const signs=i===0?2:1+Math.floor(rnd()*2.6);for(let k=0;k<signs;k++){const a=spot();if(a!==null)p.things.push({kind:"sign",a});}
      if(i>(cfg.count?1:3)&&rnd()<Math.min(.75,(cfg.fences??0)+(cfg.count?0:i*.03))){const a=spot();if(a!==null)p.things.push({kind:"fence",a});}
      const n=5,from=rnd()*6.283;if(rnd()<.6)for(let k=0;k<n;k++)p.things.push({kind:"dust",a:from+k*2.1/R,h:1.6});
    }
    if(kind==="ring"){p.tilt=0;} // set when the next planet is known
    planets.push(p);
    if(last){
      if(last.kind==="ring"){
        // The ring points at the next planet, so a grind outward is a launch.
        const t=Math.atan2(p.y-last.y,p.x-last.x)+(rnd()-.5)*.24;last.tilt=t;
        for(const s of [1,-1])last.rails.push({ax:last.x+Math.cos(t)*last.R*1.2*s,ay:last.y+Math.sin(t)*last.R*1.2*s,bx:last.x+Math.cos(t)*last.R*2.05*s,by:last.y+Math.sin(t)*last.R*2.05*s});
      }
      // Dust drifting between two planets marks a way across.
      if(rnd()<.55){const n=4,s=rnd()<.5?1:-1,dx=p.x-last.x,dy=p.y-last.y,l=Math.hypot(dx,dy);p.drift=[];
        for(let k=0;k<n;k++){const f=(last.R+3+(l-last.R-R-6)*k/(n-1))/l;p.drift.push({x:last.x+dx*f-dy/l*s*4,y:last.y+dy*f+dx/l*s*4});}}
      // Three spray cans per level, each a little off the easy way.
      if(cfg.count&&cfg.cans!==false){const k=[.25,.55,.85].findIndex(f=>Math.round(cfg.count*f)===i);
        if(k>=0){const dx=p.x-last.x,dy=p.y-last.y,l=Math.hypot(dx,dy),s=rnd()<.5?1:-1,off=k===1?last.R+3.5:5.5+rnd()*2,f=k===1?.12:.5;
          p.can={k,x:last.x+dx*f-dy/l*s*off,y:last.y+dy*f+dx/l*s*off};}}
    }
    if(kind==="hole")p.pair=null;
    // A hole leads to the planet after next.
    return p;
  }
  return {planets,cfg,upTo(y){while((!planets.length||planets[planets.length-1].y<y)&&add());},add};
}

export function createRun(seed=1,board=BOARDS[0],level=null){
  const cfg=level||ENDLESS,world=createWorld(seed,cfg);world.upTo(140);
  const p0=world.planets[0];
  const s={
    seed,board,world,t:0,over:false,mode:"ride",x:0,y:p0.y+height(p0,Math.PI/2),vx:9,vy:0,dir:1,near:p0,nx:0,ny:1,
    hold:0,grip:false,air:0,from:0,trick:null,done:[],flight:0,speed:9,bail:0,safe:0,rail:null,railT:0,off:0,wet:false,
    guardY:-64,guardX:0,guardV:2.3,gap:40,level,won:false,cans:[false,false,false],shots:[],shotT:cfg.tickets||0,hqLeft:cfg.boss?7:0,
    score:0,base:0,mult:0,comboT:0,names:[],used:{},top:0,events:[],
    stat:{planets:0,signs:0,tricks:0,combo:0,skip:0,grind:0,bails:0,dust:0,air:0,soda:0,bounce:0,laps:0,holes:0,dodged:0},
    turned:0,lastA:Math.PI/2,
  };
  const emit=(type,extra)=>s.events.push({type,...extra});
  const windowFor=m=>Math.max(1.5,3.2-.12*m);s.window=windowFor;
  function points(name,n,big){
    const u=s.used[name]=(s.used[name]||0)+1;n=Math.max(10,Math.round(n*(board.pay&&TRICK_NAMES.test(name)?board.pay:1)/Math.sqrt(u)/10)*10);
    s.base+=n;s.mult=Math.min(20,s.mult+1);s.comboT=windowFor(s.mult);s.names.push(name);emit("points",{name,n,big});
  }
  function bank(){if(!s.mult)return;const total=s.base*s.mult;s.score+=total;s.stat.combo=Math.max(s.stat.combo,total);emit("bank",{total,mult:s.mult});s.base=0;s.mult=0;s.names=[];s.used={};s.comboT=0;}
  function bail(why){
    if(s.safe>0)return;s.stat.bails++;s.bail=.85*(board.hurt||1);s.safe=1.7;s.trick=null;s.done=[];s.rail=null;
    if(s.mult>1)emit("lost",{total:s.base*(s.mult-1)});s.score+=s.base;s.base=0;s.mult=0;s.names=[];s.used={};s.comboT=0;
    s.vx*=.35;s.vy*=.35;emit("bail",{why});
  }
  // Pull of the planets around a point. The nearest never lets go completely, so nobody is lost for good.
  function pull(x,y,grip,out){
    const P=world.planets;let ax=0,ay=0,near=null,alt=1e9;
    for(let i=Math.max(0,s.from-3);i<P.length;i++){
      const p=P[i];if(p.gone)continue;const dx=p.x-x,dy=p.y-y;if(dy>60)break;const d=Math.hypot(dx,dy)||1e-3;
      if(d-p.R<alt){alt=d-p.R;near=p;}
      const f=d<p.R?d/p.R:(p.R/d)**(p.kind==="hole"?1.5:2.4),a=G*f*(p.kind==="hole"?1.6:(p.R/10)**.35);ax+=dx/d*a;ay+=dy/d*a;
    }
    near??=P[Math.min(P.length-1,Math.max(s.top,s.from))];
    const dx=near.x-x,dy=near.y-y,d=Math.hypot(dx,dy)||1e-3,extra=grip?G*(GRIP*board.grip-1)*Math.min(1,(near.R/d)**1.2):Math.max(0,3.5-G*(near.R/d)**2.4);
    out.x=(ax*board.float+dx/d*extra);out.y=(ay*board.float+dy/d*extra);out.near=near;out.d=d;return out;
  }
  const g={};
  // Where a release right now would take the rider. Fills a list of points and reports the planet it meets.
  s.path=[];s.hit=null;s.hitT=0;
  s.predict=(steps=78)=>{
    let x=s.x,y=s.y,vx=s.vx,vy=s.vy,n=0;const h=1/30;s.hit=null;s.hitT=0;let left=s.mode!=="ride";
    if(!left&&s.near.spin){vx-=(y-s.near.y)*s.near.spin*.4;vy+=(x-s.near.x)*s.near.spin*.4;}
    for(let i=0;i<steps;i++){
      for(let k=0;k<2;k++){pull(x,y,false,g);vx+=g.x*h/2;vy+=g.y*h/2;x+=vx*h/2;y+=vy*h/2;}
      const a=Math.atan2(y-g.near.y,x-g.near.x),alt=g.d-height(g.near,a);if(alt>.8)left=true;
      if(alt<.1&&left){s.hit=g.near;s.hitT=i*h;break;}
      if(!left&&alt<-.2){x+=(x-g.near.x)/g.d*(-alt);y+=(y-g.near.y)/g.d*(-alt);}
      const o=s.path[n]||(s.path[n]={x:0,y:0});o.x=x;o.y=y;n++;
    }
    s.pathN=n;return s.hit;
  };
  function arrive(p,impact){
    const flew=s.flight,skipped=Math.abs(p.i-s.from);
    if(s.trick&&s.trick.t<s.trick.def.time-.1){bail("Landed mid "+s.trick.def.name.toLowerCase());}
    else if(flew>.45){
      if(s.trick){s.done.push(s.trick.def);s.trick=null;}
      if(s.done.length){points(s.done.map(d=>d.name).join(" + "),s.done.reduce((a,d)=>a+d.points,0)*(1+.25*(s.done.length-1)));s.stat.tricks+=s.done.length;}
    }
    s.done=[];s.trick=null;s.stat.air=Math.max(s.stat.air,flew);
    if(!p.seen){
      p.seen=true;if(p.i>0){const over=Math.max(0,p.i-Math.max(s.top,0)-1);s.stat.planets=Math.max(s.stat.planets,p.i);
        points(over>0?`Skipped ${over}`:"New planet",over>0?900*over:200,over>0);if(over)s.stat.skip+=over;emit("planet",{p,over});}
    }else if(flew>.6&&skipped===0&&!s.bail&&s.mult)s.comboT=windowFor(s.mult);
    s.top=Math.max(s.top,p.i);s.from=p.i;s.flight=0;s.turned=0;p.mood=1;
    emit("land",{impact,p,flew});
    if(p.kind==="exit"&&!s.won)win();
  }
  function win(){s.won=true;bank();s.score=Math.round(s.score+Math.max(0,s.gap)*20);s.over=true;emit("won");}
  function things(p,a){
    for(let i=p.things.length-1;i>=0;i--){
      const o=p.things[i],h=Math.hypot(s.x-p.x,s.y-p.y)-height(p,a),da=Math.abs(wrap(a-o.a-p.rot))*p.R;
      if(o.kind==="dust"){if(da<1.7&&Math.abs(h-(o.h-1))<2.6)dust(p.things,i);}
      else if(da<1&&h<(o.kind==="fence"?1.5:2.6)){
        if(o.kind==="sign"){p.things.splice(i,1);s.stat.signs++;p.mood=2;points("Sign smashed",120);emit("smash",{x:p.x+Math.cos(o.a+p.rot)*(height(p,o.a+p.rot)+1.4),y:p.y+Math.sin(o.a+p.rot)*(height(p,o.a+p.rot)+1.4)});
          if(p.kind==="hq"){s.hqLeft--;points("Wall cracked",600);s.guardY-=9;emit("crack",{left:s.hqLeft});if(s.hqLeft<=0)return win();}}
        else if(s.safe<=0){p.things.splice(i,1);emit("smash",{x:s.x,y:s.y,fence:true});bail("Fence");}
      }else if(o.kind==="fence"&&da<1&&h<4.5&&!o.over){o.over=true;points("Fence cleared",260);}
    }
  }
  function dust(list,i){list.splice(i,1);s.stat.dust++;s.base+=25;if(!s.mult)s.mult=1;s.comboT=Math.max(s.comboT,1.3);emit("dust");}
  s.flick=dir=>{
    if(s.over||s.bail>0||!TRICKS[dir])return false;
    if(s.mode==="ride"){if(dir!=="up")return false;const v=6.5;s.vx+=s.nx*v;s.vy+=s.ny*v;s.x+=s.nx*.3;s.y+=s.ny*.3;s.mode="air";s.air=0;s.off=.12;emit("jump");return true;}
    if(s.mode!=="air"||s.trick)return false;
    s.trick={dir,def:TRICKS[dir],t:0};emit("trick",{dir});return true;
  };
  s.step=(dt,hold)=>{
    if(s.over)return;
    s.t+=dt;s.safe=Math.max(0,s.safe-dt);s.off=Math.max(0,s.off-dt);
    s.hold=hold?s.hold+dt:0;const grip=hold&&(s.mode!=="air"||s.hold>.13)&&s.bail<=0;s.grip=grip;
    if(s.bail>0)s.bail-=dt;
    world.upTo(s.y+130);
    for(let i=Math.max(0,s.from-2);i<Math.min(world.planets.length,s.from+7);i++){const p=world.planets[i];if(p.spin)p.rot+=p.spin*dt;}
    if(s.mode==="ride"&&s.near.spin&&!s.rail){const p=s.near,c=Math.cos(p.spin*dt),q=Math.sin(p.spin*dt),dx=s.x-p.x,dy=s.y-p.y;s.x=p.x+dx*c-dy*q;s.y=p.y+dx*q+dy*c;const vx=s.vx;s.vx=vx*c-s.vy*q;s.vy=vx*q+s.vy*c;}
    if(s.rail)grind(dt);else{
      pull(s.x,s.y,grip,g);const px=s.x,py=s.y;
      s.vx+=g.x*dt;s.vy+=g.y*dt;
      // Holding in the air also brakes the sideways speed, so a grip always comes down instead of orbiting.
      if(grip&&s.mode==="air"&&!s.wet&&s.hold>.3){const q=g.near,rx=(s.x-q.x)/g.d,ry=(s.y-q.y)/g.d,vt=s.vx*ry-s.vy*rx,k=vt*Math.min(1,1.6*dt);s.vx-=ry*k;s.vy+=rx*k;}
      s.x+=s.vx*dt;s.y+=s.vy*dt;
      const p=g.near;s.near=p;let dx=s.x-p.x,dy=s.y-p.y,d=Math.hypot(dx,dy);const a=Math.atan2(dy,dx);
      if(p.kind==="soda"){soda(p,d,dt,hold);}
      else if(p.kind==="hole"){s.mode="air";if(d<p.R+.6)worm(p);}
      else{
        const h=height(p,a),sl=slope(p,a)/h,ux=dx/d,uy=dy/d;let nx=ux+uy*sl,ny=uy-ux*sl;const nl=Math.hypot(nx,ny);nx/=nl;ny/=nl;
        const vn=s.vx*nx+s.vy*ny,touching=d<=h||(s.mode==="ride"&&grip&&d<h+.9&&s.off<=0);
        if(touching&&s.off<=0){
          const tx=ny,ty=-nx;let vt=s.vx*tx+s.vy*ty;const flying=s.mode==="air",was=Math.hypot(s.vx,s.vy);
          if(flying){
            if(p.kind==="gum"&&-vn>5&&!grip&&s.flight>.25){ // gum throws you back
              if(s.trick&&s.trick.t<s.trick.def.time-.1){arrive(p,-vn);return after(dt);}
              arrive(p,-vn);s.vx-=nx*vn*1.85;s.vy-=ny*vn*1.85;s.x=p.x+ux*(h+.05);s.y=p.y+uy*(h+.05);s.off=.1;s.stat.bounce++;points("Boing",90);emit("boing");return after(dt);
            }
            if(Math.abs(vt)>1)s.dir=Math.sign(vt);
            if(s.flight>.3)arrive(p,-vn);else{s.flight=0;}
            vt=s.dir*Math.max(Math.abs(vt),was*(s.bail>0?.5:.84));
          }
          s.mode="ride";s.air=0;
          // Speed: gripping pushes, coasting settles to a walk.
          const top=(p.kind==="ice"?30:25.5)*board.top,sp=Math.abs(vt);
          let v=sp;if(grip)v+=11.5*board.accel*(p.kind==="ice"?1.35:1)*Math.max(-.6,1-sp/top)*dt*1.9;else v+=(8.5-sp)*(sp>8.5?.22:1.4)*dt;
          v-=(p.ph?1:1)*2.2*sl*s.dir*dt*2;v=clamp(v,4,34);
          s.vx=tx*s.dir*v;s.vy=ty*s.dir*v;s.x=p.x+ux*h;s.y=p.y+uy*h;s.nx=nx;s.ny=ny;s.speed=v;
          const da=wrap(a-s.lastA);s.turned+=Math.abs(da);if(s.turned>6.283){s.turned-=6.283;s.stat.laps++;}
        }else{
          if(s.mode==="ride"&&d>h+.12){
            // A spinning planet throws the rider with its own motion.
            if(p.spin){s.vx-=dy*p.spin*.4;s.vy+=dx*p.spin*.4;}
            s.mode="air";s.air=0;s.flight=0;emit("release",{v:Math.hypot(s.vx,s.vy)});}
          if(s.mode==="air"){s.nx+=(ux-s.nx)*Math.min(1,dt*3);s.ny+=(uy-s.ny)*Math.min(1,dt*3);const l=Math.hypot(s.nx,s.ny)||1;s.nx/=l;s.ny/=l;rails(px,py);}
        }
        s.lastA=a;things(p,a);
      }
    }
    after(dt);
  };
  function worm(p){
    const out=world.planets[p.i+1];p.gone=true;p.seen=true;
    const dx=out.x-p.x,dy=out.y-p.y,l=Math.hypot(dx,dy);emit("worm",{x:p.x,y:p.y});
    s.x=out.x-dx/l*(out.R+2)-dy/l*(out.R+7);s.y=out.y-dy/l*2+dx/l*(out.R+7);
    if(Math.abs(s.x)>30){s.x=out.x+dy/l*(out.R+7);s.y=out.y-dx/l*(out.R+7);}
    s.vx=dx/l*21;s.vy=dy/l*21;s.flight=.5;s.stat.holes++;s.from=p.i;s.top=Math.max(s.top,p.i);points("Wormhole",600,true);emit("wormOut",{x:s.x,y:s.y});
  }
  // Parking tickets from the guard: slow, slightly homing, and gone after a few seconds.
  function tickets(dt){
    if(!cfg.tickets)return;
    s.shotT-=dt;if(s.shotT<=0&&s.t>5){s.shotT=cfg.tickets*(.8+((s.t*7)%1)*.4);const lead=1.1,x=s.guardX,y=s.guardY+GUARD_R,tx=s.x+s.vx*lead-x,ty=s.y+s.vy*lead-y,l=Math.hypot(tx,ty)||1;s.shots.push({x,y,vx:tx/l*30,vy:ty/l*30,t:0});emit("ticket");}
    for(let i=s.shots.length-1;i>=0;i--){const o=s.shots[i];o.t+=dt;const dx=s.x-o.x,dy=s.y-o.y,l=Math.hypot(dx,dy)||1;
      if(o.t<1.6){o.vx+=dx/l*26*dt;o.vy+=dy/l*26*dt;}o.x+=o.vx*dt;o.y+=o.vy*dt;
      if(l<1.5&&s.safe<=0){s.shots.splice(i,1);bail("Ticketed");}
      else{if(l<4)o.close=true;if(o.close&&l>7&&!o.paid){o.paid=true;if(s.safe<=0){s.stat.dodged++;points("Ticket dodged",240);}}if(o.t>4.5)s.shots.splice(i,1);}}
  }
  function soda(p,d,dt,hold){
    const inside=d<p.R;s.mode="air";
    if(inside!==s.wet){
      s.wet=inside;emit("splash",{x:s.x,y:s.y,inside});
      if(inside){arrive(p,0);s.flight=0;}
      else{const v=Math.hypot(s.vx,s.vy),k=Math.max(1,21*board.top/v);s.vx*=k;s.vy*=k;s.stat.soda++;points("Soda rocket",300);}
    }
    if(inside&&hold){ // swim: speed up and turn toward the next planet
      const q=world.planets[p.i+1]||p,v=Math.min(30,Math.hypot(s.vx,s.vy)+20*dt),a=Math.atan2(s.vy,s.vx),b=a+clamp(wrap(Math.atan2(q.y-s.y,q.x-s.x)-a),-4.2*dt,4.2*dt);s.vx=Math.cos(b)*v;s.vy=Math.sin(b)*v;
    }
  }
  function rails(px,py){
    if(s.railT>0||s.trick||s.bail>0)return;
    for(let i=Math.max(0,s.from-1);i<Math.min(world.planets.length,s.from+5);i++)for(const r of world.planets[i].rails){
      const dx=r.bx-r.ax,dy=r.by-r.ay,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l;
      const side=(x,y)=>(x-r.ax)*-uy+(y-r.ay)*ux,a=side(px,py),b=side(s.x,s.y);if(a*b>0&&Math.abs(b)>.35)continue;
      const u=((s.x-r.ax)*ux+(s.y-r.ay)*uy)/l;if(u<0||u>1)continue;
      const along=s.vx*ux+s.vy*uy;s.rail={r,ux,uy,l,u:u*l,v:(along>=-3?1:-1)*Math.max(15,Math.hypot(s.vx,s.vy)*.95),t:0,n:Math.sign(a)||1};
      if(s.flight>.3&&s.done.length){points(s.done.map(d=>d.name).join(" + "),s.done.reduce((q,d)=>q+d.points,0));s.stat.tricks+=s.done.length;s.done=[];}
      emit("grind");return;
    }
  }
  function grind(dt){
    const q=s.rail;q.t+=dt;q.v+=Math.sign(q.v)*9*dt;q.u+=q.v*dt;s.x=q.r.ax+q.ux*q.u;s.y=q.r.ay+q.uy*q.u;s.vx=q.ux*q.v;s.vy=q.uy*q.v;s.mode="grind";
    s.nx=-q.uy*q.n;s.ny=q.ux*q.n;s.base+=600*dt;if(!s.mult)s.mult=1;s.comboT=2;s.stat.grind+=dt;
    if(q.u<0||q.u>q.l){s.rail=null;s.railT=.5;s.mode="air";s.flight=.35;points(q.v>0?"Ring launch":"Ring grind",250);emit("release",{v:Math.abs(q.v)});}
  }
  function after(dt){
    s.railT=Math.max(0,s.railT-dt);
    if(s.mode==="air"){s.air+=dt;s.flight+=dt;}
    if(s.trick){s.trick.t+=dt;if(s.trick.t>=s.trick.def.time){s.done.push(s.trick.def);s.trick=null;emit("trickDone",{n:s.done.length});}}
    for(const p of world.planets.slice(Math.max(0,s.from-1),s.from+4))if(p.drift)for(let i=p.drift.length-1;i>=0;i--)if(Math.hypot(p.drift[i].x-s.x,p.drift[i].y-s.y)<2.6)dust(p.drift,i);
    for(const p of world.planets.slice(Math.max(0,s.from-1),s.from+4))if(p.can&&Math.hypot(p.can.x-s.x,p.can.y-s.y)<3.2){s.cans[p.can.k]=true;points("Spray can",400,true);emit("can",{x:p.can.x,y:p.can.y,k:p.can.k});p.can=null;}
    tickets(dt);
    s.speed=Math.hypot(s.vx,s.vy);
    if(s.mode==="ride"&&s.mult){s.comboT-=dt;if(s.comboT<=0)bank();}
    // The guard climbs faster with time and never falls far behind.
    s.guardV=level?level.guard+s.t*.012:Math.min(8.2,2.3+s.t*.042);const wake=level?.wait&&!s.stat.planets&&s.t<40?0:Math.min(1,Math.max(0,(s.t-3)/4));
    s.guardY=Math.max(s.guardY+s.guardV*wake*dt,s.y-78);s.guardX+=(s.x-s.guardX)*Math.min(1,dt*.8);
    s.gap=Math.hypot(s.x-s.guardX,s.y-s.guardY)-GUARD_R;
    for(const p of world.planets){if(p.i>s.from)break;if(!p.gone&&p!==s.near&&p.y+p.R<s.guardY-4)p.gone=true;}
    if(!s.over&&(s.gap<0||s.y<s.guardY)){if(s.trick)s.trick=null;bank();s.score=Math.round(s.score);s.over=true;emit("busted");}
  }
  return s;
}

// A rider for the title screen and for proving that every level can be finished.
export function createBot(seed=1,lag=0){
  const rnd=random(seed);let ready=0,k=0,held=false,since=0;
  const think=s=>{
    if(s.mode==="ride"){
      const p=s.near,a=Math.atan2(s.y-p.y,s.x-p.x);
      const fence=p.things.some(o=>{if(o.kind!=="fence")return false;const ahead=wrap(o.a+p.rot-a)*-s.dir*p.R;return ahead>0&&ahead<2+s.speed*.12;});
      if(fence){s.flick("up");return true;}
      if(p.kind==="hq")return true;
      const hit=s.predict();since+=4*STEP;
      if(since>4&&s.vy>15)return false; // no clean line in a whole lap: go up and grab what comes
      if(hit&&hit.i>s.from&&s.speed>10){ready+=4*STEP;if(ready>=lag)return false;}else ready=0;
      return true;
    }
    since=0;if(s.mode==="grind")return false;
    if(s.near.kind==="hq")return s.flight>.25||s.off>0;
    const hit=s.predict(60);
    if(!s.trick&&hit&&s.hitT>1&&s.flight>.2&&rnd()<.12)s.flick(["up","left","right","down"][Math.floor(rnd()*4)]);
    return s.wet||!hit||(hit.i>s.from&&s.hitT<.35&&!s.trick);
  };
  return s=>{if(k++%4===0)held=think(s);return held;};
}
