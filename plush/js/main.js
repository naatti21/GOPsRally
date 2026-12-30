import * as THREE from '../vendor/three.module.min.js';
import { createMatch, step, press, pick, lean, dist, active, foe, tag, canTag, can, wrap, DT, BARS, TAG } from './sim.js';
import { TOYS, IDS, SKILLS, CUP } from './toys.js';
import { MOVES } from './moves.js';
import { Plush, pattern, setShells, shared } from './plush.js';
import { Animator } from './anim.js';
import { buildArena } from './arena.js';
import { Fx, PUFF, STAR, THREAD, DUST } from './fx.js';
import { Floor } from './floor.js';
import { icon } from './icons.js';
import * as snd from './audio.js';

const VERSION = '0.3.4';
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), DEBUG = Q.has('debug');
const TEAM = ['#1f9fff', '#f0322c'], touch = matchMedia('(pointer:coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get: () => { try { return JSON.parse(localStorage.getItem('stuffing') || '{}'); } catch { return {}; } }, set: o => { try { localStorage.setItem('stuffing', JSON.stringify({ ...store.get(), ...o })); } catch { /* private mode */ } } };
const save = store.get();

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: DEBUG });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .3, 90);
const LEVELS = [[5, 1.25], [7, 1.6], [9, 2], [12, 2.5], [15, 3]]; let level = Q.has('q') ? +Q.get('q') : touch ? 2 : 3;
function setLevel(n) { level = Math.max(0, Math.min(LEVELS.length - 1, n)); setShells(LEVELS[level][0]); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LEVELS[level][1])); size(); }
let W = 1, H = 1, portrait = false;
function size() { W = innerWidth; H = innerHeight; portrait = H > W * 1.05; renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); document.body.classList.toggle('portrait', portrait); }
let arena, fx, floor;

// ---------- pictures of the toys, taken by the same renderer ----------
const pics = { face: {} };
async function photograph(progress) {
  const S = 512, r = renderer, s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 30), shot = document.createElement('canvas'); shot.width = shot.height = 224; const g = shot.getContext('2d'); g.imageSmoothingQuality = 'high';
  s.environment = scene.environment; s.environmentIntensity = .5; s.add(new THREE.HemisphereLight('#fff4e2', '#7a5a50', .9)); const d = new THREE.DirectionalLight('#fff', 2.3); d.position.set(-3, 4, 4); s.add(d); r.setPixelRatio(1); r.setSize(S, S, false); setShells(16); shared.uSolid.value = 1; r.setClearColor(0, 0);
  const rest = { speed: 0, vx: 0, vz: 0, vy: 0, yaw: 0, state: 'free', ground: true, hp: 1, fury: 0 };
  for (const [i, k] of IDS.entries()) {
    const t = new Plush(k, 0, '#ffd9a0'); s.add(t.group); const a = new Animator(t); for (let j = 0; j < 20; j++) a.update(1 / 60, { ...rest, calm: true });
    const hy = t.p.bones.head[2] * t.S.scale; c.position.set(.9, hy + .5, 4.6); c.lookAt(0, hy + .26, 0); r.render(s, c); g.clearRect(0, 0, 224, 224); g.drawImage(r.domElement, 0, 0, 224, 224); pics.face[k] = shot.toDataURL('image/png');
    s.remove(t.group); t.dispose(); progress((i + 1) / IDS.length); await new Promise(r => setTimeout(r));
  }
  shared.uSolid.value = 0;
}

// ---------- game state ----------
let mode = 'load', M = null, cast = [], team = (save.team || []).filter(k => TOYS[k]).slice(0, 3), look = 'bear', cup = null, foesNow = CUP[0], paused = false, acc = 0, slow = 0, stop = 0, shake = 0, punch = 0, lesson = null, demo = null;
const me = () => active(M, 0);

function clearCast() { for (const c of cast) { scene.remove(c.p.group); c.p.dispose(); } cast = []; }
function makeCast(list) { clearCast(); cast = list.map(([k, t]) => { const p = new Plush(k, t, TEAM[t]); scene.add(p.group); return { p, a: new Animator(p), yaw: 0, jolt: 0, react: 'high', side: 1, x: null }; }); }
function startMatch(mine, enemy, opts) { M = createMatch({ teams: [mine, enemy], seed: Math.random() * 1e9 | 0, ...opts }); makeCast(M.units.map(u => [u.kind, u.team])); M.units.forEach((u, i) => { cast[i].yaw = u.yaw; }); acc = slow = stop = 0; cv.fresh = true; document.body.classList.remove('fatal'); }
const attract = () => { const p = [...IDS].sort(() => Math.random() - .5); startMatch(p.slice(0, 3), p.slice(3, 6), { skill: [.75, .75] }); M.phaseT = 1.6; };

function go(m) {
  mode = m; document.body.dataset.mode = m; paused = false; if (m !== 'fight') endLesson(); $('pause').hidden = true; document.body.classList.remove('fatal'); snd.setMood(m === 'fight' ? 1 : 0);
  if (m === 'title') { attract(); $('cupBtn').querySelector('small').textContent = save.cup > 0 && save.cup < CUP.length ? `Fight ${save.cup + 1} of ${CUP.length}` : save.crowns ? `Won ${save.crowns} time${save.crowns > 1 ? 's' : ''}` : 'Five teams, one belt'; }
  if (m === 'pick') { M = null; drawPick(); stage(); }
  if (m === 'fight') hud();
}

// ---------- choosing the team ----------
function stage() { makeCast((team.includes(look) || !team.length && look ? team.length ? team : [look] : team.length < 3 ? [...team, look] : [look]).map(k => [k, 0])); showOff('a'); }
// the toy you look at performs its two specials in turn
const SHOWN = { hug: 1.4, flop: 1.5, yank: 1, spin: 1.5, chomp: 1.5, slapstorm: 1.3, stampede: 1.3, headhop: 1.2 };
function showOff(key) { const i = cast.findIndex(c => c.p.kind === look); if (i < 0) return demo = null; const id = TOYS[look][key]; demo = { i, id, key, t: -.35, dur: SHOWN[id] ?? MOVES[id].dur }; for (const b of document.querySelectorAll('.skill')) b.classList.toggle('on', b.dataset.s === key); }
function drawPick() {
  $('grid').innerHTML = IDS.map(k => `<button data-k="${k}" class="toy" aria-pressed="${team.includes(k)}"><img src="${pics.face[k]}" alt=""><b>${TOYS[k].name}</b></button>`).join('');
  const t = TOYS[look], bar = (n, v) => `<i>${n}</i><span class="bar"><span style="width:${v}%"></span></span>`;
  $('card').innerHTML = `<h2>${t.name}</h2><p class="role">${t.species}, ${t.role.toLowerCase()}</p><p class="line">${t.line}</p><div class="stats">${bar('Stuffing', (t.hp - 140) / 90 * 100)}${bar('Speed', (t.speed - 3.6) / 2.6 * 100)}${bar('Weight', (t.mass - .4) / 1.4 * 100)}</div>${['a', 'b'].map(s => `<button class="skill" data-s="${s}"><span>${icon(t[s])}</span><p><b>${SKILLS[t[s]].name}<u>${s === 'a' ? '1 bar' : '2 bars, pull back'}</u></b>${SKILLS[t[s]].text}</p></button>`).join('')}<p class="fin">Finishing move: <b>${t.fatal}</b></p>`;
  $('slots').innerHTML = [0, 1, 2].map(i => team[i] ? `<button data-slot="${i}" aria-label="Remove ${TOYS[team[i]].name}"><img src="${pics.face[team[i]]}" alt=""></button>` : '<span></span>').join('');
  $('ready').disabled = team.length < 3; $('ready').textContent = team.length < 3 ? `Pick ${3 - team.length} more` : 'Fight!';
  $('against').innerHTML = `<b>${foesNow.name}</b>${foesNow.team.map(k => `<img src="${pics.face[k]}" alt="${TOYS[k].name}">`).join('')}`;
}
$('grid').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, had = team.includes(k); if (had && look === k) team = team.filter(x => x !== k); else if (!had && team.length < 3) team.push(k); look = k; snd.play('squeak', TOYS[k].r * 1.7); drawPick(); $('grid').querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }); stage(); const c = cast[team.indexOf(k)]; if (c) c.pop = 1; };
$('card').onclick = e => { const b = e.target.closest('.skill'); if (b) { snd.play('ui'); showOff(b.dataset.s); } };
$('slots').onclick = e => { const b = e.target.closest('button'); if (!b) return; team.splice(+b.dataset.slot, 1); snd.play('ui'); drawPick(); stage(); };
$('ready').onclick = () => { if (team.length < 3) return; save.team = team; store.set({ team }); snd.play('coin'); begin(); };
$('back').onclick = () => { snd.play('ui'); go('title'); };

function begin() {
  if (!(save.learnt >= 3)) return learn(begin);
  const k = foesNow.skill; startMatch(team, foesNow.team, { skill: [.6, k], power: [1, .82 + k * .24] }); M.control = 0; go('fight'); say(foesNow.name, 1.5, 'small');
}

// ---------- practice: one thing at a time, against a toy that holds still ----------
const STEPS = [
  { t: 'Move', d: () => touch ? 'Put your thumb on the ring and drag. You can go any way, and you always face the other toy.' : 'W A S D. You can go any way, and you always face the other toy.', start: L => { L.way = 0; }, ok: L => { const u = me(); L.way += Math.hypot(u.vx, u.vz) / 60; return L.way > 4.5; } },
  { t: 'Punch, punch, punch', d: () => `Walk up close and press Punch${touch ? '' : ' (J)'} three times.`, tip: 'bP', ok: L => L.did === 'hook' },
  { t: 'Punch, punch, kick', d: () => 'Change button on the way and the string ends in another move.', tip: 'bK', ok: L => L.did === 'round' },
  { t: 'Uppercut', d: () => 'Pull back, away from the other toy, and press Punch. Hit again while it is in the air.', tip: 'bP', ok: L => L.air },
  { t: 'Block', d: n => `${n} punches now. Hold Block${touch ? '' : ' (I)'} and take three.`, tip: 'bBlock', start: L => { L.blocks = 0; }, tick: L => { const v = foe(M, me()); if ((L.w = (L.w ?? 1) - 1 / 60) < 0) { L.w = 1.3; if (dist(me(), v) < 2.1) press(v, 'p'); } const d = dist(me(), v), k = d > 1.6 ? .7 : 0; v.mx = (me().x - v.x) / d * k; v.mz = (me().z - v.z) / d * k; }, ok: L => L.blocks >= 3 },
  { t: 'Grab', d: n => `${n} blocks now, so punches do little. Grab${touch ? '' : ' (L)'} goes straight through a block.`, tip: 'bG', start: L => { L.did = ''; }, tick: () => { foe(M, me()).block = true; }, ok: L => L.did === 'slam' || L.did === 'suplex' },
  { t: 'Ground and pound', d: () => 'A toy on its back: stand over it and press Grab again to sit on it. Then punch.', tip: 'bG', tick: L => { const v = foe(M, me()); if (v.heldBy === -1 && v.down > 0 && v.ground) v.down = Math.max(v.down, .4); else if (v.heldBy === -1 && v.ground && can(v) && (L.lie = (L.lie ?? 0) + 1 / 60) > 1) { L.lie = 0; v.down = 1; } v.esc = Math.min(v.esc, .5); }, ok: () => me().act?.id === 'mount' && me().act.hits >= 3 },
  { t: 'Roll', d: () => touch ? 'Flick your thumb quickly across the left side. A roll goes through any strike.' : 'Space, with a direction. A roll goes through any strike.', start: L => { L.did = ''; }, ok: L => L.did === 'dodge' },
  { t: 'Special', d: () => `The orange button${touch ? '' : ' (U)'}. It uses the orange bars, and fighting fills them. Pull back and it gives your second one.`, tip: 'bS', start: () => { M.meter[0] = BARS; }, tick: () => { M.meter[0] = Math.max(M.meter[0], 2); }, ok: L => L.special },
  { t: 'Change places', d: () => touch ? 'Tap a toy in your corner, top left. The one that rests gets some life back.' : 'Press 1 or 2 to swap with your corner. The one that rests gets some life back.', start: () => { M.tagT[0] = 0; }, ok: L => L.tagged },
  { t: 'That is all of it', d: () => 'Tear all three. When the last one sees stars, press the orange button and finish it.', start: L => { L.end = 4; }, ok: L => (L.end -= 1 / 60) <= 0 },
];
function learn(then) {
  const mine = team.length === 3 ? team : ['bear', 'rabbit', 'monkey']; startMatch(mine, ['dino', 'penguin', 'turtle'], { skill: [.3, .2] }); M.control = 0; go('fight'); M.phaseT = 1.7;
  lesson = { i: -1, then, did: '' }; document.body.classList.add('lesson'); $('lesson').hidden = false; nextStep();
}
const tip = id => { for (const b of document.querySelectorAll('.act')) b.classList.toggle('tip', b.id === id); };
function nextStep() { const L = lesson; if (L.i >= 0) snd.play('go'); L.i++; const S = STEPS[L.i]; if (!S) { learnt(); return; } S.start?.(L); tip(S.tip); $('lesson').querySelector('b').textContent = S.t; $('lesson').querySelector('p').textContent = S.d(foe(M, me()).def.name); }
function learnt() { save.learnt = 3; store.set({ learnt: 3 }); const f = lesson?.then; endLesson(); f?.(); }
function endLesson() { lesson = null; tip(''); document.body.classList.remove('lesson'); $('lesson').hidden = true; }
function teach() {
  const L = lesson, v = foe(M, me()); M.time = 0; if (M.phase !== 'fight') return; v.brain.off = 'led'; v.block = false; v.mx = v.mz = 0;
  for (const u of M.units) { if (u.hp < u.max * .5) u.hp = u.max * .5; if (u === v) u.gas = Math.max(u.gas, 60); } STEPS[L.i].tick?.(L); if (STEPS[L.i].ok(L)) nextStep();
}
$('skip').onclick = learnt;
$('learnBtn').onclick = () => { snd.unlock(); snd.play('coin'); learn(() => go('title')); };
$('cupBtn').onclick = () => { snd.unlock(); snd.play('coin'); cup = save.cup >= CUP.length ? 0 : save.cup || 0; foesNow = CUP[cup]; go('pick'); };
$('quickBtn').onclick = () => { snd.unlock(); snd.play('coin'); cup = null; const p = [...IDS].sort(() => Math.random() - .5).slice(0, 3); foesNow = { name: 'Whoever Was There', team: p, skill: .5 }; go('pick'); };

// ---------- fight screen ----------
let H$ = { last: {} };
const set = (el, key, v, f, a) => { if (H$.last[key] !== v) { H$.last[key] = v; f(el, v, a); } };
function hud() {
  for (const t of [0, 1]) { const u = active(M, t), rest = M.units.filter(o => o.team === t && o !== u); $(t ? 'them' : 'us').innerHTML = `<h3>${u.def.name}</h3><div class="life"><i class="lag"></i><i class="soft"></i><i class="hp"></i></div><div class="gas"><i></i></div><div class="corner">${rest.map(o => `<button class="mate" data-u="${o.id}" ${t ? 'disabled' : `aria-label="Bring in ${o.def.name}"`}><img src="${pics.face[o.kind]}" alt=""><u><i></i></u></button>`).join('')}<div class="meter"><i></i><i></i><i></i></div></div>`; }
  H$ = { last: {}, side: ['us', 'them'].map(id => { const e = $(id); return { e, hp: e.querySelector('.hp'), soft: e.querySelector('.soft'), lag: e.querySelector('.lag'), gas: e.querySelector('.gas i'), meter: [...e.querySelectorAll('.meter i')], mates: [...e.querySelectorAll('.mate')].map(b => ({ b, u: M.units[+b.dataset.u], i: b.querySelector('i') })) }; }) };
}
if (!touch) { document.body.classList.add('keys'); for (const [id, k] of [['bP', 'J'], ['bK', 'K'], ['bG', 'L'], ['bS', 'U'], ['bBlock', 'I']]) $(id).dataset.key = k; } $('bBlock').firstElementChild.innerHTML = icon('block');
const sx = (e, v) => { e.style.transform = `scaleX(${v})`; }, BTN = [['bP', 'p'], ['bK', 'k'], ['bG', 'g'], ['bS', 's']], ICO = { jab: 'hit', cross: 'hit', hook: 'hit', upper2: 'upper', backfist: 'hit', shin: 'sweep', round: 'flykick', spinkick: 'flykick' };
const LABEL = { jab: 'Punch', kick: 'Kick', superman: 'Superman', flykick: 'Fly Kick', sweep: 'Sweep', elbow: 'Elbow', mount: 'Sit On' };
// what a button gives right now, also in the middle of a string
function offer(u, k) { const a = u.act; if (a?.id === 'mount' && u.hold !== -1) return k === 'g' ? 'pull' : k === 's' ? u.def.a : 'pound'; if (a && k !== 's' && MOVES[a.id].chain?.[k]) return MOVES[a.id].chain[k]; if (M.phase === 'finish' && k === 's') return 'fatal'; return pick(M, u, k); }
const NAME = id => id === 'pull' ? 'Pull' : id === 'pound' ? 'Pound' : id === 'fatal' ? 'Finish!' : LABEL[id] ?? MOVES[id].name;
const ICON = id => id === 'pull' ? 'grab' : id === 'pound' ? 'hit' : id === 'fatal' ? 'chomp' : ICO[id] ?? id;
// the writers are made once: the screen is only touched when a value changes
const wLife = (e, v, S) => { sx(e, v); sx(S.lag, v); S.e.classList.toggle('low', v < .28); }, wDry = (e, v) => e.parentNode.classList.toggle('dry', v), wBar = (e, v) => { e.style.setProperty('--v', v); e.classList.toggle('full', v === 1); }, wOut = (e, v) => e.classList.toggle('out', v), wReady = (e, v) => e.classList.toggle('ready', v);
const wButton = (e, v) => { e.firstElementChild.innerHTML = icon(ICON(v)); e.querySelector('em').textContent = NAME(v); e.setAttribute('aria-label', NAME(v)); }, wCost = (e, v) => { e.style.setProperty('--cd', v); e.classList.toggle('wait', v > 0); }, wHot = (e, v) => e.classList.toggle('hot', v), wShow = (e, v) => { e.hidden = !v; };
function drawHud() {
  for (let t = 0; t < 2; t++) {
    const u = active(M, t), S = H$.side[t]; if (H$.last['on' + t] === undefined) H$.last['on' + t] = u.id; if (H$.last['on' + t] !== u.id) { hud(); return drawHud(); }
    set(S.hp, 'h' + t, Math.ceil(u.hp / u.max * 200) / 200, wLife, S); set(S.soft, 'l' + t, Math.ceil((u.hp + u.loose) / u.max * 200) / 200, sx); set(S.gas, 'g' + t, Math.round(u.gas / 2) / 50, sx); set(S.gas, 'w' + t, u.winded > 0, wDry);
    for (let i = 0; i < 3; i++) set(S.meter[i], 'm' + t + i, Math.round(Math.max(0, Math.min(1, M.meter[t] - i)) * 20) / 20, wBar);
    for (const m of S.mates) { set(m.i, 'c' + m.u.id, Math.ceil(m.u.hp / m.u.max * 40) / 40, sx); set(m.b, 'o' + m.u.id, !m.u.alive, wOut); if (!t) set(m.b, 'r' + m.u.id, m.u.alive && M.tagT[0] <= 0 && M.phase === 'fight', wReady); }
  }
  const u = me(); for (const [id, k] of BTN) set($(id), id, offer(u, k), wButton);
  const c = M.phase === 'finish' ? 1 : Math.min(1, M.meter[0] / SKILLS[pick(M, u, 's')].cost); set($('bS'), 'cd', Math.round((1 - c) * 40) / 40, wCost); set($('bS'), 'hot', M.phase === 'finish' && M.winner === 0, wHot);
  const held = u.heldBy !== -1 && M.units[u.heldBy].act?.id === 'mount'; set($('mash'), 'mash', held, wShow); if (held) $('mash').style.setProperty('--w', Math.min(1, u.esc));
}
let wornAt = 0, comboT = 0; function showCombo(team, n, text, t = 1.3) { const e = $('combo'); e.classList.toggle('foe', team === 1); e.firstElementChild.textContent = n > 1 ? `${n} hits` : ''; e.lastElementChild.textContent = text; e.classList.add('on'); comboT = t; }
let sayT = 0; function say(t, s = 1.2, cls = '') { const e = $('say'); e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'show ' + cls; sayT = s; }
let hintT = 0; function hint(t, s = 4) { const e = $('hint'); e.textContent = t; e.classList.add('show'); hintT = s; }

function result(win) {
  const crown = cup !== null && win && cup === CUP.length - 1; snd.setMood(0); snd.play(win ? 'win' : 'lose'); document.body.classList.remove('fatal');
  if (cup !== null && win) { save.cup = crown ? 0 : cup + 1; if (crown) save.crowns = (save.crowns || 0) + 1; store.set({ cup: save.cup, crowns: save.crowns }); }
  const mine = M.units.slice(0, 3), best = [...mine].sort((a, b) => b.done.dmg + b.done.ko * 60 - a.done.dmg - a.done.ko * 60)[0];
  $('endTitle').textContent = crown ? 'The belt is yours' : win ? 'Stuffing beaten' : 'Out of stuffing';
  $('endText').textContent = crown ? 'Five teams down. Every toy on the shelves now answers to you.' : win ? `${foesNow.name} need a needle and thread.${cup !== null ? ` Next: ${CUP[cup + 1].name}.` : ''}` : `${foesNow.name} are still in one piece. Block their strings, then grab. A torn toy mends in the corner.`;
  $('endRows').innerHTML = mine.map(u => `<li class="${u === best ? 'best' : ''}"><img src="${pics.face[u.kind]}" alt=""><b>${u.def.name}${u === best ? '<small>Best toy</small>' : ''}</b><span>${Math.round(u.done.dmg)}<small>damage</small></span><span>${u.done.ko}<small>KOs</small></span><span>${u.done.best}<small>best string</small></span></li>`).join('');
  $('again').textContent = win ? cup === null || crown ? 'Play again' : 'Next fight' : 'Fight again'; $('again').dataset.win = win ? 1 : ''; mode = 'end'; document.body.dataset.mode = 'end';
}
$('again').onclick = () => { snd.play('coin'); if ($('again').dataset.win) { if (cup !== null) { cup = save.cup || 0; foesNow = CUP[cup]; } go('pick'); } else begin(); };
$('swap').onclick = () => { snd.play('ui'); if ($('again').dataset.win && cup !== null) { cup = save.cup || 0; foesNow = CUP[cup]; } go('pick'); };
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { snd.play('ui'); go(b.dataset.go); };
const pause = v => { if (mode !== 'fight') return; paused = v; $('pause').hidden = !v; if (v) $('resume').focus(); };
$('bPause').onclick = () => pause(!paused); $('resume').onclick = () => { snd.unlock(); pause(false); };
const sound = v => { save.mute = !v; store.set({ mute: !v }); snd.setSound(v); for (const b of document.querySelectorAll('.sound')) { b.textContent = v ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', v); } };
for (const b of document.querySelectorAll('.sound')) b.onclick = () => { snd.unlock(); sound(!!save.mute); }; sound(!save.mute);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!DEBUG) pause(true); snd.quiet(true); } else snd.quiet(false); });
{ const f = $('full'); if (!document.fullscreenEnabled) f.hidden = true; f.onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { f.hidden = true; }); }; }

// ---------- input ----------
const keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0, t: 0, far: 0 }, held = { p: 0, k: 0, block: false }, flick = { x: 0, y: 0, n: 0 };
const KEY = { KeyJ: 'p', KeyK: 'k', KeyL: 'g', KeyU: 's', KeyI: 'block', Space: 'd', Enter: 'p' }, HOLD = { p: 'KeyJ', k: 'KeyK' };
addEventListener('keydown', e => {
  if (e.code === 'Escape') { if (mode === 'fight') pause(!paused); return; }
  if (mode !== 'fight' || paused || e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space') && !e.target.closest('#hud')) return;
  if (/^Digit[12]$/.test(e.code)) swap(+e.code[5] - 1); if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) swap(0); return; }
  if (KEY[e.code] || /^(Key[WASD]|Arrow)/.test(e.code)) { e.preventDefault(); keys.add(e.code); if (KEY[e.code] && !e.repeat) hit(KEY[e.code]); }
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); held.p = held.k = 0; held.block = false; });
const swap = i => { const m = M.units.filter(o => !o.team && o !== me())[i]; if (m) bring(m.id); };
const want = { i: -1, t: 0 };
function bring(i) { if (mode !== 'fight' || paused || !M) return; if (!tag(M, 0, i)) { if (M.tagT[0] <= 0 && M.units[i].alive) { want.i = i; want.t = 1; } else snd.play('clack'); if (M.tagT[0] > 0 && M.units[i].alive) hint(`${M.units[i].def.name} needs ${Math.ceil(M.tagT[0])} more seconds`, 1.2); } }
function hit(k) { if (!M || mode !== 'fight' || paused || k === 'block' || M.phase === 'ready') return; const u = me(); press(u, k, k === 's' || k === 'g' ? .3 : .26); }
for (const [id, k] of [...BTN, ['bBlock', 'block']]) { const b = $(id), up = () => { b.classList.remove('down'); if (k in held) held[k] = k === 'block' ? false : 0; }; b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } b.classList.add('down'); if (k in held) held[k] = k === 'block' ? true : .3; hit(k); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = up; }
$('us').onpointerdown = e => { const b = e.target.closest('.mate'); if (b) { e.preventDefault(); bring(+b.dataset.u); } }; $('us').onclick = e => { const b = e.target.closest('.mate'); if (b && e.detail === 0) bring(+b.dataset.u); };
const pad = $('pad'), nub = $('nub');
// the stick: a drag anywhere that is not a button. The newest finger wins, so a lost finger can never lock it.
const letGo = () => { stick.id = null; stick.x = stick.y = 0; nub.classList.remove('on'); nub.style.cssText = ''; nub.firstElementChild.style.transform = ''; };
pad.onpointerdown = e => { e.preventDefault(); if (stick.id !== null && stick.live > performance.now() - 250) return; try { pad.setPointerCapture(e.pointerId); } catch { /* already gone */ } Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, live: performance.now(), t: performance.now(), sx: e.clientX, sy: e.clientY }); nub.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;bottom:auto`; nub.classList.add('on'); };
addEventListener('pointermove', e => { if (e.pointerId !== stick.id) return; stick.live = performance.now(); const R = 46; let x = e.clientX - stick.ox, y = e.clientY - stick.oy; const d = Math.hypot(x, y); if (d > R * 1.5) { stick.ox += x * (1 - R * 1.5 / d); stick.oy += y * (1 - R * 1.5 / d); nub.style.left = stick.ox + 'px'; nub.style.top = stick.oy + 'px'; } const k = Math.min(1, R / (d || 1)); x *= k; y *= k; stick.x = x / R; stick.y = y / R; nub.firstElementChild.style.transform = `translate(${x}px,${y}px)`; });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === stick.id) { const x = e.clientX - stick.sx, y = e.clientY - stick.sy, d = Math.hypot(x, y); if (n === 'pointerup' && d > 34 && performance.now() - stick.t < 230 && mode === 'fight') { flick.x = x / d; flick.y = y / d; flick.n = 3; hit('d'); } letGo(); } });
addEventListener('blur', letGo);
// claim the touch at once, so that neither the browser nor an app around it turns the drag into a swipe
for (const el of [pad, ...document.querySelectorAll('.act')]) el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (mode === 'fight') e.preventDefault(); }, { passive: false }); document.addEventListener('contextmenu', e => { if (mode === 'fight') e.preventDefault(); });
const gp = {}, PAD = [[2, 'p'], [3, 'k'], [1, 'g'], [5, 's'], [0, 'd']], CORNER = [[14, 0], [15, 1]], axes = [0, 0], on = (g, i) => !!g.buttons[i]?.pressed;
function gamepad() {
  const L = navigator.getGamepads?.(); let g = null; if (L) for (let i = 0; i < L.length && !g; i++) g = L[i]; if (!g) { for (const i in gp) gp[i] = false; return null; }
  for (const q of PAD) { const v = on(g, q[0]); if (v && !gp[q[0]]) hit(q[1]); gp[q[0]] = v; } for (const q of CORNER) { const v = on(g, q[0]); if (v && !gp[q[0]]) swap(q[1]); gp[q[0]] = v; }
  gp.block = on(g, 4) || on(g, 6); gp.p = gp[2]; gp.k = gp[3]; const x = g.axes[0], y = g.axes[1], far = Math.hypot(x, y) > .2; axes[0] = far ? x : 0; axes[1] = far ? y : 0; return axes;
}
// the stick works as you see it: up is away from the camera
function steer() {
  const u = me(), k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0), g = gamepad(); let x = stick.x + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + (g ? g[0] : 0), y = stick.y + k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + (g ? g[1] : 0);
  if (flick.n > 0) { flick.n--; x = flick.x; y = flick.y; } const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } if (n < .14) x = y = 0;
  const s = Math.sin(cv.a), c = Math.cos(cv.a); u.mx = x * c + y * s; u.mz = -x * s + y * c;
  // a stick pushed straight at the opponent, or straight away, should do exactly that
  const v = foe(M, u), d = dist(u, v) || 1, l = lean(M, u); if (Math.abs(l) > .8 && d > .8) { const q = Math.hypot(u.mx, u.mz) * Math.sign(l), f = (Math.abs(l) - .8) * 5; u.mx += ((v.x - u.x) / d * q - u.mx) * f; u.mz += ((v.z - u.z) / d * q - u.mz) * f; }
  // asked to change places while being hit: do it as soon as it is allowed
  if (want.t > 0 && ((want.t -= DT) <= 0 || tag(M, 0, want.i))) want.t = 0;
  u.block = held.block || keys.has('KeyI') || !!gp.block;
  // holding a button keeps the string going
  for (const b in HOLD) if (keys.has(HOLD[b]) || held[b] || gp[b]) { held[b + 'T'] = (held[b + 'T'] ?? .3) - DT; if (held[b + 'T'] <= 0) { held[b + 'T'] = .16; if (u.buf[b] <= 0) press(u, b, .17); } } else held[b + 'T'] = .3;
}

// ---------- what a hit looks and sounds like ----------
const WARM = [[1, .82, .35], [1, .95, .8], [1, .55, .3]], COOL = [[.6, .9, 1], [1, 1, 1]], WHITE = [1, .98, .93], bump = v => { if (!calm) shake = Math.min(1, shake + v); };
const jolt = (c, k) => { c.jolt = Math.max(c.jolt, k); };
function onEvent(e) {
  const live = mode === 'fight' || mode === 'end', P = (n, ...a) => live && snd.play(n, ...a), c = e.u != null && e.u >= 0 ? cast[e.u] : null, u = e.u != null && e.u >= 0 ? M.units[e.u] : null, L = lesson;
  switch (e.type) {
    case 'act': if (L && e.u === M.on[0]) L.did = e.id; if (MOVES[e.id].name && e.id !== 'dodge' && !e.id.startsWith('jab') && live && u.team === 0 && !SKILLS[e.id] && e.id !== 'grab') showCombo(0, M.combo[0].n, MOVES[e.id].name); break;
    case 'special': if (live) { fx.name(e.id, u); P('special'); fx.flash(u.x, u.y + 1, u.z, 3.4, '#ffb020'); stop = Math.max(stop, .1); punch = .6; if (L && e.u === M.on[0]) L.special = true; } break;
    case 'empty': if (live && e.u === M.on[0]) { P('clack'); hint('Not enough orange. Fight to fill it.', 1.4); } break;
    case 'swing': floor.swipe(u, e.id, e.heavy); P('whoosh', e.heavy ? 1 : 0); break;
    case 'hit': { const p = e.power, big = p > 1; c.a.hit = .3 + p * .15; c.a.impulse(-2 - p * 2.4); jolt(c, .5 + p * .35); c.react = u.react; c.side = -c.side; fx.flash(e.x, e.y, e.z, .95 + p * .5, e.counter ? '#ff7a4a' : '#ffd890'); fx.burst(STAR, 3 + p * 4, e.x, e.y, e.z, 4 + p * 2, .2 + p * .08, .35, WARM, { up: .4, dx: e.dx * 3, dz: e.dz * 3 }); fx.burst(PUFF, 1 + p * 3, e.x, e.y, e.z, 2.4 + p, .24 + p * .08, .6, WHITE, { grav: 3, dx: e.dx * 2, dz: e.dz * 2 });
      stop = Math.max(stop, [.05, .075, .12][p]); bump([.1, .2, .42][p]); if (big) { punch = Math.max(punch, .5); fx.burst(THREAD, 3, e.x, e.y, e.z, 4, .35, .7, u.team ? [.95, .3, .25] : [.2, .3, .95]); P('rip'); arena.cheer = Math.max(arena.cheer, .4); if (Math.random() < .35) fx.word(Math.random() < .5 ? 0 : 6, e.x, e.y + 1, e.z, .75); }
      P('thump', p); P('smack', p); if (p > 0 || Math.random() < .5) P('squeak', u.r * 1.7); if (e.counter) fx.word(11, e.x, e.y + 1, e.z, .75); if (live && e.by >= 0) { const t = M.units[e.by].team, C = M.combo[t]; if (C.n > 1) showCombo(t, C.n, MOVES[M.units[e.by].act?.id]?.name || ''); } if (L && e.by === M.on[0] && e.air) L.air = true; break; }
    case 'worn': if (live && !L && u.team === 0 && (!wornAt || M.time - wornAt > 14 || M.time < wornAt)) { wornAt = M.time; hint('They know that one by now. Mix it up.', 2.2); } break;
    case 'block': c.a.impulse(2); jolt(c, .7); fx.flash(e.x, e.y, e.z, 1.2, '#8fdcff'); fx.burst(STAR, 4, e.x, e.y, e.z, 4, .18, .3, COOL); P('block'); stop = Math.max(stop, .04); if (e.hard) { fx.word(7, e.x, e.y + .9, e.z, .8); P('clank'); } if (L && e.u === M.on[0]) L.blocks++; break;
    case 'parry': fx.flash(e.x, e.y, e.z, 3, '#7fd8ff'); fx.word(10, e.x, e.y + .9, e.z, .85); fx.ring(u.x, u.z, 1.8, '#7fd8ff'); P('parry'); stop = Math.max(stop, .16); punch = .5; if (L && e.u === M.on[0]) L.blocks++; break;
    case 'guardBreak': fx.word(12, e.x, e.y + 1, e.z, .9); P('glass'); P('dizzy'); bump(.5); stop = Math.max(stop, .14); break;
    case 'dodged': fx.word(9, e.x, e.y + .4, e.z, .75); P('go'); break;
    case 'tech': fx.word(13, e.x, e.y + .6, e.z, .8); P('clank'); fx.flash(e.x, e.y, e.z, 2, '#ffffff'); break;
    case 'splat': arena.splat(e.x, e.y, e.z, e.power); c.a.impulse(-4); fx.word(2, e.x - e.nx, e.y + 1, e.z - e.nz, .9); P('glass'); bump(.6); stop = Math.max(stop, .12); arena.cheer = Math.max(arena.cheer, .8); break;
    case 'slam': fx.ring(e.x, e.z, e.r * 1.2, '#ffe9b8'); fx.burst(DUST, 12, e.x, .2, e.z, 5, .9, .7, WHITE, { grav: 0, grow: 1.4, up: 0 }); P('slam'); bump(.55); if (c) c.a.impulse(-6); stop = Math.max(stop, .08); break;
    case 'land': if (e.power > 4) { c.a.impulse(-Math.min(6, e.power * .55)); fx.burst(DUST, 5, e.x, .1, e.z, 2, .6, .5, WHITE, { grav: 0, grow: 1, up: 0 }); P('soft'); } else c.a.impulse(-1.6); break;
    case 'stomp': fx.burst(DUST, 3, e.x, .15, e.z, 1.5, .7, .5, WHITE, { grav: 0, grow: 1.2, up: 0 }); P('thump', 0); break;
    case 'whoosh': P('whoosh', 1); fx.ring(e.x, e.z, e.r); break; case 'hop': case 'throw': P('whoosh', 1); break;
    case 'bonk': fx.word(1, e.x, e.y + .4, e.z, .8); c.a.impulse(-6); P('boing'); break;
    case 'fishslap': fx.word(3, e.x, e.y + .9, e.z); P('slap'); bump(.4); break;
    case 'grab': P('lift'); cast[e.v].a.impulse(4); break; case 'mount': P('soft'); c.a.impulse(-3); if (live) hint(u.team ? 'Mash the buttons!' : 'Punch! Pull ends it.', 1.6); break;
    case 'pull': P('rip'); P('slam'); bump(.4); stop = .14; fx.burst(PUFF, 14, e.x, e.y, e.z, 4.5, .4, 1, WHITE, { grav: 4 }); fx.word(4, e.x, e.y + 1, e.z, .9); break;
    case 'squeeze': P('squeak', 1.1); cast[e.v].a.impulse(5); break; case 'chomp': P('clack'); P('squeak', 1); break; case 'toss': cast[e.v].a.impulse(4); P('whoosh', 1); break;
    case 'bump': arena.bump(e.i); P('bell'); fx.ring(e.x, e.z, 2.3, '#ffe08a'); if (c) { c.a.impulse(-5); bump(.5); stop = Math.max(stop, .09); fx.word(5, e.x, 2.4, e.z, .85); } break;
    case 'clack': P('clack'); break; case 'pop': P('pop'); fx.burst(STAR, 4, e.x, e.y, e.z, 2, .2, .3, WHITE); break;
    case 'prize': P('prize'); if (live) hint(`${u.def.name} fell down the prize chute`, 1.8); break;
    case 'flip': fx.ring(e.x, e.z, 2.2, '#8fd0ff'); fx.flash(e.x, e.y, e.z, 3, '#8fd0ff'); P('boing'); P('rip'); fx.burst(PUFF, 8, e.x, e.y, e.z, 4, .4, .6, WHITE); break;
    case 'heal': P('heal'); c.a.impulse(2.2); fx.burst(PUFF, 5, e.x, e.y, e.z, 1.4, .3, .5, WHITE, { grav: -1 }); break;
    case 'wiggle': c.a.impulse(1.6); if (e.u === M.on[0]) P('squeak', .9); break; case 'slip': P('boing'); fx.word(13, u.x, 1.8, u.z, .8); break;
    case 'tag': P('lift'); if (L && e.team === 0) L.tagged = true; if (live) fx.ring(u.x, u.z, 1.7, e.team ? '#ff8a6a' : '#7fc4ff'); break;
    case 'next': if (live) { say(u.def.name, 1, 'small'); P('go'); if (e.team === 0) snd.setMood(1); } break;
    case 'ko': fx.burst(PUFF, 26, e.x, e.y + .7, e.z, 5.5, .55, 1.3, WHITE, { grav: 4, drag: 1.2 }); fx.burst(THREAD, 6, e.x, e.y + .7, e.z, 5, .4, 1, [1, .9, .7]); P('rip'); P('slam'); P('cheer'); bump(.5); stop = .14; arena.cheer = 1; if (!e.last) { slow = Math.max(slow, .7); if (live) say('K.O.', 1.1); } break;
    case 'clawHit': P('clank'); P('motor', 1.4); break;
    case 'late': if (live) { say('Seams are splitting', 1.4, 'warn'); snd.setMood(2); } break;
    case 'fight': if (live && !L) say('Fight!', .7); P('go'); arena.cheer = .8; break;
    case 'finish': slow = 1; arena.cheer = 1; if (live) { P('cheer'); P('dizzy'); say('Finish it!', 1.8, 'warn'); } break;
    case 'fatal': if (live) { document.body.classList.add('fatal'); $('movie').firstElementChild.textContent = e.name; P('special'); } cv.fatal = 0; slow = 0; break;
    case 'fatalHit': { const p = e.power; c.a.hit = .4; c.a.impulse(-3 - p * 2); jolt(c, 1); fx.flash(e.x, e.y, e.z, .9 + p * .6, '#ffd890'); fx.burst(PUFF, 3 + p * 6, e.x, e.y, e.z, 3 + p * 1.6, .35 + p * .06, 1, WHITE, { grav: 4 }); fx.burst(STAR, 2 + p * 4, e.x, e.y, e.z, 5, .26, .4, WARM); P('thump', p); P('smack', p); P('squeak', u.r * 1.7); if (p > 1) P('rip'); if (p > 2) { P('slam'); bump(.8); stop = .2; slow = .45; arena.cheer = 1; fx.word(4, e.x, e.y + 1.2, e.z, 1); } else { bump(.15 + p * .1); stop = Math.max(stop, .03 + p * .02); } break; }
    case 'match': if (live) { P('cheer'); setTimeout(() => { if (mode === 'fight' && M?.phase === 'over') say(e.team === 0 ? 'You win!' : 'Beaten', 2); }, 500); } break;
    case 'done': if (mode === 'fight') result(e.team === 0); else if (mode === 'title') attract(); break;
  }
}

// what the demonstrating toy is doing right now
const JUMP = { flop: [.26, .82, 1.3], dropkick: [.18, .5, .45], headhop: [.2, .8, 1.1] };
const base = { speed: 0, vx: 0, vz: 0, vy: 0, yaw: 0, state: 'free', ground: true, hp: 1, fury: 0, calm: true, tired: false, cheer: false, act: undefined, t: 0, at: 0, w: 0, hold: false, got: false, len: 0, jolt: 0, side: 1, react: 'high', ahead: 1, pound: 9, pull: -1, lean: 0 }, still = { ...base }, pz = { ...base };
// how far a strike is through: -1 wound up, 1 out, 0 done
const phase = (t, wind, live, dur) => t < wind ? -Math.sin(Math.min(1, t / (wind * .62)) * Math.PI / 2) * (t > wind * .82 ? (wind - t) / (wind * .18) : 1) : t < wind + live + .05 ? 1 : Math.max(0, 1 - (t - wind - live - .05) / Math.max(.08, (dur - wind - live) * .6));
function show(i, dt, yaw, cheer) {
  const c = cast[i], S = still; c.lift = 0; S.yaw = yaw; S.cheer = cheer && !demo; S.calm = S.ground = true; S.act = undefined; S.hold = false; S.len = S.fury = 0; if (!demo || demo.i !== i || mode !== 'pick') return S;
  const { id, key, dur } = demo, t = demo.t += dt; if (t > dur + .9) { showOff(key === 'a' ? 'b' : 'a'); return S; } S.calm = false; if (t < 0 || t > dur) return S;
  const up = JUMP[id], m = MOVES[id]; if (up && t > up[0] && t < up[0] + up[1]) { const q = (t - up[0]) / up[1]; c.lift = 4 * up[2] * q * (1 - q); }
  S.act = id; S.t = t; S.at = Math.min(1, t / dur); S.w = phase(t, m.wind ?? .1, m.live ?? .1, dur); S.ground = !c.lift; S.hold = (id === 'hug' || id === 'chomp') && t > .4; S.len = id === 'yank' && t > .2 ? Math.max(0, 1.7 * Math.sin(Math.min(1, (t - .2) / .7) * Math.PI)) : 0; S.fury = id === 'flip' && t > .25 ? 1 : 0; return S;
}

// ---------- each frame ----------
const lerp = (a, b, k) => a + (b - a) * k;
function pose(dt, k) {
  for (let i = 0; i < M.units.length; i++) {
    const u = M.units[i], c = cast[i], g = c.p.group, m = pz; g.visible = !u.away && u.y > -5; if (u.away) { c.gone = true; continue; } if (c.gone) { c.gone = false; c.a = new Animator(c.p); c.yaw = u.yaw; u.px = u.x; u.py = u.y; u.pz = u.z; }
    u.rx = lerp(u.px ?? u.x, u.x, k); u.ry = lerp(u.py ?? u.y, u.y, k); u.rz = lerp(u.pz ?? u.z, u.z, k); c.yaw += wrap(u.yaw - c.yaw) * (1 - Math.exp(-dt * 22)); c.jolt *= Math.exp(-dt * 7);
    const a = u.act, h = u.heldBy !== -1 ? M.units[u.heldBy] : null, v = foe(M, u), won = M.phase === 'over' && M.winner === u.team && u.alive;
    const state = !u.alive ? 'out' : u.pose && (h || M.phase === 'fatal') ? u.pose : h ? 'held' : u.entering ? 'drop' : u.leaving > 0 || u.fallen > 0 ? 'air' : u.stuck > 0 ? 'stuck' : u.launched ? 'tumble' : u.down > 0 ? u.ground ? 'lie' : 'tumble' : u.rise > 0 ? 'rise' : u.dizzy > 0 ? 'dizzy' : u.stun > .02 ? 'reel' : u.guard || u.bstun > 0 ? 'guard' : 'free';
    if (!h && M.phase !== 'fatal') u.pose = null;
    g.position.set(u.rx, u.ry, u.rz); g.rotation.y = c.yaw; const s = c.p.S.scale;
    if (state === 'stuck') { g.position.x += (u.nx || 0) * .22; g.position.z += (u.nz || 0) * .22; g.scale.set(s * 1.12, s, s * .55); } else { g.scale.x += (s - g.scale.x) * Math.min(1, dt * 12); g.scale.y = s; g.scale.z += (s - g.scale.z) * Math.min(1, dt * 12); }
    const D = a ? MOVES[a.id] : null, t = a ? a.t + k * DT : 0; m.speed = u.ground ? Math.hypot(u.vx, u.vz) : 0; m.vx = u.vx; m.vz = u.vz; m.vy = u.vy; m.yaw = c.yaw; m.state = state; m.ahead = m.speed > .3 ? (u.vx * Math.sin(u.yaw) + u.vz * Math.cos(u.yaw)) / m.speed : 1;
    m.act = a && state !== 'out' ? a.id : undefined; m.t = t; m.at = a ? Math.min(1, t / a.dur) : 0; m.w = a ? phase(t, a.wind || .1, a.live, a.dur) : 0; m.hold = u.hold !== -1; m.got = a?.got != null; m.len = a?.len ?? 0;
    if (a?.id === 'fatal') { m.act = a.pose || undefined; m.t = t - a.from; m.w = phase(m.t, .3, .12, .8); m.at = Math.min(1, m.t / .8); m.hold = !!a.held; m.lean = a.side ?? 0; } else if (a?.id === 'mount') { m.act = u.hold === -1 ? 'elbow' : 'mount'; m.pound = a.pt < 0 || a.pt == null ? 9 : t - a.pt; m.side = a.hits % 2 ? 1 : -1; m.pull = a.pull != null ? t - a.pull : -1; } else if (a?.after) { m.act = 'suplex'; }
    m.ground = u.ground; m.hp = u.hp / u.max; m.fury = u.fury; m.cheer = won && u.ground && !a || !!a?.cheer; m.calm = M.phase === 'ready' && M.phaseT < 1.2; m.tired = u.winded > 0 && !a && state === 'free'; m.jolt = c.jolt; m.react = c.react; if (a?.id !== 'mount') m.side = c.side;
    c.a.update(dt, m);
    if (u.fury > 0 && Math.random() < dt * 14) fx.add(THREAD, u.rx + (Math.random() - .5), u.ry + .5 + Math.random(), u.rz + (Math.random() - .5), 0, 1.5, 0, .22, .5, COOL[0]);
    if (a && D.glide && a.id !== 'fatal' && u.ground && Math.random() < dt * 30) fx.add(DUST, u.rx, u.ry + .2, u.rz, 0, .3, 0, .7, .4, WHITE, SMOKE);
    if (u.winded > 0 && Math.random() < dt * 5) fx.add(DUST, u.rx, u.ry + 1.3 * s, u.rz, 0, 1, 0, .35, .5, COOL[0], SMOKE);
  }
}
const SMOKE = { grav: 0, grow: 1 }, V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), cv = { x: 0, y: 1, z: 0, a: 0, d: 12, b: .3, fresh: true, fatal: 0 };
// The camera circles with the two of them. On a wide screen it watches from the side; on a phone held upright it stands behind the player's shoulder.
function camera(dt) {
  if (mode === 'pick' || !M) { const t = performance.now() / 1000; cam.position.set(calm ? 0 : Math.sin(t * .25) * .5, 2.3, portrait ? 11 : 4.6); cam.up.copy(UP); cam.lookAt(0, .8, -3); cam.setViewOffset(W, H, portrait ? 0 : W * .19, portrait ? H * .27 : H * .06, W, H); arena.look(cam.position); return; }
  const u = me(), v = foe(M, u), fin = M.phase === 'fatal', half = Math.tan(cam.fov * Math.PI / 360), ux = u.rx ?? u.x, uz = u.rz ?? u.z, vx = v.rx ?? v.x, vz = v.rz ?? v.z, dx = vx - ux, dz = vz - uz, sep = Math.hypot(dx, dz), won = M.phase === 'over', away = won || fin && sep > 4.5, lead = M.winner ? v : u, near = away ? 3 : sep;
  cv.b += ((mode === 'title' ? .2 : portrait ? Math.max(.32, Math.min(1, .32 + (sep - 1.5) * .3)) + Math.max(0, Math.min(.4, (sep - 3.8) * .06)) : .14) - cv.b) * (1 - Math.exp(-dt * 5)); const beta = cv.b; let a = cv.a;
  if (sep > .5) { const th = Math.atan2(dx, dz), l = wrap(th - Math.PI / 2 - beta - cv.a), r = wrap(th + Math.PI / 2 + beta - cv.a); a = cv.a + (cv.fresh || Math.abs(l) <= Math.abs(r) + .25 ? l : r); }
  if (won) a = lead.yaw + (portrait ? .5 : .7); if (fin) { cv.fatal += dt; a = cv.a + Math.sin(cv.fatal * .8) * .5; }
  const g = Math.PI / 2 - beta, wide = near * .5 * Math.abs(Math.sin(g)) + (portrait ? 1.35 : 2.1), deep = near * .5 * Math.cos(g), high = won ? lead.ry || 0 : Math.max(u.ry || 0, v.ry || 0);
  let d = Math.max(wide / (half * cam.aspect) + deep, portrait ? 7.6 : 7.4) + Math.min(fin ? 6 : 3, Math.max(0, high - 1)) * .9; d = Math.min(d, 28); if (M.phase === 'ready') d *= 1.35 - Math.min(1, M.phaseT / 1.8) * .35; if (M.phase === 'over' || M.phase === 'finish') d *= .88; if (fin) d *= .85;
  const k = cv.fresh ? 1 : 1 - Math.exp(-dt * 10), ka = cv.fresh ? 1 : 1 - Math.exp(-dt * (fin || won ? 2 : 3)); cv.fresh = false; const w = away ? (M.winner ? 1 - .6 / Math.max(1.2, sep) : .6 / Math.max(1.2, sep)) : .5;
  cv.x += (ux + dx * w - cv.x) * k; cv.z += (uz + dz * w - cv.z) * k; cv.y += (.85 + Math.min(1.7, high * .42) - cv.y) * k; cv.a += wrap(a - cv.a) * ka; cv.d += (d - cv.d) * (1 - Math.exp(-dt * (d > cv.d ? 11 : 3))); punch *= Math.exp(-dt * 7);
  const el = portrait ? .36 : .2, D = cv.d * (1 - punch * .1), s2 = shake * shake * .34; shake = Math.max(0, shake - dt * 2.6);
  cam.position.set(cv.x + Math.sin(cv.a) * Math.cos(el) * D + (Math.random() - .5) * s2, cv.y + Math.sin(el) * D + (Math.random() - .5) * s2, cv.z + Math.cos(cv.a) * Math.cos(el) * D + (Math.random() - .5) * s2); V.set(cv.x, cv.y, cv.z); cam.up.copy(UP); cam.lookAt(V);
  // keep the fight clear of the bars above and the buttons below
  if (mode === 'end') cam.setViewOffset(W, H, portrait ? 0 : -W * .2, portrait ? H * .24 : 0, W, H); else if (mode === 'title') cam.setViewOffset(W, H, 0, portrait ? -H * .02 : -H * .04, W, H); else cam.setViewOffset(W, H, 0, portrait ? (fin ? 0 : lesson ? -H * .015 : H * .06) : -H * .06, W, H);
  arena.look(cam.position, cv, dt);
}
function snapshot() { for (const o of M.units) { o.px = o.x; o.py = o.y; o.pz = o.z; } for (const o of M.balls) { o.px = o.x; o.py = o.y; o.pz = o.z; } for (const o of M.fluff) { o.px = o.x; o.py = o.y; o.pz = o.z; } const c = M.claw; c.px = c.x; c.py = c.y; c.pz = c.z; }
function advance(dt) {
  if (M && !paused) {
    let k = 1; if (stop > 0) { stop -= dt; k = .04; } else if (slow > 0) { slow -= dt; k = .3; }
    acc += dt * k; const m0 = M; while (acc >= DT) { acc -= DT; snapshot(); if (mode === 'fight') { if (lesson) teach(); if (M !== m0) { acc = 0; break; } steer(); } step(M); for (const e of M.events) { onEvent(e); if (M !== m0) break; } if (M !== m0) { acc = 0; break; } M.events.length = 0; }
    if (!M) return; if (M !== m0) snapshot();
    const vdt = dt * k; pose(vdt, acc / DT); arena.update(vdt, M, acc / DT); floor.update(vdt, me(), mode === 'fight' && lesson && dist(me(), foe(M, me())) > 3 && lesson.i > 0 ? foe(M, me()) : null); fx.update(vdt, M, acc / DT, mode === 'fight' ? M.on[0] : -1); if (mode === 'fight') drawHud();
  } else if (!M) {
    cast.forEach((c, i) => { const n = cast.length, g = c.p.group; g.position.set((i - (n - 1) / 2) * (portrait ? 1.2 : 1.6), 0, i === 1 && n === 3 ? -2.3 : -3); g.rotation.y = (i - (n - 1) / 2) * .16; c.pop = Math.max(0, (c.pop || 0) - dt * .7); c.a.update(dt, show(i, dt, g.rotation.y, c.pop > .25)); g.position.y = c.lift || 0; });
    arena.update(dt, null, 0); floor.update(dt, null, null); fx.update(dt, null, 0, -1);
  }
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').className = ''; if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('show'); if (comboT > 0 && (comboT -= dt) <= 0) $('combo').classList.remove('on');
  camera(dt); arena.claw.visible = arena.cable.visible = arena.balls.visible = !!M; if (!M) arena.aim.visible = false; arena.chute.visible = !!M || !portrait;
}
let broken = false, last = 0, fAcc = 0, fN = 0, bad = 0, good = 0, raised = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016), raw = now - last; last = now;
  advance(dt); renderer.render(scene, cam);
  // pick a pile thickness and resolution the device can hold at 60
  if (raw < 250 && !broken) { fAcc += raw; fN++; } if (fN >= 60) { const ms = fAcc / fN; $('fps').textContent = `${VERSION}, ${Math.round(1000 / ms)} fps, sharpness ${renderer.getPixelRatio().toFixed(1)}`; if (!Q.has('q') && !paused) { if (ms > 18.6) { bad++; good = 0; } else if (ms < 12.5) { good++; bad = 0; } else bad = good = 0; if (bad >= 2 && level > 0) { setLevel(level - 1); bad = 0; raised = 2; } if (good >= 5 && level < 4 && raised < 2) { setLevel(level + 1); good = 0; raised++; } } fAcc = fN = 0; }
}

addEventListener('error', e => { if (e.message) { $('fps').textContent = `${VERSION} error: ${e.message}`; broken = true; } });
async function boot() {
  const bar = v => { $('loadBar').style.transform = `scaleX(${v})`; };
  await Promise.race([Promise.all([document.fonts.load('40px Chango'), document.fonts.load('800 16px "Baloo 2"')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  for (const [i, k] of IDS.entries()) { pattern(k); bar(.05 + (i + 1) / IDS.length * .4); await new Promise(r => setTimeout(r)); }
  arena = buildArena(scene, renderer); floor = new Floor(scene); fx = new Fx(scene, Object.fromEntries(Object.entries(SKILLS).map(([k, v]) => [k, v.name]))); bar(.6); await new Promise(r => setTimeout(r));
  await photograph(v => bar(.6 + v * .38)); setLevel(level); addEventListener('resize', size); if (team.length) look = team[0];
  $('faces').innerHTML = ['bear', 'octopus', 'penguin'].map(k => `<img src="${pics.face[k]}" alt="">`).join('');
  go('title'); advance(.016); renderer.compile(scene, cam);
  if (DEBUG) { window.game = { run(sec, draw = 1) { for (let t = 0; t < sec; t += 1 / 60) advance(1 / 60); if (draw) renderer.render(scene, cam); }, get M() { return M; }, get mode() { return mode; }, go, press: hit, bring, stick, cv, setLevel, learn, get lesson() { return lesson; }, get me() { return me(); }, get foe() { return foe(M, me()); }, onScreen(o) { cam.updateMatrixWorld(); const q = V.set(o.rx, o.ry + .7, o.rz).project(cam); return [+q.x.toFixed(2), +q.y.toFixed(2)]; }, skipPractice() { save.learnt = 3; }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures }), set team(t) { team = t; }, cast: () => cast, snd, begin }; } else requestAnimationFrame(t => { last = t; frame(t); });
  window.done = 1;
}
boot().catch(e => { console.error(e); $('loadMsg').textContent = 'This browser could not start the 3D view. Try the latest Chrome, Safari or Firefox.'; });
