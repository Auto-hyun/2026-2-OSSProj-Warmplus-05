import { Activity } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { todayKey } from '@/lib/date';
import { FortuneNote } from './FortuneNote';

const note = () => screen.getByRole('button', { name: '오늘의 오하아사 쪽지 열기' });

describe('오하아사 쪽지', () => {
  beforeEach(() => localStorage.clear());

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
