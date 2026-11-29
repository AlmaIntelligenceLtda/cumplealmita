// Efectos de sonido sintetizados (sin archivos de audio).
let ctx;
function ac() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', vol = 0.15, delay = 0 } = {}) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

export const sfx = {
  unlock: () => ac(),
  beep: (freq, dur) => tone(freq, dur, { type: 'square', vol: 0.09 }),
  engine(dur) {
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime;
    const o = c.createOscillator();
    const o2 = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    o2.type = 'square';
    o.frequency.setValueAtTime(70, t0);
    o.frequency.exponentialRampToValueAtTime(460, t0 + dur);
    o2.frequency.setValueAtTime(35, t0);
    o2.frequency.exponentialRampToValueAtTime(230, t0 + dur);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(700, t0);
    f.frequency.exponentialRampToValueAtTime(3200, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.2);
    g.gain.setValueAtTime(0.09, t0 + dur - 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.25);
    o.connect(f);
    o2.connect(f);
    f.connect(g).connect(c.destination);
    o.start(t0);
    o2.start(t0);
    o.stop(t0 + dur + 0.3);
    o2.stop(t0 + dur + 0.3);
  },
  chime() {
    [523, 659, 784, 1047, 1319].forEach((n, i) => tone(n, 0.5, { vol: 0.12, delay: i * 0.08 }));
  },
  pop() {
    tone(880, 0.12, { type: 'triangle', vol: 0.1 });
  },
};
