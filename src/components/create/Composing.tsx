'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { FAMILY_FRIEND, studioArt } from '@/components/ui/FriendAvatar';
import { particle } from '@/lib/josa';
import { songRequestFor } from '@/lib/music/prompt';
import type { SongSource } from '@/lib/music/types';
import type { PendingSong } from '@/lib/storage/types';

const NOTES = [
  { char: '♪', left: '22%', delay: '0s', drift: '-14px' },
  { char: '♫', left: '70%', delay: '0.7s', drift: '16px' },
  { char: '♩', left: '45%', delay: '1.4s', drift: '-6px' },
  { char: '♬', left: '82%', delay: '2.1s', drift: '10px' },
];

function elapsedLabel(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 작곡하는 친구: 만드는 노래의 감정 갈래에 맞는 친구가 흔들리며 음표가 흘러나온다 (작곡 화면, 처음 온 사람 소개 화면). active가 false면 멈춰 있다 (받은 노래를 틀기 전) */
export function ComposingArt({ source, active = true }: { source: SongSource | null; active?: boolean }) {
  const friend = FAMILY_FRIEND[(source && songRequestFor(source)?.family) ?? 'happy'];
  return (
    <div className="relative">
      {active &&
        NOTES.map((n) => (
        <span
          key={n.char}
          aria-hidden
          className="absolute top-2 animate-[omok-note_2.8s_ease-out_infinite] text-2xl text-leaf-600 opacity-0"
          style={{ left: n.left, animationDelay: n.delay, ['--drift' as string]: n.drift }}
        >
          {n.char}
        </span>
      ))}
      <Image
        src={studioArt(friend, 'compose')}
        alt=""
        width={400}
        height={400}
        preload
        className={`size-[168px] origin-bottom ${active ? 'motion-safe:animate-[omok-sway_1.6s_ease-in-out_infinite]' : ''}`}
      />
    </div>
  );
}

/** 작곡을 기다리는 화면. 완성 확인은 SongWatcher가 한다 */
export function Composing({ pending }: { pending: PendingSong }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-col items-center rounded-[24px] border border-cream-line bg-surface px-5 pt-6 pb-7 text-center">
      <ComposingArt source={pending.source} />
      <p role="status" className="mt-3 text-base font-bold text-cocoa-900">
        ‘{pending.title}’{particle(pending.title, '을/를')} 만들고 있어요
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-taupe-500">
        {pending.mode === 'suno' ? '1~3분쯤 걸려요. 다른 탭에 다녀와도 돼요.' : '잠깐이면 돼요.'}
      </p>
      <p className="mt-4 text-[13px] text-taupe-500 tabular-nums">{elapsedLabel(now - new Date(pending.startedAt).getTime())}</p>
    </div>
  );
}
