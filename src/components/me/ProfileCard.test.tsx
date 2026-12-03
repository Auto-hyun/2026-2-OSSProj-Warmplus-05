import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from '@/components/ui/Toast';
import { NICKNAME_TAKEN } from '@/lib/nickname';
import { getBrowserStore } from '@/lib/storage/useApp';
import { ProfileCard } from './ProfileCard';

const supabase = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => supabase.current }));

/** 닉네임 명단 서버 함수만 있는 가짜 Supabase: taken = 다른 사람이 맡은 이름 */
function fakeSupabase(taken: string[]) {
  supabase.current = { rpc: vi.fn(async (_fn: string, args: { p_name: string }) => ({ data: !taken.includes(args.p_name), error: null })) };
}

const store = getBrowserStore();

async function rename(next: string) {
  await userEvent.click(screen.getByRole('button', { name: '내 정보 고치기' }));
  await userEvent.click(screen.getByRole('button', { name: '이름 바꾸기' }));
  const input = screen.getByRole('textbox', { name: '커뮤니티에서 쓸 이름' });
  await userEvent.clear(input);
  await userEvent.type(input, next);
  await userEvent.click(screen.getByRole('button', { name: '저장' }));
}

describe('내 정보: 이름 바꾸기', () => {
  beforeEach(() => {
    localStorage.clear();
    store.clearRecords();
    store.setNickname('동현');
  });

  it('다른 사람이 쓰는 이름으로는 바꾸지 않고 알려 준다', async () => {
    fakeSupabase(['동글이']);
    render(
      <>
        <ProfileCard />
        <Toaster />
      </>,
    );

    await rename('동글이');

    expect(await screen.findByText(NICKNAME_TAKEN)).toBeInTheDocument();
    expect(store.getState().profile.nickname).toBe('동현');
    expect(screen.getByRole('textbox', { name: '커뮤니티에서 쓸 이름' })).toHaveValue('동글이');
  });

  it('아무도 안 쓰는 이름이면 바꾼다', async () => {
    fakeSupabase(['동글이']);
    render(<ProfileCard />);

    await rename('몽글이');

    await waitFor(() => expect(store.getState().profile.nickname).toBe('몽글이'));
    expect(screen.queryByRole('textbox', { name: '커뮤니티에서 쓸 이름' })).not.toBeInTheDocument();
  });
});
