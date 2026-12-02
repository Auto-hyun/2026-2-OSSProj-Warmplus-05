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

  it('대답 글이 비어 오면 빈 말풍선 대신 다시 말해 달라고 한다', async () => {
    const user = userEvent.setup();
    render(<ChatScreen />);
    await user.type(screen.getByLabelText('오목이에게 할 말'), '안녕');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    await answer('/api/chat', { reply: '' });
    expect(store.getState().chat.messages.map((m) => m.text)).toEqual(['안녕', '잠깐 말을 놓쳤어. 다시 말해 줄래?']);
  });
});
