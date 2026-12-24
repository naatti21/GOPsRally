import * as THREE from '../vendor/three.module.min.js';
import { createMatch, step, press, ARENA, DT, able, dist, wrap } from './sim.js';
import { TOYS, IDS, SKILLS, CUP } from './toys.js';
import { ACTS } from './skills.js';
import { Plush, pattern, setShells } from './plush.js';
import { Animator } from './anim.js';
import { buildArena } from './arena.js';
import { Fx, PUFF, STAR, THREAD, DUST } from './fx.js';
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
const LEVELS = [[5, 1], [7, 1.25], [9, 1.6], [12, 2], [15, 2]]; let level = Q.has('q') ? +Q.get('q') : touch ? 2 : 3;
function setLevel(n) { level = Math.max(0, Math.min(LEVELS.length - 1, n)); setShells(LEVELS[level][0]); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LEVELS[level][1])); size(); }
let W = 1, H = 1, portrait = false;
function size() { W = innerWidth; H = innerHeight; portrait = H > W * 1.05; renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); document.body.classList.toggle('portrait', portrait); if (arena) arena.view(portrait ? 'left' : 'front'); }
let arena, fx;

// ---------- pictures of the toys, taken by the same renderer ----------
const pics = { face: {}, act: {} };
async function photograph(progress) {
  const S = 176, r = renderer, s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 30), shot = document.createElement('canvas'); shot.width = shot.height = S; const g = shot.getContext('2d');
  s.environment = scene.environment; s.add(new THREE.HemisphereLight('#fff2dd', '#8a6a5a', 1.05)); const d = new THREE.DirectionalLight('#fff', 1.7); d.position.set(-2, 4, 5); s.add(d); r.setPixelRatio(1); r.setSize(S, S, false); setShells(9); r.setClearColor(0, 0);
  const snap = () => { r.render(s, c); g.clearRect(0, 0, S, S); for (let i = 0; i < 5; i++) g.drawImage(r.domElement, 0, 0, S, S); return shot.toDataURL('image/png'); };
  const rest = { speed: 0, vx: 0, vz: 0, vy: 0, yaw: 0, state: 'free', ground: true, hp: 1, fury: 0 };
  for (const [i, k] of IDS.entries()) {
    const t = new Plush(k, 0, '#ffd9a0'); s.add(t.group); let a = new Animator(t);
    for (let j = 0; j < 20; j++) a.update(1 / 60, { ...rest, calm: true });
    const hy = t.p.bones.head[2] * t.S.scale; c.position.set(.9, hy + .5, 4.6); c.lookAt(0, hy + .26, 0); pics.face[k] = snap();
    for (const id of ['heavy', TOYS[k].a, TOYS[k].b]) {
      const at = { heavy: .27, hug: .4, flop: .6, dropkick: .42, headhop: .3, yank: .42, stampede: .75, shellup: .5, spin: .9, chomp: .22, tail: .36, slapstorm: .5, flip: .42, fish: .42, slide: .6, pitch: .34, restuff: .5 }[id];
      a = new Animator(t); a.blink = 9; for (let j = 0; j < 20; j++) a.update(1 / 60, { ...rest });
      for (let u = 0; u < at; u += 1 / 60) a.update(1 / 60, { ...rest, act: id, t: u, at: u / ACTS[id].dur, hold: id === 'hug' && u > .3, ground: !['flop', 'dropkick', 'headhop'].includes(id), len: id === 'yank' ? 1.6 : 0, fury: id === 'flip' ? 1 : 0 });
      const lie = ['slide', 'spin', 'flop'].includes(id); c.position.set(3.6, 2.1, 4.6); c.lookAt(id === 'yank' ? .0 : 0, lie ? .55 : .85, id === 'yank' ? .7 : .15); pics.act[id === 'heavy' ? 'atk-' + k : id] = snap();
    }
    s.remove(t.group); t.dispose(); progress((i + 1) / IDS.length); await new Promise(r => setTimeout(r));
  }
}

// ---------- game state ----------
let mode = 'load', M = null, cast = [], sel = 0, team = (save.team || []).filter(k => TOYS[k]).slice(0, 3), look = 'bear', cup = null, foesNow = CUP[0], paused = false, acc = 0, slow = 0, stop = 0, shake = 0, punch = 0, showTeam = [];
const cv = { x: 0, z: 0, d: 20, tx: 0, tz: 0, td: 20, roll: 0, el: .9 };

function clearCast() { for (const c of cast) { scene.remove(c.p.group); c.p.dispose(); } cast = []; }
function makeCast(list) { clearCast(); cast = list.map(([k, t]) => { const p = new Plush(k, t, TEAM[t]); scene.add(p.group); return { p, a: new Animator(p), yaw: 0 }; }); }

function startMatch(mine, enemy, opts) {
  M = createMatch({ teams: [mine, enemy], seed: Math.random() * 1e9 | 0, ...opts }); makeCast(M.units.map(u => [u.kind, u.team])); M.units.forEach((u, i) => { cast[i].yaw = u.yaw; }); acc = 0; slow = stop = 0;
}
const attract = () => { const p = [...IDS].sort(() => Math.random() - .5); startMatch(p.slice(0, 3), p.slice(3, 6), { skill: [.7, .7], wins: 9 }); };

function go(m) {
  mode = m; document.body.dataset.mode = m; paused = false; $('pause').hidden = true;
  snd.setMood(m === 'fight' ? 1 : 0);
  if (m === 'title') { attract(); $('cupBtn').querySelector('small').textContent = save.cup > 0 && save.cup < CUP.length ? `Fight ${save.cup + 1} of ${CUP.length}` : save.crowns ? `Won ${save.crowns} time${save.crowns > 1 ? 's' : ''}` : 'Five teams, one machine'; }
  if (m === 'pick') { M = null; drawPick(); stage(); }
  if (m === 'fight') { hud(); }
}

// ---------- choosing the team ----------
function stage() { makeCast(team.map(k => [k, 0])); }
function drawPick() {
  $('grid').innerHTML = IDS.map(k => `<button data-k="${k}" class="toy" aria-pressed="${team.includes(k)}"><img src="${pics.face[k]}" alt=""><b>${TOYS[k].name}</b></button>`).join('');
  const t = TOYS[look], bar = (n, v) => `<i>${n}</i><span class="bar"><span style="width:${v}%"></span></span>`;
  $('card').innerHTML = `<h2>${t.name}</h2><p class="role">${t.species}, ${t.role.toLowerCase()}</p><p class="line">${t.line}</p><div class="stats">${bar('Stuffing', (t.hp - 130) / 95 * 100)}${bar('Speed', (t.speed - 3.6) / 2.6 * 100)}${bar('Weight', (t.mass - .4) / 1.4 * 100)}</div>${['a', 'b'].map(s => `<div class="skill"><img src="${pics.act[t[s]]}" alt=""><p><b>${SKILLS[t[s]].name}</b>${SKILLS[t[s]].text}</p></div>`).join('')}`;
  $('slots').innerHTML = [0, 1, 2].map(i => team[i] ? `<button data-slot="${i}" aria-label="Remove ${TOYS[team[i]].name}"><img src="${pics.face[team[i]]}" alt=""></button>` : '<span></span>').join('');
  $('ready').disabled = team.length < 3; $('ready').textContent = team.length < 3 ? `Pick ${3 - team.length} more` : 'Fight!';
  $('against').innerHTML = `<b>${foesNow.name}</b>${foesNow.team.map(k => `<img src="${pics.face[k]}" alt="${TOYS[k].name}">`).join('')}`;
}
$('grid').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, had = team.includes(k); if (had && look === k) team = team.filter(x => x !== k); else if (!had && team.length < 3) team.push(k); look = k; snd.play('squeak', TOYS[k].r * 1.7); drawPick(); $('grid').querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }); stage(); const c = cast[team.indexOf(k)]; if (c) c.pop = 1; };
$('slots').onclick = e => { const b = e.target.closest('button'); if (!b) return; team.splice(+b.dataset.slot, 1); snd.play('ui'); drawPick(); stage(); };
$('ready').onclick = () => { if (team.length < 3) return; save.team = team; store.set({ team }); snd.play('coin'); begin(); };
$('back').onclick = () => { snd.play('ui'); go('title'); };

function begin() {
  const k = foesNow.skill; startMatch(team, foesNow.team, { skill: [.62, k], power: [1, .8 + k * .22], wins: 2 }); sel = 0; M.control = 0; go('fight'); intro();
}
function intro() { say(M.round === 1 && M.score[0] + M.score[1] === 0 ? foesNow.name : `Round ${M.round}`, 1.1, 'small'); }
$('cupBtn').onclick = () => { snd.unlock(); snd.play('coin'); cup = save.cup >= CUP.length ? 0 : save.cup || 0; foesNow = CUP[cup]; go('pick'); };
$('quickBtn').onclick = () => { snd.unlock(); snd.play('coin'); cup = null; const p = [...IDS].sort(() => Math.random() - .5).slice(0, 3); foesNow = { name: 'Whoever Was There', team: p, skill: .5 }; go('pick'); };

// ---------- fight screen ----------
function hud() {
  const face = u => `<button class="mate" data-u="${u.id}" ${u.team ? 'disabled' : ''} aria-label="${u.team ? '' : 'Play as '}${u.def.name}"><img src="${pics.face[u.kind]}" alt=""><span class="hp"><i></i></span></button>`;
  $('us').innerHTML = M.units.slice(0, 3).map(face).join(''); $('them').innerHTML = M.units.slice(3).map(face).join(''); H$ = { mates: [...document.querySelectorAll('.mate')], last: {} }; buttons();
}
let H$ = { mates: [], last: {} };
function buttons() { const u = M.units[sel], d = u.def; for (const [id, pic, n] of [['bAtk', 'atk-' + u.kind, 'Hit'], ['bA', d.a, SKILLS[d.a].name], ['bB', d.b, SKILLS[d.b].name]]) { const b = $(id); b.querySelector('img').src = pics.act[pic]; b.querySelector('em').textContent = n; b.setAttribute('aria-label', n); } H$.last = {}; }
function control(i) { const u = M?.units[i]; if (!u || !u.alive || i === sel && M.control === i) return; const o = M.units[sel]; o.mx = o.mz = 0; sel = i; M.control = i; buttons(); snd.play('pop'); fx.ring(u.x, u.z, 1.6, '#fff6cf'); }
$('us').onpointerdown = e => { const b = e.target.closest('.mate'); if (b) { e.preventDefault(); control(+b.dataset.u); } };
$('us').onclick = e => { const b = e.target.closest('.mate'); if (b && e.detail === 0) control(+b.dataset.u); };
const set = (el, key, v, f) => { if (H$.last[key] !== v) { H$.last[key] = v; f(el, v); } };
function drawHud() {
  M.units.forEach((u, i) => { const m = H$.mates[i]; if (!m) return; set(m, 'h' + i, Math.ceil(u.hp / u.max * 50), (e, v) => { e.querySelector('i').style.transform = `scaleX(${v / 50})`; e.classList.toggle('low', v < 15); }); set(m, 'd' + i, !u.alive, (e, v) => e.classList.toggle('out', v)); set(m, 's' + i, i === sel, (e, v) => e.classList.toggle('me', v)); });
  const u = M.units[sel]; for (const [id, k, cd] of [['bA', 'cdA', SKILLS[u.def.a].cd], ['bB', 'cdB', SKILLS[u.def.b].cd], ['bDodge', 'cdDodge', 1.7]]) { const v = Math.ceil(u[k] / cd * 60) / 60; set($(id), k, v, (e, v) => { e.style.setProperty('--cd', v); e.classList.toggle('wait', v > 0); }); }
  set($('clock'), 'c', Math.max(0, Math.ceil(75 - M.time)), (e, v) => { e.textContent = v || 'Torn!'; e.classList.toggle('hot', v < 11); });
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
function hit(k) { if (M && mode === 'fight') { press(M.units[sel], k); if (k === 'a' || k === 'b') { const u = M.units[sel]; if ((k === 'a' ? u.cdA : u.cdB) > .25) snd.play('clack'); } } }
for (const [id, k] of [['bAtk', 'atk'], ['bA', 'a'], ['bB', 'b'], ['bDodge', 'dodge']]) { const b = $(id); b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); hit(k); if (k === 'atk') held.atk = 1; }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { b.classList.remove('down'); if (k === 'atk') held.atk = 0; }; }
const pad = $('pad'), nub = $('nub');
pad.onpointerdown = e => { if (stick.id !== null) return; e.preventDefault(); pad.setPointerCapture(e.pointerId); Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); nub.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`; nub.classList.add('on'); };
pad.onpointermove = e => { if (e.pointerId !== stick.id) return; const R = 46; let x = e.clientX - stick.ox, y = e.clientY - stick.oy; const d = Math.hypot(x, y); if (d > R * 1.5) { stick.ox += x * (1 - R * 1.5 / d); stick.oy += y * (1 - R * 1.5 / d); nub.style.left = stick.ox + 'px'; nub.style.top = stick.oy + 'px'; } const k = Math.min(1, R / (d || 1)); x *= k; y *= k; stick.x = x / R; stick.y = y / R; nub.firstElementChild.style.transform = `translate(${x}px,${y}px)`; };
pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; nub.classList.remove('on'); nub.firstElementChild.style.transform = ''; };
document.addEventListener('touchmove', e => { if (mode === 'fight') e.preventDefault(); }, { passive: false }); document.addEventListener('contextmenu', e => { if (mode === 'fight') e.preventDefault(); });
const gp = {}; function gamepad() { const g = navigator.getGamepads?.().find?.(p => p); if (!g) return null; const b = i => g.buttons[i]?.pressed; for (const [i, k] of [[0, 'dodge'], [2, 'atk'], [3, 'a'], [1, 'b']]) { if (b(i) && !gp[i]) hit(k); gp[i] = b(i); } if (b(5) && !gp[5]) for (let i = 1; i < 3; i++) if (M.units[(sel + i) % 3].alive) { control((sel + i) % 3); break; } gp[5] = b(5); if (b(2)) press(M.units[sel], 'atk'); const [x, y] = g.axes; return Math.hypot(x, y) > .2 ? [x, y] : null; }
function steer() {
  const u = M.units[sel]; if (!u.alive) return; let x = stick.x, y = stick.y; const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  x += k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); y += k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'); const g = gamepad(); if (g) { x += g[0]; y += g[1]; }
  const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } if (n < .14) x = y = 0;
  if (portrait) { u.mx = -y; u.mz = x; } else { u.mx = x; u.mz = y; }
  if ((held.atk || keys.has('KeyJ')) && able(u)) press(u, 'atk');
}

// ---------- what a hit looks and sounds like ----------
const WARM = [[1, .82, .35], [1, .95, .8], [1, .55, .3]], WHITE = [1, .98, .93], bump = v => { if (!calm) shake = Math.min(1, shake + v); };
function onEvent(e) {
  const live = mode === 'fight' || mode === 'end', P = (n, ...a) => live && snd.play(n, ...a), c = e.u != null && e.u >= 0 ? cast[e.u] : null, mine = e.u === sel || e.by === sel;
  switch (e.type) {
    case 'hit': { const p = e.power; c.a.hit = .5 + p * .3; c.a.impulse(-2.5 - p * 2.2); fx.burst(STAR, 2 + p * 3, e.x, e.y, e.z, 4 + p * 2, .26 + p * .1, .35, WARM, { up: .5 }); fx.burst(PUFF, 1 + p * 3, e.x, e.y, e.z, 2.5 + p, .3 + p * .08, .6, WHITE, { grav: 3 }); if (p > 1) { fx.burst(THREAD, 2, e.x, e.y, e.z, 4, .35, .7, [M.units[e.u].team ? .95 : .2, .3, M.units[e.u].team ? .25 : .95]); stop = Math.max(stop, .06); bump(.3); P('rip'); if (Math.random() < .4) fx.word(Math.random() < .5 ? 0 : 6, e.x, e.y + 1, e.z, .9); } P('thump', p); if (p > 0 || Math.random() < .5) P('squeak', M.units[e.u].r * 1.7); break; }
    case 'swing': P('whoosh', e.heavy ? 1 : 0); break;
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
    case 'prize': P('prize'); P('cheer'); arena.cheer = 1; bump(.4); fx.burst(STAR, 22, 0, 1, 5, 7, .4, 1, WARM, { up: 1.2 }); down(e, true); break;
    case 'clawStart': P('motor', 2.2); if (live && e.u === sel) hint('The claw is after you. Keep moving!', 2.4); break;
    case 'clawLock': P('tick'); break; case 'clawDrop': P('motor', .4); break;
    case 'clawHit': P('clank'); bump(.45); fx.ring(e.x, e.z, 1.8, '#ff8a5a'); if (live && e.u >= 0) { cast[e.u].a.impulse(6); snd.play('motor', 2.6); } break;
    case 'wiggle': c.a.impulse(1.6); if (mine) P('squeak', .9); break;
    case 'slip': P('boing'); fx.word(5, M.units[e.u].x, M.units[e.u].y + 1.2, M.units[e.u].z); break;
    case 'tiltWarn': P('alarm'); if (live) say('Tilt!', .9, 'warn'); break; case 'tilt': P('slam'); bump(.7); break;
    case 'tip': P('boing'); break; case 'pop': P('pop'); fx.burst(STAR, 4, e.x, e.y, e.z, 2, .2, .3, WHITE); break;
    case 'overtime': if (live) { say('Seams are splitting', 1.4, 'warn'); snd.setMood(2); } break;
    case 'fight': if (live) { say('Fight!', .7); snd.play('go'); if (!save.seen) tutor(); } arena.cheer = .8; break;
    case 'round': slow = 1.3; if (live) { arena.cheer = 1; snd.play('cheer'); setTimeout(() => { if (mode === 'fight' && M) say(e.team === 0 ? e.match ? 'You win!' : 'Round won' : e.match ? 'Beaten' : 'Round lost', 2); }, 700); } break;
    case 'reset': if (live) { snd.setMood(1); if (!M.units[sel].alive) sel = 0; M.control = sel; hud(); intro(); } M.units.forEach((u, i) => { cast[i].yaw = u.yaw; cast[i].a = new Animator(cast[i].p); }); break;
    case 'done': if (mode === 'fight') result(e.team === 0); else attract(); break;
  }
}
function down(e, prize) { if (mode !== 'fight') return; const u = M.units[e.u]; hint(prize ? `${u.def.name} is a prize now` : `${u.def.name} is out of stuffing`, 2); if (e.u === sel && M.phase === 'fight') { const n = M.units.slice(0, 3).filter(v => v.alive).sort((a, b) => b.hp - a.hp)[0]; if (n) setTimeout(() => { if (M && !M.units[sel].alive && n.alive) control(n.id); }, 500); } }
function tutor() { save.seen = 1; store.set({ seen: 1 }); const L = touch ? ['Drag on the left to move, hold the big button to hit', 'Tap a portrait to play as another toy', 'Throw enemies over the fence into the prize chute', 'White stuffing on the floor patches you up'] : ['WASD to move, J to hit, K and L for skills, Space to roll', 'Keys 1, 2 and 3 change toy', 'Throw enemies over the fence into the prize chute', 'White stuffing on the floor patches you up']; L.forEach((t, i) => setTimeout(() => { if (mode === 'fight') hint(t, 4.4); }, 300 + i * 5200)); }

// ---------- each frame ----------
function pose(dt, k) {
  M.units.forEach((u, i) => {
    const c = cast[i], L = (a, b) => a + (b - a) * k; u.rx = L(u.px ?? u.x, u.x); u.ry = L(u.py ?? u.y, u.y); u.rz = L(u.pz ?? u.z, u.z);
    c.yaw += wrap(u.yaw - c.yaw) * (1 - Math.exp(-dt * 20)); const win = M.phase === 'over' && M.roundWinner === u.team && u.alive && u.ground && !u.act || M.phase === 'done' && u.alive && u.ground;
    const state = !u.alive ? 'out' : u.heldBy === 'claw' ? 'claw' : u.heldBy !== -1 ? 'held' : u.stuck > 0 ? 'stuck' : u.down > 0 ? 'tumble' : u.stun > .1 && !u.act ? 'stun' : !u.ground && !u.act && u.y > .15 ? 'air' : 'free';
    const a = u.act; let len = 0; if (a?.id === 'yank' && a.t > .2) len = Math.max(0, a.len - .4);
    const g = c.p.group; g.position.set(u.rx, u.ry, u.rz); g.rotation.y = c.yaw; g.visible = u.y > -5; g.rotation.x = 0;
    if (state === 'stuck') { g.position.x += (u.nx || 0) * .22; g.position.z += (u.nz || 0) * .22; g.scale.set(c.p.S.scale * 1.12, c.p.S.scale, c.p.S.scale * .55); } else { const s = c.p.S.scale; g.scale.x += (s - g.scale.x) * Math.min(1, dt * 12); g.scale.y = s; g.scale.z += (s - g.scale.z) * Math.min(1, dt * 12); }
    c.a.update(dt, { speed: u.ground ? Math.hypot(u.vx, u.vz) : 0, vx: u.vx, vz: u.vz, vy: u.vy, yaw: c.yaw, state, act: a?.id, at: a ? Math.min(1, (a.t + k * DT) / a.dur) : 0, t: a ? a.t + k * DT : 0, hold: u.hold !== -1, got: a?.got != null, ground: u.ground, hp: u.hp / u.max, fury: u.fury, cheer: win, len, wig: u.wiggle, calm: M.phase === 'ready' && M.phaseT < 1.6 });
    if (u.fury > 0 && Math.random() < dt * 14) fx.add(THREAD, u.rx + (Math.random() - .5), u.ry + .5 + Math.random(), u.rz + (Math.random() - .5), 0, 1.5, 0, .22, .5, [.5, .8, 1]);
    if (a && (a.id === 'spin' || a.id === 'slide' || a.id === 'dropkick') && Math.random() < dt * 30) fx.add(DUST, u.rx, u.ry + .25, u.rz, 0, .3, 0, .8, .4, WHITE, { grav: 0, grow: 1 });
    if (state === 'stun' && Math.random() < dt * 9) { const an = Math.random() * 6.3; fx.add(STAR, u.rx + Math.cos(an) * .5, u.ry + 1.75 * c.p.S.scale, u.rz + Math.sin(an) * .5, -Math.sin(an) * 2, .3, Math.cos(an) * 2, .24, .5, WARM[0], { grav: 0 }); }
  });
}
const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function camera(dt) {
  const half = Math.tan(cam.fov * Math.PI / 360); let el = .86, side = 0;
  if (mode === 'pick' || !M) {
    // the trio on the mat, framed in the free part of the screen
    const t = performance.now() / 1000; cam.position.set(calm ? 0 : Math.sin(t * .25) * .5, 2.3, portrait ? 11 : 4.6); cam.up.copy(UP); cam.lookAt(0, .8, -3); cam.setViewOffset(W, H, portrait ? 0 : W * .19, portrait ? H * .27 : H * .06, W, H); return;
  }
  cam.clearViewOffset();
  let n = 0, cx = 0, cz = 0, x0 = 9, x1 = -9, z0 = 9, z1 = -9; const fight = mode === 'fight';
  for (const u of M.units) { if (!u.alive || u.fallen) continue; const w = fight && u.id === sel ? 2.2 : 1; cx += u.rx * w; cz += u.rz * w; n += w; x0 = Math.min(x0, u.rx); x1 = Math.max(x1, u.rx); z0 = Math.min(z0, u.rz); z1 = Math.max(z1, u.rz); }
  if (n) { cv.tx = (cx / n * .62 + (x0 + x1) * .19); cv.tz = (cz / n * .62 + (z0 + z1) * .19); }
  const sx = x1 - x0, sz = z1 - z0; let need = portrait ? Math.max((sz * .5 + 2) / (half * cam.aspect), (sx * .46 + 4) / half) : Math.max((sx * .5 + 2.6) / (half * cam.aspect), (sz * .42 + 2.7) / half);
  cv.td = Math.max(portrait ? 15 : 12, Math.min(portrait ? 30 : 19.5, need)); if (M.phase === 'ready') cv.td = (portrait ? 25 : 18) - Math.min(1, M.phaseT / 2) * 2; if (M.phase === 'over') cv.td *= .8;
  if (fight && portrait && M.units[sel].alive) { const hw = half * cam.aspect * cv.d - 1.3, z = M.units[sel].rz; cv.tz = Math.max(z - hw, Math.min(z + hw, cv.tz)); }
  const k = 1 - Math.exp(-dt * 2.6); cv.x += (cv.tx - cv.x) * k; cv.z += (cv.tz - cv.z) * k; cv.d += (cv.td - cv.d) * k;
  const roll = M.tilt.k * (portrait ? M.tilt.dz : M.tilt.dx) * -.09, warn = M.tilt.mode === 'warn' && !calm ? Math.sin(M.tilt.t * 40) * .008 : 0; cv.roll += (roll + warn - cv.roll) * Math.min(1, dt * 6);
  el = portrait ? 1.0 : .84; const h = Math.sin(el) * cv.d, b = Math.cos(el) * cv.d, s2 = shake * shake * .5, j = () => (Math.random() - .5) * s2; shake = Math.max(0, shake - dt * 2.4);
  if (portrait) { cam.position.set(cv.x * .8 - b - .8 + j(), h + j(), cv.z + j()); V.set(cv.x * .8 - 1.2, .5, cv.z); } else { cam.position.set(cv.x * .8 + j(), h + j(), cv.z * .6 + b + j()); V.set(cv.x * .8, .5, cv.z * .6 + .25); }
  cam.up.copy(UP); cam.lookAt(V); cam.rotateZ(cv.roll);
  if (mode === 'end') cam.setViewOffset(W, H, portrait ? 0 : -W * .2, portrait ? -H * .24 : 0, W, H);
}
function snapshot() { for (const o of M.units) { o.px = o.x; o.py = o.y; o.pz = o.z; } for (const o of M.balls) { o.px = o.x; o.py = o.y; o.pz = o.z; } for (const o of M.fluff) { o.px = o.x; o.py = o.y; o.pz = o.z; } const c = M.claw; c.px = c.x; c.py = c.y; c.pz = c.z; }
function advance(dt) {
  if (M && !paused) {
    let k = 1; if (stop > 0) { stop -= dt; k = .06; } else if (slow > 0) { slow -= dt; k = .28; }
    acc += dt * k; const m0 = M; while (acc >= DT) { acc -= DT; snapshot(); if (mode === 'fight') steer(); step(M); for (const e of M.events) { onEvent(e); if (M !== m0) break; } if (M !== m0) { acc = 0; snapshot(); break; } M.events.length = 0; }
    if (mode === 'fight') { if (M.phase === 'ready') { const n = 3 - Math.floor(M.phaseT); if (n !== H$.count && n > 0) { H$.count = n; if (n < 3) say(n, .6, 'count'); snd.play('tick'); } } else H$.count = 0; }
    const vdt = dt * k; pose(vdt, acc / DT); arena.update(vdt, M, acc / DT); fx.update(vdt, M, acc / DT, mode === 'fight' ? sel : -1); if (mode === 'fight') drawHud();
  } else if (!M) {
    cast.forEach((c, i) => { const n = cast.length, g = c.p.group; g.position.set((i - (n - 1) / 2) * (portrait ? 1.2 : 1.6), 0, i === 1 && n === 3 ? -2.3 : -3); g.rotation.y = (i - (n - 1) / 2) * .16; c.pop = Math.max(0, (c.pop || 0) - dt * .7); c.a.update(dt, { speed: 0, vx: 0, vz: 0, vy: 0, yaw: g.rotation.y, state: 'free', ground: true, hp: 1, fury: 0, calm: true, cheer: c.pop > .25 }); if (c.pop === 0) c.pop = 0; });
    arena.update(dt, null, 0); fx.update(dt, null, 0, -1);
  }
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').className = ''; if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('show');
  camera(dt); for (const u of ['claw', 'aim', 'cable']) if (!M) arena[u].visible = false; else if (u !== 'aim') arena[u].visible = true; arena.chute.visible = !!M || !portrait; arena.balls.visible = !!M;
}
let last = 0, fAcc = 0, fN = 0, bad = 0, good = 0, raised = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016), raw = now - last; last = now;
  advance(dt); renderer.render(scene, cam);
  // pick a pile thickness and resolution the device can hold at 60
  if (raw < 250) { fAcc += raw; fN++; } if (fN >= 60) { const ms = fAcc / fN; $('fps').textContent = `${Math.round(1000 / ms)} fps`; if (!Q.has('q') && !paused) { if (ms > 18.6) { bad++; good = 0; } else if (ms < 12.5) { good++; bad = 0; } else bad = good = 0; if (bad >= 2 && level > 0) { setLevel(level - 1); bad = 0; raised = 2; } if (good >= 5 && level < 4 && raised < 2) { setLevel(level + 1); good = 0; raised++; } } fAcc = fN = 0; }
}

async function boot() {
  const bar = v => { $('loadBar').style.transform = `scaleX(${v})`; };
  await Promise.race([Promise.all([document.fonts.load('40px Chango'), document.fonts.load('800 16px "Baloo 2"')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  for (const [i, k] of IDS.entries()) { pattern(k); bar(.05 + (i + 1) / IDS.length * .4); await new Promise(r => setTimeout(r)); }
  arena = buildArena(scene, renderer); fx = new Fx(scene); bar(.6); await new Promise(r => setTimeout(r));
  await photograph(v => bar(.6 + v * .38)); setLevel(level); addEventListener('resize', size); if (team.length) look = team[0];
  $('faces').innerHTML = ['bear', 'octopus', 'penguin'].map(k => `<img src="${pics.face[k]}" alt="">`).join('');
  go('title'); advance(.016); renderer.compile(scene, cam);
  if (DEBUG) { window.game = { run(sec, draw = 1) { for (let t = 0; t < sec; t += 1 / 60) advance(1 / 60); if (draw) renderer.render(scene, cam); }, get M() { return M; }, get mode() { return mode; }, go, control, press: hit, stick, setLevel, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, progs: renderer.info.programs.length }), set team(t) { team = t; }, cast: () => cast, snd }; } else requestAnimationFrame(t => { last = t; frame(t); });
  window.done = 1;
}
boot().catch(e => { console.error(e); $('loadMsg').textContent = 'This browser could not start the 3D view. Try the latest Chrome, Safari or Firefox.'; });
