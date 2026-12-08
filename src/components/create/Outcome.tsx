'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { ShareNetworkIcon } from '@phosphor-icons/react';
import { OmokTalk } from '@/components/omok/OmokTalk';
import { toast } from '@/components/ui/Toast';
import { getTest, getTestResult } from '@/data/tests';
import { particle } from '@/lib/josa';
import { shareLink } from '@/lib/share';
import { canShareSong, sharedSongUrl } from '@/lib/sharedSong';
import { ButtonLink } from '@/components/ui/Button';
import type { ComposeOutcome } from '@/lib/storage/types';
import { isSharedNewcomer } from '@/lib/sharedTest';
import type { Song } from '@/lib/storage/types';
import { useApp, useStore } from '@/lib/storage/useApp';
import { EnterHomeButton } from '@/components/onboarding/EnterHomeButton';
import { SongCard } from './SongCard';

const noopSubscribe = () => () => {};

/** 테스트 결과로 만든 노래를 링크로 보낸다: 받은 사람은 결과 카드를 보며 이 노래를 듣고, 같은 테스트를 해 볼 수 있다 (/song). 테스트 결과 화면의 노래 카드도 쓴다 */
export async function shareSong(song: Song) {
  const url = sharedSongUrl(window.location.origin, song);
  if (!url || song.source.kind !== 'test') return;
  const test = getTest(song.source.testId);
  const result = test && getTestResult(test, song.source.resultId);
  // 링크를 열면 봉투에서 친구 결과부터 보니 '결과 확인하러 가기'로 이어 준다
  const head = result ? `나는 ‘${result.name}’${particle(result.name, '이/가')} 나왔어! 내 마음으로 만든 노래도 같이 보낼게 🎧` : '내 마음으로 만든 노래를 보낼게 🎧';
  const text = `${head}
👉 결과 확인하러 가기`;
  try {
    if ((await shareLink(url, text)) === 'copied') toast('노래 링크를 복사했어요. 친구에게 보내 보세요!');
  } catch {
    toast('링크를 보내지 못했어요.', { tone: 'error' });
  }
}

/** 마지막 작곡 결과: 완성된 곡 듣기 / 실패 이유 */
export function Outcome({ outcome }: { outcome: ComposeOutcome }) {
  const store = useStore();
  const allSongs = useApp((s) => s.songs) ?? [];
  // 공유 링크로 처음 온 사람: 글쓰기 대신 카카오로 로그인하고 홈으로 (돌아오면 첫 화면이 닉네임을 묻고 사용 안내가 이어진다)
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
  const shareable = songs.find(canShareSong);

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
      {/* 테스트 결과로 만든 노래: 결과 카드와 함께 노래를 친구에게 */}
      {shareable && (
        <button
          type="button"
          onClick={() => void shareSong(shareable)}
          className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-leaf-600/15 text-[15px] font-semibold text-leaf-600 active:brightness-95"
        >
          <ShareNetworkIcon size={22} aria-hidden />
          공유하기
        </button>
      )}
      {newcomer ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm text-taupe-500">홈은 카카오로 로그인하면 들어갈 수 있어요</p>
          <EnterHomeButton className="flex h-[52px] w-full items-center justify-center rounded-full bg-leaf-600 text-base font-semibold text-white active:brightness-95 disabled:opacity-60" />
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
      </div>
      )}
    </div>
  );
}
