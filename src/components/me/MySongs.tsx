'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { DotsThreeVerticalIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react';
import { useAudio } from '@/components/audio/AudioProvider';
import { PlayButton } from '@/components/audio/PlayButton';
import { Empty } from '@/components/ui/Empty';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { formatDotDate } from '@/lib/date';
import { ownSongRef, savedSongs, sourceLabel } from '@/lib/songs';
import { SONG_TITLE_MAX } from '@/lib/storage/store';
import { useApp, useStore } from '@/lib/storage/useApp';
import { SongRow } from '@/components/create/SongRow';
import { markSongsSeen, useNewSongs } from './newSongs';

function durationLabel(seconds: number | null): string | null {
  if (seconds === null) return null;
  const s = Math.round(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** 노래 썸네일 (Figma 원안 그림) */
const COVERS = ['/village/screens/cover-0.webp', '/village/screens/cover-1.webp'];

/** ⋮ 아래로 메뉴를 열려면 화면 아래에 이만큼(px) 자리가 있어야 한다: 메뉴 높이와 하단 탭 바·홈 바 자리. 모자라면 위로 연다 */
const MENU_ROOM = 240;

/** 노래마다 곡 id로 정해 둔 썸네일: 순서로 고르면 노래를 저장하거나 지울 때 다른 노래 그림까지 바뀐다 */
function coverOf(id: string): string {
  const sum = Array.from(id).reduce((n, c) => n + c.charCodeAt(0), 0);
  return COVERS[sum % COVERS.length];
}

/**
 * 내 노래: 맨 위에 방금 만든 노래(저장 전이어도, 저장 버튼과 함께), 그 아래 저장한 노래 (Figma 카드, 최근 것부터).
 * 저장한 노래는 ⋮ 메뉴에서 이름을 바꾸거나 지울 수 있다
 */
export function MySongs() {
  const songs = useApp(savedSongs);
  const allSongs = useApp((s) => s.songs);
  const newIds = useNewSongs().ids;
  const store = useStore();
  const audio = useAudio();
  const [menu, setMenu] = useState<string | null>(null);
  // 화면 아래쪽 노래의 메뉴는 ⋮ 위로 연다 (아래로 열면 화면 끝이나 탭 바에 가린다, MENU_ROOM)
  const [menuUp, setMenuUp] = useState(false);
  const menuBox = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);

  // 열린 ⋮ 메뉴는 바깥을 누르거나 Esc를 누르면 닫는다. Esc는 시트까지 닫지 않게 표시해 둔다 (MeSheet)
  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuBox.current?.contains(e.target as Node)) setMenu(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setMenu(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menu]);

  // 내 노래를 보다가 떠나면(다른 칸, 시트 닫기, /me 화면이 숨겨질 때) 방금 만든 노래는 본 것으로.
  // 치웠다가 곧바로 다시 세우는 것(개발 모드 Strict Mode)은 떠난 게 아니라서, 한 틱 미뤘다가 다시 세워지면 그만둔다
  const seenKey = newIds.join(',');
  const leaving = useRef(0);
  useEffect(() => {
    window.clearTimeout(leaving.current);
    return () => {
      leaving.current = window.setTimeout(() => markSongsSeen(seenKey));
    };
  }, [seenKey]);

  // /me 화면은 떠나도 숨겨 두었다가 다시 보여 준다 (cacheComponents): 돌아오면 메뉴·이름 바꾸기는 닫혀 있게
  useLayoutEffect(
    () => () => {
      setMenu(null);
      setEditing(null);
    },
    [],
  );

  if (!songs || !allSongs) return null;
  const fresh = newIds.map((id) => allSongs.find((s) => s.id === id)).filter((s) => s !== undefined);
  // 방금 만든 노래는 위에만 (저장해도 아래에 한 번 더 나오지 않게)
  const saved = songs.filter((s) => !newIds.includes(s.id));
  const freshBlock = fresh.length > 0 && (
    <section aria-label="방금 만든 노래" className="space-y-2.5">
      <h3 className="px-1 text-sm font-bold text-cocoa-900">방금 만든 노래</h3>
      <ul className="space-y-2.5">
        {fresh.map((song) => (
          <li key={song.id}>
            <SongRow song={song} />
          </li>
        ))}
      </ul>
      <p className="px-1 text-xs text-taupe-500">저장한 노래는 계속 남고, 저장하지 않은 노래는 새 노래를 만들면 사라져요.</p>
    </section>
  );

  function saveTitle(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const title = editing.title.trim();
    // 이름을 그대로 두면 그냥 닫는다 (지금 규칙보다 긴 예전 이름도 그대로 둘 수 있게)
    if (title === songs?.find((s) => s.id === editing.id)?.title) setEditing(null);
    else if (store.renameSong(editing.id, title).ok) {
      // 듣고 있는 노래면 구슬 플레이어 이름도 바꾼다
      audio.rename(editing.id, title);
      setEditing(null);
    } else
      toast(`노래 이름은 1~${SONG_TITLE_MAX}자로 적어 주세요.`, {
        tone: 'error',
      });
  }

  if (saved.length === 0) {
    if (freshBlock) return freshBlock;
    return (
      <Empty>
        아직 저장한 노래가 없어요.{' '}
        <Link href="/create" className="font-semibold text-leaf-600 underline underline-offset-2">
          노래 만들러 가기
        </Link>
      </Empty>
    );
  }

  return (
    <div className="space-y-4">
    {freshBlock}
    {freshBlock && <h3 className="px-1 text-sm font-bold text-cocoa-900">저장한 노래</h3>}
    <ul className="space-y-3">
      {saved.map((song) => {
        return (
          <li key={song.id} className="flex items-center gap-4 rounded-[18px] border border-cream-line bg-surface py-2.5 pr-1.5 pl-4">
            <Image src={coverOf(song.id)} alt="" width={185} height={173} className="h-[77px] w-[82px] shrink-0 rounded-xl object-cover" />
            {editing?.id === song.id ? (
              <form onSubmit={saveTitle} className="min-w-0 flex-1 py-1 pr-2">
                <label className="block">
                  <span className="sr-only">노래 이름</span>
                  <input
                    autoFocus
                    value={editing.title}
                    onChange={(e) => setEditing({ id: song.id, title: e.target.value })}
                    onKeyDown={(e) => {
                      // Esc는 이름 바꾸기만 그만둔다 (시트까지 닫지 않게 표시해 둔다)
                      if (e.key !== 'Escape') return;
                      e.preventDefault();
                      setEditing(null);
                    }}
                    maxLength={SONG_TITLE_MAX * 2}
                    className="h-10 w-full rounded-xl border border-cream-line bg-bg px-3 text-base font-bold text-cocoa-900"
                  />
                </label>
                <div className="mt-1.5 flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="h-8 rounded-full border border-cream-line px-3 text-[13px] font-semibold text-cocoa-900 active:bg-black/5"
                  >
                    취소
                  </button>
                  <button type="submit" className="h-8 rounded-full bg-leaf-600 px-3 text-[13px] font-semibold text-white active:brightness-95">
                    저장
                  </button>
                </div>
              </form>
            ) : (
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5">
                  <span className="truncate text-base font-bold text-cocoa-900">{song.title}</span>
                </p>
                <p className="truncate text-[13px] text-taupe-500">{sourceLabel(song)}</p>
                <p className="mt-0.5 text-xs text-taupe-500">{durationLabel(song.duration) ?? formatDotDate(song.createdAt)}</p>
              </div>
            )}
            {editing?.id !== song.id && (
              <>
                <PlayButton track={{ title: song.title, url: song.audioUrl, song: ownSongRef(song), id: song.id }} tone="leaf" />
                {/* 메뉴는 ⋮ 바로 아래(화면 아래쪽 노래는 바로 위)에 열려 ⋮를 가리지 않는다 */}
                <div ref={menu === song.id ? menuBox : undefined} className="relative shrink-0">
                  <button
                    type="button"
                    aria-label={`${song.title} 더 보기`}
                    aria-expanded={menu === song.id}
                    onClick={(e) => {
                      setMenuUp(e.currentTarget.getBoundingClientRect().bottom + MENU_ROOM > window.innerHeight);
                      setMenu(menu === song.id ? null : song.id);
                    }}
                    className="grid h-10 w-7 shrink-0 place-items-center rounded-full text-taupe-500 active:bg-black/5"
                  >
                    <DotsThreeVerticalIcon size={22} weight="bold" aria-hidden />
                  </button>
                  {menu === song.id && (
                    <div
                      className={cn(
                        'absolute right-0 z-10 w-max animate-[omok-pop_0.15s_ease-out] rounded-2xl border border-cream-line bg-surface p-1 shadow-[0_8px_20px_rgba(75,46,32,0.14)]',
                        menuUp ? 'bottom-full mb-1' : 'top-full mt-1',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMenu(null);
                          setEditing({ id: song.id, title: song.title });
                        }}
                        className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-sm font-semibold text-cocoa-900 active:bg-black/5"
                      >
                        <PencilSimpleIcon size={16} aria-hidden />
                        이름 바꾸기
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenu(null);
                          if (!window.confirm(`'${song.title}' 노래를 지울까요?`)) return;
                          // 듣던 노래면 끈다. 같은 곡 파일로 만든 다른 노래를 듣고 있으면 그대로 (어느 노래인지 모르는 곡은 파일로 본다)
                          const playing = audio.current;
                          if (playing?.url === song.audioUrl && (playing.id ?? song.id) === song.id) audio.stop();
                          store.removeSong(song.id);
                        }}
                        className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-sm font-semibold text-danger active:bg-black/5"
                      >
                        <TrashIcon size={16} aria-hidden />
                        지우기
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </li>
        );
      })}
    </ul>
    </div>
  );
}
