import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider, useAudio } from '@/components/audio/AudioProvider';
import { songTitleIdeas } from '@/lib/music/titles';
import { getBrowserStore } from '@/lib/storage/useApp';
import { Outcome } from './Outcome';

const store = getBrowserStore();
const source = { kind: 'words' as const, words: ['sadness'] };

/** 슬픔으로 노래 한 곡을 만들고 완성 화면을 띄운다 (extra: 같은 재생기 안에 함께 띄울 것) */
function composed(extra?: ReactNode) {
  store.addPending({ taskId: 't1', title: '슬픔의 노래', source, mode: 'sample' });
  store.completePending('t1', [{ id: 's1', audioUrl: '/samples/sad-3.mp3', duration: null, temporary: false }]);
  const outcome = store.getState().outcome!;
  render(
    <AudioProvider>
      <Outcome outcome={outcome} />
      {extra}
    </AudioProvider>,
  );
  return screen.getByLabelText('노래 이름');
}

/** 지금 재생 중인 곡 이름 (구슬 플레이어에 보이는 이름) */
function NowPlaying() {
  const { current } = useAudio();
  return <output aria-label="재생 중인 노래">{current?.title ?? '없음'}</output>;
}

const title = () => store.getState().songs[0].title;

describe('노래 완성 화면의 노래 카드', () => {
  beforeEach(() => store.clearRecords());
  afterEach(() => vi.restoreAllMocks());

  it('만든 노래 한 곡을 크게 보여 주고, 들을 수 있다', () => {
    expect(composed()).toHaveValue('슬픔의 노래');
    expect(screen.getAllByRole('button', { name: /재생$/ })).toHaveLength(1);
  });

  it('이름 추천받기를 누르면 추천 이름이 써지고, 다시 누르면 다른 이름으로 바뀐다', async () => {
    composed();

    await userEvent.click(screen.getByRole('button', { name: '이름 추천받기' }));
    const first = title();
    expect(songTitleIdeas(source)).toContain(first);
    expect(screen.getByLabelText('노래 이름')).toHaveValue(first);

    await userEvent.click(screen.getByRole('button', { name: '이름 추천받기' }));
    expect(title()).not.toBe(first);
    expect(screen.getByLabelText('노래 이름')).toHaveValue(title());
  });

  it('써진 이름을 눌러 직접 바꿀 수 있고, 비우면 원래 이름으로 돌아간다', async () => {
    const name = composed();

    await userEvent.clear(name);
    await userEvent.type(name, '퇴근길 플레이리스트{Enter}');
    expect(title()).toBe('퇴근길 플레이리스트');
    expect(screen.getByLabelText('노래 이름')).toHaveValue('퇴근길 플레이리스트');

    await userEvent.clear(screen.getByLabelText('노래 이름'));
    await userEvent.tab();
    expect(title()).toBe('퇴근길 플레이리스트');
    expect(screen.getByLabelText('노래 이름')).toHaveValue('퇴근길 플레이리스트');
  });

  it('듣고 있는 노래 이름을 바꾸면 구슬 플레이어 이름도 바뀐다', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    composed(<NowPlaying />);
    await userEvent.click(screen.getByRole('button', { name: `${title()} 재생` }));

    await userEvent.click(screen.getByRole('button', { name: '이름 추천받기' }));
    expect(screen.getByLabelText('재생 중인 노래')).toHaveTextContent(title());
  });
});
