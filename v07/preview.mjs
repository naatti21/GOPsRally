import {createSound} from "./sound.mjs";
import { createSurface } from "./surface.mjs";
import { DT } from "./contact.mjs";
import { createDrive, stepDrive } from "./drive.mjs";
import { SPEED_SCALE } from "./turnpp.mjs";
import { createRenderer } from "./renderer.mjs";

import {circuit} from "./circuit.mjs";
import {createRace,recoverRace,stepRace,endRace,bestLap,tapeUntil,readBest,saveBest,readBoard,boardRank,
  addToBoard,cleanName,RACE_LAPS,RECOVERY_SECONDS,BOARD_SIZE} from "./race.mjs";
import {encodeReplay,decodeReplay,verifyReplay,createPlayer} from "./replay.mjs";
import {TOP,loadBoard,loadRun,modeName,sameName,sendRun,sendWaiting,sharedBoard} from "./community.mjs";
import {drawBanner} from "./banner.mjs";

export const PUBLIC_URL="https://naatti21.github.io/GOPsRally/v07/";

const racing=document.documentElement.hasAttribute("data-circuit");
const $=id=>document.getElementById(id);
// Let the loading card paint before the landscape is built in one go.
await new Promise(resolve=>setTimeout(resolve,40));
const surface=createSurface(racing?circuit:undefined);
const renderer=createRenderer($("scene3d"),surface);
$("loading").remove();
if (!renderer) { $("webgl-error").hidden=false; $("overlay").hidden=true; }
else start(renderer);

function start(renderer) {
  const sound=createSound($("sound"));
  document.documentElement.classList.add("webgl-3d");
  // Phones may drop the graphics context in the background. Start clean when it returns.
  $("scene3d").addEventListener("webglcontextlost",event=>event.preventDefault());
  $("scene3d").addEventListener("webglcontextrestored",()=>location.reload());
  const params=new URLSearchParams(location.search);
  const telemetry=$("telemetry");
  const debug=params.get("debug")==="1", qa=params.get("qa")==="1";
  telemetry.hidden=!debug;
  let classic=true;
  function setMode(next){
    classic=next;
    $("classic").setAttribute("aria-pressed",String(classic));
    $("contact").setAttribute("aria-pressed",String(!classic));
    $("instruction").textContent=classic?"Constant steering authority, even over the crest.":"Tyres regain grip gradually after landing.";
  }
  const store={getItem:key=>localStorage.getItem(key),setItem:(key,v)=>localStorage.setItem(key,v)};
  let best=readBest(store,classic);
  for(const id of ["classic","contact"])$(id).onclick=()=>{
    commitEntry();
    setMode(id==="classic");
    highlight=-1;notice="";
    best=readBest(store,classic);
    renderBoard();refreshBoard();
    lastHud=-Infinity;
  };
  let race = racing ? createRace(surface,best,classic) : null;
  let drive = race?.drive ?? createDrive(surface);
  const entry=$("entry"), nick=$("nick");
  let pending=null, highlight=-1, watching=null, speed=1, endTimer=0, screen=0;
  let notice="", showAll=false, offline=false, bannerJob=null, shareFile=null, shareText="", watchShared=null, watchChallenge=null;
  const nickKey="gops.ridge07.nick";
  try { nick.value=cleanName(localStorage.getItem(nickKey)); } catch { /* No storage. */ }
  nick.addEventListener("input",()=>{const v=cleanName(nick.value);if(v!==nick.value)nick.value=v;});
  // Everyone's list when the server answers, otherwise this phone's own.
  function renderBoard(){
    const shared=sharedBoard(classic), own=cleanName(nick.value).trim();
    const list=shared?shared.runs.map(run=>({name:run.name,time:run.ticks*DT,id:run.id})):readBoard(store,classic);
    const size=shared&&showAll?list.length:TOP;
    $("board-title").textContent=`TOP ${shared&&showAll?20:TOP} · ${classic?"TURN++":"CONTACT"}`;
    $("board-status").textContent=notice||(shared?`Everyone · ${drivers(shared.drivers)}`
      :offline?"This device only · the shared list is out of reach":"");
    $("board-more").hidden=!shared||list.length<=TOP;
    $("board-more").textContent=showAll?"Show top 10":"Show top 20";
    $("board").classList.toggle("all",size>TOP);
    $("board-wrap").classList.toggle("noted",Boolean(notice));
    const rows=Array.from({length:Math.max(size,TOP)},(_,i)=>{
      const li=document.createElement("li"), rank=document.createElement("b"), name=document.createElement("span"), time=document.createElement("time");
      const row=list[i];
      rank.textContent=String(i+1);
      name.textContent=row?row.name:"---";
      time.textContent=row?clock(row.time):"--:--.--";
      if(!row)li.className="empty";
      else if(shared?own&&sameName(row.name,own):i===highlight&&pending===null)li.className="mine";
      li.append(rank,name,time);
      if(row?.code||row?.id){
        const play=document.createElement("button");
        play.type="button";play.textContent="▶";
        play.setAttribute("aria-label",`Watch ${row.name}'s replay`);
        play.addEventListener("click",()=>row.code?watchCode(row.code,row.name):watchRun(row.id));
        li.append(play);
      }
      return li;
    });
    $("board").replaceChildren(...rows);
  }
  async function refreshBoard(force=false){
    try { await loadBoard(classic,force);offline=false; } catch { offline=true; }
    renderBoard();
  }
  $("board-more").addEventListener("click",()=>{showAll=!showAll;renderBoard();});
  async function watchRun(id){
    const shown=screen;
    notice="Loading the replay…";renderBoard();
    try {
      const run=await loadRun(id);
      notice="";
      // The player may have started a race while it loaded.
      if(shown===screen&&!running)await watchCode(run.code,run.name);
    } catch { notice="The replay did not load. Try again."; }
    renderBoard();
  }
  const drivers=count=>`${count} driver${count===1?"":"s"}`;
  const place=run=>`#${run.rank} of ${drivers(run.drivers)}`;
  function hideShare(){$("share").hidden=true;bannerJob=null;shareFile=null;watchShared=null;}
  // Offered only for a listed run that is the driver's best so far.
  function offerShare(run,code){
    const mode=classicName(run.mode==="turnpp"), time=clock(run.ticks*DT);
    const next=sharedBoard(run.mode==="turnpp")?.runs[1];
    // Links always open the public build, wherever this copy runs.
    shareText=`${run.name} ${time} · ${place(run)} · GOPs Rally ${mode} ${PUBLIC_URL}#r=${run.id}`;
    watchShared=()=>watchCode(code,run.name);
    bannerJob={name:run.name,time,heading:`#${run.rank} · GRAVEL RIDGE · ${mode}`,
      detail:run.rank===1&&next?`${((next.ticks-run.ticks)*DT).toFixed(2)} s ahead of ${next.name}`:place(run)};
  }
  // Runs in the frame that drew the chase view, while the pixels still exist.
  function finishBanner(){
    const job=bannerJob;bannerJob=null;
    const canvas=drawBanner($("scene3d"),job), shown=screen;
    canvas.toBlob(blob=>{
      if(!blob||shown!==screen)return;
      shareFile=new File([blob],"gops-rally.jpg",{type:"image/jpeg"});
      $("share-card").src=canvas.toDataURL("image/jpeg",.88);
      $("share-card").alt=`${job.name} ${job.time}, ${job.heading}`;
      $("share-send").hidden=!canShare();
      $("share").hidden=false;
    },"image/jpeg",.88);
  }
  const canShare=()=>Boolean(navigator.canShare?.({files:[shareFile],text:shareText}));
  const classicName=value=>value?"TURN++":"CONTACT";
  // shown is the screen the run was saved on: a later race must not get its news.
  async function publish(run,shown){
    const here=()=>shown===screen&&classic===run.classic;
    const say=text=>{if(here())notice=text;renderBoard();};
    if(run.name==="???"){say("Saved on this device. Add a nickname to join the shared list.");return;}
    say("Sending to the shared list…");
    try {
      const listed=await sendRun(run);
      await loadBoard(run.classic,true).catch(()=>{});
      if(!here())return;
      offline=false;
      notice=listed.full?`Saved on this device. The shared list keeps the ${listed.full} fastest drivers.`
        :listed.improved?`${listed.name} is ${place(listed)}`
        :`${listed.name} already has ${clock(listed.ticks*DT)} on the list. Not you? Use another nickname.`;
      if(listed.improved)offerShare(listed,run.code);
    } catch (error) {
      if(!error.refused)offline=true;
      if(!here()){renderBoard();return;}
      notice=error.refused?`Not added to the shared list: ${error.message}.`
        :"Saved on this device. It goes to the shared list next time you are online.";
    }
    renderBoard();
  }
  // Saves the run waiting for a nickname. On page exit it saves at once
  // without a code, since packing the replay is asynchronous.
  function commitEntry(leaving=false){
    if(!pending)return;
    const run=pending;pending=null;entry.hidden=true;
    const shown=screen;
    const name=cleanName(nick.value).trim()||"???";
    try { localStorage.setItem(nickKey,name==="???"?"":name); } catch { /* No storage. */ }
    if(leaving){addToBoard(store,run.classic,name,run.time);return;}
    encodeReplay({classic:run.classic,name,bestTicks:run.ticks,tape:run.tape}).then(code=>{
      const rank=addToBoard(store,run.classic,name,run.time,Date.now(),code).rank;
      // A later run may already be on screen: then only the list changes.
      if(shown===screen)highlight=rank;
      return publish({classic:run.classic,name,ticks:run.ticks,code},shown);
    }).catch(()=>{highlight=addToBoard(store,run.classic,name,run.time).rank;renderBoard();});
  }
  window.addEventListener("pagehide",()=>commitEntry(true));
  entry.addEventListener("submit",event=>{
    event.preventDefault();
    commitEntry();
    nick.blur();startButton.focus({preventScroll:true});
  });
  $("share-send").addEventListener("click",()=>{
    // Closing the share sheet without choosing anything is not an error.
    navigator.share({files:[shareFile],text:shareText}).catch(()=>{});
  });
  $("share-copy").addEventListener("click",async()=>{
    let done="Copied";
    try { await navigator.clipboard.writeText(shareText); } catch { done="Copying is blocked"; }
    $("share-copy").textContent=done;
    setTimeout(()=>{$("share-copy").textContent="Copy link";},2000);
  });
  $("share-watch").addEventListener("click",()=>watchShared?.());
  // A shared link opens as a time to beat. Links from before the shared list
  // carry the whole run in the fragment and still open.
  async function openLink(){
    const id=/^#r=([2-9A-Z]{6})$/.exec(location.hash)?.[1], code=/^#([zr][A-Za-z0-9_-]{12,})$/.exec(location.hash)?.[1];
    if(!id&&!code)return;
    const say=text=>{$("challenge-text").textContent=text;};
    $("challenge").hidden=false;$("challenge-watch").hidden=true;say("Opening the run…");
    try {
      let run;
      if(id)run=await loadRun(id);
      else {
        const replay=await decodeReplay(code), result=verifyReplay(surface,replay);
        if(!result.ok)throw Error(result.reason);
        run={name:replay.name,code,ticks:result.ticks,mode:modeName(replay.classic)};
      }
      say(`Beat ${run.name}: ${clock(run.ticks*DT)} · ${classicName(run.mode==="turnpp")}`+(run.rank?` · #${run.rank}`:""));
      watchChallenge=()=>watchCode(run.code,run.name);
      $("challenge-watch").hidden=false;
      if(!running&&!pending){setMode(run.mode==="turnpp");best=readBest(store,classic);renderBoard();refreshBoard();}
    } catch { say("This run could not be opened. It may have left the list, or you are offline."); }
  }
  $("challenge-watch").addEventListener("click",()=>watchChallenge?.());
  window.addEventListener("hashchange",openLink);
  async function watchCode(code,name){
    if(!code)return;
    let replay;
    try { replay=await decodeReplay(code); } catch { return; }
    commitEntry();clearTimeout(endTimer);
    watching=createPlayer(surface,replay);
    race=watching.race;drive=race.drive;renderer.advance(drive.state,drive.body,0);
    running=true;paused=false;countdown=0;accumulator=0;lastLap=0;
    $("replay-label").textContent="REPLAY · "+name+" · "+(replay.classic?"TURN++":"CONTACT");
    $("replay-bar").hidden=false;
    document.documentElement.classList.add("watching");
    logo.classList.add("hidden");clearInput();
  }
  function stopWatching(){
    if(!watching)return;
    watching=null;running=false;
    $("replay-bar").hidden=true;
    document.documentElement.classList.remove("watching");
    race=createRace(surface,best,classic);drive=race.drive;
    setPanel("Gravel Ridge","Up to 5 laps · best lap counts · 2.2 km · Auto throttle","START RACE");
    title.replaceChildren("Gravel ",Object.assign(document.createElement("em"),{textContent:"Ridge"}));
    logo.classList.remove("hidden");
  }
  for(const button of $("replay-bar").querySelectorAll("[data-speed]"))button.addEventListener("click",()=>{
    speed=Number(button.dataset.speed);
    for(const other of $("replay-bar").querySelectorAll("[data-speed]"))other.setAttribute("aria-pressed",String(other===button));
  });
  $("replay-stop").addEventListener("click",stopWatching);
  const title=$("panel-title"), copy=$("panel-copy"), restart=$("restart");
  let lastLap=0, goUntil=0, lapNoticeUntil=0;
  let manualSimulation=false;
  let running=false,paused=false,countdown=0,last=performance.now(),accumulator=0;
  let lastHud=-Infinity,lastMap=-Infinity;
  const keys=new Map([["ArrowLeft","left"],["KeyA","left"],["ArrowRight","right"],["KeyD","right"],
    ["Space","brake"],["ArrowDown","brake"],["KeyS","brake"]]);
  const held=new Set(), fingers=new Map();
  const buttons=["left","right","brake"].map($);
  const input={left:false,right:false,brake:false};
  const intervals=new Float64Array(1500);
  let frame=0, maxFrame=0;
  // Camera is a viewing preference only. It never touches the simulation.
  const viewKey="gops.ridge07.camera";
  let view="classic";
  try { if(localStorage.getItem(viewKey)==="chase")view="chase"; } catch { /* No storage. */ }
  function setView(next){
    view=next;
    try { localStorage.setItem(viewKey,view); } catch { /* No storage. */ }
    for(const id of ["cam-classic","cam-chase"])$(id).setAttribute("aria-pressed",String(id==="cam-"+view));
    $("camera").querySelector("small").textContent=view==="chase"?"CHASE":"CLASSIC";
  }
  $("cam-classic").addEventListener("click",()=>setView("classic"));
  $("cam-chase").addEventListener("click",()=>setView("chase"));
  $("camera").addEventListener("click",()=>setView(view==="chase"?"classic":"chase"));
  setView(view);
  const logo=$("overlay"), startButton=$("start");
  const compass=$("track-map");
  const rows=surface.rows;
  const xs=rows.map(row=>row.x), zs=rows.map(row=>row.z);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  const pad=27;
  compass.setAttribute("viewBox",`${minX-pad} ${-maxZ-pad} ${maxX-minX+2*pad} ${maxZ-minZ+2*pad}`);
  const path=rows.filter((_,i)=>i%4===0).map((p,i)=>
    `${i?"L":"M"}${p.x.toFixed(1)} ${(-p.z).toFixed(1)}`).join(" ")+" Z";
  $("map-road").setAttribute("d",path);
  $("map-road").setAttribute("stroke-width",racing?"13":"8");
  $("map-road-outline").setAttribute("d",path);
  $("map-road-outline").setAttribute("stroke-width",racing?"22":"15");
  const finish=surface.sampleRoad(surface.finish);
  $("map-finish").setAttribute("transform",`translate(${finish.x} ${-finish.z}) rotate(${finish.theta*180/Math.PI}) scale(${racing?1.1:.65})`);

  function syncInput() {
    for (const button of buttons) {
      const press=[...held].some(key=>keys.get(key)===button.id) || [...fingers.values()].includes(button.id);
      input[button.id]=press;
      button.classList.toggle("pressed",press);
    }
  }
  function clearInput(){held.clear();fingers.clear();syncInput();}
  for (const button of buttons) {
    button.addEventListener("pointerdown",event=>{
      event.preventDefault();
      if(!running||paused||event.button!==0)return;
      fingers.set(event.pointerId,button.id);
      button.setPointerCapture(event.pointerId);
      syncInput();
    });
    // Steering and braking keep independent pointer ownership. The brake
    // column releases steering, and a slide can countersteer without a new tap.
    button.addEventListener("pointermove",event=>{
      if(button.id==="brake"||!fingers.has(event.pointerId))return;
      // Brake sits between the steering buttons, so its column is the seam.
      const left=$("left").getBoundingClientRect(),right=$("right").getBoundingClientRect();
      const seam=$("brake").getBoundingClientRect();
      const x=event.clientX,y=event.clientY;
      const outside=y<left.top-28||y>left.bottom+28||x<left.left-12||x>right.right+12;
      const next=outside?"":x<seam.left?"left":x>seam.right?"right":"";
      if(next!==fingers.get(event.pointerId)){fingers.set(event.pointerId,next);syncInput();}
    });
    for(const name of ["pointerup","pointercancel","lostpointercapture"]) {
      button.addEventListener(name,event=>{fingers.delete(event.pointerId);syncInput();});
    }
  }
  window.addEventListener("keydown",event=>{
    if (event.target.closest?.("input,textarea")) return;
    if (watching&&event.code==="Escape") {stopWatching();return;}
    if (keys.has(event.code)) {event.preventDefault();held.add(event.code);syncInput();}
    else if (event.code==="KeyC"&&!event.repeat) setView(view==="chase"?"classic":"chase");
    else if (event.code==="Escape"&&!event.repeat) togglePause();
  });
  window.addEventListener("keyup",event=>{held.delete(event.code);syncInput();});
  window.addEventListener("blur",clearInput);
  window.addEventListener("pagehide",clearInput);
  $("controls").addEventListener("contextmenu",event=>event.preventDefault());
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&running&&!paused)togglePause();});
  function setPanel(heading,detail,button,showRestart=false){
    if(!racing)return;
    title.textContent=heading;
    copy.textContent=detail;
    startButton.textContent=button;
    restart.hidden=!showRestart;
    $("end").hidden=!showRestart||!race.laps.length;
    $("modes").hidden=showRestart;
    $("instruction").hidden=showRestart||Boolean(race.finished);
    $("control-hint").hidden=$("instruction").hidden;
    // Short landscape screens show the board only after a run.
    $("board-wrap").classList.toggle("on-menu",!race.finished);
    $("board-wrap").hidden=showRestart;
    $("challenge").classList.toggle("off",showRestart||Boolean(race.finished));
    renderBoard();
  }
  function startRace(){
    commitEntry();screen++;highlight=-1;notice="";hideShare();
    race=createRace(surface,best,classic);drive=race.drive;renderer.advance(drive.state,drive.body,0);
    running=true;paused=false;countdown=3;accumulator=0;lastLap=0;goUntil=0;lapNoticeUntil=0;
    $("toast").classList.remove("show");
    $("pause").textContent="PAUSE";
    logo.classList.add("hidden");clearInput();
  }
  function completeRace(){
    running=false;paused=false;screen++;notice="";hideShare();
    logo.classList.remove("hidden");clearInput();
    const lap=bestLap(race);
    if(!lap){
      pending=null;entry.hidden=true;highlight=-1;
      setPanel("Time's up","The 15 minute session ended before a lap was completed.","RACE AGAIN");
      startButton.focus({preventScroll:true});
      return;
    }
    const time=lap.seconds, board=readBoard(store,race.classic), rank=boardRank(board,time);
    pending={time,ticks:lap.ticks,classic:race.classic,tape:tapeUntil(race.tape,lap.end)};
    highlight=rank;
    entry.hidden=false;
    $("entry-label").textContent=rank===0?"Your fastest yet! Nickname for the Top list":"Your nickname for the Top list";
    const laps=race.laps.length>1?" · "+race.laps.map(clock).join(" · "):"";
    setPanel(time<=best?"New record!":"Session complete",`Best lap ${clock(time)} (lap ${lap.lap} of ${race.laps.length})${laps}`,"RACE AGAIN");
    logo.classList.remove("hidden");
    clearInput();
    startButton.focus({preventScroll:true});
  }
  if(racing)restart.addEventListener("click",startRace);
  if(racing)$("end").addEventListener("click",()=>{if(endRace(race))completeRace();});
  function togglePause(){
    if(!running||watching)return;
    paused=!paused;logo.classList.toggle("hidden",!paused);
    $("countdown").classList.remove("show");
    if(racing&&paused){
      setPanel("Race paused",race.laps.length?"Resume, or end now and keep your best lap.":"Resume from here or restart from the grid.","RESUME RACE",true);
      startButton.focus({preventScroll:true});
    } else if(!racing) startButton.textContent=paused?"RESUME DRIVING":"START DRIVING";
    $("pause").textContent=racing?"PAUSE":paused?"▶":"Ⅱ";
    clearInput();
  }
  $("pause").addEventListener("click",togglePause);
  startButton.addEventListener("click",()=>{
    if(racing&&!running){startRace();return;}
    if(!running){running=true;countdown=2;clearInput();}
    else if(paused)togglePause();
    logo.classList.add("hidden");
  });
  $("recover").addEventListener("click",()=>{
    if(!running||paused||countdown>0||watching)return;
    if(racing){
      recoverRace(surface,race);drive=race.drive;renderer.advance(drive.state,drive.body,0);
      $("toast").textContent=`Recovered · +${RECOVERY_SECONDS}s`;
      lapNoticeUntil=performance.now()+2400;
    } else {
      const {safeS,lap,lapTime,best}=drive.state;
      drive=createDrive(surface,{s:safeS});
      Object.assign(drive.state,{lap,lapTime,best});
    }
    clearInput();
  });
  function clock(n) {
    if(n==null)return "—";
    const cs=Math.floor(n*100+1e-7);
    return [Math.floor(cs/6000),Math.floor(cs/100)%60,cs%100].map(n=>String(n).padStart(2,"0"))
      .join(":").replace(/:([^:]*)$/,".$1");
  }
  function hud(now,ms){
    const {state,body}=drive;
    if(now-lastMap>=100){
      $("map-car").setAttribute("transform",
        `translate(${state.x.toFixed(2)} ${(-state.z).toFixed(2)}) rotate(${(state.theta*180/Math.PI).toFixed(1)}) scale(${racing?1.15:.62})`);
      lastMap=now;
    }
    if(now-lastHud<90)return;
    lastHud=now;
    $("time").textContent=clock(racing?(race.finished?race.laps.at(-1):race.lapTicks*DT):state.lapTime);
    $("best").textContent=clock(racing?best:state.best);
    $("lap").textContent=racing?`${Math.min(race.laps.length+(race.finished?0:1),RACE_LAPS)}/${RACE_LAPS}`:String(state.lap).padStart(2,"0");
    if(racing)$("toast").classList.toggle("show",running&&!paused&&now<lapNoticeUntil);
    $("speed").textContent=String(Math.round(state.speed*3.6*SPEED_SCALE));
    $("surface").textContent=state.material==="road"?"GRAVEL":state.material.toUpperCase();
    $("surface").classList.toggle("offroad",state.material!=="road");
    const flying=body.airborne && body.tyreGap>.08;
    $("flight").hidden=!flying||paused||!running;
    if(flying)$("flight").textContent="AIR  "+body.airTime.toFixed(2)+" s   /   "+body.tyreGap.toFixed(1)+" m";
    const message=racing ? state.material==="grass"?"Off course · Recover":classic?"TURN++":"CONTACT"
      : state.material==="grass"?"OFF ROAD · RESET to recover":"TURN++ · ROADLAB";
    if($("message").textContent!==message)$("message").textContent=message;
    if(debug)telemetry.textContent=`Tyres ${body.contacts}/4 · body clearance ${body.bodyClearance?.toFixed(2)??"—"} m · vY ${body.vy.toFixed(2)} m/s · fixed compass · ${ms.toFixed(1)} ms`;
  }

  function advance(controls,now) {
    if(!racing){stepDrive(surface,drive,controls,DT,innerHeight>innerWidth);return;}
    stepRace(surface,race,controls,innerHeight>innerWidth);
    renderer.advance(drive.state,drive.body,DT);
    if(race.best!==best){
      best=race.best;
      saveBest(store,best,classic);
    }
    if(race.finished){completeRace();return;}
    if(race.laps.length!==lastLap){
      lastLap=race.laps.length;
      $("toast").textContent=`Lap ${lastLap} · ${clock(race.laps.at(-1))}`;
      lapNoticeUntil=now+2400;
    }
  }

  function tick(now){
    const ms=Math.max(0,now-last);last=now;
    if(frame>0){intervals[(frame-1)%intervals.length]=ms;maxFrame=Math.max(maxFrame,ms);}
    frame++;
    if(watching?.ending){
      // Hold the last frame briefly before returning to the menu.
    } else if(watching){
      accumulator+=Math.min(.1,ms/1000)*speed;
      while(watching&&accumulator>=DT){
        accumulator-=DT;
        if(!watching.step()||watching.done()){watching.ending=true;endTimer=setTimeout(stopWatching,1200);break;}
        drive=race.drive;
        renderer.advance(drive.state,drive.body,DT);
        if(race.laps.length!==lastLap){
          lastLap=race.laps.length;
          $("toast").textContent=`Lap ${lastLap} · ${clock(race.laps.at(-1))}`;
          lapNoticeUntil=now+2400;
        }
      }
    } else if(running&&!paused&&!manualSimulation){
      if(countdown>0){
        countdown-=Math.min(.1,ms/1000);
        if(racing&&countdown<=0)goUntil=now+600;
        $("countdown").textContent=countdown>0?String(Math.ceil(countdown)):"GO";
        $("countdown").classList.toggle("show",countdown>0||now<goUntil);
      }else{
        if(now>=goUntil)$("countdown").classList.remove("show");
        accumulator+=Math.min(.1,ms/1000);
        while(running&&accumulator>=DT){
          advance(input,now);
          accumulator-=DT;
        }
      }
    }
    if(running&&!paused&&!manualSimulation)renderer.sampleFrame(ms);
    sound(drive.state,drive.body,running&&!paused&&countdown<=0,renderer.dust.slip);
    const menu=!running&&!logo.classList.contains("hidden");
    document.documentElement.classList.toggle("menu",menu);
    if(bannerJob){renderer.render(drive.state,drive.body,drive.camera,"chase");finishBanner();}
    renderer.render(drive.state,drive.body,drive.camera,menu?"hero":view);
    hud(now,ms);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  if(racing){$("board-wrap").classList.add("on-menu");renderBoard();
    openLink();
    sendWaiting().then(sent=>refreshBoard(sent>0));
  }

  if(qa)window.roadlabQA={
    reset(options){
      drive=createDrive(surface,options);
      if(racing){race=createRace(surface,best,classic);race.drive=drive;lastLap=0;}
      running=false;paused=false;countdown=0;
      logo.classList.add("hidden");clearInput();lastHud=lastMap=-Infinity;},
    hold(){manualSimulation=true;},
    setView,
    step(count,controls={}){
      for(let i=0;i<count;i++){
        const input=typeof controls==="function"?controls(surface,drive.state):controls;
        advance(input,performance.now());
      }
      lastHud=lastMap=-Infinity;
    },
    surface,
    raceInfo(){return race && {laps:[...race.laps],progress:race.progress,finished:race.finished,lapTicks:race.lapTicks};},
    snapshot(){return {state:{...drive.state},body:structuredClone(drive.body),camera:{...drive.camera},mode:"fixed",debug};},
    clearTiming(){frame=0;maxFrame=0;},
    timing(){
      const data=Array.from(intervals.subarray(0,Math.min(intervals.length,frame-1))).sort((a,b)=>a-b);
      return {frames:data.length,p50:data[Math.floor(data.length*.5)],p95:data[Math.floor(data.length*.95)],
        max:maxFrame,...renderer.stats,viewport:[canvasWidth(),$("scene3d").height]};
    }
  };
  function canvasWidth(){return $("scene3d").width;}
}
