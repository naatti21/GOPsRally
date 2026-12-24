// Medals for lap times, and the paint jobs they unlock. All of it follows from
// the best times this device already keeps, so there is nothing more to save.
import {TRACKS} from "./tracks.mjs";
import {boardId,readBest} from "./race.mjs";

export const MEDALS=["bronze","silver","gold"];
// Seconds for bronze, silver and gold: the test driver's careful, brisk and
// fast laps. Both directions of a course take the same time.
export const TARGETS={ridge:[75,64,60],rain:[119,101,93],frost:[109,94,87.5],salmon:[102,87,79.5]};
// 0 none, 1 bronze, 2 silver, 3 gold.
export const medalFor=(course,seconds)=>seconds==null?0:TARGETS[course].filter(target=>seconds<=target).length;
export function medalPoints(storage){
  let points=0;
  for(const {id} of TRACKS)for(const reverse of [false,true])points+=medalFor(id,readBest(storage,boardId(id,reverse)));
  return points;
}

// main, second and trim colours, and the points that unlock them (24 is every gold).
export const PAINTS=[
  {id:"kettu",name:"KETTU",points:0,colours:[[1,.36,.05],[1,.95,.84],[.075,.115,.21]]},
  {id:"halla",name:"HALLA",points:2,colours:[[.86,.93,1],[.16,.44,.86],[.05,.10,.26]]},
  {id:"routa",name:"ROUTA",points:5,colours:[[1,.76,.06],[.13,.13,.15],[.07,.07,.09]]},
  {id:"korpi",name:"KORPI",points:9,colours:[[.07,.36,.22],[.96,.88,.66],[.76,.52,.14]]},
  {id:"revontuli",name:"REVONTULI",points:14,colours:[[.30,.13,.58],[.22,.92,.72],[.07,.05,.18]]},
  {id:"kulta",name:"KULTA",points:20,colours:[[.96,.68,.18],[.10,.09,.10],[.66,.10,.10]]}
];
export const unlocked=points=>PAINTS.filter(paint=>points>=paint.points);
export const nextPaint=points=>PAINTS.find(paint=>points<paint.points)??null;
