'use client';

import { useState } from 'react';
import { SpotlightTour, type TourStep } from '@/components/layout/SpotlightTour';
import { ART_BUTTON, ArtIcon } from '@/components/ui/RoundButton';
import { cn } from '@/lib/cn';
import { TOUR_KEYS } from '@/lib/onboarding';

/** 홈 안내 순서: 실제 화면에서 해당 부분만 밝게 비추며 하나씩 알려 준다 */
const HOME_STEPS: TourStep[] = [
  { target: 'a[aria-label="오늘의 감정 구슬 만들기"]', title: '오늘의 감정 구슬', desc: '물음표 자리를 누르면 3문항으로 오늘 기분을 구슬로 남겨요. 하루에 하나씩 선반에 쌓여요.' },
  { target: 'a[aria-label="감정 친구들과 대화하기"]', title: '오목이와 대화', desc: '감정 친구들을 누르면 오목이와 이야기할 수 있어요.' },
  { target: 'button[aria-label="오늘의 오하아사 쪽지 열기"]', title: '오늘의 오하아사', desc: '쪽지를 열면 오늘의 운세를 볼 수 있어요.' },
  { target: 'button[aria-label="내 기록과 내 정보"]', title: '내 기록 · 내 정보', desc: '만든 노래, 테스트 결과, 내가 쓴 글을 보고 이름과 카카오 계정도 여기서 관리해요.' },
  { target: 'nav[aria-label="주요 메뉴"] a', content: true, title: '마음 마을 지도', desc: '지도로 나가면 음악 공방, 이야기 광장이 있어요.' },
];

/**
 * 왼쪽 위 ? 버튼과 사용 안내. 처음 온 사람에게 한 번 저절로 보여 주고, ? 버튼으로 다시 볼 수 있다.
 * 기본은 홈 안내, 지도는 steps·storageKey를 넘겨 같은 버튼을 쓴다
 */
export function VillageGuide({
  className,
  steps = HOME_STEPS,
  storageKey = TOUR_KEYS.home,
  finishLabel,
}: {
  className?: string;
  steps?: TourStep[];
  storageKey?: string;
  finishLabel?: string;
}) {
  const [replay, setReplay] = useState(0);
  return (
    <>
      <button type="button" aria-label="사용 안내 다시 보기" onClick={() => setReplay(replay + 1)} className={cn(ART_BUTTON, 'size-14', className)}>
        <ArtIcon name="guide" />
      </button>
      <SpotlightTour steps={steps} storageKey={storageKey} replay={replay} finishLabel={finishLabel} />
    </>
  );
}
