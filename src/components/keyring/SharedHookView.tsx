'use client';

import { useSearchParams } from 'next/navigation';
import { getMood } from '@/data/moods';
import { hookCode, parseHookCode, parseNickname, periodLabel } from '@/lib/keyrings';
import { HookCardImage, useHookCard } from './HookCard';

/** 공유받은 후크 (/k?h=코드&n=닉네임): 보낸 사람의 후크를 공유 카드 그대로 보여 준다 */
export function SharedHookView() {
  const params = useSearchParams();
  const hook = parseHookCode(params.get('h'));
  const nickname = parseNickname(params.get('n'));
  const card = useHookCard(hook && hookCode(hook), nickname);

  if (!hook) {
    return (
      <div className="mt-6 rounded-2xl bg-surface px-4 py-8 text-center">
        <h1 className="text-lg font-bold text-cocoa-900">키링을 찾지 못했어요</h1>
        <p className="mt-1 text-[14px] text-taupe-500">링크가 잘렸거나 잘못된 것 같아요. 보낸 친구에게 다시 받아 보세요.</p>
      </div>
    );
  }

  const owner = nickname ? `${nickname}의` : '친구의';
  const labels = hook.moods.map((m) => getMood(m).label).join(', ');
  return (
    <>
      <h1 className="mt-2 text-[22px] font-bold text-cocoa-900">{owner} 마음 키링이 도착했어요</h1>
      <p className="mt-1 text-[14px] text-taupe-500">
        {periodLabel(hook.from, hook.to)} · 키링 {hook.moods.length}개
      </p>
      <div className="mt-4">
        <HookCardImage card={card} alt={`${owner} 마음 키링: ${labels}`} />
      </div>
    </>
  );
}
