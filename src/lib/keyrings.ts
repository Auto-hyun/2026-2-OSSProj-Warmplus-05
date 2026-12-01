import { MOODS, type MoodId } from '@/data/moods';
import { isValidDayKey, type DayKey } from '@/lib/date';
import type { MoodEntry } from '@/lib/storage/types';
import { NICKNAME_MAX } from '@/lib/storage/store';

/** 후크 하나에 걸리는 키링 수 (하루 1개). 다 차면 다음 후크에 건다 */
export const HOOK_SIZE = 5;
/** 이만큼 모이면 후크를 공유할 수 있다 */
export const SHARE_MIN = 3;
/** 오목이네 벽에 달린 후크 수 */
export const WALL_HOOKS = 3;

export type KeyHook = {
  /** 1부터 */
  number: number;
  /** 오래된 것이 앞 */
  entries: MoodEntry[];
};

/** 기록(최근 것이 앞)을 날짜 순으로 HOOK_SIZE(5)개씩 후크에 나눈다. 키링이 하나라도 걸린 후크만 */
export function splitHooks(moods: MoodEntry[]): KeyHook[] {
  const ordered = [...moods].sort((a, b) => a.day.localeCompare(b.day));
  const hooks: KeyHook[] = [];
  for (let i = 0; i < ordered.length; i += HOOK_SIZE) hooks.push({ number: hooks.length + 1, entries: ordered.slice(i, i + HOOK_SIZE) });
  return hooks;
}

/**
 * 벽 후크 3개 (왼쪽부터). 1번 후크부터 차례로 채우고, 남은 자리는 빈 후크.
 * 3개가 다 차도 그대로 두었다가, 다음 키링이 생기면 가장 오래된 후크가 '지난 키링'으로 빠지고 한 칸씩 당겨진다
 */
export function wallHooks(moods: MoodEntry[]): KeyHook[] {
  const hooks = splitHooks(moods).slice(-WALL_HOOKS);
  const first = hooks[0]?.number ?? 1;
  return Array.from({ length: WALL_HOOKS }, (_, i) => hooks[i] ?? { number: first + i, entries: [] });
}

/** 벽에서 빠진 지난 후크들 (최근 후크가 앞) */
export function pastHooks(moods: MoodEntry[]): KeyHook[] {
  return splitHooks(moods).slice(0, -WALL_HOOKS).reverse();
}

/** 같은 감정이 연속될수록 키링이 짙어지는 단계 수: 0(1일차) ~ MAX_STREAK_STEP(4일 이상 연속) */
export const MAX_STREAK_STEP = 3;

function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/**
 * 날마다 키링의 짙기 단계 (day → 0~3). 전체 기록 기준이라 후크가 바뀌어도 이어진다.
 * 바로 전날 같은 감정이면 한 단계 올라가고, 감정이 바뀌거나 하루라도 건너뛰면 0부터 다시
 */
export function streakSteps(moods: MoodEntry[]): Map<string, number> {
  const ordered = [...moods].sort((a, b) => a.day.localeCompare(b.day));
  const steps = new Map<string, number>();
  let prev: MoodEntry | undefined;
  let step = 0;
  for (const e of ordered) {
    const continues = prev && prev.mood === e.mood && dayNumber(e.day) - dayNumber(prev.day) === 1;
    step = continues ? Math.min(step + 1, MAX_STREAK_STEP) : 0;
    steps.set(e.day, step);
    prev = e;
  }
  return steps;
}

/** '12월 1일 ~ 12월 5일' (하루면 '12월 1일') */
export function periodLabel(from: DayKey, to: DayKey): string {
  const label = (key: DayKey) => {
    const [, m, d] = key.split('-').map(Number);
    return `${m}월 ${d}일`;
  };
  return from === to ? label(from) : `${label(from)} ~ ${label(to)}`;
}

/** 공유받은 후크: 링크 하나에 담기는 감정들과 기간 (날짜별 기록·메모는 담지 않는다) */
export type SharedHook = { moods: MoodId[]; from: DayKey; to: DayKey };

/** 후크에 걸린 키링(1개 이상, 오래된 것부터) → 공유할 값 */
export function sharedHook(entries: MoodEntry[]): SharedHook {
  return { moods: entries.map((e) => e.mood), from: entries[0].day, to: entries[entries.length - 1].day };
}

/** 공유 코드 '03264-20261201-20261205' = 키링 감정(MOODS 순서 번호, 오래된 것부터) - 첫날 - 마지막 날 */
export function hookCode(hook: SharedHook): string {
  const digits = hook.moods.map((mood) => MOODS.findIndex((m) => m.id === mood)).join('');
  const compact = (day: DayKey) => day.replaceAll('-', '');
  return `${digits}-${compact(hook.from)}-${compact(hook.to)}`;
}

const CODE_FORMAT = new RegExp(`^([0-${MOODS.length - 1}]{1,${HOOK_SIZE}})-(\\d{8})-(\\d{8})$`);

export function parseHookCode(code: string | null | undefined): SharedHook | null {
  const match = code?.match(CODE_FORMAT);
  if (!match) return null;
  const day = (s: string) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}`;
  const from = day(match[2]);
  const to = day(match[3]);
  if (!isValidDayKey(from) || !isValidDayKey(to) || from > to) return null;
  return { moods: [...match[1]].map((d) => MOODS[Number(d)].id), from, to };
}

/** 받은 닉네임: 앞뒤 공백을 빼고 닉네임 최대 길이까지. 없으면 null */
export function parseNickname(name: string | null | undefined): string | null {
  const trimmed = [...(name ?? '').trim()].slice(0, NICKNAME_MAX).join('');
  return trimmed || null;
}

/** 공유 링크: 받은 사람이 열면 /k에서 이 후크를 본다 */
export function shareUrl(origin: string, hook: SharedHook, nickname: string | null): string {
  const name = parseNickname(nickname);
  return `${origin}/k?h=${hookCode(hook)}${name ? `&n=${encodeURIComponent(name)}` : ''}`;
}
