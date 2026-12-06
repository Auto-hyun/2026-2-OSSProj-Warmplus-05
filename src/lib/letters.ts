import type { SupabaseClient } from '@supabase/supabase-js';
import { knownSong, knownSongAt } from '@/lib/music/pool';
import { currentUserId, ensureUserId } from '@/lib/supabase/browser';

/**
 * 온기 우체국: 노래를 담은 편지 (Supabase letters). 로그인 없이 익명 계정으로도 보낸다.
 * 받는 사람은 링크(/letter?id=)로 그 편지 하나만 읽고(read_letter), 편지 목록은 보낸 사람만 본다
 */
export const LETTER_NAME_MAX = 12;
export const LETTER_CONTENT_MAX = 1000;
/** 서버가 받는 노래 이름 길이 (내 노래 이름 바꾸기와 같다) */
const SONG_TITLE_MAX = 30;

/** 같이 보낸 노래: 보낸 사람이 붙인 이름과 곡 주소. songId: Music Top 10에 올린 노래 (예전 편지면 null) */
export type LetterSong = { title: string; url: string; songId: string | null };

export type Letter = {
  id: string;
  to: string;
  from: string;
  content: string;
  song: LetterSong | null;
  createdAt: string;
};

/** 링크로 연 편지. mine: 지금 계정이 보낸 편지인지 */
export type OpenedLetter = Letter & { mine: boolean };

export type NewLetter = { to: string; from: string; content: string; song: LetterSong | null };

type LetterRow = {
  id: string;
  to_name: string;
  from_name: string;
  content: string;
  song: string | null;
  song_title: string | null;
  song_id: string | null;
  created_at: string;
};

const COLUMNS = 'id, to_name, from_name, content, song, song_title, song_id, created_at';
const LETTER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const length = (s: string) => Array.from(s.trim()).length;

export const isLetterId = (id: string) => LETTER_ID.test(id);
export const letterPath = (id: string) => `/letter?id=${id}`;

/** 보낼 수 있는 편지인지. 문제가 있으면 이유를, 괜찮으면 null */
export function validateLetter(letter: NewLetter): string | null {
  if (length(letter.to) < 1) return '받는 사람을 적어 주세요.';
  if (length(letter.to) > LETTER_NAME_MAX) return `받는 사람은 ${LETTER_NAME_MAX}자까지예요.`;
  if (length(letter.content) < 1) return '내용을 적어 주세요.';
  if (length(letter.content) > LETTER_CONTENT_MAX) return `내용은 ${LETTER_CONTENT_MAX}자까지예요.`;
  if (length(letter.from) < 1) return '보내는 사람을 적어 주세요.';
  if (length(letter.from) > LETTER_NAME_MAX) return `보내는 사람은 ${LETTER_NAME_MAX}자까지예요.`;
  if (letter.song && !knownSongAt(letter.song.url)) return '이 노래는 편지에 담을 수 없어요.';
  return null;
}

function toLetter(row: LetterRow): Letter {
  const song = row.song && row.song_title ? knownSong(row.song) : undefined;
  return {
    id: row.id,
    to: row.to_name,
    from: row.from_name,
    content: row.content,
    song: song ? { title: row.song_title!, url: song.url, songId: row.song_id ?? null } : null,
    createdAt: row.created_at,
  };
}

/** 편지 보내기. 보낼 수 없는 편지면 서버에 보내기 전에 이유를 담아 throw */
export async function sendLetter(supabase: SupabaseClient, letter: NewLetter): Promise<Letter> {
  const problem = validateLetter(letter);
  if (problem) throw new Error(problem);
  await ensureUserId(supabase);
  const { data, error } = await supabase
    .from('letters')
    .insert({
      to_name: letter.to.trim(),
      from_name: letter.from.trim(),
      content: letter.content.trim(),
      song: letter.song ? knownSongAt(letter.song.url)!.file : null,
      song_title: letter.song ? Array.from(letter.song.title.trim()).slice(0, SONG_TITLE_MAX).join('') : null,
      song_id: letter.song?.songId ?? null,
    })
    .select(COLUMNS)
    .single();
  if (error) throw new Error('편지를 보내지 못했어요. 잠시 뒤에 다시 해 주세요.');
  return toLetter(data as LetterRow);
}

/** 내 계정(익명 또는 카카오)으로 보낸 편지, 최근 것부터. 계정이 없으면 빈 목록 */
export async function listMyLetters(supabase: SupabaseClient): Promise<Letter[]> {
  const userId = await currentUserId(supabase);
  if (!userId) return [];
  const { data, error } = await supabase.from('letters').select(COLUMNS).eq('user_id', userId).order('created_at', { ascending: false });
  if (error) throw new Error('보낸 편지를 불러오지 못했어요.');
  return (data as LetterRow[]).map(toLetter);
}

/** 링크로 편지 하나 읽기. 없는 편지(지웠거나 주소가 틀림)면 null */
export async function readLetter(supabase: SupabaseClient, id: string): Promise<OpenedLetter | null> {
  if (!isLetterId(id)) return null;
  const { data, error } = await supabase.rpc('read_letter', { letter_id: id });
  if (error) throw new Error('편지를 불러오지 못했어요.');
  const row = (data as (LetterRow & { mine: boolean })[])[0];
  return row ? { ...toLetter(row), mine: row.mine } : null;
}

export async function deleteLetter(supabase: SupabaseClient, id: string): Promise<void> {
  // 지울 수 없는 편지면(다른 탭에서 로그인해 계정이 바뀐 경우 등) 오류 없이 0개가 지워진다: 지운 줄을 돌려받아 확인한다
  const { data, error } = await supabase.from('letters').delete().eq('id', id).select('id');
  if (error || !data?.length) throw new Error('편지를 지우지 못했어요.');
}
