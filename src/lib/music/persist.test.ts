import { storedBytes, storeSong, type SongBucket } from './persist';
import type { Track } from './types';

const suno: Track = { id: 'abc-123', audioUrl: 'https://cdn.suno.example/abc.mp3', duration: 120, temporary: true };

function fakeBucket(existing: string[] = [], uploadError: unknown = null) {
  const uploaded: string[] = [];
  const bucket: SongBucket = {
    exists: vi.fn(async (path: string) => ({ data: existing.includes(path) })),
    upload: vi.fn(async (path: string) => {
      uploaded.push(path);
      return { error: uploadError };
    }),
    getPublicUrl: (path: string) => ({ data: { publicUrl: `https://store.example/songs/${path}` } }),
    list: async () => ({ data: [], error: null }),
  };
  return { bucket, uploaded };
}

const okFetch = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));

describe('storeSong (완성된 Suno 곡을 우리 저장소로 옮기기)', () => {
  beforeEach(() => {
    okFetch.mockClear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('Suno 곡을 받아 정한 이름으로 올리고, 저장소 주소의 곡을 돌려준다', async () => {
    const { bucket, uploaded } = fakeBucket();
    const stored = await storeSong(suno, 'live-sad-abc-123', bucket, okFetch);
    expect(uploaded).toEqual(['live-sad-abc-123.mp3']);
    expect(stored).toEqual({ track: { id: 'abc-123', audioUrl: 'https://store.example/songs/live-sad-abc-123.mp3', duration: 120, temporary: false } });
  });

  it('이미 올린 곡은 다시 받지 않는다', async () => {
    const { bucket, uploaded } = fakeBucket(['live-sad-abc-123.mp3']);
    const stored = await storeSong(suno, 'live-sad-abc-123', bucket, okFetch);
    expect(okFetch).not.toHaveBeenCalled();
    expect(uploaded).toEqual([]);
    expect(stored).toMatchObject({ track: { audioUrl: 'https://store.example/songs/live-sad-abc-123.mp3', temporary: false } });
  });

  it('저장소가 없으면 옮기지 못한 까닭을 준다 (2주 뒤 사라질 Suno 주소는 돌려주지 않는다)', async () => {
    await expect(storeSong(suno, 'live-sad-abc-123', null, okFetch)).resolves.toEqual({ error: '저장소 설정이 없음' });
  });

  it('올리다 실패하면 저장소가 알려 준 까닭을 준다', async () => {
    const { bucket } = fakeBucket([], new Error('quota exceeded'));
    await expect(storeSong(suno, 'live-sad-abc-123', bucket, okFetch)).resolves.toEqual({ error: 'quota exceeded' });
  });

  it('Suno에서 곡 파일을 받지 못하면 올리지 않는다', async () => {
    const { bucket, uploaded } = fakeBucket();
    const gone = vi.fn(async () => new Response('not found', { status: 404 }));
    await expect(storeSong(suno, 'live-sad-abc-123', bucket, gone)).resolves.toEqual({ error: '곡 파일을 받지 못함 (404)' });
    expect(uploaded).toEqual([]);
  });

  it('폴더를 벗어나는 이름으로는 올리지 않는다', async () => {
    const { bucket, uploaded } = fakeBucket();
    await expect(storeSong(suno, 'live-sad-../../etc', bucket, okFetch)).resolves.toEqual({ error: '쓸 수 없는 파일 이름' });
    expect(okFetch).not.toHaveBeenCalled();
    expect(uploaded).toEqual([]);
  });
});

describe('storedBytes (저장소에 쌓인 노래 파일 크기)', () => {
  type Entry = { metadata: { size?: number } | null };
  /** 목록을 offset부터 한 번에 1000개까지 주는 저장소 */
  function listing(entries: Entry[], error: unknown = null) {
    const list = vi.fn(async (_prefix: string, { limit, offset }: { limit: number; offset: number }) =>
      error ? { data: null, error } : { data: entries.slice(offset, offset + Math.min(limit, 1000)), error: null },
    );
    return { ...fakeBucket().bucket, list };
  }

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('파일 크기를 모두 더한다: 한 번에 다 못 받으면 이어서 받는다', async () => {
    const entries = [...Array.from({ length: 1000 }, () => ({ metadata: { size: 3_000_000 } })), { metadata: { size: 1_500_000 } }];
    await expect(storedBytes(listing(entries))).resolves.toBe(3_001_500_000);
  });

  it('크기가 없는 항목(폴더)은 세지 않는다', async () => {
    await expect(storedBytes(listing([{ metadata: { size: 4_000_000 } }, { metadata: null }, { metadata: {} }]))).resolves.toBe(4_000_000);
  });

  it('목록을 읽지 못하거나 저장소 설정이 없으면 null', async () => {
    await expect(storedBytes(listing([], new Error('storage down')))).resolves.toBeNull();
    await expect(storedBytes(null)).resolves.toBeNull();
  });
});
