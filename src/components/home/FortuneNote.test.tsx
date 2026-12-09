import { Activity } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { todayKey } from '@/lib/date';
import { getBrowserStore } from '@/lib/storage/useApp';
import { FortuneNote } from './FortuneNote';

const note = () => screen.getByRole('button', { name: '오늘의 오하아사 쪽지 열기' });
const store = getBrowserStore();

describe('오하아사 쪽지', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => store.setBirth(null));

  it('맨 위 제목에 오늘 날짜가 들어가고, 생일 바꾸기·공유 버튼은 제목 오른쪽에 있다', async () => {
    store.setBirth({ date: '2000-03-21', time: null });
    render(<FortuneNote />);
    await userEvent.click(note());
    const [, m, d] = todayKey().split('-').map(Number);
    const titleRow = screen.getByRole('heading', { name: `오늘(${m}/${d})의 오하아사 💌` }).closest('header')!;
    expect(within(titleRow).getByRole('button', { name: '생일 바꾸기' })).toBeInTheDocument();
    expect(within(titleRow).getByRole('button', { name: '오하아사 공유하기' })).toBeInTheDocument();
    expect(within(titleRow).getByRole('button', { name: '쪽지 닫기' })).toBeInTheDocument();
    // 순위 목록 이름은 무엇의 순위인지 보이게. 예전 '오늘(날짜)의 별자리 순위' 제목은 없다
    expect(screen.getByText('전체 별자리 순위')).toBeInTheDocument();
    expect(screen.queryByText(/의 별자리 순위$/)).not.toBeInTheDocument();
  });

  it('생일 바꾸기를 누르면 생일 입력으로 바뀌고, 제목 줄에는 닫기만 남는다', async () => {
    store.setBirth({ date: '2000-03-21', time: null });
    render(<FortuneNote />);
    await userEvent.click(note());
    await userEvent.click(screen.getByRole('button', { name: '생일 바꾸기' }));
    expect(screen.getByRole('heading', { name: '생일 정보를 알려주세요' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '오하아사 공유하기' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '쪽지 닫기' })).toBeInTheDocument();
  });

  it('오늘 아직 안 열었으면 쪽지가 살랑인다', () => {
    render(<FortuneNote />);
    expect(note().className).toContain('note-wiggle');
  });

  it('오늘 이미 열었으면 가만히 있다', () => {
    localStorage.setItem('fortune-note-seen', todayKey());
    render(<FortuneNote />);
    expect(note().className).not.toContain('note-wiggle');
  });

  it('열면 오늘 본 것으로 저장하고 살랑임을 멈춘다', async () => {
    render(<FortuneNote />);
    await userEvent.click(note());
    expect(localStorage.getItem('fortune-note-seen')).toBe(todayKey());
    expect(note().className).not.toContain('note-wiggle');
  });

  it('쪽지를 연 채 다른 화면에 갔다 돌아오면 닫혀 있다 (Next가 떠난 화면을 숨겨 둔다)', async () => {
    const page = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <FortuneNote />
      </Activity>
    );
    const { rerender } = render(page('visible'));
    await userEvent.click(note());
    expect(screen.getByRole('dialog', { name: '오늘의 오하아사' })).toBeInTheDocument();

    rerender(page('hidden'));
    rerender(page('visible'));
    expect(screen.queryByRole('dialog', { name: '오늘의 오하아사' })).not.toBeInTheDocument();
  });

  it('어제 열어 본 쪽지는 자정이 지나면 다시 알림 점과 함께 살랑인다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-02T14:58:00Z')); // 한국 12월 2일 23:58
      render(<FortuneNote />);
      await userEvent.click(note());
      await userEvent.click(screen.getByRole('button', { name: '쪽지 닫기' }));
      expect(note().className).not.toContain('note-wiggle');

      vi.setSystemTime(new Date('2026-12-02T15:05:00Z')); // 12월 3일 00:05
      await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
      expect(note().className).toContain('note-wiggle');
    } finally {
      vi.useRealTimers();
    }
  });
});
