'use client';

import { useRouter } from 'next/navigation';
import { useLayoutEffect, useState } from 'react';
import { getMood, type MoodId } from '@/data/moods';
import { AppBar } from '@/components/layout/AppBar';
import { Button, ButtonLink } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import { dailyResult, quizForDay } from '@/lib/daily';
import { todayKey, type DayKey } from '@/lib/date';
import { track } from '@/lib/events';
import { startSong } from '@/lib/music/client';
import { songRequestFor } from '@/lib/music/prompt';
import { useApp, useStore } from '@/lib/storage/useApp';

/** 결과 감정 → 노래 공방 감정 단어: "오늘의 마음으로 노래 만들기"가 이 단어를 미리 골라 준다 */
const MOOD_WORD: Record<MoodId, string> = {
  joy: 'happy',
  flutter: 'flutter',
  calm: 'peace',
  tired: 'tired',
  sad: 'sadness',
  anxious: 'anxiety',
  angry: 'anger',
};

/** /today: 오늘의 마음 날씨 테스트 3문항 → 결과 화면. 결과는 오늘의 구슬로 유리병에 들어간다 (뼈대 UI) */
export function DailyQuizScreen() {
  const store = useStore();
  const router = useRouter();
  const day = useApp(() => todayKey());
  const [picks, setPicks] = useState<MoodId[]>([]);
  // 첫 답을 고른 날: 자정을 넘겨 답해도 시작한 날의 문항 세트로 끝까지 간다 (중간에 다음 날 세트로 바뀌지 않게)
  const [quizDay, setQuizDay] = useState<DayKey | null>(null);
  const [result, setResult] = useState<MoodId | null>(null);
  const [busy, setBusy] = useState(false);

  // 떠난 화면은 지워지지 않고 숨겨졌다가 다시 열린다(cacheComponents). 다시 들어오면(다시 고르기, 다음 날 ?) 첫 문항부터 시작한다
  useLayoutEffect(() => {
    return () => {
      setPicks([]);
      setQuizDay(null);
      setResult(null);
      setBusy(false);
    };
  }, []);

  if (!day) return null;
  const quiz = quizForDay(quizDay ?? day);

  /** 오늘의 감정에 맞는 단어로 바로 작곡을 맡기고 공방(작곡 중 화면)으로 */
  async function composeToday(mood: MoodId) {
    if (busy) return;
    // 이미 만들고 있는 노래가 있으면 새로 맡기지 않고 그 노래를 보러 간다 (공방은 한 번에 하나만 보여 줘서, 먼저 맡긴 노래 결과가 사라진다)
    if (store.getState().pending.length > 0) {
      router.push('/create?view=song');
      return;
    }
    const source = { kind: 'words' as const, words: [MOOD_WORD[mood]] };
    const request = songRequestFor(source);
    if (!request) return;
    setBusy(true);
    try {
      // 노래 공방과 같게: 이미 가진 곡은 피해서 고르고, 이용 기록을 남긴다
      const { taskId, mode } = await startSong(
        source,
        store.getState().songs.map((s) => s.audioUrl),
      );
      store.addPending({ taskId, title: request.title, source, mode });
      track('song_create', { kind: source.kind });
      router.push('/create?view=song');
    } catch (error) {
      toast(error instanceof Error ? error.message : '작곡을 맡기지 못했어요.', { tone: 'error' });
      setBusy(false);
    }
  }

  if (result) {
    const mood = getMood(result);
    return (
      <>
        <AppBar title="오늘의 마음 날씨" backHref="/" />
        <div className="flex flex-col items-center px-4 pt-10 text-center">
          <p className="text-6xl" aria-hidden>
            {mood.emoji}
          </p>
          <h2 className="mt-4 text-2xl font-bold text-cocoa-900">{mood.weather}</h2>
          <p className="mt-1 text-taupe-500">오늘 마음은 {mood.label}에 가까워</p>
          <span className="mt-6 size-10 rounded-full border border-cream-line" style={{ background: mood.color }} aria-hidden />
          <p className="mt-2 text-sm text-taupe-500">이 구슬이 유리병에 들어갔어. 내일은 새 테스트가 기다려!</p>
          <Button onClick={() => composeToday(result)} disabled={busy} className="mt-8 w-full">
            {busy ? '오목이에게 부탁하는 중…' : '오늘의 마음으로 노래 만들기'}
          </Button>
          <ButtonLink href="/" variant="secondary" className="mt-2 w-full">
            홈에서 유리병 보기
          </ButtonLink>
          <Button
            variant="ghost"
            className="mt-2 w-full"
            onClick={() => {
              setPicks([]);
              setQuizDay(null);
              setResult(null);
            }}
          >
            다시 해 보기
          </Button>
        </div>
      </>
    );
  }

  const index = picks.length;
  const question = quiz.questions[index];

  function pick(mood: MoodId) {
    if (picks.length === 0) setQuizDay(day ?? null);
    const next = [...picks, mood];
    if (next.length < quiz.questions.length) {
      setPicks(next);
      return;
    }
    const result_ = dailyResult(next);
    store.recordMood(result_, { source: 'daily', testId: quiz.id });
    track('mood_record', { mood: result_, source: 'daily' });
    setResult(result_);
  }

  return (
    <>
      <AppBar title="오늘의 마음 날씨" backHref="/" />
      <div className="px-4 pt-2">
        <p className="text-sm text-taupe-500">
          {quiz.title} · {index + 1}/{quiz.questions.length}
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-cream-line" role="progressbar" aria-valuemin={0} aria-valuemax={quiz.questions.length} aria-valuenow={index + 1} aria-label="진행">
          <div className="h-full rounded-full bg-leaf-600 transition-all" style={{ width: `${((index + 1) / quiz.questions.length) * 100}%` }} />
        </div>
        <h2 className="mt-6 text-xl font-bold text-cocoa-900">{question.text}</h2>
        <div className="mt-5 grid gap-2.5">
          {question.choices.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => pick(c.mood)}
              className="rounded-2xl border border-cream-line bg-surface px-4 py-3.5 text-left text-[15px] font-semibold text-cocoa-900 active:border-leaf-600 active:bg-leaf-600/10"
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
