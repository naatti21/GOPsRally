// Joins src/ and fonts/ into one self-contained index.html. Run: node ride-or-tide/build.mjs
import {readFileSync as read,writeFileSync} from "node:fs";
const at=p=>new URL(p,import.meta.url);
export function build(){
  const font=(name,file)=>`@font-face{font-family:"${name}";font-display:swap;src:url(data:font/woff2;base64,${read(at("fonts/"+file)).toString("base64")}) format("woff2")}`;
  const names={shaders:"S"},parts=[];
  for(const f of ["wave","sim","shaders","gfx","rider","audio","main"]){
    let code=read(at(`src/${f}.mjs`),"utf8").replace(/^import .*\n/gm,"");
    const out=[...code.matchAll(/^export (?:async )?(?:const|let|function) (\w+)/gm)].map(m=>m[1]);
    code=code.replace(/^export /gm,"");
    // Each file keeps its own scope and hands over only what it exports.
    parts.push(`// ---- ${f} ----\n`+(out.length?(names[f]?`const ${names[f]}`:`const {${out.join(",")}}`)+`=(()=>{\n${code}return {${out.join(",")}};\n})();`:`{\n${code}}`));
  }
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Ride or Tide</title>
<meta name="claude:search" content="Ride or Tide is an arcade surfing game for phone and desktop browsers. The player carves a breaking 3D wave, launches off the lip, spins, flips, glides with a wingsuit and rides inside the tube in 75-second runs at three spots: a sunny morning, a sunset pier and a plasma wave by a ringed planet.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#06303a">
<style>
${font("Knewave","knewave.woff2")}
${font("Barlow Condensed","barlow-condensed-600.woff2")}
${read(at("src/style.css"),"utf8")}</style></head><body>
${read(at("src/page.html"),"utf8")}<script type="module">
${parts.join("\n")}
</script></body></html>
`;
}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)writeFileSync(at("index.html"),build());
