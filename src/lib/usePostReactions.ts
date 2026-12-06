'use client';

import { useEffect, useSyncExternalStore } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchReactions, likePost, previewsOf, unlikePost, type PostBoard, type PostComment, type Reaction } from '@/lib/postReactions';
import { useSupabase } from '@/lib/supabase/useSupabase';

/**
 * 글 카드의 좋아요·댓글 수. 카드마다 부르지만 같은 차례에 화면에 나온 카드들은 한 번에 묻는다.
 * 같은 글은 어느 화면(광장·지난 질문·내 기록)에서 보든 같은 수가 보인다.
 * 하트는 화면부터 바꾸고, 서버에서 실패하면 되돌린다
 */
const keyOf = (board: PostBoard, id: string) => `${board}:${id}`;

let reactions: ReadonlyMap<string, Reaction> = new Map();
const listeners = new Set<() => void>();
/** 다음 차례에 물을 글 */
const queued = new Map<PostBoard, Set<string>>();
let scheduled = false;
/** 서버로 가는 중인 하트 (글 → 바라는 상태). 그사이 새로 불러온 수보다 앞선다 */
const sending = new Map<string, boolean>();
/** 이 화면에서 마지막으로 바꾼 차례 (글 → 차례). 그보다 먼저 물은 답은 이미 낡아서 쓰지 않는다 */
const touched = new Map<string, number>();
let clock = 0;
/** 지금 계정 id (계정이 아직 없는 게스트면 null, 모르면 undefined) */
let account: string | null | undefined;
let started: SupabaseClient | null = null;

function set(next: ReadonlyMap<string, Reaction>) {
  reactions = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function patch(key: string, change: (r: Reaction) => Reaction) {
  const current = reactions.get(key);
  if (current) set(new Map(reactions).set(key, change(current)));
}

function withLiked(r: Reaction, liked: boolean): Reaction {
  if (r.liked === liked) return r;
  return { ...r, liked, likes: Math.max(0, r.likes + (liked ? 1 : -1)) };
}

function request(supabase: SupabaseClient, board: PostBoard, ids: Iterable<string>) {
  let set = queued.get(board);
  if (!set) queued.set(board, (set = new Set()));
  for (const id of ids) set.add(id);
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    void flush(supabase);
  }, 0);
}

async function flush(supabase: SupabaseClient) {
  const batches = [...queued];
  queued.clear();
  const askedAt = clock;
  await Promise.all(
    batches.flatMap(([board, ids]) => {
      const list = [...ids];
      const chunks = Array.from({ length: Math.ceil(list.length / 100) }, (_, i) => list.slice(i * 100, i * 100 + 100));
      return chunks.map(async (chunk) => {
        let got: Map<string, Reaction>;
        try {
          got = await fetchReactions(supabase, board, chunk);
        } catch {
          // 수 없이 둔다 (하트는 누를 수 없게 흐리게). 카드가 다시 화면에 나오면 다시 묻는다
          return;
        }
        const next = new Map(reactions);
        for (const [id, reaction] of got) {
          const key = keyOf(board, id);
          if ((touched.get(key) ?? 0) > askedAt) continue;
          const want = sending.get(key);
          next.set(key, want === undefined ? reaction : withLiked(reaction, want));
        }
        set(next);
      });
    }),
  );
}

function start(supabase: SupabaseClient) {
  if (started === supabase) return;
  started = supabase;
  // 로그인·로그아웃·처음 하트를 누르며 생긴 익명 계정: 하트 상태가 계정마다 달라서 보이는 글을 다시 묻는다.
  // 인증 알림 안에서 Supabase를 기다리면 멈출 수 있어 다음 차례로 미룬다 (request가 미룬다)
  supabase.auth.onAuthStateChange((_event, session) => {
    const id = session?.user.id ?? null;
    const changed = account !== undefined && id !== account;
    account = id;
    if (!changed) return;
    for (const key of reactions.keys()) {
      const [board, postId] = key.split(':') as [PostBoard, string];
      request(supabase, board, [postId]);
    }
  });
}

async function toggle(supabase: SupabaseClient, board: PostBoard, id: string): Promise<void> {
  const key = keyOf(board, id);
  const current = reactions.get(key);
  if (!current || sending.has(key)) return;
  const on = !current.liked;
  sending.set(key, on);
  touched.set(key, ++clock);
  patch(key, (r) => withLiked(r, on));
  try {
    if (on) await likePost(supabase, board, id);
    else await unlikePost(supabase, board, id);
  } catch (error) {
    patch(key, (r) => withLiked(r, !on));
    throw error;
  } finally {
    sending.delete(key);
  }
}

/** 댓글 창에서 댓글을 다 불러오거나 쓰고 지우고 좋아요한 뒤: 카드의 댓글 수와 돌아가며 보여 줄 댓글을 맞춘다 */
export function setComments(board: PostBoard, id: string, comments: PostComment[]) {
  const key = keyOf(board, id);
  touched.set(key, ++clock);
  patch(key, (r) => ({ ...r, comments: comments.length, previews: previewsOf(comments) }));
}

/** 글 하나의 좋아요·댓글 수. 화면에 나올 때마다 서버에 새로 묻는다 (그동안은 전에 받은 수) */
export function usePostReaction(board: PostBoard, id: string) {
  const supabase = useSupabase();
  const key = keyOf(board, id);
  const reaction = useSyncExternalStore(
    subscribe,
    () => reactions.get(key),
    () => undefined,
  );

  useEffect(() => {
    if (!supabase) return;
    start(supabase);
    request(supabase, board, [id]);
  }, [supabase, board, id]);

  return {
    /** Supabase가 연결돼 있지 않으면(개발 중) 좋아요·댓글을 숨긴다 */
    available: Boolean(supabase),
    /** 아직 못 받았으면 undefined */
    reaction,
    /** 실패하면 이유를 담아 throw (화면이 알린다) */
    toggleLike: () => (supabase ? toggle(supabase, board, id) : Promise.resolve()),
  };
}
