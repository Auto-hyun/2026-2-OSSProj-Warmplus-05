import { render, screen } from '@testing-library/react';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { readLetter, type OpenedLetter } from '@/lib/letters';
import { LetterScreen } from './LetterScreen';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  usePathname: () => '/letter',
  useSearchParams: () => new URLSearchParams({ id: '3f2a6c1e-8b4d-4e2a-9c7f-1a2b3c4d5e6f' }),
}));
const supabase = {};
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => supabase }));
vi.mock('@/lib/letters', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/letters')>()),
  readLetter: vi.fn(),
}));

const ID = '3f2a6c1e-8b4d-4e2a-9c7f-1a2b3c4d5e6f';
const LETTER: OpenedLetter = {
  id: ID,
  to: '민지',
  from: '동현',
  content: '요즘 이 노래를 들어',
  song: { title: '비 오는 밤', url: '/samples/sad-3.mp3', songId: null },
  createdAt: '2026-12-02T01:00:00Z',
  mine: false,
};

function renderScreen() {
  render(
    <AudioProvider>
      <LetterScreen />
    </AudioProvider>,
  );
}

describe('링크로 연 편지', () => {
  it('받은 사람은 편지와 같이 보낸 노래를 보고, 보낸 사람에게 답장을 쓴다', async () => {
    vi.mocked(readLetter).mockResolvedValueOnce(LETTER);
    renderScreen();

    expect(await screen.findByText('To. 민지')).toBeInTheDocument();
    expect(screen.getByText('요즘 이 노래를 들어')).toBeInTheDocument();
    expect(screen.getByText('From. 동현')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '비 오는 밤 재생' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '답장 쓰기' })).toHaveAttribute('href', `/post-office/write?to=${encodeURIComponent('동현')}`);
  });

  it('보낸 사람에게는 답장 대신 링크 보내기', async () => {
    vi.mocked(readLetter).mockResolvedValueOnce({ ...LETTER, mine: true });
    renderScreen();

    expect(await screen.findByRole('button', { name: '링크 보내기' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '답장 쓰기' })).not.toBeInTheDocument();
  });

  it('지웠거나 없는 편지면 그렇게 알려 준다', async () => {
    vi.mocked(readLetter).mockResolvedValueOnce(null);
    renderScreen();

    expect(await screen.findByText('편지를 찾을 수 없어요')).toBeInTheDocument();
  });
});
