import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MiniPlayer } from '@/components/audio/MiniPlayer';
import { LetterScreen } from '@/components/letters/LetterScreen';
import { MobileShell } from '@/components/layout/MobileShell';

export const metadata: Metadata = { title: '편지 · 온사이드 아웃' };

export default function LetterPage() {
  return (
    <MobileShell>
      {/* 편지 id(?id=)를 주소에서 읽는다 */}
      <Suspense>
        <LetterScreen />
      </Suspense>
      <MiniPlayer above="bottom" />
    </MobileShell>
  );
}
