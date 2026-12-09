// @vitest-environment node
/**
 * 20261203120000_reports.sql 신고 · 자동 가리기 · 관리자 함수 시험 (댓글 신고는 20261206190000_comment_reports_likes.sql). 평소 `npm test`에서는 건너뛴다.
 * 로컬 `supabase start` 뒤 (관리자 비밀번호를 시험용으로 바꾸므로 로컬 DB에서만):
 * SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_KEY=<publishable key> SUPABASE_TEST_SECRET=<secret key> npx vitest run supabase/reports
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DASHBOARD_SQL } from '@/components/admin/dashboardSql';
import { loadDashboard, loadReportQueue, loadSongTasks, resolveReport, type AdminDashboard, type AdminItem, type AdminSongTasks } from '@/lib/admin';
import { createPost, listPosts } from '@/lib/community';
import { createFreePost, listFreePosts, listMyFreePosts } from '@/lib/freeBoard';
import { songLog } from '@/lib/music/taskLog';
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

/**
 * 20261206230000_live_songs.sql의 작곡 기록(song_tasks)과 관리자 화면 작곡 탭 시험.
 * 관리자 비밀번호의 틀린 횟수·잠금은 DB에 하나뿐이라, 비밀번호를 쓰는 시험은 이 파일에 모아 차례로 돌린다 (파일끼리는 동시에 돈다)
 */
describe.skipIf(!url || !key || !secret)('작곡 기록과 관리자 화면의 작곡 탭 (Supabase 연결)', () => {
  // 건너뛸 때도 describe 본문은 실행되므로, 연결은 시험 직전에 만든다
  let team: SupabaseClient;
  let visitor: SupabaseClient;
  const sad = { kind: 'words' as const, mood: 'sad' as const, card: 'sad-jazz', variation: 'v-duo', style: 'instrumental, no vocals, blue slow jazz ballad' };

  async function tasks(): Promise<AdminSongTasks> {
    const result = await loadSongTasks(visitor, PASSWORD);
    if (result.status !== 'ok') throw new Error(`작곡 기록을 열지 못함: ${result.status}`);
    return result;
  }

  beforeAll(async () => {
    team = newClient(secret!);
    visitor = newClient();
    const { error } = await team.rpc('admin_set_password', { p_password: PASSWORD });
    if (error) throw error;
  });
  beforeEach(() => {
    // 서버(작곡 API)가 쓰는 설정
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', url!);
    vi.stubEnv('SUPABASE_SECRET_KEY', secret!);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('서버가 남긴 기록이 관리자 화면에 보인다: 오늘 맡긴 수, 완성·실패 수, 실패한 까닭', async () => {
    const run = crypto.randomUUID();
    const before = await tasks();
    const log = songLog();

    await log.started({ ...sad, taskId: `${run}-ok` });
    await log.done(`${run}-ok`);
    await log.started({ ...sad, taskId: `${run}-bad` });
    await log.failed(`${run}-bad`, '곡을 끝까지 만들지 못했어요.', `GENERATE_AUDIO_FAILED ${run}`);
    await log.rejected({ ...sad, kind: 'test', mood: 'angry', card: null, reason: 'Suno 크레딧이 부족해요. 충전한 뒤 다시 해 주세요.', detail: `Suno 응답 코드 429 ${run}` });
    await log.started({ ...sad, taskId: `${run}-wait` });

    const after = await tasks();
    expect(after.today.total - before.today.total).toBe(4);
    expect(after.today.done - before.today.done).toBe(1);
    expect(after.today.failed - before.today.failed).toBe(2);
    expect(after.today.composing - before.today.composing).toBe(1);
    expect(after.week.total - before.week.total).toBe(4);

    const mine = after.failures.filter((f) => f.detail?.endsWith(run));
    expect(mine).toEqual([
      { at: expect.any(String), kind: 'test', mood: 'angry', card: null, reason: 'Suno 크레딧이 부족해요. 충전한 뒤 다시 해 주세요.', detail: `Suno 응답 코드 429 ${run}` },
      { at: expect.any(String), kind: 'words', mood: 'sad', card: 'sad-jazz', reason: '곡을 끝까지 만들지 못했어요.', detail: `GENERATE_AUDIO_FAILED ${run}` },
    ]);
    // 최근 작업: 가장 최근 것이 앞 (방금 맡겨 만드는 중인 것)
    expect(after.recent[0]).toMatchObject({ kind: 'words', mood: 'sad', card: 'sad-jazz', variation: 'v-duo', state: 'composing', seconds: null });
  });

  it('이미 곡을 준 작업은 뒤늦은 실패 확인이 덮어쓰지 않는다', async () => {
    const taskId = `${crypto.randomUUID()}-late`;
    const log = songLog();
    await log.started({ ...sad, taskId });
    await log.done(taskId);
    await log.failed(taskId, '5분 안에 곡이 완성되지 않았어요.', null);

    const { data } = await team.from('song_tasks').select('status, reason').eq('task_id', taskId);
    expect(data).toEqual([{ status: 'done', reason: null }]);
  });

  it('맡긴 지 10분이 넘도록 만드는 중인 작업은 끝을 확인하지 못한 것(left)으로 센다', async () => {
    const taskId = `${crypto.randomUUID()}-left`;
    const before = await tasks();
    const { error } = await team.from('song_tasks').insert({ ...sad, task_id: taskId, status: 'composing', created_at: new Date(Date.now() - 11 * 60_000).toISOString() });
    expect(error).toBeNull();

    const after = await tasks();
    expect(after.week.left - before.week.left).toBe(1);
    expect(after.week.composing - before.week.composing).toBe(0);
  });

  it('방문자는 작곡 기록을 읽거나 쓸 수 없다', async () => {
    const guest = newClient();
    await guest.auth.signInAnonymously();
    for (const client of [visitor, guest]) {
      const read = await client.from('song_tasks').select('id').limit(1);
      expect(read.error !== null || read.data?.length === 0).toBe(true);
      expect((await client.from('song_tasks').insert({ ...sad, status: 'done' })).error).not.toBeNull();
    }
  });

  it('비밀번호가 틀리면 작곡 기록을 주지 않는다', async () => {
    expect(await loadSongTasks(visitor, 'nope')).toEqual({ status: 'wrong' });
  });
});

/** 관리자 화면 대시보드 탭의 회원 수 (20261209101500_admin_dashboard_members.sql, 20261209103000_admin_dashboard_guests.sql)와 숫자를 누르면 보이는 SQL (components/admin/dashboardSql.ts) */
describe.skipIf(!url || !key || !secret)('관리자 화면의 대시보드 탭 (Supabase 연결)', () => {
  let visitor: SupabaseClient;

  async function dashboard(): Promise<AdminDashboard> {
    const result = await loadDashboard(visitor, PASSWORD);
    if (result.status !== 'ok') throw new Error(`대시보드를 열지 못함: ${result.status}`);
    return result;
  }

  /** 카카오 회원 대신 이메일로 가입한 회원 (익명이 아닌 계정) */
  async function member() {
    const { data, error } = await newClient().auth.signUp({ email: `admin-${crypto.randomUUID()}@example.com`, password: 'password-1234' });
    if (error || !data.user) throw error ?? new Error('가입 실패');
  }

  /** 로컬 스택의 pg-meta(/pg/query)로 SQL을 SQL Editor처럼 그대로 돌린다. 줄마다 열 값만, 글자로 오는 정수(bigint)는 숫자로 */
  async function rows(query: string): Promise<unknown[][]> {
    const res = await fetch(`${url}/pg/query`, {
      method: 'POST',
      headers: { apikey: secret!, authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    if (!res.ok) throw new Error(`SQL을 돌리지 못함: ${await res.text()}`);
    const data: Record<string, unknown>[] = await res.json();
    return data.map((row) => Object.values(row).map((v) => (typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v)));
  }
  const sorted = (list: unknown[][]) => [...list].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

  beforeAll(async () => {
    visitor = newClient();
    const { error } = await newClient(secret!).rpc('admin_set_password', { p_password: PASSWORD });
    if (error) throw error;
  });

  it('회원가입한 사용자 수는 카카오 회원과 게스트(익명) 계정을 모두 세고, 나눠서도 준다', async () => {
    const before = await dashboard();
    await Promise.all([member(), anonymous(), anonymous()]);

    const after = await dashboard();
    expect(after.members - before.members).toBe(3);
    expect(after.kakaoMembers - before.kakaoMembers).toBe(1);
    expect(after.guestMembers - before.guestMembers).toBe(2);
    expect(after.membersToday - before.membersToday).toBe(3);
  });

  it('숫자를 누르면 보이는 SQL을 그대로 돌리면 대시보드와 같은 숫자가 나온다', async () => {
    // 팀 기기(관리자 화면을 연 기기), 사흘 전에 왔다가 오늘 또 온 기기, 첫 화면만 보고 나간 기기
    const [teamDevice, returning, bounced] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    // 앱은 기록 시각을 정하지 못하고 서버 키도 이용 기록에 쓰지 못해서 SQL로 넣는다
    await rows(`insert into events (device_id, name, props, created_at) values
      ('${teamDevice}', 'page_view', '{"path": "/admin"}', now()),
      ('${teamDevice}', 'test_complete', '{"testId": "team-only"}', now()),
      ('${returning}', 'page_view', '{"path": "/"}', now() - interval '3 days'),
      ('${returning}', 'page_view', '{"path": "/map?from=home"}', now()),
      ('${returning}', 'test_complete', '{"testId": "fluffy-friend", "resultId": "a"}', now()),
      ('${returning}', 'mood_record', '{"mood": "joy", "source": "daily"}', now()),
      ('${returning}', 'song_create', '{"kind": "test"}', now()),
      ('${bounced}', 'page_view', '{"path": "/"}', now())`);
    await member();

    const d = await dashboard();
    const t = d.totals;
    expect(await rows(DASHBOARD_SQL.members)).toEqual([[d.members, d.kakaoMembers, d.guestMembers, d.membersToday]]);
    expect(await rows(DASHBOARD_SQL.devices)).toEqual([[t.devices]]);
    expect(await rows(DASHBOARD_SQL.today)).toEqual([[t.today]]);
    expect(await rows(DASHBOARD_SQL.engaged)).toEqual([[t.engaged, t.devices - t.engaged]]);
    expect(await rows(DASHBOARD_SQL.returning)).toEqual([[t.returning, t.devices]]);
    // 최근 14일은 화면처럼 가장 최근 날부터
    expect(await rows(DASHBOARD_SQL.daily)).toEqual([...d.daily].reverse().map((x) => [x.day, x.devices, x.newDevices]));
    expect(sorted(await rows(DASHBOARD_SQL.funnel))).toEqual(sorted(d.funnel.map((f) => [f.name, f.devices])));
    expect(sorted(await rows(DASHBOARD_SQL.tests))).toEqual(sorted(d.tests.map((x) => [x.id, x.count])));
    expect(sorted(await rows(DASHBOARD_SQL.moods))).toEqual(sorted(d.moods.map((x) => [x.id, x.count])));
    expect(sorted(await rows(DASHBOARD_SQL.songKinds))).toEqual(sorted(d.songKinds.map((x) => [x.id, x.count])));
    // 많이 연 화면은 연 기기 수가 같은 화면끼리 순서가 정해져 있지 않아 기기 수만 견준다
    expect((await rows(DASHBOARD_SQL.paths)).map((r) => r[1])).toEqual(d.paths.map((x) => x.devices));
  });
});
