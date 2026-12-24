// Six districts of four levels. Each district adds one rule; its last level adds the guard's tickets.
// Seeds and score targets were picked by playing every level with the bot (tools/tune.mjs).
const R=["ring",.42],B=["gum",.42],I=["ice",.45],S=["soda",.36],P=["spin",.45],H=["hole",.2];
export const WORLDS=[
  {id:"suburbs",name:"The Suburbs",rule:"Hold to stick and speed up. Let go to fly.",say:"Sir, this is a residential orbit.",levels:[
    {name:"No Loitering",count:12,gap:[7,9],guard:1.6,bump:.6,wait:true},{name:"Keep Off the Craters",count:15,gap:[8,10],guard:2.1},{name:"Picket Fences",count:17,gap:[8,11],guard:2.4,fences:.6},{name:"First Warning",count:18,gap:[8,11],guard:2.6,fences:.3,tickets:6}]},
  {id:"rings",name:"Ring Road",rule:"Land on a ring to grind it. It throws you onward.",say:"The rings are decorative.",levels:[
    {name:"Decorative Only",count:15,gap:[9,12],guard:2.4,mix:[["ring",.7]]},{name:"One Way Orbit",count:18,gap:[9,12],guard:2.7,mix:[R]},{name:"Guard Rail",count:20,gap:[10,13],guard:3,mix:[["ring",.55]],fences:.4},{name:"Second Warning",count:22,gap:[9,13],guard:3.1,mix:[R],fences:.25,tickets:5.2}]},
  {id:"gum",name:"Gum District",rule:"Gum bounces you. Hold on impact to stay.",say:"Do not chew the planets.",levels:[
    {name:"Do Not Chew",count:17,gap:[9,12],guard:2.7,mix:[["gum",.7]]},{name:"Under the Desk",count:20,gap:[10,13],guard:3,mix:[B,["ring",.2]]},{name:"Sticky Situation",count:22,gap:[10,14],guard:3.2,mix:[B],fences:.5},{name:"Final Warning",count:24,gap:[10,13],guard:3.3,mix:[B,["ring",.25]],tickets:4.8}]},
  {id:"ice",name:"Cold Storage",rule:"Ice is fast. Let go early.",say:"Slippery when illegal.",levels:[
    {name:"Slippery When Illegal",count:18,gap:[11,14],guard:3,mix:[["ice",.7]]},{name:"Freezer Aisle",count:22,gap:[11,15],guard:3.3,mix:[I,["ring",.25]]},{name:"Black Ice",count:24,gap:[12,16],guard:3.5,mix:[I,["gum",.2]],fences:.5},{name:"This Is the Final Warning",count:26,gap:[11,15],guard:3.6,mix:[I,["ring",.2]],fences:.2,tickets:4.4}]},
  {id:"soda",name:"Soda Springs",rule:"Dive in. Hold to swim to the next planet.",say:"No swimming either.",levels:[
    {name:"No Swimming",count:20,gap:[11,14],guard:3.2,mix:[["soda",.55]]},{name:"Shaken",count:24,gap:[11,15],guard:3.5,mix:[S,["gum",.25]]},{name:"Stirred",count:26,gap:[12,16],guard:3.7,mix:[S,["ice",.25]],fences:.4},{name:"We Mean It",count:27,gap:[11,15],guard:3.8,mix:[S,["ring",.25]],fences:.2,tickets:4}]},
  {id:"hq",name:"Headquarters",rule:"Spinning planets throw you. Holes take you further.",say:"You again.",levels:[
    {name:"Revolving Door",count:22,gap:[11,14],guard:3.4,mix:[["spin",.7]]},{name:"Lost and Found",count:26,gap:[11,15],guard:3.7,mix:[P,H]},{name:"Every Rule at Once",count:29,gap:[11,16],guard:3.9,mix:[["spin",.2],["hole",.1],["ring",.17],["gum",.15],["ice",.15],["soda",.13]],fences:.4,tickets:5},{name:"The Guard",count:17,gap:[10,13],guard:3.4,mix:[P,["ring",.25]],boss:true,tickets:4.5}]},
];
const TUNED={
  "1-1":[101,10000],"1-2":[201,15000],"1-3":[305,15000],"1-4":[406,20000],
  "2-1":[501,20000],"2-2":[601,25000],"2-3":[707,25000],"2-4":[802,30000],
  "3-1":[901,25000],"3-2":[1001,30000],"3-3":[1101,25000],"3-4":[1201,35000],
  "4-1":[1301,30000],"4-2":[1401,35000],"4-3":[1506,35000],"4-4":[1612,40000],
  "5-1":[1701,35000],"5-2":[1801,40000],"5-3":[1902,40000],"5-4":[2006,45000],
  "6-1":[2102,40000],"6-2":[2201,50000],"6-3":[2302,40000],"6-4":[2406,20000]};
export const LEVELS=WORLDS.flatMap((w,wi)=>w.levels.map((l,li)=>{const id=`${wi+1}-${li+1}`,[seed,target]=TUNED[id]||[1,10000];return {...l,id,world:wi,index:li,first:1,seed,target};}));
