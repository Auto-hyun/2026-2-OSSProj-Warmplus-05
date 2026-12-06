'use client';

import { useLayoutEffect, useState } from 'react';
import { CaretRightIcon } from '@phosphor-icons/react';
import { MeSheet } from '@/components/me/MeSheet';
import { cn } from '@/lib/cn';
import { mindProfile } from '@/lib/mindStats';
import { useApp } from '@/lib/storage/useApp';
import { MindPentagon } from './MindPentagon';

/** 아래 테스트 카드와 같은 모양의 칸 (둥근 모서리, 크림 테두리) */
const TILE = 'flex size-full flex-col overflow-hidden rounded-[18px] border border-cream-line bg-surface px-2 pt-2 pb-1.5';
const TITLE = 'text-[13px] font-bold text-cocoa-900';

/**
 * 마음 탐색 숲 위쪽 오른쪽 칸: 테스트 결과로 그린 내 마음 오각형.
 * 누르면 내 기록 시트가 올라와 축마다 막대로 자세히 본다. 결과가 없으면 빈 오각형과 안내만
 */
export function ForestPentagon() {
  const records = useApp((s) => s.tests);
  const [open, setOpen] = useState(false);
  // 시트 안 링크로 다른 화면에 갔다가 돌아오면 시트는 닫혀 있게 한다 (떠난 화면은 숨겨졌다가 다시 열린다, cacheComponents)
  useLayoutEffect(() => () => setOpen(false), []);
  const { stats, count, total } = mindProfile(records ?? []);

  if (!stats) {
    return (
      <div className={TILE}>
        <span className={cn(TITLE, 'shrink-0 px-1')}>내 마음 오각형</span>
        {/* 기기 기록을 읽기 전(서버 그림)에는 자리만: 결과가 있는 사람에게 안내 문구가 깜박이지 않게 */}
        <span className={cn('shrink-0 px-1 text-[11px] font-semibold text-taupe-500', !records && 'invisible')}>테스트를 하면 채워져요</span>
        <span className="relative min-h-0 flex-1">
          <MindPentagon stats={null} className="absolute inset-0 size-full" />
        </span>
      </div>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-label="내 마음 오각형 자세히 보기"
        onClick={() => setOpen(true)}
        className={cn(TILE, 'text-left transition-transform active:scale-[0.98]')}
      >
        <span className="flex shrink-0 items-center justify-between gap-1 px-1">
          <span className={TITLE}>내 마음 오각형</span>
          <span className="flex items-center text-[11px] font-semibold whitespace-nowrap text-taupe-500">
            {count}/{total}
            <CaretRightIcon size={12} weight="bold" aria-hidden />
          </span>
        </span>
        <span className="relative min-h-0 flex-1">
          <MindPentagon stats={stats} className="absolute inset-0 size-full" />
        </span>
      </button>
      {open && <MeSheet onClose={() => setOpen(false)} />}
    </>
  );
}
