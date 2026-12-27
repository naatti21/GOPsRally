import data from "./ouninpohja.mjs";
import {unpackStage} from "./stage.mjs";
// The stage is driven on a road wider than the real one. The landscape code
// measures from the edge of a road with this half width.
export const DRAWN_HALF=9.5;
const VERGE=2.5, OFFSETS=[12,16,22,31,42];
// Unpacked once, when the page loads.
export const unpack={ms:0};
const began=performance.now(), stage=unpackStage(data);
const half=stage.width/2, side=[3.6,half,half+VERGE,...OFFSETS];
const ouninpohja={...stage,open:true,step:1.45,half,verge:VERGE,offsets:[...side.map(n=>-n).reverse(),0,...side]};
unpack.ms=performance.now()-began;

// The number goes into replay codes: never reuse or reorder one.
export const TRACKS=[
  {number:0,id:"ouninpohja",name:"Ouninpohja",words:["Ounin","pohja"],about:"A real gravel road in Jämsä, from A to B",track:ouninpohja}
];
export const trackById=id=>TRACKS.find(entry=>entry.id===id)??TRACKS[0];

// The same road driven the other way. s runs in the direction of travel, so
// everything measured along or across the road is mirrored.
function reversed(track){
  const {lap}=track, back=s=>lap-s;
  return {...track,reverse:true,
    start:back(track.finish), finish:back(track.start), jumps:track.jumps.map(back),
    centerline(s){
      const p=track.centerline(back(s)), theta=p.theta+Math.PI;
      return {...p,theta:Math.atan2(Math.sin(theta),Math.cos(theta)),curve:-p.curve};
    },
    relief(s){const {height,bank}=track.relief(back(s));return {height,bank:-bank};}
  };
}
const flipped=new Map();
export function courseTrack(id,reverse=false){
  const {track}=trackById(id);
  if(!reverse)return track;
  if(!flipped.has(track))flipped.set(track,reversed(track));
  return flipped.get(track);
}
