import {ENGINES, createEngine} from "./engine.mjs";
// The road under the tyres: rolling level, pitch of the noise and how much a slide adds.
const ROLL={gravel:[.28,1450,1.4],asphalt:[.09,900,1.1],mud:[.34,520,.8],snow:[.20,700,.9],ice:[.07,2600,.7],water:[.95,1050,.6]};
// One reusable graph, created only by a user gesture. No samples or network.
export function createSound(button) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  let ctx, gravel, band, master, hiss, enabled = false;
  let crowd, chop, rain, rotor = 0, audible = false, current = null;
  const engines = {};
  function label() {
    button.textContent = enabled ? "Sound on" : "Sound off";
    button.setAttribute("aria-pressed", String(enabled));
  }
  label();
  if (!Audio) {
    button.hidden = true;
    return Object.assign(() => {}, {play() {}, get on() { return false; }});
  }
  function build() {
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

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
  };
  function play(name) {
    if (enabled && audible && EFFECTS[name]) EFFECTS[name](ctx.currentTime + .005);
  }
  function silence() {
    if (master) master.gain.setTargetAtTime(0, ctx.currentTime, .015);
    // The engine stops for a pause and starts again by itself.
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

  // Drawing the waves of an engine takes long enough to drop frames, so all are
  // made at the press of a button and never in the middle of a drive.
  function prepare() {
    for (const id of Object.keys(ENGINES)) engines[id] ??= createEngine(ctx, id, hiss, master);
  }
  // Hands over between cars, as a replay may be driven in another one.
  function engineFor(car) {
    const id = ENGINES[car] ? car : "kettu";
    if (id !== current) {
      engines[current]?.stop();
      current = id;
    }
    return engines[current];
  }
  // Another voice for SUSI was picked on the listening page.
  sound.voice = () => {
    engines.susi?.stop();
    if (ctx) engines.susi = createEngine(ctx, "susi", hiss, master);
  };
  // around: how near the crowd is, metres to the helicopter, rain or not, and the car.
  function sound(state, body, active, slip, around = {}, braking = false) {
    if (!enabled || !active || document.hidden) {
      if (audible) silence();
      audible = false;
      return;
    }
    audible = true;
    const t = ctx.currentTime;
    engineFor(around.car).sound(state, body.airborne, slip, braking);
    const speed = Math.min(60, Math.abs(state.speed));
    crowd.gain.gain.setTargetAtTime((around.cheer ?? 0) * (.9 + .35 * Math.sin(t * 9) + .2 * Math.sin(t * 23)), t, .06);
    rain.gain.gain.setTargetAtTime(around.rain ? .16 : 0, t, .3);
    // The blades beat about eleven times a second.
    rotor = around.heli == null ? 0 : Math.max(0, 1 - around.heli / 120);
    chop.gain.gain.setTargetAtTime(rotor * (Math.sin(t * 69) > 0 ? 2.2 : .2), t, .012);
    const [roll, pitch, slide] = ROLL[state.wade > 0 ? "water" : state.material === "grass" ? "gravel" : state.ground] ?? ROLL.gravel;
    const contact = body.airborne ? 0 : state.wade > 0 ? 1.6 : state.material === "grass" ? .35 : 1;
    gravel.gain.setTargetAtTime(contact * Math.min(1, speed / 16) * (roll + slide * slip) + state.hit * 2.4, t, .02);
    band.frequency.setTargetAtTime(state.hit > .1 ? 190 : pitch, t, .02);
    master.gain.setTargetAtTime(.105, t, .03);
  }
  // A real getter: copied with Object.assign it would keep its first value.
  Object.defineProperty(sound, "on", {get: () => enabled});
  return Object.assign(sound, {play});
}
