'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { SparkleIcon } from '@phosphor-icons/react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { KakaoSymbol } from '@/components/me/AccountCard';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { claimNickname, NICKNAME_TAKEN, recommendNicknames, saveNickname, takenNicknames } from '@/lib/nickname';
import { fetchAccountNickname, getGatePhase, GUEST, markOnboarded, markToursSeen, readOnboarded, setGatePhase, subscribeGate } from '@/lib/onboarding';
import { memberIdOf, retry } from '@/lib/recordSync';
import { NICKNAME_MAX } from '@/lib/storage/store';
import { getBrowserStore } from '@/lib/storage/useApp';
import { accountOf, finishKakaoLogin, startKakaoLogin } from '@/lib/supabase/kakao';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { isSharedOpenPath, startFirstTest, startGuestTrial } from '@/lib/sharedTest';

/** 첫 화면이 덮지 않는 주소(와 그 아래): 첫 화면에서 여는 개인정보 처리방침, 링크로 받은 편지, 링크로 받은 테스트 노래 */
const OPEN_PATHS = ['/privacy', '/letter', '/song'];
const isOpenPath = (path: string) => OPEN_PATHS.some((open) => path === open || path.startsWith(`${open}/`));

const NOTICES = {
  canceled: { message: '카카오 로그인을 취소했어요.', tone: 'info' },
  failed: { message: '카카오 로그인을 하지 못했어요. 잠시 뒤에 다시 해 주세요.', tone: 'error' },
  unavailable: { message: '지금은 카카오 로그인을 할 수 없어요. 잠시 뒤에 다시 해 주세요.', tone: 'error' },
} as const;
type Notice = (typeof NOTICES)[keyof typeof NOTICES];

/** 닉네임을 정하고 들어갈 사람: 게스트('guest') 또는 카카오 회원 id, 입력칸에 미리 채워 둘 이름, 그 이름을 다른 사람이 쓰는지 */
type Entrant = { who: string; suggestion: string; taken?: boolean };

/** 추천받기: 다른 사람이 쓰는 이름을 걸러도 3개가 남게 넉넉히 만든다 */
const PICKS = 3;
const CANDIDATES = 9;

/** 감정 친구들 그림: 홈과 같은 크기 기준이라 홈에서 받은 그림을 다시 쓴다 */
/**
 * 첫 화면 배경 그림(1170x2532 아이폰 화면 비율)과, 그 맨 위 색(가운데·오른쪽 평균, 벽 위 서까래).
 * 사파리는 화면 맨 위 상태 표시줄 자리에는 웹 그림이 닿지 않고 위 가장자리 고정 요소의 바탕색으로 칠한다. 그 색을 그림 맨 위와 맞춰
 * 상태 표시줄 띠가 그림과 따로 떠 보이지 않게 하고, 그 아래로 그림에 서서히 녹인다 (Frame의 art)
 */
const LOGIN_ART = { src: '/village/screens/login-bg-v2.webp', width: 1170, height: 2532, top: '#cc8143' };

const FRIENDS = { src: '/village/friends.webp', width: 900, height: 625, sizes: '(max-width: 480px) 65vw, 312px' };

const noopSubscribe = () => () => {};

/** 카카오 닉네임을 닉네임 규칙(최대 12자)에 맞게 자른다 */
const clip = (name: string | null) => Array.from(name?.trim() ?? '').slice(0, NICKNAME_MAX).join('');

/**
 * 첫 화면: 카카오 로그인 → 처음이면 닉네임 → 홈 사용 안내. 게스트로 체험하기는 체험 테스트(내 인생 BGM)로 바로 간다 (lib/sharedTest).
 * - 이 기기에서 시작한 사람(게스트 또는 그 회원)은 다시 묻지 않는다 (lib/onboarding의 기기 표시)
 * - 카카오 회원이 이 기기에서 처음이면 계정에 닉네임이 있는지 본다. 있으면 다른 기기에서 이미 시작한 계정이라
 *   닉네임을 묻지 않고 사용 안내도 본 것으로 한다. 없으면(처음 가입) 카카오 닉네임을 채워 둔 닉네임 화면
 * - 앱 화면 위에 덮어서, 카카오에서 돌아오면 보던 화면이 그대로 있다. Supabase가 없으면(로컬 개발) 덮지 않는다
 */
export function OnboardingGate() {
  const supabase = useSupabase();
  const pathname = usePathname();
  const router = useRouter();
  const phase = useSyncExternalStore(subscribeGate, getGatePhase, () => 'checking' as const);
  const onboarded = useSyncExternalStore(noopSubscribe, readOnboarded, () => null);
  const [entrant, setEntrant] = useState<Entrant | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // 공유 링크로 온 테스트와 그 결과로 맡긴 노래 화면은 첫 화면 없이 (카카오 로그인은 결과·노래 아래 카카오 로그인 버튼에서, components/onboarding/EnterHomeButton)
  const sharedTest = useSyncExternalStore(noopSubscribe, () => isSharedOpenPath(pathname), () => false);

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
        // 회원으로 시작한 기기면 막지 않는다: 만료된 로그인을 네트워크 때문에 새로 받지 못해 세션이 잠깐 안 보이는 경우다.
        // 로그아웃하면 표시를 지우므로(AccountCard) 그때는 다시 첫 화면이 뜬다.
        // 게스트로 시작한 기기는 막는다: 게스트는 체험 테스트만 쓰고, 나머지는 카카오로 로그인하고 쓴다
        if (device !== null && device !== GUEST) {
          setGatePhase('done');
          return;
        }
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
      const deviceNickname = getBrowserStore().getState().profile.nickname;
      if (accountNickname !== null) {
        // 게스트로 쓰던 기기에서 처음 로그인했는데 계정 닉네임이 이 기기 닉네임과 같다: 기록 맞추기(RecordSync)가 기기 닉네임을
        // 계정에 먼저 올렸을 수 있다. 이 기기에서 맡아 둔 이름을 계정으로 옮기고, 그사이 다른 사람이 맡은 이름이면 새 이름을 정한다
        if (device === GUEST && accountNickname === deviceNickname) {
          const claimed = await claimNickname(client, accountNickname);
          if (!active || seen !== memberId) return;
          if (claimed === 'taken') {
            setEntrant({ who: memberId, suggestion: accountNickname, taken: true });
            setGatePhase('nickname');
            return;
          }
        }
        // 다른 기기에서 이미 시작한 계정: 닉네임을 묻지 않고, 사용 안내도 다시 띄우지 않는다 (done보다 먼저 남긴다)
        markToursSeen();
        markOnboarded(memberId);
        setGatePhase('done');
      } else if (deviceNickname !== null) {
        // 게스트로 쓰던 기기: 쓰던 닉네임이 계정으로 올라간다. 이 기기에서 맡아 둔 이름도 계정으로 옮기는데,
        // 그사이 다른 사람이 맡은 이름이면 새 이름을 정한다 (확인하지 못하면 막지 않는다)
        const claimed = await claimNickname(client, deviceNickname);
        if (!active || seen !== memberId) return;
        if (claimed === 'taken') {
          setEntrant({ who: memberId, suggestion: deviceNickname, taken: true });
          setGatePhase('nickname');
          return;
        }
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

  // 회원으로 시작한 기기면 로그인을 확인하는 동안에는 가리지 않는다 (게스트로 시작한 기기는 가린다)
  const covering = phase === 'login' || phase === 'nickname' || (phase === 'checking' && (onboarded === null || onboarded === GUEST));
  if (!supabase || !covering || isOpenPath(pathname) || sharedTest) return null;

  function enter(who: string) {
    markOnboarded(who);
    setGatePhase('done');
  }

  // 카카오로 처음 가입한 사람: 닉네임을 정하면 홈 대신 체험 테스트를 한 번 하고, 결과 아래 홈으로 가기로 홈에 간다
  // (게스트로 쓰던 이름을 다시 정하는 경우와, 공유 링크·게스트 체험으로 이미 테스트를 하고 온 사람은 그대로 홈)
  function enterNew(who: string, retaken: boolean) {
    enter(who);
    const first = retaken ? null : startFirstTest();
    if (first) router.push(first);
  }

  if (phase === 'nickname' && entrant) {
    return (
      <NicknameScreen
        key={entrant.who}
        supabase={supabase}
        suggestion={entrant.suggestion}
        taken={entrant.taken ?? false}
        onSaved={() => enterNew(entrant.who, entrant.taken ?? false)}
      />
    );
  }

  async function login() {
    if (!supabase) return;
    setNotice(null);
    try {
      // 로그인하고 나면 지금 보던 화면으로 돌아온다 (Supabase Redirect URLs의 /** 에 들어간다)
      const { origin, pathname: path, search } = window.location;
      await startKakaoLogin(supabase, `${origin}${path}${search}`, getBrowserStore().getState().profile.nickname);
    } catch (error) {
      console.error('[kakao] 로그인을 시작하지 못함', error);
      setNotice(NOTICES.unavailable);
    }
  }

  // 게스트는 닉네임 없이 체험 테스트로 바로 간다 (그 테스트와 결과로 맡긴 노래 화면만 첫 화면이 가리지 않는다)
  function tryAsGuest() {
    router.push(startGuestTrial());
  }

  return (
    <Frame label="온사이드 아웃 시작하기" art={LOGIN_ART}>
      {/* 제목과 감정 친구들은 배경 그림 안에 있다. 화면에는 안 보이게 두고 스크린 리더만 읽는다 */}
      <h1 className="sr-only">온사이드 아웃</h1>
      <p className="sr-only">지금 내 마음을 노래로</p>

      {phase === 'login' ? (
        <div className="mt-auto pt-8">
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
          <button
            type="button"
            onClick={tryAsGuest}
            className="mt-3 flex h-12 w-full items-center justify-center rounded-xl border border-cream-line bg-surface text-[15px] font-semibold text-cocoa-900 active:brightness-95"
          >
            게스트로 체험하기
          </button>
          {/* 버튼 두 개만 두고, 그 아래에 개인정보 처리방침 */}
          <Link href="/privacy" className="mx-auto mt-4 block w-fit px-2 py-1 text-xs text-taupe-500 underline underline-offset-2">
            개인정보 처리방침
          </Link>
        </div>
      ) : (
        // 로그인을 확인하는 동안: 버튼 자리만 비워 둔다
        <div aria-hidden className="mt-auto h-[112px] pt-8" />
      )}
    </Frame>
  );
}

/**
 * 닉네임 정하기: 이야기 광장에 보이는 이름 (내 정보에서 바꿀 수 있다). 다른 사람이 쓰는 이름은 쓸 수 없다.
 * taken: 미리 채운 이름을 이미 다른 사람이 쓴다 (게스트로 쓰던 이름을 그사이 다른 사람이 맡은 경우)
 */
function NicknameScreen({ supabase, suggestion, taken, onSaved }: { supabase: SupabaseClient; suggestion: string; taken: boolean; onSaved: () => void }) {
  const [name, setName] = useState(suggestion);
  const [error, setError] = useState<'invalid' | 'taken' | null>(taken ? 'taken' : null);
  const [saving, setSaving] = useState(false);
  const [picks, setPicks] = useState<string[] | null>(null);
  const [recommending, setRecommending] = useState(false);

  function choose(next: string) {
    setName(next);
    setError(null);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    const result = await saveNickname(supabase, getBrowserStore(), name);
    setSaving(false);
    if (result === 'ok') onSaved();
    else setError(result);
  }

  async function recommend() {
    setRecommending(true);
    const candidates = recommendNicknames(CANDIDATES);
    const others = await takenNicknames(supabase, candidates);
    setPicks(candidates.filter((candidate) => !others.has(candidate)).slice(0, PICKS));
    setRecommending(false);
  }

  return (
    <Frame label="닉네임 정하기">
      <form onSubmit={save} className="my-auto flex flex-col items-center text-center">
        <Image {...FRIENDS} alt="" draggable={false} className="h-auto w-[46%] max-w-[220px] select-none" />
        <h1 className="mt-6 text-[24px] font-bold text-cocoa-900">너의 이름이 뭐야?</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-taupe-500">내 정보에서 언제든 바꿀 수 있어요.</p>
        <input
          aria-label="닉네임"
          value={name}
          onChange={(e) => choose(e.target.value)}
          placeholder={`최대 ${NICKNAME_MAX}자`}
          autoComplete="nickname"
          enterKeyHint="done"
          // 16px 미만이면 아이폰이 입력할 때 화면을 확대한다
          className="mt-6 h-12 w-full rounded-2xl border border-cream-line bg-surface px-4 text-center text-[16px] text-cocoa-900"
        />
        <button
          type="button"
          onClick={recommend}
          disabled={recommending}
          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-cream-line bg-cream px-4 text-[13px] font-semibold text-taupe-500 active:bg-black/5 disabled:opacity-60"
        >
          <SparkleIcon size={14} weight="fill" aria-hidden />
          추천받기
        </button>
        {picks && (
          <div role="group" aria-label="추천 닉네임" className="mt-3 flex flex-wrap justify-center gap-2">
            {picks.map((pick) => (
              <button
                key={pick}
                type="button"
                onClick={() => choose(pick)}
                className={cn(
                  'h-9 rounded-full border px-3.5 text-sm active:brightness-95',
                  pick === name.trim() ? 'border-leaf-600 bg-leaf-600/10 font-semibold text-leaf-600' : 'border-cream-line bg-surface text-cocoa-900',
                )}
              >
                {pick}
              </button>
            ))}
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error === 'taken' ? NICKNAME_TAKEN : `이름은 1~${NICKNAME_MAX}자로 적어 주세요.`}
          </p>
        )}
        {/* 확인하는 동안 두 번 눌리는 건 save()가 막는다. disabled로 막으면 잠깐 회색이 됐다 돌아와 깜빡인다 */}
        <Button type="submit" className="mt-4 w-full">
          시작하기
        </Button>
      </form>
    </Frame>
  );
}

/**
 * 앱 화면 전체를 덮는 첫 화면 틀 (사용 안내 z-[60]보다 위).
 * art: 화면 전체에 깔 배경 그림 (아이폰 화면 비율, 위쪽에 제목·친구들, 아래쪽은 버튼 자리). 스크롤해도 제자리에 있다
 */
function Frame({ label, art, children }: { label: string; art?: typeof LOGIN_ART; children: ReactNode }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-bg motion-safe:animate-[omok-fade_0.2s_ease-out]"
      // 그림이 있으면 틀 바탕색도 그림 맨 위 색으로: 사파리가 상태 표시줄 자리를 이 색으로 칠한다
      style={art ? { backgroundColor: art.top } : undefined}
    >
      {art && (
        <>
          <Image
            src={art.src}
            alt=""
            width={art.width}
            height={art.height}
            preload
            sizes="100vw"
            draggable={false}
            className="pointer-events-none fixed inset-0 -z-10 h-full w-full object-cover object-top select-none"
          />
          {/* 위 가장자리 띠(사파리가 색을 읽는 얇은 요소는 10px 넘어야 한다)와, 그 아래로 그림에 녹는 흐려지는 띠 */}
          <span aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-3" style={{ backgroundColor: art.top }} />
          <span
            aria-hidden
            className="pointer-events-none fixed inset-x-0 top-3 h-24"
            style={{ background: `linear-gradient(${art.top}, ${art.top}00)` }}
          />
        </>
      )}
      <div className="mx-auto flex min-h-full max-w-[480px] flex-col px-6 pt-[calc(env(safe-area-inset-top)+32px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
        {children}
      </div>
    </div>
  );
}
