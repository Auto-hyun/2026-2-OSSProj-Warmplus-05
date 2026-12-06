'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SirenIcon, XIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { reasonLabel, REPORT_MEMO_MAX, REPORT_REASONS, reportMessage, reportPost, type ReportBoard, type ReportReason } from '@/lib/reports';
import { currentUserId } from '@/lib/supabase/browser';
import { useSupabase } from '@/lib/supabase/useSupabase';

type Target = { board: ReportBoard; postId: string };

/** 글 카드의 신고 버튼: 남의 글에만 보인다 (내 계정을 확인하기 전에는 숨겨 둔다). 누르면 신고 시트가 올라온다 */
export function ReportButton({ board, postId, ownerId }: Target & { ownerId: string }) {
  const supabase = useSupabase();
  const [myId, setMyId] = useState<string | null>();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    currentUserId(supabase)
      .then((id) => !cancelled && setMyId(id))
      .catch(() => !cancelled && setMyId(null));
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  if (!supabase || myId === undefined || myId === ownerId) return null;

  return (
    <>
      <button
        type="button"
        aria-label="신고하기"
        onClick={() => setOpen(true)}
        className="grid size-9 shrink-0 place-items-center rounded-full text-taupe-500 active:bg-black/5"
      >
        <SirenIcon size={18} aria-hidden />
      </button>
      {open && <ReportSheet board={board} postId={postId} onClose={() => setOpen(false)} />}
    </>
  );
}

/** 신고 시트: 이유를 하나 고르고(필수), 자세한 내용은 적고 싶을 때만. 댓글 신고(board 'comments')에서도 쓴다 */
export function ReportSheet({ board, postId, onClose }: Target & { onClose: () => void }) {
  const supabase = useSupabase();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [memo, setMemo] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit() {
    if (!supabase || !reason || sending) return;
    setSending(true);
    try {
      toast(reportMessage(await reportPost(supabase, { board, postId, reason, memo }), board));
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : '신고하지 못했어요.', { tone: 'error' });
      setSending(false);
    }
  }

  // 시트는 body에 띄운다. 그래도 React 이벤트는 카드 쪽으로 올라가므로, 지난 질문 창 같은 바깥 창이 눌린 줄 알고 닫히지 않게 여기서 멈춘다
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={board === 'comments' ? '댓글 신고하기' : '글 신고하기'} className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-5" onClick={(e) => e.stopPropagation()}>
      <div aria-hidden onClick={onClose} className="absolute inset-0 touch-none bg-black/40" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="relative max-h-dvh w-full max-w-[480px] overflow-y-auto overscroll-contain rounded-t-[28px] bg-bg px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-cocoa-900">신고하기</h2>
            <p className="mt-0.5 text-[13px] text-taupe-500">신고한 사람은 {board === 'comments' ? '댓글 쓴 사람' : '글쓴이'}에게 알리지 않아요.</p>
          </div>
          <button type="button" aria-label="닫기" onClick={onClose} className="-mr-2 grid size-9 shrink-0 place-items-center rounded-xl text-taupe-500 active:bg-black/5">
            <XIcon size={20} aria-hidden />
          </button>
        </div>

        <fieldset className="mt-4">
          <legend className="text-sm font-semibold text-cocoa-900">어떤 점이 불편했나요?</legend>
          <div className="mt-2 space-y-2">
            {REPORT_REASONS.map((r) => (
              <label
                key={r.value}
                className={cn(
                  'flex h-12 items-center gap-3 rounded-2xl border px-4 text-[15px] text-cocoa-900 transition-colors',
                  reason === r.value ? 'border-leaf-600 bg-leaf-600/10 font-bold' : 'border-cream-line bg-surface',
                )}
              >
                <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="size-4 accent-leaf-600" />
                {reasonLabel(r.value, board)}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="mt-4 block">
          <span className="text-sm font-semibold text-cocoa-900">
            자세한 내용 <span className="font-normal text-taupe-500">(선택)</span>
          </span>
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            maxLength={REPORT_MEMO_MAX}
            rows={3}
            placeholder="어떤 점이 불편했는지 적어 주면 확인할 때 도움이 돼요."
            className="mt-1.5 w-full resize-none rounded-2xl border border-cream-line bg-surface px-4 py-3 text-base leading-relaxed text-cocoa-900"
          />
        </label>
        <p className="text-right text-xs text-taupe-500">
          {memo.length}/{REPORT_MEMO_MAX}
        </p>

        <div className="mt-3 flex gap-2">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            취소
          </Button>
          <Button type="submit" disabled={!reason || sending} className="flex-1">
            {sending ? '보내는 중…' : '신고하기'}
          </Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
