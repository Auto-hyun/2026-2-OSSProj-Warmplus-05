// @vitest-environment node
/**
 * 20261203120000_reports.sql 신고 · 자동 가리기 · 관리자 함수 시험 (댓글 신고는 20261206190000_comment_reports_likes.sql). 평소 `npm test`에서는 건너뛴다.
 * 로컬 `supabase start` 뒤 (관리자 비밀번호를 시험용으로 바꾸므로 로컬 DB에서만):
 * SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_KEY=<publishable key> SUPABASE_TEST_SECRET=<secret key> npx vitest run supabase/reports
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { loadReportQueue, resolveReport, type AdminItem } from '@/lib/admin';
import { createPost, listPosts } from '@/lib/community';
import { createFreePost, listFreePosts, listMyFreePosts } from '@/lib/freeBoard';
import { addComment, listComments } from '@/lib/postReactions';
import { reportPost } from '@/lib/reports';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_KEY;
const secret = process.env.SUPABASE_TEST_SECRET;
const PASSWORD = 'test-admin-pass';

const newClient = (apiKey = key!) => createClient(url!, apiKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function anonymous(): Promise<{ client: SupabaseClient; id: string }> {
  const client = newClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw error ?? new Error('익명 로그인 실패');
  return { client, id: data.user.id };
}

async function queue(client: SupabaseClient): Promise<AdminItem[]> {
  const result = await loadReportQueue(client, PASSWORD);
  if (result.status !== 'ok') throw new Error(`관리자 목록을 열지 못함: ${result.status}`);
  return result.items;
}

describe.skipIf(!url || !key || !secret)('신고와 관리자 화면 (Supabase 연결)', () => {
  // 건너뛸 때도 describe 본문은 실행되므로, 연결은 시험 직전에 만든다
  let team: SupabaseClient;
  let visitor: SupabaseClient;
  beforeAll(async () => {
    team = newClient(secret!);
    visitor = newClient();
    const { error } = await team.rpc('admin_set_password', { p_password: PASSWORD });
    if (error) throw error;
  });

  it('신고가 3건 모이면 글이 가려져 글쓴이만 보고, 관리자 목록 맨 위에 올라온다. 문제없음이면 다시 보인다', async () => {
    const author = await anonymous();
    const post = await createFreePost(author.client, { nickname: '글쓴이', title: '신고 시험', content: '내용' });
    const [a, b, c] = await Promise.all([anonymous(), anonymous(), anonymous()]);
    const target = { board: 'free_posts', postId: post.id } as const;
    const seenBy = async (client: SupabaseClient) => (await listFreePosts(client)).some((p) => p.id === post.id);

    expect(await reportPost(author.client, { ...target, reason: 'content' })).toBe('own');
    expect(await reportPost(a.client, { ...target, reason: 'content', memo: ' 욕설이 있어요 ' })).toBe('reported');
    expect(await reportPost(a.client, { ...target, reason: 'spam' })).toBe('already');
    expect(await reportPost(b.client, { ...target, reason: 'nickname' })).toBe('reported');
    expect(await seenBy(visitor)).toBe(true);
    expect(await reportPost(c.client, { ...target, reason: 'content' })).toBe('hidden');

    expect(await seenBy(visitor)).toBe(false);
    expect(await seenBy(a.client)).toBe(false);
    expect((await listMyFreePosts(author.client)).some((p) => p.id === post.id)).toBe(true);

    const items = await queue(visitor);
    const item = items.find((i) => i.id === post.id)!;
    expect(item).toMatchObject({ board: 'free_posts', nickname: '글쓴이', title: '신고 시험', topic: null, content: '내용', hiddenAt: expect.any(String) });
    expect(item.reports.map((r) => [r.reason, r.memo])).toEqual([
      ['content', '욕설이 있어요'],
      ['nickname', null],
      ['content', null],
    ]);
    expect(items[0].hiddenAt).not.toBeNull();
    // 누가 신고했는지는 관리자 화면에도 나오지 않는다
    expect(JSON.stringify(item)).not.toContain(a.id);

    expect(await resolveReport(visitor, PASSWORD, item, 'keep')).toBe('ok');
    expect(await seenBy(visitor)).toBe(true);
    expect((await queue(visitor)).some((i) => i.id === post.id)).toBe(false);
    // 처리한 신고는 다시 세지 않고, 같은 사람이 또 신고하지도 못한다
    expect(await reportPost(a.client, { ...target, reason: 'content' })).toBe('already');
    expect(await reportPost((await anonymous()).client, { ...target, reason: 'content' })).toBe('reported');
    expect(await seenBy(visitor)).toBe(true);
  });

  it('오늘의 질문 글도 신고하고, 관리자가 지우면 글과 신고가 같이 사라진다', async () => {
    const author = await anonymous();
    const post = await createPost(author.client, { nickname: '답한이', topic: '오늘 기분은?', content: '광고입니다', bgm: null });
    const reporter = await anonymous();

    expect(await reportPost(reporter.client, { board: 'posts', postId: post.id, reason: 'spam' })).toBe('reported');
    expect((await queue(visitor)).find((i) => i.id === post.id)).toMatchObject({ board: 'posts', topic: '오늘 기분은?', title: null, hiddenAt: null });

    expect(await resolveReport(visitor, PASSWORD, { board: 'posts', id: post.id }, 'delete')).toBe('ok');
    expect((await listPosts(visitor)).some((p) => p.id === post.id)).toBe(false);
    expect((await queue(visitor)).some((i) => i.id === post.id)).toBe(false);
    expect(await reportPost(reporter.client, { board: 'posts', postId: post.id, reason: 'etc' })).toBe('missing');
  });

  it('댓글도 신고한다: 3건이면 가려져 관리자 목록에 달린 글과 함께 오르고, 문제없음이면 다시 보이고, 삭제하면 지워진다', async () => {
    const author = await anonymous();
    const post = await createFreePost(author.client, { nickname: '글쓴이', title: '댓글 신고 시험', content: '내용' });
    const commenter = await anonymous();
    const comment = await addComment(commenter.client, 'free_posts', post.id, { nickname: '댓글러', content: '나쁜 댓글' }, post.userId);
    const target = { board: 'comments', postId: comment.id } as const;

    expect(await reportPost(commenter.client, { ...target, reason: 'content' })).toBe('own');
    const reporters = [await anonymous(), await anonymous(), await anonymous()];
    expect(await reportPost(reporters[0].client, { ...target, reason: 'content' })).toBe('reported');
    expect(await reportPost(reporters[0].client, { ...target, reason: 'content' })).toBe('already');
    expect(await reportPost(reporters[1].client, { ...target, reason: 'nickname' })).toBe('reported');
    expect(await reportPost(reporters[2].client, { ...target, reason: 'spam' })).toBe('hidden');

    expect((await listComments(visitor, 'free_posts', post.id)).map((c) => c.id)).not.toContain(comment.id);
    expect((await listComments(commenter.client, 'free_posts', post.id)).map((c) => c.id)).toContain(comment.id);
    const item = (await queue(visitor)).find((i) => i.id === comment.id);
    expect(item).toMatchObject({ board: 'comments', nickname: '댓글러', content: '나쁜 댓글', parent: '댓글 신고 시험', title: null, hiddenAt: expect.any(String) });
    expect(item?.reports).toHaveLength(3);

    expect(await resolveReport(visitor, PASSWORD, { board: 'comments', id: comment.id }, 'keep')).toBe('ok');
    expect((await listComments(visitor, 'free_posts', post.id)).map((c) => c.id)).toContain(comment.id);
    expect((await queue(visitor)).some((i) => i.id === comment.id)).toBe(false);

    expect(await reportPost(author.client, { ...target, reason: 'etc' })).toBe('reported');
    expect(await resolveReport(visitor, PASSWORD, { board: 'comments', id: comment.id }, 'delete')).toBe('ok');
    expect((await listComments(commenter.client, 'free_posts', post.id)).map((c) => c.id)).not.toContain(comment.id);
    expect(await reportPost(author.client, { ...target, reason: 'etc' })).toBe('missing');
  });

  it('신고 표는 직접 읽고 쓰지 못하고, 관리자 비밀번호는 서버 키로만 정한다', async () => {
    const someone = await anonymous();
    expect((await someone.client.from('reports').select('id')).error).not.toBeNull();
    expect((await someone.client.from('reports').insert({ reporter_id: someone.id, post_id: crypto.randomUUID(), reason: 'etc' })).error).not.toBeNull();
    expect((await someone.client.rpc('admin_set_password', { p_password: 'hacked-1234' })).error).not.toBeNull();
    expect((await visitor.rpc('admin_set_password', { p_password: 'hacked-1234' })).error).not.toBeNull();
    // 로그인하지 않으면 신고하지 못한다 (앱은 익명 계정을 먼저 만든다)
    expect((await visitor.rpc('report_post', { p_board: 'posts', p_post_id: crypto.randomUUID(), p_reason: 'etc' })).error).not.toBeNull();
  });

  it('비밀번호를 5번 틀리면 맞는 비밀번호도 잠시 막고, 비밀번호를 다시 정하면 풀린다', async () => {
    for (let i = 0; i < 5; i++) expect((await loadReportQueue(visitor, `wrong-${i}`)).status).toBe('wrong');
    expect((await loadReportQueue(visitor, PASSWORD)).status).toBe('locked');
    expect(await resolveReport(visitor, PASSWORD, { board: 'posts', id: crypto.randomUUID() }, 'keep')).toBe('locked');

    await team.rpc('admin_set_password', { p_password: PASSWORD });
    expect((await loadReportQueue(visitor, PASSWORD)).status).toBe('ok');
  });
});
