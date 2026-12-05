'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { OmokTalk } from '@/components/omok/OmokTalk';
import { Button, ButtonLink } from '@/components/ui/Button';
import type { ComposeOutcome } from '@/lib/storage/types';
import { isSharedNewcomer } from '@/lib/sharedTest';
import { useApp, useStore } from '@/lib/storage/useApp';
import { SongCard } from './SongCard';

const noopSubscribe = () => () => {};

/** 마지막 작곡 결과: 완성된 곡 듣기 / 실패 이유 */
export function Outcome({ outcome }: { outcome: ComposeOutcome }) {
  const store = useStore();
  const allSongs = useApp((s) => s.songs) ?? [];
  // 공유 링크로 처음 온 사람: 글쓰기 대신 앱을 시작하게 (홈에서 닉네임을 정하고 사용 안내가 이어진다)
  const newcomer = useSyncExternalStore(noopSubscribe, isSharedNewcomer, () => false);

  if ('error' in outcome) {
    return (
      <OmokTalk
        pose="lie"
        line={outcome.error}
        replies={[{ label: '다시 만들기', onSelect: () => store.dismissOutcome(), primary: true }]}
        className="pt-4"
      />
    );
  }

  const songs = outcome.songIds.map((id) => allSongs.find((s) => s.id === id)).filter((s) => s !== undefined);
  const temporary = songs.some((s) => s.temporary);

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center pt-1">
        <p
          aria-live="polite"
          className="relative animate-[omok-pop_0.2s_ease-out] rounded-2xl border border-cream-line bg-surface px-4 py-2 text-[15px] font-bold text-cocoa-900"
        >
          짠! 노래가 완성됐어 ♪
          <span aria-hidden className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-r border-b border-cream-line bg-surface" />
        </p>
      </div>
      {/* 노래를 만든 감정 갈래의 친구가 노래 카드에서 완성을 알린다 */}
      {songs.map((song) => (
        <SongCard key={song.id} song={song} />
      ))}
      <p className="text-center text-[13px] leading-relaxed text-taupe-500">
        마음에 드는 노래를 <b className="text-leaf-600">저장</b>하면 내 기록의 내 노래에 남아요.
        <br />
        저장하지 않은 노래는 새 노래를 만들면 사라져요.
      </p>
      {temporary && (
        <p className="rounded-2xl bg-line px-4 py-3 text-sm leading-relaxed text-ink-600">
          저장하지 못해서 2주 뒤에는 들을 수 없어요.
        </p>
      )}
      {newcomer ? (
        <div className="flex flex-col items-center gap-3">
          <ButtonLink href="/" className="w-full rounded-full! bg-leaf-600! text-white!">
            온사이드 아웃 시작하기
          </ButtonLink>
          <Link href="/tests" className="text-sm text-taupe-500 underline underline-offset-2">
            다른 테스트도 해 보기 ›
          </Link>
        </div>
      ) : (
      <div className="flex flex-col gap-2">
        {songs.length > 0 && (
          <ButtonLink href={`/community/free/write?song=${encodeURIComponent(songs[0].id)}`} className="rounded-full! bg-leaf-600! text-white!">
            이 노래와 함께 글쓰기
          </ButtonLink>
        )}
        <Button variant="secondary" onClick={() => store.dismissOutcome()} className="rounded-full! border-cream-line!">
          새 노래 만들기
        </Button>
      </div>
      )}
    </div>
  );
}
