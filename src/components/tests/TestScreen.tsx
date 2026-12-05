'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeftIcon, CaretLeftIcon, CaretRightIcon, CheckIcon, DownloadSimpleIcon, ShareNetworkIcon } from '@phosphor-icons/react';
import { getTest, getTestResult, type PsychTest, type TestResult } from '@/data/tests';
import { useCompose } from '@/components/create/useCompose';
import { toast } from '@/components/ui/Toast';
import { shareLink } from '@/lib/share';
import { sharedTestUrl } from '@/lib/sharedTest';
import { saveResultCard } from './resultCard';
import { SharedSignup } from './SharedSignup';
import { FAMILY_FRIEND, studioArt } from '@/components/ui/FriendAvatar';
import { cn } from '@/lib/cn';
import { track } from '@/lib/events';
import { resultFor } from '@/lib/tests';
import { useApp, useStore } from '@/lib/storage/useApp';

/** 시안의 베이지 (보조 버튼·칩·진행 막대 바탕) */
const BEIGE = 'bg-[#f3ebdd]';

const primary =
  'flex h-[52px] w-full items-center justify-center rounded-2xl bg-leaf-600 text-base font-bold text-white transition-transform active:scale-[0.98] disabled:bg-line disabled:text-ink-400 disabled:active:scale-100';
const secondary = `flex h-11 w-full items-center justify-center rounded-2xl ${BEIGE} text-[15px] font-semibold text-cocoa-900 active:brightness-95`;

/** 심리테스트 (Figma): 시작 → 문항 → 결과. 주소에 ?result=가 있으면 그 결과를 바로 보여 준다 (마이페이지에서 다시 보기) */
export function TestScreen({ testId }: { testId: string }) {
  const test = getTest(testId)!;
  const resultId = useSearchParams().get('result');
  const result = resultId ? getTestResult(test, resultId) : undefined;

  return result ? <ResultView test={test} result={result} /> : <Runner key={resultId ?? 'new'} test={test} />;
}

/** 상단 바: 왼쪽 뒤로, 가운데 제목 */
function TestHeader({ title, back }: { title: string; back: string | (() => void) }) {
  const className = 'grid size-11 place-items-center rounded-full text-cocoa-900 active:bg-black/5';
  const icon = <ArrowLeftIcon size={24} aria-hidden />;
  return (
    <header className="sticky top-0 z-30 bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="grid h-14 grid-cols-[44px_1fr_44px] items-center px-3">
        {typeof back === 'string' ? (
          <Link href={back} aria-label="뒤로" className={className}>
            {icon}
          </Link>
        ) : (
          <button type="button" onClick={back} aria-label="뒤로" className={className}>
            {icon}
          </button>
        )}
        <h1 className="truncate text-center text-[17px] font-bold text-cocoa-900">{title}</h1>
        <span aria-hidden />
      </div>
    </header>
  );
}

/** 화면 몸통: 내용은 남은 높이 가운데(또는 위), 버튼은 맨 아래 */
function Body({ children, footer, align = 'center' }: { children: ReactNode; footer: ReactNode; align?: 'center' | 'top' }) {
  return (
    <div className="flex min-h-[calc(100dvh-56px-env(safe-area-inset-top))] flex-col px-6 pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className={cn('flex flex-1 flex-col', align === 'center' ? 'justify-center py-8' : 'pt-4 pb-8')}>{children}</div>
      <div className="flex flex-col gap-2.5">{footer}</div>
    </div>
  );
}

function Runner({ test }: { test: PsychTest }) {
  const router = useRouter();
  const store = useStore();
  const [started, setStarted] = useState(false);
  // 지금 보는 문항과 문항마다 고른 선택지 번호. 이전 문항으로 돌아가도 뒤 문항의 답은 남아서 '다음 문항'으로 다시 갈 수 있다
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  // 이 테스트를 전에 했으면 가장 최근 결과 (기록은 최근 것이 앞)
  const lastRecord = useApp((s) => s.tests.find((r) => r.testId === test.id) ?? null);
  const { busy, compose } = useCompose();
  const last = lastRecord ? getTestResult(test, lastRecord.resultId) : undefined;
  // 넘어가는 중 연타 방지
  const pending = useRef(false);
  // 고른 뒤 다음 문항으로 넘기는 타이머: 뒤로 가거나 화면을 떠나면(Next가 숨겨 둔다) 취소해야 넘어간 문항·결과 저장이 되살아나지 않는다
  const advance = useRef<ReturnType<typeof setTimeout>>(undefined);
  useLayoutEffect(
    () => () => {
      clearTimeout(advance.current);
      pending.current = false;
    },
    [],
  );

  if (!started) {
    return (
      <>
        <TestHeader title={test.title} back="/tests" />
        <Body
          footer={
            <button type="button" onClick={() => setStarted(true)} className={primary}>
              테스트 시작하기
            </button>
          }
        >
          {/* 아래 여백만큼 묶음 전체가 가운데에서 살짝 위로 (지난 결과가 있으면 그 카드만큼 제목이 더 올라간다) */}
          <div className="flex flex-col items-center pb-10 text-center">
            <Image src="/village/friends-row.webp" alt="" width={635} height={164} preload className={cn('h-auto max-w-full', last ? 'w-[280px]' : 'w-[340px]')} />
            <h2 className="mt-0.5 text-[36px] leading-tight font-bold break-keep text-cocoa-900">{test.title}</h2>
            <p className="mt-4 max-w-[260px] text-sm leading-relaxed break-keep text-taupe-500">{test.subtitle}</p>
            <p className={`mt-5 rounded-full ${BEIGE} px-4 py-1.5 text-[13px] font-semibold text-taupe-500`}>
              {test.questions.length}문항 · {test.minutes}분
            </p>
            {/* 전에 이 테스트를 했으면: 지난 결과와, 그 결과로 노래 만들기 (음악 공방의 '심리테스트로 만들기'는 이 숲으로 온다) */}
            {last && (
              <div className="mt-6 w-full max-w-[320px] rounded-2xl border border-cream-line bg-surface p-4 text-left">
                <p className="text-xs font-semibold text-taupe-500">지난번 결과</p>
                <Link href={`/tests/${test.id}?result=${last.id}`} className="mt-1.5 flex items-center gap-3 active:opacity-70">
                  <span className="text-3xl" aria-hidden>
                    {last.emoji}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold text-cocoa-900">{last.name}</span>
                    <span className="block text-[13px] leading-snug break-keep text-taupe-500">{last.summary}</span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => compose({ kind: 'test', testId: test.id, resultId: last.id })}
                  disabled={busy}
                  className={cn(secondary, 'mt-3 h-10 text-sm')}
                >
                  {busy ? '오목이에게 부탁하는 중…' : '이 결과로 노래 만들기'}
                </button>
              </div>
            )}
          </div>
        </Body>
      </>
    );
  }

  const total = test.questions.length;
  const question = test.questions[index];
  const chosen = answers[index];
  /** 진행 바에서 i번째 문항 자리 (첫 문항 0% ~ 마지막 문항 100%) */
  const stop = (i: number) => `${(i / (total - 1)) * 100}%`;

  /** 결과를 내서 저장하고 결과 화면으로 */
  function finish(all: number[]) {
    const result = resultFor(test, all);
    // 문항별로 고른 답도 저장한다: 오목이가 대화에서 나를 떠올리는 재료
    const saved = all.map((choice, qi) => ({ q: test.questions[qi].text, a: test.questions[qi].choices[choice].label }));
    store.saveTestResult(test.id, result.id, result.mood, saved);
    track('test_complete', { testId: test.id, resultId: result.id, ...(result.mood ? { mood: result.mood } : {}) });
    router.replace(`/tests/${test.id}?result=${result.id}`);
  }

  /** 다음 문항으로 (마지막 문항이면 결과) */
  function forward(all: number[]) {
    if (index < total - 1) setIndex(index + 1);
    else finish(all);
  }

  /** 고른 뒤 넘어가려던 것을 멈춘다 (이전·다음 버튼, 뒤로) */
  function cancelAdvance() {
    clearTimeout(advance.current);
    pending.current = false;
  }

  /** 선택지를 누르면 잠깐 선택 표시를 보여 주고 바로 다음 문항(마지막이면 결과)으로 */
  function pick(i: number) {
    if (pending.current) return;
    pending.current = true;
    const all = [...answers];
    all[index] = i;
    setAnswers(all);
    advance.current = setTimeout(() => {
      pending.current = false;
      forward(all);
    }, 160);
  }

  /** 이전 문항으로 (고른 답이 그대로 보인다). 위의 뒤로 버튼은 첫 문항에서 시작 화면으로 */
  function back() {
    cancelAdvance();
    if (index === 0) {
      setStarted(false);
      setAnswers([]);
      return;
    }
    setIndex(index - 1);
  }

  /** 답해 둔 문항에서 다음 문항으로 (마지막 문항이면 결과 보기) */
  function next() {
    if (chosen === undefined) return;
    cancelAdvance();
    forward(answers);
  }

  const nav = cn(secondary, 'gap-1 disabled:opacity-40 disabled:active:brightness-100');

  return (
    <>
      <TestHeader title={test.title} back={back} />
      <Body
        align="top"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={back} disabled={index === 0} className={nav}>
              <CaretLeftIcon size={18} weight="bold" aria-hidden />
              이전 문항
            </button>
            <button type="button" onClick={next} disabled={chosen === undefined} className={nav}>
              {index === total - 1 ? '결과 보기' : '다음 문항'}
              <CaretRightIcon size={18} weight="bold" aria-hidden />
            </button>
          </div>
        }
      >
        <div className="flex items-center gap-4">
          <span className="shrink-0 text-[15px] font-semibold text-cocoa-900 tabular-nums">
            {index + 1} / {total}
          </span>
          {/* 문항마다 멈추는 자리에 동그라미: 지나온 문항은 채우고, 지금 문항은 크게, 앞에 답해 둔 문항은 옅게 */}
          <div className="relative mx-2 h-4 flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index + 1} aria-label="진행">
            <div className={`absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full ${BEIGE}`} />
            <div className="absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-full bg-leaf-600 transition-all" style={{ width: stop(index) }} />
            {test.questions.map((q, i) => (
              <span
                key={q.text}
                aria-hidden
                className={cn(
                  'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all',
                  i === index
                    ? 'size-4 border-[3px] border-leaf-600 bg-surface'
                    : i < index
                      ? 'size-2.5 bg-leaf-600'
                      : answers[i] !== undefined
                        ? 'size-2.5 bg-leaf-600/40'
                        : 'size-2.5 bg-taupe-500/30',
                )}
                style={{ left: stop(i) }}
              />
            ))}
          </div>
        </div>

        <h2 key={index} className="mt-[clamp(1.25rem,6dvh,3rem)] animate-[omok-fade_0.25s_ease-out] text-center text-[20px] leading-snug font-bold break-keep text-cocoa-900">
          {question.text}
        </h2>
        <ul role="radiogroup" aria-label="선택지" className="mt-6 space-y-3">
          {question.choices.map((choice, i) => {
            const checked = chosen === i;
            return (
              <li key={`${index}-${i}`}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => pick(i)}
                  className={cn(
                    'flex min-h-[58px] w-full items-center gap-3 rounded-2xl border px-5 py-3.5 text-left transition-colors',
                    checked ? 'border-leaf-600 bg-leaf-600/10' : 'border-cream-line bg-surface active:bg-black/[0.03]',
                  )}
                >
                  <span className="min-w-0 flex-1 text-[15px] leading-snug font-semibold break-keep text-cocoa-900">{choice.label}</span>
                  <span
                    aria-hidden
                    className={cn('grid size-5 shrink-0 place-items-center rounded-full border', checked ? 'border-leaf-600' : 'border-taupe-500/50')}
                  >
                    {checked && <span className="size-3 rounded-full bg-leaf-600" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Body>
    </>
  );
}

function ResultView({ test, result }: { test: PsychTest; result: TestResult }) {
  const good = result.match && getTestResult(test, result.match.good);
  const bad = result.match && getTestResult(test, result.match.bad);
  // 누르면 바로 이 결과로 작곡을 맡기고 '노래 만드는 중'으로
  const { busy, compose } = useCompose();
  const [saving, setSaving] = useState(false);

  async function share() {
    try {
      if ((await shareLink(sharedTestUrl(window.location.origin, test.id))) === 'copied') toast('테스트 링크를 복사했어요. 친구에게 보내 보세요!');
    } catch {
      toast('링크를 보내지 못했어요.', { tone: 'error' });
    }
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      if ((await saveResultCard(test, result)) === 'downloaded') toast('결과 그림을 저장했어요.');
    } catch {
      toast('결과 그림을 만들지 못했어요.', { tone: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {/* 맨 위 제목은 테스트 이름 (캐릭터 위 작은 이름은 빼서 유형까지 한 화면에 들어오게) */}
      <TestHeader title={test.title} back="/tests" />
      {/* 공유 링크로 와서 처음 하는 사람은 결과 전에 카카오 가입 */}
      <SharedSignup>
      <Body
        footer={
          <>
            {/* 테스트 공유하기(넓게, 연한 초록) + 결과 그림 저장(동그라미) */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={share}
                aria-label="테스트 공유하기"
                title="테스트 공유하기"
                className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-leaf-600/15 text-[15px] font-semibold text-leaf-600 active:brightness-95"
              >
                <ShareNetworkIcon size={22} aria-hidden />
                공유하기
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                aria-label="결과 그림 저장"
                title="결과 그림 저장"
                className={`grid size-[52px] shrink-0 place-items-center rounded-full ${BEIGE} text-cocoa-900 active:brightness-95 disabled:opacity-60`}
              >
                <DownloadSimpleIcon size={24} aria-hidden />
              </button>
            </div>
            <Link href={`/tests/${test.id}`} className={secondary}>
              테스트 다시 하기
            </Link>
          </>
        }
        align="top"
      >
        <div className="flex flex-col items-center text-center">
          <Image
            src={studioArt(FAMILY_FRIEND[result.music.family], 'compose')}
            alt=""
            width={400}
            height={400}
            preload
            className="size-[150px] motion-safe:animate-[omok-bob_3.2s_ease-in-out_infinite]"
          />
          <h2 className="mt-3 text-[28px] leading-snug font-bold break-keep text-cocoa-900">
            {result.emoji} {result.name}
          </h2>
          <p className="mt-2 text-base leading-snug font-bold break-keep text-cocoa-900">{result.summary}</p>
        </div>

        {/* 결과를 읽고 '그래서 뭐?'가 남지 않게: 공감 포인트 → 풀이 → 오늘 해 볼 것 → 궁합 */}
        <section className="mt-6 rounded-2xl border border-cream-line bg-surface p-4">
          <h3 className="text-[15px] font-bold text-cocoa-900">이런 모습 있지?</h3>
          <ul className="mt-2.5 space-y-2">
            {result.traits.map((trait) => (
              <li key={trait} className="flex gap-2 text-sm leading-snug break-keep text-cocoa-900">
                <CheckIcon size={16} weight="bold" className="mt-0.5 shrink-0 text-leaf-600" aria-hidden />
                {trait}
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-5 px-1 text-sm leading-relaxed break-keep text-taupe-500">{result.description}</p>

        <section className={`mt-5 rounded-2xl ${BEIGE} p-4`}>
          <h3 className="text-[15px] font-bold text-cocoa-900">오목이의 처방</h3>
          <p className="mt-1.5 text-sm leading-relaxed break-keep text-cocoa-900">{result.tip}</p>
        </section>

        {good && bad && (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <MatchCard label="잘 맞는 유형" result={good} />
            <MatchCard label="부딪히기 쉬운 유형" result={bad} />
          </div>
        )}
      </Body>
      {/* 아래 고정 버튼 자리만큼 비운다 */}
      <div aria-hidden className="h-[84px]" />
      {/* 이 유형으로 노래 만들기: 결과를 읽는 동안 늘 화면 아래에 보인다 */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px] bg-gradient-to-t from-bg via-bg/95 to-bg/0 px-6 pt-5 pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <button type="button" onClick={() => compose({ kind: 'test', testId: test.id, resultId: result.id })} disabled={busy} className={primary}>
          {busy ? '오목이에게 부탁하는 중…' : '이 유형으로 노래 만들기'}
        </button>
      </div>
      </SharedSignup>
    </>
  );
}

function MatchCard({ label, result }: { label: string; result: TestResult }) {
  return (
    <div className="rounded-2xl border border-cream-line bg-surface px-3 py-3 text-center">
      <p className="text-xs font-semibold text-taupe-500">{label}</p>
      <p className="mt-1 text-2xl" aria-hidden>
        {result.emoji}
      </p>
      <p className="mt-0.5 text-sm font-bold break-keep text-cocoa-900">{result.name}</p>
    </div>
  );
}
