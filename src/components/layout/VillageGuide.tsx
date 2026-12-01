'use client';

import { useState } from 'react';
import { SpotlightTour, type TourStep } from '@/components/layout/SpotlightTour';
import { ART_BUTTON, ArtIcon } from '@/components/ui/RoundButton';
import { cn } from '@/lib/cn';
import { TOUR_KEYS } from '@/lib/onboarding';

/** 홈 안내 순서: 실제 화면에서 해당 부분만 밝게 비추며 하나씩 알려 준다 */
const HOME_STEPS: TourStep[] = [
  { target: 'a[href="/today"]', title: '오늘의 마음날씨', desc: '여기를 눌러 3문항으로 오늘 기분을 키링으로 남겨요.' },
  { target: 'button[aria-label*="번째 후크"]', title: '키링 후크', desc: '기록한 날마다 키링이 걸려요. 후크를 누르면 크게 보고, 3개부터 친구에게 공유할 수 있어요.' },
  { target: 'a[aria-label="감정 친구들과 대화하기"]', title: '오목이와 대화', desc: '감정 친구들을 누르면 오목이와 이야기할 수 있어요.' },
  { target: 'button[aria-label="오늘의 오하아사 쪽지 열기"]', title: '오늘의 오하아사', desc: '쪽지를 열면 오늘의 운세를 볼 수 있어요.' },
  { target: 'a[aria-label="내 기록"]', title: '내 기록', desc: '만든 노래, 테스트 결과, 내가 쓴 글을 모아 봐요.' },
  { target: 'button[aria-label="내 정보 보기"]', title: '내 정보', desc: '이름을 바꾸고 카카오 계정을 관리할 수 있어요.' },
  { target: 'nav[aria-label="주요 메뉴"] a img', title: '마음 마을 지도', desc: '지도로 나가면 마음 탐색 숲, 음악 공방, 이야기 광장이 있어요.' },
];

/**
 * 홈 왼쪽 위 ? 버튼과 홈 사용 안내. 처음 온 사람에게 한 번 저절로 보여 주고, ? 버튼으로 다시 볼 수 있다
 * (지도 화면 안내는 MapScreen에서 따로)
 */
export function VillageGuide({ className }: { className?: string }) {
  const [replay, setReplay] = useState(0);
  return (
    <>
      <button type="button" aria-label="사용 안내 다시 보기" onClick={() => setReplay(replay + 1)} className={cn(ART_BUTTON, 'size-14', className)}>
        <ArtIcon name="guide" />
      </button>
      <SpotlightTour steps={HOME_STEPS} storageKey={TOUR_KEYS.home} replay={replay} />
    </>
  );
}
