import type { MoodId } from '@/data/moods';
import type { MoodEntry } from '@/lib/storage/types';
import { currentJar, flowSummary, fullJars, JAR_SIZE, jarFilledOn, shelfMoods, splitJars, streakSteps, summarize } from './jar';

/** 2026-10-01부터 하루씩, 최근 것이 앞 (저장 순서와 같게) */
function days(moods: MoodId[]): MoodEntry[] {
  return moods
    .map((mood, i) => ({ day: `2026-10-${String(i + 1).padStart(2, '0')}`, mood, source: 'checkin' as const, at: '' }))
    .reverse();
}

describe('유리병', () => {
  it('기록이 없으면 빈 병 하나', () => {
    expect(splitJars([])).toEqual([{ number: 1, entries: [], full: false }]);
  });

  it('JAR_SIZE개씩 날짜 순으로 나누고, 다 차면 새 병이 생긴다', () => {
    const moods = days(Array(JAR_SIZE).fill('joy'));
    const jars = splitJars(moods);
    expect(jars.map((j) => [j.number, j.entries.length, j.full])).toEqual([
      [1, JAR_SIZE, true],
      [2, 0, false],
    ]);
    expect(jars[0].entries[0].day).toBe('2026-10-01');
  });

  it('지금 병과 다 찬 병', () => {
    const moods = days([...Array(JAR_SIZE).fill('sad'), 'joy', 'calm']);
    expect(currentJar(moods).entries.map((e) => e.mood)).toEqual(['joy', 'calm']);
    expect(fullJars(moods).map((j) => j.number)).toEqual([1]);
  });

  it('기억 선반: 지금 모으는 병의 구슬이 하루 하나씩 자리를 지키며 쌓인다', () => {
    const moods = days([...Array(JAR_SIZE - 1).fill('sad'), 'angry', 'joy']);
    expect(shelfMoods(moods, 3).map((e) => e.mood)).toEqual(['joy']);
    expect(shelfMoods(days(['calm', 'joy', 'sad']), 2).map((e) => e.mood)).toEqual(['calm', 'joy']);
    expect(shelfMoods([], 3)).toEqual([]);
  });

  it('막 다 찬 병: 마지막 구슬을 넣은 날에만 돌려준다', () => {
    const moods = days(Array(JAR_SIZE).fill('calm'));
    const lastDay = `2026-10-${String(JAR_SIZE).padStart(2, '0')}`;
    expect(jarFilledOn(moods, lastDay)?.number).toBe(1);
    expect(jarFilledOn(moods, '2026-10-30')).toBeNull();
    expect(jarFilledOn(days(['joy', 'sad']), '2026-10-02')).toBeNull();
  });

  it('연속 단계: 같은 감정이 이어지면 0→3까지 올라가고, 감정이 바뀌거나 하루 건너뛰면 처음부터', () => {
    const steps = streakSteps(days(['joy', 'joy', 'joy', 'joy', 'joy', 'sad', 'sad', 'joy']));
    expect([...steps.values()]).toEqual([0, 1, 2, 3, 3, 0, 1, 0]);

    const skipped = days(['joy', 'joy', 'joy']).filter((e) => e.day !== '2026-10-02');
    expect([...streakSteps(skipped).values()]).toEqual([0, 0]);
  });

  it('요약: 감정별 개수 많은 순, 같으면 MOODS 순서', () => {
    const jar = splitJars(days(['sad', 'joy', 'sad', 'joy', 'angry']))[0];
    expect(summarize(jar)).toEqual({
      number: 1,
      from: '2026-10-01',
      to: '2026-10-05',
      days: 5,
      counts: [
        { mood: 'joy', count: 2 },
        { mood: 'sad', count: 2 },
        { mood: 'angry', count: 1 },
      ],
      top: 'joy',
    });
  });
});

describe('2주 흐름 요약', () => {
  const jarOf = (moods: MoodId[]) => fullJars(days(moods))[0];

  it('첫 주와 둘째 주 날씨가 다르고 맑아졌으면 흐름까지 말한다', () => {
    const jar = jarOf([...Array(7).fill('sad'), ...Array(7).fill('joy')]);
    expect(flowSummary(jar)).toBe('첫 주엔 비가, 둘째 주엔 맑음이 많았어요. 마음날씨가 조금씩 맑아졌어요.');
  });

  it('흐려졌으면 그렇게 말한다', () => {
    const jar = jarOf([...Array(7).fill('calm'), ...Array(7).fill('tired')]);
    expect(flowSummary(jar)).toBe('첫 주엔 잔잔한 구름이, 둘째 주엔 안개가 많았어요. 둘째 주엔 조금 흐려졌어요.');
  });

  it('두 주가 같으면 한 문장, 변화가 작으면 흐름은 말하지 않는다', () => {
    const jar = jarOf([...Array(6).fill('joy'), 'flutter', ...Array(7).fill('joy')]);
    expect(flowSummary(jar)).toBe('두 주 내내 맑음이 가장 많았어요.');
  });
});
