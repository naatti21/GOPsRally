// A/B pictures: node tests/shots.mjs <built folder> <output folder> s,s,s [width] [height] [scale] [night]
import {writeFile,mkdir} from "node:fs/promises";
import {openStage,bytes} from "./harness.mjs";
const [folder,out,list,width=390,height=844,scale=1,night]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const {page,errors,close}=await openStage(folder,{width:+width,height:+height,scale:+scale,night:night==="night"});
for(const s of list.split(",").map(Number)){
  const pair=await page.evaluate(s=>{stage.to(s);return [stage.url(false),stage.url(true)];},s);
  for(const [i,name] of ["A","B"].entries())await writeFile(`${out}/${width}-${s}${night?"-night":""}-${name}.png`,bytes(pair[i]));
}
console.log(await page.evaluate(()=>({...stage.renderer.stats})),errors);
await close();
