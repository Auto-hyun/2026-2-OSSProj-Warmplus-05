'use client';

import type { CSSProperties } from 'react';
import { getMood } from '@/data/moods';
import { JAR_SIZE, streakSteps } from '@/lib/jar';
import type { MoodEntry } from '@/lib/storage/types';
import { useApp } from '@/lib/storage/useApp';
import { cn } from '@/lib/cn';
import { marbleFilter } from './marbleStyle';

/** 병 그림 크기 (viewBox). 옆으로 넓은 코르크 유리병: 몸통 안쪽 x 14~122, 바닥 y 132 */
export const JAR_VIEW = { w: 136, h: 140 };
const BODY = 'M30 30 Q12 32 12 46 V124 Q12 134 24 134 H112 Q124 134 124 124 V46 Q124 32 106 30 Z';

/**
 * 병 안 구슬 반지름과 자리 (viewBox 기준). 기록한 순서대로 채워지는 자리라서, 바닥에 먼저 흩어 놓이고
 * 그 틈 위에 얹히는 식으로 쌓인다 (아래 → 위로 줄 맞춰 쌓지 않는다). 자리마다 위치를 조금씩 흩뜨려 겹치게 했다.
 * 받쳐 주는 구슬이 먼저 있는 자리만 뒤에 오도록 순서를 짠 것이니 순서를 바꿀 때 주의
 */
export const JAR_MARBLE_R = 10;
export const JAR_SLOTS: { cx: number; cy: number }[] = [
  { cx: 63, cy: 122.5 }, // 바닥 가운데
  { cx: 84, cy: 123.5 },
  { cx: 43, cy: 122 },
  { cx: 71, cy: 104 }, // 앞의 두 구슬 틈 위에 얹힘
  { cx: 103, cy: 122.5 },
  { cx: 24, cy: 123 },
  { cx: 52.5, cy: 106.5 },
  { cx: 92, cy: 106 },
  { cx: 33, cy: 105 },
  { cx: 62, cy: 88.5 },
  { cx: 82, cy: 89.5 },
  { cx: 111, cy: 106.5 },
  { cx: 43, cy: 90.5 },
  { cx: 101, cy: 89 },
];

type Props = {
  /** 병에 담긴 구슬 (기록한 순서대로 JAR_SLOTS에 놓인다) */
  entries?: MoodEntry[];
  /** 이 날의 구슬은 위에서 톡 떨어지며 들어간다 (오늘 막 기록했을 때) */
  dropDay?: string | null;
  /** 날짜별로 이만큼(ms) 뒤에 입구에서 떨어져 들어간다 (다 찬 병을 담을 때 선반 구슬이 차례로 들어오는 연출). 그 전엔 안 보인다 */
  dropDelays?: Map<string, number>;
  className?: string;
  style?: CSSProperties;
};

/** 감정 유리병 (코르크 뚜껑·리본). 홈에선 14일 동안 비어 있다가, 병이 다 찬 다음 날 선반 구슬이 차례로 날아와 쌓인다 */
export function MoodJar({ entries = [], dropDay = null, dropDelays, className, style }: Props) {
  const streaks = useApp((s) => streakSteps(s.moods));

  return (
    <svg
      viewBox={`0 0 ${JAR_VIEW.w} ${JAR_VIEW.h}`}
      role="img"
      aria-label={`감정 유리병 ${entries.length}/${JAR_SIZE}`}
      className={cn('pointer-events-none overflow-visible', className)}
      style={style}
    >
      <defs>
        <linearGradient id="jar-glass" x1="0" x2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="0.5" stopColor="#fff6ea" stopOpacity="0.3" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id="jar-cork" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d7a874" />
          <stop offset="1" stopColor="#b98450" />
        </linearGradient>
        <clipPath id="jar-inside">
          <path d={BODY} />
        </clipPath>
      </defs>
      {/* 병 몸통 */}
      <path d={BODY} fill="url(#jar-glass)" stroke="#e6d6c2" strokeWidth="2" />
      {/* 구슬: 선반과 같은 감정별 유리구슬 그림, 같은 감정이 연속되면 채도가 올라간다 */}
      <g clipPath="url(#jar-inside)">
        {entries.slice(0, JAR_SLOTS.length).map((entry, i) => {
          const { cx, cy } = JAR_SLOTS[i];
          const delay = dropDelays?.get(entry.day);
          return (
            <image
              key={entry.day}
              href={getMood(entry.mood).marble}
              x={cx - JAR_MARBLE_R}
              y={cy - JAR_MARBLE_R}
              width={JAR_MARBLE_R * 2}
              height={JAR_MARBLE_R * 2}
              // 선반 구슬이 선반에 닿은 뒤(0.75초 뒤) 병 입구로 떨어져 들어간다
              className={
                delay !== undefined
                  ? 'animate-[jar-marble-drop_0.55s_ease-in_both]'
                  : entry.day === dropDay
                    ? 'animate-[jar-marble-drop_0.75s_ease-in_0.75s_both]'
                    : undefined
              }
              style={{ filter: marbleFilter(streaks?.get(entry.day) ?? 0), animationDelay: delay !== undefined ? `${delay}ms` : undefined }}
            />
          );
        })}
      </g>
      {/* 유리 반사광 */}
      <path d="M19 52 Q19 42 28 38" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      <path d="M19 60 V100" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
      {/* 병목, 코르크 뚜껑, 리본 */}
      <rect x="34" y="20" width="68" height="11" rx="3" fill="url(#jar-glass)" stroke="#e6d6c2" strokeWidth="2" />
      <rect x="37" y="4" width="62" height="17" rx="4" fill="url(#jar-cork)" stroke="#a87443" strokeWidth="1" />
      {[43, 52, 61, 70, 79, 88, 94].map((x, k) => (
        <circle key={x} cx={x} cy={k % 2 ? 9 : 15} r="0.9" fill="#9c6a3c" opacity="0.6" />
      ))}
      <path d="M34 25 H102" stroke="#a9bf9f" strokeWidth="3" />
      <path d="M102 25 q8 -7 10 -1 q-4 4 -10 1 Z M102 25 q9 2 7 8 q-5 -1 -7 -8 Z" fill="#a9bf9f" stroke="#8aa580" strokeWidth="0.8" />
    </svg>
  );
}
