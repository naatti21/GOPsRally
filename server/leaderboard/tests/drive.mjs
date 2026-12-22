// Drives a real session with the test driver and packs it as a replay code.
import {createSurface} from "../../../v07/surface.mjs";
import {circuit} from "../../../v07/circuit.mjs";
import {createRace,stepRace,endRace,bestLap,tapeUntil} from "../../../v07/race.mjs";
import {encodeReplay} from "../../../v07/replay.mjs";
import {raceButtons} from "../../../v07/tests/circuit-driver.mjs";

const surface=createSurface(circuit);
// Fewer laps or a lower top speed give a slower, still genuine run.
export function drive({classic=true,laps=1,maxSpeed}={}){
  const race=createRace(surface,null,classic);
  while(race.laps.length<laps)stepRace(surface,race,raceButtons(surface,race.drive.state,maxSpeed));
  endRace(race);
  const best=bestLap(race);
  return {classic,bestTicks:best.ticks,tape:tapeUntil(race.tape,best.end)};
}
export const pack=(run,name)=>encodeReplay({...run,name});
