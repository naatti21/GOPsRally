import {closedSpline,profile,gaussian,bump} from "./spline.mjs";
import {createGround} from "./ground.mjs";
import {HILL_OFFSETS} from "./rain.mjs";
// Frost Lake: up through the snowy forest to an open fell, then a corkscrew that dives under its own bridge, and a long run over the
// frozen lake. Snow banks line the road; icy patches leave a snowy way past.
const path=closedSpline([
  [-320,-120],[-325,0],[-320,120],[-260,190],[-290,290],[-190,335],[-110,250],[-20,190],[30,280],[130,330],[240,310],
  [250,200],[250,90],[245,-10],[160,-55],[90,10],[130,95],[250,85],[345,50],[340,-80],[290,-190],[170,-215],[40,-215],
  [-90,-220],[-130,-310],[-230,-320],[-250,-230],[-180,-130],[-90,-60],[-120,50],[-205,40],[-215,-60],[-250,-140]
]);
const {lap,centerline}=path;
const climb=profile(lap,[[0,6],[90,7],[210,5],[330,12],[430,14],[560,24],[660,23],[760,34],[860,37],[960,47],[1060,49],[1150,46],[1240,46],
  [1340,42],[1450,37],[1560,33],[1650,32],[1750,24],[1850,20],[1950,8],[2060,1],[2330,1],[2420,5],[2520,4],[2640,13],[2740,15],[2840,23],[2920,24],[3020,13],[3110,8]]);
// One jump, on the start straight, with room to land and brake either way.
const jumps=[142];
const lean=[[440,110,.09],[690,90,-.08],[960,100,.09],[1430,150,.11],[1790,90,.08],[2480,90,.09],[2870,110,-.09],[3110,70,.08]];
export const frost={
  lap, finish:18, step:1.45, offsets:HILL_OFFSETS, centerline, jumps, rolling:true, snowBanks:true,
  // The corkscrew crosses itself at 1192 and 1624 metres; a railway goes over at 2590.
  bridges:[[1152,1234]], unders:[330,1624,2590],
  // Fells and hollows around the road: [x, z, radius, metres].
  landforms:[
    [-190,190,66,46],[62,130,74,66],[10,20,82,60],[20,-95,56,36],[-190,-265,40,16],[172,32,30,-9],[330,180,72,58],[-100,-150,36,22],
    [-450,-40,95,72],[-440,190,100,66],[-370,400,95,60],[-90,430,95,64],[90,440,90,70],[290,430,95,72],[460,20,85,66],[450,-190,90,58],
    [-380,-330,75,50],[-180,-440,85,48],[80,-450,90,40],[280,-400,90,46]
  ],
  relief(s){
    let height=climb(s),bank=0;
    for(const at of jumps)height+=2.1*gaussian(s,at,27)*bump(s,at,90);
    for(const [at,reach,tilt] of lean)bank+=tilt*bump(s,at,reach);
    return {height,bank};
  },
  ground:createGround(lap,[[0,"snow"],[2085,"ice"],[2325,"snow"]],[
    ["ice",290,-3.6,16,4.4],["ice",470,3.8,14,4.2],["ice",760,-4.0,14,4.2],["ice",890,4.2,14,4.2],
    ["ice",1330,-3.8,15,4.2],["ice",1520,3.9,14,4.2],["ice",1720,-4.0,14,4.2],["ice",1950,3.8,15,4.4],
    ["ice",2480,-4.0,14,4.2],["ice",2660,4.0,14,4.2],["ice",2960,-3.9,14,4.2]
  ],11)
};
