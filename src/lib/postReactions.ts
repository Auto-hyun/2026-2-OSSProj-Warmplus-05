import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReportBoard } from '@/lib/reports';
import { currentUserId, ensureUserId } from '@/lib/supabase/browser';

/**
 * 이야기 광장 글의 좋아요와 댓글 (Supabase post_likes, post_comments: 20261206150000_post_reactions.sql).
 * 로그인 없이 익명 계정으로도 누르고 쓴다. 누가 좋아요했는지는 본인만 보고, 글마다 개수만 온다 (post_reactions)
 */

/** 글이 있는 곳: 오늘의 질문(posts) / 자유게시판(free_posts) */
export type PostBoard = ReportBoard;

/** 글 하나의 좋아요·댓글 수와 지금 계정이 좋아요했는지 */
export type Reaction = { likes: number; comments: number; liked: boolean };

export type PostComment = { id: string; userId: string; nickname: string; content: string; createdAt: string };

export const COMMENT_MAX = 300;
/** 한 글에서 불러오는 댓글 수 (오래된 것부터) */
export const COMMENT_LIMIT = 200;

type CommentRow = { id: string; user_id: string; nickname: string; content: string; created_at: string };

const COMMENT_COLUMNS = 'id, user_id, nickname, content, created_at';

/** 글을 가리키는 칸: 오늘의 질문 글은 post_id, 자유게시판 글은 free_post_id */
const postColumn = (board: PostBoard) => (board === 'posts' ? 'post_id' : 'free_post_id');
const postRef = (board: PostBoard, id: string): { post_id?: string; free_post_id?: string } => (board === 'posts' ? { post_id: id } : { free_post_id: id });

const toComment = (row: CommentRow): PostComment => ({
  id: row.id,
  userId: row.user_id,
  nickname: row.nickname,
  content: row.content,
  createdAt: row.created_at,
});

/** 올릴 수 있는 댓글인지. 문제가 있으면 이유를, 괜찮으면 null */
export function validateComment(content: string): string | null {
  const length = Array.from(content.trim()).length;
  if (length < 1) return '댓글을 적어 주세요.';
  if (length > COMMENT_MAX) return `댓글은 ${COMMENT_MAX}자까지예요.`;
  return null;
}

/** 글들의 좋아요·댓글 수 (한 번에 100개까지) */
export async function fetchReactions(supabase: SupabaseClient, board: PostBoard, ids: string[]): Promise<Map<string, Reaction>> {
  const { data, error } = await supabase.rpc('post_reactions', { p_board: board, p_ids: ids });
  if (error) throw new Error('좋아요를 불러오지 못했어요.');
  return new Map((data as ({ id: string } & Reaction)[]).map(({ id, ...reaction }) => [id, reaction]));
}

export async function likePost(supabase: SupabaseClient, board: PostBoard, id: string): Promise<void> {
  await ensureUserId(supabase);
  const { error } = await supabase.from('post_likes').insert(postRef(board, id));
  // 23505: 이미 누른 글 (다른 탭에서 누른 경우), 23503: 그사이 지워진 글
  if (error?.code === '23503') throw new Error('지워진 글이에요.');
  if (error && error.code !== '23505') throw new Error('좋아요를 누르지 못했어요.');
}

export async function unlikePost(supabase: SupabaseClient, board: PostBoard, id: string): Promise<void> {
  const userId = await currentUserId(supabase);
  if (!userId) return;
  const { error } = await supabase.from('post_likes').delete().eq(postColumn(board), id).eq('user_id', userId);
  if (error) throw new Error('좋아요를 취소하지 못했어요.');
}

/** 글의 댓글, 오래된 것부터 */
export async function listComments(supabase: SupabaseClient, board: PostBoard, postId: string): Promise<PostComment[]> {
  const { data, error } = await supabase
    .from('post_comments')
    .select(COMMENT_COLUMNS)
    .eq(postColumn(board), postId)
    .order('created_at', { ascending: true })
    .limit(COMMENT_LIMIT);
  if (error) throw new Error('댓글을 불러오지 못했어요.');
  return (data as CommentRow[]).map(toComment);
}

/** 댓글 올리기. 올릴 수 없는 댓글이면 서버에 보내기 전에 이유를 담아 throw */
export async function addComment(supabase: SupabaseClient, board: PostBoard, postId: string, comment: { nickname: string; content: string }): Promise<PostComment> {
  const problem = validateComment(comment.content);
  if (problem) throw new Error(problem);
  await ensureUserId(supabase);
  const { data, error } = await supabase
    .from('post_comments')
    .insert({ ...postRef(board, postId), nickname: comment.nickname.trim(), content: comment.content.trim() })
    .select(COMMENT_COLUMNS)
    .single();
  if (error?.code === '23503') throw new Error('지워진 글이에요.');
  if (error) throw new Error('댓글을 올리지 못했어요. 잠시 뒤에 다시 해 주세요.');
  return toComment(data as CommentRow);
}

export async function deleteComment(supabase: SupabaseClient, id: string): Promise<void> {
  // 지울 수 없는 댓글이면 오류 없이 0개가 지워진다: 지운 줄을 돌려받아 확인한다
  const { data, error } = await supabase.from('post_comments').delete().eq('id', id).select('id');
  if (error || !data?.length) throw new Error('댓글을 지우지 못했어요.');
}
