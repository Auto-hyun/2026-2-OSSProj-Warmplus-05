import { Activity } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { MeButton } from './MeButton';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => null }));

// Next(cacheComponents)는 떠난 화면을 지우지 않고 <Activity mode="hidden">으로 숨겼다가 다시 보여 준다
describe('보라색 버튼 시트', () => {
  it('시트 안 링크로 다른 화면에 갔다가 돌아오면 시트는 닫혀 있다', async () => {
    const { rerender } = render(
      <AudioProvider>
        <Activity mode="visible">
          <MeButton />
        </Activity>
      </AudioProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: '내 기록과 내 정보' }));
    expect(screen.getByRole('dialog', { name: '내 기록과 내 정보' })).toBeInTheDocument();

    rerender(
      <AudioProvider>
        <Activity mode="hidden">
          <MeButton />
        </Activity>
      </AudioProvider>,
    );
    rerender(
      <AudioProvider>
        <Activity mode="visible">
          <MeButton />
        </Activity>
      </AudioProvider>,
    );
    expect(screen.queryByRole('dialog', { name: '내 기록과 내 정보' })).not.toBeInTheDocument();
  });
});
