// Emberwild — every sound is synthesized with the Web Audio API: no audio
// files, no network, just oscillators and a little filtered noise. The
// context is created lazily on the first user gesture (browsers demand it)
// and every call is guarded, so a headless screenshot run stays silent.
let ctx = null;
let master = null;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
    return ctx;
  } catch {
    return null;
  }
}

export function unlockAudio() {
  const c = audio();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, slideTo, when = 0) {
  const c = audio();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

function noise(dur, filterFreq, when = 0) {
  const c = audio();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.7, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch {
    // See above.
  }
}

export const sfx = {
  chop() { noise(0.09, 900); tone(140, 0.08, 'square', 70); },
  pickup() { tone(660, 0.09, 'sine'); tone(990, 0.12, 'sine', null, 0.07); },
  eat() { tone(320, 0.07, 'triangle', 240); tone(420, 0.08, 'triangle', 300, 0.08); },
  build() { noise(0.12, 500); tone(110, 0.14, 'triangle', 70); },
  hurt() { tone(180, 0.22, 'sawtooth', 60); },
  growl() { tone(85, 0.5, 'sawtooth', 55); tone(70, 0.5, 'sawtooth', 48, 0.05); },
  wolfDown() { tone(520, 0.1, 'sine', 780); tone(780, 0.14, 'sine', 1040, 0.08); },
  dawn() { tone(392, 0.18, 'sine'); tone(523, 0.2, 'sine', null, 0.14); tone(659, 0.26, 'sine', null, 0.28); },
  gameOver() { tone(220, 0.4, 'triangle', 110); tone(165, 0.5, 'triangle', 82, 0.3); },
};
