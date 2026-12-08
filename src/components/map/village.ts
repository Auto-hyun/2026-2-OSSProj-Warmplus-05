/** 마음 마을 지도 데이터: 지도 화면(MapScreen)과 홈→지도 전환(VillageTransition)이 같은 구도를 쓰도록 한곳에 둔다 */

/** 지도 배경(public/village/village-map-v5.webp, 황금빛 초원길 그림)의 가로 941 기준 크기. 아래 좌표는 모두 이 그림 기준 px라 화면 폭이 달라도 구도가 유지된다 */
export const MAP_W = 941;
export const MAP_H = 1672;
/** 그림 맨 위 하늘색: 키 큰 휴대폰에서 그림 위로 남는 자리를 이 색으로 이어 칠한다 */
export const SKY = '#b5c3e7';

/** 지도 아래 여백: 맨 아래 우체국 이름표·준비 중이 휴대폰 아래 가장자리(홈 바)에 잘리지 않게 지도를 이만큼 올린다 */
export const MAP_BOTTOM = 'calc(env(safe-area-inset-bottom) + 20px)';

/**
 * 지도 폭: 화면을 꽉 채운다. 보이는 높이(아래 여백과 PC의 제목 자리를 뺀 만큼)를 그림이 모자라지 않게 덮을 만큼은 크게(화면이 아이폰보다 길쭉하면 양옆이 조금 잘림),
 * 화면이 짧으면 위 하늘을 --sky-crop(globals.css: 휴대폰 20%, PC 25%)까지 잘라 낸 뒤 그래도 모자라면 작아진다. 제목은 그림 위에 얹으니 위에 비워 두는 자리(--village-top)는 0이다
 */
const MAP_VISIBLE = `(100dvh - ${MAP_BOTTOM} - var(--village-top, 0px))`;
export const MAP_WIDTH = `min(max(100%, calc(${MAP_VISIBLE} * ${MAP_W / MAP_H})), calc(${MAP_VISIBLE} * ${MAP_W / MAP_H} / (1 - var(--sky-crop, 0.12))))`;

/** 지도 화면의 틀 폭: 지도가 작아지면 틀도 좁혀 양옆에 하늘색 띠가 안 남게, 지도가 화면보다 넓어지면(양옆이 잘리는 경우) 화면 폭까지만 */
export const MAP_FRAME_WIDTH = `min(100%, ${MAP_WIDTH})`;

/**
 * 지도를 아래로 내린 만큼: 위(제목·안내 버튼 줄 아래)에 오목이네가 들어갈 자리를 내주려고, 그림 아랫부분(개울·풀)을 이만큼 화면 밖으로 내린다.
 * 위에 생기는 빈틈은 하늘색 바탕과 MapScreen의 흐려지는 띠가 이어 준다
 */
export const MAP_SHIFT = '32px';

/** 지도 상자 크기·자리: 아래 여백(MAP_BOTTOM) 위에 붙이되 MAP_SHIFT만큼 내린다 */
export const MAP_BOX_STYLE = {
  aspectRatio: `${MAP_W} / ${MAP_H}`,
  width: MAP_WIDTH,
  bottom: `calc(${MAP_BOTTOM} - ${MAP_SHIFT})`,
} as const;

export type Place = {
  name: string;
  /** 없으면 준비 중 */
  href?: string;
  /** public/village 그림과 원본 크기 */
  src: string;
  size: [number, number];
  /** 그림 왼쪽 위(x, y)와 폭 (배경 기준 px). 위치는 '온기_지도' 시안을 따른다 */
  at: { x: number; y: number; w: number };
};

export const PLACES: Place[] = [
  { name: '오목이네', href: '/', src: 'house', size: [600, 646], at: { x: 238, y: 104, w: 300 } },
  // 마음 탐색 숲(/tests)은 음악 공방의 '심리테스트로 만들기'로 가는 화면과 같아 겹치므로 지도에서 뺐다.
  // 위치는 시안(표시한 5곳)의 중심에 맞췄다: 오목이네(위 가운데) → 공방(오른쪽) → 광장(왼쪽) → Top 10(오른쪽) → 우체국(왼쪽 아래)이 길을 따라 지그재그로 이어진다
  { name: '음악 공방', href: '/create', src: 'workshop-v2', size: [600, 578], at: { x: 491, y: 369, w: 350 } },
  { name: '이야기 광장', href: '/community', src: 'plaza', size: [600, 532], at: { x: 110, y: 635, w: 360 } },
  { name: 'Music Top 10', href: '/top10', src: 'stage', size: [600, 522], at: { x: 514, y: 865, w: 320 } },
  { name: '온기 우체국', src: 'post-office', size: [600, 496], at: { x: 75, y: 1214, w: 320 } },
];

export const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/** 장소 그림의 지도 상자 기준 위치 (CSS) */
export const placeStyle = (p: Place) => ({ left: pct(p.at.x, MAP_W), top: pct(p.at.y, MAP_H), width: pct(p.at.w, MAP_W) });

/**
 * 홈에서 문을 지나 지도로 막 도착했는지. 전환이 끝나는 순간 표시해 두면,
 * 지도 화면이 그 직후에 열릴 때 제목이 부드럽게 나오고 건물이 살짝 통통 튄다 (바로 들어온 경우엔 그냥 보인다)
 */
// 화면을 그리는 중에 Date.now()를 읽으면 배포 빌드(미리 그리기)가 멈춘다: 표시를 켰다가 1.5초 뒤 끈다
let arrived = false;
export function markVillageArrival() {
  arrived = true;
  setTimeout(() => {
    arrived = false;
  }, 1500);
}
export function justArrivedInVillage() {
  return arrived;
}

/** 지도에서 오목이 집을 누르면 보내는 신호: 하단 바(TabBar)가 받아 '지도 → 집' 문 전환을 띄운다 (화면이 바뀌어도 전환이 이어지게) */
export const ENTER_HOME_EVENT = 'village:enter-home';
