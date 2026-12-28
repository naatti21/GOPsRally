// Puts a course together: the road, the land around it and what stands there.
// Solid scenery is part of the simulation, so the game, the replay viewer and
// any later check of a run all build the course here.
import {courseTrack} from "./tracks.mjs";
import {THEMES} from "./themes.mjs";
import {createSurface} from "./surface.mjs";
import {createLand} from "./land.mjs";
import {dressCourse} from "./scenery.mjs";
import {createSolids} from "./solids.mjs";

export function createCourse(id,reverse=false){
  const theme=THEMES[id], surface=createSurface(courseTrack(id,reverse)), land=createLand(surface,theme);
  const {lists,fixed,solids}=dressCourse(surface,land);
  surface.solids=createSolids(solids);
  surface.depth=land.depth;
  return {id,reverse,theme,surface,land,lists,fixed};
}
