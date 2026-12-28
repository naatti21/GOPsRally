import {closedSpline,profile,gaussian,bump} from "./spline.mjs";
import {createGround} from "./ground.mjs";
import {HILL_OFFSETS} from "./rain.mjs";
// Salmonsnake Tail: from the seaside straight up the mountain, down through a snake of hairpins,
// and back along the water past a harbour and through a rock gallery.
const path=closedSpline([
  [-318,-205],[-282,-130],[-250,-50],[-232,35],[-258,105],[-240,180],[-175,225],[-125,290],[-45,322],[45,308],[125,330],[205,300],
  [215,230],[145,208],[55,224],[-40,205],[-85,155],[-40,108],[50,122],[140,102],[215,85],[222,22],[150,2],[70,12],[8,-25],[35,-85],
  [115,-98],[200,-80],[285,-92],[325,-150],[315,-235],[245,-272],[165,-264],[105,-268],[62,-226],[8,-224],[-32,-266],[-110,-270],
  [-190,-262],[-275,-278],[-325,-262]
]);
const {lap,centerline}=path;
const climb=profile(lap,[[0,4],[210,4],[300,10],[400,19],[480,22],[600,35],[700,41],[800,43],[920,51],[1010,54],[1090,55],[1160,51],[1300,40],
  [1400,38],[1500,31],[1600,25],[1700,24],[1790,18],[1900,12],[2000,12],[2120,6],[2230,3.5],[2450,3.5],[2540,5],[2640,3.5],[2900,3.5]]);
// One crest, on the fast stretch along the mountain, with room to land and brake either way.
const jumps=[715];
const lean=[[350,120,.07],[600,110,.09],[925,80,.09],[1245,80,-.09],[1590,80,.09],[1805,80,-.09],[2200,140,.08],[2890,70,.07]];
export const salmon={
  lap, finish:18, step:1.45, offsets:HILL_OFFSETS, centerline, jumps, rolling:true,
  // A rock gallery stands over the road from 2728 to 2784 metres.
  roof:[2728,2784], unders:[2735,2777],
  // The mountains behind the coast: [x, z, radius, metres].
  landforms:[
    [-140,60,74,78],[-165,-70,58,50],[-60,-120,48,26],[70,262,30,16],[95,165,26,12],[90,55,26,12],
    [-420,120,80,58],[-400,280,95,80],[-270,360,80,74],[-140,430,85,86],[30,430,90,92],[200,410,90,84],[340,320,90,86],[350,180,80,74],
    [360,40,75,60],[440,-60,70,44],[430,-200,50,24]
  ],
  relief(s){
    let height=climb(s),bank=0;
    for(const at of jumps)height+=2.1*gaussian(s,at,27)*bump(s,at,90);
    for(const [at,reach,tilt] of lean)bank+=tilt*bump(s,at,reach);
    return {height,bank};
  },
  ground:createGround(lap,[[0,"asphalt"],[255,"gravel"],[1010,"asphalt"],[1420,"gravel"],[2130,"asphalt"]],[
    // Dust and stones swept over the coast road, and a damp gallery floor.
    ["gravel",150,-4.2,13,3.4],["gravel",1120,4.2,13,3.4],["gravel",1345,-4.2,13,3.4],["gravel",2300,4.2,13,3.4],["gravel",2690,-4.2,13,3.4],
    ["mud",560,-4.2,12,3.4],["mud",1690,4.2,12,3.4],["water",2500,4.3,10,3.2],["water",2752,-4.3,11,3.3]
  ],17)
};
