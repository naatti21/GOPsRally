// Writes lap.mjs: five laps of Rainy Hollow by the test driver of 0.9, as a replay code.
import {writeFile} from "node:fs/promises";
import {createCourse} from "../../v09/course.mjs";
import {createRace,stepRace,bestLap} from "../../v09/race.mjs";
import {encodeReplay} from "../../v09/replay.mjs";
import {raceButtons} from "../../v09/tests/circuit-driver.mjs";
const {surface}=createCourse("rain"),race=createRace(surface);
while(!race.finished)stepRace(surface,race,raceButtons(surface,race.drive.state,46));
const best=bestLap(race),code=await encodeReplay({course:"rain",reverse:false,car:"kettu",name:"testiajo",bestTicks:best.ticks,tape:race.tape});
await writeFile(new URL("./lap.mjs",import.meta.url),`// Made by record.mjs: ${race.laps.map(t=>t.toFixed(2)).join(", ")} s.\nexport const LAP_CODE="${code}";\n`);
console.log(race.laps,race.rescues,code.length);
