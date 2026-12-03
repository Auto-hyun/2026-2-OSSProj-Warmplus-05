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
/** 신고하는 글이 있는 곳: 오늘의 질문(posts) / 자유게시판(free_posts) */
export type ReportBoard = 'posts' | 'free_posts';
/** reported 접수 / hidden 접수했고 신고가 3건 모여 글을 가렸다 / already 이미 신고함 / own 내 글 / missing 지워진 글 */
export type ReportResult = 'reported' | 'hidden' | 'already' | 'own' | 'missing';

export const REPORT_MEMO_MAX = 300;

export function reasonLabel(reason: string): string {
  return REPORT_REASONS.find((r) => r.value === reason)?.label ?? '기타';
}

/** 글을 신고한다. 한 사람이 한 글에 한 번만 신고하도록 계정이 없으면 익명 계정을 만든다 */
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
export function reportMessage(result: ReportResult): string {
  switch (result) {
    case 'already':
      return '이미 신고한 글이에요.';
    case 'own':
      return '내 글은 신고할 수 없어요.';
    case 'missing':
      return '이미 지워진 글이에요.';
    default:
      return '신고했어요. 운영진이 확인할게요.';
  }
}
