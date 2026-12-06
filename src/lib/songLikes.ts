import type { SupabaseClient } from '@supabase/supabase-js';
import { knownSong, type KnownSong } from '@/lib/music/pool';
import { currentUserId, ensureUserId } from '@/lib/supabase/browser';

/**
 * Music Top 10: 작곡가가 올린 노래(Supabase shared_songs)의 좋아요. 로그인 없이 익명 계정으로도 누른다.
 * 같은 곡 풀 파일이라도 작곡가가 다르면 다른 노래다 (실시간으로 만든 곡은 곡마다 파일이 따로다).
 * 누가 눌렀는지는 본인만 보고, 순위에는 노래별 개수만 온다 (top_songs)
 */
export const TOP_SIZE = 10;

/**
 * 하트를 누를 노래. file: 곡 풀 파일 이름 (예: sad-3) 또는 실시간으로 만든 곡의 이름 (live-sad-{곡 id}).
 * id: 올라간 노래 (순위, 글·편지에 붙은 노래), own: 아직 안 올렸을 수 있는 내 노래의 작곡 때 이름 (처음 누를 때 이 이름으로 올린다)
 */
export type SongRef = { file: string } & ({ id: string } | { own: string });

/** 순위의 노래. title: 작곡 때 이름, maker: 작곡가의 지금 닉네임, mine: 지금 계정이 올린 노래인지 */
export type RankedSong = { id: string; song: KnownSong; title: string; maker: string | null; likes: number; mine: boolean };

type RankRow = { id: string; file: string; title: string; maker: string | null; likes: number; mine: boolean };

/** 순위 행 중 아는 곡(곡 풀 노래, 실시간으로 만든 곡)만, 서버가 준 순서대로 (몇 곡을 보여 줄지는 화면이 정한다) */
export function toRanking(rows: RankRow[]): RankedSong[] {
  return rows.flatMap(({ file, ...row }) => {
    const song = knownSong(file);
    return song ? [{ ...row, song }] : [];
  });
}

/** 하트를 받은 노래 전부, 많이 받은 노래부터 */
export async function songRanking(supabase: SupabaseClient): Promise<RankedSong[]> {
  const { data, error } = await supabase.rpc('top_songs');
  if (error) throw new Error('순위를 불러오지 못했어요.');
  return toRanking(data as RankRow[]);
}

/** 내 계정이 좋아요한 노래(id). 계정이 없으면 빈 목록 */
export async function listMyLikes(supabase: SupabaseClient): Promise<Set<string>> {
  const userId = await currentUserId(supabase);
  if (!userId) return new Set();
  const { data, error } = await supabase.from('shared_song_likes').select('song_id').eq('user_id', userId);
  if (error) throw new Error('좋아요를 불러오지 못했어요.');
  return new Set((data as { song_id: string }[]).map((row) => row.song_id));
}

/** 내 계정이 올린 노래: 곡 파일 → 노래 id (한 계정은 곡 파일 하나에 노래 하나). 계정이 없으면 빈 목록 */
export async function listMySharedSongs(supabase: SupabaseClient): Promise<Map<string, string>> {
  const userId = await currentUserId(supabase);
  if (!userId) return new Map();
  const { data, error } = await supabase.from('shared_songs').select('id, file').eq('user_id', userId);
  if (error) throw new Error('좋아요를 불러오지 못했어요.');
  return new Map((data as { id: string; file: string }[]).map((row) => [row.file, row.id]));
}

export async function likeSong(supabase: SupabaseClient, id: string): Promise<void> {
  await ensureUserId(supabase);
  const { error } = await supabase.from('shared_song_likes').insert({ song_id: id });
  // 23505: 이미 누른 노래 (다른 탭에서 누른 경우)
  if (error && error.code !== '23505') throw new Error('좋아요를 누르지 못했어요.');
}

export async function unlikeSong(supabase: SupabaseClient, id: string): Promise<void> {
  const userId = await currentUserId(supabase);
  if (!userId) return;
  const { error } = await supabase.from('shared_song_likes').delete().eq('song_id', id).eq('user_id', userId);
  if (error) throw new Error('좋아요를 취소하지 못했어요.');
}

/**
 * 내 노래를 올리고 그 노래 id를 돌려준다 (이미 올린 곡 파일이면 같은 노래). title: 작곡 때 이름, maker: 지금 닉네임.
 * deviceKey: 이 기기의 열쇠 (게스트로 올린 노래를 이 기기에서 카카오 로그인한 회원 계정으로 옮길 때 쓴다)
 */
export async function shareSong(supabase: SupabaseClient, file: string, title: string, maker: string, deviceKey: string): Promise<string> {
  await ensureUserId(supabase);
  const { data, error } = await supabase.rpc('share_song', { p_file: file, p_title: title, p_maker: maker, p_device_key: deviceKey });
  if (error || typeof data !== 'string') throw new Error('노래를 올리지 못했어요.');
  return data;
}

/** 회원으로 로그인한 기기에서: 이 기기에서 게스트로 올린 노래를 회원 계정으로 옮기고, 옮긴 개수를 돌려준다 (게스트면 0) */
export async function adoptGuestSongs(supabase: SupabaseClient, deviceKey: string): Promise<number> {
  const { data, error } = await supabase.rpc('adopt_guest_songs', { p_device_key: deviceKey });
  if (error) throw new Error('올린 노래를 옮기지 못했어요.');
  return data as number;
}

/** 닉네임을 바꾸면 올린 노래의 작곡가 이름도 바꾼다. 계정이 없으면 올린 노래도 없어서 할 일이 없다 */
export async function renameSongMaker(supabase: SupabaseClient, name: string): Promise<void> {
  if (!(await currentUserId(supabase))) return;
  const { error } = await supabase.rpc('rename_song_maker', { p_name: name });
  if (error) throw new Error('작곡가 이름을 바꾸지 못했어요.');
}
