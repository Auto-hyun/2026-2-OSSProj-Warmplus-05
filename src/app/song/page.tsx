import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MobileShell } from '@/components/layout/MobileShell';
import { SharedSongScreen } from '@/components/song/SharedSongScreen';

export const metadata: Metadata = { title: '친구가 보낸 마음 노래 · 온사이드 아웃' };

export default function SongPage() {
  return (
    <MobileShell>
      {/* 테스트·결과·곡(?t=&r=&a=&n=)을 주소에서 읽는다 */}
      <Suspense>
        <SharedSongScreen />
      </Suspense>
    </MobileShell>
  );
}
