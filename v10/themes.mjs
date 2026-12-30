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
// A bright summer morning in farm country: stone walls, orchards and hay.
const lynx={
  look:{air:"pollen",sun:[2.55,2.22,1.62],sky:[.33,.47,.70],ground:[.22,.25,.15],fogNear:[.52,.66,.76],fogFar:[.88,.88,.78],
    zenith:[.15,.36,.70],glow:[.70,.58,.34],cloud:[1.05,1.02,.98],cover:.44,snow:0,wet:0,dirt:[.44,.34,.22]},
  sign:"LYNX LANES", flowers:1, ferns:1,
  sections:[
    {name:"village",from:3130,to:470},{name:"orchard",from:470,to:880},{name:"meadow",from:880,to:1330},{name:"birch",from:1330,to:1760},
    {name:"meadow",from:1760,to:2060},{name:"fell",from:2060,to:2560},{name:"birch",from:2560,to:2840},{name:"orchard",from:2840,to:3130}
  ],
  soil:{
    village:[[88,124,50],[110,130,56]],orchard:[[96,128,46],[126,134,58]],meadow:[[104,136,48],[140,142,62]],
    birch:[[74,110,46],[98,120,52]],fell:[[112,118,62],[138,130,74]]
  },
  shore:[134,120,80], heather:{place:"fell",x:-60,z:240,w:360,d:200},
  fields:[
    {x:122,z:178,w:46,d:44,a:.1,crop:"stubble"},{x:232,z:168,w:46,d:52,a:-.08,crop:"barley"},{x:-20,z:-392,w:66,d:34,a:.03,crop:"barley"},
    {x:150,z:-396,w:66,d:34,a:-.04,crop:"stubble"},{x:-376,z:-120,w:36,d:58,a:.05,crop:"barley"}
  ],
  lakes:[{s:2290,lat:-64,rx:31,rz:27,level:60.4}],
  lanes:[],
  yards:[
    ["villa",{s:118,lat:-27},0,8,1.5],["cottage",{s:210,lat:25},0,7,1.6],["villa",{s:250,lat:-27},0,8,1.4],["cottage",{s:372,lat:-26},0,7,1.7],
    ["shed",{s:300,lat:26},0,4,.3],["barn",{s:420,lat:30},0,11,.4],["cottage",{s:3170,lat:26},0,7,1.4],["villa",{s:3230,lat:-27},0,8,1.6],
    ["cottage",{s:3275,lat:27},0,7,1.5],["barn",{s:900,lat:-34},0,11,.3],["shed",{s:935,lat:-27},0,4,1.1],["cottage",{s:1300,lat:28},0,7,1.4],
    ["barn",{s:1880,lat:-34},0,11,1.2],["villa",{s:1935,lat:-28},0,8,1.5],["cottage",{s:2080,lat:27},0,7,.5],["shed",{s:2700,lat:-26},0,4,.8],
    ["cottage",{s:2800,lat:27},0,7,1.5]
  ],
  jetties:[],
  logs:[[1500,20,0],[2620,-20,0]], moose:[1420,26],
  cuts:[[1190,1290,1,6],[2680,2760,1,7],[2900,3040,-1,-5]],
  overpasses:[],
  camps:[[1000,-25,3],[2370,27,5],[1660,26,3]],
  cars:[[1040,1080,18],[2420,2460,18.5],[24,56,-18.5],[2030,2060,-18]],
  things:[["tractor",880,25],["tractor",1840,24],["tower",2480,27],["turbine",2240,60],["turbine",2560,72]],
  crowds:[[60,96,13.8,14],[560,600,-14,24],[640,676,-14,18],[1180,1230,13.8,24],[1780,1830,-14,26],[2130,2170,14,20],[2400,2440,14,24],[3080,3120,-13.8,16],[3200,3240,-13.8,18]],
  banners:[["bannerA",150,13.6],["bannerB",158,13.6],["bannerB",520,-13.8],["bannerA",528,-13.8],["bannerA",1140,13.6],["bannerB",1148,13.6],
    ["bannerB",1740,-13.8],["bannerA",1748,-13.8],["bannerA",2350,13.8],["bannerB",2358,13.8]],
  fence:"stonewall",
  fences:[[90,200,16.5],[180,330,-16.5],[330,460,16.5],[700,860,-16.5],[960,1120,16.5],[1360,1480,-16.5],[1900,2040,17],[2860,2990,16.5],[3060,3200,16.5]],
  woods:{
    village:[.28,["rowan","birchGreen","rowan","spruceWide"]],orchard:[.44,["rowan","rowan","birchGreen","rowan"]],meadow:[.24,["birchGreen","rowan","birchGreen","pine"]],
    birch:[.88,["birchGreen","birchGreen","birchGreen","spruceWide"]],fell:[.34,["pine","birchGreen","pine","rowan"]]
  },
  far:["birchGreen","spruceWide","pine"],
  floor:{village:["shrub","rock","shrubRed"],orchard:["shrub","shrubRed","tuft"],meadow:["tuft","shrub","rock"],birch:["stump","rockMoss","shrub"],fell:["rock","heather","rockMoss","rock"]},
  bigRocks:"fell", grass:1, reeds:1800,
  wires:[]
};
// A bog in late autumn, just before the snow: russet sedge, black water and mist.
const bear={
  look:{air:"leaf",sun:[2.30,1.42,.78],sky:[.35,.38,.52],ground:[.20,.15,.11],fogNear:[.62,.58,.58],fogFar:[.98,.76,.56],
    zenith:[.30,.36,.50],glow:[1.05,.55,.22],cloud:[1.05,.84,.72],cover:.62,snow:0,wet:1,dirt:[.17,.105,.065]},
  sign:"BEAR MIRE", ferns:1,
  sections:[
    {name:"pines",from:3080,to:380},{name:"bog",from:380,to:960},{name:"spruce",from:960,to:1420},{name:"fell",from:1420,to:1860},
    {name:"birch",from:1860,to:2200},{name:"bog",from:2200,to:2620},{name:"birch",from:2620,to:2860},{name:"bog",from:2860,to:3080}
  ],
  soil:{
    pines:[[92,84,48],[120,98,52]],bog:[[122,84,44],[152,104,50]],spruce:[[58,68,42],[78,78,46]],fell:[[124,94,60],[146,104,66]],birch:[[132,104,46],[158,122,54]]
  },
  shore:[58,42,30], heather:{place:"bog",x:-60,z:-40,w:560,d:420},
  fields:[],
  // Black pools between the loops of the road.
  lakes:[{x:62,z:-172,rx:50,rz:34,level:11.6},{x:-62,z:-98,rx:40,rz:25,level:12.8},{x:-262,z:-60,rx:26,rz:46,level:10},{x:215,z:-262,rx:36,rz:20,level:8.8}],
  lanes:[],
  yards:[
    ["barn",{s:3330,lat:30},0,11,.4],["shed",{s:240,lat:26},0,4,.3],["cottage",{s:290,lat:27},0,7,1.4],["shed",{s:1040,lat:-26},0,4,1.0],
    ["cottage",{s:2030,lat:-27},0,7,1.5],["shed",{s:2800,lat:-26},0,4,.6]
  ],
  jetties:[],
  logs:[[380,20,0],[394,20.4,0],[980,-20,0],[992,-20.4,0],[1290,20,0],[2100,-20,0],[2640,20,0],[2654,20.4,0]], moose:[640,-26],
  cuts:[[1020,1120,-1,7],[1230,1330,1,-8],[1870,1960,-1,-7]],
  overpasses:[],
  camps:[[330,-25,4],[1340,-26,4],[1800,26,3],[2900,26,4]],
  cars:[[1300,1340,18],[2020,2060,18.5],[24,56,-18.5],[2840,2880,-18]],
  things:[["tractor",955,-24],["tractor",2620,-24],["tower",1450,27],["tower",3060,-27]],
  crowds:[[120,160,13.8,18],[470,510,-14.2,24],[780,830,-14.4,28],[1240,1280,14,18],[1570,1620,-14.2,26],[1960,2000,-14,18],[2300,2340,14.2,24],[2500,2540,-14.2,20],[3120,3160,-14,20]],
  banners:[["bannerA",186,13.6],["bannerB",194,13.6],["bannerB",440,-14],["bannerA",448,-14],["bannerA",1540,-14],["bannerB",1548,-14],
    ["bannerB",2270,14],["bannerA",2278,14],["bannerA",2780,13.8],["bannerB",2788,13.8]],
  fences:[[200,300,17],[3290,3400,17]],
  woods:{
    pines:[.62,["pine","pine","spruceTall","pine"]],bog:[.30,["pine","birchGold","spruceTall","pine"]],spruce:[1.0,["spruceTall","spruceTall","spruceWide","pine"]],
    fell:[.34,["pine","spruceWide","birchGold","pine"]],birch:[.86,["birchGold","birchGold","rowan","spruceWide"]]
  },
  far:FOREST,
  floor:{pines:["heather","stump","rockMoss","heather"],bog:["heather","shrubRed","stump","tuft"],spruce:["stump","rockMoss","rockMoss","shrub"],
    fell:["rock","heather","rockMoss","rock"],birch:["shrubRed","shrub","rockMoss"]},
  bigRocks:"fell", grass:1, reeds:6200,
  wires:[]
};
export const THEMES={ridge,rain,frost,salmon,lynx,bear};
