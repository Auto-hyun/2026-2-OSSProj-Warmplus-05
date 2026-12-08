'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { toast } from '@/components/ui/Toast';
import { particle } from '@/lib/josa';
import { checkSong, startSong } from '@/lib/music/client';
import type { SongSource } from '@/lib/music/types';
import { useApp, useStore } from '@/lib/storage/useApp';

const POLL_MS = { sample: 2000, suno: 5000 } as const;
/** 이만큼 지나도 안 끝나면 멈춘다 */
const GIVE_UP_MS = 10 * 60_000;

/** 완성된 노래가 보이는 곳: 심리테스트로 만든 노래는 그 결과 화면 (결과와 함께 보인다), 감정 단어로 만든 노래는 노래 만들기 탭 */
function songPlace(source: SongSource): string {
  return source.kind === 'test' ? `/tests/${source.testId}?result=${source.resultId}` : '/create';
}

/** 지금 그 노래가 보이는 화면에 있는지 (노래 만들기 탭, 또는 그 테스트 결과 화면) */
function showingSong(source: SongSource, pathname: string): boolean {
  if (pathname === '/create') return true;
  return source.kind === 'test' && pathname === `/tests/${source.testId}` && new URLSearchParams(window.location.search).get('result') === source.resultId;
}

/**
 * 작곡을 맡겨 둔 곡이 끝났는지 주기적으로 확인한다. 화면을 옮기거나 새로고침해도
 * 기다리던 작업(pending)이 기기에 남아 있어 이어서 확인한다.
 */
export function SongWatcher() {
  const pending = useApp((s) => s.pending);
  const store = useStore();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const ids = pending?.map((p) => p.taskId).join(',') ?? '';

  useEffect(() => {
    if (!pending || pending.length === 0) return;
    let stopped = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    for (const task of pending) {
      const check = async () => {
        if (stopped) return;
        try {
          const status = await checkSong(task.taskId);
          if (stopped) return;
          if (status.state === 'done') {
            store.completePending(task.taskId, status.tracks);
            // 노래가 보이는 화면에 있으면 바로 보이니 알림은 다른 화면에 있을 때만
            if (!showingSong(task.source, pathRef.current)) {
              toast(`오목이가 '${task.title}'${particle(task.title, '을/를')} 완성했어요!`, { action: { label: '들어 보기', href: songPlace(task.source) } });
            }
            return;
          }
          if (status.state === 'failed' && status.fallback) {
            // 실시간 작곡이 실패했다: 실패로 끝내지 않고 같은 재료의 곡 풀 노래로 바꿔 이어서 기다린다.
            // 못 받으면(아래 catch) 기다리던 작업을 그대로 두고 다음 확인 때 다시 받는다
            const owned = store.getState().songs.map((s) => s.audioUrl);
            const next = await startSong(task.source, owned, { fallback: true });
            if (!stopped) store.swapPending(task.taskId, next);
            return;
          }
          if (status.state === 'failed') {
            store.failPending(task.taskId, status.reason);
            toast(status.reason, { tone: 'error' });
            return;
          }
        } catch {
          // 잠깐의 네트워크 오류는 다음 확인 때 다시 시도한다
        }
        // 서버에 먼저 물어본 뒤에 포기한다: 작곡을 맡기고 오래 다른 앱에 있다 돌아와도 끝난 곡은 받는다
        if (Date.now() - new Date(task.startedAt).getTime() > GIVE_UP_MS) {
          store.failPending(task.taskId, '작곡이 너무 오래 걸려서 멈췄어요. 다시 만들어 볼까요?');
          return;
        }
        timers.push(setTimeout(check, POLL_MS[task.mode]));
      };
      timers.push(setTimeout(check, POLL_MS[task.mode]));
    }

    return () => {
      stopped = true;
      timers.forEach(clearTimeout);
    };
    // 기다리는 작업 목록이 바뀔 때만 다시 시작한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  return null;
}
