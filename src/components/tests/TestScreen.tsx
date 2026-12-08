'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ArrowLeftIcon, CaretLeftIcon, CaretRightIcon, CheckIcon, DownloadSimpleIcon } from '@phosphor-icons/react';
import { getTest, getTestResult, type PsychTest, type TestResult } from '@/data/tests';
import { useAudio } from '@/components/audio/AudioProvider';
import { MiniPlayer } from '@/components/audio/MiniPlayer';
import { requestSong, SONG_VIEW, useStartingSong } from '@/components/create/useCompose';
import { toast } from '@/components/ui/Toast';
import type { SongSource } from '@/lib/music/types';
import { endFirstTest, isFirstTest, isSharedNewcomer } from '@/lib/sharedTest';
import { ownSongRef } from '@/lib/songs';
import { saveResultCard } from './resultCard';
import { ResultSong, ResultSongComposing, SongWait } from './ResultSong';
import { EnterHomeButton } from '@/components/onboarding/EnterHomeButton';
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

  return result ? <ResultView key={result.id} test={test} result={result} /> : <Runner key={resultId ?? 'new'} test={test} />;
}

/** 상단 바: 왼쪽 뒤로, 가운데 제목 (오른쪽은 제목이 가운데 오게 비워 둔다) */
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
  const audio = useAudio();
  const [started, setStarted] = useState(false);
  // 지금 보는 문항과 문항마다 고른 선택지 번호. 이전 문항으로 돌아가도 뒤 문항의 답은 남아서 '다음 문항'으로 다시 갈 수 있다
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  // 이 테스트를 전에 했으면 가장 최근 결과 (기록은 최근 것이 앞)
  const lastRecord = useApp((s) => s.tests.find((r) => r.testId === test.id) ?? null);
  // 공유 링크·게스트로 온 사람에겐 지난 결과를 보여 주지 않는다 (체험은 테스트 한 번)
  const newcomer = useSyncExternalStore(noopSubscribe, isSharedNewcomer, () => false);
  const last = lastRecord && !newcomer ? getTestResult(test, lastRecord.resultId) : undefined;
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
            {/* 전에 이 테스트를 했으면: 지난 결과와, 그 결과 화면(결과와 노래)으로 가는 버튼 */}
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
                <Link href={`/tests/${test.id}?result=${last.id}`} className={cn(secondary, 'mt-3 h-10 text-sm')}>
                  지난 결과 확인하기
                </Link>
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
    // 결과와 함께 들을 노래를 바로 맡긴다: 결과 화면이 노래가 다 될 때까지 기다림 화면을 보여 준다.
    // 다른 노래를 만들고 있으면 맡기지 않는다 (먼저 맡긴 노래 결과가 사라져서). 결과 화면의 '이 유형으로 노래 만들기'가 그 노래로 데려간다
    if (store.getState().pending.length === 0) void requestSong(store, { kind: 'test', testId: test.id, resultId: result.id });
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

  /** 선택지를 누르면 고른 표시를 잠깐(무엇을 골랐는지 보일 만큼) 보여 주고 다음 문항(마지막이면 결과)으로 */
  function pick(i: number) {
    if (pending.current) return;
    // 마지막 답: 노래가 다 되면 저절로 나오게, 누르는 지금 소리를 풀어 둔다 (아이폰)
    if (index === total - 1) audio.unlock();
    pending.current = true;
    const all = [...answers];
    all[index] = i;
    setAnswers(all);
    advance.current = setTimeout(() => {
      pending.current = false;
      forward(all);
    }, 450);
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
    if (index === total - 1) audio.unlock();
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
                    checked ? 'border-leaf-600 bg-leaf-600/15 ring-1 ring-leaf-600' : 'border-cream-line bg-surface active:bg-black/[0.03]',
                  )}
                >
                  <span className="min-w-0 flex-1 text-[15px] leading-snug font-semibold break-keep text-cocoa-900">{choice.label}</span>
                  <span
                    aria-hidden
                    className={cn('grid size-5 shrink-0 place-items-center rounded-full border', checked ? 'border-leaf-600' : 'border-taupe-500/50')}
                  >
                    {checked && <span className="size-3 rounded-full bg-leaf-600 motion-safe:animate-[choice-check_0.25s_ease-out]" />}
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

/** 이 결과로 만든(만드는) 노래인지 */
const fromResult = (source: SongSource | null | undefined, test: PsychTest, result: TestResult) =>
  source?.kind === 'test' && source.testId === test.id && source.resultId === result.id;

const noopSubscribe = () => () => {};

function ResultView({ test, result }: { test: PsychTest; result: TestResult }) {
  const router = useRouter();
  const store = useStore();
  const audio = useAudio();
  const [saving, setSaving] = useState(false);
  const source: SongSource = { kind: 'test', testId: test.id, resultId: result.id };
  // 이 결과로 만드는 중인 노래(맡기는 중 → 기다리는 작업)와, 이 결과로 만든 가장 최근 노래 (전에 저장한 노래일 수도 있다)
  const starting = useStartingSong();
  const pending = useApp((s) => s.pending.find((p) => fromResult(p.source, test, result))) ?? null;
  const song = useApp((s) => s.songs.find((x) => fromResult(x.source, test, result))) ?? null;
  const composing = fromResult(starting, test, result) || pending !== null;
  // 노래가 다 될 때까지는 결과 대신 기다림 화면. '결과 먼저 보기'를 누르면 결과와 함께 노래 카드에 진행도만
  const [waiting, setWaiting] = useState(false);
  const [skipped, setSkipped] = useState(false);
  if (composing && !waiting && !skipped) setWaiting(true);
  // 만드는 걸 지켜본 노래는 다 되면 한 번 저절로 튼다. before: 만들기 전부터 있던 이 결과의 노래 (그 노래는 틀지 않는다)
  const [watch, setWatch] = useState<{ before: string | null } | null>(null);
  if (composing && !watch) setWatch({ before: song?.id ?? null });
  const fresh = !composing && watch && song && song.id !== watch.before ? song : null;
  const played = useRef<string | null>(null);
  useEffect(() => {
    if (!fresh || waiting || played.current === fresh.id) return;
    played.current = fresh.id;
    audio.autoplay({ title: fresh.title, url: fresh.audioUrl, song: ownSongRef(fresh), id: fresh.id });
  }, [fresh, waiting, audio]);
  // 아래 고정 버튼: 노래가 없으면 노래 만들기. 공유 링크·게스트로 처음 온 사람은 노래까지 받은 뒤 카카오로 로그인하고 홈으로,
  // 카카오로 처음 가입해 첫 테스트를 한 사람은 노래까지 받은 뒤 홈으로 가기
  const newcomer = useSyncExternalStore(noopSubscribe, isSharedNewcomer, () => false);
  const firstTest = useSyncExternalStore(noopSubscribe, () => isFirstTest(test.id), () => false);
  const bottom = composing ? null : !song ? 'make' : newcomer ? 'start' : firstTest ? 'home' : null;

  /** 노래가 없는 결과(지난 결과 다시 보기 등): 이 자리에서 맡기고 다 될 때까지 기다린다. 다른 노래를 만들고 있으면 공방의 그 노래로 */
  function makeSong() {
    audio.unlock();
    if (store.getState().pending.length > 0) {
      router.push(SONG_VIEW);
      return;
    }
    setSkipped(false);
    void requestSong(store, source);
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
      {waiting ? (
        <SongWait
          source={source}
          result={result}
          pending={pending}
          done={!composing}
          ready={fresh !== null}
          onReveal={() => setWaiting(false)}
          onSkip={() => {
            setSkipped(true);
            setWaiting(false);
          }}
        />
      ) : (
      <>
      <Body
        footer={
          <>
            {/* 테스트 다시 하기 + 결과 그림 저장(동그라미). 공유는 노래 카드에서 (결과와 노래를 함께) */}
            <div className="flex gap-2">
              <Link href={`/tests/${test.id}`} className={cn(secondary, 'h-[52px] flex-1')}>
                테스트 다시 하기
              </Link>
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

        {/* 결과와 함께 나온 노래: 유형 바로 아래에 (결과 먼저 보기를 눌렀으면 다 될 때까지 진행도) */}
        {composing ? <ResultSongComposing source={source} pending={pending} /> : song && <ResultSong song={song} />}

        <ResultDetails test={test} result={result} />
      </Body>
      {/* 아래 고정 버튼(또는 재생 구슬) 자리만큼 비워서, 끝까지 내리면 다시 하기·그림 저장이 가려지지 않는다 */}
      <div aria-hidden className={bottom === 'start' ? 'h-[124px]' : 'h-[84px]'} />
      {/* 결과를 읽는 동안 늘 화면 아래에 보이는 버튼 */}
      {bottom && (
        <div
          className={cn(
            'fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px] px-6 pb-[calc(env(safe-area-inset-bottom)+16px)]',
            // 안내 문구가 있는 카카오 로그인 자리는 뒤 글씨와 겹치지 않게 바탕을 채우고, 그 위로만 흐리게 이어 준다
            bottom === 'start'
              ? 'bg-bg pt-3 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-6 before:bg-gradient-to-t before:from-bg before:to-bg/0'
              : 'bg-gradient-to-t from-bg via-bg/95 to-bg/0 pt-5',
          )}
        >
          {bottom === 'make' ? (
            <button type="button" onClick={makeSong} className={primary}>
              이 유형으로 노래 만들기
            </button>
          ) : bottom === 'home' ? (
            <Link href="/" onClick={endFirstTest} className={primary}>
              홈으로 가기
            </Link>
          ) : (
            // 공유 링크로 처음 온 사람: 결과와 노래는 로그인 없이 보고, 홈은 카카오로 로그인하고 들어간다 (돌아오면 닉네임과 사용 안내)
            <EnterHomeButton />
          )}
        </div>
      )}
      </>
      )}
      {/* 저절로 나온 노래를 결과를 읽다가도 멈출 수 있게 재생 구슬: 맨 아래 구석에 (아래 고정 버튼이 있으면 그 위로 띄운다) */}
      <MiniPlayer above={bottom ? 'tabs' : 'bottom'} />
    </>
  );
}

/** 결과 풀이: 공감 포인트 → 풀이 → 오늘 해 볼 것(처방) → 궁합. 결과 화면과 링크로 받은 노래 화면(/song)이 같이 쓴다 */
export function ResultDetails({ test, result }: { test: PsychTest; result: TestResult }) {
  const good = result.match && getTestResult(test, result.match.good);
  const bad = result.match && getTestResult(test, result.match.bad);
  return (
    <>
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
