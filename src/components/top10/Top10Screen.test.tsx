import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { poolSong } from '@/lib/music/pool';
import { likeSong, songRanking, unlikeSong } from '@/lib/songLikes';
import { Top10Screen } from './Top10Screen';

const supabase = { auth: { onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })) } };
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => supabase }));
vi.mock('@/lib/songLikes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/songLikes')>()),
  songRanking: vi.fn(),
  // 이 파일의 시험은 '우울의 노래 1'(sad-3)에 좋아요를 누른 계정으로 시작한다 (좋아요 목록은 한 번만 불러온다)
  listMyLikes: vi.fn(async () => new Set(['sad-3'])),
  likeSong: vi.fn(async () => {}),
  unlikeSong: vi.fn(async () => {}),
}));

const SAD = poolSong('sad-3')!;
const CALM = poolSong('calm-1')!;

const heart = (title: string) => screen.getByRole('button', { name: `${title} 좋아요` });

function renderScreen() {
  render(
    <AudioProvider>
      <Top10Screen />
    </AudioProvider>,
  );
}

describe('Music Top 10', () => {
  it('좋아요를 받은 노래가 없으면 그렇게 알려 준다', async () => {
    vi.mocked(songRanking).mockResolvedValueOnce([]);
    renderScreen();
    expect(await screen.findByText(/아직 좋아요를 받은 노래가 없어요/)).toBeInTheDocument();
  });

  it('좋아요 순으로 보여 주고, 하트를 누르면 개수가 바로 바뀌며 실패하면 되돌린다', async () => {
    vi.mocked(songRanking).mockResolvedValueOnce([
      { song: SAD, likes: 3 },
      { song: CALM, likes: 1 },
    ]);
    renderScreen();

    const rows = within(await screen.findByRole('list', { name: '좋아요 순위' })).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([expect.stringContaining(SAD.title), expect.stringContaining(CALM.title)]);
    expect(heart(SAD.title)).toHaveAttribute('aria-pressed', 'true');
    expect(heart(SAD.title)).toHaveTextContent('3');

    await userEvent.click(heart(CALM.title));
    expect(heart(CALM.title)).toHaveAttribute('aria-pressed', 'true');
    expect(heart(CALM.title)).toHaveTextContent('2');
    expect(likeSong).toHaveBeenCalledWith(supabase, 'calm-1');

    vi.mocked(unlikeSong).mockRejectedValueOnce(new Error('좋아요를 취소하지 못했어요.'));
    await userEvent.click(heart(SAD.title));
    await waitFor(() => expect(heart(SAD.title)).toHaveAttribute('aria-pressed', 'true'));
    expect(heart(SAD.title)).toHaveTextContent('3');
  });
});
