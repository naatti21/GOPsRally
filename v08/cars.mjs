// The cars. KETTU is the 0.8 car exactly as released: its numbers must never
// change, or the runs already listed stop matching. The others are factors on it.
//   drive  throttle      brake  braking      side     grip in corners
//   yaw    turn-in       damping how fast a slide settles
//   slick  share of the loss on mud, snow, ice and water it does not suffer
//   tarmac share of the extra grip on asphalt it gets
//   wade   drag of mud and water
// A listed run is driven again with these, so once released they are frozen too.
import {GROUNDS,KEYS} from "./ground.mjs";

export const CARS=[
  {id:"kettu",number:0,name:"KETTU",about:"The all-rounder. Nothing to learn twice."},
  {id:"susi",number:1,name:"SUSI",about:"Long saloon. Fastest on the straights, slow to turn in.",
    drive:1.06,brake:.95,side:.97,yaw:.93,damping:.95,slick:0,tarmac:1,wade:1},
  {id:"ilves",number:2,name:"ILVES",about:"Light and eager. Brakes late, short of power.",
    drive:.95,brake:1.12,side:1.05,yaw:1.07,damping:1.08,slick:0,tarmac:1,wade:1},
  {id:"karhu",number:3,name:"KARHU",about:"Pickup. At home in mud, snow and ice, lazy on asphalt.",
    drive:1,brake:.97,side:.98,yaw:.97,damping:1,slick:.10,tarmac:.5,wade:.5}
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
