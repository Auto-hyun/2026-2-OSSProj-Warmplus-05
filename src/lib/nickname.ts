import type { SupabaseClient } from '@supabase/supabase-js';
import { NICKNAME_ADJECTIVES, NICKNAME_NOUNS } from '@/data/nicknames';
import { seededShuffle } from '@/lib/random';
import { renameSongMaker } from '@/lib/songLikes';
import { type AppStore, cleanName, isNicknameValid } from '@/lib/storage/store';

/**
 * 닉네임 명단 (supabase/migrations/20261201235900_nicknames.sql): 다른 사람과 같은 닉네임을 쓰지 않게 이름을 먼저 맡아 둔다.
 * 카카오 회원은 계정으로, 게스트는 이 기기의 열쇠로 맡는다. 한 번 맡은 이름은 이름을 바꿔도 내 것으로 남는다
 */

export const NICKNAME_TAKEN = '이미 다른 사람이 쓰는 이름이에요.';

/** 게스트가 맡은 이름의 주인 표시: 기기마다 만든 무작위 열쇠. 로그아웃해도 그대로 둔다 (이용 기록의 기기 id와는 따로) */
export const NICKNAME_KEY = 'omok:nickname-key';

/** 저장소를 못 쓰는 브라우저에서 이번 방문 동안 쓸 열쇠 */
let visitKey: string | undefined;

/** 이 기기의 열쇠. 게스트가 맡은 이름과 게스트로 올린 노래(Music Top 10)의 주인 표시로, 이 기기에서 카카오 로그인하면 회원 계정으로 넘어간다 */
export function deviceKey(): string {
  try {
    const saved = localStorage.getItem(NICKNAME_KEY);
    if (saved) return saved;
    const key = crypto.randomUUID();
    localStorage.setItem(NICKNAME_KEY, key);
    return key;
  } catch {
    return (visitKey ??= crypto.randomUUID());
  }
}

export type ClaimResult = 'ok' | 'taken' | 'unknown';

/** 이만큼 기다려도 답이 없으면 확인하지 못한 것으로 본다 (약한 네트워크에서 첫 화면·글쓰기가 멈춰 있지 않게) */
export const ANSWER_MS = 5000;

function withinAnswerTime<T>(request: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('닉네임 명단이 답하지 않아요')), ANSWER_MS);
  });
  return Promise.race([Promise.resolve(request).finally(() => clearTimeout(timer)), late]);
}

/** 이 이름을 내 이름으로 맡는다. 다른 사람이 맡은 이름이면 taken, 확인하지 못하면(오류·네트워크·늦은 답) unknown */
export async function claimNickname(supabase: SupabaseClient, name: string): Promise<ClaimResult> {
  try {
    const { data, error } = await withinAnswerTime(supabase.rpc('claim_nickname', { p_name: cleanName(name), p_device_key: deviceKey() }));
    if (error) return 'unknown';
    return data === true ? 'ok' : 'taken';
  } catch {
    return 'unknown';
  }
}

/** 이 이름들 가운데 다른 사람이 맡은 이름. 확인하지 못하면 빈 목록 */
export async function takenNicknames(supabase: SupabaseClient, names: string[]): Promise<Set<string>> {
  try {
    const { data, error } = await withinAnswerTime(supabase.rpc('taken_nicknames', { p_names: names, p_device_key: deviceKey() }));
    return new Set(error ? [] : (data as string[]));
  } catch {
    return new Set();
  }
}

/** 추천 닉네임: 서로 다른 꾸밈말과 낱말을 짝지어 count개 (24개까지) */
export function recommendNicknames(count: number, seed = Math.floor(Math.random() * 2 ** 32)): string[] {
  const nouns = seededShuffle(NICKNAME_NOUNS, seed + 1);
  return seededShuffle(NICKNAME_ADJECTIVES, seed)
    .slice(0, count)
    .map((adjective, i) => `${adjective} ${nouns[i]}`);
}

/**
 * 이름을 맡고 내 이름으로 저장한다. 1~12자가 아니면 invalid, 다른 사람이 쓰는 이름이면 taken.
 * 확인하지 못해도 저장한다: 첫 화면을 막지 않고, 글을 올릴 때 다시 맡는다
 */
export async function saveNickname(supabase: SupabaseClient | null, store: Pick<AppStore, 'setNickname'>, name: string): Promise<'ok' | 'invalid' | 'taken'> {
  if (!isNicknameValid(name)) return 'invalid';
  if (supabase && (await claimNickname(supabase, name)) === 'taken') return 'taken';
  store.setNickname(name);
  // Music Top 10에 올린 노래의 작곡가 이름도 바꾼다. 못 바꿔도 이름 저장은 그대로 둔다 (다음에 노래를 올릴 때 다시 맞춘다)
  if (supabase) renameSongMaker(supabase, cleanName(name)).catch(() => {});
  return 'ok';
}
