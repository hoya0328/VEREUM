// 공유용 1080x1350 PNG를 그려요. 카드 이름·번호·등급만 그리고,
// 정답·사용자 정보·다른 카드는 절대 안 그려요. 서버로 보내지도 않아요.
import { CATEGORIES, TIERS, cardNumber, ownArt } from './edition-card.js';

const ACCENT = { economics: '#35c46a', finance: '#4a8dff', investment: '#f2b02e', 'civil-law': '#9a6bff', psychology: '#f0609a', 'korean-history': '#f2762e', 'world-history': '#1fb6c9', 'world-geography': '#9ccc2c', astronomy: '#93a9e6', biology: '#d06be8', harbor: '#35c46a', civic: '#f0609a', science: '#9a6bff', history: '#f2762e' };

export const fitFont = (title) => (title.length <= 3 ? 250 : title.length <= 5 ? 190 : 150);

const W = 1080, H = 1350;
const FONT = 'Pretendard, "Malgun Gothic", sans-serif';
// 글꼴이 준비된 뒤에 새 캔버스를 만들어요(안 기다리면 첫 이미지 글자가 다른 글꼴로 나와요).
async function newCanvas() {
  await document.fonts?.ready;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  return [canvas, canvas.getContext('2d')];
}
const toPng = (canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('image'))), 'image/png'));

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
  ctx.moveTo(x + r, y); // 16 이전 Safari에는 roundRect가 없어서 직접 그려요
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderCardImage(card) {
  const [canvas, ctx] = await newCanvas();
  const accent = ACCENT[card.regionId] ?? '#888';
  const tier = TIERS[card.difficulty] ?? TIERS.bronze;

  ctx.fillStyle = '#090a0b';
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 560, 80, W / 2, 560, 760);
  glow.addColorStop(0, `${accent}66`);
  glow.addColorStop(1, '#090a0b00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 카드 몸통(5:7 비율)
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
  const own = ownArt(card);
  body.addColorStop(0, own ? '#000' : `${accent}6b`);
  body.addColorStop(0.7, '#000');
  ctx.fillStyle = body;
  ctx.fillRect(cx, cy, cw, ch);
  try {
    const art = await loadImage(own ?? `/assets/edition/${card.regionId}.webp`);
    if (own) ctx.drawImage(art, cx + cw * 0.055, cy + ch * 0.025, cw * 0.89, ch * 0.89);
    else {
    const aw = cw * 0.46, ah = aw * 1.4;
    // 화면의 카드처럼 가장자리를 부드럽게 지워서, 그림의 까만 네모가 안 보이게 해요.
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
    }
  } catch {
    /* 그림이 없어도 카드는 읽을 수 있어요 */
  }
  ctx.restore();

  const metal = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
  tier.stops.forEach((c, i) => metal.addColorStop(i / 3, c));
  ctx.strokeStyle = metal;
  ctx.lineWidth = card.difficulty === 'gold' ? 14 : 10;
  roundRect(ctx, cx + 7, cy + 7, cw - 14, ch - 14, 40);
  ctx.stroke();

  ctx.textBaseline = 'alphabetic';
  if (own) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfcdc8';
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(cardNumber(card.number), W / 2, cy + ch * 0.09 + 26);
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${Math.round(fitFont(card.title) * 0.4)}px ${FONT}`;
    ctx.fillText(card.title, W / 2, cy + ch * 0.85, cw * 0.84);
    ctx.fillStyle = '#d6d4cf';
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(`${CATEGORIES[card.regionId]} ${tier.name}`, W / 2, cy + ch - 62);
  } else {
    const pad = cw * 0.11;
    ctx.fillStyle = '#cfcdc8';
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(cardNumber(card.number), cx + pad, cy + ch * 0.09 + 26);
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${fitFont(card.title)}px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(card.title, cx + pad, cy + ch * 0.23 + fitFont(card.title) * 0.95, cw - pad * 2);
    ctx.fillStyle = '#d6d4cf';
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(CATEGORIES[card.regionId], cx + pad, cy + ch - 90);
    ctx.fillText(tier.name, cx + pad, cy + ch - 52);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f0eb';
  ctx.font = '600 40px "Vereum Editorial", Georgia, serif';
  ctx.letterSpacing = '14px';
  ctx.fillText('VEREUM', W / 2, 1206);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = '#9d9b95';
  ctx.font = `500 30px ${FONT}`;
  ctx.fillText('하루에 한 장, 새로 알게 된 말', W / 2, 1262);

  return toPng(canvas);
}

// 주간판 표지: 개수만 그려요(말이나 정답은 없어요). 화면의 표지와 같은 모양이에요.
export async function renderWeekImage({ count, range }) {
  const [canvas, ctx] = await newCanvas();
  ctx.fillStyle = '#f2f0eb';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0b0c0e';
  ctx.textAlign = 'left';
  ctx.font = '600 38px "Vereum Editorial", Georgia, serif';
  ctx.letterSpacing = '14px';
  ctx.fillText('VEREUM', 90, 140);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = '#55565b';
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(`주간판, ${range}`, 90, 200);
  ctx.fillStyle = '#0b0c0e';
  ctx.font = `800 520px ${FONT}`;
  ctx.fillText(String(count), 80, 780);
  ctx.font = `750 76px ${FONT}`;
  ctx.fillText('이번 주에 만난 말', 90, 920);
  ctx.fillStyle = '#55565b';
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText('하루에 한 장, 새로 알게 된 말을 카드로 모아요.', 90, 1230);
  return toPng(canvas);
}
