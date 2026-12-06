import { poolSong } from './pool';
import { getSampleTask, isSampleTaskId, SAMPLE_DELAY_MS, sampleCandidates } from './sample';

/**
 * 스타일 카드로 만든 곡(data/styledSamples.ts)이 곡 풀에 들어왔을 때. 목록은 `npm run samples:pool`이 채우므로 여기서는 지어낸 목록으로 본다:
 * 슬픔 8곡(다 모임), 화남 2곡(채우는 중), 평온 4곡 + 지침 4곡(감정마다는 모자라지만 잔잔한 마음 갈래로는 8곡)
 */
vi.mock('@/data/styledSamples', () => ({
  STYLED_SONGS: [
    { file: 'sad-17', mood: 'sad', card: 'sad-piano' },
    { file: 'sad-18', mood: 'sad', card: 'sad-piano' },
    { file: 'sad-19', mood: 'sad', card: 'sad-cello' },
    { file: 'sad-20', mood: 'sad', card: 'sad-cello' },
    { file: 'sad-21', mood: 'sad', card: 'sad-lofi' },
    { file: 'sad-22', mood: 'sad', card: 'sad-lofi' },
    { file: 'sad-23', mood: 'sad', card: 'sad-jazz' },
    { file: 'sad-24', mood: 'sad', card: 'sad-jazz' },
    { file: 'stress-39', mood: 'angry', card: 'angry-rock' },
    { file: 'stress-40', mood: 'angry', card: 'angry-rock' },
    { file: 'calm-27', mood: 'calm', card: 'calm-ambient' },
    { file: 'calm-28', mood: 'calm', card: 'calm-ambient' },
    { file: 'calm-29', mood: 'calm', card: 'calm-lofi' },
    { file: 'calm-30', mood: 'calm', card: 'calm-lofi' },
    { file: 'calm-43', mood: 'tired', card: 'tired-felt' },
    { file: 'calm-44', mood: 'tired', card: 'tired-felt' },
    { file: 'calm-45', mood: 'tired', card: 'tired-lofi' },
    { file: 'calm-46', mood: 'tired', card: 'tired-lofi' },
  ],
}));

const SAD = ['sad-17', 'sad-18', 'sad-19', 'sad-20', 'sad-21', 'sad-22', 'sad-23', 'sad-24'];

describe('스타일 카드로 만든 곡이 들어온 곡 풀에서 고르기 (sampleCandidates)', () => {
  it('새 곡이 8곡 이상 모인 감정은 새 곡에서만 고른다 (예전 곡은 서로 비슷하게 들려서 새로 나눠 주지 않는다)', () => {
    expect(sampleCandidates({ kind: 'words', words: ['gloom'] })).toEqual(SAD);
  });

  it('새 곡이 아직 덜 모인 감정은 예전 곡에서 고른다 (곡 풀을 채우는 중)', () => {
    const files = sampleCandidates({ kind: 'words', words: ['anger'] });
    // 예전 곡은 화남·짜증·답답함으로 만든 곡이 함께 후보다 (지침 곡 stress-11은 아님)
    expect(files).toEqual(expect.arrayContaining(['stress-3', 'stress-4', 'stress-5', 'stress-9']));
    expect(files).not.toContain('stress-11');
    expect(files).not.toContain('stress-39');
  });

  it('심리테스트: 결과에 감정이 있으면 그 감정으로 같은 규칙을 따른다', () => {
    // 마음 배터리 c = 저전력 경고 20% (지침): 지침의 새 곡은 4곡뿐이라 예전 지침 곡 (지침 = stress-11)
    const files = sampleCandidates({ kind: 'test', testId: 'burnout-battery', resultId: 'c' });
    expect(files).toContain('stress-11');
    expect(files).not.toContain('calm-43');
  });

  it('심리테스트: 결과에 감정이 없으면 그 갈래에 속한 감정들의 새 곡을 합쳐서 본다', () => {
    // 스트레스 반응 유형 d = 속앓이 곱씹기형 (가라앉은 마음 = 슬픔)
    expect(sampleCandidates({ kind: 'test', testId: 'stress-type', resultId: 'd' })).toEqual(SAD);
    // b = 동굴 잠수형 (잔잔한 마음 = 평온 + 지침): 합치면 8곡
    expect(sampleCandidates({ kind: 'test', testId: 'stress-type', resultId: 'b' })).toEqual(['calm-27', 'calm-28', 'calm-29', 'calm-30', 'calm-43', 'calm-44', 'calm-45', 'calm-46']);
    // a = 폭주 기관차형 (복잡한 마음 = 불안 + 화남): 새 곡이 2곡뿐이라 그 갈래의 예전 곡
    const stress = sampleCandidates({ kind: 'test', testId: 'stress-type', resultId: 'a' });
    expect(stress).toContain('stress-1');
    expect(stress).not.toContain('stress-39');
  });
});

describe('스타일 카드로 만든 곡의 작업 번호와 이름', () => {
  const at = 1_800_000_000_000;

  it('새 곡을 담은 작업 번호도 받는다 (아직 나눠 주지 않는 감정의 곡도 목록에 있으면 받는다)', () => {
    expect(getSampleTask(`sample-sad-17-${at}`, at + SAMPLE_DELAY_MS)).toEqual({
      state: 'done',
      tracks: [{ id: `sample-sad-17-${at}-1`, audioUrl: '/samples/sad-17.mp3', duration: null, temporary: false }],
    });
    expect(isSampleTaskId(`sample-stress-39-${at}`)).toBe(true);
    expect(isSampleTaskId(`sample-sad-25-${at}`)).toBe(false);
  });

  it('곡 풀에서는 카드 이름과, 같은 카드로 만든 곡 중 몇 번째인지로 부른다. 감정은 파일 이름이 아니라 목록에 적힌 감정이다', () => {
    expect(poolSong('sad-17')).toEqual({ file: 'sad-17', url: '/samples/sad-17.mp3', title: '펠트 피아노 발라드 1', mood: 'sad' });
    expect(poolSong('sad-18')?.title).toBe('펠트 피아노 발라드 2');
    expect(poolSong('sad-23')?.title).toBe('느린 재즈 발라드 1');
    expect(poolSong('calm-43')).toMatchObject({ title: '나직한 펠트 피아노 1', mood: 'tired' });
  });
});
