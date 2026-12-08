import { Activity } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from '@/components/ui/Toast';
import { setGatePhase, TOUR_KEYS } from '@/lib/onboarding';
import { MapScreen } from './MapScreen';
import { markVillageArrival } from './village';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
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

  it('마음 탐색 숲은 지도에 없다 (테스트 화면은 음악 공방의 심리테스트로 만들기 등에서 들어간다)', () => {
    localStorage.setItem(TOUR_KEYS.map, '1');
    render(<MapScreen />);

    expect(document.querySelector('a[href="/tests"]')).toBeNull();
    expect(screen.queryByText('마음 탐색 숲')).toBeNull();
    expect(screen.getByRole('link', { name: '음악 공방' })).toHaveAttribute('href', '/create');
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
    expect(titles).not.toContain('마음 탐색 숲');
    expect(titles).toContain('Music Top 10');
    expect(titles.at(-1)).toBe('내 기록 · 내 정보');
  });

  // Next(cacheComponents)는 떠난 지도를 지우지 않고 <Activity mode="hidden">으로 숨겼다가 다시 보여 준다
  it('문을 지나 도착할 때만 도착 효과가 돈다 (장소에서 돌아올 때 다시 돌지 않고, 나중에 문으로 다시 와도 빠지지 않는다)', async () => {
    vi.useFakeTimers();
    localStorage.setItem(TOUR_KEYS.map, '1');
    const arrived = () => screen.getByRole('region', { name: '마음 마을' }).hasAttribute('data-arrived');
    const page = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <MapScreen />
      </Activity>
    );

    // 처음엔 문 없이 들어왔다 (다른 화면의 지도 탭 등)
    const { rerender } = render(page('visible'));
    expect(arrived()).toBe(false);

    // 홈 → 문 전환 → 지도
    rerender(page('hidden'));
    markVillageArrival();
    rerender(page('visible'));
    expect(arrived()).toBe(true);

    // 음악 공방에 다녀와 뒤로 돌아왔다
    rerender(page('hidden'));
    await act(async () => void vi.advanceTimersByTime(5000));
    rerender(page('visible'));
    expect(arrived()).toBe(false);
  });
});

describe('숨은 관리자 입구 (왼쪽 위 나무 아래 큰 돌)', () => {
  const stone = () => document.querySelector<HTMLButtonElement>('[data-hidden-stone]')!;
  beforeEach(() => {
    localStorage.setItem(TOUR_KEYS.map, '1');
    push.mockClear();
  });

  it('보이지도, 화면 읽기 프로그램에 읽히지도 않는다', () => {
    render(<MapScreen />);
    expect(stone()).toHaveAttribute('aria-hidden', 'true');
    expect(stone()).toHaveAttribute('tabindex', '-1');
    expect(stone()).toBeEmptyDOMElement();
  });

  it('빠르게 세 번 누르면 관리자 화면으로 간다', () => {
    render(<MapScreen />);
    fireEvent.click(stone());
    fireEvent.click(stone());
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(stone());
    expect(push).toHaveBeenCalledWith('/admin');
  });

  it('천천히 누르면 처음부터 다시 센다', () => {
    vi.useFakeTimers();
    render(<MapScreen />);
    for (let i = 0; i < 3; i++) {
      fireEvent.click(stone());
      act(() => void vi.advanceTimersByTime(1000));
    }
    expect(push).not.toHaveBeenCalled();
  });
});
