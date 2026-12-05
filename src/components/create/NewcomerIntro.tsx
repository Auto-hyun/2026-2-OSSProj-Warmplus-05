'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

/** 기능보다 '뭐 하는 곳인지'를 알려 주는 한 줄들 */
const LINES = ['내 마음이 노래가 되는 곳, 온사이드 아웃', '오늘 기분도, 하고 싶은 말도 여기에 남겨 보세요', '마음이 쌓일수록 나만의 노래도 늘어나요'];
const STEP_MS = 2600;

/**
 * 공유 링크로 처음 온 사람이 테스트 결과로 노래를 맡기면, 기다리는 동안 이곳을 소개한다 (한 탭에서 한 번).
 * 노래가 빨리 끝나도(곡 풀은 몇 초) 세 줄은 다 보여 주고, 마지막에 노래가 다 됐으면 '들어 보기'로 완성 화면에 간다
 */
export function NewcomerIntro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const last = step >= LINES.length;
  useEffect(() => {
    if (last) return;
    const timer = setTimeout(() => setStep((s) => s + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [step, last]);

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center rounded-[24px] border border-cream-line bg-surface px-6 py-10 text-center">
      <Image
        src="/village/friends-row.webp"
        alt=""
        width={635}
        height={164}
        preload
        className="h-auto w-[260px] max-w-full motion-safe:animate-[omok-bob_3.2s_ease-in-out_infinite]"
      />
      <p key={step} role="status" className="mt-8 min-h-[56px] animate-[omok-fade_0.6s_ease-out] text-[19px] leading-relaxed font-bold break-keep text-cocoa-900">
        {last ? (ready ? '노래가 다 됐어요!' : '노래가 거의 다 됐어요…') : LINES[step]}
      </p>
      <div aria-hidden className="mt-6 flex gap-1.5">
        {LINES.map((line, i) => (
          <span key={line} className={i === Math.min(step, LINES.length - 1) ? 'h-1.5 w-5 rounded-full bg-leaf-600' : 'size-1.5 rounded-full bg-cream-line'} />
        ))}
      </div>
      {last && ready && (
        <button
          type="button"
          onClick={onDone}
          className="mt-8 flex h-[52px] w-full max-w-[300px] items-center justify-center rounded-2xl bg-leaf-600 text-base font-bold text-white transition-transform active:scale-[0.98]"
        >
          들어 보기
        </button>
      )}
    </div>
  );
}
