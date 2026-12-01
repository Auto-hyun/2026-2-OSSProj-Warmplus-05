'use client';

import { useSyncExternalStore } from 'react';
import { todayKey, type DayKey } from './date';

const noopSubscribe = () => () => {};

/**
 * 오늘(한국 날짜). 화면을 미리 그릴 때(서버)는 시계를 읽지 않고 null, 브라우저에서 날짜를 채운다.
 * (서버에서 그리는 중에 시계를 읽으면 배포 빌드가 멈추고, 자정 무렵엔 서버와 날짜가 어긋날 수 있다)
 */
export function useToday(): DayKey | null {
  return useSyncExternalStore(noopSubscribe, todayKey, () => null);
}
