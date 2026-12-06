// @vitest-environment node
/**
 * 실제 Supabase(로컬 `supabase start`)에 붙여 보는 좋아요·댓글 시험. 평소 `npm test`에서는 건너뛴다.
 * SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_KEY=<publishable key> npx vitest run lib/postReactions.integration
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createFreePost } from './freeBoard';
import { addComment, deleteComment, fetchReactions, likeComment, likePost, listComments, unlikeComment, unlikePost } from './postReactions';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_KEY;

const newClient = () => createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

describe.skipIf(!url || !key)('좋아요·댓글 (Supabase 연결)', () => {
  // 건너뛸 때도 describe 본문은 실행되므로, 연결은 시험 직전에 만든다
  let owner: SupabaseClient;
  let alice: SupabaseClient;
  let bob: SupabaseClient;
  let guest: SupabaseClient;
  let postId: string;
  let ownerId: string;
  beforeAll(async () => {
    [owner, alice, bob, guest] = [newClient(), newClient(), newClient(), newClient()];
    const post = await createFreePost(owner, { nickname: '글주인', title: '오늘 힘들었어요', content: '그냥 들어 줘요' });
    [postId, ownerId] = [post.id, post.userId];
  });

  it('좋아요는 한 사람이 한 번만 세고, 누가 눌렀는지는 본인만 안다', async () => {
    await likePost(alice, 'free_posts', postId);
    await likePost(alice, 'free_posts', postId); // 두 번 눌러도 하나
    await likePost(bob, 'free_posts', postId);

    expect((await fetchReactions(alice, 'free_posts', [postId])).get(postId)).toEqual({ likes: 2, comments: 0, liked: true, previews: [] });
    expect((await fetchReactions(guest, 'free_posts', [postId])).get(postId)).toEqual({ likes: 2, comments: 0, liked: false, previews: [] });

    const { data } = await bob.from('post_likes').select('user_id');
    expect(data).toHaveLength(1);

    await unlikePost(alice, 'free_posts', postId);
    expect((await fetchReactions(bob, 'free_posts', [postId])).get(postId)).toMatchObject({ likes: 1, liked: true });
  });

  it('댓글은 로그인 안 한 사람도 읽고, 쓴 사람과 시각은 서버가 정한다. 계정 번호 대신 내 댓글·글쓴이 댓글인지만 온다', async () => {
    const c = await addComment(alice, 'free_posts', postId, { nickname: ' 앨리스 ', content: ' 토닥토닥 ' }, ownerId);
    expect(c).toMatchObject({ nickname: '앨리스', content: '토닥토닥', mine: true, byAuthor: false, likes: 0 });
    const seen = await listComments(guest, 'free_posts', postId);
    expect(seen.find((x) => x.id === c.id)).toEqual({ ...c, createdAt: expect.any(String), mine: false });
    expect((await listComments(alice, 'free_posts', postId)).find((x) => x.id === c.id)).toMatchObject({ mine: true });
    const mineByOwner = await addComment(owner, 'free_posts', postId, { nickname: '글주인', content: '고마워요' }, ownerId);
    expect((await listComments(guest, 'free_posts', postId)).find((x) => x.id === mineByOwner.id)).toMatchObject({ byAuthor: true });
    await deleteComment(owner, mineByOwner.id);
    expect((await fetchReactions(guest, 'free_posts', [postId])).get(postId)).toMatchObject({ comments: 1 });

    // 남의 계정 id로 쓰거나, 댓글을 고칠 수 없다
    const { data: row } = await alice.from('post_comments').select('user_id').eq('id', c.id).single();
    const forged = await bob.from('post_comments').insert({ free_post_id: postId, nickname: '밥', content: '가짜', user_id: (row as { user_id: string }).user_id });
    expect(forged.error).not.toBeNull();
    const edited = await alice.from('post_comments').update({ content: '고침' }).eq('id', c.id).select('id');
    expect(edited.error).not.toBeNull();
  });

  it('남의 댓글은 못 지우지만, 글쓴이는 내 글에 달린 댓글을 지운다', async () => {
    const c = await addComment(alice, 'free_posts', postId, { nickname: '앨리스', content: '지워질 댓글' }, ownerId);
    await expect(deleteComment(bob, c.id)).rejects.toThrow('댓글을 지우지 못했어요.');
    await deleteComment(owner, c.id);
    expect((await listComments(guest, 'free_posts', postId)).map((x) => x.id)).not.toContain(c.id);
  });

  it('글을 지우면 좋아요와 댓글도 같이 지워진다', async () => {
    const post = await createFreePost(owner, { nickname: '글주인', title: '잠깐 쓴 글', content: '곧 지울게요' });
    await likePost(alice, 'free_posts', post.id);
    await addComment(alice, 'free_posts', post.id, { nickname: '앨리스', content: '안녕' }, post.userId);
    await owner.from('free_posts').delete().eq('id', post.id);

    expect((await fetchReactions(guest, 'free_posts', [post.id])).get(post.id)).toEqual({ likes: 0, comments: 0, liked: false, previews: [] });
    await expect(likePost(alice, 'free_posts', post.id)).rejects.toThrow('지워진 글이에요.');
  });

  it('오늘의 질문 글에도 따로 센다', async () => {
    const { data } = await owner.from('posts').insert({ nickname: '글주인', content: '오늘의 답' }).select('id').single();
    const id = (data as { id: string }).id;
    await likePost(bob, 'posts', id);
    expect((await fetchReactions(bob, 'posts', [id])).get(id)).toEqual({ likes: 1, comments: 0, liked: true, previews: [] });
    // 다른 게시판 이름으로 물으면 세지 않는다
    expect((await fetchReactions(bob, 'free_posts', [id])).get(id)).toEqual({ likes: 0, comments: 0, liked: false, previews: [] });
  });

  it('댓글 좋아요는 한 사람이 한 번, 카드에 보일 댓글은 좋아요 많은 순서(같으면 먼저 쓴 순서)로 앞부분만 온다', async () => {
    const post = await createFreePost(owner, { nickname: '글주인', title: '댓글 순서', content: '어떤 댓글이 먼저?' });
    const first = await addComment(alice, 'free_posts', post.id, { nickname: '앨리스', content: '먼저 쓴 댓글' }, post.userId);
    const second = await addComment(bob, 'free_posts', post.id, { nickname: '밥', content: '나중 댓글 '.repeat(20) }, post.userId);
    expect((await fetchReactions(guest, 'free_posts', [post.id])).get(post.id)?.previews.map((p) => p.id)).toEqual([first.id, second.id]);

    await likeComment(alice, second.id);
    await likeComment(alice, second.id); // 두 번 눌러도 하나
    const { previews } = (await fetchReactions(guest, 'free_posts', [post.id])).get(post.id)!;
    expect(previews.map((p) => p.id)).toEqual([second.id, first.id]);
    expect(Array.from(previews[0].content)).toHaveLength(80);
    expect((await listComments(alice, 'free_posts', post.id)).find((c) => c.id === second.id)).toMatchObject({ likes: 1, liked: true });
    expect((await listComments(bob, 'free_posts', post.id)).find((c) => c.id === second.id)).toMatchObject({ likes: 1, liked: false });
    expect((await bob.from('post_comment_likes').select('user_id')).data).toEqual([]);

    await unlikeComment(alice, second.id);
    expect((await listComments(alice, 'free_posts', post.id)).find((c) => c.id === second.id)).toMatchObject({ likes: 0, liked: false });
  });

  it('가린 댓글은 쓴 사람만 보고, 수와 카드 댓글에서도 빠진다', async () => {
    const post = await createFreePost(owner, { nickname: '글주인', title: '가린 댓글', content: '본문' });
    const c = await addComment(alice, 'free_posts', post.id, { nickname: '앨리스', content: '가려질 댓글' }, post.userId);
    for (const reporter of [bob, guest, newClient()]) {
      await reporter.auth.signInAnonymously();
      expect(await reporter.rpc('report_post', { p_board: 'comments', p_post_id: c.id, p_reason: 'content' }).then((r) => r.data)).toMatch(/reported|hidden/);
    }
    expect((await listComments(bob, 'free_posts', post.id)).map((x) => x.id)).not.toContain(c.id);
    expect((await bob.from('post_comments').select('id').eq('id', c.id)).data).toEqual([]);
    expect((await listComments(alice, 'free_posts', post.id)).map((x) => x.id)).toContain(c.id);
    expect((await fetchReactions(bob, 'free_posts', [post.id])).get(post.id)).toMatchObject({ comments: 0, previews: [] });
  });
});
