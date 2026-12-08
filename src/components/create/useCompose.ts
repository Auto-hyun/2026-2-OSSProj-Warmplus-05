'use client';

import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { toast } from '@/components/ui/Toast';
import { track } from '@/lib/events';
import { startSong } from '@/lib/music/client';
import { songRequestFor } from '@/lib/music/prompt';
import type { SongSource } from '@/lib/music/types';
import type { AppStore } from '@/lib/storage/store';
import { useStore } from '@/lib/storage/useApp';

/** 작곡 중·완성 화면 (음악 공방) */
export const SONG_VIEW = '/create?view=song';

/** 지금 작곡을 맡기는 중인 재료 (서버 답을 기다리는 1~2초, 아직 기다리는 작업에 없다): 테스트 결과 화면이 그동안에도 기다림 화면을 보여 준다 */
let starting: SongSource | null = null;
const startingListeners = new Set<() => void>();

function setStarting(next: SongSource | null) {
  starting = next;
  startingListeners.forEach((listener) => listener());
}

function subscribeStarting(listener: () => void) {
  startingListeners.add(listener);
  return () => {
    startingListeners.delete(listener);
  };
}

/** 지금 작곡을 맡기는 중인 재료 (없으면 null) */
export function useStartingSong(): SongSource | null {
  return useSyncExternalStore(
    subscribeStarting,
    () => starting,
    () => null,
  );
}

/**
 * 노래 작곡을 맡겨 기다리는 작업에 넣는다. 화면은 그대로 둔다 (테스트 결과 화면은 그 자리에서 기다린다).
 * 맡기면 true, 못 맡기면 알리고 false. 다른 노래를 맡기는 중이면 맡기지 않는다
 */
export async function requestSong(store: AppStore, source: SongSource): Promise<boolean> {
  const req = songRequestFor(source);
  if (!req || starting) return false;
  setStarting(source);
  try {
    const { taskId, mode } = await startSong(
      source,
      store.getState().songs.map((s) => s.audioUrl),
    );
    store.addPending({ taskId, title: req.title, source, mode });
    track('song_create', { kind: source.kind });
    return true;
  } catch (error) {
    toast(error instanceof Error ? error.message : '작곡을 맡기지 못했어요.', { tone: 'error' });
    return false;
  } finally {
    setStarting(null);
  }
}

/**
 * 노래 작곡을 맡기고 바로 '노래 만드는 중' 화면으로 간다 (음악 공방의 감정 단어·심리테스트, 테스트 시작 화면의 지난 결과가 같이 쓴다).
 * 이미 만들고 있는 노래가 있으면 새로 맡기지 않고 그 화면으로 간다 (공방은 한 번에 하나만 보여 줘서 먼저 맡긴 노래 결과가 사라진다)
 */
export function useCompose() {
  const router = useRouter();
  const store = useStore();
  const [busy, setBusy] = useState(false);

  async function compose(source: SongSource) {
    if (busy) return;
    if (store.getState().pending.length > 0) {
      router.push(SONG_VIEW);
      return;
    }
    setBusy(true);
    try {
      if (await requestSong(store, source)) router.push(SONG_VIEW);
    } finally {
      setBusy(false);
    }
  }

  return { busy, compose };
}
