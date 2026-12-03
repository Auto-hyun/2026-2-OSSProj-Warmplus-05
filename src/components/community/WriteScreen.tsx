'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AppBar } from '@/components/layout/AppBar';
import { OmokTalk } from '@/components/omok/OmokTalk';
import { toast } from '@/components/ui/Toast';
import { CONTENT_MAX, createPost } from '@/lib/community';
import { questionForDay } from '@/lib/dailyQuestion';
import { track } from '@/lib/events';
import { claimNickname, NICKNAME_TAKEN } from '@/lib/nickname';
import { pickableSongs } from '@/lib/songs';
import { cleanName, isNicknameValid, NICKNAME_MAX } from '@/lib/storage/store';
import { useApp, useStore } from '@/lib/storage/useApp';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { shareOwnSong } from '@/lib/useSongLikes';
import { useToday } from '@/lib/useToday';
import { BgmPicker } from './BgmPicker';
import { NeedsSupabase } from './NeedsSupabase';

const length = (s: string) => Array.from(s.trim()).length;

/** 오늘의 질문에 답하는 글쓰기: 질문은 하루에 하나(바꿀 수 없음)이고 글에 항상 붙는다. 내 노래를 배경음악으로 붙일 수 있다 */
export function WriteScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = useSupabase();
  const store = useStore();
  const savedName = useApp((s) => s.profile.nickname);
  // 오늘의 질문: 날짜는 브라우저에서만 읽어서(useToday), 그 전엔 질문을 보여 주지 않는다
  const today = useToday();
  const [content, setContent] = useState('');
  const [name, setName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [bgmId, setBgmId] = useState<string | null>(params.get('song'));
  const songs = useApp(pickableSongs);
  // 지운 노래 등 없는 곡이면 배경음악 없이
  const bgm = songs?.find((s) => s.id === bgmId) ?? null;
  const [sending, setSending] = useState(false);

  const topic = today ? questionForDay(today) : null;
  const askName = savedName === null || editingName;
  const nickname = askName ? cleanName(name) : (savedName ?? '');
  const valid = topic !== null && isNicknameValid(nickname) && length(content) >= 1 && length(content) <= CONTENT_MAX;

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
      await createPost(supabase, {
        nickname,
        topic,
        content: content.trim(),
        bgm: bgm && { title: bgm.title, url: bgm.audioUrl, songId },
      });
      track('post_create', { board: 'plaza', bgm: Boolean(bgm) });
      toast('이야기를 올렸어요!');
      // 떠난 화면은 지워지지 않고 숨겨졌다가 다시 열린다(cacheComponents). 다음 글은 빈 칸에서 시작하게 비운다
      setContent('');
      setEditingName(false);
      setBgmId(null);
      setSending(false);
      router.replace('/community');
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
        <AppBar title="글쓰기" backHref="/community" />
        <div className="px-4">
          <NeedsSupabase />
        </div>
      </>
    );
  }

  return (
    <>
      <AppBar title="글쓰기" backHref="/community" right={sendButton} />
      <div className="space-y-5 px-4 pb-32">
        {topic && <OmokTalk size="sm" avatar="/village/friends/yellow-face.webp" line={`오늘의 질문 “${topic}”`} />}

        <section className="space-y-2">
          {askName ? (
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-ink-600">커뮤니티에서 쓸 이름</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={NICKNAME_MAX * 2}
                placeholder={`${NICKNAME_MAX}자까지`}
                className="h-12 w-full rounded-2xl border border-line bg-surface px-4 text-base"
              />
            </label>
          ) : (
            <p className="text-sm text-ink-600">
              <b className="text-ink-900">{savedName}</b> 이름으로 올려요 ·{' '}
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
          )}

          <label className="block">
            <span className="sr-only">오늘의 이야기</span>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={7}
              placeholder="오늘 있었던 일을 들려주세요"
              className="w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3 text-base leading-relaxed"
            />
          </label>
          <p className={length(content) > CONTENT_MAX ? 'text-right text-xs text-danger' : 'text-right text-xs text-ink-400'}>
            {length(content)}/{CONTENT_MAX}
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink-600">배경음악</h2>
          {songs && songs.length > 0 ? (
            <BgmPicker songs={songs} value={bgm?.id ?? null} onChange={setBgmId} />
          ) : (
            <p className="rounded-2xl border border-dashed border-line px-4 py-4 text-sm text-ink-600">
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
