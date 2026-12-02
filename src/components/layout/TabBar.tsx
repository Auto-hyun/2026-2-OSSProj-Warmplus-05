'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type MouseEvent } from 'react';
import { ENTER_HOME_EVENT, markVillageArrival } from '@/components/map/village';
import { VillageTransition, type DoorDirection } from '@/components/map/VillageTransition';
import { ArtIcon } from '@/components/ui/RoundButton';
import { cn } from '@/lib/cn';

/** 지도 안 장소들: 왼쪽 위 뒤로 가기가 지도로 이어지니 바를 숨긴다 */
const MAP_PLACES = ['/create', '/community', '/tests', '/top10', '/post-office'];

/** 하단 바를 숨기는 화면: 지도와 지도 속 장소. 재생 구슬도 이걸 보고 자리를 잡는다 */
export function hidesTabBar(pathname: string): boolean {
  return pathname === '/map' || MAP_PLACES.includes(pathname);
}

/** 진행 중인 문 전환: 방향과, 도착 화면이 열려 걷히는 중인지 */
type Run = { direction: DoorDirection; leaving: boolean } | null;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 화면 맨 아래에 붙은 크림색 하단 바 (위쪽 모서리만 둥글게). 지도와 지도 속 장소에서는 숨긴다.
 * 오목이 집 ↔ 마음 마을 문 전환(VillageTransition)도 여기서 띄운다: 홈의 지도 버튼은 '집 → 지도',
 * 지도의 오목이 집(ENTER_HOME_EVENT)은 '지도 → 집'. 탭 레이아웃에 붙어 있어 화면이 바뀌어도 전환이 끊기지 않고,
 * 도착 화면이 그려질 때까지 마지막 장면 그대로 남아 있다가 걷힌다
 */
export function TabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const [run, setRun] = useState<Run>(null);

  // 지도에서 오목이 집을 누르면 '지도 → 집'
  useEffect(() => {
    const enterHome = () => {
      if (reducedMotion()) {
        router.push('/');
        return;
      }
      router.prefetch('/');
      setRun((r) => r ?? { direction: 'enter', leaving: false });
    };
    window.addEventListener(ENTER_HOME_EVENT, enterHome);
    return () => window.removeEventListener(ENTER_HOME_EVENT, enterHome);
  }, [router]);

  // 도착 화면이 그려진 뒤(두 프레임 뒤) 전환 화면을 걷는다. 홈은 0.3초에 걸쳐 걷혀 홈 버튼·말풍선이 부드럽게 드러난다
  useEffect(() => {
    if (!run || run.leaving) return;
    const target = run.direction === 'exit' ? '/map' : '/';
    if (pathname !== target) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setRun(run.direction === 'exit' ? null : { ...run, leaving: true }));
    });
    return () => cancelAnimationFrame(frame);
  }, [run, pathname]);

  useEffect(() => {
    if (!run?.leaving) return;
    const timer = setTimeout(() => setRun(null), 300);
    return () => clearTimeout(timer);
  }, [run]);

  function goToMap(e: MouseEvent) {
    // 지도로 가는 문 전환이 도는 중에 한 번 더 누르면 링크로 바로 가 버려 전환이 중간에 끊긴다: 전환이 지도로 데려간다
    if (run?.direction === 'exit') {
      e.preventDefault();
      return;
    }
    if (pathname !== '/' || run) return;
    // '동작 줄이기'를 켠 사람은 바로 이동
    if (reducedMotion()) return;
    e.preventDefault();
    router.prefetch('/map');
    setRun({ direction: 'exit', leaving: false });
  }

  const hidden = hidesTabBar(pathname);
  // 문 전환 중에는 바가 아래로 내려가 있다가, 홈에 도착해 걷힐 때 다시 올라온다
  const tucked = run !== null && !run.leaving;

  return (
    <>
      {run && (
        <VillageTransition
          key={run.direction}
          direction={run.direction}
          leaving={run.leaving}
          onDone={() => {
            if (run.direction === 'exit') {
              markVillageArrival();
              router.push('/map');
            } else {
              router.push('/');
            }
          }}
        />
      )}
      {!hidden && (
        <nav
          aria-label="주요 메뉴"
          className={cn('fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[480px] transition-transform duration-300', tucked && 'translate-y-full')}
        >
          <ul className="flex rounded-t-[36px] border-t border-cream-line bg-cream px-2 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+6px)] shadow-[0_-6px_20px_rgba(75,46,32,0.08)]">
            <li className="flex-1">
              <Link
                href="/map"
                onClick={goToMap}
                className="flex h-[56px] flex-col items-center justify-center rounded-2xl text-[13px] leading-tight text-taupe-500 transition-colors active:bg-black/5"
              >
                <ArtIcon name="map" className="h-[38px] w-[52px]" />
                <span>지도</span>
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </>
  );
}
