import {closedSpline,profile,gaussian,bump} from "./spline.mjs";
import {createGround} from "./ground.mjs";
import {HILL_OFFSETS} from "./rain.mjs";
// Bear Mire: a logging road around a bog after the snow has melted. Long mud,
// fords and washed-out gravel: whatever wades best wins.
const path=closedSpline([
  [-325,-190],[-325,-80],[-322,30],[-325,140],[-290,225],[-215,250],[-165,190],[-195,110],[-215,20],[-150,-30],[-85,20],[-90,110],[-60,200],
  [10,270],[100,295],[190,270],[215,200],[150,155],[70,160],[20,100],[45,20],[130,10],[210,60],[290,120],[345,60],[335,-40],[270,-85],[180,-80],
  [110,-120],[140,-195],[230,-200],[310,-240],[290,-315],[200,-325],[90,-300],[0,-255],[-60,-170],[-140,-130],[-190,-190],[-170,-280],[-230,-330],[-305,-290]
]);
const {lap,centerline}=path;
// Around the bog, over the wooded ridge north of it and back down to the water.
const climb=profile(lap,[[0,8],[300,8],[440,12],[600,9],[800,14],[900,18],[1000,28],[1150,42],[1300,53],[1450,55],[1600,46],[1750,40],[1900,37],
  [2050,29],[2200,19],[2300,15],[2450,14],[2600,9],[2750,6],[2900,10],[3000,13],[3120,13],[3250,9]]);
const jumps=[142];
export const bear={
  lap, finish:18, step:1.45, offsets:HILL_OFFSETS, centerline, jumps, rolling:true,
  // Ridges around the bog: [x, z, radius, metres].
  landforms:[
    [-260,90,40,16],[-20,390,95,60],[180,390,95,62],[-190,380,90,50],[330,250,85,56],[130,220,30,10],[430,130,80,46],[455,-90,85,44],[440,-300,85,34],
    [250,-20,40,12],[-440,-40,95,48],[-440,170,95,54],[-440,-260,90,34],[100,-440,90,30],[-90,-430,90,34],[-280,-440,85,28],[-250,-130,34,10]
  ],
  relief(s){
    let height=climb(s);
    for(const at of jumps)height+=1.9*gaussian(s,at,27)*bump(s,at,90);
    return {height,bank:0};
  },
  ground:createGround(lap,[[0,"gravel"],[430,"mud"],[960,"gravel"],[1400,"mud"],[1840,"gravel"],[2120,"mud"],[2560,"gravel"]],[
    ["water",520,-3.8,13,4.2],["water",735,3.8,14,4.2],["water",850,-3.6,14,4.4],["water",1120,4.0,11,3.6],["water",1500,3.8,13,4.2],["water",1690,-3.8,14,4.2],
    ["water",1980,4.0,11,3.6],["water",2270,3.6,14,4.4],["water",2420,-3.8,13,4.2],["water",2700,4.0,12,3.8],["water",2990,-3.8,14,4.2],["water",3230,3.9,12,3.8]
  ],5)
};
