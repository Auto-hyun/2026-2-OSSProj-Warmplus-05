'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { BgmPicker } from '@/components/community/BgmPicker';
import { NeedsSupabase } from '@/components/community/NeedsSupabase';
import { AppBar } from '@/components/layout/AppBar';
import { toast } from '@/components/ui/Toast';
import { track } from '@/lib/events';
import { LETTER_CONTENT_MAX, LETTER_NAME_MAX, letterPath, sendLetter, validateLetter } from '@/lib/letters';
import { knownSongAt } from '@/lib/music/pool';
import { pickableSongs } from '@/lib/songs';
import { useApp } from '@/lib/storage/useApp';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { shareOwnSong } from '@/lib/useSongLikes';

const length = (s: string) => Array.from(s.trim()).length;

const INPUT = 'h-12 w-full rounded-2xl border border-cream-line bg-surface px-4 text-base text-cocoa-900';

/** 편지 쓰기: 받는 사람, 내용, 보내는 사람, 같이 보낼 노래(내 노래 중 곡 풀 노래와 실시간으로 만든 곡). 보내면 그 편지 화면으로 간다. ?to=: 답장 */
export function LetterWriteScreen() {
  const router = useRouter();
  const toParam = useSearchParams().get('to') ?? '';
  const supabase = useSupabase();
  const savedName = useApp((s) => s.profile.nickname);
  const songs = useApp((s) => pickableSongs(s).filter((song) => knownSongAt(song.audioUrl)));
  const [to, setTo] = useState(toParam);
  // 숨겨 두었던 이 화면에 다른 답장 상대(?to=)를 들고 다시 들어오면 받는 사람만 바꾼다
  const [lastToParam, setLastToParam] = useState(toParam);
  if (toParam !== lastToParam) {
    setLastToParam(toParam);
    if (toParam) setTo(toParam);
  }
  const [content, setContent] = useState('');
  // 고치기 전까지는 내 이름
  const [from, setFrom] = useState<string | null>(null);
  const [songId, setSongId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const fromName = from ?? savedName ?? '';
  const song = songs?.find((s) => s.id === songId) ?? null;
  const letter = { to, from: fromName, content, song: song && { title: song.title, url: song.audioUrl, songId: null } };
  const valid = validateLetter(letter) === null;

  async function submit() {
    if (!supabase || !valid || sending) return;
    setSending(true);
    try {
      // 같이 보내는 내 노래는 Music Top 10에 올려 두어 받는 사람이 그 노래에 하트를 누를 수 있게 한다. 못 올려도 편지는 보낸다
      const songId = song ? await shareOwnSong(supabase, song).catch(() => null) : null;
      const sent = await sendLetter(supabase, { ...letter, song: letter.song && { ...letter.song, songId } });
      track('letter_send', { song: Boolean(song) });
      // 떠난 화면은 숨겨졌다가 다시 열린다(cacheComponents). 다음 편지는 빈 칸에서 시작하게 비운다
      setTo('');
      setContent('');
      setFrom(null);
      setSongId(null);
      setSending(false);
      router.replace(letterPath(sent.id));
    } catch (error) {
      toast(error instanceof Error ? error.message : '편지를 보내지 못했어요.', { tone: 'error' });
      setSending(false);
    }
  }

  if (supabase === null) {
    return (
      <>
        <AppBar title="편지 쓰기" backHref="/post-office" />
        <div className="px-4">
          <NeedsSupabase />
        </div>
      </>
    );
  }

  const sendButton = (
    <button
      type="button"
      onClick={submit}
      disabled={!valid || sending || !supabase}
      className="h-10 rounded-full bg-leaf-600 px-4 text-sm font-bold text-white active:brightness-95 disabled:bg-line disabled:text-ink-400"
    >
      {sending ? '보내는 중…' : '보내기'}
    </button>
  );

  return (
    <>
      <AppBar title="편지 쓰기" backHref="/post-office" right={sendButton} />
      <div className="space-y-5 px-4 pb-32">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-cocoa-900">받는 사람</span>
          <input value={to} onChange={(e) => setTo(e.target.value)} maxLength={LETTER_NAME_MAX * 2} placeholder={`${LETTER_NAME_MAX}자까지`} className={INPUT} />
          {length(to) > LETTER_NAME_MAX && <span className="mt-1 block text-right text-xs text-danger">{LETTER_NAME_MAX}자까지예요.</span>}
        </label>

        <div>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-cocoa-900">내용</span>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={10}
              className="w-full resize-none rounded-2xl border border-cream-line bg-surface px-4 py-3 text-base leading-relaxed text-cocoa-900"
            />
          </label>
          <p className={length(content) > LETTER_CONTENT_MAX ? 'text-right text-xs text-danger' : 'text-right text-xs text-taupe-500'}>
            {length(content)}/{LETTER_CONTENT_MAX}
          </p>
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-cocoa-900">보내는 사람</span>
          <input
            value={fromName}
            onChange={(e) => setFrom(e.target.value)}
            maxLength={LETTER_NAME_MAX * 2}
            placeholder={`${LETTER_NAME_MAX}자까지`}
            className={INPUT}
          />
          {length(fromName) > LETTER_NAME_MAX && <span className="mt-1 block text-right text-xs text-danger">{LETTER_NAME_MAX}자까지예요.</span>}
        </label>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-cocoa-900">같이 보낼 노래</h2>
          {songs && songs.length > 0 ? (
            <BgmPicker songs={songs} value={song?.id ?? null} onChange={setSongId} noneLabel="노래 없이" />
          ) : (
            <p className="rounded-2xl border border-dashed border-cream-line px-4 py-4 text-sm text-taupe-500">
              아직 만든 노래가 없어요.{' '}
              <Link href="/create" className="font-semibold text-leaf-600 underline underline-offset-2">
                노래 만들러 가기
              </Link>
            </p>
          )}
        </section>
      </div>
    </>
  );
}
