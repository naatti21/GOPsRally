// How hard is each cup fight for three computer friends of the player's helpers' level (0.62)?
import { createMatch, step } from '../js/sim.js'; import { CUP, IDS } from '../js/toys.js';
const N = +process.argv[2] || 60;
for (const c of CUP) { let w = 0; for (let i = 0; i < N; i++) { const p = [...IDS].sort((a, b) => ((i * 7919 + a.charCodeAt(0) * 31 + a.length * 17) % 97) - ((i * 7919 + b.charCodeAt(0) * 31 + b.length * 17) % 97)).slice(0, 3); const s = createMatch({ teams: [p, c.team], seed: i + 5, skill: [.62, c.skill], power: [1, .8 + c.skill * .22], wins: 1 }); while (s.phase !== 'over') { step(s); s.events.length = 0; } w += s.roundWinner === 0; } console.log(c.name.padEnd(20), Math.round(100 * w / N) + ' % rounds won'); }
