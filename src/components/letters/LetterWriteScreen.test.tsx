import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { sendLetter } from '@/lib/letters';
import { getBrowserStore } from '@/lib/storage/useApp';
import { shareOwnSong } from '@/lib/useSongLikes';
import { LetterWriteScreen } from './LetterWriteScreen';

const replace = vi.fn();
let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, back: vi.fn(), push: vi.fn() }),
  useSearchParams: () => search,
  usePathname: () => '/post-office/write',
}));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => ({}) }));
vi.mock('@/lib/letters', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/letters')>()),
  sendLetter: vi.fn(async () => ({ id: '3f2a6c1e-8b4d-4e2a-9c7f-1a2b3c4d5e6f' })),
}));
vi.mock('@/lib/useSongLikes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/useSongLikes')>()),
  shareOwnSong: vi.fn(async () => 'song-1'),
}));

const store = getBrowserStore();

function renderScreen() {
  render(
    <AudioProvider>
      <LetterWriteScreen />
    </AudioProvider>,
  );
}

describe('편지 쓰기', () => {
  beforeEach(() => {
    store.clearRecords();
    vi.mocked(sendLetter).mockClear();
    replace.mockClear();
    search = new URLSearchParams();
  });

  it('답장이면 받는 사람을, 내 이름이 있으면 보내는 사람을 채워 두고, 보내면 그 편지 화면으로 간다', async () => {
    search = new URLSearchParams({ to: '민지' });
    store.setNickname('동현');
    store.addPending({ taskId: 't1', title: '우울의 노래', source: { kind: 'words', words: ['gloom'] }, mode: 'sample' });
    store.completePending('t1', [{ id: 's1', audioUrl: '/samples/sad-3.mp3', duration: null, temporary: false }]);
    store.setSongSaved('s1', true);
    renderScreen();

    expect(screen.getByLabelText('받는 사람')).toHaveValue('민지');
    expect(screen.getByLabelText('보내는 사람')).toHaveValue('동현');
    const send = screen.getByRole('button', { name: '보내기' });
    expect(send).toBeDisabled();

    await userEvent.type(screen.getByLabelText('내용'), '요즘 이 노래를 들어');
    await userEvent.click(screen.getByRole('radio', { name: /우울의 노래/ }));
    await userEvent.click(send);

    await waitFor(() =>
      expect(sendLetter).toHaveBeenCalledWith(expect.anything(), {
        to: '민지',
        from: '동현',
        content: '요즘 이 노래를 들어',
        // 같이 보내는 노래는 Music Top 10에 올린 노래 id를 담는다 (받는 사람이 그 노래에 하트를 누른다)
        song: { title: '우울의 노래', url: '/samples/sad-3.mp3', songId: 'song-1' },
      }),
    );
    expect(shareOwnSong).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: 's1' }));
    expect(replace).toHaveBeenCalledWith('/letter?id=3f2a6c1e-8b4d-4e2a-9c7f-1a2b3c4d5e6f');
    // 숨겨 두었다 다시 열릴 화면은 빈 칸으로
    expect(screen.getByLabelText('내용')).toHaveValue('');
  });

  it('실시간으로 만든 노래도 같이 보낼 노래로 고를 수 있다', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    const url = 'https://abc.supabase.co/storage/v1/object/public/songs/live-sad-3f2a-77b1.mp3';
    store.addPending({ taskId: 'live-1', title: '우울의 노래', source: { kind: 'words', words: ['gloom'] }, mode: 'suno' });
    store.completePending('live-1', [{ id: '3f2a-77b1', audioUrl: url, duration: 120, temporary: false }]);
    store.setSongSaved('3f2a-77b1', true);
    renderScreen();

    await userEvent.type(screen.getByLabelText('받는 사람'), '민지');
    await userEvent.type(screen.getByLabelText('내용'), '안녕');
    await userEvent.type(screen.getByLabelText('보내는 사람'), '동현');
    await userEvent.click(screen.getByRole('radio', { name: /우울의 노래/ }));
    await userEvent.click(screen.getByRole('button', { name: '보내기' }));

    await waitFor(() => expect(sendLetter).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ song: { title: '우울의 노래', url, songId: 'song-1' } })));
    vi.unstubAllEnvs();
  });

  it('만든 노래가 없으면 노래 없이 보낸다', async () => {
    renderScreen();
    await userEvent.type(screen.getByLabelText('받는 사람'), '민지');
    await userEvent.type(screen.getByLabelText('내용'), '안녕');
    await userEvent.type(screen.getByLabelText('보내는 사람'), '동현');
    expect(screen.getByText(/아직 만든 노래가 없어요/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '보내기' }));

    await waitFor(() => expect(sendLetter).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ song: null })));
  });
});
