'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { TrophyIcon } from '@phosphor-icons/react';
import { LikeButton } from '@/components/audio/LikeButton';
import { PlayButton } from '@/components/audio/PlayButton';
import { NeedsSupabase } from '@/components/community/NeedsSupabase';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { getMood } from '@/data/moods';
import { cn } from '@/lib/cn';
import { knownSongAt, type KnownSong } from '@/lib/music/pool';
import { songRanking, TOP_SIZE, type RankedSong, type SongRef } from '@/lib/songLikes';
import { originalTitle, savedSongs } from '@/lib/songs';
import type { Song } from '@/lib/storage/types';
import { useApp } from '@/lib/storage/useApp';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { likedSongsNow, useSongLikes } from '@/lib/useSongLikes';

/** base: 순위를 불러온 순간 내가 좋아요한 노래(id). 그 뒤에 누른 하트만큼 개수를 더하고 뺀다 */
type Feed = { status: 'loading' } | { status: 'error' } | { status: 'ready'; ranking: RankedSong[]; base: ReadonlySet<string> };

/** 순위 보기 탭. 주소 ?view=rest · ?view=mine. 누르면 서버를 거치지 않고 주소만 바꾼다 (window.history: useSearchParams가 따라온다) */
const VIEWS = [
  { value: 'top', label: 'Top 10', href: '/top10' },
  { value: 'rest', label: 'Top 11~', href: '/top10?view=rest' },
  { value: 'mine', label: '내 노래', href: '/top10?view=mine' },
] as const;
type View = (typeof VIEWS)[number]['value'];

const LIST_LABEL: Record<View, string> = { top: '좋아요 순위', rest: '좋아요 순위 11위부터', mine: '내 노래 순위' };

/**
 * 목록 한 줄. id: 올라간 노래 id (아직 안 올린 내 노래는 null), rank: 순위 (좋아요를 아직 못 받은 내 노래는 null),
 * sub: 아랫줄 (없으면 한 줄), like: 하트를 누를 노래
 */
type Row = { id: string | null; song: KnownSong; title: string; sub: string | null; rank: number | null; likes: number; like: SongRef };

/** 순위 행: 작곡 때 제목과 작곡가의 지금 닉네임 */
const rankRow = (r: RankedSong, rank: number): Row => ({
  id: r.id,
  song: r.song,
  title: r.title,
  sub: r.maker,
  rank,
  likes: r.likes,
  like: { id: r.id, file: r.song.file },
});

/**
 * 내 노래: 저장한 곡 중 곡 풀 노래와 실시간으로 만든 곡(같은 곡은 한 줄)을 내가 붙인 이름으로, 순위가 높은 곡부터.
 * 좋아요를 아직 못 받은 곡은 저장한 순서대로 뒤에. 아랫줄은 순위에서 보이는 이름(작곡 때 이름)이고, 내가 붙인 이름과 같으면 뺀다
 */
function myRows(ranking: RankedSong[], songs: Song[]): Row[] {
  // 내가 올린 노래는 곡 파일마다 하나라서, 순위의 내 노래를 곡 파일로 찾는다
  const ranked = new Map(ranking.flatMap((r, i) => (r.mine ? [[r.song.file, { r, rank: i + 1 }] as const] : [])));
  const rows = new Map<string, Row>();
  for (const saved of songs) {
    const song = knownSongAt(saved.audioUrl);
    if (!song || rows.has(song.file)) continue;
    const hit = ranked.get(song.file);
    const shown = hit?.r.title ?? originalTitle(saved);
    rows.set(song.file, {
      id: hit?.r.id ?? null,
      song,
      title: saved.title,
      sub: shown === saved.title ? null : shown,
      rank: hit?.rank ?? null,
      likes: hit?.r.likes ?? 0,
      // 하트는 내 노래로 누른다: 이번에 처음 누를 때 한 번 다시 올려 순위의 제목도 작곡 때 이름으로 맞춘다
      like: { file: song.file, own: originalTitle(saved) },
    });
  }
  const order = (row: Row) => row.rank ?? Number.MAX_SAFE_INTEGER;
  return [...rows.values()].sort((a, b) => order(a) - order(b));
}

const NOTE = 'rounded-[24px] border border-dashed border-cream-line px-4 py-8 text-center text-sm leading-relaxed text-taupe-500';

const CREATE_LINK = (
  <Link href="/create" className="mt-3 inline-block font-semibold text-leaf-600 underline underline-offset-2">
    노래 만들러 가기
  </Link>
);

const EMPTY: Record<View, ReactNode> = {
  top: (
    <p className={NOTE}>
      아직 좋아요를 받은 노래가 없어요.
      <br />
      노래를 들으며 재생 구슬을 눌러 하트를 누르면 순위에 올라요.
      <br />
      {CREATE_LINK}
    </p>
  ),
  rest: <p className={NOTE}>아직 11위부터는 노래가 없어요.</p>,
  mine: (
    <p className={NOTE}>
      아직 저장한 노래가 없어요.
      <br />
      {CREATE_LINK}
    </p>
  ),
};

/**
 * Music Top 10: 좋아요를 많이 받은 노래 (작곡가가 올린 노래, 작곡 때 제목과 작곡가의 지금 닉네임으로 보인다).
 * 탭으로 Top 10 · 11위부터 · 내 노래(저장한 노래의 순위)를 본다.
 * 세 탭이 한 번 불러온 순위를 나눠 쓰고, 순서는 화면을 열 때 정해 하트를 눌러도 자리는 그대로 둔다
 */
export function Top10Screen() {
  const param = useSearchParams().get('view');
  const view: View = param === 'rest' || param === 'mine' ? param : 'top';
  const supabase = useSupabase();
  const likes = useSongLikes();
  const mySongs = useApp(savedSongs);
  const [feed, setFeed] = useState<Feed>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  // 초록 박스는 이번에 탭을 눌렀을 때만 미끄러진다. 숨겨 두었던 화면(cacheComponents)이 다른 탭 주소로 다시 열리면 그 자리에 바로 둔다
  const [sliding, setSliding] = useState(false);
  useLayoutEffect(() => () => setSliding(false), []);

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
  else if (supabase === undefined || feed.status === 'loading' || !mySongs)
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
  else {
    const { ranking, base } = feed;
    const rows =
      view === 'mine'
        ? myRows(ranking, mySongs)
        : view === 'rest'
          ? ranking.slice(TOP_SIZE).map((r, i) => rankRow(r, TOP_SIZE + i + 1))
          : ranking.slice(0, TOP_SIZE).map((r, i) => rankRow(r, i + 1));
    // 순위 칸은 두 자리가 들어가는 너비, 세 자리(100위~)가 있으면 더 넓게. 앱 전체가 overflow-wrap:anywhere라 숫자 줄바꿈도 막는다
    const wide = rows.some((row) => (row.rank ?? 0) >= 100);
    body =
      rows.length === 0 ? (
        EMPTY[view]
      ) : (
        <ol aria-label={LIST_LABEL[view]} className="space-y-2">
          {rows.map(({ id, song, title, sub, rank, likes: count, like }) => {
            const now = count + Number(likes.liked(like)) - Number(id !== null && base.has(id));
            return (
              <li key={id ?? song.file} className="flex items-center gap-3 rounded-[18px] border border-cream-line bg-surface py-2 pr-1.5 pl-3">
                <span
                  className={cn(
                    'shrink-0 text-center text-[17px] font-bold whitespace-nowrap tabular-nums',
                    wide ? 'w-9' : 'w-6',
                    rank !== null && rank <= 3 ? 'text-leaf-600' : 'text-taupe-500',
                  )}
                >
                  {rank ?? (
                    <>
                      <span aria-hidden>–</span>
                      <span className="sr-only">순위 없음</span>
                    </>
                  )}
                </span>
                <Image src={getMood(song.mood).marble} alt="" width={160} height={160} sizes="40px" className="size-10 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-cocoa-900">{title}</span>
                  {sub && <span className="block truncate text-xs text-taupe-500">{sub}</span>}
                </span>
                <PlayButton track={{ title, url: song.url, song: like }} size="sm" tone="soft" />
                <LikeButton song={like} title={title} count={now} />
              </li>
            );
          })}
        </ol>
      );
  }

  return (
    <>
      <PageHeader title="Music Top 10" />
      <Image src="/village/stage.webp" alt="" width={600} height={522} preload sizes="176px" className="mx-auto h-auto w-44" />
      <div className="space-y-3 px-4 pt-3 pb-4">
        <div role="tablist" aria-label="순위 보기" className="relative flex rounded-[17px] border border-cream-line bg-bg p-1">
          {/* 고른 탭 뒤의 초록 박스 하나. 탭 너비만큼 옆으로 옮긴다 */}
          <span
            aria-hidden
            className={cn(
              'absolute inset-y-1 left-1 w-[calc((100%_-_0.5rem)/3)] rounded-[14px] bg-leaf-600',
              sliding && 'transition-transform duration-300 ease-out motion-reduce:transition-none',
            )}
            style={{ transform: `translateX(${VIEWS.findIndex((v) => v.value === view) * 100}%)` }}
          />
          {VIEWS.map((v) => (
            <button
              key={v.value}
              type="button"
              role="tab"
              aria-selected={view === v.value}
              onClick={() => {
                setSliding(true);
                window.history.replaceState(null, '', v.href);
              }}
              className={cn(
                'relative inline-flex h-10 flex-1 items-center justify-center gap-1 rounded-[14px] text-[15px] font-bold transition-colors duration-300',
                view === v.value ? 'text-white' : 'text-taupe-500 active:bg-black/5',
              )}
            >
              {v.value === 'top' && <TrophyIcon size={17} weight="fill" aria-hidden className="text-[#f2bf3f]" />}
              {v.label}
            </button>
          ))}
        </div>
        {body}
      </div>
    </>
  );
}
