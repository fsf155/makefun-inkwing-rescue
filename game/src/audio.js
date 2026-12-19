// Small WebAudio voice: wind that follows airspeed, a chime for rings and
// lanterns, a low thud for impacts. Starts on first input; silent until then.

export function createAudio() {
  let ctx = null, windGain = null, windFilter = null;
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.24; data[i] = last; }
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass"; windFilter.frequency.value = 420;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      src.connect(windFilter).connect(windGain).connect(ctx.destination);
      src.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    setWind(speed01, surge) {
      if (!ctx) return;
      windGain.gain.setTargetAtTime(0.015 + speed01 * 0.075 + (surge ? 0.03 : 0), ctx.currentTime, 0.15);
      windFilter.frequency.setTargetAtTime(340 + speed01 * 720, ctx.currentTime, 0.2);
    },
    ring(combo) { tone(660 + combo * 60, 0.5, "sine", 0.16); tone(990 + combo * 60, 0.7, "sine", 0.09); },
    // Judging tiers sound different: perfect rings a bright bell,
    // graze scrapes, miss falls away — ears learn the tiers too.
    perfect(combo) { [880, 1320, 1760].forEach((f, i) => setTimeout(() => tone(f + combo * 40, 0.6, "sine", 0.15), i * 70)); },
    graze() { tone(520, 0.22, "triangle", 0.1, 380); },
    miss() { tone(330, 0.45, "sine", 0.11, 165); },
    lantern() { tone(1175, 0.35, "triangle", 0.1, 1568); },
    rescue() { [880, 1175, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.55, "sine", 0.13), i * 110)); },
    warn() { tone(147, 0.7, "sawtooth", 0.07, 98); },
    stage() { tone(392, 0.5, "triangle", 0.1, 587); },
    thud() { tone(96, 0.4, "sine", 0.3, 48); },
    flap() { tone(220, 0.22, "triangle", 0.07, 330); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.7, "triangle", 0.13), i * 140)); },
  };
}
