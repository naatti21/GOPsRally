// Simple stand-ins for a person: one mashes everything, one repeats one string, one blocks and answers. How far does each get in the cup?
// node tests/masher.mjs 60
import { createMatch, step, press, active, foe, dist } from '../js/sim.js'; import { IDS, CUP } from '../js/toys.js';
const N = +process.argv[2] || 60; let R = 7; const rnd = () => (R = R * 48271 % 2147483647) / 2147483647;
const walk = (u, v, k) => { const d = dist(u, v) || 1; u.mx = (v.x - u.x) / d * k; u.mz = (v.z - u.z) / d * k; };
const PLAY = {
  mash: (s, u, v, b) => { walk(u, v, 1); if ((b.t -= 1 / 60) < 0) { b.t = .16 + rnd() * .12; press(u, 'ppkkgs'[rnd() * 6 | 0]); } },
  punch: (s, u, v, b) => { walk(u, v, 1); if ((b.t -= 1 / 60) < 0) { b.t = .18; press(u, 'p'); } },
  kicks: (s, u, v, b) => { walk(u, v, 1); if ((b.t -= 1 / 60) < 0) { b.t = .18; press(u, 'k'); } },
  grabs: (s, u, v, b) => { walk(u, v, 1); if ((b.t -= 1 / 60) < 0) { b.t = .3; press(u, 'g'); } },
  think: (s, u, v, b) => { const d = dist(u, v), a = v.act; b.see = a && a.id !== 'grab' && d < 2.4 ? (b.see || 0) + 1 / 60 : 0; u.block = b.see > .17 && !u.act; walk(u, v, u.block ? 0 : 1); if ((b.t -= 1 / 60) < 0 && !u.block) { b.t = .2; press(u, v.guard ? 'g' : v.down > 0 ? 'g' : s.meter[0] >= 1 && rnd() < .4 ? 's' : u.act?.n === 2 || rnd() < .25 ? 'k' : 'p'); } },
};
for (const [n, play] of Object.entries(PLAY)) { const out = []; for (const c of CUP) { let w = 0, T = 0; for (let i = 0; i < N; i++) { const p = [...IDS].map(x => [rnd(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]).slice(0, 3), s = createMatch({ teams: [p, c.team], seed: i + 1, skill: [.6, c.skill], power: [1, .82 + c.skill * .24] }), b = { t: 0 }; s.control = 0; for (let k = 0; k < 24000 && s.phase !== 'done'; k++) { const u = active(s, 0); play(s, u, foe(s, u), b); step(s); s.events.length = 0; } if (s.winner === 0) w++; T += s.time; } out.push(`${String(Math.round(w / N * 100)).padStart(3)} % ${(T / N).toFixed(0)} s`); } console.log(n.padEnd(6), out.join('   ')); }
