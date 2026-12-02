'use client';

import { XIcon } from '@phosphor-icons/react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { hidesTabBar } from '@/components/layout/TabBar';
import { getMood } from '@/data/moods';
import { cn } from '@/lib/cn';
import { poolSongAt } from '@/lib/music/pool';
import { useAudio, type PlayableTrack } from './AudioProvider';
import { LikeButton } from './LikeButton';
import { PlayButton } from './PlayButton';

/**
 * 재생 중인 곡이 있으면 화면 오른쪽 아래에 떠 있는 구슬. above="tabs"(탭 레이아웃)에서 하단 바가 보이면 걸리지 않게 그 위에,
 * 바가 없는 화면(지도·장소)에서는 맨 아래 구석에. 구슬을 누르면 왼쪽으로 길어져 일시정지·좋아요(곡 풀 노래)·끄기가 나온다
 */
export function MiniPlayer({ above }: { above: 'tabs' | 'bottom' }) {
  const { current } = useAudio();
  const pathname = usePathname();
  if (!current) return null;
  const overTabs = above === 'tabs' && !hidesTabBar(pathname);

  return (
    <div
      className={cn(
        'pointer-events-none fixed inset-x-0 z-40 mx-auto flex max-w-[480px] justify-end px-4 transition-[bottom] duration-300',
        overTabs ? 'bottom-[calc(env(safe-area-inset-bottom)+80px)]' : 'bottom-[calc(env(safe-area-inset-bottom)+16px)]',
      )}
    >
      {/* 곡을 끄면 사라져서, 다음 곡은 다시 접힌 구슬로 시작한다 */}
      <MarblePlayer track={current} />
    </div>
  );
}

/** 곡 감정 색 구슬 (곡 풀 밖의 곡은 평온 구슬). 재생 중에는 천천히 돌고, 멈추면 그 자리에 선다 */
function MarblePlayer({ track }: { track: PlayableTrack }) {
  const { playing, stop } = useAudio();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pool = poolSongAt(track.url);

  // 펼친 채로 바깥을 누르면 다시 구슬만
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  return (
    <div
      ref={ref}
      className="pointer-events-auto flex max-w-full min-w-0 animate-[omok-pop_0.2s_ease-out] items-center rounded-full border border-cream-line bg-cream/95 p-1 shadow-[0_8px_24px_rgba(75,46,32,0.16)] backdrop-blur-xl"
    >
      {/* 접혀 있을 때는 폭 0으로 숨기고 누를 수도 없게(inert). 펼치면 구슬 왼쪽으로 길어진다 */}
      <div
        inert={!open}
        aria-hidden={!open}
        className={cn(
          'min-w-0 overflow-hidden transition-[max-width,opacity] duration-300 ease-out',
          open ? 'max-w-64 opacity-100' : 'max-w-0 opacity-0',
        )}
      >
        <div className="flex items-center gap-1 pr-1 pl-2">
          <PlayButton track={track} size="sm" />
          <p className="min-w-0 truncate px-1 text-sm font-semibold text-cocoa-900">{track.title}</p>
          {pool && <LikeButton song={pool.file} title={track.title} />}
          <button
            type="button"
            onClick={stop}
            aria-label="재생 끄기"
            className="grid size-9 shrink-0 place-items-center rounded-full text-taupe-500 active:bg-black/5"
          >
            <XIcon size={18} aria-hidden />
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${track.title} ${playing ? '재생 중' : '일시정지됨'}`}
        className="size-12 shrink-0 rounded-full transition-transform active:scale-95"
      >
        <Image
          src={getMood(pool?.mood ?? 'calm').marble}
          alt=""
          width={160}
          height={160}
          sizes="48px"
          draggable={false}
          className="size-full animate-[marble-spin_6s_linear_infinite] select-none"
          style={{ animationPlayState: playing ? 'running' : 'paused' }}
        />
      </button>
    </div>
  );
}
