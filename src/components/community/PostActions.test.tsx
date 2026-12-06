import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from '@/components/ui/Toast';
import type { PostComment, Reaction } from '@/lib/postReactions';
import { getBrowserStore } from '@/lib/storage/useApp';
import { PostActions } from './PostActions';

/** 지금 계정(me)만 있는 가짜 Supabase. 서버에 묻는 일은 아래 postReactions 흉내가 한다 */
const fake = vi.hoisted(() => ({
  client: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'me' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => fake.client }));
vi.mock('@/lib/nickname', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/nickname')>()),
  claimNickname: vi.fn(async () => 'ok'),
}));
vi.mock('@/lib/postReactions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/postReactions')>()),
  fetchReactions: vi.fn(),
  likePost: vi.fn(async () => {}),
  unlikePost: vi.fn(async () => {}),
  listComments: vi.fn(async () => []),
  addComment: vi.fn(),
  deleteComment: vi.fn(async () => {}),
}));

const lib = await import('@/lib/postReactions');
const nickname = await import('@/lib/nickname');

/** 글마다 서버가 돌려줄 수 */
function serverHas(reactions: Record<string, Reaction>) {
  vi.mocked(lib.fetchReactions).mockImplementation(async (_s, _board, ids) => new Map(ids.flatMap((id) => (reactions[id] ? [[id, reactions[id]]] : []))));
}

const comment = (id: string, userId: string, nickname: string, content: string): PostComment => ({ id, userId, nickname, content, createdAt: new Date().toISOString() });

beforeEach(() => {
  vi.clearAllMocks();
  getBrowserStore().setNickname('동글이');
});

describe('글의 좋아요·댓글', () => {
  it('수가 없으면 글자로, 있으면 수로 보여 준다. 같은 차례의 카드들은 한 번에 묻는다', async () => {
    serverHas({ a1: { likes: 0, comments: 0, liked: false }, a2: { likes: 3, comments: 2, liked: false } });
    render(
      <>
        <PostActions board="free_posts" postId="a1" ownerId="someone" />
        <PostActions board="free_posts" postId="a2" ownerId="someone" />
      </>,
    );
    expect(await screen.findByRole('button', { name: '좋아요 3개' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '댓글 2개' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '좋아요' })).toHaveTextContent('좋아요');
    expect(screen.getByRole('button', { name: '댓글 쓰기' })).toHaveTextContent('댓글');
    expect(lib.fetchReactions).toHaveBeenCalledTimes(1);
    expect(lib.fetchReactions).toHaveBeenCalledWith(fake.client, 'free_posts', ['a1', 'a2']);
  });

  it('하트는 누르자마자 바뀌고, 다시 누르면 취소된다', async () => {
    serverHas({ b1: { likes: 1, comments: 0, liked: false } });
    render(<PostActions board="posts" postId="b1" ownerId="someone" />);

    await userEvent.click(await screen.findByRole('button', { name: '좋아요 1개' }));
    const heart = screen.getByRole('button', { name: '좋아요 2개' });
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    expect(lib.likePost).toHaveBeenCalledWith(fake.client, 'posts', 'b1');

    await userEvent.click(heart);
    expect(screen.getByRole('button', { name: '좋아요 1개' })).toHaveAttribute('aria-pressed', 'false');
    expect(lib.unlikePost).toHaveBeenCalledWith(fake.client, 'posts', 'b1');
  });

  it('서버에서 실패하면 하트를 되돌리고 알려 준다', async () => {
    serverHas({ c1: { likes: 0, comments: 0, liked: false } });
    vi.mocked(lib.likePost).mockRejectedValueOnce(new Error('지워진 글이에요.'));
    render(
      <>
        <PostActions board="posts" postId="c1" ownerId="someone" />
        <Toaster />
      </>,
    );
    await userEvent.click(await screen.findByRole('button', { name: '좋아요' }));
    expect(await screen.findByText('지워진 글이에요.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '좋아요' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('댓글 창: 글쓴이 표시, 내 댓글만 지우기, 쓴 댓글은 목록 끝과 카드 수에 바로 더해진다', async () => {
    serverHas({ d1: { likes: 0, comments: 2, liked: false } });
    vi.mocked(lib.listComments).mockResolvedValueOnce([comment('k1', 'owner', '글주인', '고마워요'), comment('k2', 'me', '동글이', '힘내요')]);
    vi.mocked(lib.addComment).mockResolvedValueOnce(comment('k3', 'me', '동글이', '저도 그래요'));
    render(<PostActions board="free_posts" postId="d1" ownerId="owner" />);

    await userEvent.click(await screen.findByRole('button', { name: '댓글 2개' }));
    const sheet = screen.getByRole('dialog', { name: '댓글' });
    const rows = await within(sheet).findAllByRole('article');
    expect(within(rows[0]).getByText('글쓴이')).toBeInTheDocument();
    expect(within(rows[0]).queryByRole('button', { name: '댓글 지우기' })).toBeNull();
    expect(within(rows[1]).getByRole('button', { name: '댓글 지우기' })).toBeInTheDocument();

    const send = within(sheet).getByRole('button', { name: '댓글 올리기' });
    expect(send).toBeDisabled();
    await userEvent.type(within(sheet).getByRole('textbox', { name: '댓글 쓰기' }), '  저도 그래요 ');
    await userEvent.click(send);

    expect(lib.addComment).toHaveBeenCalledWith(fake.client, 'free_posts', 'd1', { nickname: '동글이', content: '  저도 그래요 ' });
    expect(await within(sheet).findByText('저도 그래요')).toBeInTheDocument();
    expect(within(sheet).getByRole('textbox', { name: '댓글 쓰기' })).toHaveValue('');
    expect(screen.getByRole('button', { name: '댓글 3개' })).toBeInTheDocument();
  });

  it('내 글이면 남이 단 댓글도 지울 수 있고, 지우면 카드 수가 줄어든다', async () => {
    serverHas({ e1: { likes: 0, comments: 1, liked: false } });
    vi.mocked(lib.listComments).mockResolvedValueOnce([comment('m1', 'someone', '지나가던', '별로네요')]);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<PostActions board="posts" postId="e1" ownerId="me" />);

    await userEvent.click(await screen.findByRole('button', { name: '댓글 1개' }));
    const sheet = screen.getByRole('dialog', { name: '댓글' });
    await userEvent.click(await within(sheet).findByRole('button', { name: '댓글 지우기' }));

    expect(lib.deleteComment).toHaveBeenCalledWith(fake.client, 'm1');
    expect(await within(sheet).findByText('아직 댓글이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '댓글 쓰기' })).toBeInTheDocument();
  });

  it('다른 사람이 쓰는 이름이면 올리지 않는다', async () => {
    serverHas({ f1: { likes: 0, comments: 0, liked: false } });
    vi.mocked(nickname.claimNickname).mockResolvedValueOnce('taken');
    render(
      <>
        <PostActions board="posts" postId="f1" ownerId="someone" />
        <Toaster />
      </>,
    );
    await userEvent.click(await screen.findByRole('button', { name: '댓글 쓰기' }));
    const sheet = screen.getByRole('dialog', { name: '댓글' });
    await waitFor(() => expect(within(sheet).getByText('아직 댓글이 없어요')).toBeInTheDocument());
    await userEvent.type(within(sheet).getByRole('textbox', { name: '댓글 쓰기' }), '안녕');
    await userEvent.click(within(sheet).getByRole('button', { name: '댓글 올리기' }));

    expect(await screen.findByText(nickname.NICKNAME_TAKEN)).toBeInTheDocument();
    expect(lib.addComment).not.toHaveBeenCalled();
  });

  it('댓글 창을 눌러도 바깥 창(지난 질문·내 기록)이 눌린 것으로 번지지 않는다', async () => {
    serverHas({ g1: { likes: 0, comments: 0, liked: false } });
    const outside = vi.fn();
    render(
      <div onClick={outside}>
        <PostActions board="posts" postId="g1" ownerId="someone" />
      </div>,
    );
    await userEvent.click(await screen.findByRole('button', { name: '댓글 쓰기' }));
    outside.mockClear();
    await act(() => userEvent.click(screen.getByRole('dialog', { name: '댓글' })));
    expect(outside).not.toHaveBeenCalled();
  });
});

describe('댓글 확인', () => {
  it('빈 댓글과 너무 긴 댓글은 서버에 보내지 않는다', () => {
    expect(lib.validateComment('   ')).toBe('댓글을 적어 주세요.');
    expect(lib.validateComment('가'.repeat(lib.COMMENT_MAX))).toBeNull();
    expect(lib.validateComment('가'.repeat(lib.COMMENT_MAX + 1))).toBe(`댓글은 ${lib.COMMENT_MAX}자까지예요.`);
  });
});
