// The road under the tyres: rolling level, pitch of the noise and how much a slide adds.
const ROLL={gravel:[.28,1450,1.4],asphalt:[.09,900,1.1],mud:[.34,520,.8],snow:[.20,700,.9],ice:[.07,2600,.7],water:[.95,1050,.6]};
// One reusable graph, created only by a user gesture. No samples or network.
export function createSound(button) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  let ctx, motor, gravel, band, filter, master, enabled = false;
  function label() {
    button.textContent = enabled ? "Sound on" : "Sound off";
    button.setAttribute("aria-pressed", String(enabled));
  }
  label();
  if (!Audio) {
    button.hidden = true;
    return () => {};
  }
  function build() {
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    motor = ctx.createOscillator();
    motor.type = "sawtooth";
    motor.frequency.value = 48;
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 210;
    motor.connect(filter).connect(master);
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
  }
  function silence() {
    if (master) master.gain.setTargetAtTime(0, ctx.currentTime, .015);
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

  let audible = false;
  return (state, body, active, slip) => {
    if (!enabled || !active || document.hidden) {
      if (audible) silence();
      audible = false;
      return;
    }
    audible = true;
    const t = ctx.currentTime;
    const speed = Math.min(60, Math.abs(state.speed));
    // Shorter low gears, then hold fifth. Smooth the RPM drop on upshifts.
    const gear = speed < 11 ? 0 : speed < 21 ? 1 : speed < 33 ? 2 : speed < 47 ? 3 : 4;
    const hz = 48 + speed * 11 / (1 + gear * .76) + 22 * slip;
    motor.frequency.setTargetAtTime(hz, t, .055);
    filter.frequency.setTargetAtTime(hz * 3, t, .07);
    const [roll, pitch, slide] = ROLL[state.wade > 0 ? "water" : state.material === "grass" ? "gravel" : state.ground] ?? ROLL.gravel;
    const contact = body.airborne ? 0 : state.wade > 0 ? 1.6 : state.material === "grass" ? .35 : 1;
    gravel.gain.setTargetAtTime(contact * Math.min(1, speed / 16) * (roll + slide * slip) + state.hit * 2.4, t, .02);
    band.frequency.setTargetAtTime(state.hit > .1 ? 190 : pitch, t, .02);
    master.gain.setTargetAtTime(.105, t, .03);
  };
}
