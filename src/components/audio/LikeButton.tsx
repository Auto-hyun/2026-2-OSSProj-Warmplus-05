'use client';

import { HeartIcon } from '@phosphor-icons/react';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { useSongLikes } from '@/lib/useSongLikes';

type Props = {
  /** 곡 풀 파일 이름 (예: sad-3) */
  song: string;
  title: string;
  /** 순위 화면처럼 좋아요 수를 같이 보여 줄 때 */
  count?: number;
};

/** 곡 풀 노래의 좋아요. 좋아요 수로 Music Top 10 순위가 정해진다 */
export function LikeButton({ song, title, count }: Props) {
  const likes = useSongLikes();
  if (!likes.available) return null;
  const on = likes.liked(song);

  async function toggle() {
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
