import {circuit} from "./circuit.mjs";
import {rain} from "./rain.mjs";
import {frost} from "./frost.mjs";
import {salmon} from "./salmon.mjs";
// The number goes into replay codes: never reuse or reorder one.
export const TRACKS=[
  {number:0,id:"ridge",name:"Gravel Ridge",words:["Gravel","Ridge"],short:"Gravel",about:"Gravel, two jumps and a hairpin",track:circuit},
  {number:1,id:"rain",name:"Rainy Hollow",words:["Rainy","Hollow"],short:"Mixed · wet",about:"Hairpins, a viaduct, mud and puddles",track:rain},
  {number:2,id:"frost",name:"Frost Lake",words:["Frost","Lake"],short:"Snow · ice",about:"Forest climb, open fell and lake ice",track:frost},
  {number:3,id:"salmon",name:"Salmonsnake Tail",words:["Salmonsnake","Tail"],short:"Coast · hills",about:"Mountain climb, a snake of hairpins and the sea",track:salmon}
];
export const trackById=id=>TRACKS.find(entry=>entry.id===id)??TRACKS[0];

// The same road driven the other way. s runs from the line in the direction of
// travel, so everything measured along or across the lap is mirrored.
function reversed(track){
  const {lap}=track, back=s=>(lap-s+lap)%lap;
  return {...track,reverse:true,
    finish:lap-track.finish, jumps:track.jumps.map(back), unders:track.unders?.map(back),
    bridges:track.bridges?.map(([from,to])=>[lap-to,lap-from]), roof:track.roof&&[lap-track.roof[1],lap-track.roof[0]],
    centerline(s){
      const p=track.centerline(back(s)), theta=p.theta+Math.PI;
      return {...p,theta:Math.atan2(Math.sin(theta),Math.cos(theta)),curve:-p.curve};
    },
    relief(s){const {height,bank}=track.relief(back(s));return {height,bank:-bank};},
    ground:track.ground&&{
      kindAt:s=>track.ground.kindAt(back(s)),
      patchAt:(s,lateral,kind)=>track.ground.patchAt(back(s),-lateral,kind),
      groundAt:(s,lateral)=>track.ground.groundAt(back(s),-lateral)
    }
  };
}
const flipped=new Map();
export function courseTrack(id,reverse=false){
  const {track}=trackById(id);
  if(!reverse)return track;
  if(!flipped.has(track))flipped.set(track,reversed(track));
  return flipped.get(track);
}
