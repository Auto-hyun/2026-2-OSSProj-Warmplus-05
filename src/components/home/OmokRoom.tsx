'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { XIcon } from '@phosphor-icons/react';
import { getMood } from '@/data/moods';
import { getTest, getTestResult } from '@/data/tests';
import { FortuneNote } from '@/components/home/FortuneNote';
import { marbleFilter } from '@/components/jar/marbleStyle';
import { MoodJar } from '@/components/jar/MoodJar';
import { VillageGuide } from '@/components/layout/VillageGuide';
import { JarBanner } from '@/components/me/JarBanner';
import { MeButton } from '@/components/me/MeButton';
import { todayKey, type DayKey } from '@/lib/date';
import { cn } from '@/lib/cn';
import { currentJar, fullJars, type Jar, JAR_SIZE, shelfMoods, streakSteps } from '@/lib/jar';
import { useLockScroll } from '@/lib/useLockScroll';
import { useToday } from '@/lib/useToday';
import { getBrowserStore, useApp } from '@/lib/storage/useApp';
import type { AppState } from '@/lib/storage/types';

/** 방 그림(public/village/room-shelves.webp) 원본 크기. 아래 좌표는 모두 이 그림 기준 px */
const ROOM_W = 941;
const ROOM_H = 1672;
const x = (px: number) => `${(px / ROOM_W) * 100}%`;
const y = (px: number) => `${(px / ROOM_H) * 100}%`;
/** 화면에 꼭 보여야 하는 그림 높이 (맨 위 ~ 감정 친구들 발 아래 여유까지) */
const SAFE_H = 1245;

/** 지금 채우는 유리병: 맨 아래 선반 오른쪽 끝에 올린다 (바닥 = 선반 윗면 y 542). 가로:세로 = MoodJar viewBox 136:140 */
const JAR = { left: 650, top: 412, width: 126, height: 130 };

/**
 * 선반 위 구슬 자리 (중심 x, 선반별 중심 y·반지름). 구슬이 선반 윗면(237·387·542)에 얹히도록 cy = 윗면 - r.
 * 선반 길이(위 182~728, 가운데 138~800, 아래 130~797, 아래 오른쪽은 유리병 자리)에 고르게 나눈다. 아래 4개 → 가운데 6개 → 위 4개 = 14일
 */
const MARBLE_R = 30;
const SHELVES = [
  { top: 542, xs: [192, 317, 442, 567] }, // 맨 아래 선반 오른쪽 끝은 유리병 자리
  // 가운데 선반 왼쪽 끝은 오하아사 쪽지(화면 왼쪽 16~72px에 고정) 아래라 비운다: 첫 구슬 왼쪽(210)이 폭 360px 휴대폰(배율 0.38)에서도 쪽지 오른쪽에 닿지 않게
  { top: 387, xs: [240, 342, 444, 546, 648, 750] },
  { top: 237, xs: [250, 387, 523, 660] },
];
// above: 다음 구슬 자리 말풍선을 옆 대신 위에 띄운다. 그림 가운데보다 오른쪽 자리는 오른쪽에 띄우면 화면 밖으로 잘리거나 오른쪽 위 보라 버튼에 닿는다
const SPHERES = SHELVES.flatMap((s) =>
  s.xs.map((cx) => ({ cx, cy: s.top - MARBLE_R, r: MARBLE_R, above: cx > ROOM_W / 2 })),
);

/**
 * 홈 구슬 연출 (기기마다 한 번씩만, '동작 줄이기'를 켜면 없음)
 * - drop: 오늘 마음날씨를 기록하고 홈에 처음 오면 오늘 구슬이 선반에 톡 떨어져 통통 튄다(1.1초). 같은 날 다른 감정으로 다시 하면 또 떨어진다
 * - fill(14번째 날): 선반 14개는 그대로 두고, 빈 유리병에 첫날 구슬부터 하나씩 떨어져 쌓인 뒤 병이 반짝인다 (omok:jar-filled:번호)
 * - vanish(다음 날 처음 왔을 때): 병이 반짝이고 선반 구슬이 차례로 스르르 사라진다. 병 속 14개는 그대로 남고, 다음 구슬 자리(?)가 나온다 (omok:jar-stored:번호)
 */
const DROP_KEY = 'omok:marble-dropped';
const filledKey = (jarNumber: number) => `omok:jar-filled:${jarNumber}`;
const storedKey = (jarNumber: number) => `omok:jar-stored:${jarNumber}`;
/** 병에 구슬이 하나씩 떨어지는 간격과 한 개가 떨어지는 시간 (ms) */
const FILL_STEP = 180;
const FILL_MS = 550;
/** 선반 구슬이 사라지는 간격과 시간 (ms) */
const VANISH_STEP = 45;
const VANISH_MS = 500;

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

const noopSubscribe = () => () => {};

/** 연출을 이미 봤는지: 표시가 없으면 null(아직), 저장소를 못 쓰면 본 것으로 */
const doneFlag = (key: string) => {
  const v = readKey(key);
  return v === undefined ? '1' : v;
};

type Motion = {
  drop: string | null;
  /** 14번째 날 병 채우기: 몇 ms 뒤부터 떨어지기 시작하는지 */
  fill: { jar: Jar; start: number } | null;
  /** 다음 날 선반 구슬 사라지기 */
  vanish: boolean;
  /** 병이 반짝이며 흔들림 */
  glow: boolean;
};

/** today: 자정을 넘기면 새 날로 다시 맞춘다 (다음 날 선반 비우기 등). 서버 렌더·첫 화면은 null이라 아무것도 하지 않는다 */
function useMarbleMotion(today: DayKey | null): Motion {
  const [drop, setDrop] = useState<string | null>(null);
  const [fill, setFill] = useState<Motion['fill']>(null);
  const [vanish, setVanish] = useState(false);
  const [glow, setGlow] = useState(false);
  const [, setDone] = useState(0);
  // 홈을 연 뒤에 기록이 들어와도(카카오 로그인 후 동기화) 새로 다 찬 병의 연출을 다시 맞춘다
  const latestJar = useApp((s) => fullJars(s.moods)[0]?.number);
  useEffect(() => {
    if (today === null) return;
    const { moods } = getBrowserStore().getState();
    const latest = fullJars(moods)[0];
    const lastDay = latest?.entries[JAR_SIZE - 1].day;
    const fillPending = latest && lastDay === today && readKey(filledKey(latest.number)) === null;
    const vanishPending = latest && lastDay! < today && readKey(storedKey(latest.number)) === null;
    const timers: number[] = [];
    // 표시는 끝까지 본 뒤에 남긴다 (개발 모드에서 effect가 두 번 돌아도 연출이 사라지지 않게)
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // 연출 없이 끝난 것으로 (다시 그리게 상태를 한 번 바꾼다)
      if (fillPending) writeKey(filledKey(latest.number), '1');
      if (vanishPending) writeKey(storedKey(latest.number), '1');
      if (fillPending || vanishPending) at(0, () => setDone((n) => n + 1));
      return () => timers.forEach(clearTimeout);
    }

    const todayEntry = moods.find((m) => m.day === today);
    const dropValue = todayEntry ? `${today}:${todayEntry.mood}` : null;
    const savedDrop = readKey(DROP_KEY);
    const dropping = dropValue !== null && savedDrop !== undefined && savedDrop !== dropValue;
    if (dropping) {
      at(0, () => setDrop(today));
      at(1100, () => {
        writeKey(DROP_KEY, dropValue);
        // 다 떨어지면 내린다: 떠났던 홈이 다시 보일 때 애니메이션이 처음부터 다시 돌지 않게 (cacheComponents)
        setDrop(null);
      });
    }

    if (fillPending) {
      // 오늘(14번째) 구슬이 선반에 닿은 뒤 병 채우기 시작
      const start = dropping ? 1200 : 400;
      const end = start + (JAR_SIZE - 1) * FILL_STEP + FILL_MS;
      at(0, () => setFill({ jar: latest, start }));
      at(end, () => setGlow(true));
      at(end + 1100, () => {
        writeKey(filledKey(latest.number), '1');
        setGlow(false);
        setFill(null);
      });
    }

    if (vanishPending) {
      at(300, () => setGlow(true));
      at(700, () => setVanish(true));
      at(700 + (JAR_SIZE - 1) * VANISH_STEP + VANISH_MS + 100, () => {
        writeKey(storedKey(latest.number), '1');
        setVanish(false);
        setGlow(false);
      });
    }
    return () => timers.forEach(clearTimeout);
  }, [latestJar, today]);
  return { drop, fill, vanish, glow };
}

/** 말풍선 첫 줄. 노래 제목·테스트 결과 이름이 들어가는 줄은 [앞말, 이름, 뒷말]로 나눠, 말풍선 폭을 넘으면 이름만 …로 줄인다 */
type BubbleMain = string | [string, string, string];

/**
 * 말풍선: 오목이가 오늘의 다음 할 일을 안내한다 (누르면 그곳으로 이동).
 * 처음 온 사람에겐 대화를 먼저 소개하고, 오늘 할 일(마음날씨 → 노래)을 다 하면 기록을 떠올리는 멘트가 돌아간다
 */
function bubbleLine(state: AppState, today: DayKey): { main: BubbleMain; sub: string; href: string } {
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
  const lines: { main: BubbleMain; sub: string }[] = [{ main: '오늘도 마음 들려줘서 고마워', sub: '더 하고 싶은 얘기 있으면 와' }];
  const latestTest = state.tests[0];
  const test = latestTest && getTest(latestTest.testId);
  const result = test && latestTest && getTestResult(test, latestTest.resultId);
  if (result) lines.push({ main: ['저번에 ‘', result.name, '’ 나왔던 거 기억나?'], sub: '요즘은 어떤지 궁금해' });
  const song = state.songs.find((s) => s.saved) ?? state.songs[0];
  if (song) lines.push({ main: ['「', song.title, '」 오늘도 들었어?'], sub: '나는 가끔 흥얼거려' });
  if (state.profile.birth) lines.push({ main: '오하아사 쪽지 봤어?', sub: '왼쪽 쪽지에 오늘 운세가 들어 있어' });
  const dayNumber = Number(today.replaceAll('-', ''));
  return { ...lines[(dayNumber + state.chat.messages.length) % lines.length], href: '/chat' };
}

/**
 * 홈: 오목이 집 (Figma "온기 · 홈 & 마음 마을"). 방 그림 위에 오늘의 마음날씨 → 선반 → 말풍선과 감정 친구들 → 오하아사 쪽지.
 * 기록한 날마다 구슬이 선반에 하나씩 놓인다. 14번째 날엔 그 14개가 유리병에도 하나씩 쌓이고, 다음 날 선반 구슬이 사라진다.
 * 홈의 유리병은 가장 최근에 다 찬 병(14개)을 다음 병이 찰 때까지 그대로 보여 준다 (useMarbleMotion)
 * 방 그림은 화면 맨 위에서 시작해 화면 폭에 맞추고(좌우를 자르지 않아 기기마다 선반·친구들 배치가 같다), 상단 버튼들은 그림 위에 겹친다.
 * 화면이 길면 남는 아래를 흐린 같은 그림(바닥)이 채우고, 짧으면 감정 친구들 발까지 보이게 그림을 조금 줄인다. 홈은 한 화면에 고정돼 스크롤되지 않는다
 */
export function OmokRoom() {
  const jar = useApp((s) => currentJar(s.moods));
  const shelf = useApp((s) => shelfMoods(s.moods, SPHERES.length));
  const streaks = useApp((s) => streakSteps(s.moods));
  // 오늘: 화면을 켜 둔 채 자정을 넘기거나, 잠갔던 폰을 다음 날 다시 켜도 새 날로 바뀐다 (서버 렌더·첫 화면은 null)
  const today = useToday();
  const recordedToday = useApp((s) => (today === null ? undefined : s.moods.some((m) => m.day === today)));
  const bubble = useApp((s) => (today === null ? undefined : bubbleLine(s, today)));
  const bubbleMain = bubble?.main ?? '오늘은 어떤 마음으로 왔어?';
  const latestFull = useApp((s) => fullJars(s.moods)[0] ?? null);
  const [jarOpen, setJarOpen] = useState(false);
  // 병 팝업을 연 채 다른 화면으로 가도 Next가 홈을 숨긴 채 살려 둔다(cacheComponents): 돌아왔을 때 닫혀 있게
  useLayoutEffect(() => () => setJarOpen(false), []);
  const { drop, fill, vanish, glow } = useMarbleMotion(today);
  // 가장 최근에 다 찬 병의 선반 구슬을 아직 치우지 않았는지 (서버 렌더와 첫 화면은 치운 것으로)
  const stored = useSyncExternalStore(noopSubscribe, () => (latestFull ? doneFlag(storedKey(latestFull.number)) : '1'), () => '1');
  // 14번째 날 병을 아직 채우기 전이면 연출이 시작될 때까지 빈 병으로 둔다 (꽉 찬 병이 잠깐 보였다 비는 깜빡임 방지)
  const filled = useSyncExternalStore(noopSubscribe, () => (latestFull ? doneFlag(filledKey(latestFull.number)) : '1'), () => '1');
  // 14개가 다 찬 날(과 다음 날 치우기 전): 선반에 그 14개를 그대로 둔다
  const held = latestFull && (latestFull.entries[JAR_SIZE - 1].day === today || stored === null) ? latestFull : null;
  const shelfEntries = held ? held.entries : (shelf ?? []);
  // 병 채우기: 첫날 구슬부터 차례로 입구에서 떨어진다 (떨어지기 전엔 안 보여 빈 병에서 시작)
  const jarDrops = fill ? new Map(fill.jar.entries.map((e, i) => [e.day, fill.start + i * FILL_STEP])) : undefined;
  // 오늘 아직 기록 전이면 다음 구슬이 놓일 자리 (선반을 치운 뒤엔 맨 아래 왼쪽부터)
  const nextSlot = recordedToday === false && !held && shelfEntries.length < SPHERES.length ? SPHERES[shelfEntries.length] : null;
  useLockScroll();

  return (
    // 휴대폰 한 화면 높이(h-dvh)에 고정하고 문서 스크롤을 막는다 (-mb-44: 탭 레이아웃의 아래 여백 상쇄)
    <section aria-label="오목이네" className="relative -mb-44 h-dvh overflow-hidden bg-[#d99c67]">
      {/* 상단: 왼쪽 마을 안내(?), 오른쪽 내 기록·내 정보(보라색 버튼, 아래 시트). 처음 온 사람에겐 안내가 한 번 저절로 열린다.
          오늘의 마음날씨는 선반의 다음 구슬 자리(점선 ?)에서 시작한다 */}
      <header className="absolute inset-x-0 top-0 z-20 grid grid-cols-[64px_1fr_64px] items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+10px)]">
        <h1 className="sr-only">오목이네</h1>
        <VillageGuide />
        <span aria-hidden />
        <MeButton className="justify-self-end" />
      </header>

      {/* ? 버튼 아래: 오하아사 쪽지 (누르면 팝업). ? 버튼과 같은 폭, 짧은 화면에서도 가운데 선반(판 왼쪽 끝)에 닿지 않는 높이 */}
      <FortuneNote className="absolute top-[calc(env(safe-area-inset-top)+74px)] left-4 z-20 w-14" />


      {/* 방 그림 뒤: 같은 그림을 흐리게 깔아, 그림이 닿지 않는 아래(긴 화면)와 좌우(짧은 화면)를 바닥·벽이 이어지듯 채운다 */}
      <Image src="/village/room-shelves.webp" alt="" aria-hidden fill sizes="480px" className="scale-110 object-cover object-bottom blur-lg" />

      {/* 방 그림: 화면 폭에 맞춘다(좌우를 자르지 않음). 화면이 짧으면 감정 친구들 발까지 보이게 조금 줄인다 (탭 바 68px 위까지 SAFE_H) */}
      <div
        className="@container absolute top-0 left-1/2 isolate -translate-x-1/2"
        style={{ aspectRatio: `${ROOM_W} / ${ROOM_H}`, width: `min(100%, calc((100dvh - 68px) * ${ROOM_W / SAFE_H}))` }}
      >
        {/* 아래 끝은 흐린 배경으로 스르르 이어지게 */}
        <Image
          src="/village/room-shelves.webp"
          alt=""
          fill
          preload
          sizes="480px"
          className="-z-10 object-cover [mask-image:linear-gradient(to_bottom,#000_94%,transparent)]"
        />

        {/* 기억 선반: 지금 모으는 구슬이 하루 하나씩 선반 위에 놓인다. 선반에 닿는 자리에 옅은 접촉 그림자 */}
        {shelfEntries.map((entry, i) => {
          const { cx, cy, r } = SPHERES[i];
          return (
            <span
              key={`shadow-${entry.day}`}
              aria-hidden
              className={cn(
                'absolute rounded-[50%]',
                entry.day === drop && 'animate-[marble-drop-shadow_1.1s_both]',
                vanish && 'animate-[marble-vanish_both]',
              )}
              style={{
                ...(vanish && { animationDelay: `${i * VANISH_STEP}ms`, animationDuration: `${VANISH_MS}ms` }),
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
                // 다음 날: 첫날 구슬부터 차례로 스르르 사라진다
                vanish && 'animate-[marble-vanish_both]',
              )}
              style={{
                ...(vanish && { animationDelay: `${i * VANISH_STEP}ms`, animationDuration: `${VANISH_MS}ms` }),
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

        {/* 오늘 구슬: 누르면 오늘의 마음날씨 3문항을 다시 해서 구슬을 다시 고른다 (그림 위에 투명한 누르는 자리) */}
        {shelfEntries.map((entry, i) => {
          if (entry.day !== today) return null;
          const { cx, cy, r } = SPHERES[i];
          return (
            <Link
              key={`today-${entry.day}`}
              href="/today"
              aria-label={`오늘 구슬 ${getMood(entry.mood).label}, 다시 고르기`}
              title="오늘 구슬 다시 고르기"
              className="absolute z-[11] rounded-full active:bg-white/20"
              style={{ left: x(cx - r), top: y(cy - r), width: x(r * 2), aspectRatio: '1' }}
            />
          );
        })}

        {/* 다음 구슬 자리: 점선 동그라미 안 ?가 둥실 떠 있고 위에 말풍선. 누르면 오늘의 마음날씨 3문항으로 */}
        {nextSlot && (
          <Link
            href="/today"
            aria-label="오늘의 감정 구슬 만들기"
            className="absolute z-10 transition-transform active:scale-95"
            style={{ left: x(nextSlot.cx - nextSlot.r), top: y(nextSlot.cy - nextSlot.r), width: x(nextSlot.r * 2), aspectRatio: '1' }}
          >
            <span className="absolute inset-0 motion-safe:animate-[omok-bob_2.4s_ease-in-out_infinite]">
              <span className="grid size-full place-items-center rounded-full border-2 border-dashed border-[#fffaf0] bg-[#fffaf0]/25 text-[4.2cqw] leading-none font-bold text-[#fffaf0] [text-shadow:0_1px_3px_rgba(90,52,18,0.45)] shadow-[0_0_12px_rgba(255,244,220,0.7)] motion-safe:animate-[marble-slot-pulse_1.8s_ease-in-out_infinite]">
                ?
              </span>
              {/* 말풍선: 구슬은 선반 왼쪽부터 채워져 오른쪽이 비어 있으니 오른쪽에 둔다. 선반 끝 쪽 자리(above)면 위에(오른쪽 끝을 맞춰 왼쪽으로) */}
              <span
                className={cn(
                  'absolute rounded-full bg-cream px-2.5 py-1 text-[3.1cqw] font-bold whitespace-nowrap text-cocoa-900 shadow-[0_4px_12px_rgba(75,46,32,0.18)]',
                  nextSlot.above ? 'right-0 bottom-[calc(100%+7px)]' : 'top-1/2 left-[calc(100%+8px)] -translate-y-1/2',
                )}
              >
                오늘의 감정 구슬은?
                <span
                  aria-hidden
                  className={cn(
                    'absolute',
                    nextSlot.above
                      ? 'top-full right-[calc(3.19cqw-5px)] border-x-[5px] border-t-[6px] border-x-transparent border-t-cream'
                      : 'top-1/2 right-full -translate-y-1/2 border-y-[5px] border-r-[6px] border-y-transparent border-r-cream',
                  )}
                />
              </span>
            </span>
          </Link>
        )}

        {/* 맨 아래 선반 오른쪽: 유리병. 가장 최근에 다 찬 병(14개)을 보여 주고, 14번째 날엔 빈 병에 하나씩 쌓인다. 누르면 내 마음 병 팝업 */}
        {glow && (
          <span
            aria-hidden
            className="pointer-events-none absolute rounded-full animate-[jar-glow_1.1s_ease-out_both]"
            style={{
              left: x(JAR.left - 40),
              top: y(JAR.top - 40),
              width: x(JAR.width + 80),
              height: y(JAR.height + 80),
              background: 'radial-gradient(closest-side, rgba(255,243,210,0.95), rgba(255,236,190,0))',
            }}
          />
        )}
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
              glow && 'animate-[jar-wiggle_0.6s_ease-in-out_0.2s]',
            )}
          >
            <MoodJar
              entries={!fill && filled === null && latestFull?.entries[JAR_SIZE - 1].day === today ? [] : (latestFull?.entries ?? [])}
              dropDelays={jarDrops}
              className="size-full [filter:drop-shadow(0_4px_6px_rgba(80,55,20,0.14))]"
            />
          </span>
        </button>
        {/* 병 이름표: 유리병 바로 아래 선반 앞면(판 542~565)에 붙인다. 아래 말풍선(y 610)과 겹치지 않게 */}
        {jar && (
          <p
            className="absolute -translate-x-1/2 rounded-lg bg-cream/90 px-2 py-0.5 text-center text-[11px] whitespace-nowrap text-cocoa-900 shadow-[0_4px_12px_rgba(75,46,32,0.10)]"
            style={{ left: x(JAR.left + JAR.width / 2), top: y(548) }}
          >
            {held ? `${held.number}번째 병 완성!` : `${jar.number}번째 병 · ${jar.entries.length}/${JAR_SIZE}`}
          </p>
        )}

        {/* 감정 친구들 (러그 위) + 말풍선 (친구들 머리 위, 겹치지 않게).
            말풍선은 병 이름표(높이 약 21px) 아래에서 시작한다: 그림이 가장 작게 보이는 폭 360px 휴대폰(배율 0.38)에서도 3px 넘게 띄운다.
            친구들은 말풍선 꼬리와 같은 간격을 두도록 말풍선과 같이 움직인다 (말풍선 + 194) */}
        <Link href="/chat" aria-label="감정 친구들과 대화하기" className="absolute left-[17.5%] w-[65%]" style={{ top: y(804) }}>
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
          aria-label={bubble ? [bubble.main].flat().join('') : '오목이와 대화하기'}
          className="absolute left-[8%] w-max max-w-[72%] transition-transform active:scale-[0.98]"
          style={{ top: y(610) }}
        >
          <span className="block rounded-[26px] bg-cream/95 px-[4cqw] py-[2.4cqw] text-center whitespace-nowrap shadow-[0_8px_22px_rgba(75,46,32,0.14)]">
            {/* 한 줄 그대로 두고, 이름(노래 제목 등)이 길어 말풍선 폭을 넘으면 이름만 …로 줄인다 (앞뒤 말은 그대로) */}
            <span className="flex justify-center text-[clamp(12px,4.1cqw,16px)] font-bold text-cocoa-900">
              {typeof bubbleMain === 'string' ? (
                bubbleMain
              ) : (
                <>
                  {bubbleMain[0]}
                  <span className="truncate">{bubbleMain[1]}</span>
                  {bubbleMain[2]}
                </>
              )}
            </span>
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
