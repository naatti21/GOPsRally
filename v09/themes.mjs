// How the stage looks: light, sky, land and what stands where. Fields, water,
// buildings and side roads come from the map; what is listed here by hand is
// the rally around them. All s values run the forward way.
const FOREST=["spruceTall","spruceWide","pine"];
const FLOOR=["stump","rockMoss","shrub","rockMoss"];

const ouninpohja={
  look:{air:"leaf",sun:[2.70,1.92,1.20],sky:[.29,.42,.70],ground:[.22,.20,.16],fogNear:[.60,.60,.62],fogFar:[1.00,.74,.50],
    zenith:[.21,.38,.68],glow:[1.05,.62,.28],cloud:[1.22,.96,.80],cover:.46,snow:0,wet:0,dirt:[.40,.30,.205]},
  sign:"OUNINPOHJA", flowers:1, ferns:1,
  soil:{
    birch:[[112,106,50],[126,106,54]],spruce:[[58,74,46],[78,80,48]],pine:[[92,92,58],[108,92,62]],
    field:[[158,128,66],[172,140,74]],meadow:[[104,116,54],[128,122,60]],bog:[[104,92,52],[122,98,58]],rock:[[118,116,108],[104,100,88]],
    shore:[[96,106,62],[122,114,68]]
  },
  shore:[128,116,84], heather:"pine",
  logs:[[866,20,1.6],[875,20.5,1.5],[1118,-20,.2]], moose:[1010,-26],
  // [from, to, lateral, people]: the start, the three jumps, two big bends and the finish.
  crowds:[[172,204,13.8,16],[520,556,-14,28],[690,722,14,24],[1010,1040,14.2,14],[1408,1448,-14.2,22],[1760,1790,14.2,16],[2192,2226,-14,34],[2606,2640,-14.2,26]],
  banners:[["bannerA",212,-13.4],["bannerB",220,-13.4],["bannerB",566,13.6],["bannerA",574,13.6],["bannerA",734,-13.6],["bannerB",1458,-14],
    ["bannerB",2236,13.6],["bannerA",2244,13.6],["bannerB",2588,13.4],["bannerA",2596,13.4]],
  // Rally camps [s, lateral, vehicles], rows of parked cars [from, to, lateral].
  camps:[[486,-31,4],[742,32,3],[1470,-33,4],[2170,-31,4]],
  cars:[[596,628,-24],[1330,1356,26],[2140,2164,24]],
  // Share of the ground under trees, then the kinds to pick from.
  woods:{
    birch:[.92,["birchGold","birchGreen","birchGold","birchGreen","rowan","spruceWide","spruceTall"]],
    spruce:[1.0,["spruceTall","spruceTall","spruceWide","spruceTall","pine","birchGreen"]],
    pine:[.86,["pine","pine","spruceWide","pine","birchGold"]],
    field:[0,FOREST],meadow:[.20,["birchGold","rowan","birchGreen"]],
    bog:[.34,["pine","birchGold"]],rock:[.30,["pine","spruceWide"]],shore:[.62,["birchGreen","pine","birchGold","spruceTall"]]
  },
  far:FOREST,
  floor:{birch:["shrubRed","shrub","rockMoss"],spruce:FLOOR,pine:["heather","rock","heather","rockMoss"],field:["shrub","tuft"],
    meadow:["shrub","shrubRed","tuft"],bog:["heather","shrub","tuft"],rock:["rock","rockMoss","heather"],shore:["rock","shrub","rockMoss"]},
  bigRocks:"pine", grass:1, reeds:42000
};

export const THEMES={ouninpohja};
