import {createSound} from "./sound.mjs";
import { DT } from "./contact.mjs";
import { createDrive } from "./drive.mjs";
import { SPEED_SCALE } from "./handling.mjs";
import { createRenderer } from "./renderer.mjs";

import {TRACKS,trackById} from "./tracks.mjs";
import {createCourse} from "./course.mjs";
import {createRace,recoverRace,stepRace,endRace,bestLap,tapeUntil,readBest,saveBest,readBoard,boardRank,
  addToBoard,boardId,cleanName,RACE_LAPS,RECOVERY_SECONDS,FLOAT_SECONDS} from "./race.mjs";
import {encodeReplay,decodeReplay,createPlayer} from "./replay.mjs";
import {OPEN,TOP,loadBoard,loadRun,sameName,sendRun,sendWaiting,sharedBoard} from "./community.mjs";
import {createGhost,createTrace,lapFromReplay} from "./ghost.mjs";
import {writeNotes,notesAhead} from "./notes.mjs";
import {MEDALS,TARGETS,medalFor} from "./medals.mjs";
import {CARS,carById} from "./cars.mjs";
import {ENGINES} from "./engine.mjs";
import {drawBanner} from "./banner.mjs";
import {createMeter} from "./meter.mjs";

export const PUBLIC_URL="https://naatti21.github.io/GOPsRally/v09/";
const $=id=>document.getElementById(id);
const store={getItem:key=>localStorage.getItem(key),setItem:(key,v)=>localStorage.setItem(key,v)};
const read=key=>{ try { return localStorage.getItem(key); } catch { return null; } };
const write=(key,value)=>{ try { localStorage.setItem(key,value); } catch { /* No storage. */ } };
const COURSE_KEY="gops.rally9.course", WAY_KEY="gops.rally9.reverse", NICK_KEY="gops.rally9.nick", CAR_KEY="gops.rally9.car", ENGINE_KEY="gops.rally9.engine";
// Let the loading card paint before the landscape is built in one go.
await new Promise(resolve=>setTimeout(resolve,40));
const renderer=createRenderer($("scene3d"));
if (!renderer) { $("loading").remove(); $("webgl-error").hidden=false; $("overlay").hidden=true; }
else start(renderer);

function start(renderer) {
  const sound=createSound($("sound"));
  document.documentElement.classList.add("webgl-3d");
  // Phones may drop the graphics context in the background. Start clean when it returns.
  $("scene3d").addEventListener("webglcontextlost",event=>event.preventDefault());
  $("scene3d").addEventListener("webglcontextrestored",()=>location.reload());
  const params=new URLSearchParams(location.search);
  let course=trackById(params.get("track")??read(COURSE_KEY)), reverse=(params.get("way")??read(WAY_KEY))==="reverse";
  let built=createCourse(course.id,reverse), {surface}=built;
  renderer.load(built);
  $("loading").hidden=true;
  // What the drawing costs on this device, for a line that can be copied.
  const meter=createMeter();
  function showMeter(){$("meter-text").textContent=meter.text();$("meter").hidden=running&&!paused;}
  $("meter-copy").addEventListener("click",async()=>{
    let done="COPIED";
    try { await navigator.clipboard.writeText(`GOPs Rally 0.9 ${course.name} · ${meter.text()}`); } catch { done="BLOCKED"; }
    $("meter-copy").textContent=done;setTimeout(()=>{$("meter-copy").textContent="COPY";},2000);
  });
  const telemetry=$("telemetry");
  const debug=params.get("debug")==="1", qa=params.get("qa")==="1";
  telemetry.hidden=!debug;
  const board=()=>boardId(course.id,reverse);
  let best=readBest(store,board());
  let car=carById(params.get("car")??read(CAR_KEY));
  let opening=false;
  let race=createRace(surface,best,car.id), drive=race.drive;
  const entry=$("entry"), nick=$("nick");
  let pending=null, highlight=-1, watching=null, speed=1, endTimer=0, screen=0;
  let notice="", showAll=false, offline=false, bannerJob=null, shareFile=null, shareText="", watchShared=null, watchChallenge=null;
  nick.value=cleanName(read(NICK_KEY));
  nick.addEventListener("input",()=>{const v=cleanName(nick.value);if(v!==nick.value)nick.value=v;});
  function showRecords(){
    highlight=-1;best=readBest(store,board());race.best=best;showMedals();
    renderBoard();refreshBoard();lastHud=-Infinity;
    notes=writeNotes(surface);spoken=null;callGhost();
  }
  // --- Options: each button steps through its choices ---------------------------
  const GHOSTS=[["best","MY BEST"],...(OPEN?[["leader","LEADER"]]:[]),["off","OFF"]], READERS=[["notes","NOTES"],["voice","VOICE"],["off","OFF"]];
  function option(id,key,choices,changed){
    const button=$(id);
    let at=Math.max(0,choices.findIndex(([value])=>value===read(key)));
    const show=()=>{button.lastElementChild.textContent=choices[at][1];};
    button.addEventListener("click",()=>{at=(at+1)%choices.length;write(key,choices[at][0]);show();changed();});
    show();
    return {get value(){return choices[at][0];},note(text){button.lastElementChild.textContent=text??choices[at][1];}};
  }
  const ghostOption=option("ghost","gops.rally9.ghost",GHOSTS,()=>callGhost()), reader=option("codriver","gops.rally9.codriver",READERS,()=>{});
  const daytime=option("daytime","gops.rally9.time",[["day","DAY"],["night","NIGHT"]],()=>renderer.setNight(daytime.value==="night"));
  renderer.setNight((params.get("time")??daytime.value)==="night");
  // --- The car and the medals ---------------------------------------------------------
  function takeCar(next){
    car=next;renderer.setCar(car.id);
    $("car").lastElementChild.textContent=car.name;
  }
  takeCar(car);
  $("car").addEventListener("click",()=>{
    if(running||opening)return;
    takeCar(CARS[(CARS.indexOf(car)+1)%CARS.length]);write(CAR_KEY,car.id);
    // The menu shows the car standing at the start; a finished run stays as it is.
    if(!race.finished){race=createRace(surface,best,car.id);drive=race.drive;renderer.advance(drive.state,drive.body,0);}
    // The list makes room, so the car is in sight while choosing.
    $("board-wrap").classList.toggle("away",!race.finished);
    showSpecs();showEngine();
    $("control-hint").textContent=`${car.name} · ${car.type} · ${car.about}`;$("control-hint").hidden=false;
  });
  function showSpecs(on=true){
    const names=["SPEED","CORNERS","SLIPPERY"];
    $("specs").hidden=!on;$("medals").hidden=on;
    $("specs").setAttribute("aria-label",names.map((name,i)=>`${name.toLowerCase()} ${car.bars[i]} of 5`).join(", "));
    $("specs").replaceChildren(...names.map((name,i)=>{
      const box=document.createElement("span"),bar=document.createElement("i");
      bar.style.setProperty("--full",car.bars[i]*20+"%");box.append(name,bar);return box;
    }));
  }
  const METAL=["#c98452","#c9d3e0","#ffc93c"];
  function showMedals(){
    const won=medalFor(course.id,best);
    $("medals").setAttribute("aria-label",`Medal times: ${MEDALS.map((name,i)=>`${name} ${clock(TARGETS[course.id][i])}${i<won?", won":""}`).join("; ")}`);
    $("medals").replaceChildren(...MEDALS.map((name,i)=>{
      const box=document.createElement("span"),dot=document.createElement("i");
      box.style.setProperty("--metal",METAL[i]);if(i<won)box.className="won";
      box.append(dot,clock(TARGETS[course.id][i]).slice(1));
      return box;
    }));
  }
  // The medal a finished session brought, if it is better than the one before.
  function reward(before){
    const won=medalFor(course.id,best);
    return won>before?` ${MEDALS[won-1][0].toUpperCase()+MEDALS[won-1].slice(1)} medal!`:"";
  }
  // --- Old or new engine sound, for the cars that have a new one ----------
  const engineButtons=["engine","replay-engine"].map($);
  sound.engine=read(ENGINE_KEY)==="old"?"old":"new";
  function showEngine(){
    const fresh=sound.engine==="new";
    for(const button of engineButtons)button.hidden=!ENGINES[race.car];
    engineButtons[0].textContent=`Engine: ${sound.engine}`;engineButtons[1].textContent=sound.engine.toUpperCase();
    for(const button of engineButtons)button.setAttribute("aria-pressed",String(fresh));
  }
  for(const button of engineButtons)button.addEventListener("click",()=>{
    sound.engine=sound.engine==="new"?"old":"new";write(ENGINE_KEY,sound.engine);showEngine();
  });
  showEngine();
  // --- The ghost car --------------------------------------------------------------
  const ghost=createGhost(), trace=createTrace();
  let ghostCall=0, ghostCode="";
  // Finds the lap to race against and prepares it while the menu is open.
  async function callGhost(){
    const call=++ghostCall, wanted=ghostOption.value, list=board(), here=()=>call===ghostCall&&list===board();
    let code=null, name="";
    try {
      if(wanted==="best"){const own=readBoard(store,list).find(row=>row.code);code=own?.code;name="your best";}
      else if(wanted==="leader"){
        const first=(sharedBoard(list)??await loadBoard(list)).runs[0];
        if(!here())return;
        if(first){const run=await loadRun(first.id);code=run.code;name=run.name;}
      }
      if(!here())return;
      if(!code){ghost.set(null);ghostCode="";ghostOption.note(wanted==="off"?null:"NONE YET");return;}
      if(code===ghostCode){ghost.rename(name);ghostOption.note();return;}
      ghost.set(null);ghostCode="";ghostOption.note("LOADING…");
      const lap=await lapFromReplay(surface,await decodeReplay(code),here);
      if(!here())return;
      if(!lap){ghostOption.note("NONE YET");return;}
      ghost.set(lap,name);ghostCode=code;ghostOption.note();
    } catch { if(here()){ghost.set(null);ghostCode="";ghostOption.note("OUT OF REACH");} }
  }
  // A better lap than the ghost's becomes the ghost at once.
  function traceLap(){
    const lap=trace.follow(race);
    if(lap){
      if(!watching&&ghostOption.value==="best"&&(!ghost.ticks||lap.ticks<ghost.ticks)){ghost.set(lap,"your best");ghostCode="";ghostCall++;}
      ghost.restart();
    }
  }
  // --- The co-driver ------------------------------------------------------------------
  let notes=writeNotes(surface), spoken=null, shownNotes="";
  const nextNotes=[];
  const ARROWS={1:"M12 44V20a10 10 0 0 1 20 0V34M24 27l8 8 8-8",2:"M14 44V24a8 8 0 0 1 8-8H38M30 8l9 8-9 8",3:"M14 44V32L34 14M20 12H36V28",4:"M16 44V30L31 13M18 13H32V27",
    5:"M19 44V28L29 11M18 14l12-5 4 12",6:"M22 44V26L27 9M17 16L27 7l8 11",jump:"M6 38Q22 34 26 18M36 38H44M18 20l9-6 7 9",bridge:"M4 30Q24 10 44 30M4 38H44M14 24V38M34 24V38",
    tunnel:"M8 42V26a16 16 0 0 1 32 0V42M17 42V28a7 7 0 0 1 14 0V42",ground:"M4 18q7-8 13 0t13 0 13 0M4 32q7-8 13 0t13 0 13 0"};
  function card(note){
    const box=document.createElement("div"),svg=document.createElementNS("http://www.w3.org/2000/svg","svg"),path=document.createElementNS("http://www.w3.org/2000/svg","path"),
      head=document.createElement("b"),tail=document.createElement("small");
    box.className="note"+(note.turn&&note.grade<3?" tight":note.grade>4?" flat":"");
    svg.setAttribute("viewBox","0 0 48 48");path.setAttribute("d",ARROWS[note.icon??note.grade]);
    if(note.turn<0)path.setAttribute("transform","matrix(-1 0 0 1 48 0)");
    svg.append(path);box.append(svg);
    if(note.turn){head.textContent=note.grade;box.append(head);}
    if(note.word||note.more){tail.textContent=note.word??note.more;box.append(tail);}
    return box;
  }
  function readNotes(s){
    const {state}=drive;
    if(reader.value==="off"||s==null||!running||paused)nextNotes.length=0;
    else notesAhead(notes,s,surface.lap,Math.max(55,state.speed*3.4+18),nextNotes);
    const look=nextNotes.slice(0,2).map(note=>note.s).join();
    if(look!==shownNotes){shownNotes=look;$("notes").replaceChildren(...nextNotes.slice(0,2).map(card));}
    const next=nextNotes[0];
    if(next&&next!==spoken&&reader.value==="voice"&&sound.on&&countdown<=0&&state.speed>6){
      spoken=next;
      try {
        const words=new SpeechSynthesisUtterance(next.say);
        words.lang="en-GB";words.rate=1.35;words.volume=1;
        speechSynthesis.cancel();speechSynthesis.speak(words);
      } catch { /* No voice on this device. */ }
    }
  }
  // Everyone's list when the server answers, otherwise this phone's own.
  function renderBoard(){
    const shared=sharedBoard(board()), own=cleanName(nick.value).trim();
    const list=shared?shared.runs.map(run=>({name:run.name,time:run.ticks*DT,id:run.id,car:run.car})):readBoard(store,board());
    const size=shared&&showAll?list.length:TOP;
    $("board-title").textContent=`TOP ${shared&&showAll?20:TOP} · ${course.name.toUpperCase()}${reverse?" · REVERSE":""}`;
    $("board-status").textContent=notice||(shared?`Everyone · ${drivers(shared.drivers)}`
      :offline?"This device only · 0.9 has no shared list yet":"");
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
      li.append(rank,name);
      if(row){
        const kind=document.createElement("small");
        kind.textContent=carById(row.car).name;li.append(kind);
      }
      li.append(time);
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
    const list=board();
    let failed=false;
    try { await loadBoard(list,force); } catch { failed=true; }
    // Another course may have been opened while it loaded.
    if(list!==board())return;
    offline=failed;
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
    const {entry:{name},way}=listOf(run.mode), time=clock(run.ticks*DT);
    const where=name+(way?" · Reverse":""), next=sharedBoard(run.mode)?.runs[1];
    // Links always open the public build, wherever this copy runs.
    shareText=`${run.name} ${time} · ${place(run)} · GOPs Rally, ${where} ${PUBLIC_URL}#r=${run.id}`;
    watchShared=()=>watchCode(code,run.name);
    bannerJob={name:run.name,time,heading:`#${run.rank} · ${where.toUpperCase()}`,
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
  // The course and direction behind a list name, or null for a list of another version.
  function listOf(mode){
    const [id,way]=mode.split("."), entry=TRACKS.find(track=>track.id===id);
    return entry&&way?{entry,way:way==="reverse"}:null;
  }
  // shown is the screen the run was saved on: a later race must not get its news.
  async function publish(run,shown){
    const here=()=>shown===screen&&run.board===board();
    const say=text=>{if(here())notice=text;renderBoard();};
    if(run.name==="???"){say("Saved on this device. Add a nickname to join the shared list.");return;}
    
    try {
      const listed=await sendRun(run);
      await loadBoard(run.board,true).catch(()=>{});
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
        :"Saved on this device. 0.9 has no shared list yet.";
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
    write(NICK_KEY,name==="???"?"":name);
    if(leaving){addToBoard(store,run.board,name,run.time,Date.now(),null,run.car);return;}
    encodeReplay({...run,name,bestTicks:run.ticks}).catch(()=>null).then(code=>{
      const rank=addToBoard(store,run.board,name,run.time,Date.now(),code,run.car).rank;
      // A later run or another course may already be on screen: then only the list changes.
      if(shown===screen&&run.board===board())highlight=rank;
      if(!code){renderBoard();return;}
      if(run.board===board()&&ghostOption.value==="best"&&!ghost.ticks)callGhost();
      return publish({board:run.board,name,ticks:run.ticks,code},shown);
    });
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
  // A shared link opens the course it was driven on, with a time to beat.
  async function openLink(){
    const id=/^#r=([2-9A-Z]{6})$/.exec(location.hash)?.[1];
    if(!id)return;
    const say=text=>{$("challenge-text").textContent=text;};
    $("challenge").hidden=false;$("challenge-watch").hidden=true;say("Opening the run…");
    try {
      const run=await loadRun(id), list=listOf(run.mode);
      if(!list){say("This run was driven in GOPs Rally 0.7. Open it there.");return;}
      say(`Beat ${run.name}: ${clock(run.ticks*DT)} · ${list.entry.name}${list.way?" · Reverse":""} · #${run.rank}`);
      watchChallenge=async()=>{await openCourse(list.entry,list.way);return watchCode(run.code,run.name);};
      $("challenge-watch").hidden=false;
      if(!pending)await openCourse(list.entry,list.way);
    } catch { say("This run could not be opened. It may have left the list, or you are offline."); }
  }
  $("challenge-watch").addEventListener("click",()=>watchChallenge?.());
  window.addEventListener("hashchange",openLink);
  async function watchCode(code,name){
    if(!code)return;
    let replay;
    try { replay=await decodeReplay(code); } catch { return; }
    if(replay.course!==course.id||replay.reverse!==reverse)return;
    commitEntry();clearTimeout(endTimer);
    watching=createPlayer(surface,replay);
    race=watching.race;drive=race.drive;renderer.setCar(replay.car);renderer.tidy();renderer.advance(drive.state,drive.body,0);trace.reset();ghost.restart();
    running=true;paused=false;countdown=0;accumulator=0;lastLap=0;
    $("replay-label").textContent=`REPLAY · ${name} · ${carById(replay.car).name}`;
    $("replay-bar").hidden=false;showEngine();
    document.documentElement.classList.add("watching");
    logo.classList.add("hidden");clearInput();
  }
  function stopWatching(){
    if(!watching)return;
    watching=null;running=false;
    $("replay-bar").hidden=true;
    document.documentElement.classList.remove("watching");
    race=createRace(surface,best,car.id);drive=race.drive;renderer.setCar(car.id);
    showMenu();showEngine();
    logo.classList.remove("hidden");
  }
  for(const button of $("replay-bar").querySelectorAll("[data-speed]"))button.addEventListener("click",()=>{
    speed=Number(button.dataset.speed);
    for(const other of $("replay-bar").querySelectorAll("[data-speed]"))other.setAttribute("aria-pressed",String(other===button));
  });
  $("replay-stop").addEventListener("click",stopWatching);
  function showMenu(){
    $("board-wrap").classList.remove("away");
    showSpecs(false);
    setPanel(course.name,`${course.about} · ${(surface.lap/1000).toFixed(1)} km · best of up to ${RACE_LAPS} laps`,"START RACE");
    title.replaceChildren(course.words[0]+" ",Object.assign(document.createElement("em"),{textContent:course.words[1]}));
  }
  // Another course or direction: rebuild the road and the land around it.
  const ways=["forward","reverse"].map($);
  const chips=TRACKS.map(entry=>{
    const chip=document.createElement("button"), name=document.createElement("b"), kinds=document.createElement("small");
    chip.type="button";chip.id="course-"+entry.id;name.textContent=entry.name;kinds.textContent=entry.short;
    chip.append(name,kinds);
    chip.addEventListener("click",()=>openCourse(entry,reverse));
    return chip;
  });
  $("courses").append(...chips);
  ways.forEach((button,i)=>button.addEventListener("click",()=>openCourse(course,i===1)));
  async function openCourse(entry,way){
    if(opening||running||entry===course&&way===reverse)return;
    opening=true;commitEntry();screen++;notice="";hideShare();
    course=entry;reverse=way;
    write(COURSE_KEY,course.id);write(WAY_KEY,reverse?"reverse":"forward");
    markCourse();
    // The loading card needs two frames to be on screen before the build blocks.
    $("loading").hidden=false;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    built=createCourse(course.id,reverse);surface=built.surface;
    renderer.load(built);
    race=createRace(surface,null,car.id);drive=race.drive;
    renderer.advance(drive.state,drive.body,0);
    drawMap();showRecords();showMenu();
    $("loading").hidden=true;opening=false;
  }
  function markCourse(){
    TRACKS.forEach((entry,i)=>chips[i].setAttribute("aria-pressed",String(entry===course)));
    ways.forEach((button,i)=>button.setAttribute("aria-pressed",String((i===1)===reverse)));
    const name=course.name.toUpperCase();
    $("brand-course").textContent=name+(reverse?" · REVERSE":"");$("map-name").textContent=name;
  }
  const title=$("panel-title"), copy=$("panel-copy"), restart=$("restart");
  let startMedal=0, lastLap=0, goUntil=0, lapNoticeUntil=0;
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
  const logo=$("overlay"), startButton=$("start");
  const MAP_COLOURS={gravel:"#cfa877",asphalt:"#8f97a6",mud:"#8a5a34",snow:"#f1f5fb",ice:"#7cc4ea"};
  function drawMap(){
    const {rows}=surface, xs=rows.map(row=>row.x), zs=rows.map(row=>row.z), pad=27;
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    $("track-map").setAttribute("viewBox",`${minX-pad} ${-maxZ-pad} ${maxX-minX+2*pad} ${maxZ-minZ+2*pad}`);
    const point=row=>`${row.x.toFixed(1)} ${(-row.z).toFixed(1)}`, picked=rows.filter((_,i)=>i%4===0);
    $("map-road-outline").setAttribute("d","M"+picked.map(point).join(" L")+" Z");
    $("map-road-outline").setAttribute("stroke-width","28");
    // One line for each stretch of ground, joined end to end.
    const kindAt=surface.track.ground?.kindAt??(()=>"gravel"), lines=[];
    picked.forEach((row,i)=>{
      const kind=kindAt(row.s), next=picked[(i+1)%picked.length];
      if(lines.at(-1)?.kind!==kind)lines.push({kind,d:"M"+point(row)});
      lines.at(-1).d+=" L"+point(next);
    });
    $("map-road").replaceChildren(...lines.map(({kind,d})=>{
      const line=document.createElementNS("http://www.w3.org/2000/svg","path");
      line.setAttribute("d",d);line.setAttribute("stroke",MAP_COLOURS[kind]);
      return line;
    }));
    const finish=surface.sampleRoad(surface.finish);
    $("map-finish").setAttribute("transform",`translate(${finish.x} ${-finish.z}) rotate(${finish.theta*180/Math.PI}) scale(1.1)`);
    $("map-length").textContent=(surface.lap/1000).toFixed(1)+" KM";
    lastMap=-Infinity;
  }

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
    else if (event.code==="Escape"&&!event.repeat) togglePause();
  });
  window.addEventListener("keyup",event=>{held.delete(event.code);syncInput();});
  window.addEventListener("blur",clearInput);
  window.addEventListener("pagehide",clearInput);
  $("controls").addEventListener("contextmenu",event=>event.preventDefault());
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&running&&!paused)togglePause();});
  function setPanel(heading,detail,button,showRestart=false){
    title.textContent=heading;
    copy.textContent=detail;
    startButton.replaceChildren(button,Object.assign(document.createElement("span"),{textContent:"→"}));
    restart.hidden=!showRestart;
    $("end").hidden=!showRestart||!race.laps.length;
    for(const id of ["courses","directions","options","medals"])$(id).hidden=showRestart;
    $("control-hint").hidden=showRestart||Boolean(race.finished);
    // Short landscape screens show the board only after a run.
    $("board-wrap").classList.toggle("on-menu",!race.finished);
    $("board-wrap").hidden=showRestart;
    showMeter();
    $("challenge").classList.toggle("off",showRestart||Boolean(race.finished));
    renderBoard();
  }
  function startRace(){
    if(opening)return;
    meter.run();commitEntry();screen++;highlight=-1;notice="";hideShare();
    race=createRace(surface,best,car.id);drive=race.drive;renderer.tidy();renderer.advance(drive.state,drive.body,0);trace.reset();ghost.restart();spoken=null;startMedal=medalFor(course.id,best);
    $("board-wrap").classList.remove("away");
    showSpecs(false);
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
    const news=reward(startMedal);showMedals();
    const time=lap.seconds, rank=boardRank(readBoard(store,board()),time);
    pending={board:board(),course:course.id,reverse,car:race.car,time,ticks:lap.ticks,tape:tapeUntil(race.tape,lap.end)};
    highlight=rank;
    entry.hidden=false;
    $("entry-label").textContent=rank===0?"Your fastest yet! Nickname for the Top list":"Your nickname for the Top list";
    const laps=race.laps.length>1?" · "+race.laps.map(clock).join(" · "):"";
    setPanel(time<=best?"New record!":"Session complete",`Best lap ${clock(time)} (lap ${lap.lap} of ${race.laps.length})${laps}.${news}`,"RACE AGAIN");
    logo.classList.remove("hidden");
    clearInput();
    startButton.focus({preventScroll:true});
  }
  restart.addEventListener("click",startRace);
  $("end").addEventListener("click",()=>{if(endRace(race))completeRace();});
  function togglePause(){
    if(!running||watching)return;
    paused=!paused;logo.classList.toggle("hidden",!paused);
    $("countdown").classList.remove("show");
    if(paused){
      setPanel("Race paused",race.laps.length?"Resume, or end now and keep your best lap.":"Resume from here or restart from the grid.","RESUME RACE",true);
      startButton.focus({preventScroll:true});
    }
    clearInput();
  }
  $("pause").addEventListener("click",togglePause);
  startButton.addEventListener("click",()=>{
    if(!running)startRace();
    else if(paused)togglePause();
  });
  $("recover").addEventListener("click",()=>{
    if(!running||paused||countdown>0||watching)return;
    recoverRace(surface,race);drive=race.drive;renderer.advance(drive.state,drive.body,0);
    $("toast").textContent=`Recovered · +${RECOVERY_SECONDS}s`;
    lapNoticeUntil=performance.now()+2400;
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
        `translate(${state.x.toFixed(2)} ${(-state.z).toFixed(2)}) rotate(${(state.theta*180/Math.PI).toFixed(1)}) scale(1.15)`);
      lastMap=now;
    }
    if(now-lastHud<90)return;
    lastHud=now;
    const gap=running&&!watching&&!race.finished?ghost.gap(race.progress,race.lapTicks):null;
    $("gap").hidden=gap===null;
    if(gap!==null){
      const text=`${gap>0?"+":"−"}${Math.abs(gap*DT).toFixed(2)}`;
      if($("gap").textContent!==text)$("gap").textContent=text;
      $("gap").className=gap>0?"behind":"ahead";
    }
    readNotes(race.lastS);
    $("time").textContent=clock(race.finished?race.laps.at(-1):race.lapTicks*DT);
    $("best").textContent=clock(best);
    $("lap").textContent=`${Math.min(race.laps.length+(race.finished?0:1),RACE_LAPS)}/${RACE_LAPS}`;
    $("toast").classList.toggle("show",running&&!paused&&now<lapNoticeUntil);
    $("speed").textContent=String(Math.round(state.speed*3.6*SPEED_SCALE));
    const onRoad=state.material==="road"||state.bank>0;
    $("surface").textContent=state.wade>0?"WATER":onRoad?state.ground.toUpperCase():state.material==="grass"&&built.theme.bank?"DEEP SNOW":state.material.toUpperCase();
    $("surface").classList.toggle("offroad",!onRoad||state.wade>0);
    const flying=body.airborne && body.tyreGap>.08;
    $("flight").hidden=!flying||paused||!running;
    if(flying)$("flight").textContent="AIR  "+body.airTime.toFixed(2)+" s   /   "+body.tyreGap.toFixed(1)+" m";
    const message=state.afloat?`In the water · back on the road in ${Math.max(1,Math.ceil(FLOAT_SECONDS-state.afloat))}`:state.material==="grass"?"Off course · Recover":course.name;
    if($("message").textContent!==message)$("message").textContent=message;
    if(debug)telemetry.textContent=`Tyres ${body.contacts}/4 · body clearance ${body.bodyClearance?.toFixed(2)??"—"} m · vY ${body.vy.toFixed(2)} m/s · ${ms.toFixed(1)} ms`;
  }

  function advance(controls,now) {
    const {rescues}=race;
    stepRace(surface,race,controls,innerHeight>innerWidth);
    if(race.rescues!==rescues){
      drive=race.drive;
      $("toast").textContent=`Out of the water · +${RECOVERY_SECONDS}s`;
      lapNoticeUntil=now+2400;
    }
    renderer.advance(drive.state,drive.body,DT);
    if(race.best!==best){
      best=race.best;
      saveBest(store,best,board());
    }
    traceLap();
    if(race.laps.length!==lastLap)renderer.celebrate();
    if(race.finished){completeRace();return;}
    if(race.laps.length!==lastLap){
      lastLap=race.laps.length;
      $("toast").textContent=`Lap ${lastLap} · ${clock(race.laps.at(-1))}`;
      lapNoticeUntil=now+2400;
    }
  }

  const around={cheer:0,rain:false,heli:null,car:car.id};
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
        if(countdown<=0)goUntil=now+600;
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
    if(running&&!paused&&!manualSimulation){renderer.sampleFrame(ms);if(countdown<=0)meter.add(ms,renderer.stats.quality);}
    around.car=race.car;around.cheer=renderer.alive.cheer;around.rain=built.theme.look.air==="rain";
    const {heli}=renderer.alive;
    around.heli=heli?Math.hypot(heli.x-drive.state.x,heli.z-drive.state.z):null;
    sound(drive.state,drive.body,running&&!paused&&countdown<=0,renderer.dust.slip,around,input.brake&&!watching);
    for(const name of renderer.wreck.events.splice(0).slice(0,3))sound.play(name);
    renderer.setGhost(running&&!watching&&countdown<=0?ghost.pose(race.lapTicks):null);
    const menu=!running&&!logo.classList.contains("hidden");
    document.documentElement.classList.toggle("menu",menu);
    if(bannerJob){renderer.render(drive.state,drive.body,"chase");finishBanner();}
    renderer.render(drive.state,drive.body,menu?"hero":"chase");
    hud(now,ms);
    requestAnimationFrame(tick);
  }
  markCourse();showMedals();drawMap();$("board-wrap").classList.add("on-menu");showMenu();
  callGhost();openLink();
  requestAnimationFrame(()=>{meter.load.ready=performance.now();showMeter();});
  sendWaiting().then(sent=>refreshBoard(sent>0));
  requestAnimationFrame(tick);

  if(qa)window.roadlabQA={
    reset(options){
      race=createRace(surface,best);drive=race.drive=createDrive(surface,{car:car.id,...options});lastLap=0;renderer.tidy();
      running=false;paused=false;countdown=0;
      logo.classList.add("hidden");clearInput();lastHud=lastMap=-Infinity;},
    hold(){manualSimulation=true;},
    openCourse:(id,way)=>openCourse(trackById(id),way),
    step(count,controls={}){
      for(let i=0;i<count;i++){
        const input=typeof controls==="function"?controls(surface,drive.state):controls;
        advance(input,performance.now());
      }
      lastHud=lastMap=-Infinity;
    },
    get surface(){return surface;},alive:renderer.alive,ghost,
    raceInfo(){return {laps:[...race.laps],progress:race.progress,finished:race.finished,lapTicks:race.lapTicks};},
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
