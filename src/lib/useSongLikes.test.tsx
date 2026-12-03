import { act, renderHook, waitFor } from '@testing-library/react';

type Session = { user: { id: string; is_anonymous?: boolean } } | null;

/** 인증 알림을 시험에서 직접 보낼 수 있는 가짜 Supabase */
const auth = vi.hoisted(() => ({ session: null as Session, notify: null as null | ((event: string, session: Session) => void) }));
const supabase = vi.hoisted(() => ({
  auth: {
    getSession: async () => ({ data: { session: auth.session } }),
    onAuthStateChange: (callback: (event: string, session: Session) => void) => {
      auth.notify = callback;
      return { data: { subscription: { unsubscribe: () => {} } } };
    },
  },
}));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => supabase }));
vi.mock('@/lib/songLikes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/songLikes')>()),
  listMyLikes: vi.fn(async () => new Set()),
  listMySharedSongs: vi.fn(async () => new Map()),
  adoptGuestSongs: vi.fn(async () => 0),
  likeSong: vi.fn(async () => {}),
  unlikeSong: vi.fn(async () => {}),
  shareSong: vi.fn(async () => 'song-1'),
}));

const OWN = { file: 'calm-5', own: '평온의 노래' };

/** 좋아요 기억은 모듈 하나에 한 번만 생겨서, 시험마다 새로 불러온다 */
async function setup(session: Session, mine: Map<string, string> = new Map()) {
  vi.resetModules();
  auth.session = session;
  const lib = await import('@/lib/songLikes');
  vi.mocked(lib.listMySharedSongs).mockResolvedValue(mine);
  (await import('@/lib/storage/useApp')).getBrowserStore().setNickname('동글이');
  const { useSongLikes } = await import('@/lib/useSongLikes');
  const hook = renderHook(() => useSongLikes());
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  return { lib, result: hook.result };
}

/** 서버 답을 기다리게 하는 올리기 (그사이에 일어나는 일을 시험한다) */
function holdShare(lib: typeof import('@/lib/songLikes')) {
  let answer!: (id: string) => void;
  vi.mocked(lib.shareSong).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
  return (id: string) => answer(id);
}

describe('좋아요 기억 (useSongLikes)', () => {
  it('이미 올린 내 노래도 이번에 처음 누를 때 한 번은 다시 올려 작곡 때 이름으로 맞추고, 그다음부터는 바로 누른다', async () => {
    const { lib, result } = await setup({ user: { id: 'guest-1', is_anonymous: true } }, new Map([['calm-5', 'song-old']]));
    vi.mocked(lib.shareSong).mockResolvedValue('song-old');

    await act(() => result.current.toggle(OWN));
    expect(lib.shareSong).toHaveBeenCalledTimes(1);
    expect(lib.shareSong).toHaveBeenCalledWith(supabase, 'calm-5', '평온의 노래', '동글이', expect.any(String));
    expect(lib.likeSong).toHaveBeenCalledWith(supabase, 'song-old');
    expect(result.current.liked(OWN)).toBe(true);

    await act(() => result.current.toggle(OWN));
    expect(lib.shareSong).toHaveBeenCalledTimes(1);
    expect(lib.unlikeSong).toHaveBeenCalledWith(supabase, 'song-old');
  });

  it('올리는 사이 다른 계정으로 바뀌면 이전 계정의 노래에 하트를 누르지 않고, 내 노래로 기억하지도 않는다', async () => {
    const { lib, result } = await setup({ user: { id: 'member-a' } });
    const answer = holdShare(lib);

    const pending = result.current.toggle(OWN);
    const failed = expect(pending).rejects.toThrow('노래를 올리지 못했어요.');
    // 다른 탭에서 로그아웃했다
    act(() => auth.notify!('SIGNED_OUT', null));
    answer('song-of-a');
    await failed;
    expect(lib.likeSong).not.toHaveBeenCalled();
    expect(result.current.liked({ id: 'song-of-a', file: 'calm-5' })).toBe(false);
  });

  it('게스트가 처음 누를 때 익명 계정이 새로 생겨도(계정 없음 → 새 계정) 같은 사람이라 이어서 누른다', async () => {
    const { lib, result } = await setup(null);
    const answer = holdShare(lib);

    const pending = result.current.toggle(OWN);
    act(() => auth.notify!('SIGNED_IN', { user: { id: 'guest-new', is_anonymous: true } }));
    answer('song-new');
    await act(() => pending);
    expect(lib.likeSong).toHaveBeenCalledWith(supabase, 'song-new');
  });
});
