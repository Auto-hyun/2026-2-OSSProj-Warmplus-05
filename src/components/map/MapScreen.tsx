'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { MeButton } from '@/components/me/MeButton';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { TOUR_KEYS } from '@/lib/onboarding';
import { useLockScroll } from '@/lib/useLockScroll';
import { type TourStep } from '@/components/layout/SpotlightTour';
import { VillageGuide } from '@/components/layout/VillageGuide';
import { MapSky } from './MapSky';
import { ENTER_HOME_EVENT, justArrivedInVillage, MAP_BOTTOM, MAP_BOX_STYLE, MAP_FRAME_WIDTH, MAP_H, MAP_W, pct, PLACES, placeStyle, SKY } from './village';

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
  { target: 'nav[aria-label="마음 마을 장소"] a[href="/"]', title: '오목이네', desc: '오목이가 사는 집이에요. 누르면 홈으로 돌아가요.' },
  { target: 'a[href="/create"]', title: '음악 공방', desc: '내 마음과 테스트 결과로 노래를 만들어요.' },
  { target: 'a[href="/community"]', title: '이야기 광장', desc: '만든 노래와 함께 이야기를 나눠요.' },
  { target: 'a[href="/top10"]', title: 'Music Top 10', desc: '좋아요를 많이 받은 노래를 들어요.' },
  { target: 'button[aria-label="내 기록과 내 정보"]', title: '내 기록 · 내 정보', desc: '만든 노래와 테스트 결과를 보고, 이름을 바꿀 수 있어요.' },
];

/** 음악 공방 음표: 나오는 자리(공방 그림 기준 %), 흘러가는 거리(옆 drift, 위 rise), 색, 시작 시각. 하나씩 번갈아 나와 살짝씩 흘러나온다 */
const WORKSHOP_NOTES = [
  { char: '♪', left: '80%', top: '52%', drift: '18px', rise: '-52px', color: '#ec6f98', delay: '0s' },
  { char: '♫', left: '48%', top: '4%', drift: '-14px', rise: '-44px', color: '#9466dd', delay: '1.2s' },
  { char: '♬', left: '68%', top: '36%', drift: '8px', rise: '-62px', color: '#eda01e', delay: '2.4s' },
];

function WorkshopNotes() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {WORKSHOP_NOTES.map((n) => (
        <span
          key={n.char}
          // 흰 테두리를 둘러 풀밭·지붕 위에서도 또렷하게 보인다
          className="absolute text-[20px] leading-none font-bold opacity-0 [text-shadow:1.5px_0_#fff,-1.5px_0_#fff,0_1.5px_#fff,0_-1.5px_#fff,1px_1px_#fff,-1px_-1px_#fff,1px_-1px_#fff,-1px_1px_#fff,0_2px_4px_rgba(75,46,32,0.35)] motion-safe:animate-[village-note_3.6s_ease-in-out_infinite]"
          style={{ left: n.left, top: n.top, color: n.color, animationDelay: n.delay, ['--drift' as string]: n.drift, ['--rise' as string]: n.rise }}
        >
          {n.char}
        </span>
      ))}
    </span>
  );
}

/** 숨은 관리자 입구: 왼쪽 위 나무 아래 큰 돌(지도 배경 village-map-v5 기준 px). 보이지도 않고 안내하지도 않는다 */
const STONE = { x: 60, y: 180, w: 105, h: 112 };
/** 이 간격(ms) 안에 이어서 세 번 눌러야 한다 (천천히 누르면 처음부터 다시 센다) */
const STONE_TAP_GAP = 600;

function HiddenStone() {
  const router = useRouter();
  const taps = useRef({ count: 0, at: 0 });

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      data-hidden-stone
      onClick={() => {
        const now = Date.now();
        const t = taps.current;
        t.count = now - t.at < STONE_TAP_GAP ? t.count + 1 : 1;
        t.at = now;
        if (t.count < 3) return;
        t.count = 0;
        router.push('/admin');
      }}
      className="absolute cursor-default touch-manipulation [-webkit-tap-highlight-color:transparent]"
      style={{ left: pct(STONE.x, MAP_W), top: pct(STONE.y, MAP_H), width: pct(STONE.w, MAP_W), height: pct(STONE.h, MAP_H) }}
    />
  );
}

/** 마음 마을: 마을 그림 위 장소를 누르면 각 기능으로 들어간다. 그림은 public/village에서 교체 가능 */
export function MapScreen() {
  // 홈에서 문을 지나 막 도착했으면: 제목이 부드럽게 나오고 건물이 차례로 살짝 통통 (전환 마지막 장면과 구도가 같아 이음새가 없다).
  // Next는 떠난 지도를 지우지 않고 숨겨 두었다가 다시 보여 주므로(cacheComponents), 처음 그릴 때 한 번만 보면 장소에서 돌아올 때마다
  // 효과가 다시 돌거나 문으로 다시 들어와도 빠진다. 보일 때마다 도착했는지 보고 숨을 때 지운다 (첫 그림 전에 정해 깜빡임이 없다)
  const sectionRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const section = sectionRef.current!;
    section.toggleAttribute('data-arrived', justArrivedInVillage());
    return () => section.removeAttribute('data-arrived');
  }, []);
  useLockScroll();

  return (
    // 휴대폰 한 화면에 고정: 스크롤되지 않는다. 지도는 아래 여백(MAP_BOTTOM) 위에 붙고, 남는 위쪽은 하늘색으로 이어진다.
    // 틀 폭을 지도 폭(MAP_FRAME_WIDTH)에 맞춰, PC처럼 짧은 창에서 지도가 작아져도 양옆에 하늘색 띠가 남지 않는다
    // 지도 위로 남는 자리(아주 키 큰 휴대폰)는 지도 그림 맨 위와 같은 하늘색(SKY)이라 띠로 보이지 않고, iOS 상태 표시줄 색과도 이어진다
    <section ref={sectionRef} aria-label="마음 마을" className="group relative mx-auto -mb-44 h-dvh overflow-hidden" style={{ background: SKY, width: MAP_FRAME_WIDTH }}>
      {/* 휴대폰 맨 위(상태 표시줄 자리)를 하늘색으로 칠하게 한다. iOS Safari 26은 화면 위 가장자리 가운데에 있는 고정(fixed) 요소의 바탕색으로
          상태 표시줄 자리와 그 아래 흐린 띠를 칠하고, 그런 요소가 없으면 페이지 바탕색(크림)으로 칠해 하늘 위쪽이 뿌옇게 보인다.
          Safari 세로 화면은 상태 표시줄 여백이 0이고 10px 이하로 얇은 요소는 읽지 않으므로, 여백과 상관없이 제목 위 12px까지 덮는다.
          제목·내 기록 버튼보다 아래(z-10)에 깔고, 제목 줄은 이 띠 아래에서 시작해 위 가장자리 가운데에는 이 띠만 있다.
          칠하기만 하고 터치는 받지 않는다 (짧은 화면에서 띠 밑에 깔린 오목이네 지붕도 눌리게) */}
      <span
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-10 mx-auto max-w-[480px]"
        style={{ background: SKY, width: MAP_FRAME_WIDTH, height: 'calc(env(safe-area-inset-top) + 12px)' }}
      />
      {/* 위 띠가 지도 그림(구름·나뭇잎)을 가로로 뚝 자른 것처럼 보이지 않게, 띠 아래에서 하늘색이 그림 속으로 서서히 흐려진다 */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-10 h-16"
        style={{ background: `linear-gradient(${SKY}, ${SKY}00)` }}
      />
      {/* 제목은 누르는 곳이 아니라 터치가 아래 지도로 지나간다 (짧은 화면에서 제목 밑에 깔린 오목이네도 눌리게). 내 기록 · 내 정보 버튼만 받는다 */}
      <header
        className={cn(
          'pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-20 flex items-start px-3',
          'group-data-[arrived]:motion-safe:animate-[village-arrive_0.5s_ease-out_both]',
        )}
      >
        {/* 홈과 같은 왼쪽 위 ? 버튼: 처음 온 사람에겐 장소 안내가 한 번 저절로 열리고, 누르면 다시 볼 수 있다 */}
        <VillageGuide steps={MAP_STEPS} storageKey={TOUR_KEYS.map} finishLabel="둘러보기" className="pointer-events-auto -mt-1 shrink-0" />
        {/* 그림 위 글씨가 잘 보이게: 글씨를 두루마리(public/village/title-scroll.webp, 304px) 위에 얹는다. 양옆 버튼(? 56px, 내 기록 64px)과 사이 여백을 뺀
            자리의 가운데에 두고, 모자라면(짧은 화면에서 지도 틀이 좁아질 때) 글씨와 함께 작아진다 */}
        <div
          className="@container relative isolate mx-auto flex aspect-[720/190] flex-col items-center justify-center text-center"
          style={{ width: 'min(304px, 100% - 136px)' }}
        >
          <Image
            src="/village/title-scroll.webp"
            alt=""
            width={720}
            height={190}
            loading="eager"
            sizes="304px"
            draggable={false}
            className="no-save absolute inset-0 -z-10 size-full"
          />
          <h1 className="text-[min(23px,7.57cqw)] leading-[1.1] font-bold text-cocoa-900">마음 마을</h1>
          <p className="mt-0.5 text-[clamp(10px,3.95cqw,12px)] leading-tight whitespace-nowrap text-cocoa-900/90">마음이 가는 곳으로, 천천히 걸어봐요</p>
        </div>
        {/* 홈과 같은 보라색 버튼: 누르면 내 기록 · 내 정보 아래 시트가 올라온다 (시트는 body에 떠서 헤더 움직임과 상관없다) */}
        <MeButton className="pointer-events-auto -mt-2 shrink-0" />
      </header>

      {/* 지도: 아래 여백 위에 붙여 폭에 맞추되, 화면이 짧으면 위 하늘을 잘라 내고 그래도 모자라면 작아진다 (MAP_BOX_STYLE) */}
      <nav aria-label="마음 마을 장소" className="absolute left-1/2 isolate -translate-x-1/2" style={MAP_BOX_STYLE}>
        <Image src="/village/village-map-v5.webp" alt="" fill preload sizes="480px" draggable={false} className="no-save -z-10 object-cover" />
        {/* 그림 위로 이어지는 하늘: 지도를 내려서 생긴 위쪽 빈틈과 상태 표시줄 띠가 단색 줄로 보이지 않게 한다 */}
        <MapSky />
        {/* 지도 아래 여백: 그림 아랫부분을 거울처럼 뒤집어 이어 붙여 바닥(개울·풀)이 끊기지 않게 한다 (전환 화면에도 같은 것이 있다) */}
        <span aria-hidden className="absolute inset-x-0 top-full -z-10 overflow-hidden" style={{ height: MAP_BOTTOM }}>
          <span className="absolute top-0 left-0 w-full -scale-y-100" style={{ aspectRatio: MAP_BOX_STYLE.aspectRatio }}>
            {/* 첫 화면에 보이고 위 지도 그림과 같은 주소라 lazy면 Next가 지도 그림을 LCP 경고로 잘못 본다 */}
            <Image src="/village/village-map-v5.webp" alt="" fill loading="eager" sizes="480px" draggable={false} className="no-save object-cover" />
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
                    'no-save h-auto w-full origin-[50%_90%] [filter:drop-shadow(0_8px_10px_rgba(80,55,20,0.22))]',
                    'group-data-[arrived]:motion-safe:animate-[place-bob_0.55s_cubic-bezier(.3,.6,.4,1)_both]',
                  )}
                  style={{ animationDelay: `${0.05 + i * 0.08}s` }}
                />
                {/* 우리 서비스의 중심인 음악 공방: 음표가 살짝씩 흘러나온다 */}
                {p.src === 'workshop-v2' && <WorkshopNotes />}
                {/* 이름표(나무 간판): 그림 아래쪽 가운데에 살짝 겹친다 */}
                <span
                  className={cn(
                    'absolute top-[calc(86%+14px)] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1',
                    'group-data-[arrived]:motion-safe:animate-[omok-fade_0.4s_ease-out_both]',
                  )}
                  style={{ animationDelay: `${0.15 + i * 0.08}s` }}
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
        <HiddenStone />
      </nav>

    </section>
  );
}
