'use client';

import { TrashIcon, XIcon } from '@phosphor-icons/react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { hidesTabBar } from '@/components/layout/TabBar';
import { getMood } from '@/data/moods';
import { cn } from '@/lib/cn';
import { knownSongAt } from '@/lib/music/pool';
import { useAudio, type PlayableTrack } from './AudioProvider';
import { LikeButton } from './LikeButton';
import { PlayButton } from './PlayButton';

/**
 * 재생 중인 곡이 있으면 화면 오른쪽 아래에 떠 있는 구슬. above="tabs"(탭 레이아웃)에서 하단 바가 보이면 걸리지 않게 그 위에,
 * 바가 없는 화면(지도·장소)에서는 맨 아래 구석에. 구슬을 누르면 왼쪽으로 길어져 일시정지·좋아요(하트를 누를 노래가 있는 곡)·끄기가 나온다.
 * 구슬은 끌어서 옮길 수 있고(놓으면 가까운 왼쪽·오른쪽 가장자리로 붙는다), 끄는 동안 아래 가운데에 나오는 쓰레기통에 놓으면 재생이 꺼진다
 */
export function MiniPlayer({ above }: { above: 'tabs' | 'bottom' }) {
  const { current } = useAudio();
  const pathname = usePathname();
  if (!current) return null;
  const overTabs = above === 'tabs' && !hidesTabBar(pathname);

  // 곡을 끄면 사라져서, 다음 곡은 다시 오른쪽 아래의 접힌 구슬로 시작한다
  return <MarblePlayer track={current} overTabs={overTabs} />;
}

/** 이만큼 움직이면 누르기가 아니라 끌기 */
const DRAG_SLOP = 6;
/** 손가락이 쓰레기통 가운데에서 이 안에 들어오면 놓았을 때 지운다 */
const TRASH_RADIUS = 48;

type Drag = { startX: number; startY: number; dx: number; dy: number; moved: boolean; overTrash: boolean };

/** 곡 감정 색 구슬: 곡 풀 노래와 실시간으로 만든 곡은 그 감정, 그 밖의 곡은 평온 구슬. 재생 중에는 천천히 돌고, 멈추면 그 자리에 선다 */
function MarblePlayer({ track, overTabs }: { track: PlayableTrack; overTabs: boolean }) {
  const { playing, stop } = useAudio();
  const [open, setOpen] = useState(false);
  // 놓은 자리: 붙은 쪽과, 기본 높이에서 위로 올린 만큼(px, 0 이하)
  const [spot, setSpot] = useState<{ side: 'left' | 'right'; y: number }>({ side: 'right', y: 0 });
  const [drag, setDrag] = useState<Drag | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const trashRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const justDragged = useRef(false);
  // 놓은 순간 구슬이 있던 화면 위치: 가장자리로 붙을 때 그 자리에서 미끄러져 가게
  const releasedAt = useRef<DOMRect | null>(null);
  const pool = knownSongAt(track.url);
  const left = spot.side === 'left';

  // 펼친 채로 바깥을 누르면 다시 구슬만
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  // 기본 높이가 바뀌면(탭 바가 있는 화면 ↔ 없는 화면, 화면 회전, 주소창 접힘) 위로 올려 둔 구슬이 위쪽 버튼을 덮거나 화면 밖으로 나간다.
  // 바닥 위치가 다 옮겨진 뒤(0.3초) 놓을 때와 같은 규칙(화면 위쪽 80px 아래)으로 다시 맞춘다
  useEffect(() => {
    let timer = 0;
    const clamp = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const top = ref.current?.getBoundingClientRect().top;
        if (top !== undefined && top < 80 && !dragRef.current?.moved) setSpot((s) => ({ ...s, y: Math.min(0, s.y + 80 - top) }));
      }, 320);
    };
    clamp();
    window.addEventListener('resize', clamp);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', clamp);
    };
  }, [overTabs]);

  useLayoutEffect(() => {
    const from = releasedAt.current;
    const el = ref.current;
    releasedAt.current = null;
    if (!from || !el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const to = el.getBoundingClientRect();
    el.animate(
      [{ translate: `${from.left - to.left}px ${from.top - to.top + spot.y}px` }, { translate: `0px ${spot.y}px` }],
      { duration: 250, easing: 'ease-out' },
    );
  }, [spot]);

  const update = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // 끈 뒤 click이 오지 않는 기기도 있어서, 새로 누를 때 지운다
    justDragged.current = false;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    update({ startX: e.clientX, startY: e.clientY, dx: 0, dy: 0, moved: false, overTrash: false });
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const moved = d.moved || Math.hypot(dx, dy) > DRAG_SLOP;
    if (!moved) return;
    if (!d.moved) setOpen(false);
    const trash = trashRef.current?.getBoundingClientRect();
    const overTrash =
      !!trash &&
      Math.hypot(e.clientX - (trash.left + trash.width / 2), e.clientY - (trash.top + trash.height / 2)) < TRASH_RADIUS;
    update({ ...d, dx, dy, moved, overTrash });
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    update(null);
    if (!d?.moved) return;
    justDragged.current = true;
    if (d.overTrash) {
      stop();
      return;
    }
    // 가까운 가장자리로 붙이고, 높이는 화면 위쪽 80px 아래 ~ 기본 높이 사이로
    const rect = ref.current?.getBoundingClientRect();
    releasedAt.current = rect ?? null;
    const side = e.clientX < window.innerWidth / 2 ? 'left' : 'right';
    const top = rect ? rect.top - (spot.y + d.dy) : 0; // 기본 높이에서의 구슬 위쪽
    const y = Math.min(0, Math.max(80 - top, spot.y + d.dy));
    setSpot({ side, y });
  };

  const onPointerCancel = () => update(null);

  const dragging = !!drag?.moved;

  return (
    <>
      {dragging && (
        <div
          ref={trashRef}
          role="img"
          aria-label={drag?.overTrash ? '놓으면 재생 끄기' : '여기에 놓으면 재생 끄기'}
          className={cn(
            'pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+24px)] left-1/2 z-[45] grid size-14 -translate-x-1/2 animate-[omok-pop_0.2s_ease-out] place-items-center rounded-full border shadow-[0_8px_24px_rgba(75,46,32,0.16)] backdrop-blur-xl transition-[scale,background-color,color] duration-150',
            drag?.overTrash ? 'scale-125 border-transparent bg-cocoa-900 text-cream' : 'border-cream-line bg-cream/95 text-taupe-500',
          )}
        >
          <TrashIcon size={24} aria-hidden />
        </div>
      )}
      <div
        className={cn(
          'pointer-events-none fixed inset-x-0 mx-auto flex max-w-[480px] px-4 transition-[bottom] duration-300',
          dragging ? 'z-50' : 'z-40',
          left ? 'justify-start' : 'justify-end',
          overTabs ? 'bottom-[calc(env(safe-area-inset-bottom)+80px)]' : 'bottom-[calc(env(safe-area-inset-bottom)+16px)]',
        )}
      >
        <div
          ref={ref}
          // transform이 아니라 translate 속성: 쓰레기통 위에서 줄일 때(scale) 옮긴 거리까지 줄지 않게
          style={{ translate: `${drag?.moved ? drag.dx : 0}px ${spot.y + (drag?.moved ? drag.dy : 0)}px` }}
          className={cn(
            'pointer-events-auto flex max-w-full min-w-0 animate-[omok-pop_0.2s_ease-out] items-center rounded-full border border-cream-line bg-cream/95 p-1 shadow-[0_8px_24px_rgba(75,46,32,0.16)] backdrop-blur-xl transition-[opacity,scale] duration-150',
            // 왼쪽에 붙으면 오른쪽으로 길어진다
            left && 'flex-row-reverse',
            drag?.overTrash && 'scale-75 opacity-60',
          )}
        >
          {/* 접혀 있을 때는 폭 0으로 숨기고 누를 수도 없게(inert). 펼치면 구슬 옆으로 길어진다 */}
          <div
            inert={!open}
            aria-hidden={!open}
            className={cn(
              'min-w-0 overflow-hidden transition-[max-width,opacity] duration-300 ease-out',
              open ? 'max-w-64 opacity-100' : 'max-w-0 opacity-0',
            )}
          >
            <div className={cn('flex items-center gap-1', left ? 'pr-2 pl-1' : 'pr-1 pl-2')}>
              <PlayButton track={track} size="sm" />
              <p className="min-w-0 truncate px-1 text-sm font-semibold text-cocoa-900">{track.title}</p>
              {track.song && <LikeButton song={track.song} title={track.title} />}
              <button
                type="button"
                onClick={stop}
                aria-label="재생 끄기"
                className="grid size-9 shrink-0 place-items-center rounded-full text-taupe-500 active:bg-black/5"
              >
                <XIcon size={18} aria-hidden />
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              // 끌고 놓은 것은 누르기로 치지 않는다
              if (justDragged.current) {
                justDragged.current = false;
                return;
              }
              setOpen((o) => !o);
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            // 길게 누르면 휴대폰이 그림 메뉴(저장·복사)를 띄우며 끌기를 끊는다: 메뉴를 막아 길게 눌렀다 끌어도 옮겨지게
            onContextMenu={(e) => e.preventDefault()}
            aria-expanded={open}
            aria-label={`${track.title} ${playing ? '재생 중' : '일시정지됨'}`}
            className="size-12 shrink-0 touch-none rounded-full transition-transform [-webkit-touch-callout:none] active:scale-95"
          >
            <Image
              src={getMood(pool?.mood ?? 'calm').marble}
              alt=""
              width={160}
              height={160}
              sizes="48px"
              draggable={false}
              className="size-full animate-[marble-spin_6s_linear_infinite] select-none [-webkit-touch-callout:none]"
              style={{ animationPlayState: playing ? 'running' : 'paused' }}
            />
          </button>
        </div>
      </div>
    </>
  );
}
