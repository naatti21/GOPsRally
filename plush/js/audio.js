// All sound is made on the spot: thumps, squeakers, plastic, glass, a claw motor and a small arcade band.
let ac, master, music, fxBus, noise, on = true, timer = 0, step = 0, next = 0, mood = 0;
const rnd = (a, b) => a + Math.random() * (b - a);
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; const out = ac.createGain(); out.gain.value = .8; master.connect(out).connect(ac.destination);
  fxBus = ac.createGain(); fxBus.gain.value = on ? .9 : 0; fxBus.connect(master); music = ac.createGain(); music.gain.value = on ? .3 : 0; music.connect(master);
  const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = b;
  next = ac.currentTime + .1; clearInterval(timer); timer = setInterval(band, 60);
}
export function setSound(v) { on = v; if (ac) { fxBus.gain.value = v ? .9 : 0; music.gain.value = v ? .3 : 0; } }
export function quiet(v) { if (ac) v ? ac.suspend() : ac.resume(); }
export const setMood = m => { mood = m; };

function tone(type, f0, f1, dur, vol, at = 0, bus = fxBus, a = .004) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02); return o; }
function hiss(type, f0, f1, q, dur, vol, at = 0, bus = fxBus) { const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .8); s.stop(t + dur + .02); }
const S = {
  thump: p => { tone('sine', 150 + p * 20, 48, .13 + p * .05, .5 + p * .2); hiss('lowpass', 900, 200, .7, .09 + p * .03, .35 + p * .12); },
  squeak: (size = 1) => { const f = rnd(850, 1150) / size; tone('triangle', f * .8, f * 1.5, .06, .16); tone('triangle', f * 1.5, f * .7, .1, .13, .06); },
  slap: () => { hiss('bandpass', 1900, 700, 1.2, .07, .6); tone('sine', 210, 90, .07, .3); },
  smack: p => { hiss('bandpass', 2600 - p * 500, 900, .9, .05 + p * .02, .35 + p * .16); tone('triangle', 320 - p * 60, 90, .06 + p * .02, .3); },
  block: () => { hiss('lowpass', 1400, 400, .8, .07, .5); tone('sine', 240, 130, .08, .4); },
  parry: () => { for (const f of [1320, 1980, 2640]) tone('sine', f, f * 1.01, .4, .09); hiss('highpass', 4000, 2500, 1, .08, .2); },
  special: () => { tone('sawtooth', 110, 440, .28, .1); hiss('bandpass', 500, 3200, 1.2, .28, .25); tone('sine', 70, 45, .35, .6); },
  whoosh: p => hiss('bandpass', 380, 1100 + p * 500, 1.4, .16, .12 + p * .1),
  clack: () => { tone('square', rnd(1300, 1900), 700, .025, .06); hiss('highpass', 3000, 2000, 1, .03, .1); },
  glass: () => { tone('sine', 130, 60, .3, .6); for (const f of [523, 811, 1220]) tone('sine', f, f * .98, .35, .05); hiss('lowpass', 1500, 300, 1, .18, .4); },
  boing: () => { const o = tone('sine', 190, 430, .32, .3), l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 26; g.gain.value = 45; l.connect(g).connect(o.frequency); l.start(); l.stop(ac.currentTime + .4); },
  rip: () => { for (let i = 0; i < 7; i++) hiss('bandpass', 1600 + i * 260, 1500, 3, .035, .3, i * .028); },
  slam: () => { tone('sine', 110, 32, .4, .9); hiss('lowpass', 700, 120, .8, .28, .6); },
  clank: () => { for (const f of [410, 633, 977]) tone('triangle', f, f * .96, .22, .12); tone('sine', 120, 50, .15, .5); },
  motor: d => { const o = tone('sawtooth', 92, 118, d, .045); o.detune.value = 8; tone('square', 46, 58, d, .03); },
  pop: () => tone('sine', 420, 980, .06, .2), soft: () => hiss('lowpass', 600, 300, 1, .12, .3),
  alarm: () => { for (let i = 0; i < 4; i++) { tone('square', 740, 740, .1, .06, i * .28); tone('square', 554, 554, .1, .06, i * .28 + .14); } },
  tick: () => tone('square', 660, 640, .07, .1), go: () => { for (const f of [523, 659, 784, 1046]) tone('square', f, f, .35, .05); },
  coin: () => { tone('square', 988, 988, .07, .08); tone('square', 1319, 1319, .3, .08, .07); },
  tink: () => { tone('sine', 2100, 2060, .18, .1); tone('sine', 3150, 3100, .1, .05); },
  bell: () => { tone('square', 1560, 1540, .09, .06); for (const f of [780, 1175, 1960]) tone('sine', f, f * .995, .4, .1); tone('sine', 160, 70, .12, .5); },
  dizzy: () => { for (let i = 0; i < 5; i++) tone('sine', 1250 - i * 120, 1050 - i * 120, .13, .13, i * .1); },
  lift: () => { tone('triangle', 180, 520, .26, .25); hiss('bandpass', 500, 1500, 1.5, .22, .14); },
  prize: () => [784, 988, 1175, 1568, 1175, 1568].forEach((f, i) => tone('square', f, f, .11, .07, i * .08)),
  win: () => [523, 523, 523, 698, 880, 784, 698, 1046].forEach((f, i) => { tone('square', f, f, .2, .07, i * .13); tone('triangle', f / 2, f / 2, .2, .12, i * .13); }),
  lose: () => [440, 415, 392, 330, 262].forEach((f, i) => tone('triangle', f, f * .97, .28, .16, i * .2)),
  cheer: () => { hiss('bandpass', 900, 1300, .7, 1.1, .16); hiss('bandpass', 1500, 1000, .9, .8, .1, .1); }, ui: () => tone('triangle', 520, 700, .05, .16), heal: () => { hiss('lowpass', 500, 900, 1, .1, .25); tone('sine', 500, 760, .12, .12); },
};
export const names = Object.keys(S);
export const play = (n, ...a) => { if (ac && on && ac.state === 'running') S[n](...a); };

// oom-pah funk in D minor; `mood` 1 adds drums and lead for the fight
const BASS = [38, 0, 50, 38, 0, 41, 43, 0, 38, 0, 50, 45, 0, 43, 41, 36, 34, 0, 46, 34, 0, 38, 41, 0, 33, 0, 45, 33, 0, 37, 40, 43];
const LEAD = [0, 0, 69, 0, 72, 0, 74, 77, 0, 74, 0, 72, 69, 0, 0, 0, 0, 0, 70, 0, 74, 0, 77, 79, 0, 77, 0, 76, 73, 0, 69, 0], CH = [[62, 65, 69], [62, 65, 69], [58, 62, 65], [57, 61, 64]];
const hz = n => 440 * 2 ** ((n - 69) / 12);
function band() {
  if (ac.state !== 'running' || !on) { next = ac.currentTime + .1; return; }
  const beat = 60 / (mood > 1 ? 138 : 118) / 4;
  while (next < ac.currentTime + .18) {
    const at = next - ac.currentTime, i = step % 32, bar = step >> 3 & 3, B = BASS[i]; if (at < -.1) { next = ac.currentTime + .05; continue; }
    if (B) { tone('triangle', hz(B), hz(B), .16, .55, at, music); tone('square', hz(B), hz(B), .09, .1, at, music); }
    if (i % 4 === 2) for (const n of CH[bar]) tone('square', hz(n), hz(n), .06, .06, at, music, .002);
    if (mood) { if (i % 8 === 0 || i % 16 === 10) tone('sine', 140, 45, .14, .8, at, music); if (i % 8 === 4) hiss('bandpass', 1800, 1200, .7, .11, .45, at, music); if (i % 2 === 0) hiss('highpass', 7000, 7000, 1, .03, .13, at, music); const L = LEAD[i]; if (L && (step >> 5) % 4 > 0) tone('sawtooth', hz(L), hz(L), .13, .1, at, music, .01); }
    else if (i % 4 === 0) hiss('highpass', 6000, 6000, 1, .04, .1, at, music);
    step++; next += beat;
  }
}
