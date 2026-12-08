import { act, render } from '@testing-library/react';
import { toast } from '@/components/ui/Toast';
import { TESTS } from '@/data/tests';
import { checkSong, startSong } from '@/lib/music/client';
import { getBrowserStore } from '@/lib/storage/useApp';
import { SongWatcher } from './SongWatcher';

/** 지금 보고 있는 화면 (주소의 ? 앞) */
let pathname = '/create';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));
vi.mock('@/lib/music/client', () => ({ checkSong: vi.fn(), startSong: vi.fn() }));
vi.mock('@/components/ui/Toast', () => ({ toast: vi.fn() }));

const store = getBrowserStore();
const words = { kind: 'words' as const, words: ['happy'] };

/** 10시에 작곡을 맡기고, 30분 동안 다른 앱에 있다가 돌아왔다 */
function leftForHalfAnHour() {
  vi.setSystemTime(new Date('2026-12-02T10:00:00+09:00'));
  store.addPending({ taskId: 'sample-happy-1.happy-2-1', title: '행복의 노래', source: words, mode: 'sample' });
  vi.setSystemTime(new Date('2026-12-02T10:30:00+09:00'));
}

describe('작곡 기다리기', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    store.clearRecords();
  });
  afterEach(() => vi.useRealTimers());

  it('맡긴 지 10분이 넘었어도 먼저 서버에 물어서, 다 된 곡은 받는다', async () => {
    leftForHalfAnHour();
    vi.mocked(checkSong).mockResolvedValue({ state: 'done', tracks: [{ id: 'a', audioUrl: '/samples/happy-1.mp3', duration: null, temporary: false }] });

    render(<SongWatcher />);
    await act(async () => void vi.advanceTimersByTime(2000));

    expect(store.getState().pending).toEqual([]);
    expect(store.getState().songs.map((s) => s.id)).toEqual(['a']);
  });

  it('서버도 아직 작곡 중인데 10분이 넘었으면 멈춘다', async () => {
    leftForHalfAnHour();
    vi.mocked(checkSong).mockResolvedValue({ state: 'composing' });

    render(<SongWatcher />);
    await act(async () => void vi.advanceTimersByTime(2000));

    expect(store.getState().pending).toEqual([]);
    expect(store.getState().outcome).toEqual({ error: expect.stringContaining('너무 오래') });
  });
});

describe('실시간 작곡이 실패했을 때 (곡 풀 노래로 대신 받기)', () => {
  const live = 'live-1800000000000-joy-task-1';
  const pool = 'sample-happy-3-1800000000000';
  const poolTrack = { id: `${pool}-1`, audioUrl: '/samples/happy-3.mp3', duration: null, temporary: false };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T10:00:00+09:00'));
    // 앞 테스트가 남긴 대기 작업과 결과를 치운다
    for (const left of store.getState().pending) store.failPending(left.taskId, '');
    store.dismissOutcome();
    vi.mocked(checkSong).mockReset();
    vi.mocked(startSong).mockReset();
    store.addPending({ taskId: live, title: '행복의 노래', source: words, mode: 'suno' });
  });
  afterEach(() => vi.useRealTimers());

  it('서버가 곡 풀로 바꾸라고 하면 실패로 끝내지 않고, 같은 재료로 곡 풀 노래를 받아 내 노래에 넣는다', async () => {
    vi.mocked(checkSong).mockImplementation(async (taskId) =>
      taskId === live ? { state: 'failed', reason: '오목이가 곡을 끝내지 못했어요.', fallback: true } : { state: 'done', tracks: [poolTrack] },
    );
    vi.mocked(startSong).mockResolvedValue({ taskId: pool, mode: 'sample' });

    render(<SongWatcher />);
    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)));

    expect(startSong).toHaveBeenCalledWith(words, [], { fallback: true });
    expect(store.getState().pending.map((p) => [p.taskId, p.mode])).toEqual([[pool, 'sample']]);
    expect(store.getState().outcome).toBeNull();

    await act(async () => void (await vi.advanceTimersByTimeAsync(2000)));

    expect(store.getState().pending).toEqual([]);
    expect(store.getState().songs).toMatchObject([{ title: '행복의 노래', audioUrl: '/samples/happy-3.mp3', mode: 'sample' }]);
  });

  it('곡 풀 노래를 받지 못하면(네트워크) 기다리던 작업을 그대로 두고 다음 확인 때 다시 받는다', async () => {
    vi.mocked(checkSong).mockResolvedValue({ state: 'failed', reason: '오목이가 곡을 끝내지 못했어요.', fallback: true });
    vi.mocked(startSong).mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ taskId: pool, mode: 'sample' });

    render(<SongWatcher />);
    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)));
    expect(store.getState().pending.map((p) => p.taskId)).toEqual([live]);
    expect(store.getState().outcome).toBeNull();

    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)));
    expect(store.getState().pending.map((p) => p.taskId)).toEqual([pool]);
  });

  it('곡 풀로 바꾸라는 말이 없는 실패는 예전처럼 실패로 끝낸다', async () => {
    vi.mocked(checkSong).mockResolvedValue({ state: 'failed', reason: '작곡 작업을 찾지 못했어요.' });

    render(<SongWatcher />);
    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)));

    expect(startSong).not.toHaveBeenCalled();
    expect(store.getState().pending).toEqual([]);
    expect(store.getState().outcome).toEqual({ error: '작곡 작업을 찾지 못했어요.' });
  });
});

// 테스트를 마치면 결과 화면이 노래가 다 될 때까지 기다렸다가 결과와 함께 노래를 튼다: 그 화면에서는 완성 알림이 필요 없다
describe('심리테스트로 만든 노래가 다 됐을 때 알림', () => {
  const test = TESTS[0];
  const result = test.results[0];
  const source = { kind: 'test' as const, testId: test.id, resultId: result.id };
  const done = { state: 'done' as const, tracks: [{ id: 'live-1', audioUrl: '/samples/happy-3.mp3', duration: null, temporary: false }] };

  beforeEach(() => {
    vi.useFakeTimers();
    for (const left of store.getState().pending) store.failPending(left.taskId, '');
    store.dismissOutcome();
    vi.mocked(toast).mockClear();
    vi.mocked(checkSong).mockReset().mockResolvedValue(done);
    store.addPending({ taskId: 'sample-happy-3-1', title: `${result.name}의 노래`, source, mode: 'sample' });
  });
  afterEach(() => {
    vi.useRealTimers();
    pathname = '/create';
    window.history.replaceState(null, '', '/');
  });

  it('그 결과 화면에 있으면 알리지 않는다', async () => {
    pathname = `/tests/${test.id}`;
    window.history.replaceState(null, '', `/tests/${test.id}?result=${result.id}`);
    render(<SongWatcher />);
    await act(async () => void (await vi.advanceTimersByTimeAsync(2000)));
    expect(store.getState().pending).toEqual([]);
    expect(toast).not.toHaveBeenCalled();
  });

  it('다른 화면에 있으면 알리고, 들어 보기는 결과와 노래가 함께 있는 결과 화면으로 간다', async () => {
    pathname = '/map';
    window.history.replaceState(null, '', '/map');
    render(<SongWatcher />);
    await act(async () => void (await vi.advanceTimersByTimeAsync(2000)));
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('완성했어요'), {
      action: { label: '들어 보기', href: `/tests/${test.id}?result=${result.id}` },
    });
  });

  it('같은 테스트의 다른 결과 화면이면 알린다', async () => {
    const other = test.results[1];
    pathname = `/tests/${test.id}`;
    window.history.replaceState(null, '', `/tests/${test.id}?result=${other.id}`);
    render(<SongWatcher />);
    await act(async () => void (await vi.advanceTimersByTimeAsync(2000)));
    expect(toast).toHaveBeenCalledTimes(1);
  });
});
