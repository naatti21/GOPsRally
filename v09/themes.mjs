// How each course looks: light, sky, land and what stands where. Drawing only;
// nothing here is read by the simulation. All s values run the forward way.
const FOREST=["spruceTall","spruceWide","pine"];

const ridge={
  look:{air:"leaf",sun:[2.62,1.72,1.00],sky:[.27,.38,.70],ground:[.24,.18,.17],fogNear:[.62,.52,.58],fogFar:[1.02,.66,.44],
    zenith:[.24,.36,.66],glow:[1.1,.55,.20],cloud:[1.25,.86,.68],cover:.52,snow:0,wet:0,dirt:[.36,.245,.155]},
  sign:"GRAVEL RIDGE", flowers:1, ferns:1,
  // Room to run wide after the jump when driven in reverse: [from, to, lateral].
  runoff:[[1870,1945,21]],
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
  lakes:[{x:228,z:-42,rx:74,rz:62,level:-1.15},{x:60,z:150,rx:46,rz:34,level:-1.15}],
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
  look:{air:"rain",sun:[2.05,1.66,1.18],sky:[.36,.45,.62],ground:[.17,.19,.15],fogNear:[.47,.54,.60],fogFar:[.86,.82,.72],
    zenith:[.27,.36,.50],glow:[.80,.55,.28],cloud:[1.0,.95,.90],cover:.40,snow:0,wet:1,dirt:[.21,.135,.085]},
  sign:"RAINY HOLLOW", flowers:1, ferns:1,
  sections:[
    {name:"meadow",from:3270,to:520},{name:"spruce",from:520,to:1270},{name:"meadow",from:1270,to:1640},
    {name:"fell",from:1640,to:2330},{name:"birch",from:2330,to:2860},{name:"hollow",from:2860,to:3270}
  ],
  soil:{
    meadow:[[84,112,48],[104,122,56]],spruce:[[48,70,42],[64,78,44]],village:[[80,112,52],[100,118,58]],
    hollow:[[66,78,44],[88,82,50]],birch:[[84,104,46],[108,112,52]],fell:[[88,96,60],[110,100,74]]
  },
  shore:[116,104,72],
  fields:[],
  lakes:[{x:162,z:-292,rx:70,rz:74,level:.2},{x:55,z:205,rx:36,rz:44,level:34}],
  heather:{place:"fell",x:-400,z:-20,w:420,d:420},
  lanes:[],
  yards:[
    ["villa",{s:60,lat:24},0,8,1.5],["cottage",{s:104,lat:-26},0,7,1.6],["villa",{s:140,lat:25},0,8,1.4],["cottage",{s:3440,lat:-25},0,7,1.7],
    ["shed",{s:172,lat:-24},0,4,.2],["cottage",{s:3400,lat:26},0,7,1.5],["barn",{s:470,lat:36},0,11,.4],["shed",{s:500,lat:30},0,4,1.2],
    ["barn",{s:1370,lat:32},0,11,1.5],["villa",{s:1430,lat:28},0,8,1.4],["shed",{s:1396,lat:-25},0,4,.8],["cottage",{s:2500,lat:28},0,7,1.4]
  ],
  jetties:[],
  logs:[[640,20,0],[652,20.4,0],[1190,-20,0]], moose:[2900,-26],
  // Rock cuttings (up) and drops with a guard rail (down): [from, to, side, metres].
  cuts:[[725,812,1,8],[716,806,-1,-9],[985,1140,1,-9],[1000,1120,-1,7],[1880,1975,1,-10],[2540,2650,-1,-9],[2555,2660,1,7]],
  overpasses:[{s:690,kind:"foot"}],
  // Camps: [s, lateral, campers]. Parked cars: [from, to, lateral].
  camps:[[484,-24,3],[1700,25,4],[2010,-25,5],[2280,24,3],[3060,27,2],[850,-26,2]],
  cars:[[1300,1345,17.5],[2030,2090,18],[20,52,-18.5],[2440,2480,-17.5]],
  things:[["turbine",1820,74],["turbine",1990,-78],["turbine",2130,64],["tower",2075,26],["tractor",455,24],["tractor",1410,-23],["tower",2960,-27]],
  crowds:[[1395,1450,-13.8,24],[1405,1440,13.8,14],[2318,2352,-13.8,18],[112,150,13.8,14],[826,874,-14.4,26],[1196,1240,14.4,22],[3150,3190,13.8,14],[2990,3036,14.2,20]],
  banners:[["bannerA",84,13.4],["bannerB",92,13.4],["bannerB",1290,-13.6],["bannerA",1298,-13.6],["bannerA",1610,13.6],["bannerB",1618,13.6],
    ["bannerB",2230,-13.6],["bannerA",2238,-13.6],["bannerA",2660,13.6],["bannerB",2668,13.6],["bannerA",3300,-13.6]],
  fences:[[110,196,-16.5],[1300,1400,-17],[1440,1490,17],[3310,3390,17]],
  woods:{
    meadow:[.26,["birchGreen","spruceWide","birchGreen","rowan"]],spruce:[1.0,["spruceTall","spruceTall","spruceWide","pine"]],
    village:[.30,["birchGreen","rowan","birchGreen","spruceWide"]],hollow:[.72,["spruceTall","birchGreen","spruceWide","birchGreen"]],
    birch:[.85,["birchGreen","birchGreen","birchGold","spruceWide"]],fell:[.30,["pine","spruceWide","pine","birchGold"]]
  },
  far:FOREST,
  floor:{meadow:["shrub","rock","tuft"],spruce:["stump","rockMoss","rockMoss","shrub"],village:["shrub","shrubRed","rock"],
    hollow:["stump","rockMoss","shrub","shrub"],birch:["shrub","shrubRed","rockMoss"],fell:["rock","rock","heather","heather","rockMoss"]},
  bigRocks:"fell", grass:1, reeds:5200,
  wires:[]
};

const frost={
  look:{air:"snow",sun:[2.10,1.52,1.12],sky:[.34,.47,.80],ground:[.34,.38,.50],fogNear:[.60,.68,.84],fogFar:[.98,.80,.74],
    zenith:[.22,.38,.70],glow:[1.0,.50,.28],cloud:[1.10,.88,.86],cover:.50,snow:1,wet:0,dirt:[.66,.70,.78]},
  sign:"FROST LAKE", bank:1,
  sections:[
    {name:"farm",from:3060,to:330},{name:"birch",from:330,to:680},{name:"spruce",from:680,to:940},{name:"fell",from:940,to:1690},
    {name:"birch",from:1690,to:1930},{name:"lake",from:1930,to:2390},{name:"spruce",from:2390,to:2760},{name:"birch",from:2760,to:3060}
  ],
  soil:{
    farm:[[206,214,228],[222,226,234]],birch:[[200,208,222],[218,220,228]],spruce:[[186,198,214],[206,214,226]],
    lake:[[208,216,230],[224,228,236]],fell:[[202,208,222],[222,222,228]]
  },
  shore:[206,216,230], fields:[],
  lakes:[{x:80,z:-262,rx:215,rz:112,level:.9}],
  lanes:[],
  yards:[
    ["barn",{s:240,lat:-34},0,11,.4],["cottage",{s:274,lat:-30},0,7,1.2],["shed",{s:210,lat:-26},0,4,.3],["villa",{s:3140,lat:-28},0,8,1.5],
    ["cottage",{s:1925,lat:-27},0,7,1.4],["shed",{s:1898,lat:-25},0,4,1.0],["cottage",{s:2420,lat:-28},0,7,1.8],["cottage",{s:650,lat:-28},0,7,.6],
    ["cottage",{s:1010,lat:-27},0,7,1.3]
  ],
  jetties:[],
  logs:[[570,20,0],[582,20.4,0],[2540,20,0]], moose:[905,-25],
  cuts:[[700,860,1,-9],[725,850,-1,7],[1330,1400,-1,-8],[1690,1790,1,-9],[1700,1800,-1,7],[2650,2752,-1,8],[2640,2745,1,-8]],
  overpasses:[{s:2590,kind:"rail"},{s:330,kind:"foot"}],
  camps:[[95,-25,3],[985,25,4],[1110,-26,4],[1460,-26,4],[1900,25,2],[2860,26,3]],
  cars:[[1020,1060,-18.5],[1290,1330,18.5],[24,56,19],[2410,2450,18.5]],
  things:[["turbine",940,72],["turbine",1090,72],["turbine",1290,-70],["tower",1420,28],["snowman",70,17],["snowman",1475,-17.5],["snowman",2005,16.5],["snowman",2880,17],["tractor",226,-20]],
  crowds:[[24,66,14.4,16],[120,162,-14.4,18],[1056,1096,14.4,24],[1400,1450,14.6,26],[2140,2196,14.6,26],[2470,2500,-14.6,18],[2770,2806,14.6,18],[430,470,-14.6,16]],
  banners:[["bannerA",176,14.4],["bannerB",184,14.4],["bannerB",1130,14.4],["bannerA",1138,14.4],["bannerA",1660,-14.4],["bannerB",1668,-14.4],
    ["bannerB",2060,-14.4],["bannerA",2068,-14.4],["bannerB",2350,14.4]],
  fences:[[200,300,18],[3080,3150,18]],
  woods:{
    farm:[.28,["birchFrost","spruceWide","birchFrost","spruceTall"]],birch:[.85,["birchFrost","birchFrost","birchFrost","spruceWide"]],
    spruce:[1.0,["spruceTall","spruceTall","spruceWide","pine"]],lake:[.42,["pine","spruceTall","birchFrost"]],fell:[.26,["pine","spruceWide","birchFrost","pine"]]
  },
  far:FOREST,
  floor:{farm:["shrubFrost","rock"],birch:["shrubFrost","shrubFrost","rock"],spruce:["stump","rock","shrubFrost"],lake:["rock","shrubFrost"],fell:["rock","rock","shrubFrost"]},
  bigRocks:"fell", grass:.16, reeds:1500,
  wires:[]
};
const salmon={
  look:{air:"pollen",sun:[2.45,2.05,1.50],sky:[.36,.50,.74],ground:[.27,.24,.18],fogNear:[.50,.66,.80],fogFar:[.84,.86,.82],
    zenith:[.13,.34,.68],glow:[.80,.62,.36],cloud:[1.0,.98,.94],cover:.52,snow:0,wet:0,dirt:[.42,.34,.24],sea:[.008,.115,.20],shoal:[.10,.36,.34],cliff:[1.75,1.62,1.36]},
  sign:"SALMONSNAKE TAIL", flowers:1,
  sections:[
    {name:"shore",from:2860,to:230},{name:"olives",from:230,to:560},{name:"pines",from:560,to:1010},{name:"fell",from:1010,to:1500},
    {name:"olives",from:1500,to:2080},{name:"shore",from:2080,to:2360},{name:"village",from:2360,to:2700},{name:"shore",from:2700,to:2860}
  ],
  soil:{
    shore:[[150,138,88],[176,158,108]],village:[[164,148,106],[182,166,124]],olives:[[136,128,70],[164,146,88]],
    pines:[[104,112,62],[136,130,78]],fell:[[158,146,112],[176,166,134]]
  },
  shore:[214,196,150], fields:[],
  // The sea lies south and west of everything; "rough" keeps its long shore calm.
  lakes:[{x:-40,z:-896,rx:1500,rz:592,level:0,rough:.10},{x:-436,z:-62,rx:150,rz:132,level:0,rough:.4},{x:-930,z:-190,rx:560,rz:760,level:0,rough:.16}],
  lanes:[],
  yards:[
    ["stonehouse",{s:2395,lat:27},0,7,1.6],["stonehouse",{s:2412,lat:45},0,7,1.4],["stonetower",{s:2432,lat:31},0,4.5,1.57],["stonehouse",{s:2452,lat:49},0,7,1.7],
    ["stonehouse",{s:2475,lat:29},0,7,1.4],["stonehouse",{s:2500,lat:46},0,7,.3],["stonehouse",{s:2522,lat:28},0,7,1.6],["stonehouse",{s:2548,lat:47},0,7,1.2],
    ["stonehouse",{s:2570,lat:28},0,7,1.7],["stonehouse",{s:2612,lat:33},0,7,1.5],["stonehouse",{s:2640,lat:52},0,7,1.3],["stonehouse",{s:2655,lat:28},0,7,1.6],
    ["stonehouse",{s:150,lat:29},0,7,1.4],["stonehouse",{s:205,lat:27},0,7,1.7],["stonehouse",{s:1310,lat:27},0,7,.3],["stonehouse",{s:1960,lat:27},0,7,1.5],
    ["stonehouse",{s:2010,lat:-27},0,7,1.4]
  ],
  jetties:[],
  logs:[], moose:null,
  cuts:[[72,245,-1,-3],[430,560,1,13],[640,800,-1,16],[650,790,1,-9],[1040,1150,-1,-9],[1335,1470,-1,-8],[1345,1460,1,7],[1650,1750,1,-8],
    [1905,2040,-1,-6],[2290,2440,-1,-3],[2625,2715,-1,-3],[2700,2810,1,17],[2795,2850,-1,-3]],
  overpasses:[{s:470,kind:"foot"}],
  camps:[[1090,27,4],[1720,-25,3],[2150,26,4],[1925,26,2]],
  cars:[[1180,1215,-18.5],[2085,2120,18],[24,58,-18.5],[2350,2375,18]],
  things:[["lighthouse",2540,-37],["salmonsnake",152,-58,-2.2],["sailboat",95,-88],["sailboat",2350,-60],["sailboat",2420,-82],["sailboat",2660,-64],["sailboat",2800,-84],["sailboat",2210,-88],
    ["searock",2320,-52],["searock",2470,-88],["searock",2610,-72],["searock",2690,-50],["searock",2850,-60],["searock",190,-92],["searock",40,-98],["searock",2230,-60],
    ["turbine",830,-74],["turbine",690,-70],["turbine",560,-68]],
  crowds:[[24,64,-13.8,16],[110,146,13.8,14],[885,925,-13.8,22],[1225,1265,13.8,24],[1575,1610,-13.8,20],[1790,1830,13.8,22],[2470,2512,13.8,18],[2555,2590,13.8,16],[2872,2905,-13.8,18]],
  banners:[["bannerA",176,13.6],["bannerB",184,13.6],["bannerB",1060,13.6],["bannerA",1068,13.6],["bannerA",1690,-13.6],["bannerB",1698,-13.6],
    ["bannerB",2130,13.6],["bannerA",2138,13.6],["bannerA",2350,13.6],["bannerB",2680,13.6]],
  fence:"stonewall",
  fences:[[250,400,-16],[300,420,17],[1520,1580,17],[1900,2060,17],[2150,2280,-16.5],[2380,2470,17],[2520,2550,17],[2600,2690,17],[2475,2620,-15.5]],
  woods:{
    shore:[.16,["palm","cypress","olive","umbrella"]],village:[.20,["cypress","palm","olive"]],olives:[.42,["olive","olive","cypress","olive"]],
    pines:[.72,["umbrella","umbrella","cypress","olive"]],fell:[.22,["umbrella","olive","cypress"]]
  },
  far:["umbrella","olive","cypress"],
  rocks:["limestone","limestone"],
  floor:{shore:["limestone","shrub","agave"],village:["agave","shrub","lavender"],olives:["shrub","lavender","limestone"],pines:["shrub","limestone","shrub"],fell:["limestone","limestone","lavender"]},
  bigRocks:"fell", grass:.42, reeds:0,
  wires:[]
};
export const THEMES={ridge,rain,frost,salmon};
