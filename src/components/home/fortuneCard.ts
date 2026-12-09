import { todayKey } from '@/lib/date';
import { fortuneFor, zodiacRanking, type Birth } from '@/lib/fortune';

/** 공유용 오하아사 그림 크기 (인스타 스토리 비율 9:16, 테스트 결과 카드와 같은 색) */
const W = 1080;
const H = 1920;
const COLOR = { bg: '#f6eddd', card: '#fffaf2', box: '#f3ebdd', line: '#eadbc8', title: '#9a8578', ink: '#4b2e20', sub: '#6f5a4e', leaf: '#5e8a5a' };

function roundBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

/** 폭을 넘으면 끝을 …로 줄인다 */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let t = text;
  while (t && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t}…`;
}

/** 오늘의 오하아사(내 순위·운세·럭키 아이템·컬러·메뉴·전체 순위)를 그림(PNG)으로 그린다 */
export async function drawFortuneCard(birth: Birth): Promise<Blob> {
  const day = todayKey();
  const [, m, d] = day.split('-').map(Number);
  const f = fortuneFor(birth, day);
  const ranking = zodiacRanking(day);
  const heading = `오늘(${m}/${d})의 별자리 순위`;

  const font = getComputedStyle(document.body).fontFamily;
  await document.fonts.ready;
  // 글꼴(Pretendard)은 글자 묶음별로 받으므로 그림에 들어갈 글자를 먼저 받아 둔다 (resultCard.ts와 같은 이유)
  const texts = [heading, f.luck, f.advice, f.rankLabel, f.item.name, f.color.name, f.lunch.name, f.dinner.name, ...ranking.map((z) => z.name), '오하아사위럭키 아이템컬러점심 추천저녁 추천전체 별자리 순위온사이드 아웃·…0123456789'].join('');
  await Promise.all([400, 600, 700].map((weight) => document.fonts.load(`${weight} 36px ${font}`, texts).catch(() => [])));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = COLOR.bg;
  ctx.fillRect(0, 0, W, H);
  roundBox(ctx, 60, 60, W - 120, H - 120, 64, COLOR.card);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';

  const boxX = 130;
  const boxW = W - 260;

  // 제목
  ctx.fillStyle = COLOR.title;
  ctx.font = `600 36px ${font}`;
  ctx.fillText('오하아사 💌', W / 2, 180);
  ctx.fillStyle = COLOR.ink;
  ctx.font = `700 52px ${font}`;
  ctx.fillText(heading, W / 2, 256);

  // 내 순위와 운세
  roundBox(ctx, boxX, 310, boxW, 400, 40, COLOR.box);
  ctx.fillStyle = COLOR.leaf;
  ctx.font = `600 36px ${font}`;
  ctx.fillText(`${f.zodiac.emoji} ${f.zodiac.name} · ${f.rankLabel}`, W / 2, 385);
  ctx.fillStyle = COLOR.ink;
  ctx.font = `700 140px ${font}`;
  const rank = String(f.rank);
  const rankW = ctx.measureText(rank).width;
  ctx.font = `700 52px ${font}`;
  const unitW = ctx.measureText('위').width;
  const rankX = W / 2 - (rankW + unitW) / 2;
  ctx.textAlign = 'left';
  ctx.font = `700 140px ${font}`;
  ctx.fillText(rank, rankX, 540);
  ctx.font = `700 52px ${font}`;
  ctx.fillText('위', rankX + rankW, 540);
  ctx.textAlign = 'center';
  ctx.font = `700 38px ${font}`;
  ctx.fillText(fit(ctx, f.luck, boxW - 80), W / 2, 615);
  ctx.fillStyle = COLOR.sub;
  ctx.font = `400 36px ${font}`;
  ctx.fillText(fit(ctx, f.advice, boxW - 80), W / 2, 670);

  // 럭키 아이템 · 럭키 컬러 · 점심 추천 · 저녁 추천 (2×2)
  const gap = 24;
  const cellW = (boxW - gap) / 2;
  const cellH = 140;
  const cells = [
    { label: '럭키 아이템', value: `${f.item.emoji} ${f.item.name}` },
    { label: '럭키 컬러', value: f.color.name, swatch: f.color.hex },
    { label: '점심 추천', value: `${f.lunch.emoji} ${f.lunch.name}` },
    { label: '저녁 추천', value: `${f.dinner.emoji} ${f.dinner.name}` },
  ];
  ctx.textAlign = 'left';
  cells.forEach((cell, i) => {
    const x = boxX + (i % 2) * (cellW + gap);
    const y = 740 + Math.floor(i / 2) * (cellH + gap);
    roundBox(ctx, x, y, cellW, cellH, 32, COLOR.card, COLOR.line);
    ctx.fillStyle = COLOR.title;
    ctx.font = `600 30px ${font}`;
    ctx.fillText(cell.label, x + 36, y + 54);
    let vx = x + 36;
    if (cell.swatch) {
      ctx.beginPath();
      ctx.arc(vx + 20, y + 98, 20, 0, Math.PI * 2);
      ctx.fillStyle = cell.swatch;
      ctx.fill();
      vx += 56;
    }
    ctx.fillStyle = COLOR.ink;
    ctx.font = `700 38px ${font}`;
    ctx.fillText(fit(ctx, cell.value, x + cellW - 30 - vx), vx, y + 112);
  });

  // 전체 순위 (왼쪽 1~6위, 오른쪽 7~12위)
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOR.ink;
  ctx.font = `700 36px ${font}`;
  ctx.fillText('전체 별자리 순위', W / 2, 1140);
  const rowH = 76;
  ranking.forEach((z, i) => {
    const x = boxX + Math.floor(i / 6) * (cellW + gap);
    const y = 1180 + (i % 6) * rowH;
    const mine = z.id === f.zodiac.id;
    if (mine) roundBox(ctx, x, y, cellW, rowH - 10, 20, COLOR.box);
    ctx.textAlign = 'right';
    ctx.fillStyle = mine ? COLOR.ink : COLOR.title;
    ctx.font = `700 34px ${font}`;
    ctx.fillText(String(i + 1), x + 70, y + 46);
    ctx.textAlign = 'left';
    ctx.font = `${mine ? 700 : 400} 34px ${font}`;
    ctx.fillText(`${z.emoji} ${z.name}`, x + 96, y + 46);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = COLOR.leaf;
  ctx.font = `700 36px ${font}`;
  ctx.fillText('온사이드 아웃', W / 2, H - 110);

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('그림을 만들지 못했어요'))), 'image/png'));
}

/** 오하아사 그림을 공유한다: 휴대폰은 공유창, 공유창이 없으면 파일로 내려받는다 */
export async function shareFortuneCard(birth: Birth): Promise<'shared' | 'downloaded' | 'canceled'> {
  const blob = await drawFortuneCard(birth);
  const file = new File([blob], `오하아사-${todayKey()}.png`, { type: 'image/png' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'canceled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
