import { Activity } from 'react';
import { act, render } from '@testing-library/react';
import { todayKey } from '@/lib/date';
import { getBrowserStore } from '@/lib/storage/useApp';
import { OmokRoom } from './OmokRoom';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
}));

const store = getBrowserStore();
const daysAgo = (n: number) => todayKey(new Date(Date.now() - n * 86_400_000));
const dropping = (container: HTMLElement) => container.querySelectorAll('img[class*="marble-drop_"]');
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear();
  store.clearRecords();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('홈 구슬 연출', () => {
  // Next(cacheComponents)는 떠난 화면을 지우지 않고 숨겼다가 다시 보여 주는데, 다시 보일 때 CSS 애니메이션이 처음부터 돈다
  it('오늘 구슬은 한 번 떨어지고 나면, 홈이 다시 보여도 또 떨어지지 않는다', async () => {
    store.recordMood('joy', { source: 'daily' });
    const room = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <OmokRoom />
      </Activity>
    );
    const { container, rerender } = render(room('visible'));
    await wait(0);
    expect(dropping(container)).toHaveLength(1);

    await wait(1200);
    expect(dropping(container)).toHaveLength(0);

    rerender(room('hidden'));
    rerender(room('visible'));
    await wait(100);
    expect(dropping(container)).toHaveLength(0);
  });

  it('홈을 연 뒤 다른 기기 기록이 들어와 지난 병이 다 찼으면, 선반을 비우고 다음 구슬 자리를 연다', async () => {
    const { container } = render(<OmokRoom />);
    await wait(500);

    // 카카오 로그인 후 동기화: 18일치 (14개짜리 병 하나는 일주일 전에 다 찼고, 지금 병에 4개). 오늘 기록은 없다
    const moods = Array.from({ length: 18 }, (_, i) => ({ day: daysAgo(i + 3), mood: 'joy' as const, source: 'daily' as const, at: new Date().toISOString() }));
    await act(async () => store.replaceRecords({ profile: { nickname: '동현', birth: null }, moods, tests: [], savedSongs: [] }));
    await wait(10_000);

    expect(container.querySelectorAll('img[title]')).toHaveLength(4);
    expect(container.querySelector('a[aria-label="오늘의 감정 구슬 만들기"]')).not.toBeNull();
  });
});
