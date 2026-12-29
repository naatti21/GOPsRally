// A, B and C of one moment: node tests/looks.mjs <built folder> <output folder> s,s [width] [height] [scale] [car] [hero|chase]
import {writeFile,mkdir} from "node:fs/promises";
import {openStage,bytes} from "./harness.mjs";
const [folder,out,list,width=390,height=844,scale=1,car="kettu",mode="chase"]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const {page,errors,close}=await openStage(folder,{width:+width,height:+height,scale:+scale});
for(const s of list.split(",").map(Number)){
  const all=await page.evaluate(([s,car,mode])=>{stage.renderer.setCar(car);stage.renderer.setLook(2);stage.to(s);return [0,1,2].map(n=>{stage.draw(n,undefined,mode);return [stage.canvas.toDataURL(),stage.renderer.stats.vertices];});},[s,car,mode]);
  for(const [i,name] of ["A","B","C"].entries())await writeFile(`${out}/${width}-${s}-${car}-${mode}-${name}.png`,bytes(all[i][0]));
  console.log(s,all.map(a=>a[1]).join(" / "),"vertices");
}
await close();if(errors.length)throw Error(errors.join());
