import type { SupabaseClient } from '@supabase/supabase-js';
import { reasonLabel, reportMessage, reportPost } from './reports';

/** 로그인하지 않은 방문자: 세션이 없다 */
function visitor(rpcResult: { data: unknown; error: unknown }) {
  const signInAnonymously = vi.fn(async () => ({ data: { user: { id: 'guest' } }, error: null }));
  const rpc = vi.fn(async () => rpcResult);
  const client = { rpc, auth: { getSession: async () => ({ data: { session: null } }), signInAnonymously } };
  return { client: client as unknown as SupabaseClient, rpc, signInAnonymously };
}

describe('reportPost', () => {
  it('로그인하지 않았으면 익명 계정을 만든 뒤 신고한다 (한 사람이 한 글에 한 번만 세게)', async () => {
    const { client, rpc, signInAnonymously } = visitor({ data: 'hidden', error: null });
    await expect(reportPost(client, { board: 'posts', postId: 'p1', reason: 'content', memo: '   ' })).resolves.toBe('hidden');
    expect(signInAnonymously).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith('report_post', { p_board: 'posts', p_post_id: 'p1', p_reason: 'content', p_memo: null });
  });

  it('서버가 받지 못하면 다시 해 달라고 한다', async () => {
    const { client } = visitor({ data: null, error: { message: 'boom' } });
    await expect(reportPost(client, { board: 'free_posts', postId: 'p1', reason: 'etc' })).rejects.toThrow('신고하지 못했어요. 잠시 뒤 다시 해 주세요.');
  });
});

describe('신고 문구', () => {
  it('댓글을 신고하면 글 대신 댓글이라고 말한다', () => {
    expect(reportMessage('already', 'comments')).toBe('이미 신고한 댓글이에요.');
    expect(reportMessage('own', 'comments')).toBe('내 댓글은 신고할 수 없어요.');
    expect(reportMessage('missing', 'comments')).toBe('이미 지워진 댓글이에요.');
    expect(reportMessage('already', 'posts')).toBe('이미 신고한 글이에요.');
    expect(reasonLabel('content', 'comments')).toBe('부적절한 댓글');
    expect(reasonLabel('content', 'free_posts')).toBe('부적절한 글');
    expect(reasonLabel('spam', 'comments')).toBe('광고·도배');
  });
});
