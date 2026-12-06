'use client';

import { useSyncExternalStore } from 'react';
import { useApp } from '@/lib/storage/useApp';

/** 방금 만든 노래를 내 노래 칸에서 봤는지: 본 노래 묶음(곡 id들)을 남긴다 */
const SEEN_KEY = 'omok:new-songs-seen';
const SEEN_EVENT = 'omok:new-songs-seen';

function readSeen(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(SEEN_EVENT, onChange);
  return () => window.removeEventListener(SEEN_EVENT, onChange);
}

/** 이 노래 묶음(곡 id들을 ','로 이은 것)을 본 것으로 */
export function markSongsSeen(key: string) {
  if (!key || readSeen() === key) return;
  try {
    localStorage.setItem(SEEN_KEY, key);
  } catch {}
  window.dispatchEvent(new Event(SEEN_EVENT));
}

/**
 * 방금 만든 노래 (마지막 작곡 결과, 저장 전이어도). 내 기록 · 내 노래 맨 위에 보이고,
 * 아직 안 봤으면 보라색 버튼과 내 노래 칸에 빨간 점을 띄운다
 */
export function useNewSongs(): { ids: string[]; unseen: boolean; markSeen: () => void } {
  const ids = useApp((s) => (s.outcome && 'songIds' in s.outcome ? s.outcome.songIds : null)) ?? [];
  const key = ids.join(',');
  // 서버 렌더와 첫 화면은 본 것으로 (점이 깜빡이지 않게)
  const seen = useSyncExternalStore(subscribe, readSeen, () => key);
  return {
    ids,
    unseen: ids.length > 0 && seen !== key,
    markSeen: () => markSongsSeen(key),
  };
}

/** 오하아사 쪽지와 같은 빨간 알림 점 (오른쪽 위) */
export const NEW_DOT =
  'pointer-events-none absolute -top-1 -right-1 size-3.5 rounded-full bg-[#e0604f] ring-2 ring-[#fffdf8] motion-safe:animate-[glow-pulse_1.8s_ease-in-out_infinite]';
