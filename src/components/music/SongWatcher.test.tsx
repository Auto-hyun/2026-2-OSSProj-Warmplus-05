import { act, render } from '@testing-library/react';
import { checkSong } from '@/lib/music/client';
import { getBrowserStore } from '@/lib/storage/useApp';
import { SongWatcher } from './SongWatcher';

vi.mock('next/navigation', () => ({ usePathname: () => '/create' }));
vi.mock('@/lib/music/client', () => ({ checkSong: vi.fn() }));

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
