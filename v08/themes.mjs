// How each course looks: light, sky, land and what stands where. Drawing only;
// nothing here is read by the simulation. All s values run the forward way.
const FOREST=["spruceTall","spruceWide","pine"];

const ridge={
  look:{sun:[2.62,1.72,1.00],sky:[.27,.38,.70],ground:[.24,.18,.17],fogNear:[.62,.52,.58],fogFar:[1.02,.66,.44],
    zenith:[.24,.36,.66],glow:[1.1,.55,.20],cloud:[1.25,.86,.68],cover:.52,snow:0,wet:0,dirt:[.36,.245,.155]},
  sign:"GRAVEL RIDGE", lakeLevel:-1.15,
  sections:[
    {name:"farm",from:2120,to:335},{name:"birch",from:335,to:640},{name:"spruce",from:640,to:935},
    {name:"village",from:935,to:1190},{name:"lake",from:1190,to:1545},{name:"ridge",from:1545,to:1800},{name:"hay",from:1800,to:2120}
  ],
  soil:{
    farm:[[104,108,52],[128,118,60]],birch:[[116,104,50],[136,108,54]],spruce:[[58,74,46],[78,80,48]],
    village:[[92,110,56],[114,116,62]],lake:[[88,106,62],[122,116,70]],ridge:[[96,94,66],[112,88,74]],hay:[[126,114,60],[142,122,68]]
  },
  shore:[150,134,92], heather:{place:"ridge",x:60,z:-400,w:300,d:330},
  // Cultivated fields: centre, half size, turn in radians and crop.
  fields:[
    {x:-350,z:-112,w:63,d:62,a:.03,crop:"barley"},{x:-352,z:35,w:66,d:68,a:-.04,crop:"stubble"},
    {x:-182,z:-92,w:50,d:52,a:.05,crop:"stubble"},{x:-178,z:52,w:54,d:66,a:-.03,crop:"barley"},
    {x:360,z:172,w:62,d:62,a:.08,crop:"meadow"},{x:-52,z:-172,w:62,d:42,a:-.12,crop:"stubble"},
    {x:10,z:-352,w:72,d:42,a:-.16,crop:"barley"},{x:-150,z:-368,w:56,d:44,a:.04,crop:"stubble"}
  ],
  lakes:[{x:228,z:-42,rx:74,rz:62},{x:60,z:150,rx:46,rz:34}],
  // Farm lanes meet the stage from the yards.
  lanes:[
    [[-262,-172],[-288,-190],[-312,-206],[-352,-206]],[[-258,122],[-220,132],[-180,136],[-130,150]],
    [[268,226],[298,246],[322,262],[372,268]],[[-140,-276],[-150,-302],[-146,-318]]
  ],
  // Farm by the start, a village on the north-east corner, saunas by the lakes.
  yards:[
    ["barn",-304,-190,11,.12],["shed",-287,-208,4,1.5],["cottage",-330,-216,7,1.2],["barn",-300,150,11,-.3],["villa",-206,146,8,.4],["shed",-196,130,4,.2],
    ["villa",304,258,8,.5],["cottage",326,248,7,1.9],["cottage",322,276,7,.2],["shed",300,238,4,1.0],["barn",352,280,11,1.3],
    ["cottage",168,-6,7,2.2],["shed",171,-26,4,1.7],["cottage",96,178,7,.9],["cottage",-168,-330,7,.7]
  ],
  jetties:[[166,-37,1.45],[92,163,3.6]],
  logs:[[690,19.5,1.6],[699,20,1.5],[812,-20,0],[905,20,.2],[1712,21,.9]], moose:[655,-24],
  crowds:[[24,66,13.6,16],[196,244,-13.8,26],[206,238,13.8,14],[512,560,-14,16],[1336,1400,14.2,34],[1640,1684,-14.4,18],[1990,2034,-13.8,26],[2000,2026,13.8,12]],
  banners:[["bannerA",76,-13.4],["bannerB",84,-13.4],["bannerA",92,-13.4],["bannerB",268,13.4],["bannerA",276,13.4],["bannerB",1410,13.8],
    ["bannerA",1418,13.8],["bannerA",1696,-14],["bannerB",1704,-14],["bannerB",2060,-13.6],["bannerA",2068,-13.6]],
  fences:[[86,190,16.5],[250,330,17],[960,1010,17.5],[1030,1088,-17.5],[1840,1905,17]],
  // Share of the ground under trees, then the kinds to pick from.
  woods:{
    farm:[.30,["birchGreen","birchGold","spruceWide","rowan"]],
    birch:[.92,["birchGold","birchGreen","birchGold","birchGreen","birchGold","rowan","spruceWide","spruceTall"]],
    spruce:[1.0,["spruceTall","spruceTall","spruceWide","spruceTall","pine"]],
    village:[.34,["birchGreen","rowan","spruceWide","birchGold"]],
    lake:[.50,["pine","birchGreen","spruceTall","pine"]],
    ridge:[.52,["pine","pine","spruceWide","pine"]],
    hay:[.24,["birchGold","rowan","spruceWide","birchGreen"]]
  },
  far:FOREST,
  floor:{farm:["shrub","rock","tuft"],birch:["shrubRed","shrub","rockMoss"],spruce:["stump","rockMoss","rockMoss","shrub"],
    village:["shrub","shrubRed","rock"],lake:["rock","shrub","rockMoss"],ridge:["rock","rock","heather","heather","rockMoss"],hay:["shrub","rock","shrubRed"]},
  bigRocks:"ridge", grass:1, reeds:5200,
  wires:[
    [[-74,-392],[-74,-344],[-73,-293],[-71,-218],[-70,-172],[-69,-126],[-68,-80]],
    [[318,36],[313,84],[310,132],[307,180],[318,226],[338,266],[352,312]]
  ]
};

const rain={
  look:{sun:[2.05,1.66,1.18],sky:[.36,.45,.62],ground:[.17,.19,.15],fogNear:[.47,.54,.60],fogFar:[.86,.82,.72],
    zenith:[.27,.36,.50],glow:[.80,.55,.28],cloud:[1.0,.95,.90],cover:.40,snow:0,wet:1,dirt:[.21,.135,.085]},
  sign:"RAINY HOLLOW", lakeLevel:-1.15,
  sections:[
    {name:"meadow",from:2165,to:560},{name:"spruce",from:560,to:950},{name:"village",from:950,to:1215},
    {name:"hollow",from:1215,to:1490},{name:"birch",from:1490,to:1880},{name:"spruce",from:1880,to:2165}
  ],
  soil:{
    meadow:[[84,112,48],[104,122,56]],spruce:[[48,70,42],[64,78,44]],village:[[80,112,52],[100,118,58]],
    hollow:[[66,78,44],[88,82,50]],birch:[[84,104,46],[108,112,52]]
  },
  shore:[116,104,72],
  fields:[
    {x:40,z:-375,w:78,d:34,a:0,crop:"meadow"},{x:60,z:-215,w:84,d:46,a:.04,crop:"barley"},
    {x:-120,z:-190,w:56,d:46,a:-.06,crop:"meadow"},{x:365,z:150,w:46,d:62,a:.05,crop:"stubble"}
  ],
  lakes:[{x:62,z:-62,rx:74,rz:50},{x:-15,z:238,rx:34,rz:48}],
  lanes:[[[282,180],[306,178],[330,196],[352,232]],[[40,-302],[36,-334],[28,-352]]],
  yards:[
    ["villa",{s:985,lat:24},0,8,1.5],["cottage",{s:1020,lat:-26},0,7,1.6],["villa",{s:1062,lat:25},0,8,1.4],["cottage",{s:1098,lat:-24},0,7,1.7],
    ["shed",{s:1122,lat:24},0,4,.2],["cottage",{s:1150,lat:25},0,7,1.5],["barn",{s:150,lat:42},0,11,.4],["shed",{s:178,lat:36},0,4,1.2],
    ["cottage",{s:2230,lat:30},0,7,1.4],["barn",{s:2010,lat:-46},0,11,.8]
  ],
  jetties:[],
  logs:[[700,20,0],[712,20.4,0],[1800,-20,0],[1960,20,0]], moose:[820,-25],
  crowds:[[24,66,13.6,16],[1510,1568,-13.8,24],[1522,1556,13.8,14],[2066,2104,13.8,16],[1376,1424,-14.4,26],[1000,1048,14,20],[330,374,-14.2,14]],
  banners:[["bannerA",84,-13.4],["bannerB",92,-13.4],["bannerB",560,13.6],["bannerA",568,13.6],["bannerA",1180,-13.6],["bannerB",1188,-13.6],
    ["bannerB",1610,13.6],["bannerA",1618,13.6],["bannerA",2150,-13.6],["bannerB",2158,-13.6]],
  fences:[[110,196,-16.5],[960,1050,-17],[1070,1140,17],[2200,2300,17]],
  woods:{
    meadow:[.26,["birchGreen","spruceWide","birchGreen","rowan"]],spruce:[1.0,["spruceTall","spruceTall","spruceWide","pine"]],
    village:[.30,["birchGreen","rowan","birchGreen","spruceWide"]],hollow:[.72,["spruceTall","birchGreen","spruceWide","birchGreen"]],
    birch:[.85,["birchGreen","birchGreen","birchGold","spruceWide"]]
  },
  far:FOREST,
  floor:{meadow:["shrub","rock","tuft"],spruce:["stump","rockMoss","rockMoss","shrub"],village:["shrub","shrubRed","rock"],
    hollow:["stump","rockMoss","shrub","shrub"],birch:["shrub","shrubRed","rockMoss"]},
  grass:1, reeds:5200,
  wires:[[[330,-60],[322,-8],[318,48],[322,104],[328,160],[326,216],[318,268],[290,322]]]
};

const frost={
  look:{sun:[2.10,1.52,1.12],sky:[.34,.47,.80],ground:[.34,.38,.50],fogNear:[.60,.68,.84],fogFar:[.98,.80,.74],
    zenith:[.22,.38,.70],glow:[1.0,.50,.28],cloud:[1.10,.88,.86],cover:.50,snow:1,wet:0,dirt:[.66,.70,.78]},
  sign:"FROST LAKE", lakeLevel:-.10, bank:1,
  sections:[
    {name:"farm",from:2560,to:430},{name:"birch",from:430,to:780},{name:"spruce",from:780,to:1050},
    {name:"lake",from:1050,to:1300},{name:"fell",from:1300,to:1760},{name:"spruce",from:1760,to:2200},{name:"birch",from:2200,to:2560}
  ],
  soil:{
    farm:[[206,214,228],[222,226,234]],birch:[[200,208,222],[218,220,228]],spruce:[[186,198,214],[206,214,226]],
    lake:[[208,216,230],[224,228,236]],fell:[[202,208,222],[222,222,228]]
  },
  shore:[206,216,230], fields:[],
  lakes:[], lakeNear:[{s:1165,lat:0,rx:92,rz:76}],
  lanes:[[[-268,190],[-300,206],[-334,214]]],
  yards:[
    ["barn",{s:250,lat:-44},0,11,.4],["cottage",{s:286,lat:-34},0,7,1.2],["shed",{s:226,lat:-30},0,4,.3],["villa",{s:2585,lat:-32},0,8,1.5],
    ["cottage",{s:1040,lat:28},0,7,1.4],["shed",{s:1024,lat:24},0,4,1.0],["cottage",{s:1290,lat:-30},0,7,1.8],["cottage",{s:2000,lat:-34},0,7,.6]
  ],
  jetties:[],
  logs:[[850,20,0],[860,20.4,0],[1980,20,0],[2120,-20,0]], moose:[905,-25],
  crowds:[[24,66,14.4,16],[84,120,-14.4,20],[1640,1690,-14.4,26],[1650,1684,14.4,14],[1130,1196,14.6,26],[1420,1468,-14.6,20],[740,790,-14.6,18]],
  banners:[["bannerA",176,14.4],["bannerB",184,14.4],["bannerB",1096,-14.4],["bannerA",1104,-14.4],["bannerA",1560,14.4],["bannerB",1568,14.4],
    ["bannerB",2440,-14.4],["bannerA",2448,-14.4]],
  fences:[[200,300,18],[2590,2680,18]],
  woods:{
    farm:[.28,["birchFrost","spruceWide","birchFrost","spruceTall"]],birch:[.85,["birchFrost","birchFrost","birchFrost","spruceWide"]],
    spruce:[1.0,["spruceTall","spruceTall","spruceWide","pine"]],lake:[.42,["pine","spruceTall","birchFrost"]],fell:[.44,["pine","spruceWide","birchFrost","pine"]]
  },
  far:FOREST,
  floor:{farm:["shrubFrost","rock"],birch:["shrubFrost","shrubFrost","rock"],spruce:["stump","rock","shrubFrost"],lake:["rock","shrubFrost"],fell:["rock","rock","shrubFrost"]},
  bigRocks:"fell", grass:.16, reeds:1500,
  wires:[[[-330,-120],[-332,-66],[-336,-10],[-338,46],[-334,102],[-322,158]]]
};
export const THEMES={ridge,rain,frost};
