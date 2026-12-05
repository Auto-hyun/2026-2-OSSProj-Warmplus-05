'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { PlayIcon, SpeakerHighIcon, SpeakerSlashIcon } from '@phosphor-icons/react';
import { drawResultCard } from '@/components/tests/resultCard';
import { readSharedSong } from '@/lib/sharedSong';
import { sharedTestUrl } from '@/lib/sharedTest';

/** 봉투 열기 단계: 덮개가 젖혀지고(open) → 편지(결과 카드)가 위로 빠져나오고(pull) → 봉투가 아래로 내려가 사라진다(leave) */
type Phase = 'closed' | 'open' | 'pull' | 'leave' | 'gone';
const STEPS: [Phase, number][] = [
  ['pull', 350],
  ['leave', 1100],
  ['gone', 1700],
];
const ENVELOPE = { paper: '#f6e7d0', back: '#e9d1ae', flap: '#f1dcbd', line: '#dcc19c' };
const EASE = 'cubic-bezier(.3,.7,.3,1)';

/**
 * 화면 전체가 봉투 (코드로 그린 그림: 뒷면 → 편지(결과 카드) → 앞주머니 → 덮개 → 결과 확인하기 버튼 순으로 겹친다).
 * 편지는 화면에 깔린 결과 카드와 같은 자리·크기(rect)에 있다가, 처음엔 아래로 내려가 앞주머니 속에 숨어 있고,
 * 열면 위로 쑥 빠져나와 제자리에 선다. 봉투가 내려가 사라지면 화면의 같은 카드로 그대로 이어진다
 */
function FullEnvelope({ card, rect, phase, onOpen }: { card: string | null; rect: DOMRect | null; phase: Phase; onOpen: () => void }) {
  const open = phase !== 'closed';
  const pulled = phase === 'pull' || phase === 'leave';
  const leaving = phase === 'leave';
  const envelopeMove = { transform: leaving ? 'translateY(105%)' : undefined, transition: `transform 600ms ${EASE}` };
  return (
    <div className="fixed inset-0 z-30 overflow-hidden">
      <div className="absolute inset-y-0 left-1/2 w-full max-w-[480px] -translate-x-1/2 [perspective:1200px]">
        {/* 뒷면 */}
        <div className="absolute inset-0" style={{ background: ENVELOPE.back, ...envelopeMove }} />
      </div>
      {/* 편지 = 결과 카드: 앞주머니 속에서 위로 빠져나와 화면 제자리에 선다 */}
      {rect && (
        <div
          className="fixed overflow-hidden rounded-[28px] bg-[#fffaf2] shadow-[0_10px_30px_rgba(75,46,32,0.22)]"
          style={{
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            transform: pulled ? 'none' : `translateY(${Math.round(window.innerHeight * 0.62)}px)`,
            transition: `transform 750ms ${EASE}`,
          }}
        >
          {card && (
            // eslint-disable-next-line @next/next/no-img-element -- 이 자리에서 그린 그림(blob)
            <img src={card} alt="" className="w-full" />
          )}
        </div>
      )}
      <div className="pointer-events-none absolute inset-y-0 left-1/2 w-full max-w-[480px] -translate-x-1/2 [perspective:1200px]">
        {/* 앞주머니: 화면 아래쪽, 가운데가 V자로 파인 앞면 */}
        <div
          className="absolute inset-0"
          style={{
            background: ENVELOPE.paper,
            clipPath: 'polygon(0 34%, 50% 58%, 100% 34%, 100% 100%, 0 100%)',
            boxShadow: `inset 0 0 0 1px ${ENVELOPE.line}`,
            ...envelopeMove,
          }}
        />
        {/* 덮개: 위쪽 삼각형. 열리면 위로 젖혀져 화면 밖으로 */}
        <div
          className="absolute inset-x-0 top-0 h-[58%] origin-top"
          style={{
            background: ENVELOPE.flap,
            clipPath: 'polygon(0 0, 100% 0, 100% 58%, 50% 100%, 0 58%)',
            boxShadow: `inset 0 -1px 0 ${ENVELOPE.line}`,
            transform: open ? 'rotateX(180deg)' : undefined,
            opacity: open ? 0 : 1,
            transition: `transform 500ms ${EASE}, opacity 300ms ease 250ms`,
          }}
        />
        {/* 봉투를 살짝 어둡게: 버튼과 글이 또렷하게 보이게 */}
        <div aria-hidden className="absolute inset-0 bg-black/25 transition-opacity duration-300" style={{ opacity: open ? 0 : 1 }} />
        {/* 화면 위쪽 가운데에 친구가 보낸 마음 노래 → 결과 확인하기 */}
        <div className="absolute inset-x-0 top-[calc(38%-12px)] flex -translate-y-1/2 flex-col items-center gap-10 text-center transition-opacity duration-300" style={{ opacity: open ? 0 : 1 }}>
          <p className="text-[17px] font-bold text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.35)]">친구가 보낸 마음 노래 💌</p>
          <button
            type="button"
            onClick={onOpen}
            disabled={!card || !rect || open}
            className="pointer-events-auto flex h-[52px] items-center gap-2 rounded-full bg-leaf-600 px-8 text-base font-bold text-white shadow-[0_10px_24px_rgba(60,85,55,0.3)] active:scale-95 motion-safe:animate-[marble-slot-pulse_1.8s_ease-in-out_infinite]"
          >
            <PlayIcon size={20} weight="fill" aria-hidden />
            결과 확인하기
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * 링크로 받은 테스트 노래 (/song?...): 친구가 저장한 것과 같은 결과 카드 그림을 보여 주고, 친구가 만든 노래를 들려준다.
 * - 처음 열면 화면 전체가 봉투다. '결과 확인하기'를 누르면 노래가 나오며 덮개가 열리고, 편지(결과 카드)가 위로 빠져나와
 *   제자리에 선 뒤 봉투가 내려가 사라진다 (화면의 같은 카드로 그대로 이어진다)
 * - 노래는 봉투를 열 때 시작돼 카드를 보는 동안 계속 흐른다. 편지 안 오른쪽 위 작은 소리 버튼으로 멈추고 다시 틀 수 있다
 * - 아래 '나도 테스트 해 보기'는 공유 링크로 온 테스트와 같은 흐름(첫 화면 없이 테스트 → 결과 전 카카오 가입)으로 이어진다
 */
export function SharedSongScreen() {
  const shared = readSharedSong(useSearchParams());
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  // 처음엔 결과가 봉투에 담겨 있다 (Phase)
  const [phase, setPhase] = useState<Phase>('closed');
  const [card, setCard] = useState<string | null>(null);
  // 편지가 설 자리: 화면에 깔린 결과 카드의 자리·크기 (그림이 그려지면, 화면 크기가 바뀌면 다시 잰다)
  const [rect, setRect] = useState<DOMRect | null>(null);
  const finalRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!card) return;
    const measure = () => {
      const img = finalRef.current;
      if (img && img.complete && img.naturalWidth > 0) setRect(img.getBoundingClientRect());
    };
    const img = finalRef.current;
    img?.addEventListener('load', measure);
    measure();
    window.addEventListener('resize', measure);
    return () => {
      img?.removeEventListener('load', measure);
      window.removeEventListener('resize', measure);
    };
  }, [card]);

  // 결과 카드 그림 (저장 그림과 같은 그림)
  const testId = shared?.test.id;
  const resultId = shared?.result.id;
  useEffect(() => {
    if (!shared) return;
    let url: string | null = null;
    let active = true;
    drawResultCard(shared.test, shared.result, { title: false })
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setCard(url);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
    // 테스트·결과가 같으면 한 번만 그린다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testId, resultId]);

  if (!shared) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <p className="font-bold text-cocoa-900">노래를 찾지 못했어요</p>
        <Link href="/tests" className="mt-4 text-sm text-taupe-500 underline underline-offset-2">
          마음 탐색 숲 가 보기
        </Link>
      </div>
    );
  }

  function play() {
    void audioRef.current?.play().catch(() => {});
  }

  /** 편지 안 소리 버튼: 멈추고 다시 틀기 */
  function toggleSound() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) play();
    else audio.pause();
  }

  /** 봉투 열기: 노래를 틀고, 덮개 → 편지 꺼내기 → 봉투 내려가기 */
  function openEnvelope() {
    if (phase !== 'closed') return;
    play();
    setPhase('open');
    for (const [next, ms] of STEPS) setTimeout(() => setPhase(next), ms);
  }


  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+96px)]">
      <audio
        ref={audioRef}
        src={shared.audioUrl}
        preload="auto"
        loop
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {card ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- 이 자리에서 그린 그림(blob) */}
          <img ref={finalRef} src={card} alt={`${shared.test.title} 결과: ${shared.result.name}`} className="w-full rounded-[28px] shadow-[0_8px_24px_rgba(75,46,32,0.12)]" />
          {/* 편지 안 오른쪽 위 소리 버튼 (봉투를 연 뒤): 누르면 멈추고 다시 누르면 튼다 */}
          {phase === 'gone' && (
            <button
              type="button"
              onClick={toggleSound}
              aria-label={playing ? '노래 멈추기' : '노래 다시 듣기'}
              className="absolute top-[4.5%] right-[8%] grid size-10 animate-[omok-fade_0.4s_ease-out] place-items-center rounded-full bg-leaf-600/15 text-leaf-600 active:scale-95"
            >
              {playing ? <SpeakerHighIcon size={20} weight="fill" aria-hidden /> : <SpeakerSlashIcon size={20} weight="fill" aria-hidden />}
            </button>
          )}
        </div>
      ) : (
        <div className="aspect-[9/16] w-full rounded-[28px] bg-surface" />
      )}

      {/* 처음 열면: 화면 전체가 봉투. '결과 확인하기'를 누르면 편지(결과 카드)를 위로 꺼낸다 */}
      {phase !== 'gone' && <FullEnvelope card={card} rect={rect} phase={phase} onOpen={openEnvelope} />}

      {/* 아래 고정: 나도 해 보기 (노래는 봉투를 열 때 시작돼 계속 흐른다) */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px] bg-gradient-to-t from-bg via-bg/95 to-bg/0 px-6 pt-6 pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <Link
          href={sharedTestUrl('', shared.test.id)}
          className="flex h-[52px] w-full items-center justify-center rounded-2xl bg-leaf-600 text-base font-bold text-white transition-transform active:scale-[0.98]"
        >
          나도 테스트 해 보기
        </Link>
      </div>
    </div>
  );
}
