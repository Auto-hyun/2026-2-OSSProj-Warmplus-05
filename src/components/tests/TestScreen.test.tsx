import { Activity, act, type ReactElement, type ReactNode } from 'react';
import { fireEvent, render as renderUi, screen } from '@testing-library/react';
import { AudioProvider, useAudio } from '@/components/audio/AudioProvider';
import { TESTS } from '@/data/tests';
import { startSong } from '@/lib/music/client';
import { getBrowserStore } from '@/lib/storage/useApp';
import { resultFor } from '@/lib/tests';
import { TestScreen } from './TestScreen';

const replace = vi.fn();
const push = vi.fn();
/** 주소의 ?뒤 (결과 다시 보기는 result=) */
let search = '';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, back: vi.fn(), push }),
  useSearchParams: () => new URLSearchParams(search),
  usePathname: () => '/tests/x',
}));
vi.mock('@/lib/events', () => ({ track: vi.fn() }));
vi.mock('@/lib/music/client', () => ({ startSong: vi.fn(), checkSong: vi.fn() }));

/** 지금 재생 중인 노래 이름 (구슬 플레이어에 보이는 이름) */
function NowPlaying() {
  const { current } = useAudio();
  return <output aria-label="재생 중인 노래">{current?.title ?? '없음'}</output>;
}

/** 앱처럼 재생기 안에 띄운다 (결과가 뜨면 노래가 저절로 나온다) */
function Player({ children }: { children: ReactNode }) {
  return (
    <AudioProvider>
      {children}
      <NowPlaying />
    </AudioProvider>
  );
}
const render = (ui: ReactElement) => renderUi(ui, { wrapper: Player });

const store = getBrowserStore();

beforeEach(() => {
  // jsdom에는 소리가 없다: 재생·멈춤·불러오기는 된 것으로 친다
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.mocked(startSong).mockReset().mockResolvedValue({ taskId: 'task-1', mode: 'suno' });
  push.mockClear();
  // 앞 테스트가 맡긴 작곡과 만든 노래를 치운다
  for (const left of store.getState().pending) store.failPending(left.taskId, '');
  store.dismissOutcome();
  store.clearRecords();
});
afterEach(() => vi.restoreAllMocks());

const test = TESTS[0];
const choices = () => screen.getAllByRole('radio');
const progress = () => screen.getByRole('progressbar').getAttribute('aria-valuenow');

/** 시작하고 앞 문항들을 첫 번째 답으로 넘긴다 */
function answerUntil(questionIndex: number) {
  fireEvent.click(screen.getByRole('button', { name: '테스트 시작하기' }));
  for (let i = 0; i < questionIndex; i++) {
    fireEvent.click(choices()[0]);
    act(() => vi.advanceTimersByTime(200));
  }
}

// 답을 고르면 160ms 뒤 다음 문항으로 넘어간다. 그 사이 뒤로 가거나 화면을 떠나면 넘기기를 취소해야 한다
describe('심리테스트: 답을 고른 직후 뒤로·떠나기', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    replace.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('고르자마자 뒤로를 누르면 앞 문항에 머문다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(2);
    expect(progress()).toBe('3');
    fireEvent.click(choices()[2]);
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    act(() => vi.advanceTimersByTime(200));
    expect(progress()).toBe('2');
  });

  it('마지막 문항에서 고르자마자 뒤로를 누르면 결과를 저장하지 않는다', () => {
    const before = getBrowserStore().getState().tests.length;
    render(<TestScreen testId={test.id} />);
    answerUntil(test.questions.length - 1);
    fireEvent.click(choices()[3]);
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    act(() => vi.advanceTimersByTime(200));
    expect(replace).not.toHaveBeenCalled();
    expect(getBrowserStore().getState().tests.length).toBe(before);
  });

  it('고르자마자 이전 문항 버튼을 눌러도 앞 문항에 머문다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(2);
    fireEvent.click(choices()[2]);
    fireEvent.click(screen.getByRole('button', { name: '이전 문항' }));
    act(() => vi.advanceTimersByTime(200));
    expect(progress()).toBe('2');
  });

  it('고르자마자 다른 화면으로 가면(숨김) 결과 화면으로 끌고 오지 않고, 돌아와서 다시 고를 수 있다', () => {
    const ui = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <TestScreen testId={test.id} />
      </Activity>
    );
    const { rerender } = render(ui('visible'));
    answerUntil(test.questions.length - 1);
    fireEvent.click(choices()[3]);
    rerender(ui('hidden'));
    act(() => vi.advanceTimersByTime(200));
    expect(replace).not.toHaveBeenCalled();

    rerender(ui('visible'));
    fireEvent.click(choices()[0]);
    act(() => vi.advanceTimersByTime(200));
    expect(replace).toHaveBeenCalledTimes(1);
  });
});

describe('심리테스트: 이전·다음 문항 버튼과 진행 바', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    replace.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  const prevButton = () => screen.getByRole('button', { name: '이전 문항' });
  const nextButton = () => screen.getByRole('button', { name: /다음 문항|결과 보기/ });

  it('첫 문항에선 이전 문항이, 답하지 않은 문항에선 다음 문항이 꺼져 있다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(0);
    expect(prevButton()).toBeDisabled();
    expect(nextButton()).toBeDisabled();
  });

  it('이전 문항으로 가면 고른 답이 보이고, 다음 문항으로 답해 둔 곳까지 다시 간다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(3);
    expect(progress()).toBe('4');
    fireEvent.click(prevButton());
    fireEvent.click(prevButton());
    expect(progress()).toBe('2');
    expect(choices()[0]).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(nextButton());
    fireEvent.click(nextButton());
    expect(progress()).toBe('4');
    // 아직 답하지 않은 문항에서는 더 못 간다
    expect(nextButton()).toBeDisabled();
  });

  it('이전 문항에서 답을 바꾸면 바뀐 답으로 결과가 나온다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(test.questions.length - 1);
    fireEvent.click(prevButton());
    // 마지막 바로 앞 문항의 답을 바꾸면 자동으로 마지막 문항으로 간다
    fireEvent.click(choices()[1]);
    act(() => vi.advanceTimersByTime(200));
    expect(progress()).toBe(String(test.questions.length));
    fireEvent.click(choices()[0]);
    act(() => vi.advanceTimersByTime(200));
    expect(replace).toHaveBeenCalledTimes(1);
    const saved = getBrowserStore().getState().tests[0];
    const q = test.questions[test.questions.length - 2];
    expect(saved.answers?.[test.questions.length - 2]).toEqual({ q: q.text, a: q.choices[1].label });
  });

  it('맨 위 제목은 숲 이름이 아니라 테스트 이름', () => {
    render(<TestScreen testId={test.id} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(test.title);
    answerUntil(0);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(test.title);
  });

  it('진행 바에 문항마다 멈추는 동그라미가 있다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(0);
    expect(screen.getByRole('progressbar').querySelectorAll('span')).toHaveLength(test.questions.length);
  });
});

// 전에 이 테스트를 했으면 시작 화면에 지난 결과: 노래를 새로 만들지 않고 그 결과 화면(결과와 노래)으로 간다
describe('심리테스트: 지난 결과', () => {
  afterEach(() => sessionStorage.clear());

  it('지난 결과 확인하기를 누르면 그 결과 화면으로 간다', () => {
    const last = test.results[0];
    store.saveTestResult(test.id, last.id);
    render(<TestScreen testId={test.id} />);
    expect(screen.getByText('지난번 결과')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '지난 결과 확인하기' })).toHaveAttribute('href', `/tests/${test.id}?result=${last.id}`);
    expect(screen.queryByRole('button', { name: '이 결과로 노래 만들기' })).not.toBeInTheDocument();
  });

  it('공유 링크·게스트로 온 사람에겐 지난 결과를 보여 주지 않는다', () => {
    store.saveTestResult(test.id, test.results[0].id);
    sessionStorage.setItem('omok:shared-test', test.id);
    render(<TestScreen testId={test.id} />);
    expect(screen.queryByText('지난번 결과')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '지난 결과 확인하기' })).not.toBeInTheDocument();
  });
});

// 테스트에 집중하게 오른쪽 위 지도 버튼은 두지 않는다 (게스트 체험도 테스트 화면만 쓴다)
describe('심리테스트: 지도 버튼 없음', () => {
  afterEach(() => {
    search = '';
  });

  it('시작·문항·결과 화면 어디에도 지도 버튼이 없다', () => {
    const { unmount } = render(<TestScreen testId={test.id} />);
    expect(screen.queryByRole('link', { name: '마음 마을 지도로 가기' })).not.toBeInTheDocument();
    answerUntil(0);
    expect(screen.queryByRole('link', { name: '마음 마을 지도로 가기' })).not.toBeInTheDocument();
    unmount();

    search = `result=${test.results[0].id}`;
    render(<TestScreen testId={test.id} />);
    expect(screen.getByRole('button', { name: '이 유형으로 노래 만들기' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '마음 마을 지도로 가기' })).not.toBeInTheDocument();
  });
});

// 마지막 답을 고르면 노래를 바로 맡기고, 노래가 다 될 때까지 결과 속 모습과 진행도를 보여 준 뒤 결과와 노래를 함께 띄워 저절로 튼다
describe('심리테스트: 결과와 함께 나오는 노래', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    replace.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    search = '';
    sessionStorage.clear();
  });

  // 모든 문항에 첫 번째 답을 고르면 나오는 결과
  const result = resultFor(test, test.questions.map(() => 0));
  const source = { kind: 'test' as const, testId: test.id, resultId: result.id };
  const track = (id: string) => ({ id, audioUrl: '/samples/happy-3.mp3', duration: null, temporary: false });
  const title = `${result.name}의 노래`;
  const percent = () => screen.getByRole('progressbar', { name: '노래 만드는 중' }).getAttribute('aria-valuenow');
  const resultHeading = () => screen.queryByRole('heading', { level: 2, name: new RegExp(result.name) });
  const nowPlaying = () => screen.getByRole('status', { name: '재생 중인 노래' });

  /** 첫 번째 답으로 끝까지 답하고, 앱처럼 결과 주소로 옮긴다 */
  async function finishTest() {
    const view = render(<TestScreen testId={test.id} />);
    answerUntil(test.questions.length - 1);
    fireEvent.click(choices()[0]);
    act(() => vi.advanceTimersByTime(200));
    // 작곡 맡기기 (서버 답)
    await act(async () => {});
    search = String(replace.mock.calls.at(-1)?.[0]).split('?')[1];
    view.rerender(<TestScreen testId={test.id} />);
  }

  it('마지막 답을 고르면 노래를 맡기고, 결과 대신 결과 속 모습을 한 줄씩 바꿔 보여 주며 진행도가 오른다', async () => {
    await finishTest();
    expect(startSong).toHaveBeenCalledWith(source, []);
    expect(store.getState().pending).toEqual([expect.objectContaining({ source, title })]);
    expect(screen.getByRole('heading', { name: '결과에 어울리는 노래를 만들고 있어요' })).toBeInTheDocument();
    expect(resultHeading()).toBeNull();
    expect(screen.getByText(result.traits[0])).toBeInTheDocument();
    expect(percent()).toBe('0');

    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText(result.traits[1])).toBeInTheDocument();
    // 실시간 작곡은 보통 45초: 10초면 40%쯤
    act(() => vi.advanceTimersByTime(7000));
    expect(Number(percent())).toBeGreaterThan(30);
    expect(Number(percent())).toBeLessThan(50);
  });

  it('노래가 다 되면 100%를 잠깐 보여 주고, 결과와 노래가 함께 뜨면서 저절로 나온다', async () => {
    await finishTest();
    act(() => store.completePending('task-1', [track('live-1')]));
    expect(percent()).toBe('100');
    expect(resultHeading()).toBeNull();

    act(() => vi.advanceTimersByTime(700));
    expect(resultHeading()).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '이 유형으로 만든 노래' })).toHaveTextContent(title);
    expect(nowPlaying()).toHaveTextContent(title);
    // 노래가 있으니 아래 '노래 만들기' 버튼은 없다
    expect(screen.queryByRole('button', { name: '이 유형으로 노래 만들기' })).toBeNull();
  });

  it('30초가 지나면 결과 먼저 보기가 나오고, 누르면 결과와 진행도를 보여 주다가 다 되면 노래가 저절로 나온다', async () => {
    await finishTest();
    const skip = screen.getByRole('button', { name: '결과 먼저 보기', hidden: true });
    expect(skip).toHaveClass('invisible');
    act(() => vi.advanceTimersByTime(30_000));
    expect(skip).not.toHaveClass('invisible');

    fireEvent.click(skip);
    expect(resultHeading()).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '노래 만드는 중' })).toBeInTheDocument();
    expect(nowPlaying()).toHaveTextContent('없음');

    act(() => store.completePending('task-1', [track('live-1')]));
    expect(screen.getByRole('region', { name: '이 유형으로 만든 노래' })).toBeInTheDocument();
    expect(nowPlaying()).toHaveTextContent(title);
  });

  it('작곡이 노래 없이 끝나면 결과만 보여 주고, 전에 저장한 같은 유형의 노래를 대신 틀지 않는다', async () => {
    store.addPending({ taskId: 'old', title: '지난번 노래', source, mode: 'sample' });
    store.completePending('old', [track('old-song')]);
    store.setSongSaved('old-song', true);

    await finishTest();
    expect(screen.getByRole('heading', { name: '결과에 어울리는 노래를 만들고 있어요' })).toBeInTheDocument();
    act(() => store.failPending('task-1', '작곡이 너무 오래 걸려서 멈췄어요.'));
    act(() => vi.advanceTimersByTime(0));
    expect(resultHeading()).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '이 유형으로 만든 노래' })).toHaveTextContent('지난번 노래');
    expect(nowPlaying()).toHaveTextContent('없음');
  });

  it('다른 노래를 만들고 있으면 새로 맡기지 않고 결과를 바로 보여 준다', async () => {
    store.addPending({ taskId: 'words-1', title: '행복의 노래', source: { kind: 'words', words: ['happy'] }, mode: 'sample' });
    await finishTest();
    expect(startSong).not.toHaveBeenCalled();
    expect(resultHeading()).toBeInTheDocument();
    // 노래 만들기를 누르면 만들고 있는 그 노래로 간다
    fireEvent.click(screen.getByRole('button', { name: '이 유형으로 노래 만들기' }));
    expect(push).toHaveBeenCalledWith('/create?view=song');
  });

  it('지난 결과를 다시 보면 그 결과로 만든 노래를 보여 주되 저절로 틀지는 않는다', () => {
    store.addPending({ taskId: 'old', title, source, mode: 'sample' });
    store.completePending('old', [track('old-song')]);
    search = `result=${result.id}`;
    render(<TestScreen testId={test.id} />);
    expect(screen.getByRole('region', { name: '이 유형으로 만든 노래' })).toHaveTextContent(title);
    expect(nowPlaying()).toHaveTextContent('없음');
  });

  it('노래가 없는 결과에서 노래 만들기를 누르면 그 자리에서 기다렸다가, 다 되면 결과와 노래가 함께 나온다', async () => {
    search = `result=${result.id}`;
    render(<TestScreen testId={test.id} />);
    fireEvent.click(screen.getByRole('button', { name: '이 유형으로 노래 만들기' }));
    await act(async () => {});
    expect(startSong).toHaveBeenCalledWith(source, []);
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: '결과에 어울리는 노래를 만들고 있어요' })).toBeInTheDocument();

    act(() => store.completePending('task-1', [track('live-1')]));
    act(() => vi.advanceTimersByTime(700));
    expect(resultHeading()).toBeInTheDocument();
    expect(nowPlaying()).toHaveTextContent(title);
  });

  it('공유 링크로 처음 온 사람은 로그인 없이 결과와 노래를 받고, 아래 카카오 로그인 버튼으로 홈에 들어간다', async () => {
    // 공유 링크로 이 탭에 와서 테스트를 했고, 아직 앱을 시작하지 않았다 (lib/sharedTest)
    sessionStorage.setItem('omok:shared-test', test.id);
    await finishTest();
    act(() => store.completePending('task-1', [track('live-1')]));
    act(() => vi.advanceTimersByTime(700));
    expect(screen.getByText('더 많은 심리테스트는 로그인하고 만나 볼 수 있어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '카카오 로그인' })).toBeInTheDocument();

    // 노래 저장은 로그인하고: 눌러도 저장하지 않는다
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(store.getState().songs.find((s) => s.saved)).toBeUndefined();
  });

  it('카카오로 처음 가입해 하는 첫 테스트는 노래까지 받은 뒤 아래 버튼으로 홈에 간다', async () => {
    sessionStorage.setItem('omok:first-test', test.id);
    await finishTest();
    act(() => store.completePending('task-1', [track('live-1')]));
    act(() => vi.advanceTimersByTime(700));
    expect(screen.getByRole('link', { name: '홈으로 가기' })).toHaveAttribute('href', '/');
  });

  it('작곡을 맡기지 못하면 결과만 보여 준다', async () => {
    vi.mocked(startSong).mockRejectedValue(new Error('작곡을 맡기지 못했어요.'));
    await finishTest();
    act(() => vi.advanceTimersByTime(0));
    expect(resultHeading()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '이 유형으로 노래 만들기' })).toBeInTheDocument();
  });
});
