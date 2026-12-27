import {ENGINES, createEngine} from "./engine.mjs";
// The road under the tyres: rolling level, pitch of the noise and how much a slide adds.
const ROLL={gravel:[.28,1450,1.4],asphalt:[.09,900,1.1],mud:[.34,520,.8],snow:[.20,700,.9],ice:[.07,2600,.7],water:[.95,1050,.6]};
// One reusable graph, created only by a user gesture. No samples or network.
export function createSound(button) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  let ctx, motor, gravel, band, filter, master, hiss, enabled = false;
  let deep, crowd, chop, rain, turbo, lastGear = 0, wasBraking = false, rotor = 0, audible = false;
  // "old" is the released engine sound, "new" the one in engine.mjs.
  let stock, kind = "old", current = null;
  const engines = {};
  function label() {
    button.textContent = enabled ? "Sound on" : "Sound off";
    button.setAttribute("aria-pressed", String(enabled));
  }
  label();
  if (!Audio) {
    button.hidden = true;
    return Object.assign(() => {}, {play() {}, engine: "old", get on() { return false; }});
  }
  function build() {
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // The old engine has a level of its own, so the new one can take its place.
    stock = ctx.createGain();
    stock.gain.value = 1;
    stock.connect(master);

    motor = ctx.createOscillator();
    motor.type = "sawtooth";
    motor.frequency.value = 48;
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 210;
    motor.connect(filter).connect(stock);
    motor.start();

    const grit = ctx.createBufferSource();
    grit.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = grit.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    grit.loop = true;
    band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1450;
    gravel = ctx.createGain();
    gravel.gain.value = 0;
    grit.connect(band).connect(gravel).connect(master);
    grit.start();
    hiss = grit.buffer;

    // A lower octave gives the engine weight; the turbo sings above it.
    deep = ctx.createOscillator();
    deep.type = "square";
    deep.frequency.value = 24;
    const body = ctx.createGain();
    body.gain.value = .5;
    deep.connect(body).connect(filter);
    deep.start();
    turbo = voice(grit, "bandpass", 3800, 9, stock);
    crowd = voice(grit, "bandpass", 950, 1.1);
    rain = voice(grit, "highpass", 5200, .4);
    chop = voice(grit, "lowpass", 260, 2);
    prepare();
  }
  // A steady layer of filtered noise, silent until its gain is raised.
  function voice(source, type, frequency, q, out = master) {
    const shape = ctx.createBiquadFilter(), gain = ctx.createGain();
    shape.type = type;
    shape.frequency.value = frequency;
    shape.Q.value = q;
    gain.gain.value = 0;
    source.connect(shape).connect(gain).connect(out);
    return {shape, gain};
  }
  // One short knock of noise: what most breaking things sound like.
  function knock(at, frequency, q, level, length, type = "bandpass") {
    const source = ctx.createBufferSource(), shape = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = hiss;
    shape.type = type;
    shape.frequency.value = frequency;
    shape.Q.value = q;
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    source.connect(shape).connect(gain).connect(master);
    source.start(at, Math.random() * 1.5, length);
  }
  function tone(at, from, to, level, length, type = "triangle") {
    const source = ctx.createOscillator(), gain = ctx.createGain();
    source.type = type;
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    source.connect(gain).connect(master);
    source.start(at);
    source.stop(at + length);
  }
  const EFFECTS = {
    wood(t) {
      for (let i = 0; i < 4; i++) knock(t + i * .028 + Math.random() * .02, 700 + Math.random() * 1700, 4, 3.4 - i * .6, .09 + Math.random() * .08);
      tone(t, 190, 70, 2.2, .14);
    },
    cloth(t) { knock(t, 1500, .8, 1.5, .16); knock(t + .05, 600, 1, 1.1, .2); },
    rubber(t) { tone(t, 120, 48, 3, .2, "sine"); knock(t, 320, 1, 1.6, .15); },
    thud(t) { tone(t, 95, 38, 4, .26, "sine"); knock(t, 420, .8, 2.6, .22); knock(t + .08, 2600, .6, .7, .5); },
    birds(t) { for (let i = 0; i < 7; i++) knock(t + i * .055, 900 + Math.random() * 500, 2, .8, .05); tone(t + .1, 1500, 900, .35, .16); tone(t + .34, 1400, 850, .3, .16); },
    cheer(t) { knock(t, 1000, .7, 1.6, 1.8); knock(t + .2, 1500, 1, 1, 1.6); for (let i = 0; i < 3; i++) tone(t + .15 + i * .3, 1900, 2500, .22, .28); },
    pop(t) { knock(t, 240, 1.2, 3.4, .07); knock(t + .09, 300, 1.4, 2.2, .06); },
    shift(t) { knock(t, 5200, 1.6, .5, .16); }
  };
  function play(name) {
    if (enabled && audible && EFFECTS[name]) EFFECTS[name](ctx.currentTime + .005);
  }
  function silence() {
    if (master) master.gain.setTargetAtTime(0, ctx.currentTime, .015);
    // The new engine stops for a pause and starts again by itself.
    engines[current]?.stop();
  }
  document.addEventListener("visibilitychange", silence);
  window.addEventListener("pagehide", silence);
  button.addEventListener("click", async () => {
    try {
      if (!ctx) build();
      enabled = !enabled;
      label();
      if (enabled) await ctx.resume();
      else silence();
    } catch {
      enabled = false;
      silence();
      label();
    }
  });

  // Drawing the waves of an engine takes long enough to drop frames, so it is
  // done at the press of a button and never in the middle of a drive.
  function prepare() {
    if (ctx && kind === "new") for (const id of Object.keys(ENGINES)) engines[id] ??= createEngine(ctx, id, hiss, master);
  }
  // Hands over between the two engine sounds, and between cars in a replay.
  function engineFor(car) {
    const id = kind === "new" && ENGINES[car] ? car : null;
    if (id !== current) {
      engines[current]?.stop();
      stock.gain.setTargetAtTime(id ? 0 : 1, ctx.currentTime, .03);
      current = id;
    }
    return engines[current];
  }
  // around: how near the crowd is, metres to the helicopter, rain or not, and the car.
  function sound(state, body, active, slip, around = {}, braking = false) {
    if (!enabled || !active || document.hidden) {
      if (audible) silence();
      audible = false;
      return;
    }
    audible = true;
    const t = ctx.currentTime;
    const engine = engineFor(around.car);
    engine?.sound(state, body.airborne, slip, braking);
    const speed = Math.min(60, Math.abs(state.speed));
    // Shorter low gears, then hold fifth. Smooth the RPM drop on upshifts.
    const gear = speed < 11 ? 0 : speed < 21 ? 1 : speed < 33 ? 2 : speed < 47 ? 3 : 4;
    const hz = 48 + speed * 11 / (1 + gear * .76) + 22 * slip;
    motor.frequency.setTargetAtTime(hz, t, .055);
    deep.frequency.setTargetAtTime(hz / 2, t, .055);
    if (gear > lastGear && !engine) play("shift");
    // Off the throttle at speed the exhaust pops.
    if (braking && !wasBraking && speed > 18 && !engine) play("pop");
    lastGear = gear;
    wasBraking = braking;
    turbo.gain.gain.setTargetAtTime(braking ? 0 : Math.min(.16, speed * .004), t, .15);
    turbo.shape.frequency.setTargetAtTime(2600 + hz * 9, t, .1);
    crowd.gain.gain.setTargetAtTime((around.cheer ?? 0) * (.9 + .35 * Math.sin(t * 9) + .2 * Math.sin(t * 23)), t, .06);
    rain.gain.gain.setTargetAtTime(around.rain ? .16 : 0, t, .3);
    // The blades beat about eleven times a second.
    rotor = around.heli == null ? 0 : Math.max(0, 1 - around.heli / 120);
    chop.gain.gain.setTargetAtTime(rotor * (Math.sin(t * 69) > 0 ? 2.2 : .2), t, .012);
    filter.frequency.setTargetAtTime(hz * 3, t, .07);
    const [roll, pitch, slide] = ROLL[state.wade > 0 ? "water" : state.material === "grass" ? "gravel" : state.ground] ?? ROLL.gravel;
    const contact = body.airborne ? 0 : state.wade > 0 ? 1.6 : state.material === "grass" ? .35 : 1;
    gravel.gain.setTargetAtTime(contact * Math.min(1, speed / 16) * (roll + slide * slip) + state.hit * 2.4, t, .02);
    band.frequency.setTargetAtTime(state.hit > .1 ? 190 : pitch, t, .02);
    master.gain.setTargetAtTime(.105, t, .03);
  }
  Object.defineProperty(sound, "engine", {get: () => kind, set(next) { kind = next; prepare(); }});
  // A real getter: copied with Object.assign it would keep its first value.
  Object.defineProperty(sound, "on", {get: () => enabled});
  return Object.assign(sound, {play});
}
