// Computer against computer. Prints round length, chute and claw counts and the win rate of every toy.
import { createMatch, step } from '../js/sim.js';
import { IDS } from '../js/toys.js';
const N = +process.argv[2] || 400, win = {}, n = {}, dmg = {}, heal = {}, len = []; let prizes = 0, clawed = 0, esc = 0, rounds = 0, t0 = Date.now(), late = 0;
for (const k of IDS) win[k] = n[k] = dmg[k] = heal[k] = 0;
for (let i = 0; i < N; i++) {
  const pick = o => { const p = [...IDS], r = []; let x = (o * 2654435761) >>> 0; for (let j = 0; j < 3; j++) { x = (x * 1103515245 + 12345) >>> 0; r.push(p.splice((x >>> 8) % p.length, 1)[0]); } return r; };
  const teams = [pick(i * 2 + 1), pick(i * 2 + 2)], s = createMatch({ teams, seed: i + 1, skill: [.7, .7], wins: 1 });
  let g = 0; while (s.phase !== 'over' && g++ < 60 * 200) { step(s); s.events.length = 0; }
  if (s.phase !== 'over') { console.log('stuck', teams, s.units.map(u => [u.hp, u.x, u.y, u.z, u.act?.id])); process.exit(1); }
  for (const u of s.units) if (![u.x, u.y, u.z, u.hp].every(Number.isFinite)) throw new Error('NaN ' + u.kind);
  rounds++; len.push(s.time); if (s.time > 75) late++; prizes += s.stats.prizes; clawed += s.stats.clawed; esc += s.stats.escapes;
  teams.forEach((T, t) => T.forEach((k, j) => { n[k]++; if (s.roundWinner === t) win[k]++; dmg[k] += s.units[t * 3 + j].done.dmg; heal[k] += s.units[t * 3 + j].done.heal; }));
}
len.sort((a, b) => a - b);
console.log(`${rounds} rounds, ${((Date.now() - t0) / rounds).toFixed(0)} ms each; length p10 ${len[rounds * .1 | 0].toFixed(0)} median ${len[rounds >> 1].toFixed(0)} p90 ${len[rounds * .9 | 0].toFixed(0)} s, overtime ${late}; per round: chute ${(prizes / rounds).toFixed(2)}, clawed ${(clawed / rounds).toFixed(2)}, escaped ${(esc / rounds).toFixed(2)}`);
for (const k of IDS) console.log(k.padEnd(9), (100 * win[k] / n[k]).toFixed(0) + ' %', 'dmg', (dmg[k] / n[k]).toFixed(0), 'heal', (heal[k] / n[k]).toFixed(0));
