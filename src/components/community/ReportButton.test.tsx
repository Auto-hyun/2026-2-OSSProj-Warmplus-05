import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from '@/components/ui/Toast';
import { ReportButton } from './ReportButton';

/** 신고에 필요한 것만 있는 가짜 Supabase: 지금 계정(me)과 서버 함수(rpc) */
const fake = vi.hoisted(() => {
  const rpc = vi.fn<(fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>>(async () => ({ data: 'reported', error: null }));
  const client = {
    rpc,
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'me' } } } }),
      signInAnonymously: async () => ({ data: { user: { id: 'me' } }, error: null }),
    },
  };
  return { rpc, client };
});
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => fake.client }));

beforeEach(() => fake.rpc.mockClear());

async function openSheet() {
  await userEvent.click(await screen.findByRole('button', { name: '신고하기' }));
  return screen.getByRole('dialog', { name: '글 신고하기' });
}

describe('글 신고', () => {
  it('남의 글에만 신고 버튼이 있다', async () => {
    render(
      <>
        <ReportButton board="posts" postId="mine" ownerId="me" />
        <ReportButton board="posts" postId="theirs" ownerId="someone" />
      </>,
    );
    expect(await screen.findAllByRole('button', { name: '신고하기' })).toHaveLength(1);
  });

  it('이유를 골라야 보낼 수 있고, 적은 내용은 앞뒤 공백을 빼고 보낸다', async () => {
    render(
      <>
        <ReportButton board="free_posts" postId="p1" ownerId="someone" />
        <Toaster />
      </>,
    );
    const sheet = await openSheet();
    const send = within(sheet).getByRole('button', { name: '신고하기' });
    expect(send).toBeDisabled();

    await userEvent.click(within(sheet).getByRole('radio', { name: '부적절한 닉네임' }));
    await userEvent.type(within(sheet).getByRole('textbox'), '  이름에 욕이 있어요 ');
    await userEvent.click(send);

    expect(fake.rpc).toHaveBeenCalledWith('report_post', { p_board: 'free_posts', p_post_id: 'p1', p_reason: 'nickname', p_memo: '이름에 욕이 있어요' });
    expect(await screen.findByText('신고했어요. 운영진이 확인할게요.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('내용은 안 적어도 되고, 이미 신고한 글이면 그렇게 알려 준다', async () => {
    fake.rpc.mockResolvedValueOnce({ data: 'already', error: null });
    render(
      <>
        <ReportButton board="posts" postId="p2" ownerId="someone" />
        <Toaster />
      </>,
    );
    const sheet = await openSheet();
    await userEvent.click(within(sheet).getByRole('radio', { name: '광고·도배' }));
    await userEvent.click(within(sheet).getByRole('button', { name: '신고하기' }));

    expect(fake.rpc).toHaveBeenCalledWith('report_post', expect.objectContaining({ p_reason: 'spam', p_memo: null }));
    expect(await screen.findByText('이미 신고한 글이에요.')).toBeInTheDocument();
  });

  it('신고 시트를 눌러도 바깥 창(지난 질문 등)이 눌린 것으로 번지지 않는다', async () => {
    const outside = vi.fn();
    render(
      <div onClick={outside}>
        <ReportButton board="posts" postId="p3" ownerId="someone" />
      </div>,
    );
    const sheet = await openSheet();
    outside.mockClear();
    await userEvent.click(within(sheet).getByRole('radio', { name: '기타' }));
    await userEvent.click(within(sheet).getByRole('button', { name: '취소' }));
    expect(outside).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
