'use client';

import { useLayoutEffect, useState } from 'react';
import { ART_BUTTON, ArtIcon } from '@/components/ui/RoundButton';
import { cn } from '@/lib/cn';
import { MeSheet } from './MeSheet';
import { useNewSongs } from './newSongs';

/** 홈·마음 마을 오른쪽 위 보라색 버튼: 누르면 내 기록 · 내 정보 아래 시트가 올라온다 */
export function MeButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  // 방금 만든 노래를 아직 안 봤으면 보라 친구가 '!' 그림과 번갈아 깜박인다 ('동작 줄이기'면 '!' 그림 그대로)
  const { unseen } = useNewSongs();
  // 시트 안 링크로 다른 화면에 갔다가 돌아오면 시트는 닫혀 있게 한다 (떠난 화면은 숨겨졌다가 다시 열린다, cacheComponents)
  useLayoutEffect(() => () => setOpen(false), []);
  return (
    <>
      <button type="button" aria-label="내 기록과 내 정보" title="내 기록 · 내 정보" onClick={() => setOpen(true)} className={cn(ART_BUTTON, 'relative size-16', className)}>
        {unseen ? (
          <span aria-label="새 노래" className="relative size-full">
            <ArtIcon name="my-songs" className="absolute inset-0 size-full opacity-0 motion-safe:animate-[icon-blink_1.4s_steps(1)_infinite]" />
            <ArtIcon name="my-songs-alert" className="absolute inset-0 size-full opacity-0 motion-safe:animate-[icon-blink_1.4s_steps(1)_-0.7s_infinite] motion-reduce:opacity-100" />
          </span>
        ) : (
          <ArtIcon name="my-songs" />
        )}
      </button>
      {open && <MeSheet onClose={() => setOpen(false)} />}
    </>
  );
}
