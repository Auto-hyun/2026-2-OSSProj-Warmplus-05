import { Activity } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider, useAudio } from '@/components/audio/AudioProvider';
import { Outcome } from '@/components/create/Outcome';
import { toast } from '@/components/ui/Toast';
import { SONG_TITLE_MAX } from '@/lib/storage/store';
import { getBrowserStore } from '@/lib/storage/useApp';
import { MeButton } from './MeButton';
import { MeTabs } from './MeTabs';
import { MySongs } from './MySongs';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => null }));
vi.mock('@/components/ui/Toast', () => ({ toast: vi.fn() }));

const store = getBrowserStore();

/** 노래 한 곡을 만든다 (방금 만든 노래: 저장 전, 내 노래 맨 위 칸) */
function compose(id: string, title: string, file: string) {
  store.addPending({ taskId: id, title, source: { kind: 'words', words: ['sadness'] }, mode: 'sample' });
  store.completePending(id, [{ id, audioUrl: `/samples/${file}.mp3`, duration: null, temporary: false }]);
}

/** 저장한 노래 (결과를 닫아 방금 만든 노래 칸이 아니라 아래 목록에 나온다) */
function saved(id: string, title: string, file: string) {
  compose(id, title, file);
  store.setSongSaved(id, true);
  store.dismissOutcome();
}

/** 지금 재생 중인 곡 이름 (구슬 플레이어에 보이는 이름) */
function NowPlaying() {
  const { current } = useAudio();
  return <output aria-label="재생 중인 노래">{current?.title ?? '없음'}</output>;
}

function renderSongs() {
  return render(
    <AudioProvider>
      <MySongs />
      <NowPlaying />
    </AudioProvider>,
  );
}

const nowPlaying = () => screen.getByLabelText('재생 중인 노래').textContent;
const menuItem = (name: '이름 바꾸기' | '지우기') => screen.queryByRole('button', { name });
/** 시트가 닫히는 데 걸리는 시간(0.26초)보다 조금 더 기다린다 */
const afterSlide = () => act(() => new Promise((resolve) => setTimeout(resolve, 320)));

beforeEach(() => {
  for (const song of store.getState().songs) store.removeSong(song.id);
  store.dismissOutcome();
  localStorage.removeItem('omok:new-songs-seen');
  vi.mocked(toast).mockClear();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => vi.restoreAllMocks());

describe('내 노래 ⋮ 메뉴', () => {
  it('⋮를 다시 누르거나 바깥을 누르면 닫힌다', async () => {
    saved('a', '비 오는 날', 'sad-3');
    renderSongs();

    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 더 보기' }));
    expect(menuItem('지우기')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 더 보기' }));
    expect(menuItem('지우기')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 더 보기' }));
    await userEvent.click(document.body);
    expect(menuItem('지우기')).not.toBeInTheDocument();
  });

  it('시트에서 메뉴를 연 채 Esc를 누르면 메뉴만 닫히고 시트는 그대로다', async () => {
    saved('a', '비 오는 날', 'sad-3');
    render(
      <AudioProvider>
        <MeButton />
      </AudioProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: '내 기록과 내 정보' }));
    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 더 보기' }));

    await userEvent.keyboard('{Escape}');
    expect(menuItem('지우기')).not.toBeInTheDocument();
    await afterSlide();
    expect(screen.getByRole('dialog', { name: '내 기록과 내 정보' })).toBeInTheDocument();
  });
});

describe('내 노래 이름 바꾸기', () => {
  it('시트에서 이름을 바꾸다 Esc를 누르면 이름 바꾸기만 그만두고 시트는 그대로다 (저장한 노래, 방금 만든 노래)', async () => {
    saved('a', '비 오는 날', 'sad-3');
    compose('f', '평온의 노래', 'calm-3');
    render(
      <AudioProvider>
        <MeButton />
      </AudioProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: '내 기록과 내 정보' }));

    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 더 보기' }));
    await userEvent.click(screen.getByRole('button', { name: '이름 바꾸기' }));
    await userEvent.type(screen.getByRole('textbox', { name: '노래 이름' }), ' 2{Escape}');
    expect(screen.queryByRole('textbox', { name: '노래 이름' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '평온의 노래 이름 바꾸기' }));
    await userEvent.type(screen.getByRole('textbox', { name: '노래 이름' }), ' 2{Escape}');
    expect(screen.queryByRole('textbox', { name: '노래 이름' })).not.toBeInTheDocument();

    await afterSlide();
    expect(screen.getByRole('dialog', { name: '내 기록과 내 정보' })).toBeInTheDocument();
    expect(store.getState().songs.map((s) => s.title)).toEqual(['평온의 노래', '비 오는 날']);
  });

  it('재생 중인 노래 이름을 바꾸면 구슬 플레이어 이름도 바뀐다 (저장한 노래)', async () => {
    saved('a', '비 오는 날', 'sad-3');
    renderSongs();
    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 재생' }));
    expect(nowPlaying()).toBe('비 오는 날');

    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 더 보기' }));
    await userEvent.click(screen.getByRole('button', { name: '이름 바꾸기' }));
    const name = screen.getByRole('textbox', { name: '노래 이름' });
    await userEvent.clear(name);
    await userEvent.type(name, '밤에 듣는 노래{Enter}');

    expect(nowPlaying()).toBe('밤에 듣는 노래');
  });

  it('재생 중인 노래 이름을 바꾸면 구슬 플레이어 이름도 바뀐다 (방금 만든 노래)', async () => {
    compose('f', '평온의 노래', 'calm-3');
    renderSongs();
    await userEvent.click(screen.getByRole('button', { name: '평온의 노래 재생' }));

    await userEvent.click(screen.getByRole('button', { name: '평온의 노래 이름 바꾸기' }));
    const name = screen.getByRole('textbox', { name: '노래 이름' });
    await userEvent.clear(name);
    await userEvent.type(name, '아침 산책{Enter}');

    expect(nowPlaying()).toBe('아침 산책');
  });

  it('노래 완성 화면에서 틀어 둔 노래를 내 노래에서 이름 바꿔도 구슬 플레이어 이름이 바뀐다', async () => {
    compose('f', '평온의 노래', 'calm-3');
    render(
      <AudioProvider>
        <Outcome outcome={store.getState().outcome!} />
        <MySongs />
        <NowPlaying />
      </AudioProvider>,
    );
    // 완성 화면 노래 카드의 큰 재생 버튼
    await userEvent.click(screen.getAllByRole('button', { name: '평온의 노래 재생' })[0]);

    const fresh = screen.getByRole('region', { name: '방금 만든 노래' });
    await userEvent.click(within(fresh).getByRole('button', { name: '평온의 노래 이름 바꾸기' }));
    const name = within(fresh).getByRole('textbox', { name: '노래 이름' });
    await userEvent.clear(name);
    await userEvent.type(name, '아침 산책{Enter}');

    expect(nowPlaying()).toBe('아침 산책');
  });

  it('이름을 그대로 두고 저장하면 알림 없이 닫는다 (지금 규칙보다 긴 예전 이름도)', async () => {
    const long = '가'.repeat(SONG_TITLE_MAX + 5);
    saved('a', long, 'sad-3');
    renderSongs();

    await userEvent.click(screen.getByRole('button', { name: `${long} 더 보기` }));
    await userEvent.click(screen.getByRole('button', { name: '이름 바꾸기' }));
    await userEvent.click(screen.getByRole('button', { name: '저장' }));

    expect(toast).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox', { name: '노래 이름' })).not.toBeInTheDocument();
    expect(store.getState().songs[0].title).toBe(long);
  });

  it('방금 만든 노래도 이름을 그대로 두고 저장하면 알림 없이 닫는다', async () => {
    const long = '나'.repeat(SONG_TITLE_MAX + 5);
    compose('f', long, 'calm-3');
    renderSongs();

    await userEvent.click(screen.getByRole('button', { name: `${long} 이름 바꾸기` }));
    await userEvent.click(screen.getByRole('button', { name: '이름 저장' }));

    expect(toast).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox', { name: '노래 이름' })).not.toBeInTheDocument();
  });
});

describe('내 노래 지우기', () => {
  it('같은 곡 파일로 만든 다른 노래를 지워도 듣던 노래는 계속 나온다', async () => {
    saved('a', '비 오는 날', 'sad-3');
    saved('b', '슬픔의 노래', 'sad-3');
    renderSongs();
    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 재생' }));

    await userEvent.click(screen.getByRole('button', { name: '슬픔의 노래 더 보기' }));
    await userEvent.click(screen.getByRole('button', { name: '지우기' }));

    expect(store.getState().songs.map((s) => s.id)).toEqual(['a']);
    expect(nowPlaying()).toBe('비 오는 날');
  });

  it('듣던 노래를 지우면 재생을 끈다', async () => {
    saved('a', '비 오는 날', 'sad-3');
    renderSongs();
    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 재생' }));

    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 더 보기' }));
    await userEvent.click(screen.getByRole('button', { name: '지우기' }));

    expect(nowPlaying()).toBe('없음');
  });

  it('노래를 지워도 남은 노래의 표지 그림은 그대로다', async () => {
    saved('a', '첫 노래', 'sad-3');
    saved('b', '둘째 노래', 'calm-3');
    saved('c', '셋째 노래', 'happy-2');
    renderSongs();
    const cover = (title: string) => within(screen.getByRole('button', { name: `${title} 재생` }).closest('li')!).getByRole('presentation').getAttribute('src');
    const before = [cover('첫 노래'), cover('둘째 노래')];

    await userEvent.click(screen.getByRole('button', { name: '셋째 노래 더 보기' }));
    await userEvent.click(screen.getByRole('button', { name: '지우기' }));

    expect([cover('첫 노래'), cover('둘째 노래')]).toEqual(before);
  });
});

// Next(cacheComponents)는 떠난 화면(/me)을 지우지 않고 <Activity mode="hidden">으로 숨겼다가 다시 보여 준다
describe('/me 화면을 떠났다 돌아오면', () => {
  function Me({ mode }: { mode: 'visible' | 'hidden' }) {
    return (
      <AudioProvider>
        <Activity mode={mode}>
          <MeTabs tab="records" onTab={() => {}} />
        </Activity>
      </AudioProvider>
    );
  }

  it('보고 간 방금 만든 노래는 본 것으로 (새 노래 점이 꺼진다)', async () => {
    compose('f', '평온의 노래', 'calm-3');
    const { rerender } = render(<Me mode="visible" />);
    expect(screen.getByLabelText('새 노래')).toBeInTheDocument();

    rerender(<Me mode="hidden" />);
    // 다른 화면에 가 있는 동안
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    rerender(<Me mode="visible" />);
    expect(screen.queryByLabelText('새 노래')).not.toBeInTheDocument();
  });

  it('열어 둔 ⋮ 메뉴와 이름 바꾸기는 닫혀 있다', async () => {
    saved('a', '비 오는 날', 'sad-3');
    saved('b', '슬픔의 노래', 'calm-3');
    const { rerender } = render(<Me mode="visible" />);
    await userEvent.click(screen.getByRole('button', { name: '비 오는 날 더 보기' }));
    await userEvent.click(screen.getByRole('button', { name: '이름 바꾸기' }));
    await userEvent.click(screen.getByRole('button', { name: '슬픔의 노래 더 보기' }));

    rerender(<Me mode="hidden" />);
    rerender(<Me mode="visible" />);
    expect(menuItem('지우기')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: '노래 이름' })).not.toBeInTheDocument();
  });
});
