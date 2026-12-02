import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from '@/components/ui/Toast';
import { setGatePhase, TOUR_KEYS } from '@/lib/onboarding';
import { MapScreen } from './MapScreen';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/map',
}));
vi.mock('@/components/ui/Toast', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/ui/Toast')>()),
  toast: vi.fn(),
}));

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear();
  vi.mocked(toast).mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  act(() => setGatePhase('checking'));
});

describe('마음 마을 지도', () => {
  it('온기 우체국은 준비 중이라 들어가지 않고, 누르면 준비 중 알림만 뜬다', () => {
    localStorage.setItem(TOUR_KEYS.map, '1');
    render(<MapScreen />);

    expect(document.querySelector('a[href="/post-office"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '온기 우체국 (준비 중)' }));
    expect(toast).toHaveBeenCalledWith('준비 중이에요');
    // Music Top 10은 그대로 열려 있다
    expect(screen.getByRole('link', { name: 'Music Top 10' })).toHaveAttribute('href', '/top10');
  });

  it('처음 지도 안내는 단계마다 비출 곳을 찾고, 준비 중인 곳은 안내하지 않는다', async () => {
    vi.useFakeTimers();
    setGatePhase('done');
    render(<MapScreen />);
    await act(async () => void vi.advanceTimersByTime(700));

    const titles: string[] = [];
    for (let i = 0; i < 10; i++) {
      const dialog = screen.getByRole('dialog');
      titles.push(dialog.getAttribute('aria-label')!.replace('사용 안내: ', ''));
      // 비출 곳을 찾으면 그 둘레에 흰 테두리가 생긴다 (못 찾으면 화면 전체만 어두워진다)
      expect(dialog.querySelector('.ring-2'), titles.at(-1)).not.toBeNull();
      const next = screen.queryByRole('button', { name: '다음' });
      if (!next) break;
      fireEvent.click(next);
    }

    expect(titles).not.toContain('온기 우체국');
    expect(titles).toContain('Music Top 10');
    expect(titles.at(-1)).toBe('내 기록 · 내 정보');
  });
});
