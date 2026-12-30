import {profile} from "./spline.mjs";
import {cornerPath} from "./corners.mjs";
import {createGround} from "./ground.mjs";
import {HILL_OFFSETS} from "./rain.mjs";
// Lynx Lanes: farm roads with square corners between the fields, a narrow pass
// up to a hill village and a forest road down. Brakes and a sharp nose count
// for more than power; the corners are too square to be driven straight.
const path=cornerPath([
  [-215,-312,0],[-72,-312,24],[-46,-258,22],[84,-262,22],[96,-204,19],[195,-218,60],[262,-178,70],[332,-182,26],[330,-70,90],[346,-10,60],[328,68,24],[236,74,20],[226,-4,22],[128,-14,45],
  [62,-92,40],[-30,-122,60],[-122,-112,19],[-20,0,70],[24,52,45],[138,88,28],[146,190,20],[252,200,22],[268,298,26],[122,304,24],[62,212,20],
  [-34,204,22],[-52,292,24],[-165,300,34],[-190,190,60],[-108,104,22],[-152,26,20],[-262,48,26],[-296,-62,80],[-232,-152,24],[-318,-214,30],[-305,-312,36]
]);
const {lap,centerline}=path;
// Level fields first, then the pass up to the hill village and a wooded way down.
const climb=profile(lap,[[0,8],[180,9],[300,12],[420,10],[550,15],[630,14],[770,20],[890,22],[1000,17],[1120,12],[1230,13],[1364,9],[1470,14],[1565,22],[1681,33],[1777,42],
  [1876,52],[1964,59],[2100,63],[2206,58],[2296,54],[2379,47],[2482,46],[2586,36],[2699,25],[2783,22],[2887,15],[2994,16],[3095,9],[3191,10],[3282,7]],26);
export const lynx={
  // No jumps: the corners follow each other too closely to land anywhere.
  lap, finish:18, step:1.45, offsets:HILL_OFFSETS, centerline, jumps:[], rolling:true, dress:[1,1786,2116],
  // Hills and hollows of the country around the road: [x, z, radius, metres].
  landforms:[
    [200,255,30,6],[215,400,85,46],[55,460,85,56],[-130,430,90,58],[-310,330,90,60],[-430,140,95,60],[-440,-60,90,36],[390,250,80,58],[440,60,85,30],
    [450,-160,90,22],[330,-420,95,18],[60,-440,95,14],[-200,-440,95,16],[-40,120,34,12],[-180,-80,34,8]
  ],
  relief(s){return {height:climb(s),bank:0};},
  ground:createGround(lap,[[0,"asphalt"],[550,"gravel"],[1755,"asphalt"],[2120,"gravel"],[2840,"asphalt"]],[
    // Mud and stones that the cars before have dragged out of the cut corners.
    ["mud",392,3.9,13,3.8],["mud",645,3.8,14,3.8],["mud",1402,-3.8,12,3.8],["mud",1710,3.8,13,3.8],["gravel",1895,-3.8,12,3.8],
    ["mud",2725,3.8,13,3.8],["gravel",2910,-3.8,13,3.8],["mud",3120,3.9,13,3.8]
  ],5)
};
