import Image from 'next/image';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/PageHeader';
import { TESTS, UPCOMING_TESTS } from '@/data/tests';

/** 마음 탐색 숲 (Figma): 숲 그림, 테스트 카드 2열 목록. 누르면 /tests/[id]에서 진행 */
export function TestForest() {
  return (
    <>
      <PageHeader title="마음 탐색 숲" />
      <Image src="/village/screens/forest-hero.webp" alt="" width={882} height={470} preload sizes="480px" className="-mt-2 h-auto w-full" />
      <div className="px-4 pb-4">
        <h2 className="mt-1 text-center text-[23px] font-bold text-cocoa-900">마음이 끌리는 길로 가 보세요.</h2>

        <ul className="mt-4 grid grid-cols-2 gap-2.5">
          {TESTS.map((t) => (
            <li key={t.id}>
              <Link
                href={`/tests/${t.id}`}
                className="flex h-full flex-col overflow-hidden rounded-[18px] border border-cream-line bg-surface transition-transform active:scale-[0.98]"
              >
                <Image src={t.thumb} alt="" width={640} height={360} sizes="240px" className="aspect-video w-full object-cover" />
                <span className="flex flex-1 flex-col px-3 pt-1.5 pb-2">
                  <span className="line-clamp-2 text-[15px] leading-snug font-bold text-cocoa-900">{t.title}</span>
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

        <p className="mt-4 text-center text-xs text-taupe-500">나를 알아가는 가벼운 콘텐츠예요.</p>
      </div>
    </>
  );
}
