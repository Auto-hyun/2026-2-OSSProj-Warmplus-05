'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from '@/components/ui/Toast';
import { getBrowserStore } from '@/lib/storage/useApp';
import { startKakaoLogin } from '@/lib/supabase/kakao';
import { useSupabase } from '@/lib/supabase/useSupabase';

/**
 * 공유 링크로 처음 온 사람의 '홈으로 들어가기' (테스트 결과 화면, 노래 완성 화면): 카카오 로그인을 시작하고, 끝나면 홈으로 돌아온다.
 * Supabase가 없는 환경(로컬 개발)에서는 바로 홈으로 간다
 */
export function EnterHomeButton({ className }: { className: string }) {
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
    <button type="button" onClick={enter} disabled={busy} className={className}>
      {busy ? '카카오로 가는 중…' : '홈으로 들어가기'}
    </button>
  );
}
