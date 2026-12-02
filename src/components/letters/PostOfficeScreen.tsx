'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MusicNotesSimpleIcon, ShareNetworkIcon } from '@phosphor-icons/react';
import { NeedsSupabase } from '@/components/community/NeedsSupabase';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, ButtonLink } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import { formatDotDate } from '@/lib/date';
import { deleteLetter, letterPath, listMyLetters, type Letter } from '@/lib/letters';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { shareLetter } from './shareLetter';

/** 온기 우체국: 편지 쓰기와 보낸 편지 목록 (링크 보내기·지우기). 화면을 다시 열 때마다 목록을 새로 불러온다 */
export function PostOfficeScreen() {
  const supabase = useSupabase();
  const [letters, setLetters] = useState<Letter[] | 'error' | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    listMyLetters(supabase)
      .then((list) => !cancelled && setLetters(list))
      .catch(() => !cancelled && setLetters('error'));
    return () => {
      cancelled = true;
    };
  }, [supabase, attempt]);

  async function remove(letter: Letter) {
    if (!supabase || !window.confirm('이 편지를 지울까요? 링크로도 볼 수 없게 돼요.')) return;
    try {
      await deleteLetter(supabase, letter.id);
      setLetters((list) => (Array.isArray(list) ? list.filter((l) => l.id !== letter.id) : list));
      toast('편지를 지웠어요.');
    } catch (error) {
      toast(error instanceof Error ? error.message : '편지를 지우지 못했어요.', { tone: 'error' });
    }
  }

  let list;
  if (supabase === null) list = <NeedsSupabase />;
  else if (supabase === undefined || letters === null) list = <div aria-label="보낸 편지를 불러오는 중" className="h-28 animate-pulse rounded-[18px] bg-line/60" />;
  else if (letters === 'error')
    list = (
      <div className="flex flex-col items-center rounded-[18px] border border-cream-line bg-surface px-5 py-6 text-center">
        <p className="font-bold text-cocoa-900">보낸 편지를 불러오지 못했어요</p>
        <Button
          variant="secondary"
          onClick={() => {
            setLetters(null);
            setAttempt((n) => n + 1);
          }}
          className="mt-4"
        >
          다시 불러오기
        </Button>
      </div>
    );
  else if (letters.length === 0)
    list = <p className="rounded-[18px] border border-dashed border-cream-line px-4 py-6 text-center text-sm text-taupe-500">보낸 편지가 없어요.</p>;
  else
    list = (
      <ul className="space-y-2.5">
        {letters.map((letter) => (
          <li key={letter.id} className="overflow-hidden rounded-[18px] border border-cream-line bg-surface">
            <Link href={letterPath(letter.id)} className="block px-4 pt-3.5 pb-3 active:bg-black/5">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-bold text-cocoa-900">To. {letter.to}</span>
                <span className="shrink-0 text-xs text-taupe-500">{formatDotDate(letter.createdAt)}</span>
              </span>
              <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-cocoa-900/80">{letter.content}</span>
              {letter.song && (
                <span className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-leaf-600">
                  <MusicNotesSimpleIcon size={14} aria-hidden />
                  <span className="truncate">{letter.song.title}</span>
                </span>
              )}
            </Link>
            <div className="flex border-t border-cream-line text-sm">
              <button
                type="button"
                onClick={() => shareLetter(letter.id)}
                className="flex h-11 flex-1 items-center justify-center gap-1.5 font-semibold text-cocoa-900 active:bg-black/5"
              >
                <ShareNetworkIcon size={16} aria-hidden />
                링크 보내기
              </button>
              <button
                type="button"
                onClick={() => remove(letter)}
                aria-label={`${letter.to}에게 보낸 편지 지우기`}
                className="h-11 border-l border-cream-line px-5 text-taupe-500 active:bg-black/5"
              >
                지우기
              </button>
            </div>
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <PageHeader title="온기 우체국" />
      <Image src="/village/post-office.webp" alt="" width={600} height={496} preload sizes="176px" className="mx-auto h-auto w-44" />
      <div className="px-4 pb-4">
        <p className="mt-2 text-center text-sm text-taupe-500">노래를 담은 편지를 링크로 보내요.</p>
        <ButtonLink href="/post-office/write" className="mt-4 w-full">
          편지 쓰기
        </ButtonLink>
        <section aria-labelledby="sent-letters" className="mt-8">
          <h2 id="sent-letters" className="mb-2.5 px-1 text-sm font-bold text-cocoa-900">
            보낸 편지 {Array.isArray(letters) && letters.length > 0 && <span className="text-taupe-500">{letters.length}</span>}
          </h2>
          {list}
        </section>
      </div>
    </>
  );
}
