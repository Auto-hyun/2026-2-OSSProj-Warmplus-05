'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ShareNetworkIcon } from '@phosphor-icons/react';
import { PlayButton } from '@/components/audio/PlayButton';
import { NeedsSupabase } from '@/components/community/NeedsSupabase';
import { AppBar } from '@/components/layout/AppBar';
import { Button, ButtonLink } from '@/components/ui/Button';
import { formatDotDate } from '@/lib/date';
import { readLetter, type OpenedLetter } from '@/lib/letters';
import { sharedSongRef } from '@/lib/songs';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { shareLetter } from './shareLetter';

type Loaded = { id: string; letter: OpenedLetter | null } | { id: string; error: true };

/**
 * 링크로 연 편지 (/letter?id=). 처음 온 사람도 첫 화면(로그인) 없이 바로 읽는다.
 * 받은 사람에게는 답장 쓰기, 보낸 사람에게는 링크 보내기
 */
export function LetterScreen() {
  const id = useSearchParams().get('id') ?? '';
  const supabase = useSupabase();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    readLetter(supabase, id)
      .then((letter) => !cancelled && setLoaded({ id, letter }))
      .catch(() => !cancelled && setLoaded({ id, error: true }));
    return () => {
      cancelled = true;
    };
  }, [supabase, id, attempt]);

  let body;
  if (supabase === null) body = <NeedsSupabase />;
  else if (supabase === undefined || loaded?.id !== id) body = <div aria-label="편지를 불러오는 중" className="h-72 animate-pulse rounded-[24px] bg-line/60" />;
  else if ('error' in loaded)
    body = (
      <div className="flex flex-col items-center rounded-[24px] border border-cream-line bg-surface px-5 py-8 text-center">
        <p className="font-bold text-cocoa-900">편지를 불러오지 못했어요</p>
        <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)} className="mt-4">
          다시 불러오기
        </Button>
      </div>
    );
  else if (!loaded.letter)
    body = (
      <div className="flex flex-col items-center rounded-[24px] border border-cream-line bg-surface px-5 py-8 text-center">
        <p className="font-bold text-cocoa-900">편지를 찾을 수 없어요</p>
        <p className="mt-1 text-sm text-taupe-500">보낸 사람이 지웠거나 주소가 잘못됐어요.</p>
        <ButtonLink href="/" variant="secondary" className="mt-4">
          홈으로
        </ButtonLink>
      </div>
    );
  else {
    const { letter } = loaded;
    body = (
      <>
        <article className="rounded-[24px] border border-cream-line bg-cream px-5 pt-6 pb-5">
          <p className="font-bold text-cocoa-900">To. {letter.to}</p>
          <p className="mt-4 text-[15px] leading-7 break-words whitespace-pre-wrap text-cocoa-900">{letter.content}</p>
          <p className="mt-6 text-right font-bold text-cocoa-900">From. {letter.from}</p>
          <p className="mt-0.5 text-right text-xs text-taupe-500">{formatDotDate(letter.createdAt)}</p>
        </article>

        {letter.song && (
          <div className="mt-3 flex items-center gap-3 rounded-[18px] border border-cream-line bg-surface p-3">
            <PlayButton track={{ title: letter.song.title, url: letter.song.url, song: sharedSongRef(letter.song.songId, letter.song.url) }} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-cocoa-900">{letter.song.title}</span>
              <span className="block text-xs text-taupe-500">같이 보낸 노래</span>
            </span>
          </div>
        )}

        {letter.mine ? (
          <>
            <Button onClick={() => shareLetter(letter.id)} className="mt-6 w-full">
              <ShareNetworkIcon size={18} aria-hidden />
              링크 보내기
            </Button>
            <p className="mt-2 text-center text-xs text-taupe-500">링크를 받은 사람만 읽을 수 있어요.</p>
          </>
        ) : (
          <ButtonLink href={`/post-office/write?to=${encodeURIComponent(letter.from)}`} className="mt-6 w-full">
            답장 쓰기
          </ButtonLink>
        )}
      </>
    );
  }

  return (
    <>
      <AppBar title="편지" backHref="/" />
      <div className="px-4 pb-32">{body}</div>
    </>
  );
}
