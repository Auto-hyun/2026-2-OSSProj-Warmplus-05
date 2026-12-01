import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFreePost } from '@/lib/freeBoard';
import { getBrowserStore } from '@/lib/storage/useApp';
import { FreeWriteScreen } from './FreeWriteScreen';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/community/free/write',
}));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => ({}) }));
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
