'use client';

import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { ChatCircleIcon, HeartIcon, PaperPlaneRightIcon, XIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/Button';
import { FRIEND_TINTS, FriendAvatar, friendFor } from '@/components/ui/FriendAvatar';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/date';
import { claimNickname, NICKNAME_TAKEN } from '@/lib/nickname';
import {
  addComment,
  COMMENT_LIMIT,
  COMMENT_MAX,
  deleteComment,
  likeComment,
  listComments,
  unlikeComment,
  validateComment,
  type CommentPreview,
  type PostBoard,
  type PostComment,
} from '@/lib/postReactions';
import { useApp } from '@/lib/storage/useApp';
import { currentUserId } from '@/lib/supabase/browser';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { setComments, usePostReaction } from '@/lib/usePostReactions';
import { ReportSheet } from './ReportButton';

type Target = { board: PostBoard; postId: string; ownerId: string };

const HEART = '#e4627d';
/** 카드의 댓글이 바뀌는 간격과, 바뀔 때 미끄러지는 시간 (룰렛처럼 천천히) */
export const TICK_MS = 3000;
const SLIDE_MS = 900;

const reducedMotion = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** 누를 때만 하트가 살짝 커졌다 돌아온다 (움직임 줄이기 설정이면 그대로) */
function pop(el: HTMLElement | null) {
  if (reducedMotion()) return;
  el?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
}

/** 글 카드 아래 좋아요·댓글 줄. 수가 없을 때는 '좋아요'·'댓글' 글자로 무엇을 누르는지 알려 주고, 댓글 버튼 오른쪽에는 댓글이 돌아가며 보인다 */
export function PostActions({ board, postId, ownerId }: Target) {
  const { available, reaction, toggleLike } = usePostReaction(board, postId);
  const [open, setOpen] = useState(false);
  const heart = useRef<HTMLSpanElement>(null);
  if (!available) return null;
  const liked = reaction?.liked ?? false;

  async function like() {
    if (!liked) pop(heart.current);
    try {
      await toggleLike();
    } catch (error) {
      toast(error instanceof Error ? error.message : '좋아요를 누르지 못했어요.', { tone: 'error' });
    }
  }

  return (
    <>
      <div className="mt-3 -mb-1.5 flex items-center gap-1 border-t border-cream-line pt-1.5">
        <button
          type="button"
          onClick={like}
          disabled={!reaction}
          aria-pressed={liked}
          aria-label={reaction?.likes ? `좋아요 ${reaction.likes}개` : '좋아요'}
          className="-ml-2 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold text-taupe-500 transition-colors active:bg-black/5 disabled:opacity-50"
        >
          <span ref={heart} className="grid">
            <HeartIcon size={20} weight={liked ? 'fill' : 'regular'} aria-hidden style={liked ? { color: HEART } : undefined} />
          </span>
          <span aria-hidden className={cn('tabular-nums', liked && 'text-cocoa-900')}>
            {reaction?.likes ? reaction.likes : '좋아요'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={reaction?.comments ? `댓글 ${reaction.comments}개` : '댓글 쓰기'}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold text-taupe-500 transition-colors active:bg-black/5"
        >
          <ChatCircleIcon size={20} aria-hidden />
          <span aria-hidden className="tabular-nums">
            {reaction?.comments ? reaction.comments : '댓글'}
          </span>
        </button>
        {reaction && reaction.previews.length > 0 && <CommentTicker previews={reaction.previews} onOpen={() => setOpen(true)} />}
      </div>
      {open && <CommentSheet board={board} postId={postId} ownerId={ownerId} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * 줄 오른쪽(카드 끝에서 조금 안쪽)에 붙은 댓글 한 줄 (좋아요 많은 순서, 길면 앞부분만). 누르면 댓글 창이 열린다.
 * 여러 개면 3초마다 룰렛처럼 지금 댓글이 아래로 내려가고 다음 댓글이 위에서 내려온다 (움직임 줄이기 설정이면 바로 바뀐다).
 * 계속 바뀌는 글이라 화면 읽기 프로그램에는 숨기고, 댓글은 댓글 버튼으로 연다
 */
function CommentTicker({ previews, onOpen }: { previews: CommentPreview[]; onOpen: () => void }) {
  const [tick, setTick] = useState(0);
  const incoming = useRef<HTMLSpanElement>(null);
  const outgoing = useRef<HTMLSpanElement>(null);
  const count = previews.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(timer);
  }, [count]);

  // 새 줄이 그려지기 전에 움직임을 건다 (그려진 뒤에 걸면 한 번 깜빡인다)
  useLayoutEffect(() => {
    if (tick === 0 || reducedMotion()) return;
    const timing = { duration: SLIDE_MS, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'both' } as const;
    incoming.current?.animate?.([{ transform: 'translateY(-100%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], timing);
    outgoing.current?.animate?.([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(100%)', opacity: 0 }], timing);
  }, [tick]);

  const current = previews[tick % count];
  const previous = tick > 0 && count > 1 && !reducedMotion() ? previews[(tick - 1) % count] : null;

  return (
    <button type="button" tabIndex={-1} aria-hidden onClick={onOpen} className="relative ml-3 h-9 min-w-0 flex-1 overflow-hidden text-right">
      {previous && <TickerLine key={`out-${tick}`} ref={outgoing} preview={previous} state="out" />}
      <TickerLine key={`in-${tick}`} ref={incoming} preview={current} state="in" />
    </button>
  );
}

function TickerLine({ preview, state, ref }: { preview: CommentPreview; state: 'in' | 'out'; ref: Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} data-ticker={state} className="absolute inset-0 flex items-center justify-end pr-4">
      <span className="max-w-full truncate text-[13px] text-cocoa-900">
        <span className="font-bold">{preview.nickname}</span> {preview.content}
      </span>
    </span>
  );
}

type Comments = { status: 'loading' } | { status: 'error' } | { status: 'ready'; comments: PostComment[] };

/** 댓글 창 (아래에서 올라오는 시트): 위에는 댓글 목록(오래된 것부터), 아래에는 쓰는 칸 */
function CommentSheet({ board, postId, ownerId, onClose }: Target & { onClose: () => void }) {
  const supabase = useSupabase();
  const nickname = useApp((s) => s.profile.nickname);
  const [state, setState] = useState<Comments>({ status: 'loading' });
  const [myId, setMyId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [reporting, setReporting] = useState<PostComment | null>(null);
  const liking = useRef(new Set<string>());
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    Promise.all([listComments(supabase, board, postId), currentUserId(supabase)])
      .then(([comments, id]) => {
        if (cancelled) return;
        setMyId(id);
        setState({ status: 'ready', comments });
      })
      .catch(() => !cancelled && setState({ status: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [supabase, board, postId, attempt]);

  // 신고 창이 떠 있으면 Esc는 신고 창만 닫는다
  useEffect(() => {
    if (reporting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, reporting]);

  // 카드의 댓글 수와 돌아가며 보여 줄 댓글도 이 목록에 맞춘다 (다 못 불러왔으면 그대로)
  const loaded = state.status === 'ready' ? state.comments : null;
  useEffect(() => {
    if (loaded && loaded.length < COMMENT_LIMIT) setComments(board, postId, loaded);
  }, [board, postId, loaded]);

  // 쓰는 칸은 내용에 맞춰 네 줄까지 늘어난다
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [text]);

  const comments = loaded ?? [];
  const valid = Boolean(nickname) && validateComment(text) === null;

  function update(change: (list: PostComment[]) => PostComment[]) {
    setState((s) => (s.status === 'ready' ? { status: 'ready', comments: change(s.comments) } : s));
  }

  async function submit() {
    if (!supabase || !nickname || !valid || sending || state.status !== 'ready') return;
    setSending(true);
    try {
      // 다른 사람이 쓰는 이름으로는 올리지 않는다 (글을 올릴 때와 같다)
      if ((await claimNickname(supabase, nickname)) === 'taken') {
        toast(NICKNAME_TAKEN, { tone: 'error' });
        return;
      }
      const comment = await addComment(supabase, board, postId, { nickname, content: text }, ownerId);
      update((list) => [...list, comment]);
      setText('');
      // 새 댓글이 보이게 목록 끝으로 (scrollTo가 없는 환경이면 건너뛴다)
      requestAnimationFrame(() => list.current?.scrollTo?.({ top: list.current.scrollHeight, behavior: 'smooth' }));
    } catch (error) {
      toast(error instanceof Error ? error.message : '댓글을 올리지 못했어요.', { tone: 'error' });
    } finally {
      setSending(false);
    }
  }

  async function remove(comment: PostComment) {
    if (!supabase || !window.confirm('이 댓글을 지울까요?')) return;
    try {
      await deleteComment(supabase, comment.id);
      update((list) => list.filter((c) => c.id !== comment.id));
    } catch (error) {
      toast(error instanceof Error ? error.message : '댓글을 지우지 못했어요.', { tone: 'error' });
    }
  }

  /** 댓글 하트: 누르자마자 바꾸고, 서버에서 실패하면 되돌린다 */
  async function like(comment: PostComment) {
    if (!supabase || liking.current.has(comment.id)) return;
    const on = !comment.liked;
    const set = (want: boolean) =>
      update((list) => list.map((c) => (c.id === comment.id && c.liked !== want ? { ...c, liked: want, likes: Math.max(0, c.likes + (want ? 1 : -1)) } : c)));
    liking.current.add(comment.id);
    set(on);
    try {
      if (on) await likeComment(supabase, comment.id);
      else await unlikeComment(supabase, comment.id);
    } catch (error) {
      set(!on);
      toast(error instanceof Error ? error.message : '좋아요를 누르지 못했어요.', { tone: 'error' });
    } finally {
      liking.current.delete(comment.id);
    }
  }

  let body;
  if (state.status === 'loading') body = <p className="py-10 text-center text-sm text-taupe-500">댓글을 불러오는 중…</p>;
  else if (state.status === 'error')
    body = (
      <div className="flex flex-col items-center py-8 text-center">
        <p className="font-bold text-cocoa-900">댓글을 불러오지 못했어요</p>
        <Button
          variant="secondary"
          onClick={() => {
            setState({ status: 'loading' });
            setAttempt((n) => n + 1);
          }}
          className="mt-4"
        >
          다시 불러오기
        </Button>
      </div>
    );
  else if (comments.length === 0)
    body = (
      <div className="flex flex-col items-center py-8 text-center">
        {/* 댓글 없음: 폰을 들고 말풍선이 뜬 분홍 별 친구 (public/village/screens/comment-empty.webp) */}
        <Image src="/village/screens/comment-empty.webp" alt="" width={246} height={256} sizes="80px" draggable={false} className="h-20 w-auto select-none" />
        <p className="mt-3 font-bold text-cocoa-900">아직 댓글이 없어요</p>
        <p className="mt-1 text-[13px] text-taupe-500">따뜻한 첫 마디를 건네 보세요.</p>
      </div>
    );
  else
    body = (
      <ul className="space-y-4 py-3">
        {comments.map((comment) => (
          <li key={comment.id}>
            <CommentRow
              comment={comment}
              canDelete={comment.mine || (myId !== null && ownerId === myId)}
              onDelete={() => remove(comment)}
              onLike={() => like(comment)}
              onReport={() => setReporting(comment)}
            />
          </li>
        ))}
      </ul>
    );

  // 시트는 body에 띄운다. 그래도 React 이벤트는 카드 쪽으로 올라가므로, 지난 질문·내 기록 같은 바깥 창이 눌린 줄 알고 닫히지 않게 여기서 멈춘다
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="댓글" className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-5" onClick={(e) => e.stopPropagation()}>
      <div aria-hidden onClick={onClose} className="absolute inset-0 touch-none bg-black/40 motion-safe:animate-[omok-fade_0.2s_ease-out]" />
      <div className="relative flex h-[min(78dvh,640px)] w-full max-w-[480px] flex-col rounded-t-[28px] bg-bg motion-safe:animate-[omok-pop_0.22s_ease-out] sm:rounded-[28px]">
        <header className="flex items-center justify-between gap-3 border-b border-cream-line px-5 pt-4 pb-3">
          <h2 className="text-lg font-bold text-cocoa-900">
            댓글 {comments.length > 0 && <span className="text-taupe-500 tabular-nums">{comments.length}</span>}
          </h2>
          <button type="button" aria-label="닫기" onClick={onClose} className="-mr-2 grid size-9 shrink-0 place-items-center rounded-xl text-taupe-500 active:bg-black/5">
            <XIcon size={20} aria-hidden />
          </button>
        </header>

        <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
          {body}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="border-t border-cream-line px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]"
        >
          {nickname ? (
            <div className="flex items-end gap-2">
              <span aria-hidden className="mb-0.5 grid size-9 shrink-0 place-items-center rounded-full" style={{ background: FRIEND_TINTS[friendFor(nickname)] }}>
                <FriendAvatar friend={friendFor(nickname)} size={32} />
              </span>
              <div className="flex min-w-0 flex-1 items-end rounded-[22px] border border-cream-line bg-surface py-1 pr-1 pl-4">
                <textarea
                  ref={input}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={COMMENT_MAX}
                  rows={1}
                  aria-label="댓글 쓰기"
                  placeholder="따뜻한 댓글을 남겨 주세요"
                  className="min-w-0 flex-1 resize-none bg-transparent py-1.5 text-base leading-snug text-cocoa-900 outline-none placeholder:text-taupe-500"
                />
                <button
                  type="submit"
                  disabled={!valid || sending || state.status !== 'ready'}
                  aria-label="댓글 올리기"
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-leaf-600 text-white transition-[opacity,transform] active:scale-95 disabled:opacity-40"
                >
                  <PaperPlaneRightIcon size={18} weight="fill" aria-hidden />
                </button>
              </div>
            </div>
          ) : (
            <p className="py-2 text-center text-sm text-taupe-500">내 정보에서 닉네임을 정하면 댓글을 쓸 수 있어요.</p>
          )}
          {text.length > COMMENT_MAX - 50 && (
            <p className="mt-1 text-right text-xs text-taupe-500 tabular-nums">
              {text.length}/{COMMENT_MAX}
            </p>
          )}
        </form>
      </div>
      {reporting && <ReportSheet board="comments" postId={reporting.id} onClose={() => setReporting(null)} />}
    </div>,
    document.body,
  );
}

/**
 * 댓글 한 줄: 이름(글쓴이면 표시), 내용, 아래에 시간과 지우기·신고, 오른쪽에 하트.
 * 내 댓글과 내 글에 달린 댓글은 지울 수 있고, 남의 댓글은 신고할 수 있다
 */
function CommentRow({
  comment,
  canDelete,
  onDelete,
  onLike,
  onReport,
}: {
  comment: PostComment;
  canDelete: boolean;
  onDelete: () => void;
  onLike: () => void;
  onReport: () => void;
}) {
  const friend = friendFor(comment.nickname);
  const heart = useRef<HTMLSpanElement>(null);

  return (
    <article className="flex gap-3">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full" style={{ background: FRIEND_TINTS[friend] }}>
        <FriendAvatar friend={friend} size={32} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[13px]">
          <span className="truncate font-bold text-cocoa-900">{comment.nickname}</span>
          {comment.byAuthor && <span className="shrink-0 rounded-md bg-leaf-600/15 px-1.5 py-0.5 text-[11px] font-semibold text-leaf-600">글쓴이</span>}
        </p>
        <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-cocoa-900">{comment.content}</p>
        <p className="mt-1 flex items-center gap-3 text-xs text-taupe-500">
          <time dateTime={comment.createdAt}>{timeAgo(comment.createdAt)}</time>
          {canDelete && (
            <button type="button" aria-label="댓글 지우기" onClick={onDelete} className="-my-1 py-1 font-semibold active:text-cocoa-900">
              지우기
            </button>
          )}
          {!comment.mine && (
            <button type="button" aria-label="댓글 신고하기" onClick={onReport} className="-my-1 py-1 font-semibold active:text-cocoa-900">
              신고
            </button>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          if (!comment.liked) pop(heart.current);
          onLike();
        }}
        aria-pressed={comment.liked}
        aria-label={comment.likes ? `댓글 좋아요 ${comment.likes}개` : '댓글 좋아요'}
        className="-mr-2 flex w-9 shrink-0 flex-col items-center gap-0.5 self-start rounded-xl pt-1 pb-1 text-taupe-500 active:bg-black/5"
      >
        <span ref={heart} className="grid">
          <HeartIcon size={16} weight={comment.liked ? 'fill' : 'regular'} aria-hidden style={comment.liked ? { color: HEART } : undefined} />
        </span>
        {comment.likes > 0 && <span className="text-[11px] tabular-nums">{comment.likes}</span>}
      </button>
    </article>
  );
}
