// Keep the original progression curve; presentation must not create new XP rewards.
export const levelFor = (xp) =>
  xp < 30 ? 1 : xp < 90 ? 2 : xp < 180 ? 3 : 4 + Math.floor((xp - 180) / 120);

export function levelProgress(xp) {
  const level = levelFor(xp);
  const thresholds = [0, 0, 30, 90, 180];
  const start = level < 4 ? thresholds[level] : 180 + (level - 4) * 120;
  const next = level < 4 ? thresholds[level + 1] : start + 120;
  return { level, earned: xp - start, span: next - start, remaining: next - xp };
}
