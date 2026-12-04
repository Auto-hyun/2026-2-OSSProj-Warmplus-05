import { Activity } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getBrowserStore } from '@/lib/storage/useApp';
import { ChatScreen } from './ChatScreen';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  usePathname: () => '/chat',
}));

// 서버 대답을 테스트가 정한 때에 돌려준다: 기다리는 사이에 누른 것이 어떻게 되는지 보려고
type Pending = { url: string; resolve: (data: unknown) => void };
let pending: Pending[] = [];
function answer(url: string, data: unknown) {
  const i = pending.findIndex((p) => p.url === url);
  if (i < 0) throw new Error(`${url} 요청이 없어요`);
  const [request] = pending.splice(i, 1);
  return act(async () => request.resolve(data));
}

const store = getBrowserStore();

beforeEach(() => {
  pending = [];
  localStorage.setItem('chat-notice-seen', '1');
  store.forgetOmok();
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => new Promise((resolve) => pending.push({ url, resolve: (data) => resolve({ json: async () => data } as Response) }))),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('오목이 대화: 대답·메모를 기다리는 동안', () => {
  it('대답을 기다리는 동안엔 대화 목록을 열 수 없다 (대답이 다른 대화에 붙지 않게)', async () => {
    const user = userEvent.setup();
    render(<ChatScreen />);
    await user.type(screen.getByLabelText('오목이에게 할 말'), '안녕');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    expect(screen.getByRole('button', { name: '대화 목록' })).toBeDisabled();

    await answer('/api/chat', { reply: '안녕!' });
    expect(screen.getByRole('button', { name: '대화 목록' })).toBeEnabled();
    expect(store.getState().chat.messages.map((m) => m.text)).toEqual(['안녕', '안녕!']);
  });

  it('메모를 쓰는 사이 전부 잊어줘를 누르면 그 메모는 남기지 않는다', async () => {
    for (let i = 0; i < 19; i++) store.addChatMessage({ role: i % 2 ? 'omok' : 'user', text: `줄 ${i}` });
    const user = userEvent.setup();
    render(<ChatScreen />);
    await user.type(screen.getByLabelText('오목이에게 할 말'), '비밀 이야기');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    await answer('/api/chat', { reply: '그랬구나' });
    // 20줄이 넘어서 메모를 쓰러 갔다
    await waitFor(() => expect(pending.map((p) => p.url)).toEqual(['/api/chat/note']));

    await user.click(screen.getByRole('button', { name: '대화 목록' }));
    await user.click(screen.getByRole('button', { name: '오목이가 나를 잊게 하기' }));
    await user.click(screen.getByRole('button', { name: '전부 잊어줘' }));
    await answer('/api/chat/note', { summary: '비밀 이야기를 함' });

    expect(store.getState().chat).toEqual({ messages: [], archive: [], note: null });
  });

  it('배경 메모가 가는 중에 새 대화를 열어도, 새 대화 정리 메모는 따로 보내 지난 대화를 메모에 담는다', async () => {
    for (let i = 0; i < 19; i++) store.addChatMessage({ role: i % 2 ? 'omok' : 'user', text: `줄 ${i}` });
    const user = userEvent.setup();
    render(<ChatScreen />);
    await user.type(screen.getByLabelText('오목이에게 할 말'), '마지막 이야기');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    await answer('/api/chat', { reply: '그랬구나' });
    await waitFor(() => expect(pending.map((p) => p.url)).toEqual(['/api/chat/note']));

    await user.click(screen.getByRole('button', { name: '대화 목록' }));
    await user.click(screen.getByRole('button', { name: '새 대화 시작하기' }));
    // 새 대화 정리 메모가 하나 더 간다 (배경 메모가 가는 중이라고 건너뛰지 않는다)
    await waitFor(() => expect(pending.map((p) => p.url)).toEqual(['/api/chat/note', '/api/chat/note']));
    const [, tidy] = pending;
    await act(async () => tidy.resolve({ summary: '마지막 이야기를 함' }));
    pending.splice(1, 1);
    await waitFor(() => expect(store.getState().chat.archive).toHaveLength(1));
    // 늦게 온 배경 메모는 대화가 바뀌어 버려지고, 정리 메모가 남는다
    await answer('/api/chat/note', { summary: '옛 메모' });
    expect(store.getState().chat.note?.summary).toBe('마지막 이야기를 함');
  });

  it('다음 날 들어오면 지난 대화를 정리하는 동안 보내기·대화 목록을 막고, 끝나면 새 대화에서 이어 간다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-01T22:00:00+09:00'));
      store.addChatMessage({ role: 'user', text: '어제 얘기' });
      store.addChatMessage({ role: 'omok', text: '어제 답' });
      vi.setSystemTime(new Date('2026-12-02T09:00:00+09:00'));

      const user = userEvent.setup();
      render(<ChatScreen />);
      expect(await screen.findByText('오목이가 지난 대화를 정리하는 중…')).toBeInTheDocument();
      await user.type(screen.getByLabelText('오목이에게 할 말'), '오늘 안녕');
      expect(screen.getByRole('button', { name: '보내기' })).toBeDisabled();
      expect(screen.getByRole('button', { name: '대화 목록' })).toBeDisabled();

      await answer('/api/chat/note', { summary: '어제 이야기를 함' });
      await user.click(screen.getByRole('button', { name: '보내기' }));
      await answer('/api/chat', { reply: '좋은 아침!' });

      const { chat } = store.getState();
      expect(chat.archive[0].messages.map((m) => m.text)).toEqual(['어제 얘기', '어제 답']);
      expect(chat.messages.map((m) => m.text)).toEqual(['오늘 안녕', '좋은 아침!']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('대답을 기다리는 사이 다른 화면에 다녀와도 오목이가 끼어들어 먼저 말 걸지 않는다 (대답이 내 말 바로 뒤에)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-04T20:00:00+09:00'));
      const user = userEvent.setup();
      const { rerender } = render(
        <Activity mode="visible">
          <ChatScreen />
        </Activity>,
      );
      await user.type(screen.getByLabelText('오목이에게 할 말'), '오늘 너무 힘들었어');
      await user.click(screen.getByRole('button', { name: '보내기' }));

      // 대답 전에 나가서 마음날씨를 기록하고 돌아온다
      rerender(
        <Activity mode="hidden">
          <ChatScreen />
        </Activity>,
      );
      vi.setSystemTime(new Date('2026-12-04T20:01:00+09:00'));
      act(() => store.recordMood('sad'));
      rerender(
        <Activity mode="visible">
          <ChatScreen />
        </Activity>,
      );
      await answer('/api/chat', { reply: '많이 힘들었구나' });

      expect(store.getState().chat.messages.map((m) => m.text)).toEqual(['오늘 너무 힘들었어', '많이 힘들었구나']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('어제 대화를 정리하는 사이 다른 화면에 다녀와도 정리 메모는 한 번만 보낸다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-01T22:00:00+09:00'));
      store.addChatMessage({ role: 'user', text: '어제 얘기' });
      store.addChatMessage({ role: 'omok', text: '어제 답' });
      vi.setSystemTime(new Date('2026-12-02T09:00:00+09:00'));

      const { rerender } = render(
        <Activity mode="visible">
          <ChatScreen />
        </Activity>,
      );
      expect(await screen.findByText('오목이가 지난 대화를 정리하는 중…')).toBeInTheDocument();
      rerender(
        <Activity mode="hidden">
          <ChatScreen />
        </Activity>,
      );
      rerender(
        <Activity mode="visible">
          <ChatScreen />
        </Activity>,
      );
      await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

      expect(pending.map((p) => p.url)).toEqual(['/api/chat/note']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('대답 글이 비어 오면 빈 말풍선 대신 다시 말해 달라고 한다', async () => {
    const user = userEvent.setup();
    render(<ChatScreen />);
    await user.type(screen.getByLabelText('오목이에게 할 말'), '안녕');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    await answer('/api/chat', { reply: '' });
    expect(store.getState().chat.messages.map((m) => m.text)).toEqual(['안녕', '잠깐 말을 놓쳤어. 다시 말해 줄래?']);
    // 화면이 대신 띄운 안내라 다음 대답·메모에는 오목이 말로 넘기지 않는다
    expect(store.getState().chat.messages[1].error).toBe(true);
  });

  it('대화 목록을 연 채 다른 화면에 갔다 돌아오면 목록은 닫혀 있다 (Next가 떠난 화면을 숨겨 둔다)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <Activity mode="visible">
        <ChatScreen />
      </Activity>,
    );
    await user.click(screen.getByRole('button', { name: '대화 목록' }));
    expect(screen.getByRole('dialog', { name: '대화 목록' })).toBeInTheDocument();

    rerender(
      <Activity mode="hidden">
        <ChatScreen />
      </Activity>,
    );
    rerender(
      <Activity mode="visible">
        <ChatScreen />
      </Activity>,
    );
    expect(screen.queryByRole('dialog', { name: '대화 목록' })).not.toBeInTheDocument();
  });
});

// jsdom에는 화면 배치가 없어서, 말풍선 영역의 높이·내용 높이·스크롤 위치를 흉내 내고 크기 바뀜(ResizeObserver)을 직접 알린다
describe('오목이 대화: 스크롤', () => {
  let resized: (() => void)[] = [];
  beforeEach(() => {
    resized = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
  });
  const resize = () => act(() => resized.forEach((callback) => callback()));

  /** 말풍선 영역: 높이 500, 내용 2000 → 맨 아래는 1500 */
  function fakeLayout(box: HTMLElement) {
    let top = 0;
    Object.defineProperty(box, 'clientHeight', { configurable: true, get: () => 500 });
    Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => 2000 });
    Object.defineProperty(box, 'scrollTop', {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = Math.max(0, Math.min(value, 1500));
      },
    });
  }
  /** 손가락으로 스크롤한 것처럼 위치를 옮기고 scroll 이벤트를 낸다 */
  const scrollByHand = (box: HTMLElement, top: number) =>
    act(() => {
      box.scrollTop = top;
      box.dispatchEvent(new Event('scroll'));
    });
  const scrollBox = () => screen.getByText('줄 0').closest<HTMLElement>('.overflow-y-auto')!;

  beforeEach(() => {
    for (let i = 0; i < 10; i++) store.addChatMessage({ role: i % 2 ? 'omok' : 'user', text: `줄 ${i}` });
  });

  it('지난 대화를 보려고 올려 둔 자리는 말풍선 영역 크기가 바뀌어도(제목 줄·키보드·입력칸) 맨 아래로 끌어내리지 않는다', async () => {
    render(<ChatScreen />);
    const box = scrollBox();
    fakeLayout(box);
    resize();
    expect(box.scrollTop).toBe(1500); // 들어오면 맨 아래

    await scrollByHand(box, 800);
    resize();
    expect(box.scrollTop).toBe(800);
  });

  it('보낸 말 아래 대답을 읽으려고 내린 자리도 크기가 바뀌었다고 보낸 말로 되돌리지 않는다', async () => {
    const user = userEvent.setup();
    render(<ChatScreen />);
    const box = scrollBox();
    fakeLayout(box);
    await user.type(screen.getByLabelText('오목이에게 할 말'), '긴 대답 부탁해');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    await answer('/api/chat', { reply: '아주 긴 대답' });

    await scrollByHand(box, 1200);
    resize();
    expect(box.scrollTop).toBe(1200);
  });

  it('손으로 스크롤하다가 맨 아래까지 내리면 다시 맨 아래를 따라간다 (키보드가 올라와도 마지막 말이 보이게)', async () => {
    render(<ChatScreen />);
    const box = scrollBox();
    fakeLayout(box);
    await scrollByHand(box, 800);
    await scrollByHand(box, 1500);
    // 키보드가 올라와 말풍선 영역이 줄면 맨 아래 자리가 바뀐다: 다시 맨 아래로 맞춘다
    box.scrollTop = 1400;
    resize();
    expect(box.scrollTop).toBe(1500);
  });

  it('말을 보낸 뒤 새 대화를 열었다가 지난 대화를 다시 열면, 보낸 말을 맨 위에 붙이지 않고 맨 아래(최근 말)부터 보인다', async () => {
    const user = userEvent.setup();
    render(<ChatScreen />);
    const box = scrollBox();
    fakeLayout(box);
    await user.type(screen.getByLabelText('오목이에게 할 말'), '안녕');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    await answer('/api/chat', { reply: '안녕!' });

    await user.click(screen.getByRole('button', { name: '대화 목록' }));
    await user.click(screen.getByRole('button', { name: '새 대화 시작하기' }));
    await answer('/api/chat/note', { summary: '인사를 나눔' });
    await waitFor(() => expect(store.getState().chat.archive).toHaveLength(1));

    await user.click(screen.getByRole('button', { name: '대화 목록' }));
    await user.click(screen.getByText('줄 0'));
    expect(store.getState().chat.messages.at(-1)?.text).toBe('안녕!');
    expect(box.scrollTop).toBe(1500);
  });

  it('다른 화면에 다녀오면 맨 아래(최근 말)부터 보인다', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <Activity mode="visible">
        <ChatScreen />
      </Activity>,
    );
    const box = scrollBox();
    fakeLayout(box);
    await user.type(screen.getByLabelText('오목이에게 할 말'), '안녕');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    await answer('/api/chat', { reply: '안녕!' });
    await scrollByHand(box, 300);

    rerender(
      <Activity mode="hidden">
        <ChatScreen />
      </Activity>,
    );
    rerender(
      <Activity mode="visible">
        <ChatScreen />
      </Activity>,
    );
    expect(box.scrollTop).toBe(1500);
  });
});
