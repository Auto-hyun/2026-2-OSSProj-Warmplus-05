import type { PsychTest, TestResult } from '@/data/tests';

/** 저장용 결과 카드 크기 (인스타 세로 비율) */
const W = 1080;
const H = 1350;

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

/** 테스트 결과를 크림색 카드 그림(PNG)으로 그린다: 테스트 이름, 이모지, 유형 이름, 한 줄 설명, 앱 이름 */
export async function drawResultCard(test: PsychTest, result: TestResult): Promise<Blob> {
  const font = getComputedStyle(document.body).fontFamily;
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f6eddd';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fffaf2';
  ctx.beginPath();
  ctx.roundRect(70, 70, W - 140, H - 140, 64);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9a8578';
  ctx.font = `600 44px ${font}`;
  ctx.fillText(test.title, W / 2, 250);

  ctx.font = `220px ${font}`;
  ctx.fillText(result.emoji, W / 2, 560);

  ctx.fillStyle = '#4b2e20';
  ctx.font = `700 92px ${font}`;
  let y = 720;
  for (const line of wrap(ctx, result.name, W - 260)) {
    ctx.fillText(line, W / 2, y);
    y += 108;
  }

  ctx.fillStyle = '#6f5a4e';
  ctx.font = `400 46px ${font}`;
  y += 20;
  for (const line of wrap(ctx, result.summary, W - 300).slice(0, 4)) {
    ctx.fillText(line, W / 2, y);
    y += 66;
  }

  ctx.fillStyle = '#5e8a5a';
  ctx.font = `700 40px ${font}`;
  ctx.fillText('온사이드 아웃', W / 2, H - 140);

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
