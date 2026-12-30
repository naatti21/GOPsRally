import {circuit} from "./circuit.mjs";
import {rain} from "./rain.mjs";
import {frost} from "./frost.mjs";
import {salmon} from "./salmon.mjs";
import {lynx} from "./lynx.mjs";
import {bear} from "./bear.mjs";
import {shaped} from "./widths.mjs";
// The width of each part of a course and how its bends lean, see widths.mjs.
const ridgeRoad=shaped(circuit,{seed:3,lean:.16,
  base:[[0,11.2],[200,10.6],[340,9.1],[560,9.6],[650,8.2],[900,8.1],[960,8.8],[1180,9],[1260,10.2],[1460,10.1],[1580,8.3],[1790,8.3],[1880,10.7],[2110,10.9]],adverse:[[825,45]]});
const rainRoad=shaped(rain,{seed:11,lean:.16,
  base:[[0,10.2],[200,9.8],[440,9.1],[590,8.8],[640,7.9],[1000,7.9],[1240,8.5],[1320,10.6],[1470,10.7],[1640,9.9],[1720,8.7],[2060,9.3],[2300,8.2],[2440,9.9],[2660,9.8],[2730,8.2],[2880,8.8],[2960,10.4],[3090,10.2],[3180,8.3],[3300,9.4]],
  hold:[[268,352,8],[1440,1593,9.6]],adverse:[[2330,45]]});
const frostRoad=shaped(frost,{seed:23,lean:.13,
  base:[[0,10.2],[220,9.8],[330,8.5],[560,8.5],[640,7.8],[880,7.9],[980,9.8],[1300,9.3],[1550,9.6],[1700,8],[1950,8.3],[2080,11.7],[2140,12.8],[2270,12.8],[2340,10.1],[2460,8.2],[2760,8],[2900,8.6],[3060,10.1]],
  hold:[[1148,1238,8]],adverse:[[1705,50]]});
const salmonRoad=shaped(salmon,{seed:37,lean:.15,
  base:[[0,10.2],[230,9.9],[290,8.6],[620,8.5],[720,9.9],[860,8.3],[1000,8.6],[1050,10.2],[1170,9.8],[1400,9.4],[1460,8.2],[1980,8.2],[2120,10.1],[2220,11],[2360,10.1],[2440,8.2],[2650,8.2],[2860,9.8]],
  hold:[[2716,2796,9.5]],adverse:[[2532,40]]});
const lynxRoad=shaped(lynx,{seed:41,lean:.12,base:[[0,10],[400,8.4],[1200,8],[1700,9.4],[2300,8.2],[3000,9]],
  // Between two farmyards the lane squeezes through.
  hold:[[1112,1130,7.3]],adverse:[[1000,45]]});
const bearRoad=shaped(bear,{seed:53,lean:.12,base:[[0,10.2],[420,9.4],[1000,8.6],[1600,9.6],[2100,8.4],[2800,10]],adverse:[[1650,45]]});
// The number goes into replay codes: never reuse or reorder one.
export const TRACKS=[
  {number:0,id:"ridge",name:"Gravel Ridge",words:["Gravel","Ridge"],short:"Gravel",about:"Gravel, two jumps and a hairpin",track:ridgeRoad},
  {number:1,id:"rain",name:"Rainy Hollow",words:["Rainy","Hollow"],short:"Mixed · wet",about:"Hairpins, a viaduct, mud and puddles",track:rainRoad},
  {number:2,id:"frost",name:"Frost Lake",words:["Frost","Lake"],short:"Snow · ice",about:"Forest climb, open fell and lake ice",track:frostRoad},
  {number:3,id:"salmon",name:"Salmonsnake Tail",words:["Salmonsnake","Tail"],short:"Coast · hills",about:"Mountain climb, a snake of hairpins and the sea",track:salmonRoad},
  {number:4,id:"lynx",name:"Lynx Lanes",words:["Lynx","Lanes"],short:"Tight · asphalt",about:"Village lanes, one bend after another. Suits ILVES",track:lynxRoad},
  {number:5,id:"bear",name:"Bear Mire",words:["Bear","Mire"],short:"Deep mud",about:"Long mud and fords around a bog. Suits KARHU",track:bearRoad}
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
    relief(s){const {height,bank,crown}=track.relief(back(s));return {height,bank:-bank,crown};},
    width(s){const {left,right}=track.width(back(s));return {left:right,right:left};},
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
