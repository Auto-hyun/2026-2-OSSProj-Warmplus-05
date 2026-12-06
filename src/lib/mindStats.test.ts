import { getTest, getTestResult, MIND_AXES, TESTS } from '@/data/tests';
import type { TestRecord } from '@/lib/storage/types';
import { mindProfile } from './mindStats';

// 기록은 최근 것부터 (store가 앞에 넣고, 동기화도 최근 순으로 정렬한다)
const rec = (testId: string, resultId: string, minute = 0): TestRecord => ({ testId, resultId, at: `2026-12-06T10:${String(minute).padStart(2, '0')}:00.000Z` });
const statsOf = (testId: string, resultId: string) => getTestResult(getTest(testId)!, resultId)!.stats;

describe('마음 오각형 점수', () => {
  it('테스트 기록이 없으면 점수 없이 0개 반영', () => {
    expect(mindProfile([])).toEqual({ stats: null, count: 0, total: TESTS.length });
  });

  it('테스트 하나면 그 결과 유형의 점수 그대로', () => {
    expect(mindProfile([rec('stress-type', 'a')])).toEqual({ stats: statsOf('stress-type', 'a'), count: 1, total: TESTS.length });
  });

  it('같은 테스트를 여러 번 했으면 가장 최근 결과만 센다', () => {
    const p = mindProfile([rec('stress-type', 'b', 2), rec('stress-type', 'a', 1)]);
    expect(p.stats).toEqual(statsOf('stress-type', 'b'));
    expect(p.count).toBe(1);
  });

  it('여러 테스트는 축마다 평균을 반올림한다', () => {
    const p = mindProfile([rec('stress-type', 'a', 2), rec('burnout-battery', 'd', 1)]);
    const a = statsOf('stress-type', 'a');
    const d = statsOf('burnout-battery', 'd');
    for (const { id } of MIND_AXES) expect(p.stats![id]).toBe(Math.round((a[id] + d[id]) / 2));
    expect(p.count).toBe(2);
  });

  it('없어진 옛 테스트나 결과 기록은 건너뛰고 세지 않는다', () => {
    expect(mindProfile([rec('weather-2024', 'a', 3), rec('stress-type', 'z', 2)])).toEqual({ stats: null, count: 0, total: TESTS.length });
    expect(mindProfile([rec('stress-type', 'z', 2), rec('stress-type', 'c', 1)]).stats).toEqual(statsOf('stress-type', 'c'));
  });
});
