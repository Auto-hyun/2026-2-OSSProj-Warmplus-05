import { getTestResult, type PsychTest, type TestResult } from '@/data/tests';
import { FAMILY_FRIEND, studioArt } from '@/components/ui/FriendAvatar';

/** 저장용 결과 카드 크기 (인스타 스토리 비율 9:16). 글씨는 세 가지 크기만 쓴다: 유형 이름 72, 나머지 36, 궁합 칸 이름표 30 */
const W = 1080;
const H = 1920;
const COLOR = { bg: '#f6eddd', card: '#fffaf2', box: '#f3ebdd', line: '#eadbc8', title: '#9a8578', ink: '#4b2e20', leaf: '#5e8a5a' };

/** 글자를 폭에 맞춰 줄바꿈한다 (띄어쓰기 단위, 한 단어가 길면 글자 단위) */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const ch of word) {
      if (ctx.measureText(line + ch).width > width && line) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** 줄 수를 넘으면 마지막 줄 끝을 …로 */
function clampLines(ctx: CanvasRenderingContext2D, lines: string[], max: number, width: number): string[] {
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  let last = kept[max - 1];
  while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  kept[max - 1] = `${last}…`;
  return kept;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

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

/**
 * 결과를 카드 그림(PNG)으로 그린다: 테스트 이름, 결과 캐릭터, 유형 이름과 한 줄 설명, 이런 모습 있지?, 오목이의 처방, 잘 맞는·부딪히기 쉬운 유형, 앱 이름.
 * 친구에게 보여 주는 그림이라 긴 풀이는 빼고 한눈에 보이는 것만
 */
export async function drawResultCard(test: PsychTest, result: TestResult, { title = true }: { title?: boolean } = {}): Promise<Blob> {
  const font = getComputedStyle(document.body).fontFamily;
  await document.fonts.ready;
  const art = await loadImage(studioArt(FAMILY_FRIEND[result.music.family], 'compose'));
  const good = result.match && getTestResult(test, result.match.good);
  const bad = result.match && getTestResult(test, result.match.bad);
  // 글꼴(Pretendard)은 글자 묶음별로 나눠 받는다. 그리기 전에 카드에 들어갈 글자 묶음을 모두 받아 둔다
  // (안 받아 둔 글자만 다른 글꼴로 그려져 '동'처럼 한 글자만 작고 모양이 달라지는 것을 막는다)
  const texts = [test.title, result.name, result.summary, result.tip, ...result.traits, good?.name ?? '', bad?.name ?? '', '이런 모습 있지?오목이의 처방잘 맞는 유형부딪히기 쉬운 유형온사이드 아웃✓…'].join('');
  await Promise.all([400, 500, 600, 700].map((weight) => document.fonts.load(`${weight} 36px ${font}`, texts).catch(() => [])));

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = COLOR.bg;
  ctx.fillRect(0, 0, W, H);
  roundBox(ctx, 60, 60, W - 120, H - 120, 64, COLOR.card);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // 테스트 이름 → 캐릭터 → 유형 이름
  // 테스트 이름('나의 ○○ 유형'): 친구가 받은 화면(/song)에서는 '나의'가 어색해 뺀다
  if (title) {
    ctx.fillStyle = COLOR.title;
    ctx.font = `600 36px ${font}`;
    ctx.fillText(test.title, W / 2, 180);
  }
  if (art) ctx.drawImage(art, (W - 300) / 2, 210, 300, 300);
  ctx.fillStyle = COLOR.ink;
  ctx.font = `700 72px ${font}`;
  let y = 610;
  for (const line of clampLines(ctx, wrap(ctx, `${result.emoji} ${result.name}`, W - 240), 2, W - 240)) {
    ctx.fillText(line, W / 2, y);
    y += 90;
  }
  // 한 줄 설명 (두 줄까지)
  ctx.fillStyle = '#6f5a4e';
  ctx.font = `500 36px ${font}`;
  y -= 18;
  for (const line of clampLines(ctx, wrap(ctx, result.summary, W - 280), 2, W - 280)) {
    ctx.fillText(line, W / 2, y);
    y += 52;
  }

  const boxX = 130;
  const boxW = W - 260;

  // 이런 모습 있지? (항목마다 두 줄까지)
  ctx.font = `400 36px ${font}`;
  const traits = result.traits.map((trait) => clampLines(ctx, wrap(ctx, trait, boxW - 130), 2, boxW - 130));
  const traitsH = 110 + traits.reduce((sum, lines) => sum + lines.length * 50 + 18, 0);
  y += 20;
  roundBox(ctx, boxX, y, boxW, traitsH, 36, COLOR.card, COLOR.line);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOR.ink;
  ctx.font = `700 36px ${font}`;
  ctx.fillText('이런 모습 있지?', boxX + 40, y + 64);
  let ty = y + 122;
  for (const lines of traits) {
    ctx.fillStyle = COLOR.leaf;
    ctx.font = `700 36px ${font}`;
    ctx.fillText('✓', boxX + 40, ty);
    ctx.fillStyle = COLOR.ink;
    ctx.font = `400 36px ${font}`;
    lines.forEach((line, k) => ctx.fillText(line, boxX + 90, ty + k * 50));
    ty += lines.length * 50 + 18;
  }
  y += traitsH + 26;

  // 오목이의 처방 (본문 글씨는 이런 모습 있지?와 같게 36, 줄 간격 50)
  ctx.font = `400 36px ${font}`;
  const tip = clampLines(ctx, wrap(ctx, result.tip, boxW - 80), 3, boxW - 80);
  const tipH = 110 + tip.length * 50;
  roundBox(ctx, boxX, y, boxW, tipH, 36, COLOR.box);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOR.ink;
  ctx.font = `700 36px ${font}`;
  ctx.fillText('오목이의 처방', boxX + 40, y + 64);
  ctx.font = `400 36px ${font}`;
  tip.forEach((line, i) => ctx.fillText(line, boxX + 40, y + 122 + i * 50));
  y += tipH + 26;

  // 잘 맞는 유형 · 부딪히기 쉬운 유형
  if (good && bad) {
    const gap = 30;
    const cardW = (boxW - gap) / 2;
    const cardH = 190;
    ctx.textAlign = 'center';
    [
      { label: '잘 맞는 유형', r: good },
      { label: '부딪히기 쉬운 유형', r: bad },
    ].forEach(({ label, r }, i) => {
      const x = boxX + i * (cardW + gap);
      roundBox(ctx, x, y, cardW, cardH, 32, COLOR.card, COLOR.line);
      ctx.fillStyle = COLOR.title;
      ctx.font = `600 30px ${font}`;
      ctx.fillText(label, x + cardW / 2, y + 54);
      ctx.fillStyle = COLOR.ink;
      ctx.font = `700 36px ${font}`;
      const name = clampLines(ctx, wrap(ctx, `${r.emoji} ${r.name}`, cardW - 40), 2, cardW - 40);
      name.forEach((line, k) => ctx.fillText(line, x + cardW / 2, y + 112 + k * 46));
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = COLOR.leaf;
  ctx.font = `700 36px ${font}`;
  ctx.fillText('온사이드 아웃', W / 2, H - 110);

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('그림을 만들지 못했어요'))), 'image/png'));
}

/**
 * 결과 카드를 저장한다: 휴대폰은 공유창(여기서 '이미지 저장'으로 사진첩에), 공유창이 없으면 파일로 내려받는다
 */
export async function saveResultCard(test: PsychTest, result: TestResult): Promise<'shared' | 'downloaded' | 'canceled'> {
  const blob = await drawResultCard(test, result);
  const file = new File([blob], `${test.title}-${result.name}.png`, { type: 'image/png' });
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
