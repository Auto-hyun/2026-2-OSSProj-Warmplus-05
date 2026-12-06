import { getTest, getTestResult, MIND_AXES, TESTS, type MindStats } from '@/data/tests';
import type { TestRecord } from '@/lib/storage/types';

export type MindProfile = {
  /** 축마다 0~100. 반영할 테스트 결과가 없으면 null */
  stats: MindStats | null;
  /** 반영한 테스트 수 / 전체 테스트 수 */
  count: number;
  total: number;
};

/**
 * 마음 오각형 점수: 테스트마다 가장 최근 결과 유형의 축별 점수를 평균한다 (기록은 최근 것부터).
 * 없어진 테스트·결과 기록은 건너뛴다
 */
export function mindProfile(records: readonly TestRecord[]): MindProfile {
  const latest = new Map<string, MindStats>();
  for (const r of records) {
    const test = getTest(r.testId);
    const result = test && getTestResult(test, r.resultId);
    if (result && !latest.has(r.testId)) latest.set(r.testId, result.stats);
  }
  const all = [...latest.values()];
  const stats =
    all.length === 0 ? null : (Object.fromEntries(MIND_AXES.map(({ id }) => [id, Math.round(all.reduce((sum, s) => sum + s[id], 0) / all.length)])) as MindStats);
  return { stats, count: all.length, total: TESTS.length };
}
