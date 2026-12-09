import type { SupabaseClient } from '@supabase/supabase-js';
import { reasonLabel, type ReportBoard } from '@/lib/reports';

/**
 * 숨은 관리자 화면(/admin)이 쓰는 서버 함수들 (20261203120000_reports.sql).
 * 비밀번호는 서버(DB)가 매번 확인하고, 이 기기에는 화면을 연 동안 메모리에만 둔다
 */
export type AdminDenied = 'wrong' | 'locked' | 'unset';

export const ADMIN_DENIED_MESSAGE: Record<AdminDenied, string> = {
  wrong: '비밀번호가 맞지 않아요.',
  locked: '비밀번호를 여러 번 틀려서 잠겼어요. 10분 뒤에 다시 해 주세요.',
  unset: '관리자 비밀번호가 아직 정해지지 않았어요.',
};

export type AdminReport = { reason: string; memo: string | null; createdAt: string };

/** 처리하지 않은 신고가 있는 글 또는 댓글 하나 */
export type AdminItem = {
  board: ReportBoard;
  id: string;
  nickname: string;
  /** 자유게시판 글 제목 */
  title: string | null;
  /** 오늘의 질문 글의 질문 */
  topic: string | null;
  /** 댓글이 달린 글 (자유게시판 글 제목 또는 오늘의 질문 글 앞부분) */
  parent?: string | null;
  content: string;
  createdAt: string;
  /** 신고가 3건 모여 자동으로 가려진 시각 */
  hiddenAt: string | null;
  reports: AdminReport[];
};

export async function loadReportQueue(
  supabase: SupabaseClient,
  password: string,
): Promise<{ status: 'ok'; items: AdminItem[] } | { status: AdminDenied }> {
  const { data, error } = await supabase.rpc('admin_report_queue', { p_password: password });
  if (error) throw new Error('신고 목록을 불러오지 못했어요.');
  return data;
}

/** keep: 문제없음 (가렸던 것이면 다시 보인다) / delete: 글이나 댓글을 지운다 */
export async function resolveReport(
  supabase: SupabaseClient,
  password: string,
  item: Pick<AdminItem, 'board' | 'id'>,
  action: 'keep' | 'delete',
): Promise<'ok' | AdminDenied> {
  const { data, error } = await supabase.rpc('admin_resolve_report', { p_password: password, p_board: item.board, p_post_id: item.id, p_action: action });
  if (error) throw new Error('처리하지 못했어요. 잠시 뒤 다시 해 주세요.');
  return data.status;
}

type Count = { id: string | null; count: number };

/** 대시보드 탭 숫자 (20261205120000_admin_dashboard.sql). 팀 기기는 모두 뺀 값 */
export type AdminDashboard = {
  teamDevices: number;
  /** 회원가입한 사용자: 모든 계정 = 카카오 회원 + 게스트 (20261209103000_admin_dashboard_guests.sql). 계정과 기기를 잇는 기록이 없어 팀원 계정도 들어 있다 */
  members: number;
  kakaoMembers: number;
  /** 예전 게스트 로그인으로 글·좋아요 등을 쓸 때 생긴 익명 계정 */
  guestMembers: number;
  /** 그중 오늘(한국 시간) 생긴 계정 수 */
  membersToday: number;
  totals: { devices: number; engaged: number; returning: number; today: number };
  /** 최근 14일, 오래된 날부터. bounced: 그날 처음 와서 기록이 하나뿐인 기기 */
  daily: { day: string; devices: number; newDevices: number; bounced: number }[];
  funnel: { name: string; devices: number; count: number }[];
  tests: Count[];
  moods: Count[];
  songKinds: Count[];
  paths: { path: string; devices: number }[];
};

export async function loadDashboard(
  supabase: SupabaseClient,
  password: string,
): Promise<({ status: 'ok' } & AdminDashboard) | { status: AdminDenied }> {
  const { data, error } = await supabase.rpc('admin_dashboard', { p_password: password });
  if (error) throw new Error('대시보드를 불러오지 못했어요.');
  return data;
}

/** '부적절한 글 2 · 부적절한 닉네임 1': 많이 나온 이유부터 (댓글이면 '부적절한 댓글') */
export function summarizeReasons(reports: AdminReport[], board?: ReportBoard): string {
  const counts = new Map<string, number>();
  for (const r of reports) counts.set(reasonLabel(r.reason, board), (counts.get(reasonLabel(r.reason, board)) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([label, n]) => `${label} ${n}`)
    .join(' · ');
}

type SongTaskCounts = {
  total: number;
  done: number;
  failed: number;
  composing: number;
  /** 맡긴 지 10분이 넘도록 만드는 중: 화면을 닫아 끝을 확인하지 못한 작업 */
  left: number;
};

/** 작곡 탭: 실시간 작곡 기록 (20261206230000_live_songs.sql). 누가 만들었는지는 기록에 없다 */
export type AdminSongTasks = {
  today: SongTaskCounts;
  /** 오늘까지 7일 */
  week: SongTaskCounts;
  /** 최근 7일에 완성한 곡이 걸린 평균 시간(초). 완성한 곡이 없으면 null */
  seconds: number | null;
  /** 최근 실패 30건, 최근 것이 앞. 실패한 작곡은 곡 풀 노래로 대신 줬다 */
  failures: { at: string; kind: 'words' | 'test'; mood: string; card: string | null; reason: string | null; detail: string | null }[];
  /** 최근 작업 20건, 최근 것이 앞 */
  recent: {
    at: string;
    kind: 'words' | 'test';
    mood: string;
    card: string | null;
    variation: string | null;
    state: 'composing' | 'done' | 'failed' | 'left';
    seconds: number | null;
  }[];
};

export async function loadSongTasks(
  supabase: SupabaseClient,
  password: string,
): Promise<({ status: 'ok' } & AdminSongTasks) | { status: AdminDenied }> {
  const { data, error } = await supabase.rpc('admin_song_tasks', { p_password: password });
  if (error) throw new Error('작곡 기록을 불러오지 못했어요.');
  return data;
}
