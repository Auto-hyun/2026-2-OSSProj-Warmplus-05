'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { CaretRightIcon, MusicNotesSimpleIcon } from '@phosphor-icons/react';
import { AppBar } from '@/components/layout/AppBar';
import { PageHeader } from '@/components/layout/PageHeader';
import { MapButton } from '@/components/ui/RoundButton';
import { isSharedNewcomer } from '@/lib/sharedTest';
import { useApp } from '@/lib/storage/useApp';
import { Composing } from './Composing';
import { NewcomerIntro } from './NewcomerIntro';
import { Outcome } from './Outcome';
import { TestMethod } from './TestMethod';
import { useCompose } from './useCompose';
import { WordMethod } from './WordMethod';

type Method = 'test' | 'words';

const noopSubscribe = () => () => {};
/** 공유 링크로 처음 온 사람에게 소개를 이미 보여 줬는지 (이 탭에서 한 번) */
const INTRO_KEY = 'omok:newcomer-intro';
function introSeen(): boolean {
  try {
    return sessionStorage.getItem(INTRO_KEY) !== null;
  } catch {
    return true;
  }
}

/** image: 카드 아래 미리보기 자리를 채우는 가로 그림 (3:1, public/village/screens) */
const METHODS: { value: Method; title: string; hint: string; image: string }[] = [
  { value: 'test', title: '심리테스트로 만들기', hint: '내 마음을 알아보고 어울리는 노래를 만나요.', image: '/village/screens/create-test.webp' },
  { value: 'words', title: '감정 단어로 만들기', hint: '지금 떠오르는 단어부터 골라볼까요.', image: '/village/screens/create-words.webp' },
];

/** 첫 화면에서 각 방법을 누르면 가는 곳: 심리테스트는 마음 탐색 숲으로 (테스트 시작 화면에서 지난 결과로도 바로 만들 수 있다) */
const METHOD_HREF: Record<Method, string> = { test: '/tests', words: '/create?method=words' };

/** 탭 2: 심리테스트 유형 또는 감정 단어로 노래 만들기 */
export function CreateScreen() {
  const params = useSearchParams();
  const pending = useApp((s) => s.pending[0] ?? null);
  const outcome = useApp((s) => s.outcome);
  // 방금 맡긴(또는 완성된) 노래의 재료: 처음 온 사람 소개 화면에 같은 작곡 친구를 띄운다
  const lastSong = useApp((s) => {
    if (s.pending[0]) return s.pending[0];
    const id = s.outcome && 'songIds' in s.outcome ? s.outcome.songIds[0] : undefined;
    return s.songs.find((song) => song.id === id) ?? null;
  });
  // 고른 방법은 주소(?method=)에 둬서, 뒤로 가기로 방법 고르기 화면에 돌아온다
  const param = params.get('method');
  const method: Method | null = param === 'test' || param === 'words' ? param : null;
  // 작곡 중·완성 화면은 ?view=song에서만 (작곡을 맡기면 그리로 간다). 첫 화면과 방법 화면은 지난 결과가 있어도 그대로 보인다.
  // 방금 만든 노래는 내 기록 · 내 노래 맨 위에도 있다 (보라색 버튼에 빨간 점)
  const songView = params.get('view') === 'song';
  const { busy, compose } = useCompose();
  // 공유 링크로 처음 온 사람: 노래를 기다리는 동안 이곳을 소개한다 (NewcomerIntro)
  const newcomer = useSyncExternalStore(noopSubscribe, () => isSharedNewcomer() && !introSeen(), () => false);
  const [introDone, setIntroDone] = useState(false);
  function finishIntro() {
    try {
      sessionStorage.setItem(INTRO_KEY, '1');
    } catch {}
    setIntroDone(true);
  }

  let body;
  if (pending === undefined || outcome === undefined) body = <div className="h-80" />;
  else if (songView && newcomer && !introDone && (pending || outcome)) body = <NewcomerIntro source={lastSong?.source ?? null} title={lastSong?.title ?? null} ready={!pending && Boolean(outcome)} onDone={finishIntro} />;
  else if (songView && pending) body = <Composing pending={pending} />;
  else if (songView && outcome) body = <Outcome outcome={outcome} />;
  else if (method === 'test')
    body = <TestMethod picked={{ testId: params.get('test'), resultId: params.get('result') }} busy={busy} onCompose={compose} />;
  else if (method === 'words') body = <WordMethod busy={busy} onCompose={compose} />;
  else return <CreateLanding />;

  return (
    <>
      {/* 방법을 고른 뒤부터는 공방 안쪽: 오른쪽 위 지도로 마음 마을에 바로 간다 */}
      <AppBar title="노래 만들기" backHref="/create" right={<MapButton />} />
      <div className="space-y-4 px-4">{body}</div>
    </>
  );
}

/** 음악 공방 첫 화면 (Figma): 공방 그림, 소개, 만드는 방법 두 가지 */
function CreateLanding() {
  // 스크롤 없이 한 화면: 아래 탭 바만큼 비우고, 공방 그림이 남는 높이에 맞춰 줄어든다.
  // 그림이 다 줄어도 모자라는 짧은 화면(작은 아이폰 Safari, 가로 화면)에서는 잘리지 않고 이 안에서 스크롤된다
  return (
    <section className="-mb-44 flex h-dvh flex-col overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+76px)]">
      <PageHeader title="음악 공방" />
      <div className="relative -mt-1 min-h-0 flex-1">
        <Image src="/village/screens/create-hero.webp" alt="" fill preload sizes="480px" className="object-contain object-bottom" />
      </div>
      <div className="shrink-0 px-4 pb-4">
        <h2 className="mt-2 text-center text-[21px] font-bold text-cocoa-900">내 마음이 노래가 되는 곳</h2>
        <p className="mt-1.5 text-center text-[13px] leading-relaxed text-taupe-500">지금 이 순간의 마음을 음악으로 표현해 보세요.</p>

        <div className="mt-5 space-y-3">
          {METHODS.map((m) => (
            <Link
              key={m.value}
              href={METHOD_HREF[m.value]}
              className="block rounded-[18px] border border-cream-line bg-surface p-4 transition-transform active:scale-[0.98]"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-cocoa-900">{m.title}</span>
                <CaretRightIcon size={18} className="shrink-0 text-taupe-500" aria-hidden />
              </span>
              <span className="mt-1 block text-[13px] leading-relaxed text-taupe-500">{m.hint}</span>
              {/* 미리보기 자리를 그림으로 채운다. 그림 모서리의 흰색은 둥근 모서리로 잘라 낸다 */}
              <span className="mt-3 block overflow-hidden rounded-2xl">
                <Image src={m.image} alt="" width={1200} height={400} sizes="480px" draggable={false} className="block h-auto w-full select-none" />
              </span>
            </Link>
          ))}
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-cocoa-900">
          <MusicNotesSimpleIcon size={16} aria-hidden />
          만든 노래는 내 기록에서 다시 들을 수 있어요.
        </p>
      </div>
    </section>
  );
}
