// Joins src/ and fonts/ into one self-contained index.html. Run: node pull-up/build.mjs
import {readFileSync as read,writeFileSync} from "node:fs";
const at=p=>new URL(p,import.meta.url);
export function build(){
  const font=(name,file)=>`@font-face{font-family:"${name}";font-display:swap;src:url(data:font/woff2;base64,${read(at("fonts/"+file)).toString("base64")}) format("woff2")}`;
  const parts=[];
  for(const f of ["world","sim","courses","gfx","audio","main"]){
    let code=read(at(`src/${f}.mjs`),"utf8").replace(/^import .*\n/gm,"");
    const out=[...code.matchAll(/^export (?:async )?(?:const|let|class|function\*?) (\w+)/gm)].map(m=>m[1]);
    code=code.replace(/^export /gm,"");
    // Each file keeps its own scope and hands over only what it exports.
    parts.push(`// ---- ${f} ----\n`+(out.length?`const {${out.join(",")}}`+`=(()=>{\n${code}return {${out.join(",")}};\n})();`:`{\n${code}}`));
  }
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Pull Up</title>
<meta name="claude:search" content="Pull Up is a 3D wingsuit flying game for phone and desktop browsers. The player jumps from a snowy summit at sunset, dives through a sea of cloud into a narrow canyon, skims pine trees and lands by a lake, scoring for flying close to rock, trees and bridges. Modes: The Line, Gates with timed ring courses, Nerve, and Free flight.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#22406f">
<style>
${font("Barlow Condensed","barlow-condensed-600.woff2")}
${read(at("src/style.css"),"utf8")}</style></head><body>
${read(at("src/page.html"),"utf8")}<script type="module">
${parts.join("\n")}
</script></body></html>
`;
}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href)writeFileSync(at("index.html"),build());
