// One stretch of the replay as pairs of pictures, A in one file and C (or another look) in the other.
//   node tests/film.mjs <built folder> <frames folder> <from s> <pictures, 30 a second> [width] [height] [scale] [look 1|2]
import {writeFile,mkdir} from "node:fs/promises";
import {openStage,bytes} from "./harness.mjs";
const [folder,out,from,count,width=390,height=844,scale=1,look=2]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const {page,errors,close}=await openStage(folder,{width:+width,height:+height,scale:+scale});
await page.evaluate(s=>{stage.renderer.setLook(2);stage.to(s);},+from); // C alone keeps its helicopter flying
for(let i=0;i<+count;i++){
  const pair=await page.evaluate(look=>{stage.step(4);return [stage.url(0,"image/jpeg",.93),stage.url(look,"image/jpeg",.93)];},+look);
  const n=String(i).padStart(4,"0");
  await writeFile(`${out}/A${n}.jpg`,bytes(pair[0]));await writeFile(`${out}/${"ABC"[look]}${n}.jpg`,bytes(pair[1]));
}
if(errors.length)throw Error(errors.join());
await close();
