'use client';

import { useEffect, useState } from 'react';
import { parseHookCode } from '@/lib/keyrings';
import { drawHookCard } from './drawHookCard';

export type HookCard = { url: string; file: File };

/**
 * 공유 카드 이미지를 브라우저에서 그려 둔다 (code = 후크 공유 코드).
 * 공유 버튼을 누르는 순간 바로 공유 창을 열 수 있게 미리 만든다 (사파리는 누른 뒤 기다리면 공유를 막는다)
 */
export function useHookCard(code: string | null, nickname: string | null): HookCard | null {
  const key = code && `${code}|${nickname ?? ''}`;
  const [card, setCard] = useState<(HookCard & { key: string }) | null>(null);

  useEffect(() => {
    const hook = parseHookCode(code);
    if (!key || !hook) return;
    let cancelled = false;
    let url: string | null = null;
    drawHookCard(hook, nickname)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setCard({ key, url, file: new File([blob], 'onside-keyring.jpg', { type: 'image/jpeg' }) });
      })
      .catch((error) => console.error('[keyring] 공유 카드를 만들지 못함', error));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, code, nickname]);

  return card && card.key === key ? card : null;
}

/** 공유 카드 미리보기 (4:5). 그리는 동안은 옅은 자리 표시 */
export function HookCardImage({ card, alt }: { card: HookCard | null; alt: string }) {
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-peach-200/70">
      {card ? (
        // eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 그린 카드(blob 주소)라 next/image를 쓸 수 없다
        <img src={card.url} alt={alt} className="size-full object-cover" />
      ) : (
        <span role="status" className="absolute inset-0 grid place-items-center text-sm text-taupe-500 motion-safe:animate-pulse">
          카드를 만드는 중…
        </span>
      )}
    </div>
  );
}
