import { toRanking } from './songLikes';

describe('Music Top 10 순위 (toRanking)', () => {
  it('서버가 준 순서대로 곡 풀의 곡을 붙인다', () => {
    expect(toRanking([{ song: 'sad-3', likes: 4 }, { song: 'calm-1', likes: 2 }])).toEqual([
      { song: expect.objectContaining({ file: 'sad-3', title: '우울의 노래 1' }), likes: 4 },
      { song: expect.objectContaining({ file: 'calm-1' }), likes: 2 },
    ]);
  });

  it('곡 풀에 없는 곡은 빼고, 10곡에서 자르지 않는다 (11위부터는 화면의 다른 탭)', () => {
    const rows = [{ song: 'sad-99', likes: 9 }, ...Array.from({ length: 12 }, (_, i) => ({ song: `happy-${i + 1}`, likes: 5 }))];
    const ranking = toRanking(rows);
    expect(ranking).toHaveLength(12);
    expect(ranking[0].song.file).toBe('happy-1');
  });
});
