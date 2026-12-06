'use client';

import Image from 'next/image';
import { useRef, useState, type FormEvent } from 'react';
import { BookmarkSimpleIcon, CheckIcon, PencilSimpleIcon, SparkleIcon } from '@phosphor-icons/react';
import { useAudio } from '@/components/audio/AudioProvider';
import { PlayButton } from '@/components/audio/PlayButton';
import { FAMILY_FRIEND, FRIEND_TINTS, studioArt } from '@/components/ui/FriendAvatar';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { formatDotDate } from '@/lib/date';
import { track } from '@/lib/events';
import { songRequestFor } from '@/lib/music/prompt';
import { recommendSongTitle } from '@/lib/music/titles';
import { ownSongRef, sourceLabel } from '@/lib/songs';
import { SONG_TITLE_MAX } from '@/lib/storage/store';
import type { Song } from '@/lib/storage/types';
import { useStore } from '@/lib/storage/useApp';

/**
 * 방금 완성된 노래 카드: 노래를 만든 감정 친구 그림 위에 큰 재생 버튼, 노래 이름, 저장.
 * 이름은 추천받기를 누르면 추천 이름으로 바뀌고(다시 누르면 다른 이름), 이름을 눌러 직접 쓸 수도 있다
 */
export function SongCard({ song }: { song: Song }) {
  const store = useStore();
  const audio = useAudio();
  const input = useRef<HTMLInputElement>(null);
  // Esc로 쓰던 이름을 버릴 때: 입력칸을 벗어나도 이름을 바꾸지 않는다
  const cancelled = useRef(false);
  // 직접 쓰는 중인 이름 (쓰지 않을 때는 null)
  const [draft, setDraft] = useState<string | null>(null);
  // 이미 추천한 이름: 다 추천하기 전까지는 다시 추천하지 않는다
  const [shown, setShown] = useState<string[]>([]);
  const friend = FAMILY_FRIEND[songRequestFor(song.source)?.family ?? 'happy'];
  const meta = [sourceLabel(song), formatDotDate(song.createdAt)].join(' · ');

  function rename(title: string) {
    if (!store.renameSong(song.id, title).ok) toast(`노래 이름은 1~${SONG_TITLE_MAX}자로 적어 주세요.`, { tone: 'error' });
    // 듣고 있는 노래면 구슬 플레이어 이름도 바꾼다
    else audio.rename(song.id, title.trim());
  }

  /** 다 쓰면(완료 키나 다른 곳을 누르면) 이름을 바꾼다. 비웠으면 알리고 원래 이름으로 (30자 넘게는 입력칸이 받지 않는다) */
  function finishDraft() {
    if (!cancelled.current && draft !== null && draft.trim() !== song.title) rename(draft);
    cancelled.current = false;
    setDraft(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    input.current?.blur();
  }

  function recommend() {
    const title = recommendSongTitle(song.source, [song.title, ...shown]);
    setShown([...shown, title]);
    rename(title);
  }

  function toggleSaved() {
    store.setSongSaved(song.id, !song.saved);
    if (!song.saved) track('song_save');
    toast(song.saved ? '저장을 취소했어요.' : '내 기록의 내 노래에 저장했어요!');
  }

  return (
    <div className="rounded-[24px] border border-cream-line bg-surface p-4">
      <div className="relative mx-auto aspect-square w-full max-w-[260px] rounded-[20px]" style={{ backgroundColor: FRIEND_TINTS[friend] }}>
        <Image src={studioArt(friend, 'done')} alt="노래를 만든 감정 친구" fill preload sizes="260px" className="object-contain p-4" />
        <PlayButton track={{ title: song.title, url: song.audioUrl, song: ownSongRef(song), id: song.id }} size="lg" className="absolute right-3 bottom-3 shadow-md" />
      </div>

      <form onSubmit={submit} className="mt-4">
        <label className="relative block">
          <span className="sr-only">노래 이름</span>
          <input
            ref={input}
            value={draft ?? song.title}
            onFocus={() => setDraft(song.title)}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={finishDraft}
            onKeyDown={(e) => {
              if (e.key !== 'Escape') return;
              cancelled.current = true;
              input.current?.blur();
            }}
            maxLength={SONG_TITLE_MAX}
            enterKeyHint="done"
            // 이름을 바꿀 때마다 살짝 튀어 바뀐 걸 알린다. 16px 미만이면 아이폰이 입력할 때 화면을 확대한다
            key={song.title}
            className="h-12 w-full animate-[omok-pop_0.2s_ease-out] overflow-hidden rounded-xl border border-dashed border-cream-line bg-transparent px-10 text-center text-[20px] font-bold text-ellipsis text-cocoa-900 outline-none focus:border-solid focus:border-leaf-600 focus:bg-bg"
          />
          <PencilSimpleIcon size={16} aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-taupe-500" />
        </label>
      </form>
      {/* 추천받기는 이름 바로 아래에: 누르면 위 이름 칸이 바뀐다 */}
      <div className="mt-2.5 flex justify-center">
        <button
          type="button"
          onClick={recommend}
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#efc65a] bg-[#fff4d6] px-6 text-[15px] font-bold text-cocoa-900 shadow-[0_2px_8px_rgba(233,169,58,0.25)] active:brightness-95"
        >
          <SparkleIcon size={17} weight="fill" aria-hidden className="text-[#e9a93a]" />
          이름 추천받기
        </button>
      </div>
      <p className="mt-2.5 truncate text-center text-xs text-taupe-500">{meta}</p>

      <button
        type="button"
        aria-pressed={song.saved}
        onClick={toggleSaved}
        className={cn(
          'mt-3 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full text-[14px] font-bold transition-colors',
          song.saved ? 'bg-leaf-600/15 text-leaf-600' : 'bg-leaf-600 text-white active:brightness-95',
        )}
      >
        {song.saved ? <CheckIcon size={15} weight="bold" aria-hidden /> : <BookmarkSimpleIcon size={15} weight="bold" aria-hidden />}
        {song.saved ? '저장됨' : '저장'}
      </button>
    </div>
  );
}
