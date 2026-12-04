import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { Toaster } from '@/components/ui/Toast';
import { createFreePost } from '@/lib/freeBoard';
import { NICKNAME_TAKEN } from '@/lib/nickname';
import { getBrowserStore } from '@/lib/storage/useApp';
import { FreeWriteScreen } from './FreeWriteScreen';

let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  useSearchParams: () => search,
  usePathname: () => '/community/free/write',
}));
/** 닉네임 명단 서버 함수(rpc)만 쓰는 가짜 Supabase. taken = 다른 사람이 맡은 이름 */
const nicknames = vi.hoisted(() => ({ taken: [] as string[] }));
const rpc = vi.hoisted(() => vi.fn(async (_fn: string, args: { p_name: string }) => ({ data: !nicknames.taken.includes(args.p_name), error: null })));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => ({ rpc }) }));
vi.mock('@/lib/freeBoard', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/freeBoard')>()),
  createFreePost: vi.fn(async () => ({})),
}));

const store = getBrowserStore();

async function post() {
  await userEvent.type(screen.getByLabelText('제목'), '오늘');
  await userEvent.type(screen.getByLabelText('내용'), '맑았어');
  await userEvent.click(screen.getByRole('button', { name: '올리기' }));
}

describe('자유게시판 글쓰기: 이름', () => {
  beforeEach(() => {
    store.clearRecords();
    vi.mocked(createFreePost).mockClear();
  });

  it('바꾸기로 고친 이름은 이 글에만 쓰고, 내 정보의 이름은 그대로 둔다', async () => {
    store.setNickname('동현');
    render(<FreeWriteScreen />);

    await userEvent.click(screen.getByRole('button', { name: '바꾸기' }));
    const name = screen.getByLabelText('커뮤니티에서 쓸 이름');
    await userEvent.clear(name);
    await userEvent.type(name, '익명');
    await post();

    await waitFor(() => expect(createFreePost).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ nickname: '익명' })));
    expect(store.getState().profile.nickname).toBe('동현');
  });

  it('아직 이름이 없으면 글에 쓴 이름을 내 이름으로 저장한다', async () => {
    render(<FreeWriteScreen />);

    await userEvent.type(screen.getByLabelText('커뮤니티에서 쓸 이름'), '동글이');
    await post();

    await waitFor(() => expect(createFreePost).toHaveBeenCalled());
    expect(store.getState().profile.nickname).toBe('동글이');
  });
});

describe('자유게시판 글쓰기: 다른 사람이 쓰는 이름', () => {
  beforeEach(() => {
    store.clearRecords();
    store.setNickname('동현');
    search = new URLSearchParams();
    nicknames.taken = ['동글이'];
    rpc.mockClear();
    vi.mocked(createFreePost).mockClear();
  });
  afterEach(() => {
    nicknames.taken = [];
  });

  async function postAs(name: string) {
    await userEvent.click(screen.getByRole('button', { name: '바꾸기' }));
    const input = screen.getByLabelText('커뮤니티에서 쓸 이름');
    await userEvent.clear(input);
    await userEvent.type(input, name);
    await post();
  }

  it('다른 사람이 쓰는 이름으로는 올리지 않고 알려 준다', async () => {
    render(
      <>
        <FreeWriteScreen />
        <Toaster />
      </>,
    );
    await postAs('동글이');

    expect(await screen.findByText(NICKNAME_TAKEN)).toBeInTheDocument();
    expect(createFreePost).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '올리기' })).toBeEnabled();
  });

  it('올리는 이름은 이 글에만 쓰는 이름이라도 내 이름으로 맡아 둔다', async () => {
    render(<FreeWriteScreen />);
    await postAs('익명');

    await waitFor(() => expect(createFreePost).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith('claim_nickname', expect.objectContaining({ p_name: '익명' }));
  });
});

// 떠난 화면은 지워지지 않고 숨겨졌다가 다시 열린다(cacheComponents)
describe('자유게시판 글쓰기: 다시 열릴 때', () => {
  beforeEach(() => {
    store.clearRecords();
    store.setNickname('동현');
    search = new URLSearchParams();
    vi.mocked(createFreePost).mockClear();
  });

  it('올린 뒤엔 칸을 비우고 버튼을 되돌린다', async () => {
    render(<FreeWriteScreen />);
    await post();
    await waitFor(() => expect(screen.getByLabelText('내용')).toHaveValue(''));
    expect(screen.getByLabelText('제목')).toHaveValue('');

    await post();
    await waitFor(() => expect(createFreePost).toHaveBeenCalledTimes(2));
  });

  it('다른 노래(?song=)를 들고 다시 들어오면 그 노래를 같이 들을 노래로 고른다', () => {
    const track = (id: string) => ({ id, audioUrl: `/samples/${id}.mp3`, duration: null, temporary: false });
    store.addPending({ taskId: 't1', title: '행복의 노래', source: { kind: 'words', words: ['happy'] }, mode: 'sample' });
    store.completePending('t1', [track('a')]);
    store.setSongSaved('a', true);
    store.addPending({ taskId: 't2', title: '슬픔의 노래', source: { kind: 'words', words: ['sadness'] }, mode: 'sample' });
    store.completePending('t2', [track('b')]);

    search = new URLSearchParams('song=a');
    const { rerender } = render(
      <AudioProvider>
        <FreeWriteScreen />
      </AudioProvider>,
    );
    expect(screen.getByRole('radio', { name: /^행복의 노래감정/ })).toHaveAttribute('aria-checked', 'true');

    search = new URLSearchParams('song=b');
    rerender(
      <AudioProvider>
        <FreeWriteScreen />
      </AudioProvider>,
    );
    expect(screen.getByRole('radio', { name: /^슬픔의 노래감정/ })).toHaveAttribute('aria-checked', 'true');
  });
});
