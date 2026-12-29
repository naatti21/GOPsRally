// One stretch of the replay as pairs of pictures, A on the left and B on the right.
//   node tests/film.mjs <built folder> <frames folder> <from s> <pictures, 30 a second> [width] [height] [scale]
import {writeFile,mkdir} from "node:fs/promises";
import {openStage,bytes} from "./harness.mjs";
const [folder,out,from,count,width=390,height=844,scale=1]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const {page,errors,close}=await openStage(folder,{width:+width,height:+height,scale:+scale});
await page.evaluate(s=>stage.to(s),+from);
for(let i=0;i<+count;i++){
  const pair=await page.evaluate(()=>{stage.step(4);return [stage.url(false,"image/jpeg",.93),stage.url(true,"image/jpeg",.93)];});
  const n=String(i).padStart(4,"0");
  await writeFile(`${out}/A${n}.jpg`,bytes(pair[0]));await writeFile(`${out}/B${n}.jpg`,bytes(pair[1]));
}
if(errors.length)throw Error(errors.join());
await close();
