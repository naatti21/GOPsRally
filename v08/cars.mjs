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
//   tuck   how much braking helps it turn     align  how eagerly it straightens
// A listed run is driven again with these, so once released they are frozen too.
import {GROUNDS,KEYS} from "./ground.mjs";
import {STOCK} from "./handling.mjs";

// bars: speed, corners and slippery ground out of five, for the menu.
export const CARS=[
  {...STOCK,id:"kettu",number:0,name:"KETTU",type:"4WD",about:"The all-rounder. Good everywhere, best nowhere.",bars:[3,3,3]},
  {...STOCK,id:"susi",number:1,name:"SUSI",type:"RWD",about:"Most power. The tail steps out: countersteer or tap the brake.",bars:[5,2,1],
    drive:1.14,brake:.9,side:.93,yaw:.98,damping:.9,slick:-.25,tarmac:1.3,wade:1.1,air:.96,tail:.2,align:.75},
  {...STOCK,id:"ilves",number:2,name:"ILVES",type:"FWD",about:"Light and sharp. Brake as you turn in and it tucks into the bend.",bars:[1,5,2],
    drive:.96,brake:1.25,side:1.11,yaw:1.12,damping:1.2,slick:-.08,tarmac:1,wade:1.1,air:1.18,tuck:.22},
  {...STOCK,id:"karhu",number:3,name:"KARHU",type:"4X4",about:"Heavy pickup. Shrugs off mud, snow, ice and grass, lazy on asphalt.",bars:[2,1,5],
    drive:.92,brake:.86,side:.89,yaw:.9,damping:1.1,slick:.3,tarmac:.2,wade:.4,rough:.9,air:1.1}
];
export const carById=id=>CARS.find(car=>car.id===id)??CARS[0];

const LOOSE=["mud","snow","ice","water"];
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
