import {surface,faceAt} from "./wave.mjs";
import {SPOTS,GOAL_TEXT,createRun,createBot,goalsMet,comboWindow} from "./sim.mjs";
import {createGfx} from "./gfx.mjs";
import {createRider} from "./rider.mjs";
import {createAudio} from "./audio.mjs";
const $=id=>document.getElementById(id),KEY="ride-or-tide-1";
const save=(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}})();
save.best??={};save.goals??={};save.sound??=true;
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save));}catch{}};
const STAR='<svg viewBox="0 0 24 24"><path d="m12 1 3.3 7 7.7.9-5.700 5.200 1.500 7.600L12 17.900 5.200 21.700l1.500-7.600L1 8.900 8.700 8z"/></svg>';
const gfx=createGfx($("view"));
if(!gfx){$("fail").hidden=false;$("menu").hidden=true;}
else{
const audio=createAudio(),rider=createRider(gfx),cam=gfx.cam,calm=matchMedia("(prefers-reduced-motion:reduce)").matches;
let screen="menu",spot=SPOTS.find(x=>x.id===save.spot)||SPOTS[0],run,bot,input={left:false,right:false,act:false},slow=1,shake=0,tube=0;
const q={z:0,y:0},m=new Float32Array(16);

// ---- Screens ----
const DOT={glass:"linear-gradient(#bfe6ee 45%,#0d9c8c 46%)",ember:"linear-gradient(#ff8a3c 45%,#123f4d 46%)",ring:"radial-gradient(circle at 60% 35%,#f0a050 26%,#0000 28%),linear-gradient(#04060c 50%,#0ec9a8 52%)"};
function drawSpots(){
  $("spots").innerHTML=SPOTS.map(x=>`<button class="spot" role="radio" id="spot-${x.id}" aria-checked="${x===spot}"><i style="background:${DOT[x.id]}"></i><b>${x.name}</b><span>${x.line}</span><em>${(save.best[x.id]||0).toLocaleString("en-US")}<div class="stars">${x.goals.map((_,i)=>STAR.replace("<svg",`<svg class="${save.goals[x.id]?.[i]?"got":""}"`)).join("")}</div></em></button>`).join("");
  SPOTS.forEach(x=>$("spot-"+x.id).onclick=()=>{if(x===spot)return;spot=x;save.spot=x.id;store();drawSpots();$("spot-"+x.id).focus();attract();});
}
function start(seed,demo){
  run=createRun(spot,seed);bot=demo?createBot(seed):null;gfx.look(spot.id,spot.space);rider.reset();audio.spot(!!spot.space);slow=1;shake=0;tube=0;cam.ready=false;last=null;
}
function attract(){start(1+Math.floor(Math.random()*9999),true);}
function show(name){
  screen=name;$("menu").hidden=name!=="menu";$("paused").hidden=name!=="paused";$("result").hidden=name!=="result";
  $("hud").hidden=name!=="play";$("pads").hidden=name!=="play";release();
}
function play(seed){start(Number.isInteger(seed)?seed:Date.now()%1e9,false);$("pop").textContent="";show("play");hintStep=save.taught?9:0;hintT=0;$("hint").textContent="";audio.set(save.sound);soundLabel();document.activeElement?.blur();}
function menu(){show("menu");drawSpots();attract();}
function pause(){if(screen==="play"){show("paused");audio.hush(true);$("resume").focus();}}
function resume(){show("play");audio.hush(false);last=null;document.activeElement?.blur();}
function soundLabel(){$("sound").textContent=save.sound?"Sound on":"Sound off";$("sound").setAttribute("aria-pressed",save.sound);}

// ---- Judges: each one only cares about one thing ----
const JUDGES=[
  {name:"Gull",svg:'<svg viewBox="0 0 84 76"><ellipse cx="42" cy="76" rx="27" ry="24" fill="#dfe6e4"/><circle cx="42" cy="34" r="22" fill="#fff"/><path d="m56 32 24 8-24 7z" fill="#ffb02e"/><circle cx="47" cy="28" r="4.500" fill="#06303a"/><path d="M38 20l16 4" stroke="#06303a" stroke-width="4"/><path d="M18 70c-6-16 0-26 8-28l4 34z" fill="#8fa3a6"/></svg>',
   rate:s=>1.5+s.best.air*1.5+s.best.spin/240+s.best.glide*.45,say:n=>n>8?"Proper flying.":n>5?"I have seen higher chips.":"You left the water?"},
  {name:"Crab",svg:'<svg viewBox="0 0 84 76"><path d="M10 34C2 22 8 10 20 10l-4 10 10-2c0 10-6 16-16 16zM74 34c8-12 2-24-10-24l4 10-10-2c0 10 6 16 16 16z" fill="#ff5a2a"/><path d="m16 32 12 16M68 32 56 48M14 66l14-8M70 66l-14-8" stroke="#d63f16" stroke-width="5"/><ellipse cx="42" cy="54" rx="26" ry="18" fill="#ff5a2a"/><path d="M34 38V24M50 38V24" stroke="#d63f16" stroke-width="4"/><circle cx="34" cy="22" r="6" fill="#fff"/><circle cx="50" cy="22" r="6" fill="#fff"/><circle cx="35" cy="23" r="2.800" fill="#06303a"/><circle cx="51" cy="23" r="2.800" fill="#06303a"/><path d="M34 60q8 5 16 0" stroke="#06303a" stroke-width="3" fill="none"/></svg>',
   rate:s=>2+s.best.tube*1.7+s.best.pier*1.2,say:n=>n>8?"Deep. I felt that.":n>5?"Cosy, but short.":"Get under the roof."},
  {name:"Seal",svg:'<svg viewBox="0 0 84 76"><path d="M14 76C10 34 24 10 44 10s32 22 28 66z" fill="#5d7480"/><ellipse cx="44" cy="42" rx="17" ry="12" fill="#a9bcc2"/><ellipse cx="44" cy="35" rx="6" ry="4" fill="#06303a"/><circle cx="31" cy="27" r="4" fill="#06303a"/><circle cx="57" cy="27" r="4" fill="#06303a"/><path d="M28 43 8 39M28 47 9 50M60 43l20-4M60 47l19 3" stroke="#fff8e8" stroke-width="2"/></svg>',
   rate:s=>2+Math.log10(1+s.best.combo/400)*3.6-s.best.wipes*.5,say:n=>n>8?"One long sentence.":n>5?"Good. Now link it.":"Too many commas."},
];
function finish(){
  const s=run,met=goalsMet(s),old=save.best[spot.id]||0,g=save.goals[spot.id]??=[];
  met.forEach((v,i)=>{if(v)g[i]=true;});if(s.score>old)save.best[spot.id]=s.score;save.taught=true;store();
  const marks=JUDGES.map(j=>Math.max(1,Math.min(10,Math.round(j.rate(s)*2)/2))),sum=marks.reduce((a,b)=>a+b,0);
  $("verdict").textContent=sum>27?"Tide bows":sum>22?"Salt royalty":sum>16?"Solid ride":sum>10?"Damp effort":"Shark snack";
  $("total").textContent=s.score.toLocaleString("en-US");
  $("record").textContent=s.score>old?(old?`New best, up from ${old.toLocaleString("en-US")}`:"First score on the board"):`Best ${old.toLocaleString("en-US")}`;
  $("judges").innerHTML=JUDGES.map((j,i)=>`<div class="judge">${j.svg}<b style="animation-delay:${.25+i*.3}s">${marks[i]}</b><span>${j.say(marks[i])}</span></div>`).join("");
  $("goals").innerHTML=spot.goals.map(([k,n],i)=>`<li class="${met[i]?"got":""}">${STAR}${GOAL_TEXT[k](n)}</li>`).join("");
  const b=s.best;$("stats").textContent=`Best combo ${Math.round(b.combo).toLocaleString("en-US")} · longest tube ${b.tube.toFixed(1)}\u00a0s · longest air ${b.air.toFixed(1)}\u00a0s · shells\u00a0${b.shells}`;
  show("result");
}

// ---- Input ----
const KEYS={ArrowLeft:"left",ArrowUp:"left",a:"left",A:"left",w:"left",W:"left",ArrowRight:"right",ArrowDown:"right",d:"right",D:"right",s:"right",S:"right"," ":"act"};
const held={left:new Set(),right:new Set(),act:new Set()};
function put(k,id,on){on?held[k].add(id):held[k].delete(id);input[k]=held[k].size>0;$(k).classList.toggle("on",input[k]);}
function release(){for(const k in held){held[k].clear();input[k]=false;$(k).classList.remove("on");}}
addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(screen==="play"){if(KEYS[e.key]){e.preventDefault();if(!e.repeat)put(KEYS[e.key],"key"+e.key,true);}else if(e.key==="p"||e.key==="P"||e.key==="Escape")pause();}
  else if(screen==="paused"&&(e.key==="p"||e.key==="P"||e.key==="Escape"))resume();
  if(e.key==="m"||e.key==="M")toggleSound();
});
addEventListener("keyup",e=>{if(KEYS[e.key])put(KEYS[e.key],"key"+e.key,false);});
for(const k of ["left","right","act"]){const b=$(k);
  b.addEventListener("pointerdown",e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch{}put(k,e.pointerId,true);});
  for(const n of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(n,e=>put(k,e.pointerId,false));}
addEventListener("contextmenu",e=>{if(screen==="play")e.preventDefault();});
function toggleSound(){save.sound=!save.sound;store();soundLabel();audio.set(save.sound);}
$("go").onclick=play;$("again").onclick=play;$("back").onclick=menu;$("quit").onclick=()=>{audio.hush(false);menu();};$("resume").onclick=resume;$("pause").onclick=pause;$("sound").onclick=toggleSound;
document.addEventListener("visibilitychange",()=>{if(document.hidden){pause();audio.hush(true);}else if(screen!=="paused")audio.hush(false);last=null;});
addEventListener("blur",release);

// ---- HUD ----
const txt=new Map(),put2=(id,v)=>{if(txt.get(id)!==v){txt.set(id,v);$(id).textContent=v;}};
function pop(text,cls=""){const e=document.createElement("div");e.textContent=text;e.className=cls;const p=$("pop");while(p.children.length>1)p.firstChild.remove();p.append(e);e.onanimationend=()=>e.remove();}
let hintStep=9,hintT=0;
const touch=matchMedia("(pointer:coarse)").matches;
const HINTS=[
  ["Hold right to drop and build speed",s=>s.p<4.9],
  ["Now hold left, climb and fly off the top",s=>s.mode==="air"],
  ["Left or right spins. Hold "+(touch?"the middle button":"space")+" for wings",s=>s.mode==="ride"&&hintT>1],
  ["Hold Stall to slow down and get under the lip",s=>s.covered||hintT>7],
  ["Link tricks before the fuse burns out",()=>hintT>4],
];
function hints(s,dt){
  hintT+=dt;let text="";
  if(hintStep<HINTS.length){const [t,done]=HINTS[hintStep];if(done(s)){hintStep++;hintT=0;if(hintStep===HINTS.length){save.taught=true;store();}}else text=t;}
  else if(s.far>1&&s.mode==="ride")text="The wave is behind you. Hold Stall";
  put2("hint",text);
}
function hud(s,dt){
  put2("points",Math.round(s.score).toLocaleString("en-US"));
  const t=Math.max(0,Math.ceil(s.time));put2("time",t?String(t):"Last trick");$("time").className=t<=10?"low":"";
  put2("actName",s.mode==="air"?"Wings":"Stall");
  const c=s.mult>0&&s.mode!=="wipe";$("combo").hidden=!c;
  if(c){put2("chain",s.covered?`In the tube ${s.tube.toFixed(1)} s`:s.names.slice(-3).join(" + ")||"Shells");put2("cbase",Math.round(s.base).toLocaleString("en-US"));put2("cmult","×"+s.mult);$("fuse").firstElementChild.style.transform=`scaleX(${Math.max(0,Math.min(1,s.mode==="air"||s.covered?1:s.comboT/comboWindow(s.mult)))})`;}
  hints(s,dt);
}
function events(s){
  for(const e of s.events){
    if(screen!=="play"&&!bot)continue;
    if(!bot)audio.event(e);
    if(e.type==="land"||e.type==="snap"||e.type==="wipe"){
      const big=e.type==="wipe"?70:e.type==="snap"?42:34,side=e.type==="snap"?-1:1;
      for(let i=0;i<big;i++)gfx.spray(s.d+(Math.random()-.5)*1.4,s.y+.2,s.z,s.vx*0+(Math.random()-.5)*7,2+Math.random()*7,(Math.random()-.2)*6*side,.6+Math.random()*.7,.08+Math.random()*.45);
      shake=Math.max(shake,e.type==="wipe"?1:.4);
    }
    if(e.type==="smash")for(let i=0;i<20;i++)gfx.spray(e.d,e.y,e.z,(Math.random()-.5)*9,3+Math.random()*6,(Math.random()-.5)*9,.8,.1);
    if(e.type==="launch")for(let i=0;i<18;i++)gfx.spray(s.d,s.y,s.z,-2+Math.random()*3,3+Math.random()*6,-1-Math.random()*3,.7,.1+Math.random()*.3);
    if(bot)continue;
    if(e.type==="trick")pop(e.name);
    else if(e.type==="bank"&&e.total>=1500)pop("+"+Math.round(e.total).toLocaleString("en-US"),"good");
    else if(e.type==="wipe")pop(e.why,"bad");
    else if(e.type==="pierAhead")pop("Pier ahead. Aim between the posts","good");
    else if(e.type==="tubeOut"&&e.time>2)slow=.45;
    if(e.type==="wipe"||e.type==="land")try{if(!calm)navigator.vibrate?.(e.type==="wipe"?90:18);}catch{}
  }
  s.events.length=0;
}

// ---- Scene ----
const place=(d,y,z,ry,k,rx=0)=>{const c=Math.cos(ry)*k,s=Math.sin(ry)*k,cx=Math.cos(rx),sx=Math.sin(rx);m[0]=c;m[1]=0;m[2]=-s;m[3]=0;m[4]=s*sx;m[5]=cx*k;m[6]=c*sx;m[7]=0;m[8]=s*cx;m[9]=-sx*k;m[10]=c*cx;m[11]=0;m[12]=d;m[13]=y;m[14]=z;m[15]=1;return m;};
const W1=[1,1,1],GOLD=[1.1,1,.9],ICE=[.7,1.2,1.15];
function objects(s,t){
  const space=s.spot.space;
  for(const o of s.objects){
    const d=o.x-s.xc;if(d<-14||d>150)continue;
    if(o.kind==="pier"){gfx.tint(W1,0);gfx.draw("pier",place(d,0,0,0,1));continue;}
    surface(d,o.p,s.H,s.k,q);const y=q.y+(o.air||0);
    if(o.kind==="shell"){gfx.tint(space?ICE:GOLD,.5);gfx.draw("shell",place(d,y+.8,q.z+(o.air?.3:.4),t*2.6+o.x,.62));}
    else if(o.kind==="buoy"){gfx.tint(W1,space?.25:.05);gfx.draw("buoy",place(d,y+.25,q.z,o.turn,.95,Math.sin(t*2+o.x)*.3));}
    else{gfx.tint(W1,.04);gfx.draw(space?"rock":"crate",place(d,y+.3,q.z,o.turn+t*.4,space?.95:1,Math.sin(t*1.6+o.x)*.35));}
  }
  gfx.tint(W1,0);
  for(let i=0;i<5;i++){ // things to pass: boats in the channel, or drifting rocks
    const span=390,x=((i*78+31*Math.sin(i*4.7)-s.xc)%span+span)%span-40,z=17+((i*37)%29);
    if(space)gfx.draw("rock",place(x,3+((i*5)%14)+Math.sin(t*.4+i),z+6,t*.1+i,1.2+(i*7%5)*.7,t*.13));
    else if(i%2===0)gfx.draw("boat",place(x,.25+.18*Math.sin(t*1.3+i),z,2.5+i,1,.05*Math.sin(t+i)));
  }
  if(!space)for(let i=0;i<7;i++){const a=t*(.16+i*.013)+i*1.9,R=12+i*3;gfx.draw("gull",place(42+Math.cos(a)*R+i*4,10+i*1.1+Math.sin(t*.7+i),12+Math.sin(a)*R*.8,-a-Math.PI/2,.95,.35+.12*Math.sin(t*5+i)));}
}
const E=[0,0,0],L=[0,0,0];
function camera(s,dt){
  const H=s.H,air=s.mode==="air"?Math.min(1,s.air*2.5):0;
  const inside=s.mode==="ride"?Math.max(0,Math.min(1,s.covered?1:(11-s.d)/4)):s.mode==="wipe"?tube:0;tube+=(inside-tube)*Math.min(1,dt*4.5);
  // In the air the camera rises above the rider, so the landing stays in view.
  E[0]=s.d-6.1+.7*air;E[1]=Math.max(1.5,s.y*.62+1.75);E[1]+=(s.y+2.1-E[1])*air;E[2]=s.z+3+air*.4;
  L[0]=s.d+6-4*air;L[1]=s.y*.62+.75;L[1]+=(s.y-.35-Math.min(2,s.y*.13)-L[1])*air;L[2]=s.z*.75-.2;
  // Climb in front of the crest, never through it.
  if(air){surface(E[0],10,H,s.k,q);if(cam.eye[1]<q.y+1.1)E[2]=Math.max(E[2],q.z+3.2);}
  const te=[s.d-4.3,Math.max(.95,.27*H+(s.y-.25*H)*.35),.22*H],tl=[s.d+7,.33*H,.22*H];
  for(let i=0;i<3;i++){E[i]+=(te[i]-E[i])*tube;L[i]+=(tl[i]-L[i])*tube;}
  if(tube<.5&&E[2]<H*1.4){faceAt(E[0],E[2],H,s.k,q);if(q.p<8)E[1]=Math.max(E[1],q.y+1.1);}
  if(screen==="menu"){if(innerWidth>innerHeight)L[2]-=5;else L[1]-=2.6;} // clear of the title
  const a=cam.ready?1-Math.exp(-dt*7):1,b=cam.ready?1-Math.exp(-dt*9):1;cam.ready=true;
  for(let i=0;i<3;i++){cam.eye[i]+=(E[i]-cam.eye[i])*a;cam.look[i]+=(L[i]-cam.look[i])*b;}
  shake=Math.max(0,shake-dt*2.2);if(shake&&!calm){const k=shake*shake*.22,t=s.t*40;cam.eye[1]+=Math.sin(t)*k;cam.eye[2]+=Math.sin(t*1.3)*k;}
  cam.fov=1.05+Math.min(.16,Math.max(0,s.V-11)*.016)+.12*tube;cam.up[2]=calm?0:s.mode==="ride"?s.w*.012:0;
}

// ---- Loop with a resolution that follows the frame time ----
let last=null,scale=1,acc=0,frames=0,settle=0,fps=0,sinceSize=0;
// Measured from the canvas itself: an in-app viewer can report a zero-sized window at load
// and never send a resize event, which would leave a single stretched pixel.
const view=$("view");
function size(){
  const w=view.clientWidth,h=view.clientHeight;if(w<2||h<2)return;
  const dpr=Math.min(2,window.devicePixelRatio||1),k=dpr*Math.min(1,Math.sqrt(2.6e6/(w*h*dpr*dpr)))*scale;
  gfx.resize(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));
}
addEventListener("resize",size);if(window.ResizeObserver)new ResizeObserver(size).observe(view);size();
function draw(s,dt){
  camera(s,dt);gfx.effects(dt,s);gfx.begin(s);
  if(!(s.safe>1.2&&Math.sin(s.t*40)>0))rider.draw(s,dt);
  objects(s,s.t);
  gfx.finish(s,s.mode==="ride"?.62:0);
}
function step(dt){
  const s=run;slow+=(1-slow)*Math.min(1,dt*1.6);
  const n=Math.max(1,Math.ceil(dt*120)),h=dt*slow/n;
  for(let i=0;i<n&&!s.over;i++)s.step(h,bot?bot(s):input);
  events(s);audio.frame(s,screen==="play");
  if(screen==="play")hud(s,dt);
  if(s.over){if(bot)attract();else if(screen==="play")finish();}
}
function tick(now){
  requestAnimationFrame(tick);if(gfx.gl.isContextLost())return;
  if(last===null){last=now;return;}
  const real=(now-last)/1000;last=now;if(screen==="paused")return;
  if(view.width<2||view.height<2||++sinceSize>30){sinceSize=0;size();}
  const dt=Math.min(.05,real);
  if(real<.2){acc+=real;frames++;if(acc>.75){fps=frames/acc;settle++;
    // Drop quickly when slow, climb back rarely, so the picture does not pulse.
    if(fps<53&&scale>.5&&settle>1){scale=Math.max(.5,scale*(fps<40?.8:.9));size();settle=-1;}
    else if(fps>58&&scale<1&&settle>14){scale=Math.min(1,scale*1.08);size();settle=0;}
    acc=0;frames=0;}}
  if(screen!=="result"||!run.over)step(dt);
  draw(run,screen==="result"?0:dt);
}
$("view").addEventListener("webglcontextlost",e=>{e.preventDefault();pause();});
$("view").addEventListener("webglcontextrestored",()=>location.reload());
soundLabel();drawSpots();attract();
window.__tide={get run(){return run;},get fps(){return fps;},get scale(){return scale;},get screen(){return screen;},input,cam,step,draw:dt=>draw(run,dt),play,bot(v){bot=v?createBot(v):null;},hud:()=>hud(run,0),spot(i){spot=SPOTS[i];}};
if(!location.hash.includes("still"))requestAnimationFrame(tick);
}
