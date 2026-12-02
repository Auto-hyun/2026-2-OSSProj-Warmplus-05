'use client';

import { useEffect, useSyncExternalStore } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { track } from '@/lib/events';
import { likeSong, listMyLikes, unlikeSong } from '@/lib/songLikes';
import { useSupabase } from '@/lib/supabase/useSupabase';

/**
 * 이 기기 계정이 좋아요한 곡. Music Top 10 화면과 재생 바의 하트가 같이 본다.
 * 누르면 화면부터 바꾸고, 서버에서 실패하면 되돌린다
 */
type Likes = { songs: ReadonlySet<string>; ready: boolean };

const EMPTY: Likes = { songs: new Set(), ready: false };
let likes: Likes = EMPTY;
const listeners = new Set<() => void>();
/** 서버로 가는 중인 누름 (곡 → 바라는 상태). 그사이 새로 불러온 목록보다 앞선다 */
const sending = new Map<string, boolean>();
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

function withSong(songs: ReadonlySet<string>, song: string, on: boolean): Set<string> {
  const next = new Set(songs);
  if (on) next.add(song);
  else next.delete(song);
  return next;
}

async function load(supabase: SupabaseClient) {
  const mine = ++loads;
  let songs: ReadonlySet<string>;
  try {
    songs = await listMyLikes(supabase);
  } catch {
    songs = likes.songs;
  }
  if (mine !== loads) return;
  for (const [song, on] of sending) songs = withSong(songs, song, on);
  set({ songs, ready: true });
}

function start(supabase: SupabaseClient) {
  if (started === supabase) return;
  started = supabase;
  void load(supabase);
  // 로그인·로그아웃으로 계정이 바뀌면 다시 불러온다. 인증 알림 안에서 Supabase를 기다리면 멈출 수 있어 다음 차례로 미룬다
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(() => void load(supabase), 0);
  });
}

async function toggle(supabase: SupabaseClient, song: string): Promise<void> {
  if (sending.has(song)) return;
  const on = !likes.songs.has(song);
  sending.set(song, on);
  set({ ...likes, songs: withSong(likes.songs, song, on) });
  try {
    if (on) await likeSong(supabase, song);
    else await unlikeSong(supabase, song);
    if (on) track('song_like', { song });
  } catch (error) {
    set({ ...likes, songs: withSong(likes.songs, song, !on) });
    throw error;
  } finally {
    sending.delete(song);
  }
}

/** 지금 좋아요한 곡. 순위를 불러온 순간의 기준으로 쓴다 */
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
    liked: (song: string) => state.songs.has(song),
    /** 실패하면 이유를 담아 throw (화면이 알린다) */
    toggle: (song: string) => (supabase ? toggle(supabase, song) : Promise.resolve()),
  };
}
