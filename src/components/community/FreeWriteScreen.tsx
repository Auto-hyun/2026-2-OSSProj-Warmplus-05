'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AppBar } from '@/components/layout/AppBar';
import { toast } from '@/components/ui/Toast';
import { track } from '@/lib/events';
import { createFreePost, FREE_CONTENT_MAX, FREE_TITLE_MAX, validateFreePost } from '@/lib/freeBoard';
import { claimNickname, NICKNAME_TAKEN } from '@/lib/nickname';
import { pickableSongs } from '@/lib/songs';
import { cleanName, isNicknameValid, NICKNAME_MAX } from '@/lib/storage/store';
import { useApp, useStore } from '@/lib/storage/useApp';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { shareOwnSong } from '@/lib/useSongLikes';
import { BgmPicker } from './BgmPicker';
import { NeedsSupabase } from './NeedsSupabase';

const length = (s: string) => Array.from(s.trim()).length;

/** 자유게시판 글쓰기: 제목과 내용을 적어 올린다 (Supabase). 내 노래를 같이 들을 곡으로 붙일 수 있다 (?song=) */
export function FreeWriteScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = useSupabase();
  const [sending, setSending] = useState(false);
  const songs = useApp(pickableSongs);
  const songParam = params.get('song');
  const [bgmId, setBgmId] = useState<string | null>(songParam);
  // 숨겨 두었던 이 화면에 다른 노래(?song=)를 들고 다시 들어오면 그 노래로 바꾼다. 쓰던 글은 그대로
  const [lastSongParam, setLastSongParam] = useState(songParam);
  if (songParam !== lastSongParam) {
    setLastSongParam(songParam);
    if (songParam) setBgmId(songParam);
  }
  // 지운 노래 등 없는 곡이면 배경음악 없이
  const bgm = songs?.find((s) => s.id === bgmId) ?? null;
  const store = useStore();
  const savedName = useApp((s) => s.profile.nickname);
  const [name, setName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const askName = savedName === null || editingName;
  const nickname = askName ? cleanName(name) : (savedName ?? '');
  const valid = validateFreePost({ nickname, title, content }) === null && isNicknameValid(nickname);

  async function submit() {
    if (!supabase || !valid || sending) return;
    setSending(true);
    try {
      // 다른 사람이 쓰는 이름으로는 올리지 않는다. 올리는 이름은 이 글에만 쓰는 이름이라도 내 이름으로 맡아 둔다
      if ((await claimNickname(supabase, nickname)) === 'taken') {
        toast(NICKNAME_TAKEN, { tone: 'error' });
        setSending(false);
        return;
      }
      // 이름이 아직 없을 때만 내 이름으로 저장한다. 바꾸기로 고친 이름은 이 글에만 쓴다
      if (savedName === null) store.setNickname(nickname);
      // 배경음악으로 붙인 내 노래는 Music Top 10에 올려 두어 읽는 사람이 그 노래에 하트를 누를 수 있게 한다. 못 올려도 글은 올린다
      const songId = bgm ? await shareOwnSong(supabase, bgm).catch(() => null) : null;
      await createFreePost(supabase, { nickname, title, content, bgm: bgm && { title: bgm.title, url: bgm.audioUrl, songId } });
      track('post_create', { board: 'free', bgm: Boolean(bgm) });
      toast('글을 올렸어요!');
      // 떠난 화면은 지워지지 않고 숨겨졌다가 다시 열린다(cacheComponents). 다음 글은 빈 칸에서 시작하게 비운다
      setTitle('');
      setContent('');
      setEditingName(false);
      setBgmId(null);
      setSending(false);
      router.replace('/community?board=free');
    } catch (error) {
      toast(error instanceof Error ? error.message : '글을 올리지 못했어요.', { tone: 'error' });
      setSending(false);
    }
  }

  const sendButton = (
    <button
      type="button"
      onClick={submit}
      disabled={!valid || sending || !supabase}
      className="h-10 rounded-full bg-leaf-600 px-4 text-sm font-bold text-white active:brightness-95 disabled:bg-line disabled:text-ink-400"
    >
      {sending ? '올리는 중…' : '올리기'}
    </button>
  );

  if (supabase === null) {
    return (
      <>
        <AppBar title="자유게시판 글쓰기" backHref="/community?board=free" />
        <div className="px-4">
          <NeedsSupabase />
        </div>
      </>
    );
  }

  return (
    <>
      <AppBar title="자유게시판 글쓰기" backHref="/community?board=free" right={sendButton} />
      <div className="space-y-4 px-4 pb-32">
        {savedName !== undefined &&
          (askName ? (
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-cocoa-900">커뮤니티에서 쓸 이름</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={NICKNAME_MAX * 2}
                placeholder={`${NICKNAME_MAX}자까지`}
                className="h-12 w-full rounded-2xl border border-cream-line bg-surface px-4 text-base text-cocoa-900"
              />
            </label>
          ) : (
            <p className="text-sm text-taupe-500">
              <b className="text-cocoa-900">{savedName}</b> 이름으로 올려요 ·{' '}
              <button
                type="button"
                onClick={() => {
                  setName(savedName ?? '');
                  setEditingName(true);
                }}
                className="underline underline-offset-2"
              >
                바꾸기
              </button>
            </p>
          ))}

        <label className="block">
          <span className="sr-only">제목</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={FREE_TITLE_MAX * 2}
            placeholder="제목"
            className="h-12 w-full rounded-2xl border border-cream-line bg-surface px-4 text-base font-bold text-cocoa-900"
          />
        </label>
        {length(title) > FREE_TITLE_MAX && <p className="-mt-2 text-right text-xs text-danger">제목은 {FREE_TITLE_MAX}자까지예요.</p>}

        <div>
          <label className="block">
            <span className="sr-only">내용</span>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={10}
              placeholder="자유롭게 이야기를 적어 주세요"
              className="w-full resize-none rounded-2xl border border-cream-line bg-surface px-4 py-3 text-base leading-relaxed text-cocoa-900"
            />
          </label>
          <p className={length(content) > FREE_CONTENT_MAX ? 'text-right text-xs text-danger' : 'text-right text-xs text-taupe-500'}>
            {length(content)}/{FREE_CONTENT_MAX}
          </p>
        </div>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-cocoa-900">같이 들을 노래</h2>
          {songs && songs.length > 0 ? (
            <BgmPicker songs={songs} value={bgm?.id ?? null} onChange={setBgmId} />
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
