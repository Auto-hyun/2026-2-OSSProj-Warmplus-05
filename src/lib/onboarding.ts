import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * 첫 화면(카카오 로그인·게스트 로그인 → 닉네임). 화면 전체가 지금 단계를 함께 본다:
 * 사용 안내(SpotlightTour)는 첫 화면이 끝난(done) 뒤에만 저절로 열린다 (components/onboarding/OnboardingGate.tsx)
 */
export type GatePhase = 'checking' | 'login' | 'nickname' | 'done';

let phase: GatePhase = 'checking';
const listeners = new Set<() => void>();

export function getGatePhase(): GatePhase {
  return phase;
}

export function setGatePhase(next: GatePhase): void {
  if (next === phase) return;
  phase = next;
  listeners.forEach((listener) => listener());
}

export function subscribeGate(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 이 기기에서 누구로 시작했는지: 게스트면 'guest', 카카오 회원이면 회원 id */
export const ONBOARDED_KEY = 'omok:onboarded';
export const GUEST = 'guest';

/** 아직 시작하지 않았거나 저장소를 못 쓰면 null */
export function readOnboarded(): string | null {
  try {
    return localStorage.getItem(ONBOARDED_KEY);
  } catch {
    return null;
  }
}

export function markOnboarded(who: string): void {
  try {
    localStorage.setItem(ONBOARDED_KEY, who);
  } catch {}
}

/** 로그아웃: 다시 열면 첫 화면(카카오 로그인·게스트 로그인)부터 보이게 한다 */
export function forgetOnboarded(): void {
  try {
    localStorage.removeItem(ONBOARDED_KEY);
  } catch {}
}

/** 사용 안내를 봤는지 남기는 키 (홈, 지도). 이름을 바꾸면 모두 다시 보게 된다 */
export const TOUR_KEYS = { home: 'tour-home-v1', map: 'tour-map-v1' } as const;

/** 다른 기기에서 이미 시작한 계정: 이 기기에서도 사용 안내를 본 것으로 한다 */
export function markToursSeen(): void {
  try {
    for (const key of Object.values(TOUR_KEYS)) localStorage.setItem(key, '1');
  } catch {}
}

/** 계정에 저장된 닉네임. 처음 가입한 계정이면 null, 불러오지 못하면 throw */
export async function fetchAccountNickname(supabase: SupabaseClient): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').select('nickname').maybeSingle();
  if (error) throw error;
  return (data as { nickname: string | null } | null)?.nickname ?? null;
}
