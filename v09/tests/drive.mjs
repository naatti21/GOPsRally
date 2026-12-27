// Drives the whole stage with the test driver, in node.
import {createCourse} from "../course.mjs";
import {createRace,stepRace} from "../race.mjs";
import {raceButtons} from "./circuit-driver.mjs";
export function driveStage(reverse=false,car="kettu",speed=53,look=()=>{},course=createCourse("ouninpohja",reverse)){
  const {surface}=course,race=createRace(surface,null,car);
  while(!race.finished&&race.tick<120*240){
    stepRace(surface,race,raceButtons(surface,race.drive.state,speed));look(race,surface);
  }
  return race;
}
