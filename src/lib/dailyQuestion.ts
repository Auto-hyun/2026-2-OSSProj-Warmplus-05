import { TOPICS } from '@/data/topics';
import { todayKey, type DayKey } from './date';

/**
 * 이야기 광장 '오늘의 질문': 하루에 질문 하나 (한국 날짜 기준, 모두에게 같은 질문).
 * 날이 바뀌면 다음 질문으로 넘어가고, 지난 질문의 답변은 날짜별로 묶어 본다
 */

/** 질문을 던지는 캐릭터 (public/village/question). 날마다 돌아가며 바뀐다 */
export const QUESTION_FRIENDS = ['pink', 'green', 'purple', 'yellow', 'blue'] as const;
export type QuestionFriend = (typeof QUESTION_FRIENDS)[number];

/** 1970-01-01부터 며칠째인지 */
function dayNumber(day: DayKey): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** 그날의 질문. 목록 순서대로가 아니라 11칸씩 건너뛰어(질문 수 28과 서로소) 비슷한 질문이 이어지지 않게 하면서도 모든 질문을 한 번씩 돈다 */
export function questionForDay(day: DayKey): string {
  return TOPICS[(dayNumber(day) * 11) % TOPICS.length];
}

/** 그날 질문을 던지는 캐릭터 */
export function questionFriendForDay(day: DayKey): QuestionFriend {
  return QUESTION_FRIENDS[dayNumber(day) % QUESTION_FRIENDS.length];
}

/** 날짜를 n일 옮긴다 ('2026-12-01' + 1 → '2026-12-02') */
export function addDays(day: DayKey, n: number): DayKey {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** 그 날이 든 한 주(월요일~일요일) 7일. 지난 질문 캘린더의 한 줄 */
export function weekOf(day: DayKey): DayKey[] {
  const [y, m, d] = day.split('-').map(Number);
  const fromMonday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  const monday = addDays(day, -fromMonday);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export type DayGroup<T> = { day: DayKey; question: string; posts: T[] };

/**
 * 글을 쓴 날(한국 날짜)별로 묶는다. 최신 날짜부터, 묶음 안은 받은 순서 그대로.
 * 묶음의 질문은 그날 글들이 가장 많이 답한 질문 (예전처럼 주제를 골라 쓴 글이 섞여 있어도 맞게), 없으면 그날의 질문
 */
export function groupByDay<T extends { createdAt: string; topic: string | null }>(posts: T[]): DayGroup<T>[] {
  const byDay = new Map<DayKey, T[]>();
  for (const post of posts) {
    const day = todayKey(new Date(post.createdAt));
    byDay.set(day, [...(byDay.get(day) ?? []), post]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, items]) => {
      const counts = new Map<string, number>();
      for (const p of items) if (p.topic) counts.set(p.topic, (counts.get(p.topic) ?? 0) + 1);
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      return { day, question: top ?? questionForDay(day), posts: items };
    });
}
