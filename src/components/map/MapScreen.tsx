'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { UserIcon } from '@phosphor-icons/react';
import { ProfileDialog } from '@/components/me/ProfileDialog';
import { ROUND } from '@/components/ui/RoundButton';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { useLockScroll } from '@/lib/useLockScroll';
import { SpotlightTour, type TourStep } from '@/components/layout/SpotlightTour';
import { ENTER_HOME_EVENT, justArrivedInVillage, MAP_BOTTOM, MAP_BOX_STYLE, MAP_WIDTH, PLACES, placeStyle, SKY } from './village';

/**
 * 이름표 그림(public/village/name-sign.webp, 480×161)을 9분할로 늘린다. 원본 기준 위 44px(고리 포함)·아래 28px·양옆 90px는 그대로 두고
 * 가운데만 늘려서, 이름이 길어도 고리와 물결 모서리가 일그러지지 않는다. 크기는 원본의 약 0.186배 (높이 약 29px)
 */
const SIGN_STYLE: CSSProperties = {
  borderStyle: 'solid',
  borderWidth: '8.2px 16.8px 5.2px',
  borderImage: 'url(/village/name-sign.webp) 44 90 28 90 fill / 8.2px 16.8px 5.2px 16.8px stretch',
};

/** 지도 안내 순서: 처음 지도에 오면 장소마다 밝게 비추며 하나씩 알려 준다 */
const MAP_STEPS: TourStep[] = [
  { target: 'a[href="/tests"]', title: '마음 탐색 숲', desc: '재미있는 테스트로 내 마음을 알아봐요.' },
  { target: 'a[href="/create"]', title: '음악 공방', desc: '내 마음과 테스트 결과로 노래를 만들어요.' },
  { target: 'a[href="/community"]', title: '이야기 광장', desc: '만든 노래와 함께 이야기를 나눠요.' },
  { target: 'button[aria-label="내 정보 보기"]', title: '내 정보', desc: '이름을 바꾸고 카카오로 로그인할 수 있어요.' },
];

/** 지도 위로 남는 하늘: 하늘색 위에 그림 속 구름처럼 흰빛·살구빛을 옅게 (맨 위 상태 표시줄 자리는 하늘색 그대로라 iOS 상태 표시줄 색과 이어진다) */
const SKY_FILL = [
  'radial-gradient(55% 22% at 22% 9%, rgba(255,255,255,0.6), rgba(255,255,255,0) 70%)',
  'radial-gradient(48% 18% at 80% 6%, rgba(255,236,226,0.55), rgba(255,236,226,0) 70%)',
  'radial-gradient(40% 14% at 55% 15%, rgba(255,255,255,0.4), rgba(255,255,255,0) 70%)',
  SKY,
].join(', ');

/** 마음 마을: 마을 그림 위 장소를 누르면 각 기능으로 들어간다. 그림은 public/village에서 교체 가능 */
export function MapScreen() {
  // 오른쪽 위 내 정보 토글: 이름(프로필)과 카카오 계정을 여기서 본다
  const [profileOpen, setProfileOpen] = useState(false);
  // 홈에서 문을 지나 막 도착했으면: 제목이 부드럽게 나오고 건물이 차례로 살짝 통통 (전환 마지막 장면과 구도가 같아 이음새가 없다)
  const [arrived] = useState(justArrivedInVillage);
  useLockScroll();

  return (
    // 휴대폰 한 화면에 고정: 스크롤되지 않는다. 지도는 아래 여백(MAP_BOTTOM) 위에 붙고, 남는 위쪽은 하늘색으로 이어진다.
    // 틀 폭을 지도 폭(MAP_WIDTH)에 맞춰, PC처럼 짧은 창에서 지도가 작아져도 양옆에 하늘색 띠가 남지 않는다
    // 지도 위로 남는 하늘(키 큰 휴대폰)은 단색이면 비어 보여서, 그림 속 하늘처럼 옅은 구름빛을 깐다 (지도 그림이 그 아래를 덮는다)
    <section aria-label="마음 마을" className="relative mx-auto -mb-44 h-dvh overflow-hidden" style={{ background: SKY_FILL, width: MAP_WIDTH }}>
      {/* 휴대폰 맨 위(상태 표시줄 자리)를 하늘색으로 채운다. iOS Safari 26은 위 가장자리에 고정된 요소의 색을 상태 표시줄 자리까지 늘려 칠하고,
          그런 요소가 없으면 페이지 바탕색(크림)으로 흐리게 덮어 하늘 위쪽이 뿌옇게 보인다. 경계에서 색을 읽어도 잡히게 제목 위 여백(12px)까지 덮고,
          상태 표시줄 여백이 없는 화면(안드로이드·PC)에서는 높이 0이라 아무것도 덮지 않는다 */}
      <span
        aria-hidden
        className="fixed inset-x-0 top-0 z-30 mx-auto max-w-[480px]"
        style={{ background: SKY, width: MAP_WIDTH, height: 'calc(env(safe-area-inset-top) + min(env(safe-area-inset-top), 12px))' }}
      />
      {/* 제목은 누르는 곳이 아니라 터치가 아래 지도로 지나간다 (짧은 화면에서 제목 밑에 깔린 오목이네도 눌리게). 내 정보 버튼만 받는다 */}
      <header
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 z-20 grid grid-cols-[48px_1fr_48px] items-start px-3 pt-[calc(env(safe-area-inset-top)+12px)]',
          arrived && 'motion-safe:animate-[village-arrive_0.5s_ease-out_both]',
        )}
      >
        <span aria-hidden />
        {/* 그림 위 글씨가 잘 보이게: 글씨 뒤에 반투명 크림빛을 둥글게 깔고, 글씨 테두리에 옅은 빛 */}
        <div className="relative isolate text-center [text-shadow:0_1px_2px_rgba(255,249,239,0.95),0_0_10px_rgba(255,249,239,0.9)]">
          <span
            aria-hidden
            className="absolute -inset-x-5 -inset-y-2 -z-10 rounded-[999px] bg-[radial-gradient(closest-side,rgba(255,249,239,0.85),rgba(255,249,239,0.55)_60%,rgba(255,249,239,0))]"
          />
          <h1 className="text-[28px] leading-tight font-bold text-cocoa-900">마음 마을</h1>
          <p className="mt-0.5 text-[14px] whitespace-nowrap text-cocoa-900">마음이 가는 곳으로, 천천히 걸어봐요</p>
        </div>
        <button
          type="button"
          aria-label="내 정보 보기"
          onClick={() => setProfileOpen(true)}
          className={cn(ROUND, 'pointer-events-auto justify-self-end')}
        >
          <UserIcon size={24} aria-hidden />
        </button>
      </header>

      {/* 내 정보 팝업: 헤더(도착 효과로 움직임) 밖에 두어 화면 전체에 뜬다 */}
      {profileOpen && <ProfileDialog onClose={() => setProfileOpen(false)} />}

      {/* 지도: 아래 여백 위에 붙여 폭에 맞추되, 화면이 짧으면 위 하늘을 잘라 내고 그래도 모자라면 작아진다 (MAP_BOX_STYLE) */}
      <nav aria-label="마음 마을 장소" className="absolute left-1/2 isolate -translate-x-1/2" style={MAP_BOX_STYLE}>
        <Image src="/village/village-map.webp" alt="" fill preload sizes="480px" className="-z-10 object-cover" />
        {/* 그림 위 끝을 하늘색으로 부드럽게 이어 붙인다 */}
        <span aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[8%]" style={{ background: `linear-gradient(${SKY}, transparent)` }} />
        {/* 지도 아래 여백: 그림 아랫부분을 거울처럼 뒤집어 이어 붙여 바닥(개울·풀)이 끊기지 않게 한다 (전환 화면에도 같은 것이 있다) */}
        <span aria-hidden className="absolute inset-x-0 top-full -z-10 overflow-hidden" style={{ height: MAP_BOTTOM }}>
          <span className="absolute top-0 left-0 w-full -scale-y-100" style={{ aspectRatio: MAP_BOX_STYLE.aspectRatio }}>
            {/* 첫 화면에 보이고 위 지도 그림과 같은 주소라 lazy면 Next가 지도 그림을 LCP 경고로 잘못 본다 */}
            <Image src="/village/village-map.webp" alt="" fill loading="eager" sizes="480px" className="object-cover" />
          </span>
        </span>

        <ul>
          {PLACES.map((p, i) => {
            const content: ReactNode = (
              <>
                <Image
                  src={`/village/${p.src}.webp`}
                  alt=""
                  width={p.size[0]}
                  height={p.size[1]}
                  sizes="200px"
                  draggable={false}
                  className={cn(
                    'h-auto w-full origin-[50%_90%] select-none [filter:drop-shadow(0_8px_10px_rgba(80,55,20,0.22))]',
                    arrived && 'motion-safe:animate-[place-bob_0.55s_cubic-bezier(.3,.6,.4,1)_both]',
                  )}
                  style={arrived ? { animationDelay: `${0.05 + i * 0.08}s` } : undefined}
                />
                {/* 이름표(나무 간판): 그림 아래쪽 가운데에 살짝 겹친다 */}
                <span
                  className={cn(
                    'absolute top-[calc(86%+14px)] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1',
                    arrived && 'motion-safe:animate-[omok-fade_0.4s_ease-out_both]',
                  )}
                  style={arrived ? { animationDelay: `${0.15 + i * 0.08}s` } : undefined}
                >
                  {/* 나무 간판 그림: 글자 수에 맞춰 가운데만 늘어나고, 고리 달린 양 끝은 그대로 */}
                  <span
                    className="block text-[13px] leading-[1.2] font-bold whitespace-nowrap text-[#5a3a1c] [filter:drop-shadow(0_3px_4px_rgba(75,46,32,0.25))]"
                    style={SIGN_STYLE}
                  >
                    {p.name}
                  </span>
                  {!p.href && <span className="rounded-full bg-peach-200 px-2 py-0.5 text-xs text-cocoa-900">준비 중</span>}
                </span>
              </>
            );
            const className = 'absolute block transition-transform active:scale-95';
            const style = placeStyle(p);

            return (
              <li key={p.name}>
                {p.href ? (
                  <Link
                    href={p.href}
                    aria-label={p.name}
                    className={className}
                    style={style}
                    onClick={(e) => {
                      // 오목이 집은 문을 열고 걸어 들어가는 전환으로 (하단 바가 띄운다)
                      if (p.href !== '/') return;
                      e.preventDefault();
                      window.dispatchEvent(new Event(ENTER_HOME_EVENT));
                    }}
                  >
                    {content}
                  </Link>
                ) : (
                  <button type="button" aria-label={`${p.name} (준비 중)`} className={className} style={style} onClick={() => toast('준비 중이에요')}>
                    {content}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* 처음 지도에 오면 장소 안내 (한 번) */}
      <SpotlightTour steps={MAP_STEPS} storageKey="tour-map-v1" finishLabel="둘러보기" />
    </section>
  );
}
