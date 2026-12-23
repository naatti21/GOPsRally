import {closedSpline,gaussian,bump} from "./spline.mjs";
// Gravel Ridge, unchanged from 0.7: the west straight carries the crest, the
// north side a chicane, the inner bend a tight hairpin and the south straight
// a kicker. The test compares it with v07/circuit.mjs number for number.
const path=closedSpline([
  [-260,-225],[-260,-105],[-260,30],[-260,175],[-226,263],
  [-152,302],[-72,228],[10,305],[95,225],[175,295],[262,245],[292,145],
  [240,50],[95,45],[55,-50],[160,-120],[246,-249],
  [152,-320],[57,-292],[-20,-222],[-120,-288],[-224,-305]
]);
const {lap,centerline}=path;
const crest=path.at(2)-35, bankCenter=path.at(5)-29, hillCenter=path.at(16);
// A second, shorter kicker on the south straight before the last corner.
const crest2=lap-205;
// Terrain ribbon widths, shared by every course.
export const OFFSETS=[-42,-31,-22,-16,-12,-9.5,-3.6,0,3.6,9.5,12,16,22,31,42];

export const circuit = {
  lap, finish:18, crest, crest2, bankCenter, jumps:[crest,crest2], step:1.45,
  offsets:OFFSETS, centerline,
  relief(s) {
    const bankWeight=bump(s,bankCenter,120);
    const crestHeight=5.8*gaussian(s,crest,35)*bump(s,crest,120);
    const kicker=4.4*gaussian(s,crest2,27)*bump(s,crest2,95);
    const hill=8*gaussian(s,hillCenter,93)*bump(s,hillCenter,230);
    return {height:crestHeight+kicker+hill+2.5*bankWeight,bank:-.17*bankWeight};
  }
};
