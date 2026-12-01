import { Suspense } from 'react';
import { MiniPlayer } from '@/components/audio/MiniPlayer';
import { LetterWriteScreen } from '@/components/letters/LetterWriteScreen';
import { MobileShell } from '@/components/layout/MobileShell';

export default function LetterWritePage() {
  return (
    <MobileShell>
      {/* 답장 받는 사람(?to=)을 주소에서 읽는다 */}
      <Suspense>
        <LetterWriteScreen />
      </Suspense>
      <MiniPlayer above="bottom" />
    </MobileShell>
  );
}
