import { store } from './store.js';
// Optional short sounds, off by default. One tiny WebAudio tone sequence, no audio files.
const KEY = 'vereum-edition-sfx';
export const sfxOn = () => store.get(KEY) === '1';
export const setSfx = (on) => (on ? store.set(KEY, '1') : store.remove(KEY));
let ctx;
export function chime(kind = 'card') {
  if (!sfxOn() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    ctx ??= new AudioContext();
    const notes = kind === 'card' ? [659, 880, 1175] : [523, 659];
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + i * 0.11;
      osc.type = 'sine';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  } catch {
    /* sound is optional */
  }
}
