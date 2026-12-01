import { getMood } from '@/data/moods';
import { periodLabel, type SharedHook } from '@/lib/keyrings';

/** 공유 카드 크기 (4:5). 인스타·카톡에 사진으로 그대로 올라간다 */
export const CARD_W = 1080;
export const CARD_H = 1350;

/** 배경: 오목이네 방 그림(941×1671)에서 가운데 후크 둘레를 키운다. 후크에 고리가 걸리는 자리 = 방 그림 (470, 377) */
const ROOM_SRC = '/village/room-hooks.webp';
const ROOM_HOOK = { x: 470, y: 377 };
const ROOM_SCALE = 3.6;
/** 카드에서 후크(고리가 걸리는 자리) */
const HOOK = { x: CARD_W / 2, y: 380 };

/** 키링 그림(330×608)을 그릴 폭. 그림 맨 위 4px 아래가 고리 꼭대기 */
const KEYRING_W = 250;
const RING_TOP = 4 / 330;

/**
 * 키링 수별 배치: [방향(도, 왼쪽이 음수), 줄을 늘인 길이(px)].
 * 한 후크에 같이 걸리되 줄 길이를 달리해 얼굴이 서로 가리지 않게 늘어뜨린다. 줄이 짧은 키링이 뒤에 그려진다
 */
const LAYOUT: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-14, 0],
    [14, 110],
  ],
  3: [
    [-22, 0],
    [0, 150],
    [22, 0],
  ],
  4: [
    [-28, 0],
    [-9, 140],
    [9, 60],
    [28, 190],
  ],
  5: [
    [-30, 0],
    [-15, 110],
    [0, 220],
    [15, 110],
    [30, 0],
  ],
};

const FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const COCOA = '#4b2e20';
const BROWN = '#7a5a44';
const GOLD = '#d4a537';
const GOLD_DARK = '#be8c28';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`그림을 불러오지 못함: ${src}`));
    img.src = src;
  });
}

/** 후크에서 키링 고리까지 늘인 금색 줄: 고리 모양과 옆에서 본 고리를 번갈아 잇는다 */
function drawChain(ctx: CanvasRenderingContext2D, angle: number, length: number) {
  const dx = Math.sin(angle);
  const dy = Math.cos(angle);
  const links = Math.floor(length / 18);
  for (let j = 0; j < links; j++) {
    const t = (j + 0.5) / links;
    const px = HOOK.x + length * t * dx;
    const py = HOOK.y + length * t * dy;
    ctx.beginPath();
    if (j % 2 === 0) {
      ctx.ellipse(px, py, 7, 11, -angle, 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = GOLD;
    } else {
      ctx.moveTo(px - 9 * dx, py - 9 * dy);
      ctx.lineTo(px + 9 * dx, py + 9 * dy);
      ctx.lineWidth = 5;
      ctx.strokeStyle = GOLD_DARK;
    }
    ctx.stroke();
  }
}

/**
 * 공유 카드(JPEG): 오목이네 벽 후크에 키링들이 걸린 모습 + 제목·기간 + 감정 이름 + 앱 이름.
 * 브라우저에서만 그린다 (그림·글꼴을 불러와 canvas로)
 */
export async function drawHookCard(hook: SharedHook, nickname: string | null): Promise<Blob> {
  const title = nickname ? `${nickname}의 마음 키링` : '마음 키링';
  const sub = `${periodLabel(hook.from, hook.to)} · 키링 ${hook.moods.length}개`;
  const moods = hook.moods.map(getMood);
  const footer = '온사이드 아웃에서 내 마음 키링 만들기';

  const [room, keyrings] = await Promise.all([
    loadImage(ROOM_SRC),
    Promise.all(moods.map((m) => loadImage(m.keyring))),
    // 글꼴은 글자에 필요한 조각만 받는다. 못 받아도 기본 글꼴로 그린다
    Promise.all([
      document.fonts.load(`700 64px ${FONT}`, title),
      document.fonts.load(`600 34px ${FONT}`, sub + moods.map((m) => m.label).join('') + footer),
    ]).catch(() => {}),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('카드를 그릴 수 없는 브라우저');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 배경: 가운데 후크가 카드의 HOOK 자리에 오도록 방 그림을 잘라 키운다
  const sw = CARD_W / ROOM_SCALE;
  const sh = CARD_H / ROOM_SCALE;
  ctx.drawImage(room, ROOM_HOOK.x - sw / 2, ROOM_HOOK.y - HOOK.y / ROOM_SCALE, sw, sh, 0, 0, CARD_W, CARD_H);

  // 키링: 줄이 짧은 것부터 그려서 길게 늘어진 키링이 앞에 오게. 빛이 창(오른쪽)에서 오니 그림자는 왼쪽 아래
  const layout = LAYOUT[moods.length] ?? LAYOUT[1];
  const order = layout.map((_, i) => i).sort((a, b) => layout[a][1] - layout[b][1]);
  for (const i of order) {
    const [deg, ext] = layout[i];
    const angle = (deg * Math.PI) / 180;
    const img = keyrings[i];
    ctx.save();
    ctx.shadowColor = 'rgba(90, 52, 18, 0.26)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetX = -14;
    ctx.shadowOffsetY = 18;
    if (ext > 0) drawChain(ctx, angle, ext);
    ctx.translate(HOOK.x + ext * Math.sin(angle), HOOK.y + ext * Math.cos(angle));
    // 왼쪽(음수)으로 늘어진 키링은 시계 방향으로 기울어야 아래쪽이 왼쪽을 향한다
    ctx.rotate(-angle);
    ctx.drawImage(img, -KEYRING_W / 2, -RING_TOP * KEYRING_W, KEYRING_W, (KEYRING_W * img.naturalHeight) / img.naturalWidth);
    ctx.restore();
  }

  // 제목·기간: 햇빛 무늬 위에서도 읽히게 크림색 번짐을 깐다
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(255, 249, 239, 0.9)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = COCOA;
  ctx.font = `700 64px ${FONT}`;
  ctx.fillText(title, CARD_W / 2, 132, CARD_W - 120);
  ctx.fillStyle = BROWN;
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(sub, CARD_W / 2, 194, CARD_W - 120);
  ctx.restore();

  // 감정 이름: 키링 순서대로 색 점 + 이름 알약
  ctx.font = `600 32px ${FONT}`;
  const PAD = 24;
  const DOT = 10;
  const GAP = 14;
  const chips = moods.map((m) => ({ mood: m, w: PAD * 2 + DOT * 2 + 12 + ctx.measureText(m.label).width }));
  let cx = (CARD_W - chips.reduce((sum, c) => sum + c.w, 0) - GAP * (chips.length - 1)) / 2;
  const cy = 1128;
  for (const { mood, w } of chips) {
    ctx.fillStyle = 'rgba(255, 249, 239, 0.9)';
    ctx.beginPath();
    // roundRect가 없는 옛 사파리(iOS 15 이하)에서는 양 끝 반원 + 사각형으로 같은 알약을 그린다
    if (typeof ctx.roundRect === 'function') ctx.roundRect(cx, cy, w, 64, 32);
    else {
      ctx.arc(cx + 32, cy + 32, 32, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.arc(cx + w - 32, cy + 32, 32, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
    }
    ctx.fill();
    ctx.fillStyle = mood.color;
    ctx.beginPath();
    ctx.arc(cx + PAD + DOT, cy + 32, DOT, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COCOA;
    ctx.textAlign = 'left';
    ctx.fillText(mood.label, cx + PAD + DOT * 2 + 12, cy + 43);
    cx += w + GAP;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = BROWN;
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText(footer, CARD_W / 2, 1290);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('카드 이미지를 만들지 못함'))), 'image/jpeg', 0.92),
  );
}
