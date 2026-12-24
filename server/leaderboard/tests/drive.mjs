// Drives a real session with the test driver and packs it as a replay code.
import {createSurface} from "../../../v07/surface.mjs";
import {circuit} from "../../../v07/circuit.mjs";
import {createRace,stepRace,endRace,bestLap,tapeUntil} from "../../../v07/race.mjs";
import {encodeReplay} from "../../../v07/replay.mjs";
import {raceButtons} from "../../../v07/tests/circuit-driver.mjs";
import {createCourse} from "../../../v08/course.mjs";
import {createRace as createRace08,stepRace as stepRace08,endRace as endRace08,bestLap as bestLap08,tapeUntil as tapeUntil08,boardId} from "../../../v08/race.mjs";
import {encodeReplay as encodeReplay08} from "../../../v08/replay.mjs";
import {raceButtons as raceButtons08} from "../../../v08/tests/circuit-driver.mjs";

const surface=createSurface(circuit);
// Fewer laps or a lower top speed give a slower, still genuine run.
export function drive({classic=true,laps=1,maxSpeed}={}){
  const race=createRace(surface,null,classic);
  while(race.laps.length<laps)stepRace(surface,race,raceButtons(surface,race.drive.state,maxSpeed));
  endRace(race);
  const best=bestLap(race);
  return {classic,bestTicks:best.ticks,tape:tapeUntil(race.tape,best.end)};
}

// The same for 0.8: any course, either direction.
const courses=new Map();
export function drive08({course="ridge",reverse=false,car="kettu",maxSpeed}={}){
  const key=boardId(course,reverse);
  if(!courses.has(key))courses.set(key,createCourse(course,reverse).surface);
  const road=courses.get(key),race=createRace08(road,null,car);
  while(!race.laps.length)stepRace08(road,race,raceButtons08(road,race.drive.state,maxSpeed));
  endRace08(race);
  const best=bestLap08(race);
  return {course,reverse,car,bestTicks:best.ticks,tape:tapeUntil08(race.tape,best.end)};
}
export const pack08=(run,name)=>encodeReplay08({...run,name});
export const pack=(run,name)=>encodeReplay({...run,name});
