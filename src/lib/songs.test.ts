import { originalTitle, ownSongRef, sharedSongRef } from './songs';
import type { Song } from './storage/types';

// 샘플 곡 id는 '작업 id-곡 번호' (lib/music/sample.ts)
const song = (over: Partial<Song> = {}): Song => ({
  id: 'sample-sad-3.sad-7-1733212345678-1',
  title: '우울과 외로움의 노래',
  audioUrl: '/samples/sad-3.mp3',
  duration: null,
  temporary: false,
  mode: 'sample',
  source: { kind: 'words', words: ['gloom', 'lonely'] },
  createdAt: '2026-12-03T00:00:00.000Z',
  saved: true,
  ...over,
});

describe('작곡 때 이름 (originalTitle)', () => {
  it('고른 감정 단어로 지은 이름이고, 이름을 바꿔도 그대로다', () => {
    expect(originalTitle(song())).toBe('우울과 외로움의 노래');
    expect(originalTitle(song({ title: '내 힐링곡' }))).toBe('우울과 외로움의 노래');
  });

  it('한 번에 나온 두 번째 곡은 #2를 붙인다', () => {
    expect(originalTitle(song({ id: 'sample-sad-3.sad-7-1733212345678-2', title: '이름 바꿈' }))).toBe('우울과 외로움의 노래 #2');
  });

  it('테스트 유형으로 만든 노래는 유형 이름의 노래', () => {
    expect(originalTitle(song({ source: { kind: 'test', testId: 'stress-type', resultId: 'a' } }))).toBe('폭주 기관차형의 노래');
  });

  it('지금은 모르는 재료로 만든 노래는 저장된 이름을 쓴다', () => {
    expect(originalTitle(song({ source: { kind: 'words', words: ['no-such-word'] }, title: '옛 노래' }))).toBe('옛 노래');
  });
});

describe('하트를 누를 노래 (SongRef)', () => {
  it('내 노래는 곡 풀 노래일 때만, 작곡 때 이름을 들고 간다', () => {
    expect(ownSongRef(song({ title: '내 힐링곡' }))).toEqual({ file: 'sad-3', own: '우울과 외로움의 노래' });
    expect(ownSongRef(song({ audioUrl: 'https://example.com/song.mp3' }))).toBeUndefined();
  });

  it('실시간으로 만들어 저장소에 옮겨 둔 노래도 하트를 누를 수 있다 (곡 이름 live-…로 가리킨다)', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    const live = song({ id: '3f2a-77b1', mode: 'suno', title: '내 힐링곡', audioUrl: 'https://abc.supabase.co/storage/v1/object/public/songs/live-sad-3f2a-77b1.mp3' });
    expect(ownSongRef(live)).toEqual({ file: 'live-sad-3f2a-77b1', own: '우울과 외로움의 노래' });
    expect(sharedSongRef('song-1', live.audioUrl)).toEqual({ id: 'song-1', file: 'live-sad-3f2a-77b1' });
    vi.unstubAllEnvs();
  });

  it('글·편지의 노래는 올린 노래 id가 있고 곡 풀 노래일 때만', () => {
    expect(sharedSongRef('song-1', '/samples/calm-2.mp3')).toEqual({ id: 'song-1', file: 'calm-2' });
    expect(sharedSongRef(null, '/samples/calm-2.mp3')).toBeUndefined();
    expect(sharedSongRef('song-1', 'https://example.com/song.mp3')).toBeUndefined();
  });
});
