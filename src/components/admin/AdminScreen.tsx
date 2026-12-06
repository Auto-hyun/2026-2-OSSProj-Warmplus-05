'use client';

import { useState } from 'react';
import { ArrowClockwiseIcon, LockSimpleIcon } from '@phosphor-icons/react';
import { AppBar } from '@/components/layout/AppBar';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import {
  ADMIN_DENIED_MESSAGE,
  loadDashboard,
  loadReportQueue,
  loadSongTasks,
  resolveReport,
  summarizeReasons,
  type AdminDashboard,
  type AdminItem,
  type AdminSongTasks,
} from '@/lib/admin';
import { timeAgo } from '@/lib/date';
import type { MusicMode } from '@/lib/music/types';
import { reasonLabel } from '@/lib/reports';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminSongsView } from './AdminSongsView';

/**
 * 숨은 관리자 화면: 마음 마을 왼쪽 위 나무 아래 큰 돌을 세 번 누르면 온다.
 * 비밀번호를 넣으면 신고가 들어온 글을 보고 '문제없음'(가렸던 글은 다시 보임) 또는 '글 삭제'로 처리한다.
 * 대시보드 탭에서는 이용 기록(events)을 모은 숫자를 본다 (팀 기기는 뺌).
 * 작곡 탭에서는 실시간 작곡이 켜져 있는지와 성공·실패 기록, 실패한 까닭을 본다.
 * 비밀번호는 서버가 매번 확인하고, 화면에서는 메모리에만 둔다 (새로고침하거나 잠그면 다시 넣는다)
 */
export function AdminScreen() {
  const supabase = useSupabase();
  const [input, setInput] = useState('');
  const [password, setPassword] = useState<string | null>(null);
  const [items, setItems] = useState<AdminItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'reports' | 'dashboard' | 'songs'>('reports');
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [songs, setSongs] = useState<{ tasks: AdminSongTasks; mode: MusicMode | null } | null>(null);

  function lock(message: string | null = null) {
    setPassword(null);
    setItems([]);
    setDashboard(null);
    setSongs(null);
    setError(message);
  }

  async function load(pass: string) {
    if (!supabase || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await loadReportQueue(supabase, pass);
      if (result.status === 'ok') {
        setPassword(pass);
        setItems(result.items);
        setInput('');
      } else lock(ADMIN_DENIED_MESSAGE[result.status]);
    } catch (e) {
      setError(e instanceof Error ? e.message : '신고 목록을 불러오지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function openDashboard(pass: string) {
    if (!supabase || busy) return;
    setTab('dashboard');
    setBusy(true);
    setError(null);
    try {
      const result = await loadDashboard(supabase, pass);
      if (result.status === 'ok') setDashboard(result);
      else lock(ADMIN_DENIED_MESSAGE[result.status]);
    } catch (e) {
      setError(e instanceof Error ? e.message : '대시보드를 불러오지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function openSongs(pass: string) {
    if (!supabase || busy) return;
    setTab('songs');
    setBusy(true);
    setError(null);
    try {
      // 지금 서버가 실시간 작곡을 하는지는 작곡 API가 안다. 알아내지 못해도 기록은 보여 준다
      const mode = fetch('/api/songs')
        .then((res) => res.json())
        .then((body: { mode?: MusicMode }) => body.mode ?? null)
        .catch(() => null);
      const result = await loadSongTasks(supabase, pass);
      if (result.status === 'ok') setSongs({ tasks: result, mode: await mode });
      else lock(ADMIN_DENIED_MESSAGE[result.status]);
    } catch (e) {
      setError(e instanceof Error ? e.message : '작곡 기록을 불러오지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function resolve(item: AdminItem, action: 'keep' | 'delete') {
    if (!supabase || !password) return;
    const target = item.board === 'comments' ? '댓글' : '글';
    if (action === 'delete' && !window.confirm(`이 ${target}을 지울까요? 되돌릴 수 없어요.`)) return;
    try {
      const status = await resolveReport(supabase, password, item, action);
      if (status !== 'ok') return lock(ADMIN_DENIED_MESSAGE[status]);
      setItems((list) => list.filter((i) => i.id !== item.id));
      toast(action === 'delete' ? `${target}을 지웠어요.` : item.hiddenAt ? `${target}을 다시 보이게 했어요.` : '문제없음으로 처리했어요.');
    } catch (e) {
      toast(e instanceof Error ? e.message : '처리하지 못했어요.', {
        tone: 'error',
      });
    }
  }

  return (
    <>
      <AppBar
        title="관리자"
        backHref="/map"
        right={
          password !== null && (
            <>
              <button
                type="button"
                aria-label="새로고침"
                onClick={() => (tab === 'dashboard' ? openDashboard(password) : tab === 'songs' ? openSongs(password) : load(password))}
                disabled={busy}
                className="grid size-11 place-items-center rounded-full text-cocoa-900 active:bg-black/5"
              >
                <ArrowClockwiseIcon size={22} aria-hidden />
              </button>
              <button type="button" aria-label="잠그기" onClick={() => lock()} className="grid size-11 place-items-center rounded-full text-cocoa-900 active:bg-black/5">
                <LockSimpleIcon size={22} aria-hidden />
              </button>
            </>
          )
        }
      />
      <div className="px-4 pb-16">
        {supabase === null ? (
          <p className="pt-10 text-center text-sm text-taupe-500">Supabase 설정이 없어서 열 수 없어요.</p>
        ) : password === null ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (input) void load(input);
            }}
            className="flex flex-col items-center pt-10 text-center"
          >
            <p className="font-bold text-cocoa-900">운영진만 들어올 수 있어요</p>
            <label className="mt-5 w-full">
              <span className="sr-only">관리자 비밀번호</span>
              <input
                type="password"
                autoComplete="current-password"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="관리자 비밀번호"
                className="h-12 w-full rounded-2xl border border-cream-line bg-surface px-4 text-base text-cocoa-900"
              />
            </label>
            {error && (
              <p role="alert" className="mt-2 text-sm text-danger">
                {error}
              </p>
            )}
            <Button type="submit" disabled={!input || busy || !supabase} className="mt-4 w-full">
              {busy ? '확인하는 중…' : '들어가기'}
            </Button>
          </form>
        ) : (
          <>
            <div role="tablist" aria-label="관리자 메뉴" className="mb-3 flex gap-1 rounded-full bg-cream p-1">
              {(
                [
                  ['reports', '신고'],
                  ['dashboard', '대시보드'],
                  ['songs', '작곡'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => {
                    if (id === 'dashboard' && !dashboard) void openDashboard(password);
                    else if (id === 'songs' && !songs) void openSongs(password);
                    else setTab(id);
                  }}
                  className={`h-10 flex-1 rounded-full text-sm font-semibold ${tab === id ? 'bg-leaf-600 text-white' : 'text-taupe-500'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {tab === 'dashboard' ? (
              <>
                {error && (
                  <p role="alert" className="mt-2 text-sm text-danger">
                    {error}
                  </p>
                )}
                {dashboard ? <AdminDashboardView data={dashboard} /> : !error && <p className="py-12 text-center text-sm text-taupe-500">불러오는 중…</p>}
              </>
            ) : tab === 'songs' ? (
              <>
                {error && (
                  <p role="alert" className="mt-2 text-sm text-danger">
                    {error}
                  </p>
                )}
                {songs ? (
                  <AdminSongsView data={songs.tasks} mode={songs.mode} />
                ) : (
                  !error && <p className="py-12 text-center text-sm text-taupe-500">불러오는 중…</p>
                )}
              </>
            ) : (
              <ReportQueue items={items} error={error} onResolve={resolve} />
            )}
          </>
        )}
      </div>
    </>
  );
}

/** 신고 탭: 처리할 신고 수, 글·댓글 하위 탭(각각 몇 건인지), 고른 쪽의 신고 목록 (가려진 것이 먼저) */
function ReportQueue({ items, error, onResolve }: { items: AdminItem[]; error: string | null; onResolve: (item: AdminItem, action: 'keep' | 'delete') => void }) {
  const [kind, setKind] = useState<'posts' | 'comments'>('posts');
  const posts = items.filter((i) => i.board !== 'comments');
  const comments = items.filter((i) => i.board === 'comments');
  const shown = kind === 'posts' ? posts : comments;

  return (
    <>
      <p className="pt-2 text-[15px] font-bold text-cocoa-900">
        처리할 신고 <span className="text-leaf-600">{items.length}</span>건
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <div role="tablist" aria-label="신고 종류" className="mt-3 flex gap-1">
        {(
          [
            ['posts', '글', posts.length],
            ['comments', '댓글', comments.length],
          ] as const
        ).map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={kind === id}
            onClick={() => setKind(id)}
            className={`h-9 rounded-full px-4 text-sm font-semibold ${kind === id ? 'bg-leaf-600/15 text-leaf-600' : 'text-taupe-500 active:bg-black/5'}`}
          >
            {label} <span className="tabular-nums">{count}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="py-12 text-center text-sm text-taupe-500">처리할 {kind === 'posts' ? '글' : '댓글'} 신고가 없어요.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {shown.map((item) => (
            <li key={item.id}>
              <ReportedPost item={item} onResolve={(action) => onResolve(item, action)} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const BOARD_LABEL: Record<AdminItem['board'], string> = { posts: '오늘의 질문', free_posts: '자유게시판', comments: '댓글' };

/** 신고된 글이나 댓글 하나: 어디 것인지(댓글이면 달린 글), 가려졌는지, 내용, 신고 이유와 적힌 내용, 처리 버튼 */
function ReportedPost({ item, onResolve }: { item: AdminItem; onResolve: (action: 'keep' | 'delete') => void }) {
  const memos = item.reports.filter((r) => r.memo);

  return (
    <article className="rounded-[24px] border border-cream-line bg-surface p-4">
      <p className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="rounded-md bg-cream px-1.5 py-0.5 font-semibold text-taupe-500">{BOARD_LABEL[item.board]}</span>
        {item.hiddenAt ? (
          <span className="rounded-md bg-peach-200 px-1.5 py-0.5 font-semibold text-cocoa-900">자동으로 가려짐</span>
        ) : (
          <span className="rounded-md bg-leaf-600/15 px-1.5 py-0.5 font-semibold text-leaf-600">보이는 중</span>
        )}
        <span className="font-bold text-danger">신고 {item.reports.length}건</span>
      </p>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="truncate text-sm font-bold text-cocoa-900">{item.nickname}</span>
        <time dateTime={item.createdAt} className="shrink-0 text-xs text-taupe-500">
          {timeAgo(item.createdAt)}
        </time>
      </p>
      {item.title && <h3 className="mt-2 text-[15px] font-bold break-words text-cocoa-900">{item.title}</h3>}
      {item.topic && <p className="mt-2 text-[13px] text-taupe-500">질문: {item.topic}</p>}
      {item.parent && <p className="mt-2 truncate text-[13px] text-taupe-500">달린 글: {item.parent}</p>}
      <p className="mt-1.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-cocoa-900">{item.content}</p>

      <div className="mt-3 rounded-2xl bg-cream px-3 py-2.5 text-[13px] text-cocoa-900">
        <p className="font-semibold">{summarizeReasons(item.reports, item.board)}</p>
        {memos.length > 0 && (
          <ul className="mt-1.5 space-y-1 text-taupe-500">
            {memos.map((r) => (
              <li key={r.createdAt + r.memo} className="break-words">
                “{r.memo}” <span className="text-xs">· {reasonLabel(r.reason, item.board)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <Button variant="secondary" onClick={() => onResolve('keep')} className="h-11 flex-1 text-sm">
          {item.hiddenAt ? '다시 보이기' : '문제없음'}
        </Button>
        <Button variant="secondary" onClick={() => onResolve('delete')} className="h-11 flex-1 text-sm text-danger!">
          {item.board === 'comments' ? '댓글 삭제' : '글 삭제'}
        </Button>
      </div>
    </article>
  );
}
