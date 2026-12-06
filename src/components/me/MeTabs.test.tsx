import { render, screen } from '@testing-library/react';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { MeTabs, type MeTab } from './MeTabs';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => null }));

const CARD = { name: '내 마음 오각형' };

function renderTab(tab: MeTab) {
  render(
    <AudioProvider>
      <MeTabs tab={tab} onTab={() => {}} />
    </AudioProvider>,
  );
}

describe('내 기록 · 내 정보 탭', () => {
  it('내 기록 맨 위, 내 노래·테스트·내가 쓴 글 버튼 위에 내 마음 오각형 카드', () => {
    renderTab('records');
    const card = screen.getByRole('region', CARD);
    const recordTabs = screen.getByRole('tablist', { name: '내 기록' });
    expect(card.compareDocumentPosition(recordTabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('내 정보 탭에는 오각형 카드가 없다', () => {
    renderTab('info');
    expect(screen.queryByRole('region', CARD)).not.toBeInTheDocument();
  });
});
