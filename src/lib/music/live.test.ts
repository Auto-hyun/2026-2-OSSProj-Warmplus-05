import { createLiveTask, LIVE_TIMEOUT_MS, liveSongAt, liveSongKey, liveSongOf, parseLiveTask } from './live';

describe('실시간 작곡 작업 번호', () => {
  it('맡긴 시각, 감정, Suno 작업 번호를 담는다', () => {
    expect(createLiveTask('5c79ab_x-1', 'sad', 1800000000000)).toBe('live-1800000000000-sad-5c79ab_x-1');
  });

  it('작업 번호에서 맡긴 시각, 감정, Suno 작업 번호를 다시 읽는다', () => {
    expect(parseLiveTask('live-1800000000000-anxious-5c79ab_x-1')).toEqual({ startedAt: 1800000000000, mood: 'anxious', providerId: '5c79ab_x-1' });
  });

  it('모르는 감정, 13자리가 아닌 시각, 쓸 수 없는 글자가 있으면 읽지 않는다', () => {
    for (const id of [
      'live-1800000000000-happy-abc',
      'live-18000000-sad-abc',
      'live-1800000000000-sad-a/b',
      'live-1800000000000-sad-',
      'sample-sad-1-1800000000000',
      'abc',
    ]) {
      expect(parseLiveTask(id), id).toBeNull();
    }
  });

  it('5분까지 기다린다', () => {
    expect(LIVE_TIMEOUT_MS).toBe(300_000);
  });
});

describe('실시간으로 만든 곡의 이름 (저장소 파일 이름이자 좋아요·순위에서 곡을 가리키는 값)', () => {
  const url = 'https://abc.supabase.co/storage/v1/object/public/songs/live-sad-3f2a-77b1.mp3';

  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co/'));
  afterEach(() => vi.unstubAllEnvs());

  it('감정과 Suno 곡 id로 만든다', () => {
    expect(liveSongKey('sad', '3f2a-77b1')).toBe('live-sad-3f2a-77b1');
  });

  it('곡 이름에서 감정과 주소를 안다', () => {
    expect(liveSongOf('live-sad-3f2a-77b1')).toEqual({ file: 'live-sad-3f2a-77b1', url, mood: 'sad' });
  });

  it('곡 주소에서 곡 이름과 감정을 안다', () => {
    expect(liveSongAt(url)).toEqual({ file: 'live-sad-3f2a-77b1', url, mood: 'sad' });
  });

  it('우리 저장소가 아닌 주소, 다른 폴더, 모르는 감정은 실시간 곡이 아니다', () => {
    for (const other of [
      'https://evil.example/storage/v1/object/public/songs/live-sad-3f2a-77b1.mp3',
      'https://abc.supabase.co/storage/v1/object/public/songs/suno/3f2a-77b1.mp3',
      'https://abc.supabase.co/storage/v1/object/public/songs/live-happy-3f2a-77b1.mp3',
      'https://abc.supabase.co/storage/v1/object/public/other/live-sad-3f2a-77b1.mp3',
      '/samples/sad-1.mp3',
    ]) {
      expect(liveSongAt(other), other).toBeUndefined();
    }
    expect(liveSongOf('sad-1')).toBeUndefined();
    expect(liveSongOf('live-sad-a/b')).toBeUndefined();
  });

  it('저장소 주소 설정이 없으면 실시간 곡을 알아보지 못한다', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    expect(liveSongAt(url)).toBeUndefined();
    expect(liveSongOf('live-sad-3f2a-77b1')).toBeUndefined();
  });
});
