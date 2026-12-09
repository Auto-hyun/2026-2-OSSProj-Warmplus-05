import { styleCard } from '@/data/styles';
import { isSongSource, songRequestFor, wordsTitle } from './prompt';

describe('wordsTitle', () => {
  it.each([
    [['설렘'], '설렘의 노래'],
    [['설렘', '행복'], '설렘과 행복의 노래'],
    [['슬픔', '그리움'], '슬픔과 그리움의 노래'],
    [['스트레스', '불안'], '스트레스와 불안의 노래'],
    [['설렘', '행복', '감사'], '설렘, 행복, 감사의 노래'],
  ])('%j → %s', (labels, expected) => {
    expect(wordsTitle(labels)).toBe(expected);
  });
});

describe('songRequestFor: 감정 단어', () => {
  it('슬플 땐 슬픈 곡: 제목, 갈래, 감정과 단어마다 더할 느낌을 정한다 (뼈대는 그 감정의 스타일 카드에서 뽑는다)', () => {
    expect(songRequestFor({ kind: 'words', words: ['sadness', 'longing'] })).toEqual({
      title: '슬픔과 그리움의 노래',
      family: 'sad',
      mood: 'sad',
      theme: null,
      nuance: ['sorrowful', 'nostalgic, longing'],
    });
  });

  it('갈래와 감정은 따로 본다: 지침은 복잡한 마음 갈래지만 감정은 지침', () => {
    expect(songRequestFor({ kind: 'words', words: ['tired'] })).toMatchObject({ family: 'stress', mood: 'tired' });
  });

  it('스트레스엔 풀리는 곡, 행복할 땐 행복한 곡', () => {
    expect(songRequestFor({ kind: 'words', words: ['stress'] })!.family).toBe('stress');
    expect(songRequestFor({ kind: 'words', words: ['happy'] })!.family).toBe('happy');
  });

  it('여러 갈래를 섞으면 가장 많은 갈래, 같으면 먼저 고른 단어의 갈래', () => {
    expect(songRequestFor({ kind: 'words', words: ['happy', 'sadness', 'gloom'] })!.family).toBe('sad');
    expect(songRequestFor({ kind: 'words', words: ['peace', 'stress'] })!.family).toBe('calm');
  });

  it('모르는 단어·빈 목록·너무 많은 단어·겹친 단어는 받지 않는다', () => {
    expect(songRequestFor({ kind: 'words', words: ['nope'] })).toBeNull();
    expect(songRequestFor({ kind: 'words', words: [] })).toBeNull();
    expect(songRequestFor({ kind: 'words', words: ['happy', 'love', 'proud', 'peace'] })).toBeNull();
    expect(songRequestFor({ kind: 'words', words: ['happy', 'happy'] })).toBeNull();
  });
});

describe('songRequestFor: 심리테스트 유형', () => {
  it('유형에 정해 둔 스타일 카드의 문장을 곡의 뼈대로 쓴다', () => {
    expect(songRequestFor({ kind: 'test', testId: 'stress-type', resultId: 'd' })).toEqual({
      title: '속앓이 곱씹기형의 노래',
      family: 'sad',
      mood: 'sad',
      theme: styleCard('sad-piano')!.style,
      nuance: [],
    });
  });

  it('유형에 감정이 적혀 있으면 그 감정, 없으면 갈래에 맞는 감정', () => {
    // 마음 배터리 c = 저전력 경고 (잔잔한 마음 갈래, 감정은 지침)
    expect(songRequestFor({ kind: 'test', testId: 'burnout-battery', resultId: 'c' })).toMatchObject({ family: 'calm', mood: 'tired' });
    // 스트레스 반응 유형 a (복잡한 마음 갈래, 감정 없음)
    expect(songRequestFor({ kind: 'test', testId: 'stress-type', resultId: 'a' })).toMatchObject({ family: 'stress', mood: 'anxious' });
  });

  it('모르는 테스트나 유형이면 null', () => {
    expect(songRequestFor({ kind: 'test', testId: 'none', resultId: 'a' })).toBeNull();
    expect(songRequestFor({ kind: 'test', testId: 'stress-type', resultId: 'z' })).toBeNull();
  });
});

describe('isSongSource', () => {
  it.each([
    [{ kind: 'words', words: ['happy'] }, true],
    [{ kind: 'test', testId: 'stress-type', resultId: 'a' }, true],
    [{ kind: 'words', words: [1] }, false],
    [{ kind: 'test', testId: 'stress-type' }, false],
    [{ kind: 'free', prompt: 'anything' }, false],
    [null, false],
  ])('%j → %s', (value, expected) => {
    expect(isSongSource(value)).toBe(expected);
  });
});
