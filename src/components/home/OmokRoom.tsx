'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { UserIcon, XIcon } from '@phosphor-icons/react';
import { getMood } from '@/data/moods';
import { getTest, getTestResult } from '@/data/tests';
import { FortuneNote } from '@/components/home/FortuneNote';
import { DailyMoodQuiz } from '@/components/jar/DailyMoodQuiz';
import { marbleFilter } from '@/components/jar/marbleStyle';
import { MoodJar } from '@/components/jar/MoodJar';
import { VillageGuide } from '@/components/layout/VillageGuide';
import { JarBanner } from '@/components/me/JarBanner';
import { ProfileDialog } from '@/components/me/ProfileDialog';
import { MusicButton, ROUND } from '@/components/ui/RoundButton';
import { todayKey } from '@/lib/date';
import { cn } from '@/lib/cn';
import { currentJar, type Jar, JAR_SIZE, jarFilledOn, shelfMoods, streakSteps } from '@/lib/jar';
import { useLockScroll } from '@/lib/useLockScroll';
import { getBrowserStore, useApp } from '@/lib/storage/useApp';
import type { AppState } from '@/lib/storage/types';

/** 방 그림(public/village/room-shelves.webp) 원본 크기. 아래 좌표는 모두 이 그림 기준 px */
const ROOM_W = 941;
const ROOM_H = 1672;
const x = (px: number) => `${(px / ROOM_W) * 100}%`;
const y = (px: number) => `${(px / ROOM_H) * 100}%`;

/** 지금 채우는 유리병: 맨 아래 선반 오른쪽 끝에 올린다 (바닥 = 선반 윗면 y 542). 가로:세로 = MoodJar viewBox 136:140 */
const JAR = { left: 650, top: 412, width: 126, height: 130 };

/**
 * 선반 위 구슬 자리 (중심 x, 선반별 중심 y·반지름). 구슬이 선반 윗면(237·387·542)에 얹히도록 cy = 윗면 - r.
 * 선반 길이(위 182~728, 가운데 138~800, 아래 130~797, 아래 오른쪽은 유리병 자리)에 고르게 나눈다. 아래 4개 → 가운데 6개 → 위 4개 = 14일
 */
const MARBLE_R = 30;
const SHELVES = [
  { top: 542, xs: [192, 317, 442, 567] }, // 맨 아래 선반 오른쪽 끝은 유리병 자리
  { top: 387, xs: [193, 303, 414, 524, 634, 745] },
  { top: 237, xs: [250, 387, 523, 660] },
];
const SPHERES = SHELVES.flatMap((s) => s.xs.map((cx) => ({ cx, cy: s.top - MARBLE_R, r: MARBLE_R })));

/**
 * 홈 구슬 연출 (기기마다 한 번씩만, '동작 줄이기'를 켜면 없음)
 * - drop: 오늘 마음날씨를 기록하고 홈에 처음 오면 오늘 구슬이 선반에 톡 떨어져 통통 튀고(1.1초), 이어서 같은 구슬이 병에도 떨어져 쌓인다.
 *   같은 날 다른 감정으로 다시 하면 또 떨어진다
 * - celebration: 14번째 구슬을 넣은 날이면 구슬이 다 쌓인 뒤 병이 통 흔들리고(wiggle) → 다 찬 병이 떠나고 새 빈 병이 오며
 *   선반 구슬이 사라진다(swap). 평소(연출 후)에는 새 병 기준으로 선반과 병이 다시 비어 있다
 */
type Phase = 'full' | 'wiggle' | 'swap';
const JAR_DROP_MS = 1500; // 병 안 구슬까지 다 쌓이는 시간 (지연 0.75초 + 0.75초)
const DROP_KEY = 'omok:marble-dropped';

function readKey(key: string): string | null | undefined {
  try {
    return localStorage.getItem(key);
  } catch {
    return undefined; // 저장소를 못 쓰면 연출도 하지 않는다 (매번 반복되지 않게)
  }
}

function writeKey(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function useMarbleMotion(): { drop: string | null; celebration: { jar: Jar; phase: Phase } | null } {
  const [drop, setDrop] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<{ jar: Jar; phase: Phase } | null>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { moods } = getBrowserStore().getState();
    const today = todayKey();
    const timers: number[] = [];
    // 표시는 끝까지 본 뒤에 남긴다 (개발 모드에서 effect가 두 번 돌아도 연출이 사라지지 않게)
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    const todayEntry = moods.find((m) => m.day === today);
    const dropValue = todayEntry ? `${today}:${todayEntry.mood}` : null;
    const savedDrop = readKey(DROP_KEY);
    const dropping = dropValue !== null && savedDrop !== undefined && savedDrop !== dropValue;
    if (dropping) {
      at(0, () => setDrop(today));
      at(JAR_DROP_MS, () => writeKey(DROP_KEY, dropValue));
    }

    const filled = jarFilledOn(moods, today);
    const storedKey = filled && `omok:jar-stored:${filled.number}`;
    if (filled && storedKey && readKey(storedKey) === null) {
      const wiggleAt = dropping ? JAR_DROP_MS + 200 : 600;
      const steps: [number, Phase | null][] = [
        [0, 'full'],
        [wiggleAt, 'wiggle'],
        [wiggleAt + 1200, 'swap'],
        [wiggleAt + 2100, null],
      ];
      for (const [ms, phase] of steps)
        at(ms, () => {
          setCelebration(phase ? { jar: filled, phase } : null);
          if (!phase) writeKey(storedKey, '1');
        });
    }
    return () => timers.forEach(clearTimeout);
  }, []);
  return { drop, celebration };
}

/**
 * 말풍선: 오목이가 오늘의 다음 할 일을 안내한다 (누르면 그곳으로 이동).
 * 처음 온 사람에겐 대화를 먼저 소개하고, 오늘 할 일(마음날씨 → 노래)을 다 하면 기록을 떠올리는 멘트가 돌아간다
 */
function bubbleLine(state: AppState): { main: string; sub: string; href: string } {
  const today = todayKey();

  // ① 아직 오목이와 이야기해 본 적 없음: 대화부터 소개
  if (state.chat.messages.length === 0 && state.chat.archive.length === 0 && !state.chat.note)
    return { main: '처음 보는 얼굴이다! 난 오목이야', sub: '심심하면 언제든 말 걸어 줘', href: '/chat' };

  // ② 오늘 마음을 아직 기록 안 함: 마음날씨로
  const todayMood = state.moods.find((m) => m.day === today);
  if (!todayMood) return { main: '오늘 하루 어땠어?', sub: '마음날씨 들려주러 가기 ›', href: '/today' };

  // ③ 기록은 했는데 오늘 노래는 아직: 공방으로
  const songToday = state.pending.length > 0 || state.songs.some((s) => todayKey(new Date(s.createdAt)) === today);
  if (!songToday)
    return { main: `오늘 ${getMood(todayMood.mood).label}이었구나`, sub: '이 마음, 노래로 만들러 가기 ›', href: '/create' };

  // ④ 오늘 할 일 끝: 기록을 떠올리는 멘트 로테이션 (날짜 + 대화 수로 골라 날마다 바뀜)
  const lines = [{ main: '오늘도 마음 들려줘서 고마워', sub: '더 하고 싶은 얘기 있으면 와' }];
  const latestTest = state.tests[0];
  const test = latestTest && getTest(latestTest.testId);
  const result = test && latestTest && getTestResult(test, latestTest.resultId);
  if (result) lines.push({ main: `저번에 ‘${result.name}’ 나왔던 거 기억나?`, sub: '요즘은 어떤지 궁금해' });
  const song = state.songs.find((s) => s.saved) ?? state.songs[0];
  if (song) lines.push({ main: `「${song.title}」 오늘도 들었어?`, sub: '나는 가끔 흥얼거려' });
  if (state.profile.birth) lines.push({ main: '오하아사 쪽지 봤어?', sub: '왼쪽 쪽지에 오늘 운세가 들어 있어' });
  const dayNumber = Number(today.replaceAll('-', ''));
  return { ...lines[(dayNumber + state.chat.messages.length) % lines.length], href: '/chat' };
}

/**
 * 홈: 오목이 집 (Figma "온기 · 홈 & 마음 마을"). 방 그림 위에 오늘의 마음날씨 → 선반 → 말풍선과 감정 친구들 → 오하아사 쪽지.
 * 기록한 날마다 같은 구슬이 선반 위와 맨 아래 선반의 유리병에 함께 놓인다 (병 안에서는 자연스러운 더미로 쌓임). 14일차에는 병이 새 병으로 바뀐다 (useMarbleMotion)
 * 방 그림이 화면 맨 위부터 탭 바까지 꽉 채우고, 상단 버튼들은 그림 위에 겹친다. 홈은 한 화면에 고정돼 스크롤되지 않는다
 * (화면이 길면 그림 좌우가, 짧으면 바닥 쪽이 조금 잘린다)
 */
export function OmokRoom() {
  const jar = useApp((s) => currentJar(s.moods));
  const shelf = useApp((s) => shelfMoods(s.moods, SPHERES.length));
  const streaks = useApp((s) => streakSteps(s.moods));
  const bubble = useApp(bubbleLine);
  const [jarOpen, setJarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { drop, celebration } = useMarbleMotion();
  const phase = celebration?.phase;
  // 14일차에는 지금 병이 이미 새 빈 병이라, 연출이 끝날 때까지 방금 다 찬 병의 구슬을 선반과 병에 그대로 보여 준다
  const shelfEntries = celebration && phase !== 'swap' ? celebration.jar.entries : celebration ? [] : (shelf ?? []);
  const jarEntries = celebration ? celebration.jar.entries : (jar?.entries ?? []);
  useLockScroll();

  return (
    // 휴대폰 한 화면 높이(h-dvh)에 고정하고 문서 스크롤을 막는다 (-mb-44: 탭 레이아웃의 아래 여백 상쇄)
    <section aria-label="오목이네" className="relative -mb-44 h-dvh overflow-hidden bg-[#d99c67]">
      {/* 상단: 왼쪽 마을 안내(?), 가운데 오늘의 마음날씨, 오른쪽 내 기록(음표). 처음 온 사람에겐 안내가 한 번 저절로 열린다 */}
      <header className="absolute inset-x-0 top-0 z-20 grid grid-cols-[64px_1fr_64px] items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+10px)]">
        <h1 className="sr-only">오목이네</h1>
        <VillageGuide auto />
        <div className="mx-auto w-full max-w-[280px] min-w-0">
          <DailyMoodQuiz />
        </div>
        <MusicButton className="justify-self-end" />
      </header>

      {/* ? 버튼 아래: 오하아사 쪽지 (누르면 팝업) */}
      <FortuneNote className="absolute top-[calc(env(safe-area-inset-top)+76px)] left-4 z-20 w-[60px]" />

      {/* 내 기록 아래: 내 정보 (마음 마을 오른쪽 위와 같은 버튼·팝업). 오하아사 쪽지와 같은 높이, 내 기록 그림 가운데 아래 */}
      <button
        type="button"
        aria-label="내 정보 보기"
        onClick={() => setProfileOpen(true)}
        className={cn(ROUND, 'absolute top-[calc(env(safe-area-inset-top)+76px)] right-6 z-20')}
      >
        <UserIcon size={24} aria-hidden />
      </button>
      {profileOpen && <ProfileDialog onClose={() => setProfileOpen(false)} />}

      {/* 방 그림: 화면 맨 위부터 탭 바(68px) 위까지 덮는다. 가운데 기준으로 좌우·바닥이 잘릴 수 있다 */}
      <div
        className="@container absolute top-0 left-1/2 isolate -translate-x-1/2"
        style={{ aspectRatio: `${ROOM_W} / ${ROOM_H}`, width: `max(100%, calc((100dvh - 68px) * ${ROOM_W / ROOM_H}))` }}
      >
        <Image src="/village/room-shelves.webp" alt="" fill preload sizes="480px" className="-z-10 object-cover" />

        {/* 기억 선반: 지금 모으는 구슬이 하루 하나씩 선반 위에 놓인다. 선반에 닿는 자리에 옅은 접촉 그림자 */}
        {shelfEntries.map((entry, i) => {
          const { cx, cy, r } = SPHERES[i];
          return (
            <span
              key={`shadow-${entry.day}`}
              aria-hidden
              className={cn('absolute rounded-[50%]', entry.day === drop && 'animate-[marble-drop-shadow_1.1s_both]')}
              style={{
                left: x(cx - r * 0.85),
                top: y(cy + r - 5),
                width: x(r * 1.7),
                height: y(10),
                background: 'radial-gradient(closest-side, rgba(90,52,18,0.38), rgba(90,52,18,0))',
              }}
            />
          );
        })}
        {shelfEntries.map((entry, i) => {
          const mood = getMood(entry.mood);
          const { cx, cy, r } = SPHERES[i];
          return (
            // eslint-disable-next-line @next/next/no-img-element -- 160px 작은 구슬 그림, 방 그림 위에 %로 얹는다
            <img
              key={entry.day}
              src={mood.marble}
              alt=""
              aria-hidden
              draggable={false}
              title={`${entry.day} ${mood.label}`}
              className={cn(
                'absolute z-10 aspect-square origin-bottom select-none',
                // 오늘 구슬: 위에서 톡 떨어져 선반에 닿을 때 찌그러졌다가 두 번 통통 튄다
                entry.day === drop && 'animate-[marble-drop_1.1s_both]',
              )}
              style={{
                left: x(cx - r),
                top: y(cy - r),
                width: x(r * 2),
                opacity: 0.94,
                // 밀키 글라스 + 같은 감정이 연속될수록 채도가 올라간다
                filter: marbleFilter(streaks?.get(entry.day) ?? 0),
              }}
            />
          );
        })}

        {/* 맨 아래 선반 오른쪽: 지금 채우는 유리병. 기록한 날마다 구슬이 쌓인다. 누르면 내 마음 병 팝업 */}
        <button
          type="button"
          aria-label="내 마음 병 보기"
          onClick={() => setJarOpen(true)}
          className="absolute transition-transform active:scale-95"
          style={{ left: x(JAR.left), top: y(JAR.top), width: x(JAR.width), height: y(JAR.height) }}
        >
          <span
            className={cn(
              'absolute inset-0 origin-bottom',
              phase === 'wiggle' && 'animate-[jar-wiggle_0.6s_ease-in-out]',
              phase === 'swap' && 'animate-[jar-away_0.6s_ease-in_forwards]',
            )}
          >
            <MoodJar entries={jarEntries} dropDay={drop} className="size-full [filter:drop-shadow(0_4px_6px_rgba(80,55,20,0.14))]" />
          </span>
          {phase === 'swap' && (
            <span className="absolute inset-0 origin-bottom animate-[jar-arrive_0.6s_ease-out_0.45s_both]">
              <MoodJar className="size-full [filter:drop-shadow(0_4px_6px_rgba(80,55,20,0.14))]" />
            </span>
          )}
        </button>
        {jar && (
          <p
            className="absolute -translate-x-1/2 rounded-lg bg-cream/90 px-2 py-0.5 text-[11px] whitespace-nowrap text-cocoa-900 shadow-[0_4px_12px_rgba(75,46,32,0.10)]"
            style={{ left: x(JAR.left + JAR.width / 2), top: y(570) }}
          >
            {celebration ? `${celebration.jar.number}번째 병 완성!` : `${jar.number}번째 병 · ${jar.entries.length}/${JAR_SIZE}`}
          </p>
        )}

        {/* 감정 친구들 (러그 위) + 말풍선 (친구들 머리 위, 겹치지 않게) */}
        <Link href="/chat" aria-label="감정 친구들과 대화하기" className="absolute left-[17.5%] w-[65%]" style={{ top: y(772) }}>
          <Image
            src="/village/friends.webp"
            alt=""
            width={900}
            height={625}
            sizes="(max-width: 480px) 65vw, 312px"
            draggable={false}
            className="h-auto w-full select-none motion-safe:animate-[omok-bob_3.2s_ease-in-out_infinite] [filter:drop-shadow(0_8px_12px_rgba(80,55,20,0.22))]"
          />
        </Link>
        <Link
          href={bubble?.href ?? '/chat'}
          aria-label={bubble?.main ?? '오목이와 대화하기'}
          className="absolute left-[8%] w-max max-w-[72%] transition-transform active:scale-[0.98]"
          style={{ top: y(578) }}
        >
          <span className="block rounded-[26px] bg-cream/95 px-[4cqw] py-[2.4cqw] text-center whitespace-nowrap shadow-[0_8px_22px_rgba(75,46,32,0.14)]">
            <span className="block text-[clamp(12px,4.1cqw,16px)] font-bold text-cocoa-900">{bubble?.main ?? '오늘은 어떤 마음으로 왔어?'}</span>
            <span className="mt-0.5 block text-[clamp(10px,3.3cqw,13px)] text-cocoa-900">{bubble?.sub ?? '천천히 이야기해도 괜찮아'}</span>
          </span>
          {/* 말풍선 꼬리 (아래 친구들 쪽). 반투명 풍선과 겹쳐 진해 보이지 않게, 풍선 아래로 나온 부분만 그린다 */}
          <svg aria-hidden viewBox="0 5 24 13" className="absolute -bottom-[13px] left-[58%] h-[13px] w-6">
            <path d="M2 0 H22 Q10 4 4 18 Q6 8 2 0 Z" fill="#fff9ef" fillOpacity="0.95" />
          </svg>
        </Link>

      </div>

      {/* 유리병 팝업: 마이페이지에 있던 마음 병 배너(그림+내 마음 보러가기)를 그대로 보여 준다 */}
      {jarOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="내 마음 병"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5"
          onClick={() => setJarOpen(false)}
        >
          <div className="max-h-[85dvh] w-full max-w-[400px] overflow-y-auto rounded-3xl bg-bg p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-1 pb-2">
              <h2 className="text-lg font-bold text-cocoa-900">내 마음 병</h2>
              <button
                type="button"
                aria-label="닫기"
                onClick={() => setJarOpen(false)}
                className="grid size-9 place-items-center rounded-xl text-taupe-500 active:bg-black/5"
              >
                <XIcon size={20} aria-hidden />
              </button>
            </div>
            <JarBanner />
          </div>
        </div>
      )}
    </section>
  );
}
