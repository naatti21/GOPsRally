// Replay codes: a run's button tape, packed small enough to share as text.
// The simulation is fixed-step and deterministic, so anyone can re-drive the
// tape without rendering and get the same lap times. Nothing is trusted from
// the code except the inputs; the name is display text.
import {TRACKS} from "./tracks.mjs";
import {CARS,carById} from "./cars.mjs";
import {createRace,stepRace,recoverRace,bestLap,cleanName,RECOVER,RACE_LAPS,SESSION_TICKS} from "./race.mjs";

// 1 was 0.5 to 0.7: one course, no surfaces. 2 was the
// first 0.8 test. 3 has course, direction and solid scenery, driven with KETTU.
// 4 names the car. 5 to 8 were tests of 0.9. 9 and 10 are the same as
// 3 and 4 on roads that change their width and lean. 11 and 12 were tests of 0.10.
const VERSION=13, CAR_VERSION=14;
// The longest session a lap can count in; also caps the work a code can
// cause (about two seconds of re-driving on a phone).
export const MAX_TICKS=SESSION_TICKS;
const MAX_RUNS=60000;
const encoder=new TextEncoder(), decoder=new TextDecoder();

function pushVarint(out,n){
  while(n>=128){out.push((n&127)|128);n=Math.floor(n/128);}
  out.push(n);
}
function readVarint(bytes,at){
  let n=0,scale=1;
  for(let i=0;i<5;i++){
    if(at.i>=bytes.length)throw Error("truncated");
    const b=bytes[at.i++];
    n+=(b&127)*scale;
    if(b<128)return n;
    scale*=128;
  }
  throw Error("bad number");
}
// FNV-1a catches typos and cut-off pastes. It is not a signature.
function checksum(bytes){
  let h=0x811c9dc5;
  for(const b of bytes){h^=b;h=Math.imul(h,0x01000193)>>>0;}
  return h;
}
function toBase64Url(bytes){
  let text="";
  for(const b of bytes)text+=String.fromCharCode(b);
  return btoa(text).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function fromBase64Url(clean){
  const raw=atob(clean.replace(/-/g,"+").replace(/_/g,"/"));
  return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
// Upper bounds for a valid code: MAX_RUNS runs of at most three varint bytes,
// plus the header. Inflating stops as soon as the output passes MAX_BYTES,
// so a small compressed "bomb" cannot fill the phone's memory.
const MAX_BYTES=MAX_RUNS*3+256;
const MAX_CODE_CHARS=Math.ceil(MAX_BYTES*4/3)+64;
async function pipe(bytes,stream,limit=Infinity){
  const reader=new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts=[];let total=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    total+=value.length;
    if(total>limit){await reader.cancel();throw Error("Replay is too long");}
    parts.push(value);
  }
  const out=new Uint8Array(total);let at=0;
  for(const part of parts){out.set(part,at);at+=part.length;}
  return out;
}
const canZip=typeof CompressionStream==="function"&&typeof DecompressionStream==="function";

// Codes start with "z" (deflated) or "r" (plain, for browsers without
// CompressionStream). Anything before the marker, such as a link, is ignored.
export async function encodeReplay(replay){
  const bytes=packReplay(replay);
  return canZip?"z"+toBase64Url(await pipe(bytes,new CompressionStream("deflate-raw"))):"r"+toBase64Url(bytes);
}

export async function decodeReplay(code){
  const text=String(code??"").trim();
  if(text.length>MAX_CODE_CHARS+200)throw Error("Replay is too long");
  // Trailing ")" or ">" come from Discord masked links and <url> wrappers.
  const match=/(?:^|[^A-Za-z0-9_-])?([zr])([A-Za-z0-9_-]{12,})[\s)>]*$/.exec(text);
  if(!match)throw Error("Not a replay code");
  let bytes;
  try {
    bytes=fromBase64Url(match[2]);
    if(match[1]==="z"){
      if(!canZip)throw Error("This browser cannot open compressed codes");
      bytes=await pipe(bytes,new DecompressionStream("deflate-raw"),MAX_BYTES);
    }
  } catch (error) {
    throw Error(/^(This browser|Replay is too long)/.test(error.message)?error.message:"Not a replay code");
  }
  if(bytes.length>MAX_BYTES)throw Error("Replay is too long");
  // The bare code, without any link or label around it, identifies the run.
  return {...unpackReplay(bytes),code:match[1]+match[2]};
}

function packReplay({course,reverse,car="kettu",name,bestTicks,tape}){
  const {number}=carById(car),out=[number?CAR_VERSION:VERSION,reverse?1:0,TRACKS.find(entry=>entry.id===course).number];
  if(number)out.push(number);
  const nameBytes=encoder.encode(cleanName(name).trim()||"???");
  pushVarint(out,nameBytes.length);out.push(...nameBytes);
  pushVarint(out,bestTicks);
  pushVarint(out,tape.length);
  for(const [value,count] of tape)pushVarint(out,count*9+value);
  const h=checksum(out);
  out.push(h&255,(h>>>8)&255,(h>>>16)&255,h>>>24);
  return Uint8Array.from(out);
}

function unpackReplay(bytes){
  if(bytes.length<10)throw Error("Code is too short");
  const body=bytes.subarray(0,bytes.length-4), tail=bytes.subarray(bytes.length-4);
  const h=checksum(body);
  if(tail[0]!==(h&255)||tail[1]!==((h>>>8)&255)||tail[2]!==((h>>>16)&255)||tail[3]!==(h>>>24))
    throw Error("Code is damaged or incomplete");
  const at={i:0};
  const version=body[at.i++];
  if(version!==VERSION&&version!==CAR_VERSION)throw Error("Code is from another game version");
  const flags=body[at.i++], reverse=flags===1, number=body[at.i++];
  const course=TRACKS.find(entry=>entry.number===number)?.id;
  const car=version===VERSION?"kettu":CARS.find(entry=>entry.number&&entry.number===body[at.i])?.id;
  if(version===CAR_VERSION)at.i++;
  if(flags>1||!course||!car)throw Error("Code is from another game version");
  const nameLength=readVarint(body,at);
  if(nameLength>64)throw Error("Bad name");
  const name=cleanName(decoder.decode(body.subarray(at.i,at.i+nameLength))).trim()||"???";
  at.i+=nameLength;
  const bestTicks=readVarint(body,at);
  const runs=readVarint(body,at);
  if(runs>MAX_RUNS)throw Error("Replay is too long");
  const tape=[];
  let total=0;
  for(let i=0;i<runs;i++){
    const n=readVarint(body,at), value=n%9, count=Math.floor(n/9);
    if(count<1||(value===RECOVER&&count!==1))throw Error("Bad input data");
    total+=count;
    if(total>MAX_TICKS)throw Error("Replay is too long");
    tape.push([value,count]);
  }
  if(at.i!==body.length)throw Error("Extra data in code");
  return {course,reverse,car,name,bestTicks,tape,ticks:total};
}

export function inputFor(value){
  return {left:Boolean(value&1),right:Boolean(value&2),brake:Boolean(value&4)};
}

// Steps a race along a tape. Returns an iterator so a viewer can play it at
// any speed; verifyReplay runs it to the end at once.
export function createPlayer(surface,replay){
  const race=createRace(surface,null,replay.car);
  let run=0,used=0;
  return {
    race,
    done(){return run>=replay.tape.length||race.finished;},
    step(){
      while(run<replay.tape.length){
        const [value,count]=replay.tape[run];
        if(value===RECOVER){recoverRace(surface,race);run++;continue;}
        stepRace(surface,race,inputFor(value));
        if(++used>=count){run++;used=0;}
        return true;
      }
      return false;
    }
  };
}

// Re-drives the whole tape headless (about a second on a phone) and checks
// that it really produces the claimed best lap.
export function verifyReplay(surface,replay){
  const player=createPlayer(surface,replay);
  while(!player.done())player.step();
  const best=bestLap(player.race);
  if(!best)return {ok:false,reason:"The replay never completes a lap"};
  if(player.race.laps.length>RACE_LAPS)return {ok:false,reason:"Too many laps"};
  if(best.ticks!==replay.bestTicks)return {ok:false,reason:"Lap time does not match the replay"};
  return {ok:true,ticks:best.ticks,lap:best.lap,laps:player.race.lapCounts.slice()};
}
