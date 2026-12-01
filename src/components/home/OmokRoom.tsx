'use client';

import Image from 'next/image';
import Link from 'next/link';
import { type CSSProperties, Fragment, useEffect, useState } from 'react';
import { UserIcon } from '@phosphor-icons/react';
import { getMood } from '@/data/moods';
import { getTest, getTestResult } from '@/data/tests';
import { FortuneNote } from '@/components/home/FortuneNote';
import { DailyMoodQuiz } from '@/components/jar/DailyMoodQuiz';
import { HookDialog } from '@/components/keyring/HookDialog';
import { keyringFilter } from '@/components/keyring/keyringStyle';
import { VillageGuide } from '@/components/layout/VillageGuide';
import { ProfileDialog } from '@/components/me/ProfileDialog';
import { MusicButton, ROUND } from '@/components/ui/RoundButton';
import { todayKey } from '@/lib/date';
import { cn } from '@/lib/cn';
import { type KeyHook, streakSteps, wallHooks } from '@/lib/keyrings';
import { useLockScroll } from '@/lib/useLockScroll';
import { getBrowserStore, useApp } from '@/lib/storage/useApp';
import type { AppState } from '@/lib/storage/types';

/** 방 그림(public/village/room-hooks.webp) 원본 크기. 아래 좌표는 모두 이 그림 기준 px */
const ROOM_W = 941;
const ROOM_H = 1671;
const x = (px: number) => `${(px / ROOM_W) * 100}%`;
const y = (px: number) => `${(px / ROOM_H) * 100}%`;

/** 벽 후크 3개: 키링 고리가 걸리는 자리 (나무 후크 막대의 아래 끝) */
const HOOKS = [
  { x: 302, y: 377 },
  { x: 470, y: 377 },
  { x: 637, y: 377 },
];
/** 벽에 걸린 키링 폭. 키링 그림은 330×608이고 맨 위 4px 아래가 고리 꼭대기 */
const KEYRING_W = 90;
const KEYRING_H = (KEYRING_W * 608) / 330;
const RING_TOP = (KEYRING_W * 4) / 330;
/** 한 후크에 걸린 키링 수별 기울기 (CSS rotate, 왼쪽 키링부터). 고리를 축으로 부채꼴로 벌어진다 */
const FAN: Record<number, number[]> = { 1: [0], 2: [7, -7], 3: [12, 0, -12], 4: [16, 6, -6, -16], 5: [20, 10, 0, -10, -20] };

/**
 * 홈 키링 연출 (기기마다 한 번씩만, '동작 줄이기'를 켜면 없음): 오늘 마음날씨를 기록하고 홈에 처음 오면
 * 오늘 키링이 위에서 내려와 후크에 걸리고, 고리를 축으로 흔들리다 멈춘다(1.4초). 같은 날 다른 감정으로 다시 하면 또 걸린다
 */
const HANG_MS = 1400;
const HUNG_KEY = 'omok:keyring-hung';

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

/** 지금 걸리는 연출을 할 오늘 키링의 날짜 (없으면 null) */
function useKeyringHang(): string | null {
  const [hanging, setHanging] = useState<string | null>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const today = todayKey();
    const entry = getBrowserStore()
      .getState()
      .moods.find((m) => m.day === today);
    if (!entry) return;
    const value = `${today}:${entry.mood}`;
    const saved = readKey(HUNG_KEY);
    if (saved === undefined || saved === value) return;
    // 표시는 끝까지 본 뒤에 남긴다 (개발 모드에서 effect가 두 번 돌아도 연출이 사라지지 않게)
    const timers = [window.setTimeout(() => setHanging(today), 0), window.setTimeout(() => writeKey(HUNG_KEY, value), HANG_MS)];
    return () => timers.forEach(clearTimeout);
  }, []);
  return hanging;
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
 * 홈: 오목이 집 (Figma "온기 · 홈 & 마음 마을"). 방 그림 위에 오늘의 마음날씨 → 벽 후크와 키링 → 말풍선과 감정 친구들 → 오하아사 쪽지.
 * 기록한 날마다 키링이 하나씩 벽 후크에 걸린다 (후크 하나에 5개, 왼쪽 후크부터). 후크를 누르면 크게 보고 공유한다 (HookDialog)
 * 방 그림이 화면 맨 위부터 탭 바까지 꽉 채우고, 상단 버튼들은 그림 위에 겹친다. 홈은 한 화면에 고정돼 스크롤되지 않는다
 * (화면이 길면 그림 좌우가, 짧으면 바닥 쪽이 조금 잘린다)
 */
export function OmokRoom() {
  const wall = useApp((s) => wallHooks(s.moods));
  const streaks = useApp((s) => streakSteps(s.moods));
  const bubble = useApp(bubbleLine);
  const [openHook, setOpenHook] = useState<KeyHook | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const hanging = useKeyringHang();
  useLockScroll();

  return (
    // 휴대폰 한 화면 높이(h-dvh)에 고정하고 문서 스크롤을 막는다 (-mb-44: 탭 레이아웃의 아래 여백 상쇄)
    <section aria-label="오목이네" className="relative -mb-44 h-dvh overflow-hidden bg-[#d99c67]">
      {/* 상단: 왼쪽 마을 안내(?), 가운데 오늘의 마음날씨, 오른쪽 내 기록(음표). 처음 온 사람에겐 안내가 한 번 저절로 열린다 */}
      <header className="absolute inset-x-0 top-0 z-20 grid grid-cols-[64px_1fr_64px] items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+10px)]">
        <h1 className="sr-only">오목이네</h1>
        <VillageGuide />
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
        <Image src="/village/room-hooks.webp" alt="" fill preload sizes="480px" className="-z-10 object-cover" />

        {/* 벽 후크 3개: 기록한 날마다 키링이 하나씩 걸린다. 누르면 후크 팝업(크게 보기·공유) */}
        {wall?.map((hook, h) => {
          const { x: hx, y: hy } = HOOKS[h];
          const fan = FAN[hook.entries.length] ?? [];
          const labels = hook.entries.map((e) => getMood(e.mood).label).join(', ');
          return (
            <Fragment key={hook.number}>
              {hook.entries.map((entry, i) => (
                <Image
                  key={entry.day}
                  src={getMood(entry.mood).keyring}
                  alt=""
                  aria-hidden
                  width={330}
                  height={608}
                  sizes="40px"
                  draggable={false}
                  className={cn(
                    'pointer-events-none absolute h-auto origin-top select-none',
                    // 오늘 키링: 위에서 내려와 걸리고 흔들리다 멈춘다 (--fan: 제자리 기울기)
                    entry.day === hanging && 'animate-[keyring-hang_1.4s_ease-out_both]',
                  )}
                  style={
                    {
                      left: x(hx - KEYRING_W / 2),
                      top: y(hy - RING_TOP),
                      width: x(KEYRING_W),
                      rotate: `${fan[i]}deg`,
                      '--fan': `${fan[i]}deg`,
                      // 같은 감정이 연속될수록 색이 짙어진다. 빛이 창(오른쪽)에서 오니 그림자는 왼쪽 아래
                      filter: `${keyringFilter(streaks?.get(entry.day) ?? 0)} drop-shadow(-1px 2px 1.5px rgba(90, 52, 18, 0.3))`,
                    } as CSSProperties
                  }
                />
              ))}
              <button
                type="button"
                aria-label={hook.entries.length > 0 ? `${hook.number}번째 후크: 키링 ${hook.entries.length}개 (${labels})` : `${hook.number}번째 후크: 비어 있음`}
                onClick={() => setOpenHook(hook)}
                className="absolute rounded-2xl transition-colors active:bg-white/15"
                style={{ left: x(hx - 80), top: y(hy - 40), width: x(160), height: y(KEYRING_H + 70) }}
              />
            </Fragment>
          );
        })}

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

      {openHook && <HookDialog hook={openHook} onClose={() => setOpenHook(null)} />}
    </section>
  );
}
