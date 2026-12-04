import { Activity } from 'react';
import { act, render, screen, within } from '@testing-library/react';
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

  it('홈을 켜 둔 채 자정을 넘기면 새 날로 바뀐다 (다음 구슬 자리가 열리고 어제 구슬은 오늘 구슬이 아니다)', async () => {
    vi.setSystemTime(new Date('2026-12-02T14:58:00Z')); // 한국 12월 2일 23:58
    store.recordMood('joy', { source: 'daily' });
    const { container } = render(<OmokRoom />);
    await wait(3000);
    const nextSlot = () => container.querySelector('a[aria-label="오늘의 감정 구슬 만들기"]');
    const todayMarble = () => container.querySelector('a[aria-label^="오늘 구슬"]');
    expect(nextSlot()).toBeNull();
    expect(todayMarble()).not.toBeNull();

    vi.setSystemTime(new Date('2026-12-02T15:05:00Z')); // 12월 3일 00:05: 잠갔던 폰을 다시 켰다
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
    await wait(0);
    expect(nextSlot()).not.toBeNull();
    expect(todayMarble()).toBeNull();
  });

  it('내 마음 병 팝업을 연 채 다른 화면에 갔다 돌아오면 닫혀 있다', async () => {
    const room = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <OmokRoom />
      </Activity>
    );
    const { rerender } = render(room('visible'));
    await act(async () => screen.getByRole('button', { name: '내 마음 병 보기' }).click());
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    rerender(room('hidden'));
    rerender(room('visible'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('오목이 말풍선', () => {
  afterEach(() => store.forgetOmok());

  // 말풍선은 한 줄(줄바꿈 없음)이고 폭이 정해져 있어, 이름이 길면 글자가 풍선 밖으로 넘쳤다
  it.each([
    { line: '노래 멘트', name: '비 오는 날 창가에 앉아 듣는 아주 긴 노래 제목', tests: [], chats: 1, full: '「비 오는 날 창가에 앉아 듣는 아주 긴 노래 제목」 오늘도 들었어?' },
    { line: '테스트 멘트', name: '혼자 삭이는 금고형', tests: [{ testId: 'upset-style', resultId: 'd', at: '2026-12-01T00:00:00Z' }], chats: 2, full: '저번에 ‘혼자 삭이는 금고형’ 나왔던 거 기억나?' },
  ])('$line: 이름이 길어 말풍선을 넘으면 이름만 …로 줄이고, 앞뒤 말과 화면 읽기 이름은 그대로 둔다', async ({ name, tests, chats, full }) => {
    // 한국 12월 4일. 오늘 할 일(마음날씨·노래)을 다 한 날의 멘트는 날짜와 대화 수로 고른다
    vi.setSystemTime(new Date('2026-12-04T03:00:00Z'));
    const at = new Date().toISOString();
    const song = { id: 's1', title: tests.length ? '평온의 노래' : name, audioUrl: '/samples/calm-1.mp3', duration: 120, temporary: false, mode: 'sample' as const, source: { kind: 'words' as const, words: ['평온'] }, createdAt: at, saved: true };
    store.replaceRecords({ profile: { nickname: '동현', birth: null }, moods: [{ day: todayKey(), mood: 'calm', source: 'daily', at }], tests, savedSongs: [song] });
    for (let i = 0; i < chats; i++) store.addChatMessage({ role: 'user', text: '안녕' });

    render(<OmokRoom />);
    await wait(0);

    const bubble = screen.getByRole('link', { name: full });
    expect(bubble).toHaveTextContent(full);
    // 이름만 따로 줄어드는 칸에 있다 (줄어들면 끝이 …)
    expect(within(bubble).getByText(name)).toHaveClass('truncate');
  });
});
