// Tiny WebAudio synth: footsteps, chimes and a gentle plucked loop.
// Starts on first key press so browsers never block it.
let ctx = null;
let master = null;
let nextNote = 0;
let noteIndex = 0;
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, -1];

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}
function tone(freq, dur, type = 'sine', vol = 0.5, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g); g.connect(master);
  o.start(); o.stop(ctx.currentTime + dur);
}
export const sfx = {
  step: () => tone(90 + Math.random() * 30, 0.07, 'triangle', 0.12),
  pickup: () => { tone(880, 0.16, 'sine', 0.4); setTimeout(() => tone(1318, 0.22, 'sine', 0.35), 70); },
  deliver: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.4), i * 95)),
  discover: () => { tone(392, 0.5, 'triangle', 0.35); setTimeout(() => tone(587, 0.6, 'triangle', 0.3), 140); },
  engine: () => tone(64, 0.3, 'sawtooth', 0.1, 90),
  splash: () => tone(300, 0.18, 'sine', 0.16, -170),
};
export function updateMusic() {
  if (!ctx || ctx.currentTime < nextNote) return;
  const step = MELODY[noteIndex % MELODY.length];
  noteIndex++;
  nextNote = ctx.currentTime + 0.42;
  if (step >= 0) tone(SCALE[step], 0.5, 'triangle', 0.16);
  if (noteIndex % 8 === 0) tone(131, 1.6, 'sine', 0.14);
}
