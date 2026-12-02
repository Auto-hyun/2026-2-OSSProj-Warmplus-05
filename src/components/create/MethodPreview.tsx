import Image from 'next/image';
import type { ReactNode } from 'react';
import { ArrowRightIcon } from '@phosphor-icons/react';
import { FAMILY_FRIEND, studioArt } from '@/components/ui/FriendAvatar';
import { FAMILIES, type MoodFamily } from '@/data/music';
import { cn } from '@/lib/cn';

/**
 * 음악 공방 첫 화면의 방법 카드 그림 (가로로 긴 그림).
 * 왼쪽은 카드를 누르면 나오는 화면을 간단히 줄인 것, 오른쪽은 그 방법으로 노래가 완성된 모습 (노래 갈래의 친구가 알린다)
 */
function Preview({ screen, family }: { screen: ReactNode; family: MoodFamily }) {
  return (
    <span aria-hidden className="flex h-[116px] items-center gap-1.5 rounded-2xl bg-cream px-2.5">
      <span className="relative h-[96px] min-w-0 flex-1 overflow-hidden rounded-xl border border-cream-line bg-surface">{screen}</span>
      <ArrowRightIcon size={16} weight="bold" className="shrink-0 text-taupe-500" />
      <span className="flex w-[108px] shrink-0 flex-col items-center">
        <span className="rounded-full border border-cream-line bg-surface px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-cocoa-900">짠! 노래 완성 ♪</span>
        <Image src={studioArt(FAMILY_FRIEND[family], 'done')} alt="" width={400} height={400} sizes="80px" className="mt-0.5 size-[76px]" />
      </span>
    </span>
  );
}

/** 결과 카드 (예시: '내 마음에 필요한 휴식' 테스트의 '바람 쐬는 산책' → 복잡한 마음 갈래) */
export function TestPreview() {
  return (
    <Preview
      family="stress"
      screen={
        <span className="flex size-full flex-col justify-center px-3">
          <span className="text-[9px] font-semibold text-ink-400">내 마음에 필요한 휴식</span>
          <span className="mt-1 flex items-center gap-1.5">
            <span className="text-[22px] leading-none">🍃</span>
            <span className="truncate text-[13px] font-bold text-ink-900">바람 쐬는 산책</span>
          </span>
          <span className="mt-2 grid h-5 place-items-center rounded-full bg-leaf-600 text-[9px] font-bold text-white">이 유형으로 작곡하기</span>
        </span>
      }
    />
  );
}

/** 단어 방울: 실제 화면(WordCloud)처럼 육각으로 모이고 가장자리는 작다. x·y는 가운데 기준 px, 고른 단어(on)는 초록 */
const BUBBLES: { label: string; family: MoodFamily; x: number; y: number; on?: boolean; edge?: boolean }[] = [
  { label: '설렘', family: 'happy', x: 0, y: 0, on: true },
  { label: '평온', family: 'calm', x: -40, y: 0 },
  { label: '행복', family: 'happy', x: 40, y: 0, on: true },
  { label: '그리움', family: 'sad', x: -20, y: -35 },
  { label: '신남', family: 'happy', x: 20, y: -35 },
  { label: '포근함', family: 'calm', x: -20, y: 35 },
  { label: '불안', family: 'stress', x: 20, y: 35 },
  { label: '지침', family: 'stress', x: -80, y: 0, edge: true },
  { label: '감사', family: 'happy', x: 80, y: 0, edge: true },
  { label: '슬픔', family: 'sad', x: -60, y: -35, edge: true },
  { label: '안도', family: 'calm', x: 60, y: -35, edge: true },
  { label: '사랑', family: 'happy', x: -60, y: 35, edge: true },
  { label: '멍함', family: 'calm', x: 60, y: 35, edge: true },
];

/** 단어 고르기 화면 (예시: 설렘·행복을 고름 → 들뜬 마음 갈래) */
export function WordsPreview() {
  return (
    <Preview
      family="happy"
      screen={BUBBLES.map((b) => (
        <span
          key={b.label}
          className={cn(
            'absolute top-1/2 left-1/2 grid size-9 place-items-center rounded-full text-[10px] font-semibold',
            b.on ? 'bg-leaf-600 text-white' : 'border border-black/5 text-cocoa-900',
          )}
          style={{
            transform: `translate(calc(-50% + ${b.x}px), calc(-50% + ${b.y}px)) scale(${b.edge ? 0.6 : 1})`,
            backgroundColor: b.on ? undefined : FAMILIES[b.family].tint,
          }}
        >
          {b.label}
        </span>
      ))}
    />
  );
}
