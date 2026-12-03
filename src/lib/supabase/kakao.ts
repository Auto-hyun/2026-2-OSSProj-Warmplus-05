import { isAuthImplicitGrantRedirectError, type SupabaseClient, type User } from '@supabase/supabase-js';
import { claimNickname } from '@/lib/nickname';

/**
 * 카카오 로그인 (Supabase Auth의 kakao 제공자). 설정 순서는 docs/kakao-login.md
 * 글쓰기용 익명 계정과는 따로인 카카오 계정으로 로그인한다: 이메일을 주지 않아도 되는 대신,
 * 로그인 전에 이 기기에서 익명으로 쓴 글은 카카오 계정으로 옮겨지지 않는다.
 * (익명 계정에 이어 붙이는 방식은 Supabase가 인증된 이메일을 요구해서 쓰지 않는다)
 */

/** 마이페이지에 보여 줄 계정. anonymous: 글을 쓰며 생긴 익명 계정이 있다 */
export type Account = { kind: 'guest'; anonymous: boolean } | { kind: 'kakao'; nickname: string | null };

export function accountOf(user: User | null | undefined): Account {
  const kakao = user?.identities?.find((identity) => identity.provider === 'kakao');
  if (!user || user.is_anonymous || !kakao) return { kind: 'guest', anonymous: Boolean(user?.is_anonymous) };
  const data = { ...user.user_metadata, ...kakao.identity_data };
  const nickname = [data.name, data.full_name, data.preferred_username].find((v): v is string => typeof v === 'string' && v.trim() !== '');
  return { kind: 'kakao', nickname: nickname?.trim() ?? null };
}

/**
 * 카카오 로그인 화면으로 보낸다. 실패하면 오류를 던진다.
 * nickname: 이 기기의 닉네임. 게스트로 글을 쓰며 생긴 익명 계정이 그 이름을 맡고 있으면, 로그인하기 전에 이 기기 몫으로 옮겨 둔다.
 * 카카오 계정은 익명 계정과 따로라서, 옮겨 두지 않으면 로그인한 뒤 내 이름을 다른 사람 이름으로 보고 맡지 못한다
 */
export async function startKakaoLogin(supabase: SupabaseClient, redirectTo: string, nickname: string | null = null): Promise<void> {
  if (nickname) await moveNicknameToDevice(supabase, nickname);
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo } });
  if (error) throw error;
}

/** 익명 계정이 맡은 이름을 이 기기 몫으로 옮긴다 (닉네임 명단의 claim_nickname). 못 옮겨도 로그인은 이어 간다 */
async function moveNicknameToDevice(supabase: SupabaseClient, nickname: string): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.is_anonymous) await claimNickname(supabase, nickname);
  } catch {}
}

export type KakaoReturn = 'none' | 'canceled' | 'failed';

let pending: Promise<KakaoReturn> | null = null;
let taken = false;

/**
 * 카카오에서 돌아온 결과. 성공하면 Supabase가 주소(#access_token=…)를 보고 세션을 저장하므로 알릴 것이 없다.
 * 페이지를 한 번 열 때 한 번만 알린다 (개발 모드의 effect 두 번 실행, 다른 화면에 갔다 돌아올 때는 'none')
 */
export async function finishKakaoLogin(supabase: SupabaseClient): Promise<KakaoReturn> {
  pending ??= handleReturn(supabase);
  const result = await pending;
  if (taken) return 'none';
  taken = true;
  return result;
}

async function handleReturn(supabase: SupabaseClient): Promise<KakaoReturn> {
  const { error } = await supabase.auth.initialize();
  if (!error || !isAuthImplicitGrantRedirectError(error)) return 'none';
  // 오류는 주소에 남아 있어서 지운다 (새로 고침해도 다시 알리지 않게). 보던 화면의 ?board=free 같은 값은 남긴다
  const url = new URL(window.location.href);
  for (const key of ['error', 'error_code', 'error_description']) url.searchParams.delete(key);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`);
  if (error.details?.error === 'access_denied') return 'canceled';
  console.error('[kakao] 로그인 실패', error);
  return 'failed';
}

/** 이 기기에서만 로그아웃 (다른 기기의 로그인은 그대로) */
export async function signOutHere(supabase: SupabaseClient): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}
