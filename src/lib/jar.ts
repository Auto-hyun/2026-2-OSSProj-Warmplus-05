import { MOODS, type MoodId } from '@/data/moods';
import type { MoodEntry } from '@/lib/storage/types';

/** 병 하나에 들어가는 구슬 수 (하루 1개, 2주) */
export const JAR_SIZE = 14;

export type Jar = {
  /** 1부터 */
  number: number;
  /** 오래된 것이 앞 */
  entries: MoodEntry[];
  full: boolean;
};

export type JarSummary = {
  number: number;
  from: string;
  to: string;
  days: number;
  /** 감정별 개수, 많은 순 (0개 감정 제외) */
  counts: { mood: MoodId; count: number }[];
  /** 가장 많았던 감정. 같으면 MOODS 순서가 앞선 것 */
  top: MoodId | null;
};

/** 기록(최근 것이 앞)을 날짜 순으로 JAR_SIZE(14)개씩 병에 나눈다. 마지막 병이 지금 채우는 병 */
export function splitJars(moods: MoodEntry[]): Jar[] {
  const ordered = [...moods].sort((a, b) => a.day.localeCompare(b.day));
  const jars: Jar[] = [];
  for (let i = 0; i < ordered.length; i += JAR_SIZE) {
    const entries = ordered.slice(i, i + JAR_SIZE);
    jars.push({ number: jars.length + 1, entries, full: entries.length === JAR_SIZE });
  }
  if (jars.length === 0 || jars[jars.length - 1].full) jars.push({ number: jars.length + 1, entries: [], full: false });
  return jars;
}

/** 홈 배경에 놓일 지금 병 */
export function currentJar(moods: MoodEntry[]): Jar {
  const jars = splitJars(moods);
  return jars[jars.length - 1];
}

/** 마이페이지 선반에 올라갈 다 찬 병들 (최근 병이 앞) */
export function fullJars(moods: MoodEntry[]): Jar[] {
  return splitJars(moods)
    .filter((j) => j.full)
    .reverse();
}

/** 홈 기억 선반에 올릴 구슬: 지금 모으는 병의 기록이 하루 하나씩 자리를 지키며 쌓인다 (오래된 것부터). 1~13일차에는 선반에만 있다 */
export function shelfMoods(moods: MoodEntry[], slots: number): MoodEntry[] {
  return currentJar(moods).entries.slice(0, slots);
}

/**
 * day에 마지막(JAR_SIZE번째) 구슬이 들어가 막 다 찬 병. 없으면 null.
 * 다 차는 순간 splitJars는 바로 새 빈 병을 만들기 때문에, 홈에서 선반 구슬을 병으로 옮겨 담는 연출은 이 병으로 그린다
 */
export function jarFilledOn(moods: MoodEntry[], day: string): Jar | null {
  const latest = fullJars(moods)[0];
  return latest && latest.entries[latest.entries.length - 1].day === day ? latest : null;
}

/** 같은 감정이 연속될수록 구슬이 짙어지는 단계 수: 0(1일차) ~ MAX_STREAK_STEP(4일 이상 연속) */
export const MAX_STREAK_STEP = 3;

function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/**
 * 날마다 구슬의 짙기 단계 (day → 0~3). 전체 기록 기준이라 병이 바뀌어도 이어진다.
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

export function summarize(jar: Jar): JarSummary {
  const counts = MOODS.map((m) => ({ mood: m.id, count: jar.entries.filter((e) => e.mood === m.id).length }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);
  return {
    number: jar.number,
    from: jar.entries[0]?.day ?? '',
    to: jar.entries[jar.entries.length - 1]?.day ?? '',
    days: jar.entries.length,
    counts,
    top: counts[0]?.mood ?? null,
  };
}

/** 2주 흐름 그래프용 마음 높낮이: 맑을수록 위(2), 궂을수록 아래(-2) */
export const MOOD_LEVEL: Record<MoodId, number> = { joy: 2, flutter: 2, calm: 1, tired: -1, anxious: -1, sad: -2, angry: -2 };

/** 받침 있으면 '이', 없으면 '가' */
function iGa(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? '이' : '가';
}

function topOf(entries: MoodEntry[]): MoodId | null {
  let best: MoodId | null = null;
  let bestCount = 0;
  for (const m of MOODS) {
    const count = entries.filter((e) => e.mood === m.id).length;
    if (count > bestCount) [best, bestCount] = [m.id, count];
  }
  return best;
}

/** 다 찬 병 한 줄 요약: 첫 주와 둘째 주에 가장 많았던 날씨를 견주고, 평균 높낮이가 0.5 넘게 바뀌었으면 흐름을 덧붙인다 */
export function flowSummary(jar: Jar): string {
  const first = jar.entries.slice(0, 7);
  const second = jar.entries.slice(7);
  const a = topOf(first);
  const b = topOf(second);
  if (!a || !b) return '';
  const wa = MOODS.find((m) => m.id === a)!.weather;
  const wb = MOODS.find((m) => m.id === b)!.weather;
  const head = a === b ? `두 주 내내 ${wb}${iGa(wb)} 가장 많았어요.` : `첫 주엔 ${wa}${iGa(wa)}, 둘째 주엔 ${wb}${iGa(wb)} 많았어요.`;
  const avg = (es: MoodEntry[]) => es.reduce((sum, e) => sum + MOOD_LEVEL[e.mood], 0) / es.length;
  const diff = avg(second) - avg(first);
  const tail = diff >= 0.5 ? ' 마음날씨가 조금씩 맑아졌어요.' : diff <= -0.5 ? ' 둘째 주엔 조금 흐려졌어요.' : '';
  return head + tail;
}
