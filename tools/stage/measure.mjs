// Run in a local browser at the served tools/stage/ directory, never in the game.
export async function measure(url = './ouninpohja.stage') {
  const ms = [];
  for (let i=0; i<21; ++i) {
    const start = performance.now();
    const response = await fetch(url,{cache:'no-store'});
    if (!response.ok) throw Error(response.statusText);
    const stage = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
    if (stage.version !== 1 || stage.finish <= stage.start) throw Error('Invalid stage');
    ms.push(performance.now()-start);
  }
  const first = ms.shift();
  ms.sort((a,b)=>a-b);
  return {first,median:(ms[9]+ms[10])/2,p95:ms[18]};
}
