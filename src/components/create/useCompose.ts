'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from '@/components/ui/Toast';
import { track } from '@/lib/events';
import { startSong } from '@/lib/music/client';
import { songRequestFor } from '@/lib/music/prompt';
import type { SongSource } from '@/lib/music/types';
import { useStore } from '@/lib/storage/useApp';

/** 작곡 중·완성 화면 (음악 공방) */
export const SONG_VIEW = '/create?view=song';

/**
 * 노래 작곡을 맡기고 바로 '노래 만드는 중' 화면으로 간다 (음악 공방의 감정 단어·심리테스트, 테스트 결과 화면이 같이 쓴다).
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
    const req = songRequestFor(source);
    if (!req) return;
    setBusy(true);
    try {
      const { taskId, mode } = await startSong(
        source,
        store.getState().songs.map((s) => s.audioUrl),
      );
      store.addPending({ taskId, title: req.title, source, mode });
      track('song_create', { kind: source.kind });
      router.push(SONG_VIEW);
    } catch (error) {
      toast(error instanceof Error ? error.message : '작곡을 맡기지 못했어요.', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return { busy, compose };
}
