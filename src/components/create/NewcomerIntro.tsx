'use client';

import { useEffect, useState } from 'react';
import { particle } from '@/lib/josa';
import type { SongSource } from '@/lib/music/types';
import { ComposingArt } from './Composing';

/** 기능보다 '뭐 하는 곳인지'를 알려 주는 한 줄들 */
const LINES = ['내 마음이 노래가 되는 곳, 온사이드 아웃', '오늘 기분도, 하고 싶은 말도 여기에 남겨 보세요', '마음이 쌓일수록 나만의 노래도 늘어나요'];
const STEP_MS = 2600;

/**
 * 공유 링크로 처음 온 사람이 테스트 결과로 노래를 맡기면, 기다리는 동안 이곳을 소개한다 (한 탭에서 한 번).
 * 노래가 빨리 끝나도(곡 풀은 몇 초) 세 줄은 다 보여 주고, 마지막에 노래가 다 됐으면 '들어 보기'로 완성 화면에 간다
 */
export function NewcomerIntro({ source, title, ready, onDone }: { source: SongSource | null; title: string | null; ready: boolean; onDone: () => void }) {
  const [step, setStep] = useState(0);
  // 소개 문구는 노래가 다 된 뒤에도 계속 돌아가며 바뀐다. 한 바퀴를 다 돈 뒤에 버튼이 나온다
  const last = step >= LINES.length;
  const line = step % LINES.length;
  useEffect(() => {
    const timer = setTimeout(() => setStep((s) => s + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [step]);

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center rounded-[24px] border border-cream-line bg-surface px-6 py-10 text-center">
      {/* 노래를 만들 때 나오는 친구 그대로 (음표가 흘러나오며 흔들린다) */}
      <ComposingArt source={source} />
      {/* 원래 작곡 화면처럼 무엇을 만드는 중인지 고정으로 보여 주고, 그 아래 소개만 넘어간다 */}
      {/* 만드는 동안만 보이고, 다 되면 '노래가 다 됐어요!'가 아래 버튼 글씨로 내려간다 */}
      <p role="status" className={`mt-3 text-base font-bold break-keep text-cocoa-900 ${last && ready ? 'invisible' : ''}`}>
        {title ? `‘${title}’${particle(title, '을/를')} 만들고 있어요` : '노래를 만들고 있어요'}
      </p>
      <span aria-hidden className="mt-5 h-px w-[70%] bg-cream-line" />
      <p key={step} className="mt-4 min-h-[56px] animate-[omok-fade_0.6s_ease-out] text-base leading-relaxed font-semibold break-keep text-taupe-500">
        {LINES[line]}
      </p>
      <div aria-hidden className="mt-6 flex gap-1.5">
        {LINES.map((text, i) => (
          <span key={text} className={i === line ? 'h-1.5 w-5 rounded-full bg-leaf-600' : 'size-1.5 rounded-full bg-cream-line'} />
        ))}
      </div>
      {last && ready && (
        <button
          type="button"
          onClick={onDone}
          className="mt-8 flex h-[52px] w-full max-w-[300px] items-center justify-center rounded-2xl bg-leaf-600 text-base font-bold text-white transition-transform active:scale-[0.98]"
        >
          노래가 다 됐어요!
        </button>
      )}
    </div>
  );
}
