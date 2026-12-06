import { BASE_STYLE } from '@/data/music';
import { STYLE_CARDS, VARIATIONS } from '@/data/styles';
import type { SongRequest } from './types';

/** 이번 곡에 고른 것: 스타일 카드(심리테스트 노래는 유형의 음악을 써서 null), 변주, Suno에 보낼 스타일 문장 */
export type StylePick = { card: string | null; variation: string; style: string };

/** 최근에 받은 카드·변주를 몇 개까지 적어 둘지: 카드(감정 7가지 × 8장)와 변주(8개)가 다 들어가는 수 */
export const RECENT_MAX = 64;

/**
 * 최근에 받지 않은 것 중 하나를 무작위로. 다 받아 봤으면 가장 오래전에 받은 것.
 * recent: 그 사람이 받은 카드·변주 id, 최근 것이 앞
 */
function pickFresh<T extends { id: string }>(items: readonly T[], recent: readonly string[]): T {
  const fresh = items.filter((item) => !recent.includes(item.id));
  if (fresh.length > 0) return fresh[Math.floor(Math.random() * fresh.length)];
  return items.reduce((oldest, item) => (recent.indexOf(item.id) > recent.indexOf(oldest.id) ? item : oldest));
}

/**
 * Suno에 보낼 스타일 문장을 고른다: 가사 없는 연주곡 + 곡의 뼈대 + 단어 느낌 + 변주.
 * 뼈대는 감정 단어 노래면 그 감정의 스타일 카드 한 장, 심리테스트 노래면 유형에 적힌 음악이다.
 * 같은 감정으로 또 만들어도 다른 곡이 나오도록 최근에 받은 카드와 변주는 피한다
 */
export function pickStyle(req: SongRequest, recent: readonly string[]): StylePick {
  const card = req.theme === null ? pickFresh(STYLE_CARDS[req.mood], recent) : null;
  const variation = pickFresh(VARIATIONS, recent);
  return {
    card: card?.id ?? null,
    variation: variation.id,
    style: [BASE_STYLE, card?.style ?? req.theme, ...req.nuance, variation.style].join(', '),
  };
}

/** 화면이 보낸 '최근에 받은 카드·변주'에서 글자만, 정해 둔 개수까지 받는다 (다른 값은 버린다) */
export function recentStyles(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === 'string').slice(0, RECENT_MAX);
}

/** 이번에 받은 카드와 변주를 맨 앞에 적은 새 목록 */
export function rememberStyle(recent: readonly string[], pick: Pick<StylePick, 'card' | 'variation'>): string[] {
  const added = [pick.card, pick.variation].filter((id): id is string => id !== null);
  return [...added, ...recent.filter((id) => !added.includes(id))].slice(0, RECENT_MAX);
}
