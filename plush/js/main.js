import * as THREE from '../vendor/three.module.min.js';
import { createMatch, step, press, aim, mainAction, ARENA, CHUTE, OVERTIME, DT, able, dist, wrap } from './sim.js';
import { TOYS, IDS, SKILLS, CUP } from './toys.js';
import { ACTS } from './skills.js';
import { Plush, pattern, setShells, shared } from './plush.js';
import { Animator } from './anim.js';
import { buildArena } from './arena.js';
import { Fx, PUFF, STAR, THREAD, DUST } from './fx.js';
import { Floor } from './floor.js';
import { icon } from './icons.js';
import * as snd from './audio.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), DEBUG = Q.has('debug');
const TEAM = ['#1f9fff', '#f0322c'], touch = matchMedia('(pointer:coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get: () => { try { return JSON.parse(localStorage.getItem('stuffing') || '{}'); } catch { return {}; } }, set: o => { try { localStorage.setItem('stuffing', JSON.stringify({ ...store.get(), ...o })); } catch { /* private mode */ } } };
const save = store.get();

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: DEBUG });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .5, 90);
const LEVELS = [[4, 1.25], [5, 1.6], [6, 2], [8, 2.5], [10, 3]]; let level = Q.has('q') ? +Q.get('q') : touch ? 2 : 3;
function setLevel(n) { level = Math.max(0, Math.min(LEVELS.length - 1, n)); setShells(LEVELS[level][0]); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LEVELS[level][1])); size(); }
let W = 1, H = 1, portrait = false;
function size() { W = innerWidth; H = innerHeight; portrait = H > W * 1.05; renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); document.body.classList.toggle('portrait', portrait); if (arena) arena.view(portrait ? 'left' : 'front'); }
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
let mode = 'load', M = null, cast = [], sel = 0, team = (save.team || []).filter(k => TOYS[k]).slice(0, 3), look = 'bear', cup = null, foesNow = CUP[0], paused = false, acc = 0, slow = 0, stop = 0, shake = 0, punch = 0, lesson = null, demo = null;
const cv = { x: 0, z: 0, d: 20, tx: 0, tz: 0, td: 20, roll: 0, el: .9 };

function clearCast() { for (const c of cast) { scene.remove(c.p.group); c.p.dispose(); } cast = []; }
function makeCast(list) { clearCast(); cast = list.map(([k, t]) => { const p = new Plush(k, t, TEAM[t]); scene.add(p.group); return { p, a: new Animator(p), yaw: 0 }; }); }

function startMatch(mine, enemy, opts) {
  M = createMatch({ teams: [mine, enemy], seed: Math.random() * 1e9 | 0, ...opts }); makeCast(M.units.map(u => [u.kind, u.team])); M.units.forEach((u, i) => { cast[i].yaw = u.yaw; }); acc = 0; slow = stop = 0;
}
const attract = () => { const p = [...IDS].sort(() => Math.random() - .5); startMatch(p.slice(0, 3), p.slice(3, 6), { skill: [.7, .7], wins: 9 }); };

function go(m) {
  mode = m; document.body.dataset.mode = m; paused = false; if (m !== 'fight') endLesson(); $('pause').hidden = true;
  snd.setMood(m === 'fight' ? 1 : 0);
  if (m === 'title') { attract(); $('cupBtn').querySelector('small').textContent = save.cup > 0 && save.cup < CUP.length ? `Fight ${save.cup + 1} of ${CUP.length}` : save.crowns ? `Won ${save.crowns} time${save.crowns > 1 ? 's' : ''}` : 'Five teams, one machine'; }
  if (m === 'pick') { M = null; drawPick(); stage(); }
  if (m === 'fight') { hud(); }
}

// ---------- choosing the team ----------
function stage() { makeCast((team.includes(look) || !team.length && look ? team.length ? team : [look] : team.length < 3 ? [...team, look] : [look]).map(k => [k, 0])); showOff('a'); }
// the toy you look at performs its two skills in turn
function showOff(key) { const i = cast.findIndex(c => c.p.kind === look); if (i < 0) return demo = null; const id = TOYS[look][key]; demo = { i, id, key, t: -.35, dur: Math.min(ACTS[id].dur, 1.5) }; for (const b of document.querySelectorAll('.skill')) b.classList.toggle('on', b.dataset.s === key); }
function drawPick() {
  $('grid').innerHTML = IDS.map(k => `<button data-k="${k}" class="toy" aria-pressed="${team.includes(k)}"><img src="${pics.face[k]}" alt=""><b>${TOYS[k].name}</b></button>`).join('');
  const t = TOYS[look], bar = (n, v) => `<i>${n}</i><span class="bar"><span style="width:${v}%"></span></span>`;
  $('card').innerHTML = `<h2>${t.name}</h2><p class="role">${t.species}, ${t.role.toLowerCase()}</p><p class="line">${t.line}</p><div class="stats">${bar('Stuffing', (t.hp - 130) / 95 * 100)}${bar('Speed', (t.speed - 3.6) / 2.6 * 100)}${bar('Weight', (t.mass - .4) / 1.4 * 100)}</div>${['a', 'b'].map(s => `<button class="skill" data-s="${s}"><span>${icon(t[s])}</span><p><b>${SKILLS[t[s]].name}</b>${SKILLS[t[s]].text}</p></button>`).join('')}`;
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
  if (!save.learnt && !DEBUG) return learn(begin);
  const k = foesNow.skill; startMatch(team, foesNow.team, { skill: [.62, k], power: [1, .8 + k * .22], wins: 2 }); sel = 0; M.control = 0; go('fight'); intro();
}

// ---------- practice: one thing at a time, against toys that hold still ----------
const near = (x, z, r) => { const u = M.units[sel]; return Math.hypot(u.x - x, u.z - z) < r; };
const SPOT = { x: -1.5, z: 1 }, MOUTH = { x: CHUTE.x, z: CHUTE.z - 2 };
const STEPS = [
  { t: 'Move', d: () => touch ? 'Put your thumb on the ring and drag. Walk to where the arrow points.' : 'Use W A S D. Walk to where the arrow points.', goal: () => SPOT, ok: () => near(-1.5, 1, 1.6) },
  { t: 'Hit', d: n => `Walk up to ${n} and hold ${touch ? 'the red button' : 'J'}.`, start: L => { L.d0 = M.units[sel].done.dmg; }, goal: L => L.toy, ok: L => M.units[sel].done.dmg - L.d0 > 14 },
  { t: 'Aim a skill', d: () => touch ? 'Hold an orange button, drag to aim, let go. A quick tap aims for you.' : 'K and L. On the buttons you can drag to aim.', start: () => { const u = M.units[sel]; u.cdA = u.cdB = 0; }, goal: L => L.toy, ok: L => L.used },
  { t: 'Lift', d: n => `Hits make a toy dizzy. ${n} sees stars: stand close and press Lift, or keep holding.`, start: L => { L.toy.firm = 0; L.dizzy = true; }, goal: L => L.toy, ok: () => M.units[sel].act?.id === 'carry' && M.units[sel].hold !== -1 },
  { t: 'Throw', d: () => 'Walk towards the prize chute. When the dots turn gold, press Throw.', goal: L => M.units[sel].hold !== -1 ? MOUTH : L.toy, ok: L => L.toy.fallen, end: L => { L.dizzy = false; L.toy = M.units[4]; Object.assign(L.toy, { x: 3, z: -3 }); } },
  { t: 'Take the coin', d: () => 'A coin drops into the machine now and then. Walk over it.', start: () => { Object.assign(M.coin, { mode: 'floor', t: 1, x: 0, z: 1.5, y: 7, vx: 0, vy: 0, vz: 0, last: -1, by: -1 }); }, goal: () => M.coin, ok: () => M.units[sel].coin },
  { t: 'Pay the machine', d: () => 'Carry it along the yellow arrows to the coin slot.', goal: () => ARENA.slot, ok: () => M.claw.mode === 'play' },
  { t: 'Drive the claw', d: n => `Steer the claw over ${n}, then press Drop.`, ok: () => M.stats.clawed > 0 },
  { t: 'That is all of it', d: () => 'Knock out or drop all three. Roll through a hit to throw the attacker off balance.', start: L => { L.end = 3.6; }, ok: L => (L.end -= 1 / 60) <= 0 },
];
function learn(then) {
  const mine = team.length === 3 ? team : ['bear', 'rabbit', 'monkey']; startMatch(mine, ['dino', 'penguin', 'turtle'], { skill: [.3, .2], wins: 9 }); sel = 0; M.control = 0; go('fight'); M.phaseT = 2.4;
  const a = M.units; Object.assign(a[0], { x: -6.5, z: 0 }); Object.assign(a[1], { x: -10, z: -4 }); Object.assign(a[2], { x: -10, z: 4 }); Object.assign(a[3], { x: 3, z: -1 }); Object.assign(a[4], { x: 8, z: -4 }); Object.assign(a[5], { x: 9, z: 4 }); lesson = { i: -1, then, toy: a[3], wait: .3 }; document.body.classList.add('lesson'); $('lesson').hidden = false; nextStep();
}
function nextStep() { const L = lesson; if (L.i >= 0) { STEPS[L.i].end?.(L); snd.play('go'); } L.i++; const S = STEPS[L.i]; if (!S) { save.learnt = 1; store.set({ learnt: 1 }); const f = L.then; endLesson(); f(); return; } S.start?.(L); $('lesson').querySelector('b').textContent = `${S.t}`; $('lesson').querySelector('p').textContent = S.d(L.toy.def.name); }
function endLesson() { lesson = null; document.body.classList.remove('lesson'); $('lesson').hidden = true; }
function teach() {
  const L = lesson; M.time = 0; M.tilt.wait = 1e9; if (M.coin.mode === 'wait') M.coin.wait = 1e9;
  for (const u of M.units) { if (u.id !== sel) { u.ai.t = 1e9; u.mx = u.mz = 0; } if (u.hp < u.max * .6) u.hp = u.max * .6; if (u.wob > 85 && !L.dizzy) u.wob = 85; if (L.dizzy && u === L.toy && u.heldBy === -1 && u.ground && u.down <= 0 && u.stun <= 0) u.dizzy = 3; }
  if (STEPS[L.i].t === 'Drive the claw') { if (M.claw.mode === 'play') M.claw.t = Math.min(M.claw.t, 5); else if (M.claw.mode === 'idle') Object.assign(M.claw, { mode: 'play', t: 0, team: 0, vx: 0, vz: 0 }); }
  if (M.phase === 'fight' && STEPS[L.i].ok(L)) nextStep();
}
$('skip').onclick = () => { save.learnt = 1; store.set({ learnt: 1 }); const f = lesson?.then; endLesson(); f?.(); };
$('learnBtn').onclick = () => { snd.unlock(); snd.play('coin'); learn(() => go('title')); };
function intro() { say(M.round === 1 && M.score[0] + M.score[1] === 0 ? foesNow.name : `Round ${M.round}`, 1.1, 'small'); }
$('cupBtn').onclick = () => { snd.unlock(); snd.play('coin'); cup = save.cup >= CUP.length ? 0 : save.cup || 0; foesNow = CUP[cup]; go('pick'); };
$('quickBtn').onclick = () => { snd.unlock(); snd.play('coin'); cup = null; const p = [...IDS].sort(() => Math.random() - .5).slice(0, 3); foesNow = { name: 'Whoever Was There', team: p, skill: .5 }; go('pick'); };

// ---------- fight screen ----------
function hud() {
  const face = u => `<button class="mate" data-u="${u.id}" ${u.team ? 'disabled' : ''} aria-label="${u.team ? '' : 'Play as '}${u.def.name}"><img src="${pics.face[u.kind]}" alt=""><span class="hp"><i></i></span></button>`;
  $('us').innerHTML = M.units.slice(0, 3).map(face).join(''); $('them').innerHTML = M.units.slice(3).map(face).join(''); H$ = { mates: [...document.querySelectorAll('.mate')], last: {} }; buttons();
}
let H$ = { mates: [], last: {} };
function buttons() { const d = M.units[sel].def; for (const [id, k] of [['bA', d.a], ['bB', d.b]]) { const b = $(id); b.firstElementChild.innerHTML = icon(k); b.querySelector('em').textContent = SKILLS[k].name; b.setAttribute('aria-label', SKILLS[k].name); } H$.last = {}; }
if (!touch) { document.body.classList.add('keys'); for (const [id, k] of [['bAtk', 'J'], ['bA', 'K'], ['bB', 'L'], ['bDodge', 'Space']]) $(id).dataset.key = k; }
const DO = { hit: 'Hit', lift: 'Lift', throw: 'Throw', pass: 'Pass', drop: 'Drop' }; $('bDodge').firstElementChild.innerHTML = icon('roll');
// one line that says what matters right now, and where the floor arrow points
// (one object, filled in again every frame)
const now = { text: null, cls: '', at: null }, foeAt = { x: 0, z: 0 };
const tell = (text, cls, at) => { now.text = text; now.cls = cls; now.at = at; };
function goal() {
  const c = M.coin, m = M.units[sel]; if (lesson) return tell(null, '', STEPS[lesson.i].goal?.(lesson) || null); if (M.phase !== 'fight') return tell(null, '', null);
  if (M.claw.mode === 'play') return M.claw.team === 0 ? tell('Steer the claw and drop it', 'us', null) : tell('Their claw! Keep moving', 'them', null);
  if (c.mode === 'held') { const u = M.units[c.by]; if (u === m) return tell('Take it to the coin machine', 'us', ARENA.slot); if (u.team === 0) return tell(u.def.has, 'us', null); foeAt.x = u.rx; foeAt.z = u.rz; return tell(u.def.stop, 'them', foeAt); }
  return c.mode === 'floor' ? tell('Get the coin', '', c) : tell(null, '', null);
}
function control(i) { const u = M?.units[i]; if (!u || !u.alive || i === sel && M.control === i) return; const o = M.units[sel]; o.mx = o.mz = 0; sel = i; M.control = i; buttons(); snd.play('pop'); fx.ring(u.x, u.z, 1.6, '#fff6cf'); }
$('us').onpointerdown = e => { const b = e.target.closest('.mate'); if (b) { e.preventDefault(); control(+b.dataset.u); } };
$('us').onclick = e => { const b = e.target.closest('.mate'); if (b && e.detail === 0) control(+b.dataset.u); };
const set = (el, key, v, f) => { if (H$.last[key] !== v) { H$.last[key] = v; f(el, v); } };
function drawHud() {
  M.units.forEach((u, i) => { const m = H$.mates[i]; if (!m) return; set(m, 'h' + i, Math.ceil(u.hp / u.max * 50), (e, v) => { e.querySelector('i').style.transform = `scaleX(${v / 50})`; e.classList.toggle('low', v < 15); }); set(m, 'd' + i, !u.alive, (e, v) => e.classList.toggle('out', v)); set(m, 's' + i, i === sel, (e, v) => e.classList.toggle('me', v)); });
  const u = M.units[sel]; for (const [id, k, cd] of [['bA', 'cdA', SKILLS[u.def.a].cd], ['bB', 'cdB', SKILLS[u.def.b].cd], ['bDodge', 'cdDodge', 1.7]]) { const v = Math.ceil(u[k] / cd * 60) / 60; set($(id), k, v, (e, v) => { e.style.setProperty('--cd', v); e.classList.toggle('wait', v > 0); }); }
  const what = mainAction(M, u); set($('bAtk'), 'do', what, (e, v) => { e.dataset.do = v; e.firstElementChild.innerHTML = icon(v); e.querySelector('em').textContent = DO[v]; e.setAttribute('aria-label', DO[v]); });
  for (const id of ['bA', 'bB']) set($(id), id + 'off', u.coin || what === 'drop', (e, v) => e.classList.toggle('off', v));
  set($('goal'), 'goal', now.text, (e, v) => { e.innerHTML = v ? `<i></i>${v}` : ''; e.className = now.cls; });
  set($('clock'), 'c', Math.max(0, Math.ceil(OVERTIME - M.time)), (e, v) => { e.textContent = v || 'Torn!'; e.classList.toggle('hot', v < 11); });
  set($('pips'), 'p', M.score.join(), e => { e.innerHTML = [0, 1].map(t => `<span class="t${t}">${[0, 1].map(i => `<i class="${M.score[t] > i ? 'on' : ''}"></i>`).join('')}</span>`).join(''); });
  set($('mash'), 'm', u.heldBy === 'claw', (e, v) => { e.hidden = !v; }); if (u.heldBy === 'claw') $('mash').style.setProperty('--w', u.wiggle);
}
let sayT = 0; function say(t, s = 1.2, cls = '') { const e = $('say'); e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'show ' + cls; sayT = s; }
let hintT = 0; function hint(t, s = 4) { const e = $('hint'); e.textContent = t; e.classList.add('show'); hintT = s; }

function result(win) {
  const crown = cup !== null && win && cup === CUP.length - 1; snd.setMood(0); snd.play(win ? 'win' : 'lose');
  if (cup !== null && win) { save.cup = crown ? 0 : cup + 1; if (crown) save.crowns = (save.crowns || 0) + 1; store.set({ cup: save.cup, crowns: save.crowns }); }
  const best = [...M.units.slice(0, 3)].sort((a, b) => b.done.dmg + b.done.heal + b.done.ko * 40 - a.done.dmg - a.done.heal - a.done.ko * 40)[0];
  $('endTitle').textContent = crown ? 'You own the machine' : win ? 'Stuffing beaten' : 'Out of stuffing';
  $('endText').textContent = crown ? 'Five teams down. Every toy on the shelves now answers to you.' : win ? `${foesNow.name} need a needle and thread.${cup !== null ? ` Next: ${CUP[cup + 1].name}.` : ''}` : `${foesNow.name} are still in one piece. Try another trio, or watch who the claw is after.`;
  $('endRows').innerHTML = M.units.slice(0, 3).map(u => `<li class="${u === best ? 'best' : ''}"><img src="${pics.face[u.kind]}" alt=""><b>${u.def.name}${u === best ? '<small>Best toy</small>' : ''}</b><span>${Math.round(u.done.dmg)}<small>damage</small></span><span>${u.done.ko}<small>KOs</small></span><span>${Math.round(u.done.heal)}<small>patched</small></span></li>`).join('');
  $('again').textContent = win ? cup === null || crown ? 'Play again' : 'Next fight' : 'Fight again'; $('again').dataset.win = win ? 1 : ''; go2('end');
}
const go2 = m => { mode = m; document.body.dataset.mode = m; };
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
const keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, held = { atk: 0 };
const KEY = { KeyJ: 'atk', KeyK: 'a', KeyL: 'b', Space: 'dodge', Enter: 'atk' };
addEventListener('keydown', e => {
  if (e.code === 'Escape') { if (mode === 'fight') pause(!paused); return; }
  if (mode !== 'fight' || paused || e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space') && !e.target.closest('#hud')) return;
  if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) for (let i = 1; i < 3; i++) if (M.units[(sel + i) % 3].alive) { control((sel + i) % 3); break; } return; }
  if (/^Digit[123]$/.test(e.code)) control(+e.code[5] - 1);
  if (KEY[e.code] || /^(Key[WASD]|Arrow)/.test(e.code)) { e.preventDefault(); keys.add(e.code); if (KEY[e.code] && !e.repeat) hit(KEY[e.code]); }
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); held.atk = 0; });
function hit(k) { if (M && mode === 'fight' && !paused) { if (M.claw.mode === 'play' && M.claw.team === 0) { if (k === 'atk' && M.claw.t > .5) M.clawIn.drop = true; return; } const u = M.units[sel]; press(u, k); if (k !== 'atk') u.buf[k] = .5; // a press during another move still counts
    if (k === 'a' || k === 'b') { if ((k === 'a' ? u.cdA : u.cdB) > .5) snd.play('clack'); else if (able(u) && ACTS[u.def[k]].can?.(M, u) === false) hint(u.def[k] === 'restuff' ? 'Nobody needs stuffing' : 'No enemy close enough', 1.4); } } }
for (const [id, k] of [['bAtk', 'atk'], ['bDodge', 'dodge']]) { const b = $(id); b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); hit(k); if (k === 'atk') held.atk = M.claw.mode === 'play' && M.claw.team === 0 ? 0 : 1; }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { b.classList.remove('down'); if (k === 'atk') held.atk = 0; }; }
// skills: tap to use with automatic aim; drag to aim yourself, let go to use, drag back to the middle to cancel
const drag = { key: null, id: null, x: 0, y: 0, on: false, t: 0 };
const toYaw = (x, y) => portrait ? Math.atan2(-y, x) : Math.atan2(x, y);
for (const [id, k] of [['bA', 'a'], ['bB', 'b']]) {
  const b = $(id), own = e => drag.key === k && e.pointerId === drag.id, stop = e => { if (own(e)) { drag.key = null; b.classList.remove('aim'); } if (drag.key !== k) b.classList.remove('down'); };
  b.onpointerdown = e => { e.preventDefault(); if (!M || drag.key === k) return; const u = M.units[sel]; b.classList.add('down'); if (SKILLS[u.def[k]].zone[0] === 'ring' || (k === 'a' ? u.cdA : u.cdB) > .25 || !u.alive || u.heldBy !== -1 || drag.key) { hit(k); return; } b.setPointerCapture(e.pointerId); Object.assign(drag, { key: k, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, on: false, t: performance.now(), b }); };
  b.onpointermove = e => { if (!own(e)) return; drag.x = e.clientX - drag.ox; drag.y = e.clientY - drag.oy; if (Math.hypot(drag.x, drag.y) > 16) { drag.on = true; } b.classList.toggle('aim', drag.on && Math.hypot(drag.x, drag.y) > 16); };
  b.onpointerup = e => { if (own(e) && M) { const n = Math.hypot(drag.x, drag.y), u = M.units[sel]; if (!drag.on) hit(k); else if (n > 16) { u.aimYaw = toYaw(drag.x, drag.y); u.aimD = reach(n); hit(k); } } stop(e); }; b.onpointercancel = b.onlostpointercapture = stop;
}
const shown = { key: '', yaw: 0, d: 0 }, hints = { sel: -1, preview: null, goal: null }, show1 = (key, yaw, d) => { shown.key = key; shown.yaw = yaw; shown.d = d; return shown; };
const reach = n => Math.max(1.5, Math.min(5, 1.5 + (n - 16) / 50 * 3.5));
function preview() {
  if (!drag.key || !M) return null; const u = M.units[sel], n = Math.hypot(drag.x, drag.y); if (drag.on) return n > 16 ? show1(drag.key, toYaw(drag.x, drag.y), reach(n)) : null; if (performance.now() - drag.t < 110) return null;
  const v = aim(M, u, 9); return show1(drag.key, v ? Math.atan2(v.x - u.x, v.z - u.z) : u.yaw, v ? Math.min(5, dist(u, v)) : 3);
}
const pad = $('pad'), nub = $('nub');
// the stick: a drag anywhere that is not a button. The newest finger wins, so a lost finger can never lock it.
const letGo = () => { stick.id = null; stick.x = stick.y = 0; nub.classList.remove('on'); nub.style.cssText = ''; nub.firstElementChild.style.transform = ''; };
pad.onpointerdown = e => { e.preventDefault(); if (stick.id !== null && stick.live > performance.now() - 250) return; try { pad.setPointerCapture(e.pointerId); } catch { /* already gone */ } Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, live: performance.now() }); nub.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;bottom:auto`; nub.classList.add('on'); };
addEventListener('pointermove', e => { if (e.pointerId !== stick.id) return; stick.live = performance.now(); const R = 46; let x = e.clientX - stick.ox, y = e.clientY - stick.oy; const d = Math.hypot(x, y); if (d > R * 1.5) { stick.ox += x * (1 - R * 1.5 / d); stick.oy += y * (1 - R * 1.5 / d); nub.style.left = stick.ox + 'px'; nub.style.top = stick.oy + 'px'; } const k = Math.min(1, R / (d || 1)); x *= k; y *= k; stick.x = x / R; stick.y = y / R; nub.firstElementChild.style.transform = `translate(${x}px,${y}px)`; });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === stick.id) letGo(); });
addEventListener('blur', letGo);
// claim the touch at once, so that neither the browser nor an app around it turns the drag into a swipe
for (const el of [pad, ...document.querySelectorAll('.act')]) el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (mode === 'fight') e.preventDefault(); }, { passive: false }); document.addEventListener('contextmenu', e => { if (mode === 'fight') e.preventDefault(); });
const gp = {}; function gamepad() { const g = navigator.getGamepads?.().find?.(p => p); if (!g) return null; const b = i => g.buttons[i]?.pressed; for (const [i, k] of [[0, 'dodge'], [2, 'atk'], [3, 'a'], [1, 'b']]) { if (b(i) && !gp[i]) hit(k); gp[i] = b(i); } if (b(5) && !gp[5]) for (let i = 1; i < 3; i++) if (M.units[(sel + i) % 3].alive) { control((sel + i) % 3); break; } gp[5] = b(5); held.pad = b(2); const [x, y] = g.axes; return Math.hypot(x, y) > .2 ? [x, y] : null; }
let lifting = 0;
function steer() {
  const u = M.units[sel], mine = M.claw.mode === 'play' && M.claw.team === 0; if (!u.alive && !mine) return; let x = stick.x, y = stick.y; const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  x += k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); y += k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'); const g = gamepad(); if (g) { x += g[0]; y += g[1]; }
  const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } if (n < .14) x = y = 0;
  if (mine) { const c = M.clawIn; c.x = portrait ? -y : x; c.z = portrait ? x : y; if (lesson) u.mx = u.mz = 0; return; }
  if (u.buf.a <= 0 && u.buf.b <= 0) u.aimYaw = null;
  if (portrait) { u.mx = -y; u.mz = x; } else { u.mx = x; u.mz = y; }
  if ((held.atk || held.pad || keys.has('KeyJ')) && able(u) && !u.coin) { const w = mainAction(M, u); if (w === 'hit') { lifting = 0; press(u, 'atk'); } else if (w === 'lift' && ++lifting > 14) { lifting = 0; press(u, 'atk'); } }
}

// ---------- what a hit looks and sounds like ----------
const WARM = [[1, .82, .35], [1, .95, .8], [1, .55, .3]], WHITE = [1, .98, .93], bump = v => { if (!calm) shake = Math.min(1, shake + v); };
function onEvent(e) {
  const live = mode === 'fight' || mode === 'end', P = (n, ...a) => live && snd.play(n, ...a), c = e.u != null && e.u >= 0 ? cast[e.u] : null, mine = e.u === sel || e.by === sel;
  switch (e.type) {
    case 'hit': { const p = e.power; c.a.hit = .5 + p * .3; c.a.impulse(-2.5 - p * 2.2); fx.burst(STAR, 2 + p * 3, e.x, e.y, e.z, 4 + p * 2, .26 + p * .1, .35, WARM, { up: .5 }); fx.burst(PUFF, 1 + p * 3, e.x, e.y, e.z, 2.5 + p, .3 + p * .08, .6, WHITE, { grav: 3 }); if (p > 1) { fx.burst(THREAD, 2, e.x, e.y, e.z, 4, .35, .7, [M.units[e.u].team ? .95 : .2, .3, M.units[e.u].team ? .25 : .95]); stop = Math.max(stop, .06); bump(.3); P('rip'); if (Math.random() < .4) fx.word(Math.random() < .5 ? 0 : 6, e.x, e.y + 1, e.z, .9); } P('thump', p); if (p > 0 || Math.random() < .5) P('squeak', M.units[e.u].r * 1.7); break; }
    case 'act': if (SKILLS[e.id] && live) fx.name(e.id, M.units[e.u]); break;
    case 'swing': floor.swipe(M.units[e.u], e.heavy, e.light); P('whoosh', e.heavy ? 1 : 0); break;
    case 'dizzy': fx.word(8, e.x, e.y + .5, e.z, .95); P('dizzy'); c.a.impulse(3); break;
    case 'dodged': fx.word(9, e.x, e.y + .4, e.z, .9); P('go'); break;
    case 'lift': P('lift'); cast[e.v].a.impulse(4); break;
    case 'bump': arena.bump(e.i); P('bell'); fx.ring(e.x, e.z, 2.3, '#ffe08a'); if (c) { c.a.impulse(-5); bump(.5); stop = Math.max(stop, .07); fx.word(5, e.x, 2.4, e.z, .95); fx.burst(STAR, 8, e.x, .9, e.z, 6, .32, .5, WARM, { up: .6 }); } break;
    case 'coin': P('coin'); if (live) say('Coin!', .9, 'small'); break;
    case 'coinTake': P('coin'); fx.ring(M.units[e.u].x, M.units[e.u].z, 1.8, '#ffd23a'); break;
    case 'coinDrop': case 'tink': P('tink'); break;
    case 'coinIn': P('prize'); P('motor', 1.6); arena.cheer = 1; fx.burst(STAR, 24, 0, 2.4, ARENA.slot.z, 6, .4, .9, WARM, { up: 1 }); if (live) say(e.team === 0 ? 'You drive!' : 'Their claw!', 1.1, e.team === 0 ? '' : 'warn'); break;
    case 'whoosh': P('whoosh', 1); fx.ring(e.x, e.z, e.r); break;
    case 'block': P('clank'); c.a.impulse(3); fx.word(7, e.x, e.y + .9, e.z, .8); break;
    case 'splat': arena.splat(e.x, e.y, e.z, e.power); c.a.impulse(-4); fx.word(2, e.x - e.nx, e.y + 1, e.z - e.nz); P('glass'); bump(.55); stop = Math.max(stop, .08); arena.cheer = Math.max(arena.cheer, .7); break;
    case 'slam': fx.ring(e.x, e.z, e.r * 1.2, '#ffe9b8'); fx.burst(DUST, 14, e.x, .2, e.z, 5, 1, .7, WHITE, { grav: 0, grow: 1.4, up: 0 }); P('slam'); bump(.6); break;
    case 'land': if (e.power > 4) { c.a.impulse(-Math.min(6, e.power * .55)); fx.burst(DUST, 5, e.x, .1, e.z, 2, .6, .5, WHITE, { grav: 0, grow: 1, up: 0 }); P('soft'); } else c.a.impulse(-1.6); break;
    case 'stomp': fx.burst(DUST, 3, e.x, .15, e.z, 1.5, .7, .5, WHITE, { grav: 0, grow: 1.2, up: 0 }); P('thump', 0); break;
    case 'bonk': fx.word(1, e.x, e.y + .4, e.z, .85); c.a.impulse(-6); P('boing'); break;
    case 'fishslap': fx.word(3, e.x, e.y + .9, e.z); P('slap'); bump(.4); stop = Math.max(stop, .09); break;
    case 'grab': case 'squeeze': P('squeak', 1.1); if (e.type === 'squeeze') cast[e.v].a.impulse(5); break;
    case 'toss': cast[e.v].a.impulse(4); P('whoosh', 1); break;
    case 'throw': P('whoosh', 1); break; case 'clack': case 'tock': if (Math.random() < .6) P('clack'); break;
    case 'flip': fx.ring(e.x, e.z, 2.2, '#8fd0ff'); P('boing'); P('rip'); fx.burst(PUFF, 8, e.x, e.y, e.z, 4, .4, .6, WHITE); break;
    case 'heal': P('heal'); c.a.impulse(2.2); fx.burst(PUFF, 5, e.x, e.y, e.z, 1.4, .3, .5, WHITE, { grav: -1 }); break;
    case 'ko': fx.burst(PUFF, 26, e.x, e.y + .7, e.z, 5.5, .55, 1.3, WHITE, { grav: 4, drag: 1.2 }); fx.burst(THREAD, 6, e.x, e.y + .7, e.z, 5, .4, 1, [1, .9, .7]); P('rip'); P('slam'); P('cheer'); bump(.5); stop = .1; arena.cheer = 1; down(e); break;
    case 'prize': P('prize'); P('cheer'); arena.cheer = 1; bump(.4); fx.burst(STAR, 22, 0, 1, CHUTE.z - .5, 7, .4, 1, WARM, { up: 1.2 }); down(e, true); break;
    case 'clawStart': P('motor', 2.2); if (live && e.u === sel) hint('The claw is after you. Keep moving!', 2.4); break;
    case 'clawLock': P('tick'); break; case 'clawDrop': P('motor', .4); break;
    case 'clawHit': P('clank'); bump(.45); fx.ring(e.x, e.z, 1.8, '#ff8a5a'); if (live && e.u >= 0) { cast[e.u].a.impulse(6); snd.play('motor', 2.6); } break;
    case 'wiggle': c.a.impulse(1.6); if (mine) P('squeak', .9); break;
    case 'slip': P('boing'); fx.word(5, M.units[e.u].x, M.units[e.u].y + 1.2, M.units[e.u].z); break;
    case 'tiltWarn': P('alarm'); if (live) say('Tilt!', .9, 'warn'); break; case 'tilt': P('slam'); bump(.7); break;
    case 'tip': P('boing'); break; case 'pop': P('pop'); fx.burst(STAR, 4, e.x, e.y, e.z, 2, .2, .3, WHITE); break;
    case 'overtime': if (live) { say('Seams are splitting', 1.4, 'warn'); snd.setMood(2); } break;
    case 'fight': if (live && !lesson) { say('Fight!', .7); snd.play('go'); } arena.cheer = .8; break;
    case 'round': slow = 1.3; if (live) { arena.cheer = 1; snd.play('cheer'); setTimeout(() => { if (mode === 'fight' && M) say(e.team === 0 ? e.match ? 'You win!' : 'Round won' : e.match ? 'Beaten' : 'Round lost', 2); }, 700); } break;
    case 'reset': if (live) { snd.setMood(1); if (!M.units[sel].alive) sel = 0; M.control = sel; hud(); intro(); } M.units.forEach((u, i) => { cast[i].yaw = u.yaw; cast[i].a = new Animator(cast[i].p); }); break;
    case 'done': if (mode === 'fight') result(e.team === 0); else attract(); break;
  }
}
function down(e, prize) { if (mode !== 'fight') return; const u = M.units[e.u]; if (!lesson) hint(prize ? `${u.def.name} is a prize now` : `${u.def.name} is out of stuffing`, 2); if (e.u === sel && M.phase === 'fight') { const n = M.units.slice(0, 3).filter(v => v.alive).sort((a, b) => b.hp - a.hp)[0]; if (n) setTimeout(() => { if (M && !M.units[sel].alive && n.alive) control(n.id); }, 500); } }

// what the demonstrating toy is doing right now
const JUMP = { flop: [.22, .8, 1.3], dropkick: [.16, .5, .45], headhop: [0, .8, 1.1] };
const still = { speed: 0, vx: 0, vz: 0, vy: 0, yaw: 0, state: 'free', ground: true, hp: 1, fury: 0, calm: true, cheer: false, act: undefined, t: 0, at: 0, hold: false, len: 0 };
function show(i, dt, yaw, cheer) {
  const c = cast[i], S = still; c.lift = 0; S.yaw = yaw; S.cheer = cheer && !demo; S.calm = S.ground = true; S.act = undefined; S.hold = false; S.len = S.fury = 0; if (!demo || demo.i !== i || mode !== 'pick') return S;
  const { id, key, dur } = demo, t = demo.t += dt; if (t > dur + .9) { showOff(key === 'a' ? 'b' : 'a'); return S; } S.calm = false; if (t < 0 || t > dur) return S;
  const up = JUMP[id]; if (up && t > up[0] && t < up[0] + up[1]) { const q = (t - up[0]) / up[1]; c.lift = 4 * up[2] * q * (1 - q); }
  S.act = id; S.t = t; S.at = Math.min(1, t / ACTS[id].dur); S.ground = !c.lift; S.hold = (id === 'hug' || id === 'chomp') && t > .4; S.len = id === 'yank' && t > .2 ? Math.max(0, 1.7 * Math.sin(Math.min(1, (t - .2) / .7) * Math.PI)) : 0; S.fury = id === 'flip' && t > .25 ? 1 : 0; return S;
}

// ---------- each frame ----------
const pz = {}, lerp = (a, b, k) => a + (b - a) * k; // one pose request, filled again for each toy
function pose(dt, k) {
  for (let i = 0; i < M.units.length; i++) {
    const u = M.units[i], c = cast[i]; u.rx = lerp(u.px ?? u.x, u.x, k); u.ry = lerp(u.py ?? u.y, u.y, k); u.rz = lerp(u.pz ?? u.z, u.z, k);
    c.yaw += wrap(u.yaw - c.yaw) * (1 - Math.exp(-dt * 20)); const win = M.phase === 'over' && M.roundWinner === u.team && u.alive && u.ground && !u.act || M.phase === 'done' && u.alive && u.ground;
    const state = !u.alive ? 'out' : u.heldBy === 'claw' ? 'claw' : u.heldBy !== -1 ? M.units[u.heldBy].act?.id === 'carry' ? 'lifted' : 'held' : u.dizzy > 0 && u.down <= 0 && u.ground ? 'dizzy' : u.stuck > 0 ? 'stuck' : u.down > 0 ? 'tumble' : u.stun > .1 && !u.act ? 'stun' : !u.ground && !u.act && u.y > .15 ? 'air' : 'free';
    const a = u.act; let len = 0; if (a?.id === 'yank' && a.t > .2) len = Math.max(0, a.len - .4);
    const g = c.p.group; g.position.set(u.rx, u.ry, u.rz); g.rotation.y = c.yaw; g.visible = u.y > -5; g.rotation.x = 0;
    if (state === 'stuck') { g.position.x += (u.nx || 0) * .22; g.position.z += (u.nz || 0) * .22; g.scale.set(c.p.S.scale * 1.12, c.p.S.scale, c.p.S.scale * .55); } else { const s = c.p.S.scale; g.scale.x += (s - g.scale.x) * Math.min(1, dt * 12); g.scale.y = s; g.scale.z += (s - g.scale.z) * Math.min(1, dt * 12); }
    const m = pz; m.speed = u.ground ? Math.hypot(u.vx, u.vz) : 0; m.vx = u.vx; m.vz = u.vz; m.vy = u.vy; m.yaw = c.yaw; m.state = state; m.act = a?.id; m.at = a ? Math.min(1, (a.t + k * DT) / a.dur) : 0; m.t = a ? a.t + k * DT : 0; m.hold = u.hold !== -1; m.got = a?.got != null; m.ground = u.ground; m.hp = u.hp / u.max; m.fury = u.fury; m.coin = u.coin; m.cheer = win; m.len = len; m.wig = u.wiggle; m.calm = M.phase === 'ready' && M.phaseT < 1.6; c.a.update(dt, m);
    if (u.fury > 0 && Math.random() < dt * 14) fx.add(THREAD, u.rx + (Math.random() - .5), u.ry + .5 + Math.random(), u.rz + (Math.random() - .5), 0, 1.5, 0, .22, .5, [.5, .8, 1]);
    if (a && (a.id === 'spin' || a.id === 'slide' || a.id === 'dropkick') && Math.random() < dt * 30) fx.add(DUST, u.rx, u.ry + .25, u.rz, 0, .3, 0, .8, .4, WHITE, { grav: 0, grow: 1 });
    if (state === 'stun' && u.dizzy <= 0 && Math.random() < dt * 9) { const an = Math.random() * 6.3; fx.add(STAR, u.rx + Math.cos(an) * .5, u.ry + 1.75 * c.p.S.scale, u.rz + Math.sin(an) * .5, -Math.sin(an) * 2, .3, Math.cos(an) * 2, .24, .5, WARM[0], { grav: 0 }); }
  }
}
const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function camera(dt) {
  const half = Math.tan(cam.fov * Math.PI / 360); let el = .86, side = 0;
  if (mode === 'pick' || !M) {
    // the trio on the mat, framed in the free part of the screen
    const t = performance.now() / 1000; cam.position.set(calm ? 0 : Math.sin(t * .25) * .5, 2.3, portrait ? 11 : 4.6); cam.up.copy(UP); cam.lookAt(0, .8, -3); cam.setViewOffset(W, H, portrait ? 0 : W * .19, portrait ? H * .27 : H * .06, W, H); return;
  }
  cam.clearViewOffset();
  let n = 0, cx = 0, cz = 0, x0 = 13, x1 = -13, z0 = 9, z1 = -9; const fight = mode === 'fight';
  for (const u of M.units) { if (!u.alive || u.fallen) continue; const w = fight && u.id === sel ? 2.2 : 1; cx += u.rx * w; cz += u.rz * w; n += w; x0 = Math.min(x0, u.rx); x1 = Math.max(x1, u.rx); z0 = Math.min(z0, u.rz); z1 = Math.max(z1, u.rz); }
  const me = M.units[sel], claw = M.claw, drive = fight && claw.mode !== 'idle' && claw.mode !== 'rest' && claw.team === 0, lock = fight && me.alive && !me.fallen;
  if (lock) { // the player first, then whoever is near
    let w = 1, x = 0, z = 0; for (const u of M.units) { if (u === me || !u.alive || u.fallen) continue; const d = Math.hypot(u.rx - me.rx, u.rz - me.rz), q = (u.team ? .34 : .16) / (1 + (d / 5) ** 2); x += (u.rx - me.rx) * q; z += (u.rz - me.rz) * q; w += q; }
    cv.tx = me.rx + x / w; cv.tz = me.rz + z / w; cv.td = portrait ? 24.5 : 16.2;
  } else if (n) { cv.tx = cx / n * .6 + (x0 + x1) * .2; cv.tz = cz / n * .6 + (z0 + z1) * .2; cv.td = Math.max(portrait ? 20 : 14, Math.min(portrait ? 31 : 21, portrait ? Math.max((z1 - z0) * .5 / (half * cam.aspect), (x1 - x0) * .5 / half + 6) : (x1 - x0 + 5) * .5 / (half * cam.aspect))); }
  if (lock && (me.coin || me.act?.id === 'carry')) { const g = me.coin ? ARENA.slot : CHUTE, d = Math.hypot(g.x - me.rx, g.z - me.rz), k = Math.min(.5, 4.5 / (d + .1)); cv.tx = me.rx + (g.x - me.rx) * k; cv.tz = me.rz + (g.z - me.rz) * k; cv.td += portrait ? 4 : 1.5; }
  if (drive) { cv.tx = claw.x; cv.tz = claw.z; cv.td = portrait ? 28 : 19.5; }
  if (M.phase === 'ready' && !lesson) cv.td = (portrait ? 27 : 20) - Math.min(1, M.phaseT / 2) * 4; if (M.phase === 'over') cv.td *= .85;
  cv.tx = Math.max(-9.5, Math.min(9.5, cv.tx)); cv.tz = Math.max(portrait ? -6.5 : -5.2, Math.min(portrait ? 6.5 : 5.4, cv.tz));
  if (lock && portrait && !drive) { const hw = half * cam.aspect * cv.d - 1.4, z = me.rz; cv.tz = Math.max(z - hw, Math.min(z + hw, cv.tz)); }
  const k = 1 - Math.exp(-dt * 3.6); cv.x += (cv.tx - cv.x) * k; cv.z += (cv.tz - cv.z) * k; cv.d += (cv.td - cv.d) * k;
  const roll = M.tilt.k * (portrait ? M.tilt.dz : M.tilt.dx) * -.09, warn = M.tilt.mode === 'warn' && !calm ? Math.sin(M.tilt.t * 40) * .008 : 0; cv.roll += (roll + warn - cv.roll) * Math.min(1, dt * 6);
  el = portrait ? 1.0 : .84; const h = Math.sin(el) * cv.d, b = Math.cos(el) * cv.d, s2 = shake * shake * .5, j = () => (Math.random() - .5) * s2; shake = Math.max(0, shake - dt * 2.4);
  if (portrait) { cam.position.set(cv.x - b - .8 + j(), h + j(), cv.z + j()); V.set(cv.x - .8, .5, cv.z); } else { cam.position.set(cv.x + j(), h + j(), cv.z + b + j()); V.set(cv.x, .5, cv.z + .2); }
  cam.up.copy(UP); cam.lookAt(V); cam.rotateZ(cv.roll);
  if (mode === 'end') cam.setViewOffset(W, H, portrait ? 0 : -W * .2, portrait ? -H * .24 : 0, W, H);
}
function snapshot() { for (const o of M.units) { o.px = o.x; o.py = o.y; o.pz = o.z; } for (const o of M.balls) { o.px = o.x; o.py = o.y; o.pz = o.z; } for (const o of M.fluff) { o.px = o.x; o.py = o.y; o.pz = o.z; } { const o = M.coin; o.px = o.x; o.py = o.y; o.pz = o.z; } const c = M.claw; c.px = c.x; c.py = c.y; c.pz = c.z; }
function advance(dt) {
  if (M && !paused) {
    let k = 1; if (stop > 0) { stop -= dt; k = .06; } else if (slow > 0) { slow -= dt; k = .28; }
    acc += dt * k; const m0 = M; while (acc >= DT) { acc -= DT; snapshot(); if (mode === 'fight') { if (lesson) teach(); if (M !== m0) { acc = 0; snapshot(); break; } steer(); } step(M); for (const e of M.events) { if (lesson && e.type === 'act' && SKILLS[e.id] && e.u === sel) lesson.used = STEPS[lesson.i].t === 'Aim a skill'; onEvent(e); if (M !== m0) break; } if (M !== m0) { acc = 0; snapshot(); break; } M.events.length = 0; }
    if (mode === 'fight') { if (M.phase === 'ready') { const n = 3 - Math.floor(M.phaseT); if (n !== H$.count && n > 0) { H$.count = n; if (n < 3) say(n, .6, 'count'); snd.play('tick'); } } else H$.count = 0; }
    const vdt = dt * k; pose(vdt, acc / DT); arena.update(vdt, M, acc / DT); if (mode === 'fight') { goal(); hints.sel = sel; hints.preview = preview(); hints.goal = now.at; } else { hints.sel = -1; hints.preview = hints.goal = null; } floor.update(vdt, M, hints); fx.update(vdt, M, acc / DT, mode === 'fight' ? sel : -1); if (mode === 'fight') drawHud();
  } else if (!M) {
    cast.forEach((c, i) => { const n = cast.length, g = c.p.group; g.position.set((i - (n - 1) / 2) * (portrait ? 1.2 : 1.6), 0, i === 1 && n === 3 ? -2.3 : -3); g.rotation.y = (i - (n - 1) / 2) * .16; c.pop = Math.max(0, (c.pop || 0) - dt * .7); c.a.update(dt, show(i, dt, g.rotation.y, c.pop > .25)); g.position.y = c.lift || 0; if (c.pop === 0) c.pop = 0; });
    arena.update(dt, null, 0); floor.update(dt, null); fx.update(dt, null, 0, -1);
  }
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').className = ''; if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('show');
  camera(dt); arena.claw.visible = arena.cable.visible = !!M; if (!M) arena.aim.visible = false; arena.chute.visible = !!M || !portrait; arena.balls.visible = !!M;
}
let broken = false, last = 0, fAcc = 0, fN = 0, bad = 0, good = 0, raised = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016), raw = now - last; last = now;
  advance(dt); renderer.render(scene, cam);
  // pick a pile thickness and resolution the device can hold at 60
  if (raw < 250 && !broken) { fAcc += raw; fN++; } if (fN >= 60) { const ms = fAcc / fN; $('fps').textContent = `0.2.1, ${Math.round(1000 / ms)} fps, sharpness ${renderer.getPixelRatio().toFixed(1)}`; if (!Q.has('q') && !paused) { if (ms > 18.6) { bad++; good = 0; } else if (ms < 12.5) { good++; bad = 0; } else bad = good = 0; if (bad >= 2 && level > 0) { setLevel(level - 1); bad = 0; raised = 2; } if (good >= 5 && level < 4 && raised < 2) { setLevel(level + 1); good = 0; raised++; } } fAcc = fN = 0; }
}

addEventListener('error', e => { if (e.message) { $('fps').textContent = `0.2.1 error: ${e.message}`; broken = true; } });
async function boot() {
  const bar = v => { $('loadBar').style.transform = `scaleX(${v})`; };
  await Promise.race([Promise.all([document.fonts.load('40px Chango'), document.fonts.load('800 16px "Baloo 2"')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  for (const [i, k] of IDS.entries()) { pattern(k); bar(.05 + (i + 1) / IDS.length * .4); await new Promise(r => setTimeout(r)); }
  arena = buildArena(scene, renderer); floor = new Floor(scene); fx = new Fx(scene, Object.fromEntries(Object.entries(SKILLS).map(([k, v]) => [k, v.name]))); bar(.6); await new Promise(r => setTimeout(r));
  await photograph(v => bar(.6 + v * .38)); setLevel(level); addEventListener('resize', size); if (team.length) look = team[0];
  $('faces').innerHTML = ['bear', 'octopus', 'penguin'].map(k => `<img src="${pics.face[k]}" alt="">`).join('');
  go('title'); advance(.016); renderer.compile(scene, cam);
  if (DEBUG) { window.game = { run(sec, draw = 1) { for (let t = 0; t < sec; t += 1 / 60) advance(1 / 60); if (draw) renderer.render(scene, cam); }, get M() { return M; }, get mode() { return mode; }, go, control, press: hit, stick, setLevel, learn, preview, get lesson() { return lesson; }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, progs: renderer.info.programs.length }), set team(t) { team = t; }, cast: () => cast, snd }; } else requestAnimationFrame(t => { last = t; frame(t); });
  window.done = 1;
}
boot().catch(e => { console.error(e); $('loadMsg').textContent = 'This browser could not start the 3D view. Try the latest Chrome, Safari or Firefox.'; });
