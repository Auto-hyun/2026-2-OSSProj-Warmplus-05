import { Activity, type ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { startSong } from '@/lib/music/client';
import { getBrowserStore } from '@/lib/storage/useApp';
import { DailyQuizScreen } from './DailyQuizScreen';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push }),
  usePathname: () => '/today',
}));
vi.mock('@/lib/music/client', () => ({ startSong: vi.fn(async () => ({ taskId: 'sample-t1', mode: 'sample' })) }));

const store = getBrowserStore();

/** 첫 번째 선택지만 골라 3문항을 끝낸다 (뒤로 가기 말고는 모두 선택지 버튼) */
async function finishQuiz(user: ReturnType<typeof userEvent.setup>) {
  for (let i = 0; i < 3; i++) {
    const [first] = screen.getAllByRole('button').filter((b) => b.getAttribute('aria-label') !== '뒤로 가기');
    await user.click(first);
  }
}

// Next(cacheComponents)는 떠난 화면을 지우지 않고 <Activity mode="hidden">으로 숨겼다가 다시 보여 준다
const page = (mode: 'visible' | 'hidden', children: ReactNode = <DailyQuizScreen />) => <Activity mode={mode}>{children}</Activity>;

describe('오늘의 마음 날씨: 숨겼다가 다시 열 때', () => {
  beforeEach(() => {
    store.clearRecords();
    push.mockClear();
  });

  it('다시 들어오면(다시 고르기) 지난 결과 대신 첫 문항부터 보여 준다', async () => {
    const user = userEvent.setup();
    const { rerender } = render(page('visible'));
    await finishQuiz(user);
    expect(screen.getByRole('button', { name: '오늘의 마음으로 노래 만들기' })).toBeInTheDocument();

    rerender(page('hidden'));
    rerender(page('visible'));
    expect(screen.getByRole('progressbar', { name: '진행' })).toHaveAttribute('aria-valuenow', '1');
  });

  it('노래를 맡기고 떠났다가 돌아와도 버튼이 "부탁하는 중"에 멈추지 않는다', async () => {
    const user = userEvent.setup();
    const { rerender } = render(page('visible'));
    await finishQuiz(user);
    await user.click(screen.getByRole('button', { name: '오늘의 마음으로 노래 만들기' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/create?view=song'));
    expect(startSong).toHaveBeenCalled();

    rerender(page('hidden'));
    rerender(page('visible'));
    await finishQuiz(user);
    expect(screen.getByRole('button', { name: '오늘의 마음으로 노래 만들기' })).toBeEnabled();
  });
});

describe('오늘의 마음 날씨: 노래 맡기기와 자정', () => {
  beforeEach(() => {
    store.clearRecords();
    push.mockClear();
    vi.mocked(startSong).mockClear();
  });

  it('이미 만들고 있는 노래가 있으면 새로 맡기지 않고 그 노래를 보러 공방으로 간다 (먼저 맡긴 노래 결과가 사라지지 않게)', async () => {
    store.addPending({ taskId: 'sample-before', title: '먼저 맡긴 노래', source: { kind: 'words', words: ['happy'] }, mode: 'sample' });
    const pendingBefore = store.getState().pending.map((p) => p.taskId);
    const user = userEvent.setup();
    render(<DailyQuizScreen />);
    await finishQuiz(user);
    await user.click(screen.getByRole('button', { name: '오늘의 마음으로 노래 만들기' }));
    expect(push).toHaveBeenCalledWith('/create?view=song');
    expect(startSong).not.toHaveBeenCalled();
    expect(store.getState().pending.map((p) => p.taskId)).toEqual(pendingBefore);
  });

  it('자정을 넘겨 답해도 시작한 날의 문항 세트로 끝까지 간다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-02T14:59:30Z')); // 한국 12월 2일 23:59:30
      const user = userEvent.setup();
      render(<DailyQuizScreen />);
      const title = () => screen.getByText(/· \d\/3$/).textContent!.split(' · ')[0];
      const started = title();
      const [first] = screen.getAllByRole('button').filter((b) => b.getAttribute('aria-label') !== '뒤로 가기');
      await user.click(first);

      vi.setSystemTime(new Date('2026-12-02T15:00:30Z')); // 12월 3일 00:00:30
      const [second] = screen.getAllByRole('button').filter((b) => b.getAttribute('aria-label') !== '뒤로 가기');
      await user.click(second);
      expect(title()).toBe(started);
    } finally {
      vi.useRealTimers();
    }
  });
});
