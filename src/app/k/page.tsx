import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SharedHookView } from '@/components/keyring/SharedHookView';
import { MobileShell } from '@/components/layout/MobileShell';
import { ButtonLink } from '@/components/ui/Button';

const TITLE = '마음 키링이 도착했어요 · 온사이드 아웃';
const DESCRIPTION = '친구가 요즘 마음을 담은 키링을 보냈어요. 나도 3문항으로 오늘의 마음 키링을 만들어 보세요.';

/** 링크 미리보기(카톡 등): 제목·설명은 여기, 그림은 같은 폴더의 opengraph-image.jpg */
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: '온사이드 아웃', locale: 'ko_KR', type: 'website' },
};

/**
 * 공유받은 후크 (/k?h=코드&n=닉네임). 오목이네 벽 후크에서 공유한 링크를 연 친구가 보는 화면.
 * 처음 온 사람도 첫 화면(로그인 안내)에 가리지 않고 키링부터 보고, 나도 만들기(/today)로 들어온다
 */
export default function SharedHookPage() {
  return (
    <MobileShell>
      <div className="px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-10">
        <p className="text-[13px] font-bold text-leaf-600">온사이드 아웃</p>
        {/* 주소의 ?h=·n= 값은 방문할 때마다 달라서 브라우저에서 읽는다 */}
        <Suspense fallback={<div className="mt-[76px] aspect-[4/5] w-full rounded-2xl bg-peach-200/70" />}>
          <SharedHookView />
        </Suspense>
        <div className="mt-5 grid gap-2">
          <ButtonLink href="/today">나도 오늘 마음 키링 만들기</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            오목이네 구경하기
          </ButtonLink>
        </div>
        <p className="mt-3 text-center text-[13px] text-taupe-500">3문항이면 오늘의 마음이 키링이 돼요.</p>
      </div>
    </MobileShell>
  );
}
