import { store } from './store.js';
// 짧은 효과음(기본은 꺼짐). 음원 파일 없이 WebAudio로 몇 음만 만들어요.
const KEY = 'vereum-edition-sfx';
export const sfxOn = () => store.get(KEY) === '1';
export const setSfx = (on) => (on ? store.set(KEY, '1') : store.remove(KEY));
let ctx;
// 'card'는 새 카드를 얻었을 때(3음), 그 외는 맞혔을 때(2음). 움직임 줄이기 설정이면 소리도 내지 않아요.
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
    /* 소리는 없어도 되니 실패해도 조용히 넘어가요 */
  }
}
