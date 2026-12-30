import {closedSpline,profile,gaussian,bump} from "./spline.mjs";
import {createGround} from "./ground.mjs";
// Rainy Hollow: one road up a wooded hill and down again, just after the rain.
// Village asphalt, a pond bridge, hairpins that climb the hillside, a viaduct
// over the way back, a fast ridge, and a plunge under the viaduct to the mud.
export const HILL_OFFSETS=[-27,-23,-19,-15,-12,-9.5,-3.6,0,3.6,9.5,12,15,19,23,27];
const path=closedSpline([
  [-190,-318],[-70,-322],[60,-318],[190,-322],[310,-300],[345,-190],[270,-150],[150,-165],[62,-124],[104,-52],
  [230,-72],[335,-70],[350,30],[260,45],[150,15],[40,30],[-80,25],[-200,0],[-310,40],[-330,160],[-250,235],[-240,320],
  [-120,330],[-60,240],[40,300],[140,250],[110,150],[10,110],[-20,20],[-10,-80],[-70,-190],[-170,-120],[-280,-130],[-335,-220],[-300,-310]
]);
const {lap,centerline}=path;
const climb=profile(lap,[[0,3],[180,3],[270,7],[350,7],[440,3],[560,5],[700,14],[800,17],[900,21],[1010,31],[1120,33],[1230,38],[1330,46],
  [1440,44],[1640,44],[1760,52],[1880,50],[2010,60],[2120,61],[2230,52],[2320,55],[2440,45],[2560,43],[2690,33],[2800,32],[2900,20],
  [3000,9],[3080,8],[3170,13],[3260,7],[3370,6]]);
// Both jumps stand on long straights with room to land and brake, either way.
const jumps=[130,1420];
const lean=[[560,90,.10],[850,75,.09],[1215,95,.10],[1960,120,.09],[2640,110,-.08],[2985,80,-.10],[3390,90,.08]];
export const rain={
  lap, finish:18, step:1.45, offsets:HILL_OFFSETS, centerline, jumps, rolling:true,
  // The upper road crosses the lower one at 1547 and 2773 metres; the first bridge spans a pond.
  bridges:[[272,348],[1505,1589]], unders:[2773,690],
  // Hills and hollows of the country around the road: [x, z, radius, metres].
  landforms:[
    [-185,-235,62,30],[45,-238,58,30],[-195,-62,66,44],[-185,140,80,62],[205,178,78,54],[290,132,66,44],[25,140,46,-16],[-95,120,50,-20],
    [-440,40,95,70],[-440,250,110,60],[-160,430,100,62],[40,430,95,66],[200,380,95,60],[380,260,90,58],[455,-20,90,64],[440,-220,85,48],
    [330,-420,80,34],[-20,-455,80,42],[-240,-440,90,46],[-450,-220,95,56],[230,-15,30,-12]
  ],
  relief(s){
    let height=climb(s),bank=0;
    for(const at of jumps)height+=1.65*gaussian(s,at,25)*bump(s,at,85);
    for(const [at,reach,tilt] of lean)bank+=tilt*bump(s,at,reach);
    return {height,bank};
  },
  ground:createGround(lap,[[0,"asphalt"],[600,"gravel"],[1290,"asphalt"],[1650,"gravel"],[2420,"asphalt"],[2700,"gravel"],[2900,"mud"],[3120,"gravel"],[3300,"asphalt"]],[
    ["water",200,-4.4,11,3.4],["water",455,4.4,11,3.4],
    ["water",690,-3.9,10,3.6],["water",960,4.2,11,3.6],["water",1105,-4.4,10,3.2],
    ["water",1690,4.4,10,3.2],["water",1870,-3.9,11,3.7],["water",2200,4.0,11,3.6],["water",2560,-4.4,11,3.2],
    ["water",2940,3.6,12,4.2],["water",3010,-4.2,12,4.0],["water",3085,3.0,12,4.0],["water",3400,-4.4,11,3.2]
  ],3)
};
