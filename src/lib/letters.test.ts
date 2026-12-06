import { isLetterId, LETTER_CONTENT_MAX, LETTER_NAME_MAX, readLetter, validateLetter } from './letters';

const ok = { to: '민지', from: '동현', content: '요즘 이 노래를 자주 들어', song: { title: '비 오는 밤', url: '/samples/sad-3.mp3', songId: null } };

describe('validateLetter', () => {
  it('받는 사람·내용·보내는 사람이 있으면 통과 (노래는 없어도 된다)', () => {
    expect(validateLetter(ok)).toBeNull();
    expect(validateLetter({ ...ok, song: null })).toBeNull();
  });

  it('빈 칸이나 너무 긴 글은 이유를 알려 준다', () => {
    expect(validateLetter({ ...ok, to: ' ' })).toBe('받는 사람을 적어 주세요.');
    expect(validateLetter({ ...ok, to: '가'.repeat(LETTER_NAME_MAX + 1) })).toMatch('받는 사람은');
    expect(validateLetter({ ...ok, content: '\n' })).toBe('내용을 적어 주세요.');
    expect(validateLetter({ ...ok, content: '가'.repeat(LETTER_CONTENT_MAX + 1) })).toMatch('내용은');
    expect(validateLetter({ ...ok, from: '' })).toBe('보내는 사람을 적어 주세요.');
  });

  it('실시간으로 만들어 저장소에 옮겨 둔 노래도 담는다', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    const song = { title: '내 노래', url: 'https://abc.supabase.co/storage/v1/object/public/songs/live-sad-3f2a-77b1.mp3', songId: null };
    expect(validateLetter({ ...ok, song })).toBeNull();
    vi.unstubAllEnvs();
  });

  it('곡 풀 밖의 노래는 담지 않는다', () => {
    expect(validateLetter({ ...ok, song: { title: '외부 곡', url: 'https://example.com/a.mp3', songId: null } })).toBe('이 노래는 편지에 담을 수 없어요.');
  });
});

describe('readLetter', () => {
  it('편지 주소 모양이 아니면 서버에 묻지 않고 없는 편지로 본다', async () => {
    const rpc = vi.fn();
    expect(isLetterId('abc')).toBe(false);
    expect(await readLetter({ rpc } as never, 'abc')).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('받은 편지의 노래는 곡 풀 주소로 바꾸고, Music Top 10에 올린 노래 id를 같이 준다', async () => {
    const id = '3f2a6c1e-8b4d-4e2a-9c7f-1a2b3c4d5e6f';
    const row = { id, to_name: '민지', from_name: '동현', content: '안녕', song: 'sad-3', song_title: '비 오는 밤', song_id: 'song-1', created_at: '2026-12-02T01:00:00Z', mine: false };
    const rpc = vi.fn(async () => ({ data: [row], error: null }));
    expect(await readLetter({ rpc } as never, id)).toEqual({
      id,
      to: '민지',
      from: '동현',
      content: '안녕',
      song: { title: '비 오는 밤', url: '/samples/sad-3.mp3', songId: 'song-1' },
      createdAt: '2026-12-02T01:00:00Z',
      mine: false,
    });
    expect(rpc).toHaveBeenCalledWith('read_letter', { letter_id: id });
  });

  it('받은 편지의 실시간 곡은 저장소 주소로 바꾼다', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    const id = '3f2a6c1e-8b4d-4e2a-9c7f-1a2b3c4d5e6f';
    const row = { id, to_name: '민지', from_name: '동현', content: '안녕', song: 'live-sad-3f2a-77b1', song_title: '내 노래', song_id: 'song-1', created_at: '2026-12-06T01:00:00Z', mine: true };
    const rpc = vi.fn(async () => ({ data: [row], error: null }));
    expect((await readLetter({ rpc } as never, id))?.song).toEqual({
      title: '내 노래',
      url: 'https://abc.supabase.co/storage/v1/object/public/songs/live-sad-3f2a-77b1.mp3',
      songId: 'song-1',
    });
    vi.unstubAllEnvs();
  });
});
