// Tiny WebAudio bleeps: a kick thock, a pass tick, a goal cheer arpeggio and the
// full-time whistle. No audio files, no network; M toggles sound off.
let context = null;
let muted = false;

function ac() {
  if (context === null) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

function tone(freq, seconds, type, gain, when = 0) {
  if (muted) return;
  const ctx = ac();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = ctx.currentTime + when;
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

export function toggleMuted() {
  muted = !muted;
  return muted;
}

export const sound = {
  kick() { tone(180, 0.08, 'triangle', 0.18); },
  pass() { tone(520, 0.06, 'sine', 0.1); },
  bounce() { tone(120, 0.05, 'triangle', 0.08); },
  goal() {
    tone(523, 0.16, 'square', 0.1);
    tone(659, 0.16, 'square', 0.1, 0.12);
    tone(784, 0.3, 'square', 0.12, 0.24);
  },
  whistle() {
    tone(2200, 0.18, 'square', 0.07);
    tone(2200, 0.18, 'square', 0.07, 0.24);
    tone(2200, 0.4, 'square', 0.07, 0.48);
  },
};
