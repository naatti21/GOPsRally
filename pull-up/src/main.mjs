import {build,createWorld,centre,floorY,mix,clamp} from "./world.mjs";
import {STEP,createProps,createRun,createPilot} from "./sim.mjs";
import {createGfx} from "./gfx.mjs";
import {createAudio} from "./audio.mjs";
const $=id=>document.getElementById(id),KEY="pull-up-1",num=v=>Math.round(v).toLocaleString("en-US");
const save=(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}})();save.sound??=true;save.best??=0;
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save));}catch{}};
const audio=createAudio(),view=$("view"),calm=matchMedia("(prefers-reduced-motion:reduce)").matches,touch=matchMedia("(pointer:coarse)").matches,still=location.hash.includes("still");
let gfx,world,scenery,run,mate,pilot,matePilot,screen="home",auto=true,time=0,shake=0,fade=1,rest=0,smokeT=0,puffT=0,tumble=0;
const smoke=[],puffs=[];

// ---- Screens ----
function labels(){$("sound").textContent=save.sound?"Sound on":"Sound off";$("invert").textContent=save.invert?"Up dives":"Up climbs";$("best").textContent=save.best?`Best ${num(save.best)}`:"";}
function show(n){screen=n;for(const k of ["home","paused","result"])$(k).hidden=k!==n;$("hud").hidden=$("touch").hidden=n!=="play";release();}
function begin(z,demo){auto=demo;run=createRun(world,z,scenery);pilot=createPilot(world,11,18);mate=createRun(world,Math.min(z+(z<20?16:60),5000),scenery);matePilot=createPilot(world,17,-14);smoke.length=puffs.length=0;cam.ready=false;fade=0;shake=0;rest=0;last=null;}
function play(){begin(0,false);show("play");$("pop").textContent="";card("The Summit");hintI=save.taught?9:0;hintT=0;audio.set(save.sound);audio.event({type:"jump"});labels();document.activeElement?.blur();}
function home(){begin([700,1200,2300,3300,3950][Math.floor(Math.random()*5)],true);show("home");labels();}
function pause(){if(screen==="play"&&!run.done){show("paused");audio.hush(true);$("resume").focus();}}
function resume(){show("play");audio.hush(false);last=null;document.activeElement?.blur();}
function card(t){const e=$("card");e.textContent=t;e.className="";void e.offsetWidth;e.className="on";}
function pop(t){const e=document.createElement("div");e.textContent=t;const p=$("pop");p.textContent="";p.append(e);e.onanimationend=()=>e.remove();}
function finish(){
  const s=run,old=save.best;save.best=Math.max(old,s.score);save.taught=true;store();
  $("rTitle").textContent=s.hits===0?"Not a scratch":s.hits<4?"Down alive":"Down, eventually";$("rScore").textContent=num(s.score);$("rBest").textContent=s.score>old?(old?`New best, up from ${num(old)}`:"First flight on record"):`Best ${num(old)}`;
  $("rList").innerHTML=[["Best line",num(s.best.line)],["Closest pass",s.best.close<90?s.best.close.toFixed(1)+" m":"None"],["Top speed",Math.round(s.best.speed*3.6)+" km/h"],["Crashes",s.hits]].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join("");show("result");
}

// ---- Input: put a finger anywhere and pull, like a stick ----
const keys=new Set(),KEYS={ArrowLeft:"l",a:"l",ArrowRight:"r",d:"r",ArrowUp:"u",w:"u",ArrowDown:"d",s:"d"};let stick=null;const input={x:0,y:0};
function release(){keys.clear();stick=null;$("ring").hidden=true;}
const pad=$("touch");
pad.addEventListener("pointerdown",e=>{e.preventDefault();if(stick)return;try{pad.setPointerCapture(e.pointerId);}catch{}stick={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};const r=$("ring");r.style.left=e.clientX+"px";r.style.top=e.clientY+"px";r.firstElementChild.style.transform="";r.hidden=false;});
pad.addEventListener("pointermove",e=>{if(!stick||e.pointerId!==stick.id)return;let dx=(e.clientX-stick.x)/64,dy=(e.clientY-stick.y)/64;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l;}stick.dx=dx;stick.dy=dy;$("ring").firstElementChild.style.transform=`translate(${dx*64}px,${dy*64}px)`;});
for(const n of ["pointerup","pointercancel","lostpointercapture"])pad.addEventListener(n,e=>{if(stick&&e.pointerId===stick.id){stick=null;$("ring").hidden=true;}});
addEventListener("keydown",e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.length===1?e.key.toLowerCase():e.key;if(screen==="play"){if(KEYS[k]){e.preventDefault();keys.add(KEYS[k]);}else if(k==="p"||k==="Escape")pause();else if(k==="r")play();}else if(screen==="paused"&&(k==="p"||k==="Escape"))resume();if(k==="m")sound();});
addEventListener("keyup",e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(KEYS[k])keys.delete(KEYS[k]);});
addEventListener("blur",release);addEventListener("contextmenu",e=>{if(screen==="play")e.preventDefault();});
function read(){const c=v=>Math.sign(v)*Math.pow(Math.abs(v),1.35);input.x=stick?c(stick.dx):(keys.has("r")?1:0)-(keys.has("l")?1:0);const y=stick?c(stick.dy):((keys.has("d")?1:0)-(keys.has("u")?1:0))*.85;input.y=save.invert?-y:y;}
function sound(){save.sound=!save.sound;store();labels();audio.set(save.sound);}
$("go").onclick=$("again").onclick=play;$("again2").onclick=()=>{audio.hush(false);play();};$("quit").onclick=$("quit2").onclick=()=>{audio.hush(false);home();};$("resume").onclick=resume;$("pause").onclick=pause;$("sound").onclick=sound;$("invert").onclick=()=>{save.invert=!save.invert;store();labels();};
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(world)pause();audio.hush(true);}else if(screen!=="paused")audio.hush(false);last=null;});

// ---- HUD ----
const txt=new Map(),put=(id,v)=>{if(txt.get(id)!==v){txt.set(id,v);$(id).textContent=v;}};let hintI=9,hintT=0;
const HINTS=[[touch?"Put a finger anywhere and pull to steer":"Steer with the arrow keys",s=>Math.abs(s.ix)>.5],["Dive for speed",s=>s.iy>.45],["Fly close to things to score",s=>s.score+s.line>250],["Follow the smoke if you lose the way",()=>hintT>4]];
function hud(s,dt){
  put("points",num(s.score));put("kmh",String(Math.round(s.v*3.6)));put("chain",s.line>5?`+${num(s.line)} ×${s.mult}`:"");
  const n=s.mode==="fly"&&s.clear<14;$("near").hidden=!n;if(n){put("metres",Math.max(0,s.clear).toFixed(1));put("what","metres");$("near").className=s.clear<5?"hot":"";}
  hintT+=dt;let t="";if(hintI<HINTS.length&&s.t>1.6){const [h,done]=HINTS[hintI];if(done(s)){hintI++;hintT=0;}else t=h;}put("hint",t);
}
const buzz=n=>{if(!calm)try{navigator.vibrate?.(n);}catch{}};
function events(s){
  for(const e of s.events){if(auto){continue;}audio.event(e);
    if(e.type==="section")card(e.name);else if(e.type==="under")pop(e.name);else if(e.type==="close"){pop(e.d.toFixed(1)+" m");shake=Math.max(shake,.45);buzz(20);}
    else if(e.type==="bank"&&e.got>=800)pop("+"+num(e.got));else if(e.type==="tower"&&e.d<8)pop("Threaded");else if(e.type==="scrape"){shake=.6;buzz(35);}else if(e.type==="thud"){shake=Math.max(shake,.7);buzz(30);}else if(e.type==="canopy"){card("The Lake");shake=.4;}
    if(e.type==="crash"){pop(e.why);shake=1.3;buzz(180);tumble=0;}}
  if(s.events.some(e=>e.type==="crash"||e.type==="scrape"||e.type==="thud")){const c=s.events.some(e=>e.type==="crash"),snow=s.y>1480?[.66,.76,.95]:[.55,.47,.38];for(let i=0;i<(c?46:14);i++)puffs.push({x:s.x,y:s.y-.6,z:s.z,vx:(Math.random()-.5)*16+s.vx*.12,vy:Math.random()*(c?13:5),vz:(Math.random()-.5)*16+s.vz*.12,r:.5+Math.random(),t:0,life:.8+Math.random()*1.4,c:snow});}
  s.events.length=0;
}

// ---- Scene ----
const cam={ready:false,x:0,y:0,z:0,dx:0,dy:0,dz:1,roll:0},m=new Float32Array(16);
function pose(s,k=1){
  const g=s.mode==="canopy"?-.05:s.g*.92+.10,c=Math.cos(g),f=[Math.sin(s.a)*c,Math.sin(g),Math.cos(s.a)*c],b=s.bank;let L=[Math.cos(s.a),0,-Math.sin(s.a)],U=[f[1]*L[2]-f[2]*L[1],f[2]*L[0]-f[0]*L[2],f[0]*L[1]-f[1]*L[0]];
  if(s.mode==="crash"&&!k)return;const cb=Math.cos(b),sb=Math.sin(b),l=L.map((x,i)=>x*cb+U[i]*sb),u=U.map((x,i)=>x*cb-L[i]*sb);
  let F=f,Y=u,X=l;if(s.mode==="crash"){const r=s.dead*7,cr=Math.cos(r),sr=Math.sin(r);F=f.map((x,i)=>x*cr+u[i]*sr);Y=u.map((x,i)=>x*cr-f[i]*sr);}
  if(s.mode==="canopy"){const t=clamp(s.dead*1.2,0,1)*1.35,cr=Math.cos(t),sr=Math.sin(t);F=f.map((x,i)=>x*cr+u[i]*sr);Y=u.map((x,i)=>x*cr-f[i]*sr);}
  m[0]=X[0];m[1]=X[1];m[2]=X[2];m[4]=Y[0];m[5]=Y[1];m[6]=Y[2];m[8]=F[0];m[9]=F[1];m[10]=F[2];m[12]=s.x;m[13]=s.y;m[14]=s.z;m[3]=m[7]=m[11]=0;m[15]=1;return m;
}
function camera(s,dt){
  const f=[Math.sin(s.a)*Math.cos(s.g),Math.sin(s.g),Math.cos(s.a)*Math.cos(s.g)],hold=s.mode==="crash";
  if(!cam.ready){[cam.dx,cam.dy,cam.dz]=f;cam.roll=0;cam.ready=true;}
  if(!hold){const k=1-Math.exp(-dt*5.2);cam.dx+=(f[0]-cam.dx)*k;cam.dy+=(f[1]-cam.dy)*k;cam.dz+=(f[2]-cam.dz)*k;const q=s.mode==="canopy"?14:4.5+s.v*.014,l=Math.hypot(cam.dx,cam.dy,cam.dz);cam.x=s.x-cam.dx/l*q;cam.y=s.y-cam.dy/l*q+(s.mode==="canopy"?4:1.3);cam.z=s.z-cam.dz/l*q;cam.roll+=(s.bank*.42-cam.roll)*(1-Math.exp(-dt*4));}
  else{const k=1-Math.exp(-dt*3.2),l=Math.hypot(cam.dx,cam.dz)||1;cam.dy+=(-.25-cam.dy)*k;cam.x+=(s.x-cam.dx/l*8.5-cam.x)*k*1.6;cam.y+=(s.y+3.6-cam.y)*k*1.6;cam.z+=(s.z-cam.dz/l*8.5-cam.z)*k*1.6;cam.roll*=1-dt*2;}
  const ground=world.height(cam.x,cam.z)+1.1;const y=Math.max(cam.y,ground,1.2);
  shake=Math.max(0,shake-dt*1.7);const rough=calm?0:shake*shake*.35+(s.mode==="fly"?Math.max(0,s.v-55)*.0006+Math.max(0,1-s.clear/8)*.018:0),j=n=>(Math.sin(time*61*n)+Math.sin(time*37.7*n+1))*rough;
  const o=gfx.cam;o.x=cam.x+j(1);o.y=y+j(1.13);o.z=cam.z+j(.9);const tx=s.x+cam.dx*13,ty=s.y+cam.dy*13+(gfx.aspect<1?.9:.5),tz=s.z+cam.dz*13;o.f[0]=tx-o.x;o.f[1]=ty-o.y;o.f[2]=tz-o.z;o.roll=calm?cam.roll*.4:cam.roll;
  const base=gfx.aspect<1?mix(1.0,.70,clamp((gfx.aspect-.42)/.58,0,1)):.66;o.tan=base+clamp((s.v-40)/50,-.1,1)*.17;
}
function drawAll(dt){
  const s=run;time+=dt;camera(s,dt);gfx.begin(dt,{x:s.x,y:s.y,z:s.z,r:s.mode==="canopy"?3.4:1.05});
  const flex=q=>[.10+clamp((q.v-40)/60,-.1,.5)*.25+Math.max(0,-q.iy)*.12,q.ix*.10,clamp(q.v/60,.3,1.4)];
  pose(s);gfx.solid("you",m,flex(s));if(s.mode==="canopy"&&s.dead>.25){const k=clamp((s.dead-.25)*1.6,.1,1),c=Math.cos(s.a),q=Math.sin(s.a);m.set([c*k,0,-q*k,0,0,k,0,0,q,0,c,0,s.x,s.y+.3,s.z,1]);gfx.solid("canopy",m,null);}
  const d=Math.hypot(mate.x-gfx.cam.x,mate.y-gfx.cam.y,mate.z-gfx.cam.z);if(d>3.5&&mate.mode==="fly"){pose(mate);gfx.solid("mate",m,flex(mate));}
  for(const p of smoke){const a=p.t/7;if(Math.hypot(p.x-gfx.cam.x,p.y-gfx.cam.y,p.z-gfx.cam.z)>4)gfx.puff(p.x,p.y,p.z,.5+p.t*.55,[1.5,.20,.06],.55*(1-a)*Math.min(1,p.t*5));}
  for(const p of puffs)gfx.puff(p.x,p.y,p.z,p.r*(1+p.t*2.6),p.c,.8*(1-p.t/p.life));
  const v=s.mode==="fly"?clamp((s.v-36)/45,0,1):0;gfx.finish({vx:s.vx,vy:s.vy,vz:s.vz,wind:v*.5,blur:calm?0:v*.10+Math.max(0,1-s.clear/9)*.02*v,fx:.5,fy:.5,fade});
}
function step(dt){
  const s=run;read();fade=Math.min(1,fade+dt*1.8);
  rest=Math.min(.07,rest+dt);
  while(rest>=STEP&&!s.done){rest-=STEP;if(auto){const [x,y]=pilot(s);s.step(STEP,x,y);}else s.step(STEP,input.x,input.y);
    // The partner keeps a little ahead: slower when you fall behind, gone when you pass.
    const gap=mate.z-s.z,[mx,my]=matePilot(mate);mate.step(STEP*clamp(1.65-gap/110,.45,1.6),mx,my);mate.events.length=0;}
  if(mate.mode!=="fly"&&s.mode==="fly"&&s.z<5000||s.z-mate.z>60){const z=Math.min(5200,s.z+130),old=smoke.length;mate=createRun(world,z,scenery);if(old)smoke.length=0;}
  smokeT+=dt;if(smokeT>.055){smokeT=0;if(mate.mode==="fly")smoke.push({x:mate.x-Math.sin(mate.a)*1.4,y:mate.y,z:mate.z-Math.cos(mate.a)*1.4,t:0});}
  for(let i=smoke.length-1;i>=0;i--)if((smoke[i].t+=dt)>7)smoke.splice(i,1);
  for(let i=puffs.length-1;i>=0;i--){const p=puffs[i];p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=1-dt*2;p.vz*=1-dt*2;p.vy-=9*dt;if(p.t>p.life)puffs.splice(i,1);}
  // Skimming snow lifts a plume.
  puffT+=dt;if(s.mode==="fly"&&s.what==="ground"&&s.clear<4.5&&!s.side&&puffT>.03&&puffs.length<120){puffT=0;puffs.push({x:s.x-Math.sin(s.a)*2,y:s.y-s.clear,z:s.z-Math.cos(s.a)*2,vx:(Math.random()-.5)*3+s.vx*.25,vy:2+Math.random()*3,vz:(Math.random()-.5)*3+s.vz*.25,r:.5,t:0,life:.9,c:s.y>1480?[.95,.97,1]:[.50,.43,.33]});}
  events(s);audio.frame(s,screen==="play");
  if(screen==="play")hud(s,dt);
  if(s.mode==="crash"){fade=s.dead>1.6?Math.max(0,1-(s.dead-1.6)*4):1;if(s.dead>1.9){if(auto)home();else{s.restart();s.events.length=0;const z=s.z;mate=createRun(world,Math.min(5200,z+(z<20?16:60)),scenery);smoke.length=0;cam.ready=false;fade=0;}}}
  if(s.done||auto&&s.mode==="canopy"&&s.dead>4){if(auto)home();else if(screen==="play")finish();}
}

// ---- Loop with a resolution that follows the frame time ----
let last=null,scale=1,acc=0,frames=0,settle=0,fps=0,since=0;
// Measured from the canvas itself: an in-app viewer can report a zero-sized window at load.
function size(){if(!gfx)return;const w=view.clientWidth,h=view.clientHeight;if(w<2||h<2)return;const dpr=Math.min(2,window.devicePixelRatio||1),k=dpr*Math.min(1,Math.sqrt(1.9e6/(w*h*dpr*dpr)))*scale;gfx.resize(Math.max(2,Math.round(w*k)),Math.max(2,Math.round(h*k)));}
addEventListener("resize",size);if(window.ResizeObserver)new ResizeObserver(size).observe(view);
function tick(now){
  requestAnimationFrame(tick);if(gfx.gl.isContextLost())return;if(last===null){last=now;return;}
  const real=(now-last)/1000;last=now;if(screen==="paused")return;if(view.width<2||++since>30){since=0;size();}const dt=Math.min(.05,real);
  if(real<.25){acc+=real;frames++;if(acc>.75){fps=frames/acc;settle++;if(fps<53&&scale>.45&&settle>1){scale=Math.max(.45,scale*(fps<40?.78:.9));size();settle=-1;}else if(fps>58&&scale<1&&settle>14){scale=Math.min(1,scale*1.08);size();settle=0;}acc=0;frames=0;}}
  if(screen!=="result")step(dt);drawAll(screen==="result"?dt*.0001:dt);
}
async function load(){
  if(!document.createElement("canvas").getContext("webgl2"))throw 0;
  const g=build(),bar=$("load").firstElementChild,wait=()=>new Promise(r=>setTimeout(r));let r,t=performance.now();while(!(r=g.next()).done)if(performance.now()-t>40){bar.style.width=r.value*92+"%";await wait();t=performance.now();}
  world=createWorld(r.value);scenery=createProps(world);await wait();gfx=createGfx(view,world,scenery);if(!gfx)throw 0;size();
  view.addEventListener("webglcontextlost",e=>{e.preventDefault();pause();});view.addEventListener("webglcontextrestored",()=>location.reload());
  $("load").hidden=true;$("menu").hidden=false;home();
  window.__pu={get run(){return run;},get mate(){return mate;},get fps(){return fps;},get scale(){return scale;},get screen(){return screen;},input,save,world,gfx,play,begin,home,show,step,draw:drawAll,finish,auto(v){auto=v;},ready:true};
  if(!still)requestAnimationFrame(tick);
}
load().catch(e=>{$("fail").hidden=false;$("home").hidden=true;if(e)console.error(e);});
