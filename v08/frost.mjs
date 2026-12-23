import {closedSpline,gaussian,bump} from "./spline.mjs";
import {createGround} from "./ground.mjs";
import {OFFSETS} from "./circuit.mjs";
// Frost Lake: packed snow between snow banks. The road crosses a frozen bay
// on bare ice, and shaded bends hide icy patches with a snowy line past them.
const path=closedSpline([
  [-280,-60],[-290,70],[-250,200],[-140,290],[0,300],[80,215],[180,205],[285,285],
  [345,175],[250,70],[90,80],[-20,130],[-115,75],[-90,-35],[30,-60],[170,-50],
  [280,-110],[270,-240],[150,-300],[30,-220],[-90,-190],[-160,-290],[-260,-220]
]);
const {lap,centerline}=path;
const crest=1665, kicker=100, hill=2240;
export const frost={
  lap, finish:18, step:1.45, offsets:OFFSETS, centerline, jumps:[kicker,crest], snowBanks:true,
  relief(s){
    const height=4.6*gaussian(s,crest,34)*bump(s,crest,115)+3.4*gaussian(s,kicker,28)*bump(s,kicker,95)
      +7*gaussian(s,hill,95)*bump(s,hill,235);
    const lean=bump(s,400,130);
    return {height:height+1.6*lean,bank:.11*lean};
  },
  ground:createGround(lap,[[0,"snow"],[1115,"ice"],[1215,"snow"]],[
    ["ice",300,-3.6,17,4.4],["ice",560,3.8,15,4.4],["ice",690,-4.0,13,4.0],
    ["ice",930,4.2,14,4.2],["ice",1400,-3.8,15,4.4],["ice",1500,4.2,13,3.8],
    ["ice",1850,3.8,16,4.4],["ice",2050,-4.0,14,4.2],["ice",2330,3.6,15,4.4],["ice",2500,-4.0,14,4.0]
  ],11)
};
