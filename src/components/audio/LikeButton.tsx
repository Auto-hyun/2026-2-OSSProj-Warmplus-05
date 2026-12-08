'use client';

import { HeartIcon } from '@phosphor-icons/react';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { isSharedNewcomer } from '@/lib/sharedTest';
import type { SongRef } from '@/lib/songLikes';
import { useSongLikes } from '@/lib/useSongLikes';

type Props = {
  /** 하트를 누를 노래: 올라간 노래, 또는 처음 누를 때 올릴 내 노래 */
  song: SongRef;
  title: string;
  /** 순위 화면처럼 좋아요 수를 같이 보여 줄 때 */
  count?: number;
};

/** 노래의 좋아요. 좋아요 수로 Music Top 10 순위가 정해진다 */
export function LikeButton({ song, title, count }: Props) {
  const likes = useSongLikes();
  if (!likes.available) return null;
  const on = likes.liked(song);

  async function toggle() {
    // 공유 링크·게스트로 온 사람: 좋아요는 카카오로 로그인하고
    if (isSharedNewcomer()) {
      toast('좋아요는 카카오로 로그인하고 누를 수 있어요.');
      return;
    }
    try {
      await likes.toggle(song);
    } catch (error) {
      toast(error instanceof Error ? error.message : '좋아요를 누르지 못했어요.', { tone: 'error' });
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!likes.ready}
      aria-label={`${title} 좋아요`}
      aria-pressed={on}
      className="flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-full px-2 transition-colors active:bg-black/5 disabled:opacity-40"
    >
      <HeartIcon size={20} weight={on ? 'fill' : 'regular'} aria-hidden className={cn(on ? 'text-[#e4627d]' : 'text-ink-400')} />
      {count !== undefined && <span className="text-sm font-semibold text-cocoa-900 tabular-nums">{count}</span>}
    </button>
  );
}
