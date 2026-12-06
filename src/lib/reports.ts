import type { SupabaseClient } from '@supabase/supabase-js';
import { ensureUserId } from '@/lib/supabase/browser';

/** 신고 이유 (DB reports.reason의 허용 목록과 같다: 20261203120000_reports.sql) */
export const REPORT_REASONS = [
  { value: 'nickname', label: '부적절한 닉네임' },
  { value: 'content', label: '부적절한 글' },
  { value: 'spam', label: '광고·도배' },
  { value: 'privacy', label: '개인정보 노출' },
  { value: 'etc', label: '기타' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['value'];
/** 신고하는 것: 오늘의 질문 글(posts) / 자유게시판 글(free_posts) / 두 게시판 글의 댓글(comments) */
export type ReportBoard = 'posts' | 'free_posts' | 'comments';
/** reported 접수 / hidden 접수했고 신고가 3건 모여 가렸다 / already 이미 신고함 / own 내 것 / missing 지워진 글·댓글 */
export type ReportResult = 'reported' | 'hidden' | 'already' | 'own' | 'missing';

export const REPORT_MEMO_MAX = 300;

/** 신고 이유 이름. 댓글 신고에서는 '부적절한 글' 대신 '부적절한 댓글' */
export function reasonLabel(reason: string, board?: ReportBoard): string {
  if (reason === 'content' && board === 'comments') return '부적절한 댓글';
  return REPORT_REASONS.find((r) => r.value === reason)?.label ?? '기타';
}

/** 글이나 댓글을 신고한다 (postId: 댓글이면 댓글 id). 한 사람이 한 번만 신고하도록 계정이 없으면 익명 계정을 만든다 */
export async function reportPost(
  supabase: SupabaseClient,
  report: { board: ReportBoard; postId: string; reason: ReportReason; memo?: string },
): Promise<ReportResult> {
  await ensureUserId(supabase);
  const { data, error } = await supabase.rpc('report_post', {
    p_board: report.board,
    p_post_id: report.postId,
    p_reason: report.reason,
    p_memo: report.memo?.trim().slice(0, REPORT_MEMO_MAX) || null,
  });
  if (error) throw new Error('신고하지 못했어요. 잠시 뒤 다시 해 주세요.');
  return data as ReportResult;
}

/** 신고한 뒤 보여 줄 말. 몇 건이 모이면 가려지는지는 알리지 않는다 (몰려서 신고하는 것을 부추기지 않게) */
export function reportMessage(result: ReportResult, board?: ReportBoard): string {
  const target = board === 'comments' ? '댓글' : '글';
  switch (result) {
    case 'already':
      return `이미 신고한 ${target}이에요.`;
    case 'own':
      return `내 ${target}은 신고할 수 없어요.`;
    case 'missing':
      return `이미 지워진 ${target}이에요.`;
    default:
      return '신고했어요. 운영진이 확인할게요.';
  }
}
