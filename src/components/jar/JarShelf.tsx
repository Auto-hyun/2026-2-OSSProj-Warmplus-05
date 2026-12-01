'use client';

import { getMood } from '@/data/moods';
import { flowSummary, fullJars, JAR_SIZE, MOOD_LEVEL, streakSteps, summarize, type Jar } from '@/lib/jar';
import { useApp } from '@/lib/storage/useApp';
import { Empty } from '@/components/ui/Empty';
import { marbleFilter } from './marbleStyle';

/** 흐름 줄 크기 (viewBox): 구슬 14개가 한 줄, 그 위에 높낮이 선 */
const W = 336;
const STEP = W / JAR_SIZE;
const LINE_TOP = 6;
const LINE_H = 44;
const levelY = (level: number) => LINE_TOP + ((2 - level) / 4) * LINE_H;

/** 2주 흐름: 날짜순 구슬 14개와, 마음이 맑았다 흐렸다 한 높낮이를 부드러운 선으로 */
function FlowStrip({ jar, streaks }: { jar: Jar; streaks: Map<string, number> | undefined }) {
  const points = jar.entries.map((e, i) => ({ x: STEP * (i + 0.5), y: levelY(MOOD_LEVEL[e.mood]) }));
  // 점 사이를 부드럽게 잇는 곡선 (두 점 가운데에서 꺾이는 3차 곡선)
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const q = points[i];
    d += ` C ${(p.x + q.x) / 2} ${p.y}, ${(p.x + q.x) / 2} ${q.y}, ${q.x} ${q.y}`;
  }
  return (
    <div className="mt-3">
      <svg viewBox={`0 0 ${W} ${LINE_TOP + LINE_H + 6}`} className="block w-full" aria-hidden>
        <line x1={0} x2={W} y1={levelY(0)} y2={levelY(0)} stroke="currentColor" strokeDasharray="3 4" className="text-cream-line" />
        <path d={d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="text-leaf-600" />
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={3} fill={getMood(jar.entries[i].mood).color} stroke="#fffaf0" strokeWidth={1.5} />
        ))}
      </svg>
      <ol className="mt-1 grid grid-cols-[repeat(14,minmax(0,1fr))]">
        {jar.entries.map((e) => {
          const mood = getMood(e.mood);
          return (
            <li key={e.day} className="grid place-items-center" title={`${e.day} ${mood.weather}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 작은 구슬 그림 */}
              <img src={mood.marble} alt={`${e.day.slice(5).replace('-', '/')} ${mood.weather}`} className="aspect-square w-full max-w-[22px]" style={{ filter: marbleFilter(streaks?.get(e.day) ?? 0) }} />
            </li>
          );
        })}
      </ol>
      <div className="mt-1 flex justify-between text-[11px] text-taupe-500">
        <span>{jar.entries[0].day.slice(5).replace('-', '/')}</span>
        <span>{jar.entries[jar.entries.length - 1].day.slice(5).replace('-', '/')}</span>
      </div>
    </div>
  );
}

/** 내 마음 병: 다 찬 유리병마다 2주(14일) 마음날씨 흐름과 한 줄 요약 */
export function JarShelf() {
  const jars = useApp((s) => fullJars(s.moods));
  const streaks = useApp((s) => streakSteps(s.moods));
  if (!jars) return null;
  if (jars.length === 0) return <Empty>유리병이 다 차면({JAR_SIZE}일) 여기에서 그동안의 마음 날씨를 볼 수 있어요</Empty>;

  return (
    <ul className="space-y-3">
      {jars.map((jar) => {
        const s = summarize(jar);
        return (
          <li key={s.number} className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-bold">
              {s.number}번째 병 · {s.from.slice(5).replace('-', '/')} ~ {s.to.slice(5).replace('-', '/')}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-600">{flowSummary(jar)}</p>
            <FlowStrip jar={jar} streaks={streaks} />
            <p className="mt-2 text-xs text-taupe-500">{s.counts.map((c) => `${getMood(c.mood).emoji} ${c.count}`).join('  ')}</p>
          </li>
        );
      })}
    </ul>
  );
}
