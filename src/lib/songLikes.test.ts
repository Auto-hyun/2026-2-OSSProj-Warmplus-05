import { toRanking } from './songLikes';

const row = (file: string, over: Partial<{ id: string; title: string; maker: string | null; likes: number; mine: boolean }> = {}) => ({
  id: `id-${file}`,
  file,
  title: '우울과 외로움의 노래',
  maker: '달빛토끼',
  likes: 1,
  mine: false,
  ...over,
});

describe('Music Top 10 순위 (toRanking)', () => {
  it('서버가 준 순서대로 작곡 때 제목·작곡가와 곡 풀의 곡을 붙인다', () => {
    expect(toRanking([row('sad-3', { likes: 4, mine: true }), row('calm-1', { title: '평온의 노래 #2', maker: null, likes: 2 })])).toEqual([
      { id: 'id-sad-3', song: expect.objectContaining({ file: 'sad-3' }), title: '우울과 외로움의 노래', maker: '달빛토끼', likes: 4, mine: true },
      { id: 'id-calm-1', song: expect.objectContaining({ file: 'calm-1' }), title: '평온의 노래 #2', maker: null, likes: 2, mine: false },
    ]);
  });

  it('실시간으로 만든 곡도 순위에 든다: 저장소 주소와 곡 이름에 담긴 감정을 붙인다', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    expect(toRanking([row('live-angry-3f2a-77b1', { likes: 3 })])).toEqual([
      {
        id: 'id-live-angry-3f2a-77b1',
        song: { file: 'live-angry-3f2a-77b1', url: 'https://abc.supabase.co/storage/v1/object/public/songs/live-angry-3f2a-77b1.mp3', mood: 'angry' },
        title: '우울과 외로움의 노래',
        maker: '달빛토끼',
        likes: 3,
        mine: false,
      },
    ]);
    vi.unstubAllEnvs();
  });

  it('곡 풀에 없는 곡은 빼고, 몇 곡을 보여 줄지는 화면에 맡긴다', () => {
    const rows = [row('sad-99', { likes: 9 }), ...Array.from({ length: 12 }, (_, i) => row(`happy-${i + 1}`, { likes: 5 }))];
    const ranking = toRanking(rows);
    expect(ranking).toHaveLength(12);
    expect(ranking[0].song.file).toBe('happy-1');
  });
});
