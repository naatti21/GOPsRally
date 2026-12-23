import {closedSpline,gaussian,bump} from "./spline.mjs";
import {createGround} from "./ground.mjs";
import {OFFSETS} from "./circuit.mjs";
// Rainy Hollow: a mixed course just after the rain. Asphalt along the south
// and through the village, gravel in the woods, mud at the bottom of the
// hollow, and puddles that leave a dry line for those who look for it.
const path=closedSpline([
  [-90,-300],[40,-310],[180,-300],[285,-240],[290,-120],[190,-60],[170,40],[270,110],
  [290,220],[200,300],[80,270],[50,150],[20,40],[-70,20],[-100,120],[-70,230],
  [-160,300],[-265,240],[-280,110],[-220,0],[-280,-110],[-250,-240]
]);
const {lap,centerline}=path;
const crest=1540, kicker=2085, hill=760, hollow=1395;
export const rain={
  lap, finish:18, step:1.45, offsets:OFFSETS, centerline, jumps:[crest,kicker],
  relief(s){
    const height=4.9*gaussian(s,crest,33)*bump(s,crest,115)+2.9*gaussian(s,kicker,27)*bump(s,kicker,95)
      +7*gaussian(s,hill,95)*bump(s,hill,235);
    // The big south-east bend leans inwards, as a fast road does.
    const lean=bump(s,330,130);
    return {height:height+1.7*lean,bank:.12*lean};
  },
  ground:createGround(lap,[[0,"asphalt"],[600,"gravel"],[960,"asphalt"],[1225,"mud"],[1470,"gravel"],[2165,"asphalt"]],[
    ["water",205,-4.4,11,3.4],["water",470,4.6,10,3.2],
    ["water",655,-3.9,10,3.6],["water",850,4.2,11,3.6],
    ["water",1105,-4.6,10,3.2],
    ["water",1290,3.4,12,4.2],["water",1345,-4.4,11,3.8],["water",1440,2.6,12,4.0],
    ["water",1680,4.4,10,3.6],["water",1905,-3.8,12,3.9],["water",1990,4.6,9,3.2],
    ["water",2290,4.4,11,3.2]
  ],3)
};
