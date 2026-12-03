import type { SupabaseClient } from '@supabase/supabase-js';
import { poolSong, type PoolSong } from '@/lib/music/pool';
import { currentUserId, ensureUserId } from '@/lib/supabase/browser';

/**
 * Music Top 10: 곡 풀 노래의 좋아요 (Supabase song_likes). 로그인 없이 익명 계정으로도 누른다.
 * 누가 눌렀는지는 본인만 보고, 순위에는 곡별 개수만 온다 (song_ranking)
 */
export const TOP_SIZE = 10;

export type RankedSong = { song: PoolSong; likes: number };

/** 순위 행 중 곡 풀에 있는 곡만, TOP_SIZE곡까지 */
export function toRanking(rows: { song: string; likes: number }[]): RankedSong[] {
  return rows
    .flatMap((row) => {
      const song = poolSong(row.song);
      return song ? [{ song, likes: row.likes }] : [];
    })
    .slice(0, TOP_SIZE);
}

/** 순위에서 받아 오는 줄 수: 서버가 주는 최대(50). 곡 풀에 없는 이름(빠진 곡, 누가 일부러 넣은 가짜 이름)이 위를 차지해도 10곡을 채우도록 넉넉히 */
const RANKING_ROWS = 50;

export async function songRanking(supabase: SupabaseClient): Promise<RankedSong[]> {
  const { data, error } = await supabase.rpc('song_ranking', { max_count: RANKING_ROWS });
  if (error) throw new Error('순위를 불러오지 못했어요.');
  return toRanking(data as { song: string; likes: number }[]);
}

/** 내 계정이 좋아요한 곡(파일 이름). 계정이 없으면 빈 목록 */
export async function listMyLikes(supabase: SupabaseClient): Promise<Set<string>> {
  const userId = await currentUserId(supabase);
  if (!userId) return new Set();
  const { data, error } = await supabase.from('song_likes').select('song').eq('user_id', userId);
  if (error) throw new Error('좋아요를 불러오지 못했어요.');
  return new Set((data as { song: string }[]).map((row) => row.song));
}

export async function likeSong(supabase: SupabaseClient, song: string): Promise<void> {
  await ensureUserId(supabase);
  const { error } = await supabase.from('song_likes').insert({ song });
  // 23505: 이미 누른 곡 (다른 탭에서 누른 경우)
  if (error && error.code !== '23505') throw new Error('좋아요를 누르지 못했어요.');
}

export async function unlikeSong(supabase: SupabaseClient, song: string): Promise<void> {
  const userId = await currentUserId(supabase);
  if (!userId) return;
  const { error } = await supabase.from('song_likes').delete().eq('song', song).eq('user_id', userId);
  if (error) throw new Error('좋아요를 취소하지 못했어요.');
}
