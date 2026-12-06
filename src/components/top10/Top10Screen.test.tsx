import { Activity } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { poolSong, type PoolSong } from '@/lib/music/pool';
import { likeSong, shareSong, songRanking, unlikeSong, type RankedSong } from '@/lib/songLikes';
import { getBrowserStore } from '@/lib/storage/useApp';
import { Top10Screen } from './Top10Screen';

let search = new URLSearchParams();
vi.mock('next/navigation', () => ({ useSearchParams: () => search }));
const supabase = {
  auth: {
    getSession: vi.fn(async () => ({ data: { session: null } })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
  },
};
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => supabase }));
vi.mock('@/lib/songLikes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/songLikes')>()),
  songRanking: vi.fn(),
  // 이 파일의 시험은 '우울과 외로움의 노래'(song-sad)에 좋아요를 누른 계정으로 시작한다 (좋아요 목록은 한 번만 불러온다)
  listMyLikes: vi.fn(async () => new Set(['song-sad'])),
  listMySharedSongs: vi.fn(async () => new Map()),
  likeSong: vi.fn(async () => {}),
  unlikeSong: vi.fn(async () => {}),
  shareSong: vi.fn(async () => 'song-new'),
}));

const SAD = poolSong('sad-3')!;
const CALM = poolSong('calm-1')!;

/** 순위의 노래 하나: 작곡가가 올린 노래 */
const ranked = (song: PoolSong, likes: number, over: Partial<RankedSong> = {}): RankedSong => ({
  id: `song-${song.file}`,
  song,
  title: '우울의 노래',
  maker: '달빛토끼',
  likes,
  mine: false,
  ...over,
});

/** 12곡 순위. 좋아요 수(100~89)가 순위 숫자와 겹치지 않게, 제목에는 숫자를 넣지 않는다 */
const TWELVE = Array.from({ length: 12 }, (_, i) => ranked(poolSong(`happy-${i + 1}`)!, 100 - i, { title: `${'가나다라마바사아자차카타'[i]}의 노래` }));

const heart = (title: string) => screen.getByRole('button', { name: `${title} 좋아요` });
const rowsOf = async (name: string) => within(await screen.findByRole('list', { name })).getAllByRole('listitem');
/** 고른 탭 뒤의 초록 박스 */
const pill = () => screen.getByRole('tablist', { name: '순위 보기' }).querySelector('span[aria-hidden]')!;

const store = getBrowserStore();

/** 내 노래에 저장한 곡 하나 (saved: false면 만들고 저장하지 않은 곡). '우울'로 만든 노래라 작곡 때 이름은 '우울의 노래' */
function makeSong(id: string, title: string, audioUrl: string, saved = true) {
  store.addPending({ taskId: id, title: '우울의 노래', source: { kind: 'words', words: ['gloom'] }, mode: 'sample' });
  store.completePending(id, [{ id, audioUrl, duration: null, temporary: false }]);
  store.renameSong(id, title);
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

  it('작곡 때 제목과 작곡가 닉네임을 좋아요 순으로 보여 주고, 같은 곡 파일도 작곡가가 다르면 따로 센다', async () => {
    vi.mocked(songRanking).mockResolvedValueOnce([
      ranked(SAD, 3, { id: 'song-sad', title: '우울과 외로움의 노래' }),
      ranked(CALM, 1, { id: 'song-calm', title: '평온의 노래 #2', maker: '구름빵' }),
      ranked(CALM, 1, { id: 'song-calm-2', title: '평온과 안도의 노래', maker: null }),
    ]);
    renderScreen();

    const rows = await rowsOf('좋아요 순위');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^1우울과 외로움의 노래달빛토끼/),
      expect.stringMatching(/^2평온의 노래 #2구름빵/),
      expect.stringMatching(/^3평온과 안도의 노래1$/),
    ]);
    // 곡 풀 이름('우울의 노래 1')과 감정 이름은 보이지 않는다
    expect(screen.queryByText(SAD.title)).not.toBeInTheDocument();
    expect(screen.queryByText('슬픔')).not.toBeInTheDocument();
    expect(heart('우울과 외로움의 노래')).toHaveAttribute('aria-pressed', 'true');
    expect(heart('우울과 외로움의 노래')).toHaveTextContent('3');

    await userEvent.click(heart('평온의 노래 #2'));
    expect(heart('평온의 노래 #2')).toHaveAttribute('aria-pressed', 'true');
    expect(heart('평온의 노래 #2')).toHaveTextContent('2');
    expect(heart('평온과 안도의 노래')).toHaveAttribute('aria-pressed', 'false');
    expect(likeSong).toHaveBeenCalledWith(supabase, 'song-calm');

    vi.mocked(unlikeSong).mockRejectedValueOnce(new Error('좋아요를 취소하지 못했어요.'));
    await userEvent.click(heart('우울과 외로움의 노래'));
    await waitFor(() => expect(heart('우울과 외로움의 노래')).toHaveAttribute('aria-pressed', 'true'));
    expect(heart('우울과 외로움의 노래')).toHaveTextContent('3');
  });

  it('Top 10 탭은 10위까지, Top 11~ 탭은 그 뒤를 이어지는 순위로 보여 주고, 탭을 바꿔도 순위를 다시 불러오지 않는다', async () => {
    const replaceState = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
    vi.mocked(songRanking).mockResolvedValueOnce(TWELVE);
    const { rerender } = renderScreen();

    const top = await rowsOf('좋아요 순위');
    expect(top).toHaveLength(10);
    expect(top[9]).toHaveTextContent(new RegExp(`^10${TWELVE[9].title}`));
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
    expect(rest[0]).toHaveTextContent(new RegExp(`^11${TWELVE[10].title}`));
    expect(rest[1]).toHaveTextContent(new RegExp(`^12${TWELVE[11].title}`));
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
    makeSong('f', '우울의 노래', '/samples/happy-4.mp3');
    search = new URLSearchParams({ view: 'mine' });
    vi.mocked(songRanking).mockResolvedValueOnce([
      ranked(SAD, 3, { mine: true }),
      ranked(poolSong('happy-3')!, 2, { mine: true }),
      ranked(CALM, 1, { mine: true }),
      // 다른 사람이 같은 곡 파일로 만든 노래는 내 '새벽 산책'의 순위가 아니다
      ranked(poolSong('happy-2')!, 1, { maker: '구름빵' }),
    ]);
    renderScreen();

    const rows = await rowsOf('내 노래 순위');
    expect(rows).toHaveLength(4);
    // 순위는 전체 순위 그대로 (저장 안 한 2위 곡이 빠져도 퇴근길은 3위), 아랫줄은 순위에서 보이는 이름 (내가 붙인 이름과 같으면 뺀다)
    expect(rows[0]).toHaveTextContent(/^1비 오는 날우울의 노래/);
    expect(rows[1]).toHaveTextContent(/^3퇴근길우울의 노래/);
    // 좋아요를 못 받은 노래는 저장한 순서(최근 것이 앞)대로
    expect(rows[2]).toHaveTextContent(/^–순위 없음우울의 노래0$/);
    expect(rows[3]).toHaveTextContent(/^–순위 없음새벽 산책우울의 노래0$/);
    expect(heart('비 오는 날')).toHaveTextContent('3');
    expect(heart('새벽 산책')).toHaveTextContent('0');
    expect(screen.getByRole('tab', { name: '내 노래' })).toHaveAttribute('aria-selected', 'true');
  });

  it('저장한 노래가 없으면 내 노래 탭에서 노래를 만들러 가게 한다', async () => {
    search = new URLSearchParams({ view: 'mine' });
    vi.mocked(songRanking).mockResolvedValueOnce([ranked(SAD, 3)]);
    renderScreen();
    expect(await screen.findByText(/아직 저장한 노래가 없어요/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '노래 만들러 가기' })).toHaveAttribute('href', '/create');
  });

  it('아직 올리지 않은 내 노래에 하트를 누르면 작곡 때 이름과 내 닉네임으로 한 번만 올리고 그 노래에 하트를 누른다', async () => {
    store.setNickname('동글이');
    makeSong('g', '새벽 산책', '/samples/happy-5.mp3');
    search = new URLSearchParams({ view: 'mine' });
    vi.mocked(songRanking).mockResolvedValueOnce([]);
    renderScreen();

    await screen.findByRole('list', { name: '내 노래 순위' });
    // 올리는 동안 한 번 더 누른다 (서버 답을 기다리는 사이)
    let answer!: (id: string) => void;
    vi.mocked(shareSong).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await userEvent.dblClick(heart('새벽 산책'));
    answer('song-new');
    await waitFor(() => expect(heart('새벽 산책')).toHaveAttribute('aria-pressed', 'true'));
    expect(heart('새벽 산책')).toHaveTextContent('1');
    expect(shareSong).toHaveBeenCalledTimes(1);
    expect(shareSong).toHaveBeenCalledWith(supabase, 'happy-5', '우울의 노래', '동글이', expect.any(String));
    expect(likeSong).toHaveBeenLastCalledWith(supabase, 'song-new');
    expect(vi.mocked(likeSong).mock.calls.filter(([, id]) => id === 'song-new')).toHaveLength(1);
  });

  it('실시간으로 만든 내 노래도 내 노래 탭에 나오고, 하트를 누르면 곡 이름(live-…)으로 올린다', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    store.setNickname('동글이');
    makeSong('3f2a-77b1', '비 갠 오후', 'https://abc.supabase.co/storage/v1/object/public/songs/live-sad-3f2a-77b1.mp3');
    search = new URLSearchParams({ view: 'mine' });
    vi.mocked(songRanking).mockResolvedValueOnce([]);
    vi.mocked(shareSong).mockClear();
    vi.mocked(shareSong).mockResolvedValueOnce('song-live');
    renderScreen();

    const rows = await rowsOf('내 노래 순위');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent(/^–순위 없음비 갠 오후우울의 노래0$/);
    // 슬픔 구슬(m5)
    expect(rows[0].querySelector('img')!.getAttribute('src')).toContain('m5.webp');

    await userEvent.click(heart('비 갠 오후'));
    await waitFor(() => expect(heart('비 갠 오후')).toHaveAttribute('aria-pressed', 'true'));
    expect(shareSong).toHaveBeenCalledWith(supabase, 'live-sad-3f2a-77b1', '우울의 노래', '동글이', expect.any(String));
    vi.unstubAllEnvs();
  });
});
