import { SAMPLE_SONGS } from '@/data/samples';
import { STYLED_SONGS } from '@/data/styledSamples';
import { isOurSongUrl, knownSong, knownSongAt, poolSong, poolSongAt } from './pool';
import { WORD_POOLS } from './sample';

/** supabase/migrations/20261202000000_top10_letters.sql의 song 칸 규칙 */
const DB_SONG = /^(sad|stress|happy|calm|unease)-[1-9][0-9]?$/;

const FILES = [...SAMPLE_SONGS.map((s) => s.file), ...STYLED_SONGS.map((s) => s.file), ...WORD_POOLS.flatMap((p) => p.files)];

describe('곡 풀 (Music Top 10과 편지에 보이는 곡)', () => {
  it('만든 감정 단어와, 같은 단어로 만든 곡 중 몇 번째인지로 이름을 붙인다', () => {
    expect(poolSong('sad-3')).toEqual({ file: 'sad-3', url: '/samples/sad-3.mp3', title: '우울의 노래 1', mood: 'sad' });
    expect(poolSong('sad-4')?.title).toBe('우울의 노래 2');
    expect(poolSong('sad-15')?.title).toBe('우울의 노래 3');
  });

  it('단어 조합 전용 곡은 그 단어들로 이름을 붙이고, 가장 많은 감정으로 묶는다', () => {
    expect(poolSong('unease-2')).toMatchObject({ title: '불안, 스트레스, 답답함의 노래 2', mood: 'anxious' });
  });

  it('모든 곡에 이름이 있고 서로 겹치지 않는다', () => {
    const titles = FILES.map((file) => poolSong(file)?.title);
    expect(titles.every(Boolean)).toBe(true);
    expect(new Set(titles).size).toBe(FILES.length);
  });

  it('파일 이름은 서버(좋아요·편지)가 받는 모양이다', () => {
    for (const file of FILES) expect(file).toMatch(DB_SONG);
  });

  it('곡 주소로 곡 풀의 곡을 찾는다', () => {
    expect(poolSongAt('/samples/calm-2.mp3')?.file).toBe('calm-2');
    expect(poolSongAt('https://example.com/samples/calm-2.mp3')).toBeUndefined();
    expect(poolSongAt('/samples/calm-99.mp3')).toBeUndefined();
    expect(poolSong('calm-99')).toBeUndefined();
  });
});

describe('글 배경음악으로 재생해도 되는 주소 (isOurSongUrl)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('곡 풀 노래와 이 서비스 저장소에 옮긴 노래만 재생한다 (누가 다른 사이트 주소를 넣어도 틀지 않는다)', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    expect(isOurSongUrl('/samples/sad-3.mp3')).toBe(true);
    expect(isOurSongUrl('https://abc.supabase.co/storage/v1/object/public/songs/t1-1.mp3')).toBe(true);
    expect(isOurSongUrl('https://attacker.example/x.mp3')).toBe(false);
    expect(isOurSongUrl('https://abc.supabase.co.attacker.example/storage/v1/object/public/songs/x.mp3')).toBe(false);
    expect(isOurSongUrl('/samples/calm-99.mp3')).toBe(false);
  });
});

describe('좋아요·순위·글·편지에서 가리키는 곡 (knownSong): 곡 풀 노래와 실시간으로 만든 곡', () => {
  const liveUrl = 'https://abc.supabase.co/storage/v1/object/public/songs/live-flutter-3f2a-77b1.mp3';

  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co'));
  afterEach(() => vi.unstubAllEnvs());

  it('곡 풀 노래는 파일 이름과 주소로 찾는다', () => {
    expect(knownSong('sad-3')).toMatchObject({ file: 'sad-3', url: '/samples/sad-3.mp3', mood: 'sad' });
    expect(knownSongAt('/samples/sad-3.mp3')).toMatchObject({ file: 'sad-3', url: '/samples/sad-3.mp3', mood: 'sad' });
  });

  it('실시간으로 만든 곡은 곡 이름과 저장소 주소로 찾고, 감정은 곡 이름에서 안다', () => {
    expect(knownSong('live-flutter-3f2a-77b1')).toEqual({ file: 'live-flutter-3f2a-77b1', url: liveUrl, mood: 'flutter' });
    expect(knownSongAt(liveUrl)).toEqual({ file: 'live-flutter-3f2a-77b1', url: liveUrl, mood: 'flutter' });
  });

  it('곡 풀에 없는 파일, 다른 사이트 주소, 저장소의 다른 파일은 모른다', () => {
    expect(knownSong('sad-99')).toBeUndefined();
    expect(knownSongAt('https://example.com/song.mp3')).toBeUndefined();
    expect(knownSongAt('https://abc.supabase.co/storage/v1/object/public/songs/suno/abc.mp3')).toBeUndefined();
  });
});
