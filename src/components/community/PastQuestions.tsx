'use client';

import { useEffect, useState } from 'react';
import { CaretLeftIcon, CaretRightIcon, XIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/Button';
import { listPostsInDays, type Post } from '@/lib/community';
import { addDays, groupByDay, questionForDay, weekOf, type DayGroup } from '@/lib/dailyQuestion';
import { formatKoreanDate, type DayKey } from '@/lib/date';
import { cn } from '@/lib/cn';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { PostCard } from './PostCard';
import { ReportButton } from './ReportButton';

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

type Week = { status: 'loading' } | { status: 'error' } | { status: 'ready'; groups: Map<DayKey, DayGroup<Post>> };

/** '11.30' */
const short = (day: DayKey) => `${Number(day.slice(5, 7))}.${Number(day.slice(8, 10))}`;

/**
 * 지난 질문: 한 주(월~일) 캘린더에서 날짜를 고르면 그날 질문과 답변을 본다.
 * 화살표로 지난 주로 넘어가고, 답변이 있는 날엔 점이 찍힌다. 오늘과 앞으로의 날은 고를 수 없다 (오늘 답변은 탭에서 바로 본다)
 */
export function PastQuestions({ today, onClose }: { today: DayKey; onClose: () => void }) {
  const supabase = useSupabase();
  const yesterday = addDays(today, -1);
  const [selected, setSelected] = useState<DayKey>(yesterday);
  const [attempt, setAttempt] = useState(0);
  const [weeks, setWeeks] = useState<Record<DayKey, Week>>({});

  const days = weekOf(selected);
  const monday = days[0];
  const week = weeks[monday] ?? { status: 'loading' };
  const isCurrentWeek = days.includes(today);
  // 다음 주에 고를 수 있는 날(어제까지)이 있을 때만 넘어간다. 월요일엔 이번 주가 오늘뿐이라 지난 주에서 멈춘다
  const hasNextWeek = addDays(monday, 7) < today;

  // 한 주 글을 한 번에 불러와 날짜별로 묶어 둔다 (이미 불러온 주는 다시 부르지 않음)
  useEffect(() => {
    if (!supabase || weeks[monday]?.status === 'ready') return;
    let cancelled = false;
    listPostsInDays(supabase, monday, addDays(monday, 6))
      .then((posts) => {
        if (cancelled) return;
        const groups = new Map(groupByDay(posts).map((g) => [g.day, g]));
        setWeeks((w) => ({ ...w, [monday]: { status: 'ready', groups } }));
      })
      .catch(() => !cancelled && setWeeks((w) => ({ ...w, [monday]: { status: 'error' } })));
    return () => {
      cancelled = true;
    };
    // weeks는 이미 불러온 주인지 확인용이라 다시 실행할 이유가 아니다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, monday, attempt]);

  /** 주를 옮길 땐 같은 요일로 (이번 주로 오면 어제로) */
  function moveWeek(n: number) {
    const next = addDays(selected, n * 7);
    setSelected(next >= today ? yesterday : next);
  }

  const group = week.status === 'ready' ? week.groups.get(selected) : undefined;

  return (
    <div role="dialog" aria-modal="true" aria-label="지난 질문" className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-5" onClick={onClose}>
      <div
        className="flex max-h-[88dvh] w-full max-w-[480px] flex-col rounded-t-[28px] bg-bg sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-lg font-bold text-cocoa-900">지난 질문</h2>
          <button type="button" aria-label="닫기" onClick={onClose} className="grid size-9 place-items-center rounded-xl text-taupe-500 active:bg-black/5">
            <XIcon size={20} aria-hidden />
          </button>
        </div>

        {/* 한 주 캘린더 */}
        <div className="px-4">
          <div className="flex items-center justify-between">
            <button type="button" aria-label="지난 주" onClick={() => moveWeek(-1)} className="grid size-9 place-items-center rounded-full text-cocoa-900 active:bg-black/5">
              <CaretLeftIcon size={18} aria-hidden />
            </button>
            <p className="text-sm font-bold text-cocoa-900 tabular-nums">
              {short(days[0])} – {short(days[6])}
              {isCurrentWeek && <span className="ml-1.5 font-semibold text-leaf-600">이번 주</span>}
            </p>
            <button
              type="button"
              aria-label="다음 주"
              onClick={() => moveWeek(1)}
              disabled={!hasNextWeek}
              className="grid size-9 place-items-center rounded-full text-cocoa-900 active:bg-black/5 disabled:text-taupe-500/40"
            >
              <CaretRightIcon size={18} aria-hidden />
            </button>
          </div>

          <ul className="mt-2 grid grid-cols-7 gap-1">
            {days.map((day, i) => {
              const past = day < today;
              const count = week.status === 'ready' ? (week.groups.get(day)?.posts.length ?? 0) : 0;
              const on = day === selected;
              return (
                <li key={day}>
                  <button
                    type="button"
                    disabled={!past}
                    aria-pressed={on}
                    aria-label={`${formatKoreanDate(day)}${count ? `, 답변 ${count}개` : ''}`}
                    onClick={() => setSelected(day)}
                    className={cn(
                      'flex w-full flex-col items-center gap-0.5 rounded-2xl py-2 transition-colors',
                      on ? 'bg-leaf-600 text-white' : past ? 'text-cocoa-900 active:bg-black/5' : 'text-taupe-500/50',
                    )}
                  >
                    <span className={cn('text-[11px]', on ? 'text-white/85' : 'text-taupe-500')}>{WEEKDAYS[i]}</span>
                    <span className="text-[15px] font-bold tabular-nums">{Number(day.slice(8, 10))}</span>
                    {day === today ? (
                      <span className={cn('text-[10px] leading-none font-semibold', on ? 'text-white' : 'text-leaf-600')}>오늘</span>
                    ) : (
                      <span aria-hidden className={cn('size-1.5 rounded-full', count ? (on ? 'bg-white' : 'bg-leaf-600') : 'bg-transparent')} />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* 고른 날의 질문과 답변 */}
        <div className="mt-3 flex-1 space-y-3 overflow-y-auto border-t border-cream-line px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)]">
          <div className="px-1">
            <p className="text-xs text-taupe-500">{formatKoreanDate(selected)}</p>
            <p className="mt-0.5 text-base leading-snug font-bold break-keep text-cocoa-900">{group?.question ?? questionForDay(selected)}</p>
            {week.status === 'ready' && <p className="mt-1 text-[13px] font-semibold text-leaf-600">답변 {group?.posts.length ?? 0}</p>}
          </div>

          {week.status === 'loading' && (
            <div aria-label="답변을 불러오는 중" className="space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-[24px] bg-line/60" />
              ))}
            </div>
          )}
          {week.status === 'error' && (
            <div className="flex flex-col items-center rounded-[24px] border border-cream-line bg-surface px-5 py-6 text-center">
              <p className="font-bold text-cocoa-900">답변을 불러오지 못했어요</p>
              <Button
                variant="secondary"
                onClick={() => {
                  setWeeks((w) => ({ ...w, [monday]: { status: 'loading' } }));
                  setAttempt((n) => n + 1);
                }}
                className="mt-3"
              >
                다시 불러오기
              </Button>
            </div>
          )}
          {week.status === 'ready' &&
            (group ? (
              <ul className="space-y-3">
                {group.posts.map((post) => (
                  <li key={post.id}>
                    <PostCard post={post} right={<ReportButton board="posts" postId={post.id} ownerId={post.userId} />} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-[24px] border border-dashed border-cream-line px-4 py-6 text-center text-sm text-taupe-500">이날은 답변이 없어요.</p>
            ))}
        </div>
      </div>
    </div>
  );
}
