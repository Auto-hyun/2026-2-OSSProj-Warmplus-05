'use client';

import Image from 'next/image';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { toast } from '@/components/ui/Toast';
import { readOnboarded } from '@/lib/onboarding';
import { isSharedTestVisit } from '@/lib/sharedTest';
import { getBrowserStore } from '@/lib/storage/useApp';
import { accountOf, startKakaoLogin, type Account } from '@/lib/supabase/kakao';
import { useSupabase } from '@/lib/supabase/useSupabase';

const noopSubscribe = () => () => {};

/**
 * 공유 링크로 와서 테스트를 마친 사람: 결과를 보여 주기 전에 카카오로 가입한다 (결과는 이미 이 기기에 저장돼 있어 다녀와도 그대로).
 * 가입하고 돌아오면 바로 결과. 닉네임은 앱으로 들어갈 때 첫 화면이 묻는다.
 * 이 기기에서 이미 시작한 사람(게스트·회원)이나 Supabase가 없는 환경(로컬 개발)은 바로 결과를 본다
 */
export function SharedSignup({ children }: { children: ReactNode }) {
  const supabase = useSupabase();
  const shared = useSyncExternalStore(noopSubscribe, () => isSharedTestVisit(window.location.pathname), () => false);
  const onboarded = useSyncExternalStore(noopSubscribe, readOnboarded, () => 'server');
  const [account, setAccount] = useState<Account | null>(null);
  const [busy, setBusy] = useState(false);
  const needsCheck = Boolean(supabase) && shared && onboarded === null;

  useEffect(() => {
    if (!supabase || !needsCheck) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setAccount(accountOf(data.session?.user));
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setAccount(accountOf(session?.user)));
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [supabase, needsCheck]);

  if (!needsCheck || account?.kind === 'kakao') return children;
  if (account === null) return <div className="min-h-[60dvh]" />;

  async function signUp() {
    if (!supabase) return;
    setBusy(true);
    try {
      await startKakaoLogin(supabase, window.location.href, getBrowserStore().getState().profile.nickname);
    } catch (error) {
      console.error('[kakao] 로그인을 시작하지 못함', error);
      toast('지금은 카카오 로그인을 할 수 없어요. 잠시 뒤에 다시 해 주세요.', { tone: 'error' });
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100dvh-56px-env(safe-area-inset-top))] flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] text-center">
      <Image src="/village/friends-row.webp" alt="" width={635} height={164} className="h-auto w-[280px] max-w-full" />
      <h2 className="mt-4 text-[24px] font-bold text-cocoa-900">결과가 나왔어요!</h2>
      <p className="mt-2 text-sm leading-relaxed break-keep text-taupe-500">
        카카오로 가입하면 바로 결과를 볼 수 있어요.
        <br />
        결과는 내 기록에 남아 언제든 다시 볼 수 있어요.
      </p>
      <button
        type="button"
        onClick={signUp}
        disabled={busy}
        className="mt-8 flex h-[52px] w-full max-w-[340px] items-center justify-center rounded-2xl bg-[#FEE500] text-base font-bold text-[#191919] transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        {busy ? '카카오로 가는 중…' : '카카오로 가입하고 결과 보기'}
      </button>
    </div>
  );
}
