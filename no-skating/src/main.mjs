import {STEP,GUARD_R,BOARDS,height,createRun,createBot} from "./sim.mjs";
import {WORLDS,LEVELS} from "./levels.mjs";
import {createGfx} from "./gfx.mjs";
import {createRider} from "./rider.mjs";
import {createAudio} from "./audio.mjs";
const $=id=>document.getElementById(id),KEY="no-skating-1",num=v=>Math.round(v).toLocaleString("en-US");
const save=(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{};}catch{return {};}})();
save.levels??={};save.endless??={best:0,planets:0};save.board??="stock";save.sound??=true;
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save));}catch{}};
const STAR='<svg viewBox="0 0 24 24"><path d="m12 2 3 6.600 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z"/></svg>';
const CAN='<svg viewBox="0 0 20 38"><path d="M7 2h6v6H7zM3 12q0-4 7-4t7 4v24H3z"/></svg>';

// Paper, two inks and black for every district.
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const INKS=[["#fbf3df","#ff5c93","#0a63c9","#17142b"],["#fff6dc","#ffc21f","#6a35c9","#1c1430"],["#f4f7ea","#3fcfae","#d8326f","#1b1230"],["#f6f9fb","#6fc3f5","#3340b5","#10163a"],["#fff3de","#ff8a3d","#00897b","#1a1a26"],["#fdf0e0","#f0433a","#34308f","#140f22"]];
const KINDS={rock:0,ring:1,gum:2,ice:3,soda:4,spin:5,exit:6,hq:7};
const SAY={
  rock:["Get off my lawn.","I was asleep.","Again? Really?","There is a sign.","I am calling someone.","Not on my good side."],ring:["Those are new rings!","Mind the jewellery.","That is not a rail."],
  gum:["Boing? Seriously?","I am not a toy.","Chewed again."],ice:["Close the door!","Cold wheels!","I just polished that."],soda:["Glub.","No refunds.","Do not shake me."],spin:["I feel sick.","Wheeee. I mean, stop.","Hold on. Or do not."],
  hq:["This is private property!"],exit:["Fine. Go. Leave."],smash:["That was my sign!","Vandal!","I paid for that!"]};
const GUARD=["Halt!","No skating!","I have your description!","Walk, do not roll!","This goes in the report!","I can do this all day!"];
const TITLES=["Case closed","Clean getaway","Still at large","No witnesses","Evidence lost"],FAILS=["Busted","Caught rolling","Written up","Board confiscated"];

const gfx=createGfx($("view"));
if(!gfx){$("fail").hidden=false;$("home").hidden=true;}
else{
const audio=createAudio(),rider=createRider(gfx),cam=gfx.cam,calm=matchMedia("(prefers-reduced-motion:reduce)").matches,touch=matchMedia("(pointer:coarse)").matches;
let screen="home",level=null,run,bot=null,world=0,freeze=0,slow=1,shake=0,endT=0,half=26,time=0,guardMood=0,view3={x:0,y:0};
const starsOf=id=>{const r=save.levels[id];return r?[!!r.won,r.cans?.every(Boolean)&&r.cans.length===3,!!r.target]:[false,false,false];};
const total=()=>LEVELS.reduce((n,l)=>n+starsOf(l.id).filter(Boolean).length,0);
const open=l=>{const i=LEVELS.indexOf(l);return i===0||!!save.levels[LEVELS[i-1].id]?.won||!!save.levels[l.id];};
const board=()=>{const b=BOARDS.find(x=>x.id===save.board)||BOARDS[0];return total()>=b.stars?b:BOARDS[0];};

// ---- Inks ----
let inkNow=INKS[0].map(rgb);const inkTo=i=>INKS[i%6];
function paint(i,now){
  world=i;const h=inkTo(i),r=document.documentElement.style;r.setProperty("--paper",h[0]);r.setProperty("--a",h[1]);r.setProperty("--b",h[2]);r.setProperty("--k",h[3]);audio.song(i);
  if(now)inkNow=h.map(rgb);
}
function blend(dt){const h=inkTo(world);const k=Math.min(1,dt*3);h.forEach((c,i)=>{const t=rgb(c);for(let j=0;j<3;j++)inkNow[i][j]+=(t[j]-inkNow[i][j])*k;});gfx.inks={paper:inkNow[0],a:inkNow[1],b:inkNow[2],k:inkNow[3]};}

// ---- Runs and screens ----
function begin(l,seed,demo){
  level=l;run=createRun(seed,demo?BOARDS[0]:board(),l);bot=demo?createBot(seed):null;paint(l?l.world:demo?seed%6:0,true);
  gfx.clear();freeze=0;slow=1;shake=0;endT=0;guardMood=0;cam.ready=false;last=null;$("pop").textContent="";$("shout").className="";hudCans=null;
}
function attract(){begin(null,1+Math.floor(Math.random()*9999),true);}
function show(name){screen=name;for(const id of ["home","map","boards","brief","paused","result"])$(id).hidden=id!==name;const p=name==="play";$("hud").hidden=$("touch").hidden=!p;release();}
function home(){show("home");attract();}
function play(l,seed){
  begin(l,l?l.seed:Number.isInteger(seed)?seed:Date.now()%1e9,false);show("play");hintStep=save.taught?9:0;hintT=0;ruleT=l&&save.taught?5:0;audio.set(save.sound);soundLabel();document.activeElement?.blur();
}
function pause(){if(screen==="play"&&!run.over){show("paused");audio.hush(true);$("resume").focus();}}
function resume(){show("play");audio.hush(false);last=null;document.activeElement?.blur();}
function soundLabel(){$("sound").textContent=save.sound?"Sound on":"Sound off";$("sound").setAttribute("aria-pressed",save.sound);}
const starRow=a=>`<div class="st">${a.map(v=>STAR.replace("<svg",`<svg class="${v?"got":""}"`)).join("")}</div>`;
function map(){
  show("map");$("stars").textContent=`${total()} / ${LEVELS.length*3}`;
  $("worlds").innerHTML=WORLDS.map((w,i)=>`<section class="world" style="--wa:${INKS[i][1]};--wb:${INKS[i][2]}"><h3>${i+1}. ${w.name}</h3><p>${w.rule}</p><div class="lv">${LEVELS.filter(l=>l.world===i).map(l=>`<button id="l${l.id}" ${open(l)?"":"disabled"} aria-label="Level ${l.id}, ${l.name}${open(l)?"":", locked"}">${l.id}${starRow(starsOf(l.id))}</button>`).join("")}</div></section>`).join("");
  for(const l of LEVELS)$("l"+l.id).onclick=()=>brief(l);
  const next=[...LEVELS].reverse().find(open);if(next.index+next.world)$("l"+next.id).scrollIntoView({block:"center"});
}
function boards(){
  show("boards");const n=total();$("stars2").textContent=`${n} / ${LEVELS.length*3}`;
  $("rack").innerHTML=BOARDS.map((b,i)=>`<button class="board" id="b-${b.id}" aria-pressed="${b===board()}" ${n>=b.stars?"":"disabled"}><i style="background:${INKS[i][1]}"></i><b>${b.name}</b><em>${n>=b.stars?(b===board()?"Riding":"Pick"):b.stars+" stars"}</em><span>${b.note}</span></button>`).join("");
  BOARDS.forEach(b=>$("b-"+b.id).onclick=()=>{save.board=b.id;store();boards();});
}
const goals=(l,got)=>["Get to the "+(l.boss?"headquarters and smash all 7 signs":"checkered planet"),`Find all three spray cans`,`Score ${num(l.target)}`].map((t,i)=>`<li class="${got[i]?"got":""}">${STAR}${t}</li>`).join("");
let picked=null;
function brief(l){picked=l;paint(l.world,true);begin(l,l.seed,true);const w=WORLDS[l.world];$("bWorld").textContent=`${l.id}  ${w.name}`;$("bName").textContent=l.name;$("bRule").textContent=l.boss?"The signs hold the place up. Smash all seven.":l.tickets&&l.index===3?"The guard throws tickets. Do not be where they land.":w.rule;$("bGoals").innerHTML=goals(l,starsOf(l.id));$("bSay").textContent=`“${w.say}”`;show("brief");}
function start(){const first=!save.levels["1-1"]?.won;if(first)play(LEVELS[0]);else{const n=LEVELS.find(l=>!save.levels[l.id]?.won);n?brief(n):map();}}
function finish(){
  const s=run,before=total(),l=level;let old,news=[];
  if(l){
    const r=save.levels[l.id]??={best:0,cans:[false,false,false]};old=r.best;s.cans.forEach((v,i)=>{if(v)r.cans[i]=true;});
    if(s.won){r.won=true;if(s.score>=l.target)r.target=true;}r.best=Math.max(r.best,s.score);if(!s.won&&!r.won&&!open(l))delete save.levels[l.id];
    $("rTitle").textContent=s.won?(l.boss?"Headquarters is closed":TITLES[s.score%TITLES.length]):FAILS[Math.floor(s.t)%FAILS.length];
    $("rSay").textContent=s.won?(l.boss?"The guard resigned. Skating is still not allowed. Nobody is left to say so.":""):s.stat.planets>=l.count*.7?"So close. You could read the finish line.":`You made it to planet ${s.stat.planets} of ${l.count}.`;
    $("rGoals").innerHTML=goals(l,starsOf(l.id));
  }else{old=save.endless.best;save.endless.best=Math.max(old,s.score);save.endless.planets=Math.max(save.endless.planets,s.stat.planets);
    $("rTitle").textContent=FAILS[Math.floor(s.t)%FAILS.length];$("rSay").textContent=`${s.stat.planets} planets annoyed. Your record is ${save.endless.planets}.`;$("rGoals").innerHTML="";}
  save.taught=save.taught||s.stat.planets>2;store();
  $("rScore").textContent=num(s.score);$("rBest").textContent=s.score>old?(old?`New best, up from ${num(old)}`:"First score on record"):`Best ${num(old)}`;
  const now=total();for(const b of BOARDS)if(b.stars>before&&b.stars<=now)news.push(`New board: ${b.name}. ${b.note}.`);$("rNews").textContent=news.join(" ");
  const i=LEVELS.indexOf(l),next=l&&LEVELS[i+1];$("rNext").hidden=!(next&&open(next));$("rAgain").classList.toggle("big",$("rNext").hidden);$("rNext").onclick=()=>brief(next);$("rAgain").onclick=()=>play(l);
  show("result");
}

// ---- Input: hold anywhere, swipe for a trick ----
const held=new Map(),KEYS={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",w:"up",s:"down",a:"left",d:"right"};let looseT=0;
function release(){held.clear();looseT=0;}
const holding=()=>held.size>0&&looseT<=0;
const pad=$("touch");
pad.addEventListener("pointerdown",e=>{e.preventDefault();try{pad.setPointerCapture(e.pointerId);}catch{}held.set(e.pointerId,{x:e.clientX,y:e.clientY});looseT=0;});
pad.addEventListener("pointermove",e=>{const o=held.get(e.pointerId);if(!o||screen!=="play")return;const dx=e.clientX-o.x,dy=e.clientY-o.y;if(Math.hypot(dx,dy)<30)return;o.x=e.clientX;o.y=e.clientY;flick(Math.abs(dx)>Math.abs(dy)?(dx<0?"left":"right"):dy<0?"up":"down");});
for(const n of ["pointerup","pointercancel","lostpointercapture"])pad.addEventListener(n,e=>held.delete(e.pointerId));
// A swipe is not a grip: the finger that made it lets go until the trick is done.
function flick(dir){if(run.flick(dir))looseT=run.trick?run.trick.def.time+.05:.4;}
addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(screen==="play"){if(k===" "||k==="Enter"){e.preventDefault();if(!e.repeat)held.set("key",{});}else if(KEYS[k]){e.preventDefault();if(!e.repeat)run.flick(KEYS[k]);}else if(k==="p"||k==="Escape")pause();else if(k==="r"&&!run.over)play(level);}
  else if(screen==="paused"&&(k==="p"||k==="Escape"))resume();else if(k==="Escape"&&screen!=="home")(screen==="brief"||screen==="result"&&level?map:home)();
  if(k==="m")toggleSound();
});
addEventListener("keyup",e=>{if(e.key===" "||e.key==="Enter")held.delete("key");});
addEventListener("contextmenu",e=>{if(screen==="play")e.preventDefault();});addEventListener("blur",release);
function toggleSound(){save.sound=!save.sound;store();soundLabel();audio.set(save.sound);}
$("go").onclick=start;$("toMap").onclick=map;$("toBoards").onclick=boards;$("toEndless").onclick=()=>play(null);$("sound").onclick=toggleSound;for(const b of document.querySelectorAll(".home"))b.onclick=home;
$("bBack").onclick=map;$("bGo").onclick=()=>play(picked);$("quit").onclick=()=>{audio.hush(false);level?map():home();};$("retry").onclick=()=>{audio.hush(false);play(level);};$("resume").onclick=resume;$("pause").onclick=pause;$("rMap").onclick=()=>{level?map():home();};
document.addEventListener("visibilitychange",()=>{if(document.hidden){pause();audio.hush(true);}else if(screen!=="paused")audio.hush(false);last=null;});

// ---- HUD ----
const txt=new Map(),put=(id,v)=>{if(txt.get(id)!==v){txt.set(id,v);$(id).textContent=v;}};let hudCans=null;
function pop(text,cls=""){const e=document.createElement("div");e.textContent=text;e.className=cls;const p=$("pop");p.textContent="";p.append(e);e.onanimationend=()=>e.remove();}
let hintStep=9,hintT=0,ruleT=0;
const HINTS=[
  [touch?"Hold anywhere to speed up":"Hold space to speed up",s=>s.speed>17&&s.mode==="ride"],
  ["Let go when the dots reach the next planet",s=>s.stat.planets>0],
  [touch?"In the air, swipe for a trick":"In the air, press an arrow key for a trick",s=>s.stat.tricks>0||hintT>14],
  ["Finish the trick before you land. The guard is below you",()=>hintT>5],
];
function hints(s,dt){
  hintT+=dt;ruleT-=dt;let t="";
  if(hintStep<HINTS.length){const [h,done]=HINTS[hintStep];if(done(s)){hintStep++;hintT=0;if(hintStep===HINTS.length){save.taught=true;store();}}else t=h;}
  else if(ruleT>0&&level)t=level.boss?"Smash all seven signs at the top":WORLDS[level.world].rule;
  put("hint",t);
}
let shoutP=null,shoutT=0;
function shout(p,text){shoutP=p;shoutT=1.7;const e=$("shout");e.textContent=text;e.className="on";}
function hud(s,dt){
  put("points",num(s.score));
  put("far",s.gap<20&&!s.over?`Guard ${Math.max(0,Math.ceil(s.gap))} m`:level?.boss&&s.near.kind==="hq"?`${s.hqLeft} signs left`:level?`Planet ${s.stat.planets} / ${level.count}`:`${s.stat.planets} planets`);
  const c=level?s.cans.map(Number).join(""):"";if(hudCans!==c){hudCans=c;$("cans").innerHTML=[...c].map((v,i)=>CAN.replace("<svg",`<svg class="${+v||save.levels[level.id]?.cans?.[i]?"got":""}"`)).join("");}
  const on=s.mult>0;$("combo").hidden=!on;if(on){put("sum",num(s.base));put("mult","×"+s.mult);$("fuse").firstElementChild.style.transform=`scaleX(${s.mode==="ride"?Math.max(0,Math.min(1,s.comboT/s.window(s.mult))):1})`;}
  hints(s,dt);
  shoutT-=dt;const e=$("shout");if(shoutT<=0)e.className="";else if(shoutP){const w=view.clientWidth,h=view.clientHeight,[x,y]=project(shoutP.x+shoutP.R*.3,shoutP.y+shoutP.R*.62,shoutP.R*.6);const bw=e.offsetWidth,bh=e.offsetHeight;e.style.transform=`translate(${Math.max(10,Math.min(w-bw-10,(x*.5+.5)*w)).toFixed(1)}px,${Math.max(120,Math.min(h-bh-90,(.5-y*.5)*h-bh)).toFixed(1)}px)`;}
}
function project(x,y,z){const d=cam.z-z,dx=x-cam.x,dy=y-cam.y,c=Math.cos(cam.roll),q=Math.sin(cam.roll);return [(dx*c+dy*q)/(d*cam.tan*gfx.aspect),(dy*c-dx*q)/(d*cam.tan)];}
const buzz=n=>{if(!calm&&!bot)try{navigator.vibrate?.(n);}catch{}};
const PAPER=[0,0,0],INK=[0,0,1],ONE=[1,0,0],TWO=[0,1,0],BOTH=[1,.9,0];
function events(s){
  for(const e of s.events){
    if(!bot)audio.event(e,s);const talk=!bot&&shoutT<.3;
    switch(e.type){
      case "land":{if(e.impact>3)gfx.burst(s.x,s.y,Math.min(18,6+e.impact),5+e.impact*.3,.8,[PAPER,TWO,PAPER]);e.p.squash=Math.min(1,e.impact/22);shake=Math.max(shake,Math.min(.5,e.impact/40));buzz(12);if(talk&&Math.random()<.4&&e.flew>.5){const a=SAY[e.p.kind]||SAY.rock;shout(e.p,a[Math.floor(Math.random()*a.length)]);}break;}
      case "smash":gfx.burst(e.x,e.y,20,15,1.1,e.fence?[PAPER,ONE]:[PAPER,INK,BOTH],s.vx*.5,s.vy*.5,1);freeze=calm?0:.05;shake=Math.max(shake,.5);buzz(25);if(talk&&Math.random()<.5&&!e.fence)shout(s.near,SAY.smash[Math.floor(Math.random()*3)]);break;
      case "dust":gfx.burst(s.x,s.y,4,8,.7,[PAPER]);break;case "boing":s.near.squash=1.6;break;
      case "splash":gfx.burst(e.x,e.y,26,14,1,[PAPER,ONE,BOTH],s.vx*.3,s.vy*.3,.9);break;
      case "can":gfx.burst(e.x,e.y,26,16,1.1,[PAPER,ONE,TWO]);break;
      case "worm":case "wormOut":gfx.burst(e.x,e.y,30,20,1,[PAPER,BOTH,INK]);if(e.type==="wormOut"){cam.ready=false;shake=.6;}break;
      case "bail":gfx.burst(s.x,s.y,14,9,.9,[PAPER,INK]);shake=.8;buzz(90);if(!bot)pop(e.why,"bad");break;
      case "crack":shake=1;if(!bot)pop(e.left?`${e.left} to go`:"It is coming down","hot");break;
      case "ticket":guardMood=1;break;
      case "won":slow=.35;for(let i=0;i<7;i++)gfx.burst(s.x+(Math.random()-.5)*24,s.y+(Math.random()-.3)*24,26,16,1.3,[PAPER,ONE,TWO,INK],0,0,1.6);if(!bot)pop(level?.boss?"Headquarters is closed":"Got away","hot");endT=1.7;break;
      case "busted":shake=1;endT=1.5;if(!bot){pop("Busted","bad");buzz(200);}break;
      case "points":if(!bot&&(e.big||e.n>=240))pop(e.name,e.big?"hot":"");break;
      case "bank":if(!bot&&e.total>=2500)pop("+"+num(e.total),"hot");break;
    }
  }
  s.events.length=0;
  if(!bot&&!s.over&&s.gap<13&&shoutT<-3){shout({x:s.guardX,y:s.guardY,R:GUARD_R},GUARD[Math.floor(Math.random()*GUARD.length)]);audio.event({type:"whistle"},s);}
}

// ---- Scene ----
const m=new Float32Array(16),LID=[0,0,0];
function put3(x,y,z,a,sx,sy=sx,sz=sx,ry=0){const c=Math.cos(a),q=Math.sin(a),k=Math.cos(ry),n=Math.sin(ry);m[0]=c*k*sx;m[1]=q*k*sx;m[2]=-n*sx;m[3]=0;m[4]=-q*sy;m[5]=c*sy;m[6]=0;m[7]=0;m[8]=c*n*sz;m[9]=q*n*sz;m[10]=k*sz;m[11]=0;m[12]=x;m[13]=y;m[14]=z;m[15]=1;return m;}
const onScreen=(y,r)=>Math.abs(y-cam.y)<half*1.25+r;
function face(p,s){
  // Eyes sit on the front of the ball and follow the skater; lids show the temper.
  const R=p.R,e=R*.21,fx=p.x+Math.cos(p.face*6.28)*R*.06,fy=p.y+R*.12,dx=s.x-fx,dy=s.y-fy,l=Math.hypot(dx,dy)||1,blink=(time*.37+p.face)%1<.03?1:0,here=s.near===p&&s.mode==="ride",angry=p.mood===2?1:here?.75:.35;
  for(const q of [-1,1]){
    const x=fx+q*e*1.16,z=R*.80;gfx.tint(LID);gfx.draw("eye",put3(x,fy,z,0,e,e*(1-blink*.85),e*.45));
    if(!blink){gfx.tint(INK);gfx.draw("eye",put3(x+dx/l*e*.42,fy+dy/l*e*.42,z+e*.36,0,e*.42,e*.42,e*.2));gfx.tint(null);gfx.draw("lid",put3(x,fy+e*(1.02-.30*angry),z+e*.35,q*(.14+.34*angry),e*1.02,e*.75,e*.5));}
  }
  gfx.tint(INK);const w=e*(p.mood===2?.62:.95),h=e*(p.mood===2?.5:.13);gfx.draw("eye",put3(fx,fy-e*1.7,R*.79,p.mood===2?0:.08,w,h,e*.3));gfx.tint(null);
}
const list=[];
function scene(s,dt){
  const P=s.world.planets,tm=time;list.length=0;
  for(let i=Math.max(0,s.from-4);i<P.length;i++){const p=P[i];if(p.gone||!onScreen(p.y,p.R*2.4))continue;p.squash=Math.max(0,(p.squash||0)-dt*3);p.puff=p.kind==="gum"||p.squash?Math.sin(p.squash*14)*p.squash*(p.kind==="gum"?.8:.18):0;p.flash=p.mood===2&&p.squash>0?p.squash:0;if(p.kind!=="hole")list.push(p);}
  gfx.planets(list,KINDS);
  const line=.16;
  gfx.solids(line,pass=>{
    for(const p of list)if(p.kind!=="soda"||!s.wet)face(p,s);
    for(let i=Math.max(0,s.from-4);i<P.length;i++){
      const p=P[i];if(p.y-p.R*3>cam.y+half*1.3)break;if(p.gone||!onScreen(p.y,p.R*2.6))continue;
      if(p.kind==="hole"){gfx.draw("hole",put3(p.x,p.y,0,tm*2.4,p.R*1.35+Math.sin(tm*5)*.15));continue;}
      if(p.rails.length&&!pass){const c=Math.cos(p.tilt),q=Math.sin(p.tilt),R=p.R,f=.22*(c<0?-1:1),g=.975;put3(p.x,p.y,-R*.12,0,1);m[0]=c*R;m[1]=q*R;m[4]=q*f*R;m[5]=-c*f*R;m[6]=g*R;m[8]=q*g*R;m[9]=-c*g*R;m[10]=-f*R;gfx.draw("band",m);}
      for(const r of p.rails)gfx.draw("ring",put3(r.ax,r.ay,0,Math.atan2(r.by-r.ay,r.bx-r.ax),Math.hypot(r.bx-r.ax,r.by-r.ay),1.15,1.3));
      for(const o of p.things){if(o.kind==="dust")continue;const a=o.a+p.rot,h=height(p,a)-.15;gfx.draw(o.kind,put3(p.x+Math.cos(a)*h,p.y+Math.sin(a)*h,1,a-Math.PI/2+Math.sin(tm*2+o.a*5)*.03,1.12));}
      if(p.kind==="exit"||p.kind==="hq")for(const a of p.kind==="hq"?[1.57]:[1.1,2.04])gfx.draw("flag",put3(p.x+Math.cos(a)*p.R,p.y+Math.sin(a)*p.R,0,a-1.571,1));
      if(p.can)gfx.draw("can",put3(p.can.x,p.can.y+Math.sin(tm*3)*.3,1.5,.25+Math.sin(tm*2)*.2,1.5,1.5,1.5,tm*1.5));
    }
    for(const o of s.shots)gfx.draw("ticket",put3(o.x,o.y,2,Math.sin(o.t*9)*.5,1.25,1.25,1.25,o.t*5));
    if(!(s.safe>0&&s.bail<=0&&Math.sin(s.t*45)>.2)&&!(s.over&&!s.won&&endT<1.2)){gfx.line(.11);rider.draw(s,tm);gfx.line(line);}
    if(s.guardY+GUARD_R*1.4>cam.y-half*1.4){
      gfx.line(.3);const k=1+guardMood*.05,wob=Math.sin(tm*2.2)*.05,x=s.guardX,y=s.guardY-1;gfx.draw("guard",put3(x,y,-2,wob,GUARD_R*k,GUARD_R*k,GUARD_R*.8));
      const dx=s.x-x,dy=s.y-y,l=Math.hypot(dx,dy)||1;for(const q of [-1,1]){const ex=x+q*5.6,ey=y+.4,e=2.7;gfx.tint(LID);gfx.draw("eye",put3(ex,ey,10.6,wob,e,e,1.4));gfx.tint(INK);gfx.draw("eye",put3(ex+dx/l*1.1,ey+dy/l*1.1,12,0,1.15,1.15,.5));gfx.tint(null);gfx.draw("lid",put3(ex,ey+2.2,12.2,q*.36,2.9,1.7,1.2));}
      gfx.line(line);}
  });
  // Dust, trail and the dotted line that shows where letting go would lead.
  for(let i=Math.max(0,s.from-1);i<Math.min(P.length,s.from+6);i++){const p=P[i];if(p.gone)continue;if(p.drift)for(const o of p.drift)gfx.bitAt(o.x,o.y,2,2.6+Math.sin(tm*6+o.x)*.4,0,0,0,51+tm);for(const o of p.things)if(o.kind==="dust"){const a=o.a+p.rot,h=height(p,a)+o.h;gfx.bitAt(p.x+Math.cos(a)*h,p.y+Math.sin(a)*h,2,2.3,0,0,0,51+tm);}}
  if(s.mode==="ride"&&s.speed>16){gfx.bitAt(s.x-s.nx*.1,s.y-s.ny*.1,1.5,.9,0,0,0,Math.random());if(Math.random()<.5)gfx.burst(s.x,s.y,1,3,.7,[PAPER,TWO],-s.vx*.2+s.nx*3,-s.vy*.2+s.ny*3,.4);}
  if(s.mode==="grind")gfx.burst(s.x,s.y,2,12,.6,[PAPER,PAPER,INK],-s.vx*.3,-s.vy*.3,.4);
  if(s.mode==="air"&&s.flight>.3&&Math.random()<.45)gfx.burst(s.x,s.y,1,.6,.9,[PAPER],0,0,.6);
  if(!s.over&&s.bail<=0&&(s.mode==="ride"||s.mode==="air")&&(!bot||screen==="home"&&false)){
    const hit=s.predict(),good=hit&&hit.i>s.from,n=s.pathN;for(let i=5;i<n;i+=2){const o=s.path[i];gfx.bitAt(o.x,o.y,2.5,good?1.35:.85,0,0,good?0:1,10);if(good)gfx.bitAt(o.x,o.y,2.4,1.75,0,0,1,10);}
    if(good&&n>1){const o=s.path[n-1],r=3+Math.sin(tm*12)*.4;gfx.bitAt(o.x,o.y,2.6,r,0,0,1,10);gfx.bitAt(o.x,o.y,2.7,r*.72,0,0,0,10);gfx.bitAt(o.x,o.y,2.8,r*.36,1,.9,0,10);}
  }
}
function camera(s,dt){
  const a=gfx.aspect,want=Math.max(25,14.4/a)*(s.mode==="air"?1.06:1);half+=(want-half)*Math.min(1,dt*2);
  let tx=s.x*.8,ty=s.y+half*.24;const P=s.world.planets,n=P[Math.min(P.length-1,s.from+1)];
  if(n&&!s.over){tx=s.x*.62+n.x*.30;}
  // On the ground the planet holds still and the skater goes round it; in the air the view follows the skater.
  const c=s.near,ground=s.mode==="ride"&&c.R<14&&!s.over;if(ground){tx=c.x*.62+s.x*.3;ty=c.y+half*.3+(s.y-c.y)*.3;}
  const wide=half*a-6;tx=Math.max(s.x-wide,Math.min(s.x+wide,tx));
  if(screen==="home")ty=s.y+(innerWidth>innerHeight?0:-half*.02);if(screen==="home"&&a>1.2)tx=s.x-half*a*.42;
  const k=cam.ready?1-Math.exp(-dt*(ground?2.6:4.5)):1;if(!cam.ready){half=want;view3.x=tx;view3.y=ty;}cam.ready=true;
  view3.x+=(tx-view3.x)*k;view3.y+=(ty-view3.y)*k;view3.y=Math.max(s.y-half*.5,Math.min(s.y+half*.62,view3.y));view3.x=Math.max(s.x-wide-3,Math.min(s.x+wide+3,view3.x));
  if(close){half=close;view3.x=s.x;view3.y=s.y+1;}
  shake=Math.max(0,shake-dt*1.8);const q=calm?0:shake*shake*1.6;
  cam.x=view3.x+Math.sin(time*61)*q;cam.y=view3.y+Math.sin(time*47)*q;cam.z=half/cam.tan;cam.roll=calm?0:Math.sin(time*39)*q*.012;
}

// ---- Loop with a resolution that follows the frame time ----
let close=0,last=null,scale=1,acc=0,frames=0,settle=0,fps=0,sinceSize=0;
// Measured from the canvas itself: an in-app viewer can report a zero-sized window at load
// and never send a resize event, which would leave a single stretched pixel.
const view=$("view");
function size(){
  const w=view.clientWidth,h=view.clientHeight;if(w<2||h<2)return;
  const dpr=Math.min(2,window.devicePixelRatio||1),k=dpr*Math.min(1,Math.sqrt(2.6e6/(w*h*dpr*dpr)))*scale;
  gfx.resize(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));gfx.cell=Math.max(4.5,5.6*k);
}
addEventListener("resize",size);if(window.ResizeObserver)new ResizeObserver(size).observe(view);size();
function draw(s,dt){time+=dt;guardMood=Math.max(0,guardMood-dt*2);blend(dt);camera(s,dt);gfx.begin(dt,s.guardY+GUARD_R*1.15,world===5?.35:0);scene(s,dt);gfx.finish(dt);}
let rest=0;
function step(dt){
  const s=run;
  if(!s.over){
    slow+=(1-slow)*Math.min(1,dt*1.6);looseT=Math.max(0,looseT-dt);
    if(freeze>0)freeze-=dt;else{rest=Math.min(.06,rest+dt*slow);while(rest>=STEP&&!s.over){rest-=STEP;s.step(STEP,bot?bot(s):holding());}}
    if(!level){const w=Math.floor(s.stat.planets/12)%6;if(!bot&&w!==world){paint(w);pop(WORLDS[w].name,"hot");}}
  }
  events(s);rider.update(s,dt);audio.frame(s,screen==="play");
  if(screen==="play")hud(s,dt);
  if(s.over){endT-=dt;if(endT<=0){if(bot)level?begin(level,level.seed,true):attract();else if(screen==="play")finish();}}
}
function tick(now){
  requestAnimationFrame(tick);if(gfx.gl.isContextLost())return;
  if(last===null){last=now;return;}
  const real=(now-last)/1000;last=now;if(screen==="paused"||screen==="map"||screen==="boards"){audio.frame(run,false);return;}
  if(view.width<2||view.height<2||++sinceSize>30){sinceSize=0;size();}
  const dt=Math.min(.05,real);
  if(real<.2){acc+=real;frames++;if(acc>.75){fps=frames/acc;settle++;
    // Drop quickly when slow, climb back rarely, so the picture does not pulse.
    if(fps<53&&scale>.5&&settle>1){scale=Math.max(.5,scale*(fps<40?.8:.9));size();settle=-1;}
    else if(fps>58&&scale<1&&settle>14){scale=Math.min(1,scale*1.08);size();settle=0;}
    acc=0;frames=0;}}
  if(screen==="result")audio.frame(run,false);else step(dt);
  draw(run,dt);
}
view.addEventListener("webglcontextlost",e=>{e.preventDefault();pause();});
view.addEventListener("webglcontextrestored",()=>location.reload());
soundLabel();attract();
window.__ns={LEVELS,rider,near(h){half=h;cam.ready=true;close=h;draw(run,.001);close=0;},get run(){return run;},get fps(){return fps;},get scale(){return scale;},get screen(){return screen;},get holding(){return holding();},save,cam,step,draw:dt=>draw(run,dt),play,begin,show,brief,map,boards,home,finish,bot(v){bot=v?createBot(v):null;},hud:()=>hud(run,0)};
if(!location.hash.includes("still"))requestAnimationFrame(tick);
}
