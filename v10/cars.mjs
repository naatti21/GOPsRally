// The cars. KETTU is the 0.8 car exactly as released: its numbers must never
// change, or the runs already listed stop matching. The others are factors on it.
//   drive  throttle      brake  braking      side     grip in corners
//   yaw    turn-in       damping how fast a slide settles
//   slick  share of the loss on mud, snow, ice and water it does not suffer;
//          below zero it suffers more
//   tarmac share of the extra grip on asphalt it gets
//   wade   drag of mud and water       rough  drag of grass
//   air    air drag: less means a higher top speed
//   tail   how far the rear steps out under power
//   align  how eagerly it straightens         quick  how fast the nose answers
//   flick  how long and hard the nose dives into a bend after a tap on the brake
//   carry  speed a slide on the throttle does not cost
//   spin   pull lost to wheelspin out of slow bends on loose ground
//   dig    mud it throws aside while sliding on the throttle, more when it does not
//   skim   mud it planes over at speed, more when it is slow
//   off    grip on grass
// A listed run is driven again with these, so once released they are frozen too.
import {GROUNDS,KEYS} from "./ground.mjs";
import {STOCK} from "./handling.mjs";

// bars: speed, corners and slippery ground out of five, for the menu.
export const CARS=[
  {...STOCK,id:"kettu",number:0,name:"KETTU",type:"4WD",about:"The all-rounder. Good everywhere, best nowhere.",bars:[3,3,3]},
  {...STOCK,id:"susi",number:1,name:"SUSI",type:"RWD",about:"Raw power, loose tail. Stay off the brake and steer it through long slides.",bars:[5,3,2],
    drive:1.06,brake:.88,side:.915,yaw:.96,damping:.97,slick:-.02,tarmac:1.1,wade:1,air:.96,tail:.28,align:1.3,carry:.25,spin:.32,dig:.4},
  {...STOCK,id:"ilves",number:2,name:"ILVES",type:"FWD",about:"Featherweight. Tap the brake in the bend and the nose dives in. Keep it moving in mud.",bars:[2,5,3],
    drive:.955,brake:1.25,side:1.05,yaw:1.12,damping:1.2,slick:-.05,tarmac:1,wade:1,air:1.12,quick:1.25,flick:.3,spin:.1,skim:.36},
  {...STOCK,id:"karhu",number:3,name:"KARHU",type:"4X4",about:"Heavy. Turn early, then cut the bend: mud, bog and grass hardly slow it.",bars:[3,1,5],
    drive:1,brake:.86,side:.935,yaw:.96,damping:1.05,slick:.16,tarmac:.85,wade:.55,rough:.3,air:1.02,quick:.26,off:1.5}
];
export const carById=id=>CARS.find(car=>car.id===id)??CARS[0];

const LOOSE=["mud","bog","snow","ice","water"];
function groundsFor(car){
  if(!car.number)return GROUNDS;
  const out={};
  for(const [kind,plain] of Object.entries(GROUNDS)){
    out[kind]={...plain};
    for(const key of KEYS)if(key!=="drag"){
      let value=plain[key];
      if(LOOSE.includes(kind))value=1-(1-value)*(1-car.slick);
      else value=1+(value-1)*car.tarmac;
      out[kind][key]=value*car[key];
    }
    out[kind].drag=plain.drag*car.wade;
  }
  return out;
}
// What each ground does under each car.
export const TYRES=Object.fromEntries(CARS.map(car=>[car.id,groundsFor(car)]));
