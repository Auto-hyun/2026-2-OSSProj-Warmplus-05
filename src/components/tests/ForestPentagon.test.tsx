import { Activity, type ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { TESTS } from '@/data/tests';
import { getBrowserStore } from '@/lib/storage/useApp';
import { ForestPentagon } from './ForestPentagon';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  usePathname: () => '/tests',
}));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => null }));

const store = getBrowserStore();
const SHEET = { name: '내 기록과 내 정보' };

function shell(mode: 'visible' | 'hidden'): ReactNode {
  return (
    <AudioProvider>
      <Activity mode={mode}>
        <ForestPentagon />
      </Activity>
    </AudioProvider>
  );
}

describe('마음 탐색 숲 위쪽 오각형', () => {
  beforeEach(() => {
    localStorage.clear();
    store.clearRecords();
  });

  it('테스트 결과가 있으면 오각형을 눌러 내 기록 시트를 연다', async () => {
    store.saveTestResult('stress-type', 'a');
    render(shell('visible'));
    expect(screen.getByRole('img', { name: /^내 마음 오각형: 에너지 \d+/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '내 마음 오각형 자세히 보기' }));
    expect(screen.getByRole('dialog', SHEET)).toBeInTheDocument();
  });

  it('카드 위에 무엇인지(내 마음 오각형)와 테스트 몇 개를 반영했는지 보여 준다', () => {
    store.saveTestResult('stress-type', 'a');
    render(shell('visible'));
    const card = screen.getByRole('button', { name: '내 마음 오각형 자세히 보기' });
    expect(card).toHaveTextContent('내 마음 오각형');
    expect(card).toHaveTextContent(`1/${TESTS.length}`);
  });

  it('시트 안 링크로 다른 화면에 갔다가 돌아오면 시트는 닫혀 있다', async () => {
    store.saveTestResult('stress-type', 'a');
    const { rerender } = render(shell('visible'));
    await userEvent.click(screen.getByRole('button', { name: '내 마음 오각형 자세히 보기' }));
    rerender(shell('hidden'));
    rerender(shell('visible'));
    expect(screen.queryByRole('dialog', SHEET)).not.toBeInTheDocument();
  });

  it('테스트 결과가 없으면 빈 오각형에 채워지는 법을 알리고, 누를 곳은 없다', () => {
    render(shell('visible'));
    expect(screen.getByRole('img', { name: '내 마음 오각형: 아직 테스트 결과가 없어요' })).toBeInTheDocument();
    expect(screen.getByText('테스트를 하면 채워져요')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
