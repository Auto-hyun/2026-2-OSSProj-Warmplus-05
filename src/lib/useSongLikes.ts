'use client';

import { useEffect, useSyncExternalStore } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { track } from '@/lib/events';
import { deviceKey } from '@/lib/nickname';
import { adoptGuestSongs, likeSong, listMyLikes, listMySharedSongs, shareSong, unlikeSong, type SongRef } from '@/lib/songLikes';
import { ownSongRef } from '@/lib/songs';
import type { Song } from '@/lib/storage/types';
import { getBrowserStore } from '@/lib/storage/useApp';
import { useSupabase } from '@/lib/supabase/useSupabase';

/**
 * 이 기기 계정이 좋아요한 노래와 올린 노래. Music Top 10 화면과 재생 구슬의 하트가 같이 본다.
 * 누르면 화면부터 바꾸고, 서버에서 실패하면 되돌린다. 아직 올리지 않은 내 노래는 처음 누를 때 올린다
 */
type Likes = {
  /** 좋아요한 노래 id */
  songs: ReadonlySet<string>;
  /** 내가 올린 노래: 곡 파일 → 노래 id (내 노래의 하트는 이것으로 찾는다) */
  mine: ReadonlyMap<string, string>;
  ready: boolean;
};

const EMPTY: Likes = { songs: new Set(), mine: new Map(), ready: false };
let likes: Likes = EMPTY;
const listeners = new Set<() => void>();
/** 서버로 가는 중인 누름 (노래 id → 바라는 상태). 그사이 새로 불러온 목록보다 앞선다 */
const sending = new Map<string, boolean>();
/** 올리는 중인 내 노래 (곡 파일 → 노래 id): 두 번 눌러도 한 번만 올린다 */
const sharing = new Map<string, Promise<string>>();
/** 이 계정으로 방금 올린 노래. 그사이 새로 불러온 목록에 아직 없을 수 있어서 더해 둔다 (계정이 바뀌면 비운다) */
const shared = new Map<string, string>();
/**
 * 이번에 한 번 올려 맞춘 내 노래(곡 파일). 이미 올린 노래도 처음 누를 때는 한 번 다시 올려서
 * 제목을 작곡 때 이름으로, 게스트 열쇠도 맞춘다 (예전 글에서 옮긴 노래는 글에 붙인 이름으로 올라가 있다)
 */
const confirmed = new Set<string>();
/** 지금 계정 id (계정이 아직 없는 게스트면 null, 모르면 undefined) */
let account: string | null | undefined;
/** 다른 계정으로 바뀐 횟수. 바뀌기 전에 시작한 올리기의 결과는 쓰지 않는다 */
let generation = 0;
let started: SupabaseClient | null = null;
let loads = 0;

function set(next: Likes) {
  likes = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function withSong(songs: ReadonlySet<string>, id: string, on: boolean): Set<string> {
  const next = new Set(songs);
  if (on) next.add(id);
  else next.delete(id);
  return next;
}

function likedIn(state: Likes, ref: SongRef): boolean {
  const id = 'id' in ref ? ref.id : state.mine.get(ref.file);
  return id !== undefined && state.songs.has(id);
}

async function load(supabase: SupabaseClient) {
  const turn = ++loads;
  let songs: ReadonlySet<string>;
  let mine: Map<string, string>;
  try {
    // 카카오 회원으로 로그인한 기기: 이 기기에서 게스트로 올린 노래를 먼저 회원 계정으로 옮긴다 (못 옮기면 다음에 다시)
    const user = (await supabase.auth.getSession()).data.session?.user;
    if (account === undefined) account = user?.id ?? null;
    if (user && !user.is_anonymous) await adoptGuestSongs(supabase, deviceKey()).catch(() => 0);
    [songs, mine] = await Promise.all([listMyLikes(supabase), listMySharedSongs(supabase)]);
  } catch {
    songs = likes.songs;
    mine = new Map(likes.mine);
  }
  if (turn !== loads) return;
  for (const [id, on] of sending) songs = withSong(songs, id, on);
  for (const [file, id] of shared) mine.set(file, id);
  set({ songs, mine, ready: true });
}

/** 다른 계정이 되었다: 이전 계정의 하트와 올린 노래를 바로 비우고, 하던 올리기와 불러오기는 버린다 */
function switchAccount() {
  generation += 1;
  loads += 1;
  sharing.clear();
  shared.clear();
  confirmed.clear();
  set({ songs: new Set(), mine: new Map(), ready: false });
}

function start(supabase: SupabaseClient) {
  if (started === supabase) return;
  started = supabase;
  void load(supabase);
  // 로그인·로그아웃으로 계정이 바뀌면 다시 불러온다. 인증 알림 안에서 Supabase를 기다리면 멈출 수 있어 다음 차례로 미룬다
  supabase.auth.onAuthStateChange((event, session) => {
    const id = session?.user.id ?? null;
    // 게스트가 처음 하트를 누르며 익명 계정이 생긴 것(없음 → 새 계정)은 같은 사람이라 그대로 둔다
    if (account != null && id !== account) switchAccount();
    account = id;
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(() => void load(supabase), 0);
  });
}

/** 내 노래를 지금 닉네임으로 올린다 */
async function share(supabase: SupabaseClient, file: string, title: string): Promise<string> {
  const maker = getBrowserStore().getState().profile.nickname;
  if (!maker) throw new Error('내 정보에서 닉네임을 먼저 정해 주세요.');
  const turn = generation;
  const id = await shareSong(supabase, file, title, maker, deviceKey());
  // 그사이 다른 계정으로 바뀌었으면 이전 계정의 노래라서 쓰지 않는다
  if (turn !== generation) throw new Error('노래를 올리지 못했어요.');
  shared.set(file, id);
  confirmed.add(file);
  set({ ...likes, mine: new Map(likes.mine).set(file, id) });
  return id;
}

/** 하트를 누를 노래의 id. 내 노래는 이번에 처음 누를 때 한 번 올리고 받는다 (두 번 눌러도 한 번만 올린다) */
function idOf(supabase: SupabaseClient, ref: SongRef): Promise<string> {
  if ('id' in ref) return Promise.resolve(ref.id);
  const known = likes.mine.get(ref.file);
  if (known && confirmed.has(ref.file)) return Promise.resolve(known);
  let pending = sharing.get(ref.file);
  if (!pending) {
    pending = share(supabase, ref.file, ref.own).finally(() => sharing.delete(ref.file));
    sharing.set(ref.file, pending);
  }
  return pending;
}

async function toggle(supabase: SupabaseClient, ref: SongRef): Promise<void> {
  const id = await idOf(supabase, ref);
  if (sending.has(id)) return;
  const on = !likes.songs.has(id);
  sending.set(id, on);
  set({ ...likes, songs: withSong(likes.songs, id, on) });
  try {
    if (on) await likeSong(supabase, id);
    else await unlikeSong(supabase, id);
    if (on) track('song_like', { song: ref.file });
  } catch (error) {
    set({ ...likes, songs: withSong(likes.songs, id, !on) });
    throw error;
  } finally {
    sending.delete(id);
  }
}

/** 글·편지에 붙일 내 노래를 올리고 그 노래 id를 돌려준다. 곡 풀 밖의 노래면 null */
export function shareOwnSong(supabase: SupabaseClient, song: Song): Promise<string | null> {
  const ref = ownSongRef(song);
  return ref ? idOf(supabase, ref) : Promise.resolve(null);
}

/** 지금 좋아요한 노래(id). 순위를 불러온 순간의 기준으로 쓴다 */
export function likedSongsNow(): ReadonlySet<string> {
  return likes.songs;
}

export function useSongLikes() {
  const supabase = useSupabase();
  const state = useSyncExternalStore(subscribe, () => likes, () => EMPTY);

  useEffect(() => {
    if (supabase) start(supabase);
  }, [supabase]);

  return {
    /** Supabase가 연결돼 있지 않으면(개발 중) 하트를 숨긴다 */
    available: Boolean(supabase),
    ready: state.ready,
    liked: (ref: SongRef) => likedIn(state, ref),
    /** 실패하면 이유를 담아 throw (화면이 알린다) */
    toggle: (ref: SongRef) => (supabase ? toggle(supabase, ref) : Promise.resolve()),
  };
}
