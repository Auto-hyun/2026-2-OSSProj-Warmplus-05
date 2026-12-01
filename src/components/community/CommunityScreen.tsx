'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CaretDownIcon, CaretRightIcon, PencilSimpleIcon } from '@phosphor-icons/react';
import { useAudio } from '@/components/audio/AudioProvider';
import { PageHeader } from '@/components/layout/PageHeader';
import { Omok } from '@/components/omok/Omok';
import { Button, ButtonLink } from '@/components/ui/Button';
import { listPosts, PAGE_SIZE, type Post } from '@/lib/community';
import { cn } from '@/lib/cn';
import { groupByDay, questionForDay, questionFriendForDay } from '@/lib/dailyQuestion';
import { formatKoreanDate } from '@/lib/date';
import { useSupabase } from '@/lib/supabase/useSupabase';
import { useToday } from '@/lib/useToday';
import { FreeBoard } from './FreeBoard';
import { NeedsSupabase } from './NeedsSupabase';
import { PostCard } from './PostCard';

type Feed = { status: 'loading' } | { status: 'error' } | { status: 'ready'; posts: Post[]; more: boolean };

/** 게시판 탭: 자유게시판(Supabase, 제목·내용 글) / 오늘의 질문(Supabase, 노래 BGM 글, 분류 없이 전체). 주소 ?board=free */
const BOARDS = [
  { value: 'free', label: '자유게시판', href: '/community?board=free' },
  { value: 'plaza', label: '오늘의 질문', href: '/community' },
] as const;

const INTRO = {
  plaza: { title: '이야기 광장', lead: '오늘의 마음을 나눠요.', lines: ['작은 이야기들도 괜찮아요.', '함께 나누면, 더 따뜻해져요.'] },
  free: { title: '자유게시판', lead: '무엇이든 편하게 적어요.', lines: ['고민도, 수다도 좋아요.', '서로 다정하게 나눠요.'] },
};

/** 이야기 광장 (Figma): 자유게시판과 오늘의 질문 */
export function CommunityScreen() {
  const board = useSearchParams().get('board') === 'free' ? 'free' : 'plaza';
  const supabase = useSupabase();
  const { current } = useAudio();
  const [feed, setFeed] = useState<Feed>({ status: 'loading' });
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const today = useToday();

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    listPosts(supabase)
      .then((posts) => !cancelled && setFeed({ status: 'ready', posts, more: posts.length === PAGE_SIZE }))
      .catch(() => !cancelled && setFeed({ status: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [supabase, attempt]);

  async function loadMore() {
    if (!supabase || feed.status !== 'ready' || loadingMore) return;
    setLoadingMore(true);
    try {
      const older = await listPosts(supabase, feed.posts[feed.posts.length - 1].createdAt);
      setFeed({ status: 'ready', posts: [...feed.posts, ...older], more: older.length === PAGE_SIZE });
    } catch {
      // 버튼이 그대로 남아 다시 누를 수 있다
    } finally {
      setLoadingMore(false);
    }
  }

  let body;
  if (supabase === null) body = <NeedsSupabase />;
  else if (supabase === undefined || feed.status === 'loading')
    body = (
      <div aria-label="글을 불러오는 중" className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-36 animate-pulse rounded-[24px] bg-line/60" />
        ))}
      </div>
    );
  else if (feed.status === 'error')
    body = (
      <div className="flex flex-col items-center rounded-[24px] border border-cream-line bg-surface px-5 py-8 text-center">
        <Omok pose="search" height={90} />
        <p className="mt-4 font-bold text-cocoa-900">글을 불러오지 못했어요</p>
        <Button
          variant="secondary"
          onClick={() => {
            setFeed({ status: 'loading' });
            setAttempt((n) => n + 1);
          }}
          className="mt-4"
        >
          다시 불러오기
        </Button>
      </div>
    );
  else if (feed.posts.length === 0)
    body = (
      <div className="flex flex-col items-center rounded-[24px] border border-cream-line bg-surface px-5 py-8 text-center">
        <Omok pose="lie" height={60} />
        <p className="mt-4 font-bold text-cocoa-900">아직 올라온 이야기가 없어요</p>
        <ButtonLink href="/community/write" className="mt-5 w-full rounded-full! bg-leaf-600! text-white!">
          첫 글 쓰기
        </ButtonLink>
      </div>
    );
  else {
    // 오늘 답변은 펼쳐서, 지난 날의 답변은 날짜(질문)별로 묶어 접어 둔다
    const groups = groupByDay(feed.posts);
    const todayGroup = groups.find((g) => g.day === today);
    const past = groups.filter((g) => g.day !== today);
    body = (
      <>
        <section aria-label="오늘의 답변" className="space-y-3">
          <h3 className="px-1 text-sm font-bold text-cocoa-900">
            오늘의 답변 <span className="text-taupe-500">{todayGroup?.posts.length ?? 0}</span>
          </h3>
          {todayGroup ? (
            <ul className="space-y-3">
              {todayGroup.posts.map((post) => (
                <li key={post.id}>
                  <PostCard post={post} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-[24px] border border-dashed border-cream-line px-4 py-6 text-center text-sm text-taupe-500">
              아직 오늘 질문에 답한 사람이 없어요.
              <br />위 질문을 눌러 첫 이야기를 들려주세요.
            </p>
          )}
        </section>

        {past.length > 0 && (
          <section aria-label="지난 질문" className="space-y-2.5">
            <h3 className="px-1 pt-2 text-sm font-bold text-cocoa-900">지난 질문</h3>
            {past.map((g) => (
              <details key={g.day} className="group rounded-[24px] border border-cream-line bg-surface shadow-[0_6px_18px_rgba(75,46,32,0.05)]">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-taupe-500">{formatKoreanDate(g.day)}</span>
                    <span className="mt-0.5 block text-[15px] leading-snug font-bold break-keep text-cocoa-900">{g.question}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-leaf-600/15 px-2 py-0.5 text-xs font-semibold text-leaf-600">답변 {g.posts.length}</span>
                  <CaretDownIcon size={16} className="shrink-0 text-taupe-500 transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <ul className="space-y-3 border-t border-cream-line p-3">
                  {g.posts.map((post) => (
                    <li key={post.id}>
                      <PostCard post={post} />
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </section>
        )}
        {feed.more && (
          <Button variant="secondary" onClick={loadMore} disabled={loadingMore} className="w-full rounded-full! border-cream-line!">
            {loadingMore ? '불러오는 중…' : '더 보기'}
          </Button>
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader title="이야기 광장" align="left" />
      <div className="space-y-4 px-4 pb-6">
        {/* 소개 + 광장 그림 */}
        <section className="relative -mx-4 h-[150px] px-5 pt-2">
          <div className="relative z-10 max-w-[58%]">
            <p className="mt-1.5 text-[15px] font-bold text-cocoa-900">{INTRO[board].lead}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-taupe-500">
              {INTRO[board].lines[0]}
              <br />
              {INTRO[board].lines[1]}
            </p>
          </div>
          <Image src="/village/screens/plaza-hero.webp" alt="" width={523} height={342} preload sizes="240px" className="absolute -top-3 right-0 h-auto w-[232px] [mask-image:linear-gradient(to_right,transparent,#000_18%),linear-gradient(to_top,transparent,#000_18%)] [mask-composite:intersect]" />
        </section>

        <nav aria-label="게시판" className="flex rounded-[17px] border border-cream-line bg-bg p-1">
          {BOARDS.map((b) => (
            <Link
              key={b.value}
              href={b.href}
              replace
              scroll={false}
              aria-current={board === b.value ? 'page' : undefined}
              className={cn(
                'inline-flex h-10 flex-1 items-center justify-center rounded-[14px] text-[15px] font-bold transition-colors',
                board === b.value ? 'bg-leaf-600 text-white' : 'text-taupe-500 active:bg-black/5',
              )}
            >
              {b.label}
            </Link>
          ))}
        </nav>

        {board === 'free' && <FreeBoard />}

        {/* 오늘의 질문: 날마다 바뀌는 캐릭터가 말풍선으로 질문을 던진다. 누르면 답하는 글쓰기로 (이 탭엔 떠 있는 글쓰기 버튼이 없다) */}
        {board === 'plaza' && supabase && today && (
          <Link
            href="/community/write"
            aria-label={`오늘의 질문에 답하기: ${questionForDay(today)}`}
            className="flex items-end gap-1.5 transition-transform active:scale-[0.98]"
          >
            <Image
              src={`/village/question/${questionFriendForDay(today)}.webp`}
              alt=""
              width={300}
              height={320}
              sizes="96px"
              draggable={false}
              className="h-[104px] w-[96px] shrink-0 object-contain select-none [filter:drop-shadow(0_6px_8px_rgba(80,55,20,0.18))]"
            />
            <span className="relative mb-5 min-w-0 flex-1 rounded-[22px] border border-cream-line bg-surface px-4 py-3 shadow-[0_6px_18px_rgba(75,46,32,0.06)]">
              {/* 말풍선 꼬리 (캐릭터 쪽) */}
              <span aria-hidden className="absolute bottom-4 -left-[7px] size-3.5 rotate-45 border-b border-l border-cream-line bg-surface" />
              <span className="block text-xs font-bold text-leaf-600">오늘의 질문</span>
              <span className="mt-0.5 block text-base leading-snug font-bold break-keep text-cocoa-900">{questionForDay(today)}</span>
              <span className="mt-1 flex items-center gap-0.5 text-[13px] text-taupe-500">
                눌러서 내 이야기 들려주기
                <CaretRightIcon size={14} aria-hidden />
              </span>
            </span>
          </Link>
        )}

        {board === 'plaza' && body}
      </div>

      {/* 떠 있는 글쓰기 버튼 (재생 바가 뜨면 그 위로) */}
      {(board === 'free' || supabase) && (
        <div
          className={cn(
            'pointer-events-none fixed inset-x-0 z-30 mx-auto flex max-w-[480px] justify-end px-4',
            current ? 'bottom-[calc(env(safe-area-inset-bottom)+156px)]' : 'bottom-[calc(env(safe-area-inset-bottom)+92px)]',
          )}
        >
          <Link
            href={board === 'free' ? '/community/free/write' : '/community/write'}
            className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full bg-leaf-600 px-5 text-[15px] font-bold text-white shadow-[0_8px_20px_rgba(60,85,55,0.3)] transition-transform active:scale-95"
          >
            <PencilSimpleIcon size={18} aria-hidden />
            글쓰기
          </Link>
        </div>
      )}
    </>
  );
}
