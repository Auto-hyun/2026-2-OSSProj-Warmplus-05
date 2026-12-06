import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from '@/components/ui/Toast';
import type { CommentPreview, PostComment, Reaction } from '@/lib/postReactions';
import { getBrowserStore } from '@/lib/storage/useApp';
import { PostActions, TICK_MS } from './PostActions';

/** 지금 계정(me)만 있는 가짜 Supabase. 서버에 묻는 일은 아래 postReactions·reports 흉내가 한다 */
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
vi.mock('@/lib/reports', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/reports')>()),
  reportPost: vi.fn(async () => 'reported'),
}));
vi.mock('@/lib/postReactions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/postReactions')>()),
  fetchReactions: vi.fn(),
  likePost: vi.fn(async () => {}),
  unlikePost: vi.fn(async () => {}),
  listComments: vi.fn(async () => []),
  addComment: vi.fn(),
  deleteComment: vi.fn(async () => {}),
  likeComment: vi.fn(async () => {}),
  unlikeComment: vi.fn(async () => {}),
}));

const lib = await import('@/lib/postReactions');
const nickname = await import('@/lib/nickname');
const reports = await import('@/lib/reports');

const reaction = (likes: number, comments: number, previews: CommentPreview[] = []): Reaction => ({ likes, comments, liked: false, previews });

/** 글마다 서버가 돌려줄 수 */
function serverHas(reactions: Record<string, Reaction>) {
  vi.mocked(lib.fetchReactions).mockImplementation(async (_s, _board, ids) => new Map(ids.flatMap((id) => (reactions[id] ? [[id, reactions[id]]] : []))));
}

let minute = 0;
function comment(id: string, nickname: string, content: string, more: Partial<PostComment> = {}): PostComment {
  minute += 1;
  return { id, nickname, content, createdAt: new Date(Date.UTC(2026, 11, 6, 0, minute)).toISOString(), likes: 0, liked: false, mine: false, byAuthor: false, ...more };
}

/** 카드 댓글 줄에서 지금 보이는(들어오는) 댓글 */
const tickerNow = (container: HTMLElement) => container.querySelector('[data-ticker="in"]')?.textContent;

beforeEach(() => {
  vi.clearAllMocks();
  getBrowserStore().setNickname('동글이');
});

describe('글의 좋아요·댓글', () => {
  it('수가 없으면 글자로, 있으면 수로 보여 준다. 같은 차례의 카드들은 한 번에 묻는다', async () => {
    serverHas({ a1: reaction(0, 0), a2: reaction(3, 2) });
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
    serverHas({ b1: reaction(1, 0) });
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
    serverHas({ c1: reaction(0, 0) });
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

  it('댓글 버튼 오른쪽에 댓글이 하나씩 보이고, 3초마다 다음 댓글로 바뀐다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      serverHas({ t1: reaction(0, 2, [{ id: 'k1', nickname: '새벽감성', content: '고생했어요' }, { id: 'k2', nickname: '구름빵', content: '푹 쉬어요' }]) });
      const { container } = render(<PostActions board="free_posts" postId="t1" ownerId="someone" />);
      await waitFor(() => expect(tickerNow(container)).toBe('새벽감성 고생했어요'));

      act(() => vi.advanceTimersByTime(TICK_MS));
      expect(tickerNow(container)).toBe('구름빵 푹 쉬어요');
      // 나가는 댓글은 아래로 내려가며 사라진다
      expect(container.querySelector('[data-ticker="out"]')).toHaveTextContent('새벽감성 고생했어요');

      act(() => vi.advanceTimersByTime(TICK_MS));
      expect(tickerNow(container)).toBe('새벽감성 고생했어요');
    } finally {
      vi.useRealTimers();
    }
  });

  it('댓글이 하나면 바뀌지 않고, 없으면 줄도 없다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      serverHas({ u1: reaction(0, 1, [{ id: 'k1', nickname: '토끼풀', content: '좋아요' }]), u2: reaction(0, 0) });
      const { container } = render(
        <>
          <PostActions board="posts" postId="u1" ownerId="someone" />
          <PostActions board="posts" postId="u2" ownerId="someone" />
        </>,
      );
      await waitFor(() => expect(tickerNow(container)).toBe('토끼풀 좋아요'));
      act(() => vi.advanceTimersByTime(TICK_MS * 2));
      expect(container.querySelectorAll('[data-ticker]')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('댓글 창: 글쓴이 표시, 내 댓글만 지우기·남의 댓글만 신고, 쓴 댓글은 목록 끝과 카드 수에 바로 더해진다', async () => {
    serverHas({ d1: reaction(0, 2) });
    vi.mocked(lib.listComments).mockResolvedValueOnce([comment('k1', '글주인', '고마워요', { byAuthor: true }), comment('k2', '동글이', '힘내요', { mine: true })]);
    vi.mocked(lib.addComment).mockResolvedValueOnce(comment('k3', '동글이', '저도 그래요', { mine: true }));
    render(<PostActions board="free_posts" postId="d1" ownerId="owner" />);

    await userEvent.click(await screen.findByRole('button', { name: '댓글 2개' }));
    const sheet = screen.getByRole('dialog', { name: '댓글' });
    const rows = await within(sheet).findAllByRole('article');
    expect(within(rows[0]).getByText('글쓴이')).toBeInTheDocument();
    expect(within(rows[0]).queryByRole('button', { name: '댓글 지우기' })).toBeNull();
    expect(within(rows[0]).getByRole('button', { name: '댓글 신고하기' })).toBeInTheDocument();
    expect(within(rows[1]).getByRole('button', { name: '댓글 지우기' })).toBeInTheDocument();
    expect(within(rows[1]).queryByRole('button', { name: '댓글 신고하기' })).toBeNull();

    const send = within(sheet).getByRole('button', { name: '댓글 올리기' });
    expect(send).toBeDisabled();
    await userEvent.type(within(sheet).getByRole('textbox', { name: '댓글 쓰기' }), '  저도 그래요 ');
    await userEvent.click(send);

    expect(lib.addComment).toHaveBeenCalledWith(fake.client, 'free_posts', 'd1', { nickname: '동글이', content: '  저도 그래요 ' }, 'owner');
    expect(await within(sheet).findByText('저도 그래요')).toBeInTheDocument();
    expect(within(sheet).getByRole('textbox', { name: '댓글 쓰기' })).toHaveValue('');
    expect(screen.getByRole('button', { name: '댓글 3개' })).toBeInTheDocument();
  });

  it('댓글 하트를 누르면 바로 수가 늘고, 카드에 보이는 댓글이 좋아요 많은 순서로 바뀐다', async () => {
    serverHas({ h1: reaction(0, 2, [{ id: 'k1', nickname: '먼저', content: '첫 댓글' }, { id: 'k2', nickname: '나중', content: '둘째 댓글' }]) });
    vi.mocked(lib.listComments).mockResolvedValueOnce([comment('k1', '먼저', '첫 댓글'), comment('k2', '나중', '둘째 댓글')]);
    const { container } = render(<PostActions board="posts" postId="h1" ownerId="someone" />);

    await userEvent.click(await screen.findByRole('button', { name: '댓글 2개' }));
    const sheet = screen.getByRole('dialog', { name: '댓글' });
    const rows = await within(sheet).findAllByRole('article');
    await userEvent.click(within(rows[1]).getByRole('button', { name: '댓글 좋아요' }));

    expect(lib.likeComment).toHaveBeenCalledWith(fake.client, 'k2');
    expect(within(rows[1]).getByRole('button', { name: '댓글 좋아요 1개' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(sheet).getByRole('button', { name: '닫기' }));
    expect(tickerNow(container)).toBe('나중 둘째 댓글');
  });

  it('남의 댓글을 신고하면 댓글 신고 창이 뜨고, Esc는 신고 창만 닫는다', async () => {
    serverHas({ r1: reaction(0, 1) });
    vi.mocked(lib.listComments).mockResolvedValue([comment('k9', '지나가던', '별로네요')]);
    render(
      <>
        <PostActions board="free_posts" postId="r1" ownerId="someone" />
        <Toaster />
      </>,
    );
    await userEvent.click(await screen.findByRole('button', { name: '댓글 1개' }));
    const sheet = screen.getByRole('dialog', { name: '댓글' });

    await userEvent.click(await within(sheet).findByRole('button', { name: '댓글 신고하기' }));
    expect(screen.getByRole('dialog', { name: '댓글 신고하기' })).toHaveTextContent('신고한 사람은 댓글 쓴 사람에게 알리지 않아요.');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: '댓글 신고하기' })).toBeNull();
    expect(screen.getByRole('dialog', { name: '댓글' })).toBeInTheDocument();

    await userEvent.click(within(sheet).getByRole('button', { name: '댓글 신고하기' }));
    const report = screen.getByRole('dialog', { name: '댓글 신고하기' });
    await userEvent.click(within(report).getByRole('radio', { name: '부적절한 댓글' }));
    await userEvent.click(within(report).getByRole('button', { name: '신고하기' }));

    expect(reports.reportPost).toHaveBeenCalledWith(fake.client, { board: 'comments', postId: 'k9', reason: 'content', memo: '' });
    expect(await screen.findByText('신고했어요. 운영진이 확인할게요.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '댓글' })).toBeInTheDocument();
    vi.mocked(lib.listComments).mockResolvedValue([]);
  });

  it('내 글이면 남이 단 댓글도 지울 수 있고, 지우면 카드 수가 줄어든다', async () => {
    serverHas({ e1: reaction(0, 1) });
    vi.mocked(lib.listComments).mockResolvedValueOnce([comment('m1', '지나가던', '별로네요')]);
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
    serverHas({ f1: reaction(0, 0) });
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
    serverHas({ g1: reaction(0, 0) });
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

  it('카드에 보일 댓글은 좋아요 많은 순서, 같으면 먼저 쓴 순서로 5개까지, 앞부분 80자만', () => {
    const list = [
      comment('a', '가', '하나'),
      comment('b', '나', '둘', { likes: 2 }),
      comment('c', '다', '셋', { likes: 2 }),
      comment('d', '라', '넷'),
      comment('e', '마', '다섯', { likes: 1 }),
      comment('f', '바', '여섯'),
      comment('g', '사', '긴'.repeat(100)),
    ];
    const previews = lib.previewsOf(list);
    expect(previews.map((p) => p.id)).toEqual(['b', 'c', 'e', 'a', 'd']);
    expect(lib.previewsOf([list[6]])[0].content).toHaveLength(80);
  });
});
