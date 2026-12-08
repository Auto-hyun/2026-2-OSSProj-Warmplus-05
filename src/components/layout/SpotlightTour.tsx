'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { getGatePhase, subscribeGate } from '@/lib/onboarding';

/** 안내 한 단계: 밝게 비출 화면 요소(CSS 선택자)와 설명 */
/** content: 요소 자체 상자는 빼고 안의 것(그림·글자)만 감싼다 (아래 바의 지도처럼 누르는 자리는 넓고 그림은 작을 때) */
export type TourStep = { target: string; title: string; desc: string; content?: boolean };

const noopSubscribe = () => () => {};
/** 처음 온 사람인지 (localStorage를 못 쓰면 본 것으로 친다. 서버에선 false) */
function firstVisit(key: string) {
  try {
    return !localStorage.getItem(key);
  } catch {
    return false;
  }
}

/**
 * 요소와 그 안의 것들을 모두 감싸는 상자: 지도 장소처럼 이름 간판이 그림 밖으로 걸쳐 있어도 함께 비춘다.
 * 꾸밈(aria-hidden, 예: 음악 공방에서 흘러나오는 음표)은 계속 움직여 테두리가 출렁이므로 뺀다
 */
function outline(el: Element, content = false): DOMRect {
  let { left, top, right, bottom } = content ? { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity } : el.getBoundingClientRect();
  el.querySelectorAll('*').forEach((child) => {
    if (child.closest('[aria-hidden="true"]')) return;
    const r = child.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    left = Math.min(left, r.left);
    top = Math.min(top, r.top);
    right = Math.max(right, r.right);
    bottom = Math.max(bottom, r.bottom);
  });
  if (left === Infinity) return el.getBoundingClientRect();
  return new DOMRect(left, top, right - left, bottom - top);
}

/** 비출 요소 둘레 여백 (px) */
const PAD = 8;
/** 화면 아래 넘기는 버튼 줄이 차지하는 높이 (버튼 44px + 아래 여백 16px + 여유) */
const CONTROLS_H = 76;

/**
 * 스포트라이트 안내: 실제 화면 위에 회색 막을 덮고, 설명하는 부분만 밝게 뚫어 말풍선으로 알려 준다.
 * auto면 처음 온 사람에게 첫 화면(로그인·닉네임)이 끝난 뒤 한 번 저절로 열리고(여는 순간 storageKey에 기록),
 * replay가 바뀌면 처음부터 다시 연다
 */
export function SpotlightTour({ steps, storageKey, auto = true, replay = 0, finishLabel = '시작하기' }: {
  steps: TourStep[];
  storageKey: string;
  auto?: boolean;
  /** 0보다 크면 그 값이 바뀔 때마다 처음부터 다시 연다 (? 버튼) */
  replay?: number;
  finishLabel?: string;
}) {
  const first = useSyncExternalStore(noopSubscribe, () => firstVisit(storageKey), () => false);
  // 첫 화면(카카오 로그인·닉네임)이 끝났는지. 그 전에는 저절로 열지 않는다
  const gateDone = useSyncExternalStore(subscribeGate, () => getGatePhase() === 'done', () => false);
  const [dismissed, setDismissed] = useState(false);
  // 화면이 자리 잡은 뒤(첫 화면이 걷히고, 문 전환이 걷히고 그림이 뜬 뒤) 연다
  const [ready, setReady] = useState(false);
  // 저절로 열었는지. 여는 순간 본 것으로 남겨서, 안내 도중 앱을 닫아도 다음에 다시 저절로 열리지 않는다
  const [autoOpened, setAutoOpened] = useState(false);
  const [step, setStep] = useState(0);
  const [openedAt, setOpenedAt] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [view, setView] = useState({ w: 0, h: 0 });

  if (replay !== openedAt) {
    setOpenedAt(replay);
    setStep(0);
    setDismissed(false);
  }
  if (auto && first && gateDone && ready && !autoOpened) setAutoOpened(true);
  const open = ready && !dismissed && (autoOpened || replay > 0);

  useEffect(() => {
    if (!gateDone) return;
    const timer = setTimeout(() => setReady(true), 700);
    return () => clearTimeout(timer);
  }, [gateDone]);

  useEffect(() => {
    if (!autoOpened) return;
    try {
      localStorage.setItem(storageKey, '1');
    } catch {}
  }, [autoOpened, storageKey]);

  // 비출 요소 위치: 그림이 늦게 떠서 자리가 바뀔 수 있어 열려 있는 동안 계속 잰다
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = document.querySelector(steps[step].target);
      setRect(el ? outline(el, steps[step].content) : null);
      setView({ w: window.innerWidth, h: window.innerHeight });
    };
    measure();
    const timer = setInterval(measure, 250);
    return () => clearInterval(timer);
  }, [open, step, steps]);

  function close() {
    setDismissed(true);
    try {
      localStorage.setItem(storageKey, '1');
    } catch {}
  }

  if (!open) return null;
  const last = step === steps.length - 1;
  const { title, desc } = steps[step];

  // 말풍선: 앱 폭(최대 480px) 안에서, 비춘 곳이 화면 위쪽이면 아래에, 아래쪽이면 위에
  const column = Math.min(view.w, 480);
  const colLeft = (view.w - column) / 2;
  const width = Math.min(320, column - 32);
  const below = !rect || rect.top + rect.height / 2 < view.h / 2;
  const cx = rect ? rect.left + rect.width / 2 : view.w / 2;
  const left = Math.min(Math.max(cx - width / 2, colLeft + 16), colLeft + column - 16 - width);
  // 비추는 테두리: 둘레 여백을 두되 화면 밖으로 나가 잘리지 않게 (위 가장자리에 붙은 내 기록 버튼 등)
  const ring = rect && {
    left: Math.max(rect.left - PAD, 2),
    top: Math.max(rect.top - PAD, 2),
    right: Math.min(rect.right + PAD, view.w - 2),
    bottom: Math.min(rect.bottom + PAD, view.h - 2),
  };
  // 비춘 곳이 화면 아래 버튼 자리(아래 지도 버튼 등)와 겹치면 넘기는 버튼을 말풍선 안으로 옮긴다
  const crowded = rect !== null && rect.bottom + PAD > view.h - CONTROLS_H;
  const tipStyle = rect
    ? below
      ? { left, width, top: rect.bottom + PAD + 12 }
      : { left, width, bottom: view.h - rect.top + PAD + 12 }
    : { left, width, top: view.h / 2 - 80 };

  const controls = (
    <>
      <button type="button" onClick={close} className="h-11 rounded-full bg-bg/90 px-4 text-sm text-taupe-500 shadow-[0_4px_12px_rgba(0,0,0,0.18)] active:brightness-95">
        건너뛰기
      </button>
      <div className="flex items-center gap-2">
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)} className="h-11 rounded-full bg-bg/90 px-5 text-sm font-semibold text-cocoa-900 shadow-[0_4px_12px_rgba(0,0,0,0.18)] active:brightness-95">
            이전
          </button>
        )}
        <Button onClick={() => (last ? close() : setStep(step + 1))} className="h-11! px-6! text-sm! shadow-[0_4px_12px_rgba(0,0,0,0.25)]">
          {last ? finishLabel : '다음'}
        </Button>
      </div>
    </>
  );

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={`사용 안내: ${title}`}>
      {rect ? (
        // 비춘 곳만 뚫린 회색 막 (둘레 그림자로 나머지를 덮는다)
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl ring-2 ring-white/90 transition-all duration-300"
          style={{
            left: ring!.left,
            top: ring!.top,
            width: ring!.right - ring!.left,
            height: ring!.bottom - ring!.top,
            boxShadow: '0 0 0 9999px rgba(30, 20, 14, 0.62)',
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgba(30,20,14,0.62)]" />
      )}
      {/* 안내 중에는 뒤 화면을 누르지 않게 막는다 */}
      <div className="absolute inset-0" />
      <div className="absolute rounded-2xl bg-bg p-4 shadow-[0_10px_30px_rgba(0,0,0,0.25)] transition-all duration-300" style={tipStyle}>
        <p className="text-xs font-semibold text-leaf-600">
          {step + 1} / {steps.length}
        </p>
        <h2 className="mt-1 text-[17px] font-bold text-cocoa-900">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-600">{desc}</p>
        {crowded && <div className="mt-3 flex items-center justify-between">{controls}</div>}
      </div>
      {/* 넘기는 버튼은 단계마다 움직이지 않게 화면 아래 양쪽 구석에 고정 (가운데 지도 버튼·지도 장소와 겹치지 않는 자리).
          비춘 곳이 그 자리와 겹치면 말풍선 안에 둔다 */}
      {!crowded && (
        <div
          className="absolute bottom-[calc(env(safe-area-inset-bottom)+16px)] flex items-center justify-between px-4"
          style={{ left: colLeft, width: column }}
        >
          {controls}
        </div>
      )}
    </div>,
    document.body,
  );
}
