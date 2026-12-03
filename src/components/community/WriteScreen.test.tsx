import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { Toaster } from '@/components/ui/Toast';
import { createPost } from '@/lib/community';
import { NICKNAME_TAKEN } from '@/lib/nickname';
import { getBrowserStore } from '@/lib/storage/useApp';
import { shareOwnSong } from '@/lib/useSongLikes';
import { WriteScreen } from './WriteScreen';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/community/write',
}));
/** 닉네임 명단 서버 함수(rpc)만 쓰는 가짜 Supabase. taken = 다른 사람이 맡은 이름 */
const nicknames = vi.hoisted(() => ({ taken: [] as string[] }));
const rpc = vi.hoisted(() => vi.fn(async (_fn: string, args: { p_name: string }) => ({ data: !nicknames.taken.includes(args.p_name), error: null })));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => ({ rpc }) }));
vi.mock('@/lib/community', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/community')>()),
  createPost: vi.fn(async () => ({})),
}));
vi.mock('@/lib/useSongLikes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/useSongLikes')>()),
  shareOwnSong: vi.fn(async () => 'song-1'),
}));

const store = getBrowserStore();

async function post(content: string) {
  await userEvent.type(screen.getByLabelText('오늘의 이야기'), content);
  await userEvent.click(screen.getByRole('button', { name: '올리기' }));
}

describe('오늘의 질문 글쓰기: 이름', () => {
  beforeEach(() => {
    store.clearRecords();
    vi.mocked(createPost).mockClear();
  });

  it('바꾸기로 고친 이름은 이 글에만 쓰고, 내 정보의 이름은 그대로 둔다', async () => {
    store.setNickname('동현');
    render(<WriteScreen />);

    await userEvent.click(screen.getByRole('button', { name: '바꾸기' }));
    const name = screen.getByLabelText('커뮤니티에서 쓸 이름');
    await userEvent.clear(name);
    await userEvent.type(name, '익명');
    await post('오늘은 맑았어');

    await waitFor(() => expect(createPost).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ nickname: '익명' })));
    expect(store.getState().profile.nickname).toBe('동현');
  });

  it('아직 이름이 없으면 글에 쓴 이름을 내 이름으로 저장한다', async () => {
    render(<WriteScreen />);

    await userEvent.type(screen.getByLabelText('커뮤니티에서 쓸 이름'), '동글이');
    await post('안녕');

    await waitFor(() => expect(createPost).toHaveBeenCalled());
    expect(store.getState().profile.nickname).toBe('동글이');
  });
});

describe('오늘의 질문 글쓰기: 다른 사람이 쓰는 이름', () => {
  beforeEach(() => {
    store.clearRecords();
    store.setNickname('동현');
    nicknames.taken = ['동글이'];
    rpc.mockClear();
    vi.mocked(createPost).mockClear();
  });
  afterEach(() => {
    nicknames.taken = [];
  });

  async function postAs(name: string) {
    await userEvent.click(screen.getByRole('button', { name: '바꾸기' }));
    const input = screen.getByLabelText('커뮤니티에서 쓸 이름');
    await userEvent.clear(input);
    await userEvent.type(input, name);
    await post('오늘은 맑았어');
  }

  it('다른 사람이 쓰는 이름으로는 올리지 않고 알려 준다', async () => {
    render(
      <>
        <WriteScreen />
        <Toaster />
      </>,
    );
    await postAs('동글이');

    expect(await screen.findByText(NICKNAME_TAKEN)).toBeInTheDocument();
    expect(createPost).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '올리기' })).toBeEnabled();
  });

  it('올리는 이름은 이 글에만 쓰는 이름이라도 내 이름으로 맡아 둔다', async () => {
    render(<WriteScreen />);
    await postAs('익명');

    await waitFor(() => expect(createPost).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith('claim_nickname', expect.objectContaining({ p_name: '익명' }));
  });
});

describe('오늘의 질문 글쓰기: 올린 뒤', () => {
  beforeEach(() => {
    store.clearRecords();
    store.setNickname('동현');
  });

  // 떠난 화면은 숨겨졌다가 다시 열리므로(cacheComponents) 올린 글과 '올리는 중…'이 남으면 다음 글을 못 쓴다
  it('칸을 비우고 버튼을 되돌려 다음 글을 바로 쓸 수 있다', async () => {
    render(<WriteScreen />);
    await post('첫 번째 이야기');
    await waitFor(() => expect(screen.getByLabelText('오늘의 이야기')).toHaveValue(''));

    await post('두 번째 이야기');
    await waitFor(() => expect(createPost).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ content: '두 번째 이야기' })));
  });
});

describe('오늘의 질문 글쓰기: 배경음악', () => {
  beforeEach(() => {
    store.clearRecords();
    store.setNickname('동현');
    vi.mocked(createPost).mockClear();
    vi.mocked(shareOwnSong).mockClear();
    // 내 노래 하나: '우울'로 만들고 '새벽 산책'으로 이름을 바꿔 저장했다
    store.addPending({ taskId: 't1', title: '우울의 노래', source: { kind: 'words', words: ['gloom'] }, mode: 'sample' });
    store.completePending('t1', [{ id: 't1-1', audioUrl: '/samples/sad-3.mp3', duration: null, temporary: false }]);
    store.renameSong('t1-1', '새벽 산책');
    store.setSongSaved('t1-1', true);
  });

  async function postWithSong() {
    render(
      <AudioProvider>
        <WriteScreen />
      </AudioProvider>,
    );
    await userEvent.click(screen.getByRole('radio', { name: /새벽 산책/ }));
    await post('같이 들어요');
  }

  it('배경음악으로 붙인 내 노래를 Music Top 10에 올리고, 글에 그 노래 id를 담는다', async () => {
    await postWithSong();
    await waitFor(() =>
      expect(createPost).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ bgm: { title: '새벽 산책', url: '/samples/sad-3.mp3', songId: 'song-1' } }),
      ),
    );
    expect(shareOwnSong).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: 't1-1' }));
  });

  it('노래를 올리지 못해도 글은 배경음악과 함께 올린다 (그 노래에만 하트가 없다)', async () => {
    vi.mocked(shareOwnSong).mockRejectedValueOnce(new Error('노래를 올리지 못했어요.'));
    await postWithSong();
    await waitFor(() =>
      expect(createPost).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ bgm: { title: '새벽 산책', url: '/samples/sad-3.mp3', songId: null } }),
      ),
    );
  });
});
