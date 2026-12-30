import {cornerPath} from "./corners.mjs";
import {profile,gaussian,bump} from "./spline.mjs";
import {createGround} from "./ground.mjs";
import {HILL_OFFSETS} from "./rain.mjs";
// Bear Mire: a timber road that was never meant for racing. A log causeway over
// the bog, three fords right across the road, a muddy ridge and a sawmill.
const path=cornerPath([
  [-326,-225,0],[-335,185,60],[-265,304,42],[-152,290,28],[-128,182,24],[-216,92,32],[-205,-16,55],[-112,-72,45],[92,-70,38],[158,-10,45],
  [136,92,36],[18,128,26],[-32,222,34],[38,312,36],[170,300,80],[232,214,34],[342,226,30],[348,110,60],[258,58,22],[270,-62,40],[348,-132,38],
  [322,-252,45],[205,-212,22],[112,-296,28],[-42,-226,60],[-96,-316,28],[-205,-312,30],[-228,-205,26],[-292,-318,30],[-328,-292,26]
]);
const {lap,centerline}=path;
// Past the lake, over the log causeway, up the ridge and down across the river.
const climb=profile(lap,[[0,7],[300,9],[410,14],[543,24],[624,28],[693,22],[756,23],[878,14],[982,9],[1089,7],[1291,7],[1377,12],[1476,20],[1595,33],[1697,43],[1805,53],[1933,56],
  [2035,49],[2134,43],[2238,30],[2336,20],[2392,15.5],[2453,19],[2555,27],[2661,20],[2769,11],[2826,7.5],[2889,11],[3045,17],[3139,11],[3242,12],[3318,8]],26);
const jumps=[172];
// Fords: the river runs right across the road and there is no dry line past it.
// The road dips to the bed; the river itself is a lake in themes.mjs, about a third of a metre
// over the lowest point: deep enough to throw water and slow a car, too shallow to float it.
const FORDS=[693,2392,2828], DIP=1.45, BANK=27;
const stretches=[[0,"gravel"],[455,"mud"],[960,"gravel"],[1390,"mud"],[1890,"gravel"],[2200,"mud"],[2700,"gravel"],[2850,"mud"],[3160,"gravel"]];
const kindAt=s=>stretches.findLast(([from])=>s>=from)[1];
export const bear={
  lap, finish:18, step:1.45, offsets:HILL_OFFSETS, centerline, jumps, rolling:true, fords:FORDS, dress:[2,1096,1284],
  // Ridges around the bog: [x, z, radius, metres].
  landforms:[
    [-20,410,95,60],[180,410,95,62],[-200,440,85,50],[350,320,80,52],[60,215,34,14],[440,20,85,46],[455,-160,85,40],[430,-320,85,34],
    [195,40,34,14],[-440,60,95,50],[-478,262,72,50],[-440,-170,90,30],[130,-430,90,26],[-60,-430,90,30],[-240,-440,85,26],[-250,-60,30,8]
  ],
  relief(s){
    let height=climb(s);
    for(const at of jumps)height+=1.7*gaussian(s,at,27)*bump(s,at,90);
    for(const at of FORDS)height-=DIP*gaussian(s,at,BANK)*bump(s,at,75);
    return {height,bank:0};
  },
  ground:createGround(lap,[...stretches,...FORDS.flatMap(at=>[[at-10,"water"],[at+11,kindAt(at+11)]])].sort((a,b)=>a[0]-b[0]),[
    ["water",505,-3.8,12,4],["water",850,3.8,13,4.2],["water",1540,-3.8,12,4],["water",1760,3.8,13,4.2],
    ["water",2005,3.8,11,3.6],["water",2290,-3.8,12,4.2],["water",2610,3.8,13,4.2],["water",2950,-3.8,13,4.2],["water",3190,3.8,11,3.6],
    // Bog on the inside of the muddy bends: only KARHU can cut across it, the others go round.
    ["bog",540,8.2,17,3.6],["bog",753,7.4,17,3.4],["bog",1473,-7.4,17,3.4],["bog",1694,7.4,18,3.6],["bog",1802,8.0,17,3.6],
    ["bog",2333,-7.4,14,3.4],["bog",2552,8.2,16,3.6],["bog",2658,7.8,20,3.6],["bog",3044,-8.2,20,3.8],["bog",3135,7.4,14,3.4]
  ],5)
};
