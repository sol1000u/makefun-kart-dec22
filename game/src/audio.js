// Tiny synthesized sound: engine hum that follows speed, plus event blips.
// Everything is generated with WebAudio — no audio files, no network.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  }
  function blip(freq, dur = 0.14, type = 'square', vol = 0.08, slide = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    engine(speedRatio, racing) {
      if (!ctx || !engine) return;
      engine.frequency.value = 55 + Math.abs(speedRatio) * 165;
      engineGain.gain.value = muted || !racing ? 0 : 0.028 + Math.abs(speedRatio) * 0.03;
    },
    count(final) { blip(final ? 880 : 440, final ? 0.4 : 0.16, 'square', 0.09); },
    pickup() { blip(660, 0.1, 'square', 0.06); setTimeout(() => blip(990, 0.14, 'square', 0.06), 70); },
    boost() { blip(220, 0.45, 'sawtooth', 0.07, 620); },
    spin() { blip(520, 0.5, 'triangle', 0.09, -380); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.32, 'square', 0.08), i * 150)); },
  };
}
