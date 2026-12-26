// The A/B test of the engine sound: listen, tell the cars apart blind, and
// measure frame times on the same stretch with the old and the new sound.
import {createSound} from "../sound.mjs";
import {createCourse} from "../course.mjs";
import {createRace,stepRace} from "../race.mjs";
import {createRenderer} from "../renderer.mjs";
import {humanButtons} from "./human-driver.mjs";

const $=id=>document.getElementById(id), DT=1/120;
const NAMES={kettu:"KETTU",karhu:"KARHU",old:"vanha",new:"uusi"};
// The sound keeps its context to itself; the test needs its clock.
let context=null;
const Audio=window.AudioContext||window.webkitAudioContext;
if(Audio)window.AudioContext=class extends Audio{constructor(){super();context=this;}};
const sound=createSound($("sound"));
let woken=false;
function wake(){
  if(!woken){woken=true;$("sound").click();}
  else context?.resume();
}
const course=createCourse("ridge",false), {surface}=course;

// One stretch, driven the same way every time.
function createRun(car){
  const race=createRace(surface,null,car), buttons=humanButtons(), around={cheer:0,rain:false,heli:null,car};
  let input={}, spent=0;
  return {
    race,car,get time(){return spent;},
    advance(seconds,each){
      const until=spent+Math.min(.1,seconds);
      while(spent+DT<=until){
        input=buttons(surface,race.drive.state);
        stepRace(surface,race,input);spent+=DT;each?.(race);
      }
    },
    sing(){
      const {state,body}=race.drive;
      const side=Math.abs(state.vx*Math.cos(state.theta)-state.vz*Math.sin(state.theta));
      const slip=body.airborne?0:Math.min(1,Math.max(0,side/Math.max(1,state.speed)-.055)*4);
      sound(state,body,true,slip,around,input.brake);
    },
    hush(){sound(race.drive.state,race.drive.body,false,0,around,false);}
  };
}

// --- 1 and 2: sound only -----------------------------------------------------------
let playing=null, ticket=0;
function quiet(){ticket++;playing?.hush();playing=null;}
function play(car,seconds,from=0,done=()=>{}){
  quiet();wake();
  const mine=ticket;
  const run=createRun(car);
  let last=performance.now(), gone=0;
  while(run.time<from)run.advance(.1);
  playing=run;
  requestAnimationFrame(function tick(now){
    if(mine!==ticket)return;
    gone+=Math.min(.1,Math.max(0,now-last)/1000);last=now;
    run.advance(from+gone-run.time);run.sing();
    if(gone>=seconds){quiet();done();return;}
    requestAnimationFrame(tick);
  });
}
let picked="";
const choices=["kettu","karhu"].flatMap(car=>["old","new"].map(kind=>{
  const button=document.createElement("button");
  button.type="button";button.textContent=`${NAMES[car]}, ${NAMES[kind]}`;button.setAttribute("aria-pressed","false");
  button.addEventListener("click",()=>{
    const key=car+kind, same=picked===key, live=playing&&playing.car===car;
    endBlind();
    if(same){quiet();mark("");return;}
    sound.engine=kind;
    // The same car goes on from where it is; only the engine sound changes.
    if(!live)play(car,30,0,()=>mark(""));
    mark(key);
  });
  button.dataset.key=car+kind;
  return button;
}));
$("listen").append(...choices);
function mark(key){picked=key;for(const button of choices)button.setAttribute("aria-pressed",String(button.dataset.key===key));}

const ROUNDS=10;
let blind=null;
function endBlind(){if(!blind)return;blind=null;$("answers").hidden=true;$("blind").textContent="Aloita sokkokoe";$("score").textContent="";}
function nextRound(){
  const {round,right}=blind;
  if(round===ROUNDS){
    const text=`Oikein ${right}/${ROUNDS}. ${right>=9?"Autot erottuvat.":"Tämä voi olla myös arvausta."}`;
    quiet();endBlind();$("score").textContent=text;return;
  }
  blind.car=Math.random()<.5?"kettu":"karhu";
  $("score").textContent=`Ääni ${round+1}/${ROUNDS}. Kumpi auto?`;
  // Another place on the stretch each time, so the place gives nothing away.
  play(blind.car,8,Math.random()*18);
}
$("blind").addEventListener("click",()=>{
  mark("");
  if(blind){quiet();endBlind();return;}
  blind={round:0,right:0,car:""};sound.engine="new";
  $("answers").hidden=false;$("blind").textContent="Keskeytä";
  nextRound();
});
for(const button of $("answers").children)button.addEventListener("click",()=>{
  if(!blind)return;
  if(button.dataset.car===blind.car)blind.right++;
  blind.round++;nextRound();
});

// --- 3: the whole game, frame by frame ----------------------------------------------
const STRETCH=20, WARM=8;
let renderer=null, measuring=false;
const pick=(sorted,q)=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*q))]??0;
async function measure(repeats){
  if(measuring)return;
  measuring=true;endBlind();quiet();mark("");wake();
  // Both engines are made ready first, as the game does in its menu.
  sound.engine="new";
  $("drive").hidden=false;$("verdict").textContent="";$("copy").hidden=true;$("report").replaceChildren();
  await new Promise(resolve=>setTimeout(resolve,50));
  renderer??=createRenderer($("scene3d"));
  if(!renderer){$("drive").hidden=true;$("verdict").textContent="Selain ei tue peliä.";measuring=false;return;}
  if(!renderer.ready){renderer.load(course);renderer.ready=true;}
  const parts=[], order=["old","new","new","old"];
  let stopped=false;
  $("stop").onclick=()=>{stopped=true;};
  const lock=await navigator.wakeLock?.request("screen").catch(()=>null);
  const hidden=()=>{if(document.hidden)stopped=true;};
  document.addEventListener("visibilitychange",hidden);
  // The first seconds only let the renderer settle on a picture quality; after
  // that it stays put, so that both sounds are measured with the same picture.
  const plan=[{warm:true,kind:"old",car:"kettu"}];
  for(let i=0;i<repeats;i++)for(const kind of order)plan.push({kind,car:i%2?"karhu":"kettu"});
  for(const [i,part] of plan.entries()){
    if(stopped)break;
    sound.engine=part.kind;
    $("now").textContent=part.warm?"Lämmittely":`${i}/${plan.length-1} · ${NAMES[part.car]} · ${NAMES[part.kind]} ääni`;
    renderer.setCar(part.car);renderer.tidy();
    const run=createRun(part.car);
    renderer.advance(run.race.drive.state,run.race.drive.body,0);
    const frames=[], scripts=[], until=part.warm?WARM:STRETCH;
    const stats=context?.playbackStats, before=stats&&[stats.underrunEvents,stats.underrunDuration];
    let gone=0, last=0, slack=null, lag=0;
    await new Promise(resolve=>requestAnimationFrame(function tick(now){
      const ms=last?now-last:0;last=now;
      // The first second loads the start line and is not counted.
      if(gone>1&&ms>0)frames.push(ms);
      if(part.warm&&ms>0)renderer.sampleFrame(ms);
      gone+=Math.min(.1,ms/1000);
      run.advance(gone-run.time,race=>renderer.advance(race.drive.state,race.drive.body,DT));
      const from=performance.now();
      run.sing();scripts.push(performance.now()-from);
      renderer.wreck.events.length=0;
      renderer.render(run.race.drive.state,run.race.drive.body,"chase");
      // A stuttering audio clock falls behind the wall clock.
      if(context&&gone>1){const ahead=now/1000-context.currentTime;slack=Math.min(slack??ahead,ahead);lag=Math.max(lag,ahead-slack);}
      if(gone>=until||stopped)resolve();else requestAnimationFrame(tick);
    }));
    run.hush();
    if(part.warm||stopped)continue;
    parts.push({...part,frames,scripts,lag:lag*1000,
      gaps:stats?stats.underrunEvents-before[0]:null,lost:stats?(stats.underrunDuration-before[1])*1000:null});
  }
  document.removeEventListener("visibilitychange",hidden);lock?.release();
  $("drive").hidden=true;measuring=false;
  if(stopped&&parts.length<order.length){$("verdict").textContent="Koe keskeytyi. Tulosta ei laskettu.";return;}
  report(parts);
}
function report(parts){
  const sum=(kind,group=parts)=>{
    const mine=group.filter(part=>part.kind===kind), sorted=key=>mine.flatMap(part=>part[key]).sort((a,b)=>a-b);
    const frames=sorted("frames"), scripts=sorted("scripts"), counted=mine.every(part=>part.gaps!==null);
    return {kind,p50:pick(frames,.5),p95:pick(frames,.95),slow:100*frames.filter(ms=>ms>20).length/Math.max(1,frames.length),
      fps:1000*frames.length/Math.max(1,frames.reduce((a,b)=>a+b,0)),script:pick(scripts,.95),
      gaps:counted?mine.reduce((n,part)=>n+part.gaps,0):null,lost:counted?mine.reduce((n,part)=>n+part.lost,0):null,lag:Math.max(0,...mine.map(part=>part.lag))};
  };
  const results=["old","new"].map(kind=>sum(kind)), show=(n,d=1)=>n.toFixed(d).replace(".",",");
  const table=document.createElement("table");
  const line=(cells,tag="td")=>{const row=table.insertRow();for(const text of cells){const cell=document.createElement(tag);cell.textContent=text;row.append(cell);}};
  const lines=[["","Vanha","Uusi"],
    ["Ruutuaika p50, ms",...results.map(r=>show(r.p50))],["Ruutuaika p95, ms",...results.map(r=>show(r.p95))],
    ["Ruutuja sekunnissa",...results.map(r=>show(r.fps))],["Yli 20 ms ruutuja, %",...results.map(r=>show(r.slow))],
    ["Äänikoodi p95, ms",...results.map(r=>show(r.script,2))],
    ["Äänen katkoja",...results.map(r=>r.gaps===null?"ei mitattu":String(r.gaps))],
    ["Katkojen kesto yhteensä, ms",...results.map(r=>r.lost===null?"ei mitattu":show(r.lost))],
    ["Äänikellon viive enint., ms",...results.map(r=>show(r.lag))]];
  // In a long run the last round shows the warm phone.
  if(parts.length>4){const late=["old","new"].map(kind=>sum(kind,parts.slice(-4)));lines.push(["Viimeinen kierros p95, ms",...late.map(r=>show(r.p95))]);}
  lines.forEach((cells,i)=>line(cells,i?"td":"th"));
  $("report").replaceChildren(table);
  const [old,fresh]=results;
  $("verdict").textContent=(fresh.p95<=17.5?"Uusi ääni pysyy 60 FPS:n tavoitteessa":"Uusi ääni jää 60 FPS:n tavoitteesta")+
    ` (p95 ${show(fresh.p95)} ms, vanha ${show(old.p95)} ms).`;
  const text=lines.map(cells=>cells.join(" | ")).join("\n")+`\n${navigator.userAgent}`;
  $("copy").hidden=false;$("copy").textContent="Kopioi tulos";
  $("copy").onclick=async()=>{try{await navigator.clipboard.writeText(text);$("copy").textContent="Kopioitu";}catch{$("copy").textContent="Kopiointi ei onnistunut";}};
  window.soundReport=results;
}
$("short").addEventListener("click",()=>measure(1));
$("long").addEventListener("click",()=>measure(3));
document.addEventListener("visibilitychange",()=>{if(document.hidden&&!measuring){quiet();endBlind();mark("");}});
