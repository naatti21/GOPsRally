import {closedSpline,profile,bump} from "./spline.mjs";
import {createGround} from "./ground.mjs";
import {HILL_OFFSETS} from "./rain.mjs";
// Lynx Lanes: village lanes up and down a hillside. Hardly a straight on it, so
// brakes and a sharp nose count for more than power. Half asphalt, half gravel.
const path=closedSpline([
  [-210,-318],[-140,-328],[-75,-262],[-10,-335],[60,-262],[125,-335],[195,-262],[262,-325],[335,-285],[325,-195],[255,-152],[190,-215],
  [125,-145],[60,-215],[-5,-145],[-70,-212],[-135,-150],[-200,-150],[-215,-70],[-150,-32],[-85,-92],[-20,-25],[45,-95],[110,-25],
  [175,-92],[245,-60],[270,20],[205,72],[135,20],[70,85],[5,28],[-55,90],[-30,165],[45,170],[75,240],[10,290],[-60,235],
  [-125,285],[-195,250],[-180,170],[-245,120],[-215,45],[-290,0],[-265,-75],[-325,-130],[-290,-205],[-325,-275],[-275,-325]
]);
const {lap,centerline}=path;
// Three terraces up the hill, an orchard on top and the long way down.
const climb=profile(lap,[[0,6],[150,8],[330,7],[480,11],[640,20],[780,25],[950,24],[1100,29],[1230,37],[1400,43],[1550,42],[1700,49],[1850,58],[2000,57],
  [2150,62],[2300,60],[2450,63],[2600,56],[2750,45],[2850,41],[2980,29],[3100,18],[3220,10]]);
export const lynx={
  // No jumps: the bends follow each other too closely to land anywhere.
  lap, finish:18, step:1.45, offsets:HILL_OFFSETS, centerline, jumps:[], rolling:true,
  // Hills and hollows of the country around the road: [x, z, radius, metres].
  landforms:[
    [180,190,78,34],[230,300,80,30],[-110,40,34,9],[-40,-120,30,6],[-430,-60,95,54],[-440,-260,90,40],[-410,160,95,62],[-330,330,90,58],
    [-60,420,95,56],[120,430,90,48],[400,190,90,46],[440,-20,90,40],[455,-220,90,34],[330,-430,90,26],[60,-450,95,30],[-190,-450,90,30]
  ],
  relief(s){return {height:climb(s),bank:0};},
  ground:createGround(lap,[[0,"asphalt"],[560,"gravel"],[1330,"asphalt"],[1960,"gravel"],[2660,"asphalt"]],[
    ["gravel",330,-3.6,16,4],["gravel",1600,3.8,16,4],["gravel",3000,-3.8,15,4]
  ],5)
};
