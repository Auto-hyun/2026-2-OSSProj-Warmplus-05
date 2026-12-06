'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { XIcon } from '@phosphor-icons/react';
import { MeTabs, type MeTab } from './MeTabs';
import { useNewSongs } from './newSongs';

/** 이만큼(px) 넘게 끌어내리면 닫힌다 */
const CLOSE_DRAG = 90;
/** 올라오고 내려가는 시간 (ms) */
const SLIDE_MS = 260;

/**
 * 내 기록 · 내 정보 아래 시트(바텀 시트): 화면을 옮기지 않고 아래에서 올라온다.
 * 손잡이(위 막대)를 끌어내리거나 바깥 어두운 곳·닫기를 누르면 내려간다
 */
export function MeSheet({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<MeTab>('records');
  const [shown, setShown] = useState(false);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef(0);

  // 첫 프레임은 화면 아래에 두고 다음 프레임에 올려 미끄러져 올라오게 한다
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const { markSeen } = useNewSongs();
  function close() {
    // 시트를 닫으면 방금 만든 노래는 본 것으로 (내 노래가 처음 보이는 칸이라 열었으면 봤다)
    markSeen();
    setShown(false);
    setDrag(0);
    setTimeout(onClose, SLIDE_MS);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 안에서 Esc로 닫은 것(내 노래 ⋮ 메뉴, 이름 바꾸기)이 있으면 그것만 닫고 시트는 둔다
      if (e.key === 'Escape' && !e.defaultPrevented) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function onDown(e: PointerEvent) {
    startY.current = e.clientY;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMove(e: PointerEvent) {
    if (dragging) setDrag(Math.max(0, e.clientY - startY.current));
  }
  function onUp() {
    if (!dragging) return;
    setDragging(false);
    if (drag > CLOSE_DRAG) close();
    else setDrag(0);
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="내 기록과 내 정보" className="fixed inset-0 z-50">
      <div
        aria-hidden
        onClick={close}
        className="absolute inset-0 bg-black/40 transition-opacity"
        style={{ opacity: shown ? 1 : 0, transitionDuration: `${SLIDE_MS}ms` }}
      />
      <div
        className="absolute inset-x-0 bottom-0 mx-auto flex h-[85dvh] max-w-[480px] flex-col rounded-t-[28px] bg-bg shadow-[0_-8px_24px_rgba(75,46,32,0.18)]"
        style={{
          transform: shown ? `translateY(${drag}px)` : 'translateY(100%)',
          transition: dragging ? 'none' : `transform ${SLIDE_MS}ms ease-out`,
        }}
      >
        {/* 손잡이: 여기를 잡고 끌어내리면 닫힌다 */}
        <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="relative shrink-0 cursor-grab touch-none pt-2.5 pb-1">
          <span aria-hidden className="mx-auto block h-1.5 w-10 rounded-full bg-cream-line" />
          <button
            type="button"
            aria-label="닫기"
            onClick={close}
            onPointerDown={(e) => e.stopPropagation()}
            // 버튼 아래쪽이 목록 위에 걸쳐 있어서, 목록을 올리면 노래 카드에 가려 눌리지 않았다: 목록보다 위에 둔다
            className="absolute top-1.5 right-3 z-10 grid size-9 place-items-center rounded-xl text-taupe-500 active:bg-black/5"
          >
            <XIcon size={20} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pt-2 pb-[calc(env(safe-area-inset-bottom)+20px)]">
          <MeTabs tab={tab} onTab={setTab} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
