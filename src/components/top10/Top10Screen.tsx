'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LikeButton } from '@/components/audio/LikeButton';
import { PlayButton } from '@/components/audio/PlayButton';
import { NeedsSupabase } from '@/components/community/NeedsSupabase';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { getMood } from '@/data/moods';
import { cn } from '@/lib/cn';
import { songRanking, type RankedSong } from '@/lib/songLikes';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { likedSongsNow, useSongLikes } from '@/lib/useSongLikes';

/** base: 순위를 불러온 순간 내가 좋아요한 곡. 그 뒤에 누른 하트만큼 개수를 더하고 뺀다 */
type Feed = { status: 'loading' } | { status: 'error' } | { status: 'ready'; ranking: RankedSong[]; base: ReadonlySet<string> };

/** Music Top 10: 좋아요를 많이 받은 곡 풀 노래. 순서는 화면을 열 때 정하고, 하트를 눌러도 자리는 그대로 둔다 */
export function Top10Screen() {
  const supabase = useSupabase();
  const likes = useSongLikes();
  const [feed, setFeed] = useState<Feed>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // 내 좋아요를 먼저 불러와야 개수 계산의 기준(base)이 맞는다
  useEffect(() => {
    if (!supabase || !likes.ready) return;
    let cancelled = false;
    songRanking(supabase)
      .then((ranking) => !cancelled && setFeed({ status: 'ready', ranking, base: likedSongsNow() }))
      .catch(() => !cancelled && setFeed({ status: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [supabase, likes.ready, attempt]);

  let body;
  if (supabase === null) body = <NeedsSupabase />;
  else if (supabase === undefined || feed.status === 'loading')
    body = (
      <div aria-label="순위를 불러오는 중" className="space-y-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-[18px] bg-line/60" />
        ))}
      </div>
    );
  else if (feed.status === 'error')
    body = (
      <div className="flex flex-col items-center rounded-[24px] border border-cream-line bg-surface px-5 py-8 text-center">
        <p className="font-bold text-cocoa-900">순위를 불러오지 못했어요</p>
        <Button
          variant="secondary"
          onClick={() => {
            setFeed({ status: 'loading' });
            setAttempt((n) => n + 1);
          }}
          className="mt-4"
        >
          다시 불러오기
        </Button>
      </div>
    );
  else if (feed.ranking.length === 0)
    body = (
      <p className="rounded-[24px] border border-dashed border-cream-line px-4 py-8 text-center text-sm leading-relaxed text-taupe-500">
        아직 좋아요를 받은 노래가 없어요.
        <br />
        노래를 들으며 재생 구슬을 눌러 하트를 누르면 순위에 올라요.
        <br />
        <Link href="/create" className="mt-3 inline-block font-semibold text-leaf-600 underline underline-offset-2">
          노래 만들러 가기
        </Link>
      </p>
    );
  else
    body = (
      <ol aria-label="좋아요 순위" className="space-y-2">
        {feed.ranking.map(({ song, likes: count }, i) => {
          const mood = getMood(song.mood);
          const now = count + Number(likes.liked(song.file)) - Number(feed.base.has(song.file));
          return (
            <li key={song.file} className="flex items-center gap-3 rounded-[18px] border border-cream-line bg-surface py-2 pr-1.5 pl-3">
              <span className={cn('w-6 shrink-0 text-center text-[17px] font-bold whitespace-nowrap tabular-nums', i < 3 ? 'text-leaf-600' : 'text-taupe-500')}>{i + 1}</span>
              <Image src={mood.marble} alt="" width={160} height={160} sizes="40px" className="size-10 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold text-cocoa-900">{song.title}</span>
                <span className="block text-xs text-taupe-500">{mood.label}</span>
              </span>
              <PlayButton track={{ title: song.title, url: song.url }} size="sm" tone="soft" />
              <LikeButton song={song.file} title={song.title} count={now} />
            </li>
          );
        })}
      </ol>
    );

  return (
    <>
      <PageHeader title="Music Top 10" />
      <Image src="/village/stage.webp" alt="" width={600} height={522} preload sizes="176px" className="mx-auto h-auto w-44" />
      <div className="px-4 pt-3 pb-4">{body}</div>
    </>
  );
}
