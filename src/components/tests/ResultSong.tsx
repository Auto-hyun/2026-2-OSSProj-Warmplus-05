'use client';

import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BookmarkSimpleIcon, CheckIcon, ShareNetworkIcon } from '@phosphor-icons/react';
import { PlayButton } from '@/components/audio/PlayButton';
import { ComposingArt } from '@/components/create/Composing';
import { shareSong } from '@/components/create/Outcome';
import { FAMILY_FRIEND, FRIEND_TINTS, studioArt } from '@/components/ui/FriendAvatar';
import { toast } from '@/components/ui/Toast';
import type { TestResult } from '@/data/tests';
import { cn } from '@/lib/cn';
import { track } from '@/lib/events';
import { songRequestFor } from '@/lib/music/prompt';
import type { MusicMode, SongSource } from '@/lib/music/types';
import { canShareSong } from '@/lib/sharedSong';
import { isSharedNewcomer } from '@/lib/sharedTest';
import { ownSongRef } from '@/lib/songs';
import type { PendingSong, Song } from '@/lib/storage/types';
import { useStore } from '@/lib/storage/useApp';

/** 작곡에 보통 걸리는 시간: 실시간 작곡은 재 보니 20~50초, 곡 풀 노래는 4초 + 확인 간격 */
const TYPICAL_MS: Record<MusicMode, number> = { suno: 45_000, sample: 5_000 };
/** 기다리는 동안 결과 속 모습('이런 모습 있지?')을 한 줄씩 바꿔 보여 주는 간격 */
const LINE_MS = 3000;
/** 이만큼 기다리면 '결과 먼저 보기'가 나온다 (실시간 작곡이 드물게 몇 분씩 걸려서) */
const SKIP_AFTER_MS = 30_000;
/** 노래가 다 되면 100%를 잠깐 보여 준 뒤 결과로 */
const REVEAL_HOLD_MS = 700;

/**
 * 맡긴 지 elapsedMs 지난 작곡의 어림 진행도 (0~99%). 실제 진행은 알 수 없어서 보통 걸리는 시간에 90%쯤 오게 어림한다.
 * 다 되기 전에는 100%가 되지 않고, 보통의 두 배쯤 걸리면 99%에서 기다린다
 */
export function composeProgress(elapsedMs: number, mode: MusicMode): number {
  const tau = TYPICAL_MS[mode] / 2.3;
  return Math.min(99, Math.floor(100 * (1 - Math.exp(-Math.max(0, elapsedMs) / tau))));
}

/** 작곡을 기다린 시간(ms)과 어림 진행도. 맡기는 중(서버 답 전)이면 0%, done이면 100% */
function useComposeProgress(pending: PendingSong | null, done: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (done) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [done]);
  const elapsed = pending ? now - new Date(pending.startedAt).getTime() : 0;
  const percent = done ? 100 : pending ? composeProgress(elapsed, pending.mode) : 0;
  return { elapsed, percent };
}

/** 진행 막대 (바탕은 시안의 베이지) */
function Bar({ percent, className }: { percent: number; className: string }) {
  return (
    <span
      role="progressbar"
      aria-label="노래 만드는 중"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn('block overflow-hidden rounded-full bg-[#f3ebdd]', className)}
    >
      <span className="block h-full rounded-full bg-leaf-600 transition-[width] duration-300 ease-linear" style={{ width: `${percent}%` }} />
    </span>
  );
}

type WaitProps = {
  source: SongSource;
  result: TestResult;
  /** 기다리는 작곡 (맡기는 중이라 아직 없으면 null) */
  pending: PendingSong | null;
  /** 작곡이 끝났다 */
  done: boolean;
  /** 새 노래가 나왔다: 100%를 잠깐 보여 주고 결과로 (노래 없이 끝났으면 바로 결과로) */
  ready: boolean;
  onReveal(): void;
  onSkip(): void;
};

/**
 * 심리테스트를 마치고 결과와 함께 들을 노래가 다 될 때까지 보이는 화면: 작곡하는 친구, 결과 속 모습('이런 모습 있지?')을 한 줄씩 바꿔 가며,
 * 어림 진행도(%). 다 되면 결과와 노래가 함께 뜬다
 */
export function SongWait({ source, result, pending, done, ready, onReveal, onSkip }: WaitProps) {
  const { elapsed, percent } = useComposeProgress(pending, ready);
  const [line, setLine] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setLine((i) => (i + 1) % result.traits.length), LINE_MS);
    return () => clearInterval(timer);
  }, [result.traits.length]);

  // 다 되면 결과로. 다른 화면에 다녀오는 동안(Next가 숨겨 둔다) 다 됐으면 돌아왔을 때 넘어간다
  const reveal = useRef(onReveal);
  useLayoutEffect(() => {
    reveal.current = onReveal;
  });
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => reveal.current(), ready ? REVEAL_HOLD_MS : 0);
    return () => clearTimeout(timer);
  }, [done, ready]);

  const hint = !pending ? '오목이에게 부탁하는 중…' : pending.mode === 'suno' ? '1분쯤 걸려요' : '잠깐이면 돼요';

  return (
    <div className="flex min-h-[calc(100dvh-56px-env(safe-area-inset-top))] flex-col px-6 pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
        <ComposingArt source={source} />
        <h2 className="mt-2 text-[22px] leading-snug font-bold text-balance break-keep text-cocoa-900">결과에 어울리는 노래를 만들고 있어요</h2>
        <div className="mt-6 w-full rounded-2xl border border-cream-line bg-surface px-5 py-4">
          <p className="text-xs font-semibold text-taupe-500">이런 모습 있지?</p>
          {/* 두 줄 자리를 늘 잡아 둬서 문장이 바뀔 때 아래가 들썩이지 않는다 */}
          <p key={line} className="mt-1.5 min-h-[2.75em] animate-[omok-fade_0.4s_ease-out] text-[15px] leading-snug font-semibold break-keep text-cocoa-900">
            {result.traits[line]}
          </p>
        </div>
        <div className="mt-6 w-full">
          <p className="flex items-baseline justify-between">
            <span className="text-[13px] text-taupe-500">{hint}</span>
            <span className="text-base font-bold text-cocoa-900 tabular-nums">{percent}%</span>
          </p>
          <Bar percent={percent} className="mt-2 h-2.5" />
        </div>
      </div>
      {/* 실시간 작곡이 드물게 오래 걸릴 때: 결과부터 보고, 노래는 다 되면 결과 화면에서 바로 나온다 */}
      <button
        type="button"
        onClick={onSkip}
        className={cn('h-11 text-sm text-taupe-500 underline underline-offset-2', elapsed < SKIP_AFTER_MS && 'invisible')}
      >
        결과 먼저 보기
      </button>
    </div>
  );
}

const card = 'mt-5 rounded-2xl border border-cream-line bg-surface p-3';
const tile = 'relative size-16 shrink-0 overflow-hidden rounded-xl';
const action = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-[14px] font-bold transition-colors';

/** 노래를 만든 감정 갈래의 친구 (작곡 화면과 같은 친구) */
const friendOf = (source: SongSource) => FAMILY_FRIEND[songRequestFor(source)?.family ?? 'happy'];

/** 결과 화면의 노래 카드: 이 유형으로 만든 노래를 듣고, 저장하고, 결과와 함께 공유한다 */
export function ResultSong({ song }: { song: Song }) {
  const store = useStore();
  const friend = friendOf(song.source);
  const shareable = canShareSong(song);

  function toggleSaved() {
    // 공유 링크·게스트로 온 사람: 저장은 카카오로 로그인하고 (아래 카카오 로그인 버튼)
    if (isSharedNewcomer()) {
      toast('노래 저장은 카카오로 로그인하고 할 수 있어요.');
      return;
    }
    store.setSongSaved(song.id, !song.saved);
    if (!song.saved) track('song_save');
    toast(song.saved ? '저장을 취소했어요.' : '내 기록의 내 노래에 저장했어요!');
  }

  return (
    <section aria-label="이 유형으로 만든 노래" className={card}>
      <div className="flex items-center gap-3">
        <span className={tile} style={{ backgroundColor: FRIEND_TINTS[friend] }}>
          <Image src={studioArt(friend, 'done')} alt="" fill sizes="64px" className="object-contain p-1" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-taupe-500">이 유형으로 만든 노래</span>
          <span className="mt-0.5 block truncate text-base font-bold text-cocoa-900">{song.title}</span>
        </span>
        <PlayButton track={{ title: song.title, url: song.audioUrl, song: ownSongRef(song), id: song.id }} />
      </div>
      <div className={cn('mt-3 grid gap-2', shareable && 'grid-cols-2')}>
        <button
          type="button"
          aria-pressed={song.saved}
          onClick={toggleSaved}
          className={cn(action, song.saved ? 'bg-leaf-600/15 text-leaf-600' : 'bg-leaf-600 text-white active:brightness-95')}
        >
          {song.saved ? <CheckIcon size={15} weight="bold" aria-hidden /> : <BookmarkSimpleIcon size={15} weight="bold" aria-hidden />}
          {song.saved ? '저장됨' : '저장'}
        </button>
        {shareable && (
          <button type="button" onClick={() => void shareSong(song)} className={cn(action, 'bg-[#f3ebdd] text-cocoa-900 active:brightness-95')}>
            <ShareNetworkIcon size={16} aria-hidden />
            공유하기
          </button>
        )}
      </div>
    </section>
  );
}

/** 결과를 먼저 본 사람의 노래 카드: 다 될 때까지 어림 진행도, 다 되면 노래 카드로 바뀌고 저절로 나온다 */
export function ResultSongComposing({ source, pending }: { source: SongSource; pending: PendingSong | null }) {
  const friend = friendOf(source);
  const { percent } = useComposeProgress(pending, false);
  return (
    <section aria-label="노래 만드는 중" className={card}>
      <div className="flex items-center gap-3">
        <span className={tile} style={{ backgroundColor: FRIEND_TINTS[friend] }}>
          <Image
            src={studioArt(friend, 'compose')}
            alt=""
            fill
            sizes="64px"
            className="origin-bottom object-contain p-1 motion-safe:animate-[omok-sway_1.6s_ease-in-out_infinite]"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex justify-between text-xs font-semibold text-taupe-500">
            노래 만드는 중
            <span className="tabular-nums">{percent}%</span>
          </span>
          <span className="mt-0.5 block truncate text-base font-bold text-cocoa-900">{pending?.title ?? songRequestFor(source)?.title}</span>
          <Bar percent={percent} className="mt-2 h-1.5" />
        </span>
      </div>
    </section>
  );
}
