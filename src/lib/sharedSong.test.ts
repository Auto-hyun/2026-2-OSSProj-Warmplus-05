import { canShareSong, readSharedSong, sharedSongUrl } from './sharedSong';
import type { Song } from './storage/types';

const song = (over: Partial<Song> = {}): Song => ({
  id: 's1',
  title: '폭주 기관차형의 노래',
  audioUrl: '/samples/stress-3.mp3',
  duration: null,
  temporary: false,
  mode: 'sample',
  source: { kind: 'test', testId: 'stress-type', resultId: 'a' },
  createdAt: '2026-12-06T00:00:00.000Z',
  saved: true,
  ...over,
});

describe('테스트 결과로 만든 노래를 링크로 보내기', () => {
  const liveUrl = 'https://abc.supabase.co/storage/v1/object/public/songs/live-anxious-3f2a-77b1.mp3';

  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co'));
  afterEach(() => vi.unstubAllEnvs());

  it('곡 풀 노래는 파일 이름을 실어 보내고, 받은 쪽은 곡 풀 주소로 듣는다', () => {
    const url = sharedSongUrl('https://app.example', song({ title: '내 노래' }))!;
    const params = new URL(url).searchParams;
    expect(Object.fromEntries(params)).toEqual({ t: 'stress-type', r: 'a', a: 'stress-3', n: '내 노래' });
    expect(readSharedSong(params)).toMatchObject({ audioUrl: '/samples/stress-3.mp3', title: '내 노래' });
  });

  it('실시간으로 만든 노래는 곡 이름(live-…)을 실어 보내고, 받은 쪽은 저장소 주소로 듣는다', () => {
    const live = song({ mode: 'suno', audioUrl: liveUrl });
    expect(canShareSong(live)).toBe(true);
    const params = new URL(sharedSongUrl('https://app.example', live)!).searchParams;
    expect(params.get('a')).toBe('live-anxious-3f2a-77b1');
    expect(readSharedSong(params)).toMatchObject({ audioUrl: liveUrl, title: '폭주 기관차형의 노래' });
  });

  it('감정 단어로 만든 노래와 우리 곡이 아닌 노래는 링크로 보내지 않는다', () => {
    expect(canShareSong(song({ source: { kind: 'words', words: ['stress'] } }))).toBe(false);
    expect(canShareSong(song({ audioUrl: 'https://example.com/song.mp3' }))).toBe(false);
    expect(sharedSongUrl('https://app.example', song({ audioUrl: 'https://example.com/song.mp3' }))).toBeNull();
  });

  it('실시간 곡 이름 모양이 아닌 live-… 값은 읽지 않는다', () => {
    expect(readSharedSong(new URLSearchParams({ t: 'stress-type', r: 'a', a: 'live-nope-3f2a' }))).toBeNull();
  });
});
