'use client';

import { useState } from 'react';
import { ShareNetworkIcon, SunIcon, XIcon } from '@phosphor-icons/react';
import { todayKey } from '@/lib/date';
import { fortuneFor, zodiacRanking, type Birth } from '@/lib/fortune';
import { cn } from '@/lib/cn';
import { useApp } from '@/lib/storage/useApp';
import { BirthForm } from './BirthForm';
import { shareFortuneCard } from './fortuneCard';

/**
 * 오하아사: 생년월일·태어난 시각을 받으면 오늘의 별자리 순위, 운세, 럭키 아이템을 보여 준다 (Figma 카드 모양).
 * onClose를 주면(홈 쪽지 팝업) 맨 위에 '오늘(날짜)의 오하아사' 제목과 닫기 버튼도 그린다
 */
export function FortuneSection({ onClose }: { onClose?: () => void }) {
  const birth = useApp((s) => s.profile.birth);
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);

  // 생일 바꾸기·공유: 오하아사를 보는 중에만
  const actions = birth && !editing && (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" onClick={() => setEditing(true)} className="text-xs font-medium text-taupe-500 underline underline-offset-2">
        생일 바꾸기
      </button>
      <button
        type="button"
        aria-label="오하아사 공유하기"
        disabled={sharing}
        onClick={() => {
          setSharing(true);
          void shareFortuneCard(birth).finally(() => setSharing(false));
        }}
        className="grid size-7 place-items-center rounded-full text-taupe-500 active:bg-cream disabled:opacity-50"
      >
        <ShareNetworkIcon size={18} weight="bold" aria-hidden />
      </button>
    </div>
  );
  // 팝업 맨 위 줄: 제목 오른쪽에 조금 띄워 생일 바꾸기·공유, 끝에 닫기 (폭이 모자란 좁은 폰에서는 버튼이 제목 아래 줄로)
  const topRow = onClose ? (
    <header className="mb-3 flex items-start gap-1.5">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-base font-bold whitespace-nowrap text-cocoa-900">오늘({todayLabel()})의 오하아사 💌</h2>
        {actions}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="쪽지 닫기"
        className="shrink-0 rounded-full bg-cream p-1.5 text-cocoa-900 transition-transform active:scale-[0.92]"
      >
        <XIcon size={18} aria-hidden />
      </button>
    </header>
  ) : (
    actions && <div className="mb-3 flex justify-end">{actions}</div>
  );

  if (birth === undefined) {
    return (
      <>
        {topRow}
        <div className="h-80 rounded-[24px] bg-surface/60" />
      </>
    );
  }

  // 생일을 아직 모르거나 바꾸는 중: 생일 입력 카드
  if (!birth || editing) {
    return (
      <>
        {topRow}
        <section aria-labelledby="fortune-title" className="rounded-[24px] border border-cream-line bg-surface p-[18px]">
          <div className="mb-4 flex items-start gap-3">
            <SunIcon size={34} weight="light" className="shrink-0 text-[#c9a46b]" aria-hidden />
            <div>
              <h2 id="fortune-title" className="text-lg font-bold text-cocoa-900">
                생일 정보를 알려주세요
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-taupe-500">정확한 별자리 풀이를 위해 생년월일과
                <br />
                태어난 시각을 입력해 주세요.</p>
            </div>
          </div>
          <BirthForm
            initial={birth}
            submitLabel="오늘의 순위 보기"
            onDone={() => setEditing(false)}
            onCancel={birth ? () => setEditing(false) : undefined}
          />
          <p className="mt-4 text-center text-xs text-taupe-500">재미로 즐기는 오늘의 별자리 콘텐츠예요.</p>
        </section>
      </>
    );
  }

  return (
    <>
      {topRow}
      <section className="rounded-[24px] border border-cream-line bg-surface p-4 shadow-[0_6px_18px_rgba(75,46,32,0.05)]">
        <FortuneCard birth={birth} />
      </section>
    </>
  );
}

/** 오늘 날짜를 '12/9'처럼 */
function todayLabel() {
  const [, m, d] = todayKey().split('-').map(Number);
  return `${m}/${d}`;
}

function FortuneCard({ birth }: { birth: Birth }) {
  const today = todayKey();
  const f = fortuneFor(birth, today);
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-4 rounded-2xl bg-cream p-4">
        <p className="w-14 shrink-0 text-center text-4xl font-extrabold">
          {f.rank}
          <span className="text-base font-bold">위</span>
        </p>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-leaf-600">
            {f.zodiac.emoji} {f.zodiac.name} · {f.rankLabel}
          </p>
          <p className="mt-1 font-bold">{f.luck}</p>
          <p className="text-[15px] text-ink-600">{f.advice}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-2.5 rounded-2xl border border-cream-line px-3 py-2.5">
          <span className="text-2xl" aria-hidden>
            {f.item.emoji}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-ink-400">럭키 아이템</p>
            <p className="truncate font-bold">{f.item.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-2xl border border-cream-line px-3 py-2.5">
          <span aria-hidden className="size-7 shrink-0 rounded-full border border-black/5" style={{ backgroundColor: f.color.hex }} />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-ink-400">럭키 컬러</p>
            <p className="truncate font-bold">{f.color.name}</p>
          </div>
        </div>
        {(
          [
            ['점심 추천', f.lunch],
            ['저녁 추천', f.dinner],
          ] as const
        ).map(([label, meal]) => (
          <div key={label} className="flex items-center gap-2.5 rounded-2xl border border-cream-line px-3 py-2.5">
            <span className="text-2xl" aria-hidden>
              {meal.emoji}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-ink-400">{label}</p>
              <p className="truncate font-bold">{meal.name}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="pt-1 text-center text-sm font-semibold text-ink-600">전체 별자리 순위</p>
      <ol className="grid grid-flow-col grid-cols-2 grid-rows-6 gap-x-2 gap-y-1">
        {zodiacRanking(today).map((z, i) => (
          <li
            key={z.id}
            className={cn(
              'flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm',
              z.id === f.zodiac.id ? 'bg-cream font-bold' : 'text-taupe-500',
            )}
          >
            <span className="w-5 text-right font-bold tabular-nums">{i + 1}</span>
            <span aria-hidden>{z.emoji}</span>
            {z.name}
          </li>
        ))}
      </ol>
    </div>
  );
}
