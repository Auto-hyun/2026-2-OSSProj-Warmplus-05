'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { KakaoSymbol } from '@/components/me/AccountCard';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { fetchAccountNickname, getGatePhase, GUEST, markOnboarded, markToursSeen, readOnboarded, setGatePhase, subscribeGate } from '@/lib/onboarding';
import { memberIdOf, retry } from '@/lib/recordSync';
import { NICKNAME_MAX } from '@/lib/storage/store';
import { getBrowserStore } from '@/lib/storage/useApp';
import { accountOf, finishKakaoLogin, startKakaoLogin } from '@/lib/supabase/kakao';
import { useSupabase } from '@/lib/supabase/useSupabase';

/** 첫 화면이 덮지 않는 주소(와 그 아래): 첫 화면에서 여는 개인정보 처리방침, 친구가 공유 링크로 여는 키링 페이지 */
const OPEN_PATHS = ['/privacy', '/k'];
const isOpenPath = (path: string) => OPEN_PATHS.some((open) => path === open || path.startsWith(`${open}/`));

const NOTICES = {
  canceled: { message: '카카오 로그인을 취소했어요.', tone: 'info' },
  failed: { message: '카카오 로그인을 하지 못했어요. 잠시 뒤에 다시 해 주세요.', tone: 'error' },
  unavailable: { message: '지금은 카카오 로그인을 할 수 없어요. 잠시 뒤에 다시 해 주세요.', tone: 'error' },
} as const;
type Notice = (typeof NOTICES)[keyof typeof NOTICES];

/** 닉네임을 정하고 들어갈 사람: 게스트('guest') 또는 카카오 회원 id, 입력칸에 미리 채워 둘 이름 */
type Entrant = { who: string; suggestion: string };

/** 감정 친구들 그림: 홈과 같은 크기 기준이라 홈에서 받은 그림을 다시 쓴다 */
const FRIENDS = { src: '/village/friends.webp', width: 900, height: 625, sizes: '(max-width: 480px) 65vw, 312px' };

const noopSubscribe = () => () => {};

/** 카카오 닉네임을 닉네임 규칙(최대 12자)에 맞게 자른다 */
const clip = (name: string | null) => Array.from(name?.trim() ?? '').slice(0, NICKNAME_MAX).join('');

/**
 * 첫 화면: 카카오 로그인(아래에 작게 게스트 로그인) → 처음이면 닉네임 → 홈 사용 안내.
 * - 이 기기에서 시작한 사람(게스트 또는 그 회원)은 다시 묻지 않는다 (lib/onboarding의 기기 표시)
 * - 카카오 회원이 이 기기에서 처음이면 계정에 닉네임이 있는지 본다. 있으면 다른 기기에서 이미 시작한 계정이라
 *   닉네임을 묻지 않고 사용 안내도 본 것으로 한다. 없으면(처음 가입) 카카오 닉네임을 채워 둔 닉네임 화면
 * - 앱 화면 위에 덮어서, 카카오에서 돌아오면 보던 화면이 그대로 있다. Supabase가 없으면(로컬 개발) 덮지 않는다
 */
export function OnboardingGate() {
  const supabase = useSupabase();
  const pathname = usePathname();
  const phase = useSyncExternalStore(subscribeGate, getGatePhase, () => 'checking' as const);
  const onboarded = useSyncExternalStore(noopSubscribe, readOnboarded, () => null);
  const [entrant, setEntrant] = useState<Entrant | null>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (supabase === undefined) return;
    if (supabase === null) {
      setGatePhase('done');
      return;
    }
    const client = supabase;
    let active = true;
    /** 마지막으로 살펴본 회원 id (손님이면 null). 같은 회원 알림(토큰 갱신 등)이 다시 오면 건너뛴다 */
    let seen: string | null | undefined;

    async function follow(user: User | null) {
      const memberId = memberIdOf(user);
      if (memberId === seen) return;
      seen = memberId;
      const device = readOnboarded();
      if (!memberId) {
        // 이 기기에서 시작한 적이 있으면 막지 않는다: 게스트이거나, 회원인데 만료된 로그인을 네트워크 때문에 새로 받지 못해
        // 세션이 잠깐 안 보이는 경우다. 로그아웃하면 표시를 지우므로(AccountCard) 그때는 다시 첫 화면이 뜬다
        if (device !== null) {
          setGatePhase('done');
          return;
        }
        setAnonymous(Boolean(user?.is_anonymous));
        setGatePhase('login');
        // 첫 화면에서 카카오 로그인을 하다 취소·실패하고 돌아왔으면 알린다. 첫 화면이 뜨지 않으면(내 정보에서 로그인) 계정 카드가 알린다
        finishKakaoLogin(client).then((result) => {
          if (active && (result === 'canceled' || result === 'failed')) setNotice(NOTICES[result]);
        });
        return;
      }
      if (device === memberId) {
        setGatePhase('done');
        return;
      }
      setGatePhase('checking');
      let accountNickname: string | null;
      try {
        accountNickname = await retry(() => fetchAccountNickname(client));
      } catch {
        // 확인하지 못하면 막지 않는다. 표시를 남기지 않아 다음에 열 때 다시 확인한다
        if (active && seen === memberId) setGatePhase('done');
        return;
      }
      if (!active || seen !== memberId) return;
      if (accountNickname !== null) {
        // 다른 기기에서 이미 시작한 계정: 닉네임을 묻지 않고, 사용 안내도 다시 띄우지 않는다 (done보다 먼저 남긴다)
        markToursSeen();
        markOnboarded(memberId);
        setGatePhase('done');
      } else if (getBrowserStore().getState().profile.nickname !== null) {
        // 게스트로 쓰던 기기: 쓰던 닉네임이 계정으로 올라간다
        markOnboarded(memberId);
        setGatePhase('done');
      } else {
        const account = accountOf(user);
        setEntrant({ who: memberId, suggestion: account.kind === 'kakao' ? clip(account.nickname) : '' });
        setGatePhase('nickname');
      }
    }

    // 인증 알림 안에서 다른 Supabase 호출을 기다리면 멈출 수 있어 다음 차례로 미룬다 (RecordSync와 같다)
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        if (active) void follow(session?.user ?? null);
      }, 0);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  // 이 기기에서 시작한 적이 있으면 로그인을 확인하는 동안에는 가리지 않는다
  const covering = phase === 'login' || phase === 'nickname' || (phase === 'checking' && onboarded === null);
  if (!supabase || !covering || isOpenPath(pathname)) return null;

  function enter(who: string) {
    markOnboarded(who);
    setGatePhase('done');
  }

  if (phase === 'nickname' && entrant) return <NicknameScreen key={entrant.who} suggestion={entrant.suggestion} onSaved={() => enter(entrant.who)} />;

  async function login() {
    if (!supabase) return;
    setNotice(null);
    try {
      // 로그인하고 나면 지금 보던 화면으로 돌아온다 (Supabase Redirect URLs의 /** 에 들어간다)
      const { origin, pathname: path, search } = window.location;
      await startKakaoLogin(supabase, `${origin}${path}${search}`);
    } catch (error) {
      console.error('[kakao] 로그인을 시작하지 못함', error);
      setNotice(NOTICES.unavailable);
    }
  }

  function enterAsGuest() {
    if (getBrowserStore().getState().profile.nickname !== null) return enter(GUEST);
    setEntrant({ who: GUEST, suggestion: '' });
    setGatePhase('nickname');
  }

  return (
    <Frame label="온사이드 아웃 시작하기">
      <div className="my-auto flex flex-col items-center pt-4 text-center">
        <Image
          {...FRIENDS}
          alt=""
          draggable={false}
          className="h-auto w-[65%] max-w-[312px] select-none motion-safe:animate-[omok-bob_3.2s_ease-in-out_infinite] [filter:drop-shadow(0_8px_12px_rgba(80,55,20,0.18))]"
        />
        <h1 className="mt-7 text-[30px] font-bold text-cocoa-900">온사이드 아웃</h1>
        <p className="mt-2 text-[15px] text-taupe-500">지금 내 마음을 노래로</p>
      </div>

      {phase === 'login' ? (
        <div className="pt-8">
          {notice && (
            <p role={notice.tone === 'error' ? 'alert' : 'status'} className={cn('mb-3 text-center text-sm', notice.tone === 'error' ? 'text-danger' : 'text-taupe-500')}>
              {notice.message}
            </p>
          )}
          {/* 카카오 로그인 버튼 가이드: 노란 바탕(#FEE500), 검은 말풍선, "카카오 로그인" */}
          <button
            type="button"
            onClick={login}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] text-[15px] font-semibold text-black/85 active:brightness-95"
          >
            <KakaoSymbol />
            카카오 로그인
          </button>
          <p className="mt-2 text-center text-xs text-taupe-500">
            로그인하면{' '}
            <Link href="/privacy" className="underline underline-offset-2">
              개인정보 처리방침
            </Link>
            에 따라 기록을 계정에 저장해요.
          </p>
          {anonymous && <p className="mt-1 text-center text-xs text-taupe-500">로그인 전에 이 기기에서 쓴 글은 카카오 계정으로 옮겨지지 않아요.</p>}
          <button type="button" onClick={enterAsGuest} className="mx-auto mt-4 block px-3 py-2 text-[13px] text-ink-400 active:opacity-70">
            게스트 로그인
          </button>
        </div>
      ) : (
        // 로그인을 확인하는 동안: 버튼 자리만 비워 둔다
        <div aria-hidden className="h-[112px] pt-8" />
      )}
    </Frame>
  );
}

/** 닉네임 정하기: 이야기 광장에 보이는 이름 (내 정보에서 바꿀 수 있다) */
function NicknameScreen({ suggestion, onSaved }: { suggestion: string; onSaved: () => void }) {
  const [name, setName] = useState(suggestion);
  const [invalid, setInvalid] = useState(false);

  function save(e: FormEvent) {
    e.preventDefault();
    if (getBrowserStore().setNickname(name).ok) onSaved();
    else setInvalid(true);
  }

  return (
    <Frame label="닉네임 정하기">
      <form onSubmit={save} className="my-auto flex flex-col items-center text-center">
        <Image {...FRIENDS} alt="" draggable={false} className="h-auto w-[46%] max-w-[220px] select-none" />
        <h1 className="mt-6 text-[24px] font-bold text-cocoa-900">뭐라고 불러 줄까?</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-taupe-500">
          이야기 광장에도 이 이름으로 보여요.
          <br />
          내 정보에서 언제든 바꿀 수 있어요.
        </p>
        <input
          aria-label="닉네임"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setInvalid(false);
          }}
          placeholder={`${NICKNAME_MAX}자까지`}
          autoComplete="nickname"
          enterKeyHint="done"
          // 16px 미만이면 아이폰이 입력할 때 화면을 확대한다
          className="mt-6 h-12 w-full rounded-2xl border border-cream-line bg-surface px-4 text-center text-[16px] text-cocoa-900"
        />
        {invalid && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {`이름은 1~${NICKNAME_MAX}자로 적어 주세요.`}
          </p>
        )}
        <Button type="submit" className="mt-3 w-full">
          시작하기
        </Button>
      </form>
    </Frame>
  );
}

/** 앱 화면 전체를 덮는 첫 화면 틀 (사용 안내 z-[60]보다 위) */
function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-bg motion-safe:animate-[omok-fade_0.2s_ease-out]"
    >
      <div className="mx-auto flex min-h-full max-w-[480px] flex-col px-6 pt-[calc(env(safe-area-inset-top)+32px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
        {children}
      </div>
    </div>
  );
}
