import Image from 'next/image';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/PageHeader';
import { TESTS, UPCOMING_TESTS } from '@/data/tests';

/**
 * 마음 탐색 숲 (Figma): 숲 그림, 테스트 카드 2열 목록. 누르면 /tests/[id]에서 진행.
 * 스크롤 없이 한 화면에 고정한다: 카드 6개(3줄)를 다 넣고 남는 높이를 숲 그림이 쓴다.
 * 화면이 낮으면 숲 그림부터 줄고, 그래도 모자라면 카드 그림이 줄어든다 (글자는 줄지 않는다)
 */
export function TestForest() {
  return (
    // 높이 = 화면 - 홈 바 여백 (장소 화면의 main이 아래에 그만큼 여백을 둔다)
    <div className="flex h-[calc(100dvh-env(safe-area-inset-bottom))] flex-col overflow-hidden">
      <PageHeader title="마음 탐색 숲" />
      {/* 남는 높이만큼, 원래 비율 높이까지 */}
      <div className="relative -mt-2 max-h-[calc(min(100vw,480px)*470/882)] min-h-0 flex-1 basis-0">
        <Image src="/village/screens/forest-hero.webp" alt="" fill preload sizes="480px" className="object-contain" />
      </div>
      <div className="flex min-h-0 flex-col px-4 pb-4">
        <h2 className="mt-1 shrink-0 text-center text-[23px] font-bold text-cocoa-900">마음이 끌리는 길로 가 보세요.</h2>

        <ul className="mt-4 grid min-h-0 grid-cols-2 grid-rows-3 gap-2.5">
          {TESTS.map((t) => (
            <li key={t.id} className="min-h-0">
              <Link
                href={`/tests/${t.id}`}
                className="flex h-full flex-col overflow-hidden rounded-[18px] border border-cream-line bg-surface transition-transform active:scale-[0.98]"
              >
                <Image src={t.thumb} alt="" width={640} height={360} sizes="240px" className="aspect-video min-h-0 w-full object-cover" />
                <span className="flex flex-[1_0_auto] flex-col px-3 pt-1.5 pb-2">
                  {/* 제목은 늘 두 줄 자리: 한 줄 제목 카드도 옆 카드와 그림 높이가 같게 줄어든다 */}
                  <span className="line-clamp-2 min-h-[2.75em] text-[15px] leading-snug font-bold text-cocoa-900">{t.title}</span>
                  <span className="mt-auto text-xs text-taupe-500">
                    {t.minutes}분 · {t.tag}
                  </span>
                </span>
              </Link>
            </li>
          ))}
          {UPCOMING_TESTS.map((t) => (
            <li key={t.title} className="relative flex flex-col overflow-hidden rounded-[18px] border border-cream-line bg-surface">
              <Image src={t.thumb} alt="" width={234} height={180} className="aspect-video w-full object-cover" />
              <span className="absolute top-2 right-2 rounded-full bg-cream px-2.5 py-1 text-[11px] font-semibold text-taupe-500">준비 중</span>
              <span className="flex flex-1 flex-col px-3 pt-1.5 pb-2">
                <span className="line-clamp-2 text-[15px] leading-snug font-bold text-cocoa-900">{t.title}</span>
                <span className="mt-auto text-xs text-taupe-500">
                  {t.minutes}분 · {t.tag}
                </span>
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-4 shrink-0 text-center text-xs text-taupe-500">나를 알아가는 가벼운 콘텐츠예요.</p>
      </div>
    </div>
  );
}
