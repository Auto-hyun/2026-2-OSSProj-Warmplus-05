'use client';

import { useSyncExternalStore } from 'react';
import { todayKey, type DayKey } from './date';

/** 날짜를 다시 읽는 때: 화면을 켜 둔 채 자정을 넘길 때(1분마다 확인), 다른 앱·탭에 갔다가 돌아올 때 */
function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/**
 * 오늘(한국 날짜). 화면을 미리 그릴 때(서버)는 시계를 읽지 않고 null, 브라우저에서 날짜를 채운다.
 * (서버에서 그리는 중에 시계를 읽으면 배포 빌드가 멈추고, 자정 무렵엔 서버와 날짜가 어긋날 수 있다)
 */
export function useToday(): DayKey | null {
  return useSyncExternalStore(subscribe, todayKey, () => null);
}
