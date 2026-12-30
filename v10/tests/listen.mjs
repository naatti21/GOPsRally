// Listen to the four cars on the same stretch, then tell them apart blind.
import {createSound} from "../sound.mjs";
import {susiVoice} from "../engine.mjs";
import {createCourse} from "../course.mjs";
import {createRace,stepRace} from "../race.mjs";
import {humanButtons} from "./human-driver.mjs";

const $=id=>document.getElementById(id), DT=1/120;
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
const CARS=["kettu","susi","ilves","karhu"],buttons=(box,act)=>CARS.map(car=>{
  const button=document.createElement("button");
  button.type="button";button.textContent=car.toUpperCase();button.dataset.car=car;button.addEventListener("click",()=>act(car));
  $(box).append(button);return button;
});
let picked="";
function mark(car){picked=car;for(const button of choices)button.setAttribute("aria-pressed",String(button.dataset.car===car));}
const choices=buttons("listen",car=>{
  const same=picked===car,from=playing?.time??0;
  endBlind();
  if(same){quiet();mark("");return;}
  // Another car goes on from the same moment of the stretch.
  play(car,30,Math.min(from,20),()=>mark(""));mark(car);
});
mark("");

// SUSI's engine is chosen by ear; the pick is kept for the game on this device.
const voices=[["a","Bokserikuutonen"],["b","Rivikuutonen"],["c","Iso nelonen"]].map(([id,name])=>{
  const button=document.createElement("button");
  button.type="button";button.textContent=name;button.dataset.voice=id;
  button.addEventListener("click",()=>{
    const from=playing?.car==="susi"?playing.time:0;
    endBlind();susiVoice(id);sound.voice?.();markVoice();
    play("susi",30,Math.min(from,20),()=>mark(""));mark("susi");
  });
  $("voices").append(button);return button;
});
function markVoice(){for(const button of voices)button.setAttribute("aria-pressed",String(button.dataset.voice===susiVoice()));}
markVoice();

const ROUNDS=12;
let blind=null;
function endBlind(){if(!blind)return;blind=null;$("answers").hidden=true;$("blind").textContent="Aloita sokkokoe";$("score").textContent="";}
function nextRound(){
  const {round,right}=blind;
  if(round===ROUNDS){
    const text=`Oikein ${right}/${ROUNDS}. ${right>=10?"Autot erottuvat.":right>=7?"Osa autoista sekoittuu.":"Tämä voi olla myös arvausta."}`;
    quiet();endBlind();$("score").textContent=text;return;
  }
  blind.car=CARS[Math.floor(Math.random()*CARS.length)];
  $("score").textContent=`Ääni ${round+1}/${ROUNDS}. Mikä auto?`;
  // Another place on the stretch each time, so the place gives nothing away.
  play(blind.car,8,Math.random()*18);
}
$("blind").addEventListener("click",()=>{
  mark("");
  if(blind){quiet();endBlind();return;}
  blind={round:0,right:0,car:""};
  $("answers").hidden=false;$("blind").textContent="Keskeytä";
  nextRound();
});
buttons("answers",car=>{
  if(!blind)return;
  if(car===blind.car)blind.right++;
  blind.round++;nextRound();
});
document.addEventListener("visibilitychange",()=>{if(document.hidden){quiet();endBlind();mark("");}});
