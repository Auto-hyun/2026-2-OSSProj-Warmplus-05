import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AdminItem } from '@/lib/admin';
import { AdminScreen } from './AdminScreen';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/admin',
}));

const hidden: AdminItem = {
  board: 'free_posts',
  id: 'f1',
  nickname: '나쁜이름',
  title: '제목',
  topic: null,
  content: '가려진 글',
  createdAt: '2026-12-03T01:00:00.000Z',
  hiddenAt: '2026-12-03T02:00:00.000Z',
  reports: [
    {
      reason: 'content',
      memo: '욕설이 있어요',
      createdAt: '2026-12-03T01:10:00.000Z',
    },
    { reason: 'nickname', memo: null, createdAt: '2026-12-03T01:20:00.000Z' },
    { reason: 'content', memo: null, createdAt: '2026-12-03T01:30:00.000Z' },
  ],
};
const visible: AdminItem = {
  board: 'posts',
  id: 'p1',
  nickname: '보통이름',
  title: null,
  topic: '오늘 기분은?',
  content: '보이는 글',
  createdAt: '2026-12-03T03:00:00.000Z',
  hiddenAt: null,
  reports: [{ reason: 'spam', memo: null, createdAt: '2026-12-03T03:10:00.000Z' }],
};

/** 관리자 서버 함수만 흉내 낸다: 비밀번호 'pw'만 통과 */
const fake = vi.hoisted(() => {
  const server = { locked: false, items: [] as unknown[] };
  const rpc = vi.fn(async (fn: string, args: { p_password: string }): Promise<{ data: unknown; error: null }> => {
    if (server.locked) return { data: { status: 'locked' }, error: null };
    if (args.p_password !== 'pw') return { data: { status: 'wrong' }, error: null };
    if (fn === 'admin_report_queue') return { data: { status: 'ok', items: server.items }, error: null };
    if (fn === 'admin_dashboard')
      return {
        data: {
          status: 'ok',
          teamDevices: 3,
          members: 25,
          kakaoMembers: 20,
          guestMembers: 5,
          membersToday: 3,
          totals: { devices: 40, engaged: 12, returning: 4, today: 7 },
          daily: [
            { day: '2026-12-04', devices: 3, newDevices: 1, bounced: 0 },
            { day: '2026-12-05', devices: 7, newDevices: 5, bounced: 2 },
          ],
          funnel: [
            { name: 'page_view', devices: 40, count: 300 },
            { name: 'song_create', devices: 10, count: 15 },
          ],
          tests: [{ id: 'fluffy-friend', count: 6 }],
          moods: [{ id: 'joy', count: 3 }],
          songKinds: [{ id: 'test', count: 9 }],
          paths: [{ path: '/', devices: 40 }],
        },
        error: null,
      };
    if (fn === 'admin_song_tasks')
      return {
        data: {
          status: 'ok',
          today: { total: 5, done: 2, failed: 2, composing: 1, left: 0 },
          week: { total: 20, done: 15, failed: 3, composing: 1, left: 1 },
          seconds: 95,
          failures: [
            { at: '2026-12-06T01:00:00.000Z', kind: 'words', mood: 'sad', card: 'sad-jazz', reason: 'Suno 크레딧이 부족해요. 충전한 뒤 다시 해 주세요.', detail: 'Suno 응답 코드 429' },
            { at: '2026-12-06T00:30:00.000Z', kind: 'test', mood: 'angry', card: null, reason: '5분 안에 곡이 완성되지 않았어요.', detail: null },
            { at: '2026-12-06T00:20:00.000Z', kind: 'words', mood: 'calm', card: null, reason: '한 사람이 10분에 6곡 넘게 만들었어요.', detail: null },
          ],
          recent: [
            { at: '2026-12-06T01:10:00.000Z', kind: 'words', mood: 'joy', card: 'joy-funk', variation: 'v-duo', state: 'composing', seconds: null },
            { at: '2026-12-06T01:05:00.000Z', kind: 'words', mood: 'calm', card: 'calm-lofi', variation: 'v-tape', state: 'done', seconds: 88 },
          ],
        },
        error: null,
      };
    return { data: { status: 'ok' }, error: null };
  });
  return { rpc, server, client: { rpc } };
});
vi.mock('@/lib/supabase/useSupabase', () => ({
  useSupabase: () => fake.client,
}));

beforeEach(() => {
  fake.rpc.mockClear();
  fake.server.locked = false;
  fake.server.items = [hidden, visible];
});

async function enter(password: string) {
  await userEvent.type(screen.getByLabelText('관리자 비밀번호'), password);
  await userEvent.click(screen.getByRole('button', { name: '들어가기' }));
}

describe('관리자 화면', () => {
  it('비밀번호가 틀리면 목록을 보여 주지 않는다', async () => {
    render(<AdminScreen />);
    await enter('틀림');
    expect(await screen.findByRole('alert')).toHaveTextContent('비밀번호가 맞지 않아요.');
    expect(screen.queryByText('가려진 글')).toBeNull();
    // 적은 비밀번호는 그대로 두어 고쳐서 다시 누를 수 있다
    expect(screen.getByRole('button', { name: '들어가기' })).toBeEnabled();
  });

  it('신고된 글을 가려진 것부터 보여 주고, 문제없음이면 목록에서 빠진다', async () => {
    render(<AdminScreen />);
    await enter('pw');

    const [first, second] = await screen.findAllByRole('article');
    expect(screen.getByText(/처리할 신고/)).toHaveTextContent('처리할 신고 2건');
    expect(first).toHaveTextContent('자동으로 가려짐');
    expect(first).toHaveTextContent('신고 3건');
    expect(first).toHaveTextContent('부적절한 글 2 · 부적절한 닉네임 1');
    expect(first).toHaveTextContent('“욕설이 있어요”');
    expect(second).toHaveTextContent('보이는 중');
    expect(second).toHaveTextContent('질문: 오늘 기분은?');

    await userEvent.click(within(first).getByRole('button', { name: '다시 보이기' }));
    expect(fake.rpc).toHaveBeenLastCalledWith('admin_resolve_report', {
      p_password: 'pw',
      p_board: 'free_posts',
      p_post_id: 'f1',
      p_action: 'keep',
    });
    expect(await screen.findAllByRole('article')).toHaveLength(1);
    expect(screen.getByText(/처리할 신고/)).toHaveTextContent('처리할 신고 1건');
  });

  it('글 삭제는 한 번 더 묻고 지운다', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<AdminScreen />);
    await enter('pw');
    const [, second] = await screen.findAllByRole('article');

    await userEvent.click(within(second).getByRole('button', { name: '글 삭제' }));
    expect(fake.rpc).not.toHaveBeenCalledWith('admin_resolve_report', expect.anything());

    await userEvent.click(within(second).getByRole('button', { name: '글 삭제' }));
    expect(fake.rpc).toHaveBeenLastCalledWith('admin_resolve_report', {
      p_password: 'pw',
      p_board: 'posts',
      p_post_id: 'p1',
      p_action: 'delete',
    });
    expect(await screen.findAllByRole('article')).toHaveLength(1);
    confirm.mockRestore();
  });

  it('신고된 댓글은 댓글이라고, 어느 글에 달렸는지 보여 주고 댓글 삭제로 지운다', async () => {
    const comment: AdminItem = {
      board: 'comments',
      id: 'c1',
      nickname: '댓글러',
      title: null,
      topic: null,
      parent: '시험 끝났어요',
      content: '나쁜 댓글',
      createdAt: '2026-12-06T01:00:00.000Z',
      hiddenAt: '2026-12-06T02:00:00.000Z',
      reports: [{ reason: 'content', memo: '욕이에요', createdAt: '2026-12-06T01:10:00.000Z' }],
    };
    fake.server.items = [comment];
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    render(<AdminScreen />);
    await enter('pw');

    await userEvent.click(await screen.findByRole('tab', { name: '댓글 1' }));
    const [item] = await screen.findAllByRole('article');
    expect(item).toHaveTextContent('댓글');
    expect(item).toHaveTextContent('달린 글: 시험 끝났어요');
    expect(item).toHaveTextContent('부적절한 댓글 1');
    expect(item).toHaveTextContent('“욕이에요” · 부적절한 댓글');
    await userEvent.click(within(item).getByRole('button', { name: '댓글 삭제' }));
    expect(confirm).toHaveBeenCalledWith('이 댓글을 지울까요? 되돌릴 수 없어요.');
    expect(fake.rpc).toHaveBeenLastCalledWith('admin_resolve_report', {
      p_password: 'pw',
      p_board: 'comments',
      p_post_id: 'c1',
      p_action: 'delete',
    });
    confirm.mockRestore();
  });

  it('신고 탭은 글과 댓글로 나뉘고, 각각 몇 건인지 보인다', async () => {
    const comment: AdminItem = { ...visible, board: 'comments', id: 'c2', title: null, topic: null, parent: '오늘 기분은?', content: '댓글 내용' };
    fake.server.items = [hidden, comment, visible];
    render(<AdminScreen />);
    await enter('pw');

    expect(await screen.findByRole('tab', { name: '글 2' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/처리할 신고/)).toHaveTextContent('처리할 신고 3건');
    expect(screen.queryByText('신고가 3건 모인 글은 자동으로 가려지고 맨 위에 올라와요.')).toBeNull();
    expect(screen.getAllByRole('article').map((a) => a.textContent)).toEqual([expect.stringContaining('가려진 글'), expect.stringContaining('보이는 글')]);

    await userEvent.click(screen.getByRole('tab', { name: '댓글 1' }));
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('article')).toHaveTextContent('댓글 내용');

    await userEvent.click(within(screen.getByRole('article')).getByRole('button', { name: '문제없음' }));
    expect(await screen.findByText('처리할 댓글 신고가 없어요.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '댓글 0' })).toHaveAttribute('aria-selected', 'true');
  });

  it('대시보드 탭에서 팀 기기를 뺀 이용 숫자를 본다', async () => {
    render(<AdminScreen />);
    await enter('pw');
    await screen.findAllByRole('article');

    await userEvent.click(screen.getByRole('tab', { name: '대시보드' }));
    expect(fake.rpc).toHaveBeenLastCalledWith('admin_dashboard', {
      p_password: 'pw',
    });
    expect(await screen.findByText('전체 기기')).toBeInTheDocument();
    expect(screen.getByText('전체 기기').parentElement).toHaveTextContent('40');
    expect(screen.getByText('노래 만들기').parentElement).toHaveTextContent('10 · 25%');
    expect(screen.getByText('나랑 닮은 털뭉치 친구는?')).toBeInTheDocument();
    expect(screen.getByText('☀️ 기쁨')).toBeInTheDocument();
    // 최근 14일은 가장 최근 날이 맨 위
    expect(screen.getByText('12/05').compareDocumentPosition(screen.getByText('12/04')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await userEvent.click(screen.getByRole('tab', { name: '신고' }));
    expect(await screen.findAllByRole('article')).toHaveLength(2);
  });

  it('대시보드 맨 위에서 회원가입한 사용자 수(카카오 회원과 게스트)와 오늘 가입한 수를 본다', async () => {
    render(<AdminScreen />);
    await enter('pw');
    await screen.findAllByRole('article');

    await userEvent.click(screen.getByRole('tab', { name: '대시보드' }));
    const members = (await screen.findByText('회원가입한 사용자')).parentElement!;
    expect(within(members).getByText('25')).toBeInTheDocument();
    expect(members).toHaveTextContent('카카오 20 · 게스트 5 · 오늘 가입 3');
    // 기기 숫자들보다 위
    expect(members.compareDocumentPosition(screen.getByText('전체 기기')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('대시보드의 숫자를 누르면 그 숫자를 뽑는 SQL을 보여 준다', async () => {
    render(<AdminScreen />);
    await enter('pw');
    await screen.findAllByRole('article');
    await userEvent.click(screen.getByRole('tab', { name: '대시보드' }));

    await userEvent.click(await screen.findByRole('button', { name: /회원가입한 사용자/ }));
    expect(screen.getByRole('dialog', { name: '회원가입한 사용자 SQL' })).toHaveTextContent('from auth.users');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();

    // 카드는 안쪽 어디를 눌러도 열리고, 닫기를 누르면 다시 열리지 않는다
    await userEvent.click(screen.getByText('나랑 닮은 털뭉치 친구는?'));
    const tests = screen.getByRole('dialog', { name: '심리테스트 완료 SQL' });
    expect(tests).toHaveTextContent("where name = 'test_complete'");
    await userEvent.click(within(tests).getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('작곡 탭에서 실시간 작곡이 켜져 있는지, 오늘 맡긴 곡과 실패 수, 실패한 까닭을 본다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ mode: 'suno' })));
    render(<AdminScreen />);
    await enter('pw');
    await screen.findAllByRole('article');

    await userEvent.click(screen.getByRole('tab', { name: '작곡' }));
    expect(fake.rpc).toHaveBeenLastCalledWith('admin_song_tasks', { p_password: 'pw' });
    expect(await screen.findByText('실시간 작곡 켜짐')).toBeInTheDocument();
    expect(screen.getByText('오늘 맡긴 곡').parentElement).toHaveTextContent('5');
    expect(screen.getByText('오늘 실패').parentElement).toHaveTextContent('2');
    // 7일 동안 끝난 18곡 중 15곡 완성
    expect(screen.getByText('7일 성공률').parentElement).toHaveTextContent('83%');
    expect(screen.getByText('완성까지 평균').parentElement).toHaveTextContent('1분 35초');

    const failure = screen.getByText('Suno 크레딧이 부족해요. 충전한 뒤 다시 해 주세요.').closest('li')!;
    expect(failure).toHaveTextContent('Suno 응답 코드 429');
    expect(failure).toHaveTextContent('슬픔');
    expect(failure).toHaveTextContent('느린 재즈 발라드');
    // 카드가 없는 기록: 심리테스트 노래는 유형에 적힌 음악으로 만들고, 감정 단어 노래는 카드를 고르기 전에 막힌 것이다
    expect(screen.getByText('5분 안에 곡이 완성되지 않았어요.').closest('li')).toHaveTextContent('심리테스트· 유형의 음악');
    const limited = screen.getByText('한 사람이 10분에 6곡 넘게 만들었어요.').closest('li')!;
    expect(limited).toHaveTextContent('감정 단어· 스타일 고르기 전');
    expect(limited).not.toHaveTextContent('유형의 음악');
    // 최근 작업은 스타일 카드 이름과 상태로 보인다
    const done = screen.getByText('포근한 로파이').closest('li')!;
    expect(done).toHaveTextContent('완성 · 1분 28초');
    expect(screen.getByText('통통 튀는 펑크').closest('li')).toHaveTextContent('만드는 중');
    vi.unstubAllGlobals();
  });

  it('실시간 작곡이 꺼져 있으면 작곡 탭이 곡 풀에서만 준다고 알려 준다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ mode: 'sample' })));
    render(<AdminScreen />);
    await enter('pw');
    await screen.findAllByRole('article');

    await userEvent.click(screen.getByRole('tab', { name: '작곡' }));
    expect(await screen.findByText('실시간 작곡 꺼짐')).toBeInTheDocument();
    expect(screen.getByText(/지금은 곡 풀 노래만 줘요/)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('쓰는 중에 잠기면 비밀번호 화면으로 돌아간다', async () => {
    render(<AdminScreen />);
    await enter('pw');
    const [first] = await screen.findAllByRole('article');

    fake.server.locked = true;
    await userEvent.click(within(first).getByRole('button', { name: '다시 보이기' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('여러 번 틀려서 잠겼어요');
    expect(screen.queryByRole('article')).toBeNull();
    expect(screen.getByLabelText('관리자 비밀번호')).toBeInTheDocument();
  });
});
