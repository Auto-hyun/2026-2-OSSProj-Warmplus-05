import type { ReactNode } from 'react';
import { MiniPlayer } from '@/components/audio/MiniPlayer';
import { MobileShell } from '@/components/layout/MobileShell';
import { TabBar } from '@/components/layout/TabBar';
import { TabsMain } from '@/components/layout/TabsMain';

/** 지도·마이페이지 탭 바를 공유하는 홈과 기능 화면들 */
export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <MobileShell>
      {/* 아래 여백: 떠 있는 재생 바 + 탭 바 (탭 바가 없는 장소 화면은 그만큼 줄인다) */}
      <TabsMain>{children}</TabsMain>
      <MiniPlayer above="tabs" />
      <TabBar />
    </MobileShell>
  );
}
