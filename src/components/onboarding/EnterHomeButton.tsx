'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { KakaoSymbol } from '@/components/me/AccountCard';
import { toast } from '@/components/ui/Toast';
import { getBrowserStore } from '@/lib/storage/useApp';
import { startKakaoLogin } from '@/lib/supabase/kakao';
import { useSupabase } from '@/lib/supabase/useSupabase';

/**
 * 공유 링크·게스트로 처음 온 사람의 카카오 로그인 버튼 (테스트 결과 화면, 노래 완성 화면): 로그인이 끝나면 홈으로 돌아온다.
 * 첫 화면과 같은 카카오 버튼 모양 (노란 바탕, 검은 말풍선, "카카오 로그인"). 위에 로그인하면 더 쓸 수 있다는 한 줄.
 * Supabase가 없는 환경(로컬 개발)에서는 바로 홈으로 간다
 */
export function EnterHomeButton() {
  const supabase = useSupabase();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function enter() {
    if (!supabase) {
      router.push('/');
      return;
    }
    setBusy(true);
    try {
      await startKakaoLogin(supabase, `${window.location.origin}/`, getBrowserStore().getState().profile.nickname);
    } catch (error) {
      console.error('[kakao] 로그인을 시작하지 못함', error);
      toast('지금은 카카오 로그인을 할 수 없어요. 잠시 뒤에 다시 해 주세요.', { tone: 'error' });
      setBusy(false);
    }
  }

  return (
    <>
    <p className="mb-2 text-center text-sm break-keep text-taupe-500">더 많은 심리테스트는 로그인하고 만나 볼 수 있어요</p>
    <button
      type="button"
      onClick={enter}
      disabled={busy}
      className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] text-base font-semibold text-black/85 active:brightness-95 disabled:opacity-60"
    >
      <KakaoSymbol />
      {busy ? '카카오로 가는 중…' : '카카오 로그인'}
    </button>
    </>
  );
}
