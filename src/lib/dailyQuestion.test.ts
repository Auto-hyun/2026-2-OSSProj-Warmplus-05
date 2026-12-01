import { TOPICS } from '@/data/topics';
import { addDays, groupByDay, QUESTION_FRIENDS, questionForDay, questionFriendForDay, weekOf } from './dailyQuestion';

const post = (createdAt: string, topic: string | null = null) => ({ createdAt, topic });

describe('오늘의 질문', () => {
  it('같은 날은 언제 물어도 같은 질문, 다음 날은 다른 질문', () => {
    expect(questionForDay('2026-12-01')).toBe(questionForDay('2026-12-01'));
    expect(questionForDay('2026-12-02')).not.toBe(questionForDay('2026-12-01'));
  });

  it('질문 수만큼의 날 동안 모든 질문이 한 번씩 나온다', () => {
    const days = Array.from({ length: TOPICS.length }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
    expect(new Set(days.map(questionForDay)).size).toBe(TOPICS.length);
  });

  it('캐릭터는 날마다 바뀌고 5일마다 다시 돈다', () => {
    const friends = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'].map(questionFriendForDay);
    expect(new Set(friends).size).toBe(QUESTION_FRIENDS.length);
    expect(questionFriendForDay('2026-12-06')).toBe(questionFriendForDay('2026-12-01'));
  });

  it('글은 한국 날짜별로, 최신 날짜부터 묶인다', () => {
    const groups = groupByDay([
      post('2026-12-01T03:00:00Z'), // 한국 12월 1일 낮
      post('2026-11-30T16:30:00Z'), // 한국 12월 1일 새벽 1시 30분
      post('2026-11-30T05:00:00Z'), // 한국 11월 30일
    ]);
    expect(groups.map((g) => [g.day, g.posts.length])).toEqual([
      ['2026-12-01', 2],
      ['2026-11-30', 1],
    ]);
  });

  it('날짜를 옮기면 달·해가 넘어가도 맞다', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('한 주는 월요일부터 일요일까지 (2026-12-01은 화요일)', () => {
    expect(weekOf('2026-12-01')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weekOf('2026-12-06')[0]).toBe('2026-11-30'); // 일요일은 그 주의 마지막 날
    expect(weekOf('2026-11-30')[0]).toBe('2026-11-30'); // 월요일은 그 주의 첫날
  });

  it('묶음의 질문은 그날 가장 많이 답한 질문, 주제가 없으면 그날의 질문', () => {
    const [mixed] = groupByDay([post('2026-11-29T03:00:00Z', 'A'), post('2026-11-29T04:00:00Z', 'B'), post('2026-11-29T05:00:00Z', 'B')]);
    expect(mixed.question).toBe('B');
    const [none] = groupByDay([post('2026-11-28T03:00:00Z')]);
    expect(none.question).toBe(questionForDay('2026-11-28'));
  });
});
