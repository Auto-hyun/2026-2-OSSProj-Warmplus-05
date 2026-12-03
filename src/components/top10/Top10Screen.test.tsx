import { Activity } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { poolSong } from '@/lib/music/pool';
import { likeSong, songRanking, unlikeSong } from '@/lib/songLikes';
import { getBrowserStore } from '@/lib/storage/useApp';
import { Top10Screen } from './Top10Screen';

let search = new URLSearchParams();
vi.mock('next/navigation', () => ({ useSearchParams: () => search }));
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

/** 12곡 순위. 좋아요 수(100~89)가 순위 숫자와 겹치지 않게 */
const TWELVE = Array.from({ length: 12 }, (_, i) => ({ song: poolSong(`happy-${i + 1}`)!, likes: 100 - i }));

const heart = (title: string) => screen.getByRole('button', { name: `${title} 좋아요` });
const rowsOf = async (name: string) => within(await screen.findByRole('list', { name })).getAllByRole('listitem');
/** 고른 탭 뒤의 초록 박스 */
const pill = () => screen.getByRole('tablist', { name: '순위 보기' }).querySelector('span[aria-hidden]')!;

const store = getBrowserStore();

/** 내 노래에 저장한 곡 하나 (saved: false면 만들고 저장하지 않은 곡) */
function makeSong(id: string, title: string, audioUrl: string, saved = true) {
  store.addPending({ taskId: id, title, source: { kind: 'words', words: ['gloom'] }, mode: 'sample' });
  store.completePending(id, [{ id, audioUrl, duration: null, temporary: false }]);
  if (saved) store.setSongSaved(id, true);
}

/** 매번 새 요소로 (같은 요소로 다시 그리면 React가 건너뛰어 바뀐 주소를 읽지 않는다) */
const tree = () => (
  <AudioProvider>
    <Top10Screen />
  </AudioProvider>
);

function renderScreen() {
  return render(tree());
}

beforeEach(() => {
  search = new URLSearchParams();
  store.clearRecords();
  vi.mocked(songRanking).mockClear();
});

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

  it('Top 10 탭은 10위까지, Top 11~ 탭은 그 뒤를 이어지는 순위로 보여 주고, 탭을 바꿔도 순위를 다시 불러오지 않는다', async () => {
    const replaceState = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
    vi.mocked(songRanking).mockResolvedValueOnce(TWELVE);
    const { rerender } = renderScreen();

    const top = await rowsOf('좋아요 순위');
    expect(top).toHaveLength(10);
    expect(top[9]).toHaveTextContent(new RegExp(`^10${TWELVE[9].song.title}`));
    expect(screen.getByRole('tab', { name: 'Top 10' })).toHaveAttribute('aria-selected', 'true');
    // 처음 열 때는 초록 박스가 제자리에 있고 미끄러지지 않는다
    expect(pill()).toHaveStyle({ transform: 'translateX(0%)' });
    expect(pill()).not.toHaveClass('transition-transform');

    // 탭을 누르면 서버를 거치지 않고 주소만 바꾼다 (Next가 useSearchParams를 따라 바꿔 준다)
    await userEvent.click(screen.getByRole('tab', { name: 'Top 11~' }));
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '/top10?view=rest');
    search = new URLSearchParams({ view: 'rest' });
    rerender(tree());
    const rest = await rowsOf('좋아요 순위 11위부터');
    expect(rest).toHaveLength(2);
    expect(rest[0]).toHaveTextContent(new RegExp(`^11${TWELVE[10].song.title}`));
    expect(rest[1]).toHaveTextContent(new RegExp(`^12${TWELVE[11].song.title}`));
    expect(screen.getByRole('tab', { name: 'Top 11~' })).toHaveAttribute('aria-selected', 'true');
    expect(pill()).toHaveStyle({ transform: 'translateX(100%)' });
    expect(pill()).toHaveClass('transition-transform');
    expect(songRanking).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('tab', { name: '내 노래' }));
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '/top10?view=mine');
    replaceState.mockRestore();
  });

  it('숨겨 두었던 화면이 다른 탭 주소로 다시 열리면 초록 박스가 미끄러지지 않고 바로 그 탭에 있다', async () => {
    const replaceState = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
    // 다시 열리면 순위를 한 번 더 불러온다
    vi.mocked(songRanking).mockResolvedValueOnce(TWELVE).mockResolvedValueOnce(TWELVE);
    const shown = (mode: 'visible' | 'hidden') => <Activity mode={mode}>{tree()}</Activity>;
    const { rerender } = render(shown('visible'));
    await rowsOf('좋아요 순위');
    await userEvent.click(screen.getByRole('tab', { name: '내 노래' }));
    search = new URLSearchParams({ view: 'mine' });
    rerender(shown('visible'));
    expect(pill()).toHaveClass('transition-transform');

    // 지도로 나갔다가(숨김) 지도의 Music Top 10 문으로(/top10) 다시 들어온다
    rerender(shown('hidden'));
    search = new URLSearchParams();
    rerender(shown('visible'));
    expect(screen.getByRole('tab', { name: 'Top 10' })).toHaveAttribute('aria-selected', 'true');
    expect(pill()).toHaveStyle({ transform: 'translateX(0%)' });
    expect(pill()).not.toHaveClass('transition-transform');
    await waitFor(() => expect(songRanking).toHaveBeenCalledTimes(2));
    replaceState.mockRestore();
  });

  it('Top 11~ 탭이 비어 있으면 그렇게 알려 준다', async () => {
    search = new URLSearchParams({ view: 'rest' });
    vi.mocked(songRanking).mockResolvedValueOnce(TWELVE.slice(0, 10));
    renderScreen();
    expect(await screen.findByText('아직 11위부터는 노래가 없어요.')).toBeInTheDocument();
  });

  it('내 노래 탭은 저장한 노래를 내가 붙인 이름과 순위로 보여 주고, 좋아요를 못 받은 노래는 순위 없이 뒤에 둔다', async () => {
    makeSong('a', '새벽 산책', '/samples/happy-2.mp3');
    makeSong('b', '퇴근길', CALM.url);
    makeSong('c', '비 오는 날', SAD.url);
    makeSong('d', '다른 곳 노래', 'https://example.com/song.mp3');
    makeSong('e', '저장 안 한 노래', '/samples/happy-3.mp3', false);
    search = new URLSearchParams({ view: 'mine' });
    vi.mocked(songRanking).mockResolvedValueOnce([
      { song: SAD, likes: 3 },
      { song: poolSong('happy-3')!, likes: 2 },
      { song: CALM, likes: 1 },
    ]);
    renderScreen();

    const rows = await rowsOf('내 노래 순위');
    expect(rows).toHaveLength(3);
    // 순위는 전체 순위 그대로 (저장 안 한 2위 곡이 빠져도 퇴근길은 3위), 아랫줄은 순위에서 보이는 이름
    expect(rows[0]).toHaveTextContent(new RegExp(`^1비 오는 날${SAD.title}`));
    expect(rows[1]).toHaveTextContent(new RegExp(`^3퇴근길${CALM.title}`));
    expect(rows[2]).toHaveTextContent(/^–순위 없음새벽 산책/);
    expect(heart('비 오는 날')).toHaveTextContent('3');
    expect(heart('새벽 산책')).toHaveTextContent('0');
    expect(screen.getByRole('tab', { name: '내 노래' })).toHaveAttribute('aria-selected', 'true');
  });

  it('저장한 노래가 없으면 내 노래 탭에서 노래를 만들러 가게 한다', async () => {
    search = new URLSearchParams({ view: 'mine' });
    vi.mocked(songRanking).mockResolvedValueOnce([{ song: SAD, likes: 3 }]);
    renderScreen();
    expect(await screen.findByText(/아직 저장한 노래가 없어요/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '노래 만들러 가기' })).toHaveAttribute('href', '/create');
  });
});
