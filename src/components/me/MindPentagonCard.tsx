'use client';

import Link from 'next/link';
import { MindPentagon } from '@/components/tests/MindPentagon';
import { MIND_AXES } from '@/data/tests';
import { mindProfile } from '@/lib/mindStats';
import { useApp } from '@/lib/storage/useApp';

/** 내 기록 맨 위 카드: 마음 탐색 숲 테스트 결과로 그린 내 마음 오각형과 축마다 가로 막대 */
export function MindPentagonCard() {
  const records = useApp((s) => s.tests);
  if (!records) return null;
  const { stats, count, total } = mindProfile(records);

  return (
    <section aria-label="내 마음 오각형" className="rounded-[20px] border border-cream-line bg-surface p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-bold text-cocoa-900">내 마음 오각형</h2>
        {stats && (
          <span className="text-xs whitespace-nowrap text-taupe-500">
            테스트 {count}/{total}개 반영
          </span>
        )}
      </div>
      <div className="mt-2 flex items-center gap-3">
        {/* 좁은 폰에서도 막대 자리가 남게 오각형은 카드의 절반까지만 */}
        <MindPentagon stats={stats} className="w-40 max-w-[50%] shrink-0" />
        {stats ? (
          <ul aria-label="축별 점수" className="min-w-0 flex-1 space-y-1.5">
            {MIND_AXES.map((a) => (
              <li key={a.id} className="flex items-center gap-2">
                <span className="w-11 shrink-0 text-[13px] font-semibold text-cocoa-900">{a.label}</span>
                <span aria-hidden className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-cream-line">
                  <span className="block h-full rounded-full bg-leaf-600" style={{ width: `${stats[a.id]}%` }} />
                </span>
                {/* 숫자 칸은 세 자리(100)까지 한 줄로 */}
                <span className="w-7 shrink-0 text-right text-[13px] font-bold whitespace-nowrap text-cocoa-900 tabular-nums">{stats[a.id]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="min-w-0 flex-1 text-sm text-taupe-500">
            아직 테스트 결과가 없어요. 테스트를 하나만 해도 오각형이 그려져요.{' '}
            <Link href="/tests" className="font-semibold whitespace-nowrap text-leaf-600 underline underline-offset-2">
              테스트 하러 가기
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}
