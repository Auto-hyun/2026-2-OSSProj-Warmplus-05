import { SONG_TITLE_IDEAS } from '@/data/songTitles';
import { SONG_TITLE_MAX } from '@/lib/storage/store';
import { recommendSongTitle, songTitleIdeas } from './titles';

const sad = { kind: 'words' as const, words: ['sadness', 'longing'] };

describe('노래 이름 추천받기', () => {
  it('감정 단어로 만든 노래는 처음 고른 단어로 지은 이름과 그 감정 갈래의 이름을 추천한다', () => {
    const ideas = songTitleIdeas(sad);
    expect(ideas).toContain('슬픔 한 스푼');
    expect(ideas).toEqual(expect.arrayContaining([...SONG_TITLE_IDEAS.sad]));
    expect(ideas).not.toContain(SONG_TITLE_IDEAS.happy[0]);
  });

  it('심리테스트로 만든 노래는 결과 유형의 감정 갈래 이름을 추천한다', () => {
    expect(songTitleIdeas({ kind: 'test', testId: 'stress-type', resultId: 'a' })).toEqual([...SONG_TITLE_IDEAS.stress]);
  });

  it('지금 이름과 이미 추천한 이름은 빼고, 다 추천했으면 지금 이름만 빼고 다시 고른다', () => {
    const ideas = songTitleIdeas(sad);
    const shown: string[] = [];
    for (let i = 0; i < ideas.length; i++) shown.push(recommendSongTitle(sad, ['슬픔과 그리움의 노래', ...shown]));
    expect(new Set(shown).size).toBe(ideas.length);

    for (let i = 0; i < 30; i++) expect(recommendSongTitle(sad, [ideas[0], ...ideas])).not.toBe(ideas[0]);
  });

  it('추천하는 이름은 모두 노래 이름 규칙(1~30자) 안이다', () => {
    for (const ideas of Object.values(SONG_TITLE_IDEAS)) {
      for (const title of ideas) expect(Array.from(title).length).toBeLessThanOrEqual(SONG_TITLE_MAX);
    }
  });
});
