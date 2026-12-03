import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider, useAudio } from './AudioProvider';

function Player() {
  const { toggle } = useAudio();
  return (
    <button type="button" onClick={() => toggle({ title: '행복의 노래', url: '/samples/happy-1.mp3' })}>
      재생
    </button>
  );
}

describe('소리 재생', () => {
  afterEach(() => vi.restoreAllMocks());

  it('불러오다 실패한 곡을 다시 누르면 주소를 다시 넣어 처음부터 불러온다', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    const setSrc = vi.spyOn(HTMLMediaElement.prototype, 'src', 'set');
    const audios: HTMLAudioElement[] = [];
    const RealAudio = window.Audio;
    vi.spyOn(window, 'Audio').mockImplementation(function () {
      const audio = new RealAudio();
      audios.push(audio);
      return audio;
    });

    render(
      <AudioProvider>
        <Player />
      </AudioProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: '재생' }));
    expect(setSrc).toHaveBeenCalledTimes(1);

    // 지하철에서 연결이 끊겨 곡을 불러오지 못했다
    const [audio] = audios;
    Object.defineProperty(audio, 'error', { value: { code: 4 }, configurable: true });
    act(() => void audio.dispatchEvent(new Event('error')));

    await userEvent.click(screen.getByRole('button', { name: '재생' }));
    expect(setSrc).toHaveBeenCalledTimes(2);
  });

  it('같은 곡 파일로 만든 다른 사람의 노래를 누르면 소리는 이어 가고, 이름과 하트는 마지막에 누른 노래로 바꾼다', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    const setSrc = vi.spyOn(HTMLMediaElement.prototype, 'src', 'set');
    const url = '/samples/calm-5.mp3';

    function Two() {
      const { current, toggle } = useAudio();
      return (
        <>
          <button type="button" onClick={() => toggle({ title: '평온의 노래', url, song: { id: 'song-a', file: 'calm-5' } })}>
            앨리스 노래
          </button>
          <button type="button" onClick={() => toggle({ title: '평온과 안도의 노래', url, song: { id: 'song-b', file: 'calm-5' } })}>
            밥 노래
          </button>
          <p>{current && `${current.title} ${current.song && 'id' in current.song ? current.song.id : ''}`}</p>
        </>
      );
    }

    render(
      <AudioProvider>
        <Two />
      </AudioProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: '앨리스 노래' }));
    expect(screen.getByText('평온의 노래 song-a')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '밥 노래' }));
    expect(screen.getByText('평온과 안도의 노래 song-b')).toBeInTheDocument();
    expect(setSrc).toHaveBeenCalledTimes(1);
  });
});
