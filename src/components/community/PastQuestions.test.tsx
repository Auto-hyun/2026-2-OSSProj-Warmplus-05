import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PastQuestions } from './PastQuestions';

vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => null }));

describe('지난 질문 캘린더', () => {
  it('월요일엔 이번 주에 고를 날(어제까지)이 없어서 다음 주 화살표를 막는다', () => {
    render(<PastQuestions today="2026-12-07" onClose={() => {}} />);
    expect(screen.getByText('11.30 – 12.6')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다음 주' })).toBeDisabled();
  });

  it('지난 주로 갔다가 다음 주 화살표로 이번 주로 돌아온다', async () => {
    render(<PastQuestions today="2026-12-09" onClose={() => {}} />);
    const next = screen.getByRole('button', { name: '다음 주' });
    expect(next).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: '지난 주' }));
    expect(next).toBeEnabled();
    await userEvent.click(next);
    expect(screen.getByRole('button', { name: '12월 8일 화요일' })).toHaveAttribute('aria-pressed', 'true');
  });
});
