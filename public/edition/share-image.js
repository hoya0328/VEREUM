// Draws one owned card as a 1080x1350 PNG for sharing. Only the card's own name, number and tier
// are drawn: no answers, no player data, no other cards.
import { CATEGORIES, TIERS, cardNumber } from './edition-card.js';

const ACCENT = { harbor: '#35c46a', civic: '#f0609a', science: '#9a6bff', history: '#f2762e' };

export const fitFont = (title) => (title.length <= 3 ? 250 : title.length <= 5 ? 190 : 150);

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) return ctx.roundRect(x, y, w, h, r);
  ctx.moveTo(x + r, y); // Safari before 16 has no roundRect
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderCardImage(card) {
  await document.fonts?.ready;
  const W = 1080, H = 1350;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  const accent = ACCENT[card.regionId] ?? '#888';
  const tier = TIERS[card.difficulty] ?? TIERS.bronze;

  ctx.fillStyle = '#090a0b';
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 560, 80, W / 2, 560, 760);
  glow.addColorStop(0, `${accent}66`);
  glow.addColorStop(1, '#090a0b00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // card body 5:7
  const cw = 640, ch = 896, cx = (W - cw) / 2, cy = 150;
  ctx.save();
  ctx.shadowColor = '#000c';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 30;
  roundRect(ctx, cx, cy, cw, ch, 44);
  ctx.fillStyle = '#000';
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, cx, cy, cw, ch, 44);
  ctx.clip();
  const body = ctx.createRadialGradient(cx + cw * 0.3, cy + ch * 0.1, 20, cx + cw * 0.3, cy + ch * 0.1, cw * 1.1);
  body.addColorStop(0, `${accent}6b`);
  body.addColorStop(0.7, '#000');
  ctx.fillStyle = body;
  ctx.fillRect(cx, cy, cw, ch);
  try {
    const art = await loadImage(`/assets/edition/${card.regionId}.webp`);
    const aw = cw * 0.46, ah = aw * 1.4;
    // Same soft radial edge as the on-screen card, so the artwork's black box never shows.
    const soft = Object.assign(document.createElement('canvas'), { width: 600, height: 840 });
    const sctx = soft.getContext('2d');
    sctx.drawImage(art, 0, 0, 600, 840);
    const mask = sctx.createRadialGradient(300, 420, 0, 300, 420, 300);
    mask.addColorStop(0.62, '#000f');
    mask.addColorStop(1, '#0000');
    sctx.globalCompositeOperation = 'destination-in';
    sctx.fillStyle = mask;
    sctx.fillRect(0, 0, 600, 840);
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(soft, cx + cw - aw - cw * 0.06, cy + ch - ah - ch * 0.06, aw, ah);
    ctx.globalCompositeOperation = 'source-over';
  } catch {
    /* the card is still readable without the object art */
  }
  ctx.restore();

  const metal = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
  tier.stops.forEach((c, i) => metal.addColorStop(i / 3, c));
  ctx.strokeStyle = metal;
  ctx.lineWidth = card.difficulty === 'gold' ? 14 : 10;
  roundRect(ctx, cx + 7, cy + 7, cw - 14, ch - 14, 40);
  ctx.stroke();

  const pad = cw * 0.11;
  ctx.fillStyle = '#cfcdc8';
  ctx.font = '700 30px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillText(cardNumber(card.number), cx + pad, cy + ch * 0.09 + 26);
  ctx.fillStyle = '#fff';
  ctx.font = `800 ${fitFont(card.title)}px Pretendard, "Malgun Gothic", sans-serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(card.title, cx + pad, cy + ch * 0.23 + fitFont(card.title) * 0.95, cw - pad * 2);
  ctx.fillStyle = '#d6d4cf';
  ctx.font = '600 30px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillText(CATEGORIES[card.regionId], cx + pad, cy + ch - 90);
  ctx.fillText(tier.name, cx + pad, cy + ch - 52);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f0eb';
  ctx.font = '600 40px "Vereum Editorial", Georgia, serif';
  ctx.letterSpacing = '14px';
  ctx.fillText('VEREUM', W / 2, 1206);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = '#9d9b95';
  ctx.font = '500 30px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillText('하루에 한 장, 새로 알게 된 말', W / 2, 1262);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('image'))), 'image/png'));
}

// Weekly cover: the count only (never words or answers), matching the on-screen cover.
export async function renderWeekImage({ count, range }) {
  await document.fonts?.ready;
  const W = 1080, H = 1350;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2f0eb';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0b0c0e';
  ctx.textAlign = 'left';
  ctx.font = '600 38px "Vereum Editorial", Georgia, serif';
  ctx.letterSpacing = '14px';
  ctx.fillText('VEREUM', 90, 140);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = '#55565b';
  ctx.font = '500 34px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillText(`주간판, ${range}`, 90, 200);
  ctx.fillStyle = '#0b0c0e';
  ctx.font = '800 520px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillText(String(count), 80, 780);
  ctx.font = '750 76px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillText('이번 주에 만난 말', 90, 920);
  ctx.fillStyle = '#55565b';
  ctx.font = '500 34px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillText('하루에 한 장, 새로 알게 된 말을 카드로 모아요.', 90, 1230);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('image'))), 'image/png'));
}
