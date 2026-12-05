'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from 'react';
import { ChatsCircleIcon, ChatTeardropDotsIcon, PhoneCallIcon, PlusIcon, TrashIcon, XIcon } from '@phosphor-icons/react';
import { AppBar } from '@/components/layout/AppBar';
import { Button } from '@/components/ui/Button';
import { getMood } from '@/data/moods';
import { getTest, getTestResult } from '@/data/tests';
import { todayKey } from '@/lib/date';
import { track } from '@/lib/events';
import { buildChatContext } from '@/lib/omok/context';
import type { AppState, ChatMessage } from '@/lib/storage/types';
import { getBrowserStore, useApp, useStore } from '@/lib/storage/useApp';
import { cn } from '@/lib/cn';

const MAX_LENGTH = 500;
/** 입력칸이 늘어나는 최대 높이 (16px 글자 4줄 + 위아래 여백) */
const INPUT_MAX_HEIGHT = 4 * 24 + 24;
/** 대화가 이만큼 쌓일 때마다 오목이 메모 갱신 */
const NOTE_EVERY = 20;
/** 대답을 이만큼 못 받으면(연결 멈춤 등) 기다림을 끝낸다. 서버는 Claude를 25초씩 두 번까지 기다린다 */
const REPLY_WAIT_MS = 70_000;
/** AbortSignal.timeout이 없는 옛 브라우저는 시간 제한 없이 기다린다 */
const waitLimit = () => (typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(REPLY_WAIT_MS) : undefined);

/** 시간대에 맞는 첫인사 (아침·낮·저녁·밤) */
function timeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return '좋은 아침! 오늘 하루, 어떤 마음으로 시작하고 있어?';
  if (hour >= 11 && hour < 17) return '오늘 하루, 지금까지는 어때? 얘기해 줘.';
  if (hour >= 17 && hour < 22) return '하루 마무리할 시간이네. 오늘은 어떤 하루였어?';
  return '이 시간까지 안 잤구나. 무슨 생각 하고 있었어?';
}

/**
 * 대화하다 오목이가 권한 곳(테스트·노래·마음날씨)에 다녀오면, 그 사이 새로 생긴 기록을 보고 오목이가 먼저 말을 건다.
 * 오늘 대화 중일 때만, 마지막 말 뒤에 생긴 기록 중 가장 최근 것 하나로. 정해진 문장이라 API를 쓰지 않는다.
 * 마지막이 내 말이면(대답을 기다리는 중) 끼어들지 않는다: 안 그러면 오목이 대답이 이 말 뒤로 밀려 내 말과 떨어진다
 */
function returnLine(state: AppState): string | null {
  const last = state.chat.messages[state.chat.messages.length - 1];
  if (!last || last.role !== 'omok' || todayKey(new Date(last.at)) !== todayKey()) return null;
  const after = (iso: string) => iso > last.at;
  const events: { at: string; line: string }[] = [];
  const song = state.songs.find((x) => after(x.createdAt));
  if (song) events.push({ at: song.createdAt, line: `「${song.title}」 완성됐구나! 들어 보니까 어때?` });
  const test = state.tests.find((x) => after(x.at));
  const psych = test && getTest(test.testId);
  const result = test && psych && getTestResult(psych, test.resultId);
  if (test && result) events.push({ at: test.at, line: `‘${result.name}’ 나왔네! 결과 보니까 어땠어?` });
  const mood = state.moods.find((x) => after(x.at));
  if (mood) events.push({ at: mood.at, line: `오늘 마음날씨는 ${getMood(mood.mood).weather}! 무슨 일 있었는지 들려줄래?` });
  events.sort((a, b) => (a.at < b.at ? 1 : -1));
  return events[0]?.line ?? null;
}

/** 처음 들어올 때 한 번 보여 주는 안내 팝업을 봤는지 */
const NOTICE_KEY = 'chat-notice-seen';
/** 대화방에서 말을 거는 노란 친구 (손 흔들며 말풍선) */
const TALKER = { src: '/village/question/yellow.webp', width: 299, height: 320 };

const noopSubscribe = () => () => {};
function noticeSeenInStorage(): boolean {
  try {
    return localStorage.getItem(NOTICE_KEY) === '1';
  } catch {
    return true;
  }
}

/** 위기 표현 뒤에 붙는 따뜻한 안내 카드: 자살예방 상담 109 (24시간), 전화가 부담스러우면 문자로 */
function CrisisCard() {
  const button =
    'flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-transform active:scale-[0.98]';
  return (
    <div className="mt-2 w-[80%] rounded-2xl rounded-tl-md bg-cream px-4 py-3.5 shadow-[0_4px_14px_rgba(75,46,32,0.08)]">
      <p className="text-sm font-bold text-cocoa-900">지금 바로 이야기 들어 줄 사람들이야</p>
      <p className="mt-0.5 text-[13px] text-taupe-500">자살예방 상담 109 · 24시간 · 비밀 보장</p>
      <div className="mt-3 flex gap-2">
        <a href="tel:109" className={cn(button, 'bg-leaf-600 text-white')}>
          <PhoneCallIcon size={17} aria-hidden />
          전화하기
        </a>
        <a href="sms:109" className={cn(button, 'border border-cream-line bg-surface text-cocoa-900')}>
          <ChatTeardropDotsIcon size={17} aria-hidden />
          문자로 하기
        </a>
      </div>
      <p className="mt-2.5 text-[12px] leading-relaxed text-taupe-500">위험한 상황이면 112·119로 연락해 줘.</p>
    </div>
  );
}

/** 말풍선 하나. 오목이 말에는 바로가기 버튼·도움 안내 카드가 붙는다 */
function Bubble({ message: m }: { message: ChatMessage }) {
  return (
    <li className={cn('flex flex-col', m.role === 'user' ? 'items-end' : 'items-start')}>
      <p
        className={cn(
          'max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap',
          m.role === 'user' ? 'rounded-tr-md bg-leaf-600/15' : 'rounded-tl-md border border-line bg-surface',
        )}
      >
        {m.text}
      </p>
      {m.action && (
        <Link
          href={m.action.href}
          className="mt-1.5 inline-flex h-10 items-center gap-1 rounded-full bg-leaf-600 px-4 text-sm font-bold text-white shadow-[0_4px_12px_rgba(60,85,55,0.25)] transition-transform active:scale-[0.97]"
        >
          {m.action.label} ›
        </Link>
      )}
      {m.crisis && <CrisisCard />}
    </li>
  );
}

/** 방금 보낸 말부터 끝까지 묶음(turn)을 말풍선 영역 맨 위(위 여백 바로 아래)에 두는 스크롤 자리 */
function pinTop(box: HTMLElement, turn: HTMLElement): number {
  return turn.offsetTop - (parseFloat(getComputedStyle(box).paddingTop) || 0);
}

/** 오목이와 대화 (뼈대 UI). 대화는 이 기기에만 저장된다 */
export function ChatScreen() {
  const store = useStore();
  const messages = useApp((s) => s.chat.messages);
  const hasNote = useApp((s) => s.chat.note !== null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  // 지난 대화를 메모로 정리해 목록으로 넘기는 중 (그동안 보낸 말이 지난 대화에 섞이지 않게 보내기를 막는다)
  const [tidying, setTidying] = useState(false);
  // 처음 들어오면 안내 팝업 한 번, 오목이(위 얼굴)를 누르면 잊게 하기 팝업
  const noticeSeen = useSyncExternalStore(noopSubscribe, noticeSeenInStorage, () => true);
  const [noticeClosed, setNoticeClosed] = useState(false);
  const [forgetOpen, setForgetOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);

  function closeNotice() {
    setNoticeClosed(true);
    try {
      localStorage.setItem(NOTICE_KEY, '1');
    } catch {}
  }

  // 말풍선 영역만 스크롤된다. 내가 말을 보내면 그 말을 영역 맨 위(오른쪽)에 붙여 지난 대화는 위로 올라가 안 보이고,
  // 오목이 대답은 그 아래로 이어진다 (보낸 말부터 끝까지 묶음이 적어도 영역 높이라서 모자라는 높이는 아래 빈칸이 된다).
  // 들어올 때·오목이가 먼저 말 걸 때는 맨 아래로. 손으로 스크롤하면 그 자리를 지키고, 저절로 다시 옮기지 않는다
  const scrollRef = useRef<HTMLDivElement>(null);
  /** 방금 보낸 말부터 끝까지 묶음 */
  const turnRef = useRef<HTMLDivElement>(null);
  const lastTopRef = useRef(0);
  /** 어디에 맞출지: 방금 보낸 말을 맨 위에(pin), 맨 아래 최근 말(bottom), 손으로 옮긴 그대로(free) */
  const followRef = useRef<'pin' | 'bottom' | 'free'>('bottom');
  /** 맨 위에 붙일 내 말 (이 화면에서 방금 보낸 것) */
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const all = messages ?? [];
  const pinIndex = pinnedId ? all.findIndex((m) => m.id === pinnedId) : -1;
  const thread = all[0]?.id;
  function placeScroll() {
    const box = scrollRef.current;
    if (!box || followRef.current === 'free') return;
    const turn = followRef.current === 'pin' ? turnRef.current : null;
    box.scrollTop = turn ? pinTop(box, turn) : box.scrollHeight;
    // 자동으로 옮긴 것은 손가락 스크롤로 치지 않는다 (제목이 저절로 숨지 않게)
    lastTopRef.current = box.scrollTop;
  }
  // 보내면 보낸 말을 맨 위에. 대화가 바뀌거나(새 대화·지난 대화 열기·지우기) 다시 들어오면 맨 아래부터
  useLayoutEffect(() => {
    followRef.current = pinIndex >= 0 ? 'pin' : 'bottom';
  }, [pinIndex, thread]);
  // 새 말·'생각 중'·'정리 중'이 생기고 사라지면 맞춘다 (그리기 전에 맞춰서 화면이 한 번 튀지 않게)
  useLayoutEffect(placeScroll, [messages?.length, sending, tidying, pinIndex, thread]);
  // 말풍선 영역 크기가 바뀌면(키보드가 오르내릴 때, 입력칸이 늘고 줄 때) 다시 맞춘다.
  // 손으로 옮긴 뒤(free)에는 건드리지 않는다: 안 그러면 스크롤할 때마다 보낸 말이나 맨 아래로 끌려가 스크롤이 거꾸로 가는 것처럼 보인다
  useEffect(() => {
    const box = scrollRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => placeScroll());
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // 손가락을 위로 밀면(아래 대화 쪽으로) 제목 줄이 숨고, 살짝 내리면 다시 나온다
  const [headerHidden, setHeaderHidden] = useState(false);
  function onScroll() {
    const box = scrollRef.current;
    if (!box) return;
    const top = box.scrollTop;
    const delta = top - lastTopRef.current;
    // 화면이 맞춘 자리(placeScroll)에서 나는 scroll 이벤트는 넘긴다
    if (Math.abs(delta) < 1) return;
    lastTopRef.current = top;
    // 손으로 옮기면 저절로 맞추기를 멈춘다. 방금 보낸 말 자리나 맨 아래로 돌아오면 다시 따라간다
    const turn = turnRef.current;
    if (turn && Math.abs(top - pinTop(box, turn)) <= 2) followRef.current = 'pin';
    else if (box.scrollHeight - box.clientHeight - top <= 2) followRef.current = 'bottom';
    else followRef.current = 'free';
    if (top <= 0) setHeaderHidden(false);
    else if (delta > 6) setHeaderHidden(true);
    else if (delta < -6) setHeaderHidden(false);
  }

  // 다른 화면으로 가도 Next가 이 화면을 숨긴 채 살려 둔다(cacheComponents): 돌아왔을 때 팝업이 열려 있거나 제목이 숨어 있지 않게,
  // 보낸 말을 맨 위에 붙여 두지 않고 맨 아래(최근 말)부터 보이게
  useLayoutEffect(
    () => () => {
      setListOpen(false);
      setForgetOpen(false);
      setHeaderHidden(false);
      setPinnedId(null);
    },
    [],
  );

  // 키보드가 올라오면 화면을 실제로 보이는 높이·위치(visualViewport)에 맞춘다. h-dvh는 키보드에 줄지 않아서
  // 브라우저가 입력칸을 보이려고 화면 전체를 위로 밀어 올린다 (처음 대화할 땐 제목·첫인사가 통째로 밀려나 위가 텅 빈다).
  // 보이는 만큼으로 맞추면 제목은 제자리, 말풍선 부분만 줄고 입력칸은 키보드 바로 위에 붙는다
  const frameRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    const frame = frameRef.current;
    if (!vv || !frame) return;
    const place = () => {
      frame.style.height = `${vv.height}px`;
      frame.style.top = `${vv.offsetTop}px`;
    };
    // 높이가 바뀌면(키보드가 오르내리면) 말풍선 영역 크기도 바뀌어 위 ResizeObserver가 스크롤을 다시 맞춘다:
    // 방금 보낸 말은 맨 위에, 아니면 마지막 말풍선이 입력칸 위에
    place();
    vv.addEventListener('resize', place);
    vv.addEventListener('scroll', place);
    return () => {
      vv.removeEventListener('resize', place);
      vv.removeEventListener('scroll', place);
    };
  }, []);

  // 입력칸: 쓰다가 끝까지 차면 아래 줄로 내려가며 4줄까지 늘어난다
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, INPUT_MAX_HEIGHT)}px`;
  }, [text]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending || tidying) return;
    // 맥락은 내 말을 넣기 전 기록으로 만든다 (내 말은 text로 따로 보낸다)
    const context = buildChatContext(getBrowserStore().getState());
    const sent = store.addChatMessage({ role: 'user', text: trimmed });
    setPinnedId(sent.id);
    track('chat_send');
    setText('');
    setSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, context }),
        signal: waitLimit(),
      });
      const data = (await res.json()) as { reply?: string; crisis?: boolean; error?: string; action?: { label: string; href: string } | null };
      store.addChatMessage({
        role: 'omok',
        text: data.reply || data.error || '잠깐 말을 놓쳤어. 다시 말해 줄래?',
        crisis: data.crisis || undefined,
        action: data.action ?? undefined,
        error: data.reply ? undefined : true,
      });
    } catch {
      store.addChatMessage({ role: 'omok', text: '연결이 잠깐 끊겼어. 다시 말해 줄래?', error: true });
    } finally {
      setSending(false);
    }
    void refreshNote();
  }

  // 지금 가는 메모 요청 수: 하나가 가는 중이면 배경 정리는 또 보내지 않는다 (빠르게 두 번 보내면 같은 대화를 두 번 정리한다).
  // 새 대화·다음 날 정리(force)는 그래도 보낸다 (늦게 온 배경 메모는 대화가 바뀌어 버려진다)
  const notingRef = useRef(0);

  /** 지난 메모 뒤로 대화가 NOTE_EVERY줄 쌓이면 오목이 메모를 새로 쓴다. 메모가 대화를 다 담았으면 true */
  async function refreshNote(force = false): Promise<boolean> {
    const { chat } = getBrowserStore().getState();
    const since = chat.messages.length - (chat.note?.messageCount ?? 0);
    if (since <= 0) return true; // 새로 정리할 대화가 없다
    if (!force && (since < NOTE_EVERY || notingRef.current > 0)) return false;
    notingRef.current += 1;
    try {
      const res = await fetch('/api/chat/note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previous: chat.note?.summary ?? null,
          // 대답을 못 받아 띄운 안내(error)는 오목이가 한 말이 아니라 빼고 보낸다
          messages: chat.messages
            .slice(-since)
            .filter((m) => !m.error)
            .map(({ role, text }) => ({ role, text })),
        }),
        signal: waitLimit(),
      });
      const data = (await res.json()) as { summary?: string };
      if (!data.summary) return false;
      // 기다리는 사이 대화를 지웠거나(잊게 하기·지우기) 다른 대화로 바꿨으면 이 메모는 버린다
      if (getBrowserStore().getState().chat.messages[0]?.id !== chat.messages[0]?.id) return false;
      store.setOmokNote({ summary: data.summary, messageCount: chat.messages.length });
      return true;
    } catch {
      return false; // 다음 기회에 다시
    } finally {
      notingRef.current -= 1;
    }
  }

  // 대화창에 들어왔을 때 지금 대화가 어제 이전 것이면 메모로 정리하고 대화 목록으로 넘긴 뒤 새 대화를 연다.
  // 정리에 실패하면(오프라인 등) 다음에 다시 하도록 그대로 둔다. 들어올 때 한 번만 본다 (목록에서 지난 대화를 다시 열면 그대로 이어 간다).
  // 정리하는 사이 다른 화면에 다녀오면 이 효과가 다시 돈다: 이미 가는 정리가 있으면 또 보내지 않는다
  // (또 보내면 먼저 것이 실패하며 막아 둔 보내기를 풀어서, 그사이 보낸 말이 지난 대화로 넘어간다)
  const tidyRef = useRef(false);
  useEffect(() => {
    const { chat } = getBrowserStore().getState();
    const last = chat.messages[chat.messages.length - 1];
    if (tidyRef.current || !last || todayKey(new Date(last.at)) === todayKey()) return;
    const timer = window.setTimeout(() => {
      tidyRef.current = true;
      setTidying(true);
      void refreshNote(true).then((ok) => {
        if (ok) store.startNewChat();
        tidyRef.current = false;
        setTidying(false);
      });
    }, 0);
    return () => clearTimeout(timer);
    // 들어올 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 다녀와서 돌아오면 오목이가 먼저 말 걸기 (들어올 때 한 번)
  useEffect(() => {
    const line = returnLine(getBrowserStore().getState());
    if (line) store.addChatMessage({ role: 'omok', text: line });
    // 들어올 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 새 대화: 지금 대화를 메모에 정리해 두고(실패해도 진행) 목록으로 넘긴다 */
  async function newChat() {
    setListOpen(false);
    // 다른 대화로 넘어가면 보낸 말을 맨 위에 붙여 두지 않는다 (나중에 이 대화를 다시 열면 맨 아래부터)
    setPinnedId(null);
    setTidying(true);
    await refreshNote(true);
    store.startNewChat();
    setTidying(false);
  }

  // 엔터: 컴퓨터에선 보내기(Shift+엔터는 줄바꿈), 휴대폰에선 줄바꿈 (보내기는 버튼)
  function onInputKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    e.preventDefault();
    void send();
  }

  // 보낸 말 앞의 대화와, 방금 보낸 말부터 끝까지 묶음
  const earlier = pinIndex >= 0 ? all.slice(0, pinIndex) : all;
  const turn = pinIndex >= 0 ? all.slice(pinIndex) : [];
  const status = (
    <>
      {sending && <p className="mt-3 text-sm text-ink-400">오목이가 생각 중…</p>}
      {tidying && <p className="mt-3 text-sm text-ink-400">오목이가 지난 대화를 정리하는 중…</p>}
    </>
  );

  return (
    // 휴대폰 한 화면에 고정: 키보드가 올라와도 제목·입력칸은 제자리, 말풍선 부분만 스크롤된다 (높이·위치는 frameRef 효과가 보이는 화면에 맞춘다)
    <div ref={frameRef} className="fixed top-0 left-1/2 flex h-dvh w-full max-w-[480px] -translate-x-1/2 flex-col bg-bg">
      {/* 제목 줄은 말풍선 영역 위에 겹쳐 둔다: 숨고 나와도 말풍선 영역 크기가 그대로라 스크롤 자리가 흔들리지 않는다.
          배경은 불투명하게: 뒤로 지나가는 말풍선 글자가 제목에 비치지 않게 */}
      <div
        inert={headerHidden}
        className={cn('absolute inset-x-0 top-0 z-30 bg-bg transition-transform duration-200', headerHidden && '-translate-y-full')}
      >
        <AppBar
          title="오목이와 대화"
          backHref="/"
          right={
            <button
              type="button"
              aria-label="대화 목록"
              onClick={() => setListOpen(true)}
              // 오목이 대답을 기다리는 동안 다른 대화로 바꾸면 대답이 바뀐 대화에 붙는다
              disabled={sending || tidying}
              className="grid size-11 place-items-center rounded-full text-cocoa-900 active:bg-black/5 disabled:opacity-40"
            >
              <ChatsCircleIcon size={26} aria-hidden />
            </button>
          }
        />
      </div>
      {/* 위 여백은 겹친 제목 줄(56px) + 8px */}
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-[calc(env(safe-area-inset-top)+4rem)] pb-4"
      >
        {messages?.length === 0 && (
          <div className="flex items-center gap-2 pt-2">
            <Image {...TALKER} alt="" preload className="h-24 w-auto shrink-0" />
            <p className="rounded-2xl rounded-tl-md border border-line bg-surface px-3.5 py-2.5 whitespace-pre-wrap">
              {hasNote
                ? timeGreeting()
                : `안녕! 난 오목이야.\n네 얘기 듣는 걸 세상에서 제일 좋아해. 여기선 뭐든 편하게, 네 속도대로 이야기하자.\n${timeGreeting()}`}
            </p>
          </div>
        )}
        <ul className="space-y-2">
          {earlier.map((m) => (
            <Bubble key={m.id} message={m} />
          ))}
        </ul>
        {turn.length > 0 ? (
          // 적어도 말풍선 영역 높이만큼이라 보낸 말을 영역 맨 위에 둘 수 있다 (대답이 짧으면 아래는 빈칸)
          <div ref={turnRef} className={cn('min-h-full', earlier.length > 0 && 'mt-2')}>
            <ul className="space-y-2">
              {turn.map((m) => (
                <Bubble key={m.id} message={m} />
              ))}
            </ul>
            {status}
          </div>
        ) : (
          status
        )}
      </div>
      <form onSubmit={send} className="flex shrink-0 items-end gap-2 border-t border-line bg-bg px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        <label htmlFor="chat-input" className="sr-only">
          오목이에게 할 말
        </label>
        {/* 16px 글자: 아이폰에서 입력칸을 누를 때 화면이 확대되지 않게. 자동완성은 꺼서 지난 대화 문장이 뜨지 않게 */}
        <textarea
          id="chat-input"
          ref={inputRef}
          rows={1}
          value={text}
          maxLength={MAX_LENGTH}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onInputKey}
          placeholder="오목이에게 말하기"
          autoComplete="off"
          className="min-h-12 min-w-0 flex-1 resize-none rounded-2xl border border-line bg-surface px-4 py-3 text-base leading-6"
        />
        <Button type="submit" disabled={!text.trim() || sending || tidying}>
          보내기
        </Button>
      </form>

      {/* 처음 들어올 때 한 번: 대화 저장·정리 안내 */}
      {!noticeSeen && !noticeClosed && (
        <div role="dialog" aria-modal="true" aria-label="대화 안내" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5" onClick={closeNotice}>
          <div className="w-full max-w-[400px] rounded-3xl bg-bg p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-col items-center text-center">
              <Image {...TALKER} alt="" className="h-[140px] w-auto" />
              <h2 className="mt-3 text-lg font-bold text-cocoa-900">오목이와 이야기하기 전에</h2>
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-600">
              <li>대화는 이 휴대폰에만 저장되고, 우리 서버에는 남지 않아요.</li>
              <li>운영팀도 대화 내용을 볼 수 없어요.</li>
              <li>폰을 바꾸거나 브라우저 데이터를 지우면 대화도 사라져요.</li>
            </ul>
            <p className="mt-3 text-[13px] leading-relaxed text-taupe-500">오목이는 상담사가 아니에요. 많이 힘들 땐 109(자살예방 상담전화)에 전화해 주세요.</p>
            <Button onClick={closeNotice} className="mt-4 w-full">
              확인했어요
            </Button>
          </div>
        </div>
      )}

      {/* 대화 목록 맨 아래 버튼: 나를 잊게 하기 (지난 대화+메모 완전 삭제) */}
      {forgetOpen && (
        <div role="dialog" aria-modal="true" aria-label="오목이가 나를 잊게 하기" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5" onClick={() => setForgetOpen(false)}>
          <div className="w-full max-w-[400px] rounded-3xl bg-bg p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-col items-center text-center">
              <Image {...TALKER} alt="" className="h-[120px] w-auto" />
              <h2 className="mt-3 text-lg font-bold text-cocoa-900">오목이가 나를 잊게 할까?</h2>
            </div>
            <p className="mt-3 text-center text-sm leading-relaxed text-ink-600">
              지난 대화를 포함한 모든 대화와 오목이가 정리해 둔 메모가 지워져요.
              <br />
              지운 기억은 되돌릴 수 없어요.
            </p>
            <div className="mt-4 space-y-2">
              <Button onClick={() => setForgetOpen(false)} className="w-full">
                계속 기억해 줘
              </Button>
              <Button
                variant="ghost"
                className="w-full text-danger!"
                onClick={() => {
                  store.forgetOmok();
                  setForgetOpen(false);
                }}
              >
                전부 잊어줘
              </Button>
            </div>
          </div>
        </div>
      )}

      {listOpen && (
        <ChatList
          onClose={() => setListOpen(false)}
          onNew={newChat}
          onOpen={(id) => {
            setPinnedId(null);
            store.openChat(id);
          }}
          onForget={() => {
            setListOpen(false);
            setForgetOpen(true);
          }}
        />
      )}
    </div>
  );
}

/** 대화 제목: 첫 번째로 한 말 (없으면 오목이 인사) */
function chatTitle(messages: ChatMessage[]): string {
  const first = messages.find((m) => m.role === 'user') ?? messages[0];
  const text = first.text.replace(/\s+/g, ' ').trim();
  return text.length > 26 ? `${text.slice(0, 26)}…` : text;
}

/** 11월 26일 (수) */
function chatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]})`;
}

/** 대화 목록 (Claude처럼): 지금 대화 + 지난 대화들. 누르면 그 대화를 이어 가고, 하나씩 지울 수 있다 */
function ChatList({
  onClose,
  onNew,
  onOpen,
  onForget,
}: {
  onClose: () => void;
  onNew: () => void;
  /** 지난 대화를 다시 연다 */
  onOpen: (id: string) => void;
  onForget: () => void;
}) {
  const store = useStore();
  const current = useApp((s) => s.chat.messages);
  const archive = useApp((s) => s.chat.archive);
  // 지우기는 두 번 눌러야 (휴지통 → 정말 지우기)
  const [confirmId, setConfirmId] = useState<string | null>(null);
  if (!current || !archive) return null;

  const items: { id: string; messages: ChatMessage[]; now: boolean }[] = [
    ...(current.length > 0 ? [{ id: current[0].id, messages: current, now: true }] : []),
    ...archive.map((t) => ({ id: t.id, messages: t.messages, now: false })),
  ];

  return (
    <div role="dialog" aria-modal="true" aria-label="대화 목록" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5" onClick={onClose}>
      {/* 높이는 보이는 화면 기준(%): 키보드가 올라온 채 열어도 목록 창이 키보드 뒤로 넘치지 않게 */}
      <div className="flex max-h-[85%] w-full max-w-[400px] flex-col rounded-3xl bg-bg p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between px-1 pb-3">
          <h2 className="text-lg font-bold text-cocoa-900">대화 목록</h2>
          <button type="button" aria-label="닫기" onClick={onClose} className="grid size-9 place-items-center rounded-xl text-taupe-500 active:bg-black/5">
            <XIcon size={20} aria-hidden />
          </button>
        </div>
        <Button onClick={onNew} disabled={current?.length === 0} className="w-full shrink-0 gap-1.5">
          <PlusIcon size={18} aria-hidden />새 대화 시작하기
        </Button>
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-taupe-500">아직 나눈 대화가 없어요.</p>
        ) : (
          <ul className="mt-3 -mx-1 flex-1 space-y-1.5 overflow-y-auto px-1">
            {items.map((item) => (
              <li key={item.id} className={cn('flex items-center gap-1 rounded-2xl border', item.now ? 'border-leaf-600/40 bg-leaf-600/10' : 'border-cream-line bg-surface')}>
                <button
                  type="button"
                  onClick={() => {
                    if (!item.now) onOpen(item.id);
                    onClose();
                  }}
                  className="min-w-0 flex-1 px-4 py-3 text-left active:opacity-70"
                >
                  <span className="block truncate text-[15px] font-semibold text-cocoa-900">{chatTitle(item.messages)}</span>
                  <span className="mt-0.5 block text-xs text-taupe-500">
                    {item.now && <b className="mr-1 font-semibold text-leaf-600">지금 대화</b>}
                    {chatDate(item.messages[0].at)} · {item.messages.length}줄
                  </span>
                </button>
                {confirmId === item.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      store.deleteChat(item.id);
                      setConfirmId(null);
                    }}
                    className="mr-2 shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-danger active:bg-black/5"
                  >
                    정말 지우기
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="이 대화 지우기"
                    onClick={() => setConfirmId(item.id)}
                    className="mr-1 grid size-10 shrink-0 place-items-center rounded-full text-taupe-500 active:bg-black/5"
                  >
                    <TrashIcon size={18} aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {/* 오목이 기억 관리: 계속 기억해 줘 / 전부 잊어줘 는 누르면 고른다 */}
        <button
          type="button"
          onClick={onForget}
          className="mt-3 shrink-0 self-center rounded-full px-3 py-2 text-[13px] text-taupe-500 underline underline-offset-2 active:bg-black/5"
        >
          오목이가 나를 잊게 하기
        </button>
      </div>
    </div>
  );
}
