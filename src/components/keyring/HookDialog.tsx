'use client';

import Image from 'next/image';
import { useState } from 'react';
import { LinkSimpleIcon, ShareFatIcon, XIcon } from '@phosphor-icons/react';
import { getMood } from '@/data/moods';
import { Button, ButtonLink } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import { track } from '@/lib/events';
import { hookCode, type KeyHook, pastHooks, periodLabel, SHARE_MIN, sharedHook, shareUrl } from '@/lib/keyrings';
import { useApp } from '@/lib/storage/useApp';
import { HookCardImage, useHookCard } from './HookCard';

/** 공유 창이 없는 PC에서: 카드 이미지를 내려받는다 */
function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * 후크 팝업 (오목이네 벽 후크를 누르면): 걸린 키링을 공유 카드로 보여 주고, 키링이 SHARE_MIN(3)개부터 공유할 수 있다.
 * 공유 = 카드 이미지 + 링크(/k). 아래에는 벽에서 빠진 지난 후크들
 */
export function HookDialog({ hook, onClose }: { hook: KeyHook; onClose: () => void }) {
  const [selected, setSelected] = useState(hook);
  const past = useApp((s) => pastHooks(s.moods)) ?? [];
  const nickname = useApp((s) => s.profile.nickname) ?? null;
  const count = selected.entries.length;
  const shared = count > 0 ? sharedHook(selected.entries) : null;
  const card = useHookCard(shared && hookCode(shared), nickname);
  const canShare = count >= SHARE_MIN;
  const title = nickname ? `${nickname}의 마음 키링` : '마음 키링';
  const period = shared ? periodLabel(shared.from, shared.to) : '';

  async function share() {
    if (!shared || !card || !canShare) return;
    const url = shareUrl(window.location.origin, shared, nickname);
    try {
      if (navigator.canShare?.({ files: [card.file] })) {
        await navigator.share({ files: [card.file], title, text: `${title} (${period})\n${url}` });
        track('hook_share', { count, method: 'image' });
      } else if (typeof navigator.share === 'function') {
        await navigator.share({ title, text: `${title} (${period})`, url });
        track('hook_share', { count, method: 'link' });
      } else {
        // 공유 창이 없는 PC: 카드는 내려받고 링크는 복사
        download(card.file);
        const copied = await copyText(url);
        toast(copied ? '카드 이미지를 저장하고 링크를 복사했어요.' : '카드 이미지를 저장했어요.');
        track('hook_share', { count, method: 'download' });
      }
    } catch (error) {
      // 공유 창에서 그냥 닫은 경우는 조용히 넘어간다
      if (error instanceof Error && error.name === 'AbortError') return;
      toast('공유하지 못했어요. 링크 복사를 써 주세요.', { tone: 'error' });
    }
  }

  async function copyLink() {
    if (!shared || !canShare) return;
    const url = shareUrl(window.location.origin, shared, nickname);
    if (await copyText(url)) {
      toast('링크를 복사했어요. 친구에게 보내 보세요.');
      track('hook_share', { count, method: 'copy' });
    } else {
      window.prompt('이 링크를 복사해 주세요', url);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hook-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5"
      onClick={onClose}
    >
      <div className="max-h-[88dvh] w-full max-w-[400px] overflow-y-auto rounded-3xl bg-bg p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2 px-1 pb-3">
          <div className="min-w-0">
            <h2 id="hook-dialog-title" className="text-lg font-bold text-cocoa-900">
              {selected.number}번째 후크
            </h2>
            <p className="mt-0.5 text-[13px] text-taupe-500">{count > 0 ? `${period} · 키링 ${count}개` : '아직 걸린 키링이 없어요'}</p>
          </div>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-xl text-taupe-500 active:bg-black/5"
          >
            <XIcon size={20} aria-hidden />
          </button>
        </div>

        {shared ? (
          <>
            <HookCardImage card={card} alt={`${title}: ${shared.moods.map((m) => getMood(m).label).join(', ')} 키링이 걸린 후크`} />
            <div className="mt-3 grid gap-2">
              <Button onClick={share} disabled={!canShare || !card}>
                <ShareFatIcon size={20} aria-hidden />이 후크 공유하기
              </Button>
              <Button variant="secondary" onClick={copyLink} disabled={!canShare}>
                <LinkSimpleIcon size={20} aria-hidden />
                링크 복사
              </Button>
            </div>
            {!canShare && (
              <p className="mt-2 text-center text-[13px] text-taupe-500">
                키링이 {SHARE_MIN}개 모이면 공유할 수 있어요 (지금 {count}개)
              </p>
            )}
          </>
        ) : (
          <div className="rounded-2xl bg-surface px-4 py-6 text-center">
            <p className="text-[15px] text-cocoa-900">오늘의 마음날씨를 고르면 키링이 하나 생겨서 여기에 걸려요.</p>
            <ButtonLink href="/today" className="mt-4 w-full">
              마음날씨 고르러 가기
            </ButtonLink>
          </div>
        )}

        {past.length > 0 && (
          <section aria-labelledby="past-hooks-title" className="mt-5">
            <h3 id="past-hooks-title" className="px-1 text-[15px] font-bold text-cocoa-900">
              지난 키링
            </h3>
            <ul className="mt-2 space-y-2">
              {past.map((h) => (
                <li key={h.number}>
                  <button
                    type="button"
                    aria-current={h.number === selected.number}
                    onClick={() => setSelected(h)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-cream-line bg-surface px-3 py-2 text-left aria-[current=true]:border-leaf-600 active:bg-black/5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-bold text-cocoa-900">{h.number}번째 후크</span>
                      <span className="block text-[12px] text-taupe-500">
                        {periodLabel(h.entries[0].day, h.entries[h.entries.length - 1].day)}
                      </span>
                    </span>
                    <span className="flex shrink-0 -space-x-1.5" aria-label={h.entries.map((e) => getMood(e.mood).label).join(', ')}>
                      {h.entries.map((e) => (
                        <Image key={e.day} src={getMood(e.mood).keyring} alt="" width={330} height={608} sizes="16px" className="h-auto w-4" />
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
