import {circuit} from "./circuit.mjs";
import {rain} from "./rain.mjs";
import {frost} from "./frost.mjs";
import {salmon} from "./salmon.mjs";
import {lynx} from "./lynx.mjs";
import {bear} from "./bear.mjs";
import {shaped} from "./widths.mjs";
// The width of each part of a course and how its bends lean, see widths.mjs.
const ridgeRoad=shaped(circuit,{seed:3,
  base:[[0,11.2],[200,10.6],[340,9.1],[560,9.6],[650,8.2],[900,8.1],[960,8.8],[1180,9],[1260,10.2],[1460,10.1],[1580,8.3],[1790,8.3],[1880,10.7],[2110,10.9]],camber:[[509,.12,110],[643,.02,60],[732,.05,60],[824,-.02,55],[1048,.03,170],[1364,.01,100],[1707,.07,120],[1929,.02,70],[2136,.09,85]]});
const rainRoad=shaped(rain,{seed:11,
  base:[[0,10.2],[200,9.8],[440,9.1],[590,8.8],[640,7.9],[1000,7.9],[1240,8.5],[1320,10.6],[1470,10.7],[1640,9.9],[1720,8.7],[2060,9.3],[2300,8.2],[2440,9.9],[2660,9.8],[2730,8.2],[2880,8.8],[2960,10.4],[3090,10.2],[3180,8.3],[3300,9.4]],
  hold:[[268,352,8],[1440,1593,9.6]],camber:[[557,.06,130],[870,.01,110],[1178,.03,120],[1885,.05,130],[2184,.10,105],[2330,-.02,45],[2517,.03,130],[2729,.06,70],[2979,0,85],[3255,.07,180]]});
const frostRoad=shaped(frost,{seed:23,
  base:[[0,10.2],[220,9.8],[330,8.5],[560,8.5],[640,7.8],[880,7.9],[980,9.8],[1300,9.3],[1550,9.6],[1700,8],[1950,8.3],[2080,11.7],[2140,12.8],[2270,12.8],[2340,10.1],[2460,8.2],[2760,8],[2900,8.6],[3060,10.1]],
  hold:[[1148,1238,8]],camber:[[14,.02,50],[304,.05,50],[442,.08,100],[673,.01,70],[940,.06,110],[1398,.11,190],[1711,-.02,80],[1942,.03,75],[2310,0,60],[2485,.04,125],[2861,.02,140]]});
const salmonRoad=shaped(salmon,{seed:37,
  base:[[0,10.2],[230,9.9],[290,8.6],[620,8.5],[720,9.9],[860,8.3],[1000,8.6],[1050,10.2],[1170,9.8],[1400,9.4],[1460,8.2],[1980,8.2],[2120,10.1],[2220,11],[2360,10.1],[2440,8.2],[2650,8.2],[2860,9.8]],
  hold:[[2716,2796,9.5]],camber:[[363,.04,80],[591,.03,75],[899,.02,130],[1243,.05,105],[1582,0,95],[1816,.03,115],[2192,.10,160],[2449,.03,42],[2533,-.02,50],[2618,.03,42],[2894,.07,80]]});
const lynxRoad=shaped(lynx,{seed:41,
  // Farm lanes squeeze between the yards; the village street and the pass are wider.
  base:[[0,11.4],[200,10.8],[330,8.4],[510,8],[890,8],[1100,8.6],[1270,9.5],[1440,8.4],[1770,8.6],[1980,10.4],[2110,9],[2310,8],[2640,8.2],[2820,8],[3040,9],[3240,10.6]],
  camber:[[141,.02,45],[196,0,40],[318,.03,45],[372,-.02,40],[466,.04,50],[541,.05,45],[604,.02,50],[708,.03,45],[769,.06,45],[846,-.02,45],[929,.01,45],[1000,0,45],[1094,.05,50],[1193,.03,50],[1364,.08,55],
    [1565,.04,50],[1681,.02,50],[1777,0,45],[1876,.03,45],[1964,.06,55],[2100,.02,45],[2206,.05,45],[2296,-.02,40],[2379,.01,45],[2482,.09,60],[2586,.03,50],[2699,0,45],[2783,.04,45],[2887,.02,50],[2994,.07,65],[3095,.01,45],[3191,.04,45],[3282,.02,50]]});
const bearRoad=shaped(bear,{seed:53,
  // The causeway over the bog is only as wide as the logs it lies on.
  base:[[0,11],[430,10],[620,8.8],[1000,8.6],[1110,7.2],[1280,7.2],[1400,8.8],[1700,8.2],[1950,10.6],[2150,9.4],[2340,8.2],[2560,8.8],[2800,8],[3000,9.6],[3200,8.6],[3380,10]],
  camber:[[410,.06,60],[543,.02,65],[650,.05,55],[756,.01,55],[878,.04,55],[982,.08,65],[1089,0,45],[1291,.02,50],[1377,.05,55],[1476,.03,50],[1595,-.02,45],[1697,.02,55],
    [1805,.09,60],[1933,.05,70],[2035,.01,55],[2134,.06,60],[2238,.03,65],[2336,0,45],[2453,.04,50],[2555,.07,55],[2661,.02,70],[2769,-.02,45],[2889,.03,50],[3045,.08,80],[3139,.01,45],[3242,.04,50],[3318,0,45],[3400,.03,50]]});
// The number goes into replay codes: never reuse or reorder one.
export const TRACKS=[
  {number:0,id:"ridge",name:"Gravel Ridge",words:["Gravel","Ridge"],short:"Gravel",about:"Gravel, two jumps and a hairpin",track:ridgeRoad},
  {number:1,id:"rain",name:"Rainy Hollow",words:["Rainy","Hollow"],short:"Mixed · wet",about:"Hairpins, a viaduct, mud and puddles",track:rainRoad},
  {number:2,id:"frost",name:"Frost Lake",words:["Frost","Lake"],short:"Snow · ice",about:"Forest climb, open fell and lake ice",track:frostRoad},
  {number:3,id:"salmon",name:"Salmonsnake Tail",words:["Salmonsnake","Tail"],short:"Coast · hills",about:"Mountain climb, a snake of hairpins and the sea",track:salmonRoad},
  {number:4,id:"lynx",name:"Lynx Lanes",words:["Lynx","Lanes"],short:"Tight · mixed",about:"Farm lanes, square corners and a cobbled hill village. Suits ILVES",track:lynxRoad},
  {number:5,id:"bear",name:"Bear Mire",words:["Bear","Mire"],short:"Deep mud",about:"A timber road over a log causeway, through mud and three fords. Suits KARHU",track:bearRoad}
];
export const trackById=id=>TRACKS.find(entry=>entry.id===id)??TRACKS[0];

// The same road driven the other way. s runs from the line in the direction of
// travel, so everything measured along or across the lap is mirrored.
function reversed(track){
  const {lap}=track, back=s=>(lap-s+lap)%lap;
  return {...track,reverse:true,
    finish:lap-track.finish, jumps:track.jumps.map(back), unders:track.unders?.map(back),
    fords:track.fords?.map(back), dress:track.dress&&[track.dress[0],lap-track.dress[2],lap-track.dress[1]],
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
