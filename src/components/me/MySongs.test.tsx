import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider, useAudio } from '@/components/audio/AudioProvider';
import { getBrowserStore } from '@/lib/storage/useApp';
import { MeButton } from './MeButton';
import { MySongs } from './MySongs';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => null }));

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

const menuItem = (name: '이름 바꾸기' | '지우기') => screen.queryByRole('button', { name });
/** 시트가 닫히는 데 걸리는 시간(0.26초)보다 조금 더 기다린다 */
const afterSlide = () => act(() => new Promise((resolve) => setTimeout(resolve, 320)));

beforeEach(() => {
  for (const song of store.getState().songs) store.removeSong(song.id);
  store.dismissOutcome();
  localStorage.removeItem('omok:new-songs-seen');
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
});
