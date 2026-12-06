import { createClient } from '@supabase/supabase-js';
import type { MoodId } from '@/data/moods';

/**
 * 실시간 작곡 기록 (song_tasks 테이블). 서버에서만 쓴다 (비밀 키).
 * 관리자 화면의 '작곡' 탭이 이 기록으로 성공·실패 수와 실패한 까닭을 보여 준다.
 * 누가 만들었는지는 남기지 않는다 (계정·기기·IP 없음). 기록을 남기지 못해도 작곡은 계속한다
 */
export type TaskInfo = {
  kind: 'words' | 'test';
  mood: MoodId;
  /** 고른 스타일 카드·변주와 Suno에 보낸 스타일 문장. 고르기 전에 막혔으면 null */
  card: string | null;
  variation: string | null;
  style: string | null;
};

export type SongLog = {
  /** Suno에 맡겼다 (taskId: Suno 작업 번호) */
  started(task: TaskInfo & { taskId: string }): Promise<void>;
  /** 맡기지 못해 곡 풀 노래를 대신 줬다 */
  rejected(task: TaskInfo & { reason: string; detail: string | null }): Promise<void>;
  /** 곡을 받아 저장소로 옮겼다 */
  done(taskId: string): Promise<void>;
  /** 맡긴 뒤에 실패해 곡 풀 노래를 대신 줬다 */
  failed(taskId: string, reason: string, detail: string | null): Promise<void>;
};

const TABLE = 'song_tasks';

/** 저장소 설정이 없으면 아무것도 남기지 않는다 */
export function songLog(): SongLog {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const db = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  const now = () => new Date().toISOString();

  async function write(query: (client: NonNullable<typeof db>) => PromiseLike<{ error: unknown }>) {
    if (!db) return;
    try {
      const { error } = await query(db);
      if (error) throw error;
    } catch (error) {
      console.error('[songs] 작곡 기록을 남기지 못했어요', error);
    }
  }

  return {
    started: ({ taskId, ...task }) => write((c) => c.from(TABLE).insert({ ...task, task_id: taskId, status: 'composing' })),
    rejected: (task) => write((c) => c.from(TABLE).insert({ ...task, status: 'failed', finished_at: now() })),
    done: (taskId) => write((c) => c.from(TABLE).update({ status: 'done', finished_at: now() }).eq('task_id', taskId)),
    // 이미 곡을 준 작업을 뒤늦은 확인(다른 탭)이 실패로 덮어쓰지 않게, 만드는 중인 것만 바꾼다
    failed: (taskId, reason, detail) =>
      write((c) => c.from(TABLE).update({ status: 'failed', reason, detail, finished_at: now() }).eq('task_id', taskId).eq('status', 'composing')),
  };
}
