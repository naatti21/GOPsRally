// The lie of the land around the stage: the national elevation model, 8 m apart.
// The road ribbon eases into it, so the car drives on the same land that is drawn.
export const createTerrain=track=>({slope:track.land.slope,height:track.land.height});
