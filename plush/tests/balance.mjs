// Computer against computer: how long matches last, what happens in them, and which toys win.
// node tests/balance.mjs 200 [skill] [skill of the other side]
import { createMatch, step } from '../js/sim.js'; import { IDS } from '../js/toys.js';
const N = +process.argv[2] || 100, k = +(process.argv[3] ?? .7), k2 = +(process.argv[4] ?? k), T = {}, L = [], sum = {}; for (const i of IDS) T[i] = { duel: 0, won: 0, dmg: 0, taken: 0 }; let a = 0, late = 0;
const t0 = performance.now(); let R = 1; const rnd = () => (R = R * 48271 % 2147483647) / 2147483647;
for (let n = 0; n < N; n++) {
  const p = [...IDS].map(i => [rnd(), i]).sort((x, y) => x[0] - y[0]).map(x => x[1]), s = createMatch({ teams: [p.slice(0, 3), p.slice(3, 6)], seed: n + 1, skill: [k, k2] }); let end = false;
  for (let i = 0; i < 60 * 400 && !end; i++) { step(s); for (const e of s.events) { if (e.type === 'ko' && e.by >= 0) { T[s.units[e.u].kind].duel++; T[s.units[e.by].kind].duel++; T[s.units[e.by].kind].won++; } if (e.type === 'done') end = true; } s.events.length = 0; for (const u of s.units) if (!Number.isFinite(u.x + u.y + u.z + u.hp + u.gas)) throw new Error('not a number: ' + JSON.stringify(u)); }
  if (!end) { console.log('no end', n, s.phase, s.units.map(u => [u.kind, u.hp | 0, u.away, u.act?.id, u.heldBy].join())); continue; }
  if (s.winner === 0) a++; if (s.late) late++; L.push(s.time); for (const q in s.stats) sum[q] = (sum[q] || 0) + s.stats[q]; for (const u of s.units) { T[u.kind].dmg += u.done.dmg; T[u.kind].taken += u.max - u.hp; }
}
L.sort((x, y) => x - y); console.log(`${L.length} matches, ${((performance.now() - t0) / N).toFixed(0)} ms each; length p10 ${L[N * .1 | 0]?.toFixed(0)} median ${L[N >> 1]?.toFixed(0)} p90 ${L[N * .9 | 0]?.toFixed(0)} s, late ${late}, first side won ${(a / N * 100).toFixed(0)} %`);
console.log('per match:', Object.entries(sum).map(([q, v]) => `${q} ${(v / N).toFixed(1)}`).join(', '));
for (const i of IDS) console.log(i.padEnd(9), String(Math.round(T[i].won / T[i].duel * 100)).padStart(3), '% of duels, dealt/taken', (T[i].dmg / T[i].taken).toFixed(2));
