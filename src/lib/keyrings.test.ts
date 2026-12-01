import type { MoodId } from '@/data/moods';
import type { MoodEntry } from '@/lib/storage/types';
import {
  HOOK_SIZE,
  hookCode,
  parseNickname,
  parseHookCode,
  pastHooks,
  periodLabel,
  sharedHook,
  shareUrl,
  splitHooks,
  streakSteps,
  wallHooks,
} from './keyrings';

/** 2026-10-01부터 하루씩, 최근 것이 앞 (저장 순서와 같게) */
function days(moods: MoodId[]): MoodEntry[] {
  return moods
    .map((mood, i) => ({ day: `2026-10-${String(i + 1).padStart(2, '0')}`, mood, source: 'checkin' as const, at: '' }))
    .reverse();
}

const many = (n: number) => days(Array(n).fill('calm'));
const shape = (hooks: { number: number; entries: unknown[] }[]) => hooks.map((h) => [h.number, h.entries.length]);

describe('키링 후크', () => {
  it('기록이 없으면 후크도 없다', () => {
    expect(splitHooks([])).toEqual([]);
  });

  it('HOOK_SIZE개씩 날짜 순으로 나눈다', () => {
    const hooks = splitHooks(many(12));
    expect(shape(hooks)).toEqual([
      [1, HOOK_SIZE],
      [2, HOOK_SIZE],
      [3, 2],
    ]);
    expect(hooks[0].entries[0].day).toBe('2026-10-01');
  });

  it('벽: 처음엔 빈 후크 3개', () => {
    expect(shape(wallHooks([]))).toEqual([
      [1, 0],
      [2, 0],
      [3, 0],
    ]);
  });

  it('벽: 앞 후크부터 채우고 남은 자리는 빈 후크', () => {
    expect(shape(wallHooks(many(7)))).toEqual([
      [1, 5],
      [2, 2],
      [3, 0],
    ]);
    expect(shape(wallHooks(many(10)))).toEqual([
      [1, 5],
      [2, 5],
      [3, 0],
    ]);
  });

  it('벽: 3개가 다 차도 그대로 두고, 다음 키링부터 가장 오래된 후크가 지난 키링으로 빠진다', () => {
    expect(shape(wallHooks(many(15)))).toEqual([
      [1, 5],
      [2, 5],
      [3, 5],
    ]);
    expect(pastHooks(many(15))).toEqual([]);

    expect(shape(wallHooks(many(16)))).toEqual([
      [2, 5],
      [3, 5],
      [4, 1],
    ]);
    expect(shape(pastHooks(many(16)))).toEqual([[1, 5]]);
  });

  it('지난 후크는 최근 것이 앞', () => {
    expect(pastHooks(many(31)).map((h) => h.number)).toEqual([4, 3, 2, 1]);
  });

  it('연속 단계: 같은 감정이 이어지면 0→3까지 올라가고, 감정이 바뀌거나 하루 건너뛰면 처음부터', () => {
    const steps = streakSteps(days(['joy', 'joy', 'joy', 'joy', 'joy', 'sad', 'sad', 'joy']));
    expect([...steps.values()]).toEqual([0, 1, 2, 3, 3, 0, 1, 0]);

    const skipped = days(['joy', 'joy', 'joy']).filter((e) => e.day !== '2026-10-02');
    expect([...streakSteps(skipped).values()]).toEqual([0, 0]);
  });
});

describe('후크 공유', () => {
  const hook = sharedHook(splitHooks(days(['joy', 'tired', 'calm', 'angry', 'sad']))[0].entries);

  it('공유 코드: 감정(MOODS 순서 번호)과 기간을 담고, 그대로 다시 읽힌다', () => {
    const code = hookCode(hook);
    expect(code).toBe('03264-20261001-20261005');
    expect(parseHookCode(code)).toEqual({
      moods: ['joy', 'tired', 'calm', 'angry', 'sad'],
      from: '2026-10-01',
      to: '2026-10-05',
    });
  });

  it('공유 코드: 잘못된 값은 null', () => {
    for (const bad of [
      null,
      '',
      '7-20261001-20261001', // 없는 감정
      '012345-20261001-20261006', // 키링 6개
      '-20261001-20261001', // 키링 없음
      '0-20261301-20261301', // 없는 날짜
      '01-20261005-20261001', // 기간이 거꾸로
      '01-20261001-20261002-x',
    ]) {
      expect(parseHookCode(bad)).toBeNull();
    }
  });

  it('공유 주소: /k?h=코드, 닉네임이 있으면 n에 담는다', () => {
    expect(shareUrl('https://onside.app', hook, '동현')).toBe(
      `https://onside.app/k?h=03264-20261001-20261005&n=${encodeURIComponent('동현')}`,
    );
    expect(shareUrl('https://onside.app', hook, null)).toBe('https://onside.app/k?h=03264-20261001-20261005');
  });

  it('받은 닉네임: 앞뒤 공백을 빼고 12자까지, 비면 null', () => {
    expect(parseNickname('  동현 ')).toBe('동현');
    expect(parseNickname('가'.repeat(20))).toBe('가'.repeat(12));
    expect(parseNickname('   ')).toBeNull();
    expect(parseNickname(null)).toBeNull();
  });

  it('기간 표시', () => {
    expect(periodLabel('2026-12-01', '2026-12-05')).toBe('12월 1일 ~ 12월 5일');
    expect(periodLabel('2026-12-01', '2026-12-01')).toBe('12월 1일');
  });
});
