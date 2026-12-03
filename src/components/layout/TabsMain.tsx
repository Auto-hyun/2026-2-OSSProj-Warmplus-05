'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAudio } from '@/components/audio/AudioProvider';
import { MAP_PLACES } from './routes';

/**
 * 탭 레이아웃의 본문. 아래 여백은 떠 있는 것들에 가리지 않을 만큼만 둔다.
 * - 탭 바가 있는 화면: 탭 바 + 재생 바 자리 (홈·지도는 이 여백을 -mb-44로 상쇄해 한 화면에 고정한다)
 * - 장소 화면(탭 바 없음): 떠 있는 글쓰기 버튼 자리, 재생 중이면 재생 바 자리까지
 */
export function TabsMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { current } = useAudio();
  const place = MAP_PLACES.includes(pathname);
  const padding = !place
    ? 'pb-44'
    : current
      ? 'pb-[calc(env(safe-area-inset-bottom)+152px)]'
      : 'pb-[calc(env(safe-area-inset-bottom)+88px)]';
  return <main className={padding}>{children}</main>;
}
