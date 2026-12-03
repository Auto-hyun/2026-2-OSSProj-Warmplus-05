'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { MAP_PLACES } from './routes';

/**
 * 탭 레이아웃의 본문. 아래 여백은 하단 바가 가리지 않을 만큼만 둔다.
 * - 탭 바가 있는 화면: 탭 바 + 재생 구슬 자리 (홈·지도는 이 여백을 -mb-44로 상쇄해 한 화면에 고정한다)
 * - 장소 화면(탭 바 없음): 홈 바 자리만. 떠 있는 글쓰기 버튼 같은 것의 자리는 그 화면이 스스로 둔다 (예: 이야기 광장 자유게시판)
 */
export function TabsMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const place = MAP_PLACES.includes(pathname);
  return <main className={place ? 'pb-[env(safe-area-inset-bottom)]' : 'pb-44'}>{children}</main>;
}
