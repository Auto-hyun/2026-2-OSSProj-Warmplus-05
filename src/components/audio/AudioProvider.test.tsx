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

// 노래가 다 되면 누르지 않아도 저절로 튼다 (심리테스트 결과). 아이폰은 누를 때 한 번 재생해 본 소리 요소만 나중에 스스로 재생할 수 있다
describe('저절로 틀기와 소리 풀기', () => {
  afterEach(() => vi.restoreAllMocks());

  const song = { title: '번아웃의 노래', url: '/samples/stress-3.mp3' };

  /** 저절로 틀기(노래가 다 됐을 때)와 소리 풀기(마지막 답을 누를 때)를 부르는 자리 */
  function Controls() {
    const { current, autoplay, unlock } = useAudio();
    return (
      <>
        <button type="button" onClick={() => autoplay(song)}>
          노래 완성
        </button>
        <button type="button" onClick={() => unlock()}>
          마지막 답
        </button>
        <output aria-label="재생 중인 노래">{current?.title ?? '없음'}</output>
      </>
    );
  }

  /** 재생기와, 그 안의 소리 요소 */
  function setup() {
    const audios: HTMLAudioElement[] = [];
    const RealAudio = window.Audio;
    vi.spyOn(window, 'Audio').mockImplementation(function () {
      const el = new RealAudio();
      audios.push(el);
      return el;
    });
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
    render(
      <AudioProvider>
        <Controls />
        <Player />
      </AudioProvider>,
    );
    return audios[0];
  }

  const nowPlaying = () => screen.getByRole('status', { name: '재생 중인 노래' });

  it('누르지 않아도 곡을 튼다', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const el = setup();
    await userEvent.click(screen.getByRole('button', { name: '노래 완성' }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(el.getAttribute('src')).toBe(song.url);
    expect(nowPlaying()).toHaveTextContent(song.title);
  });

  it('브라우저가 자동 재생을 막으면 곡을 내려 두고, 재생 버튼으로 들을 수 있게 둔다', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('막힘', 'NotAllowedError'));
    const el = setup();
    await userEvent.click(screen.getByRole('button', { name: '노래 완성' }));
    expect(el.getAttribute('src')).toBeNull();
    expect(nowPlaying()).toHaveTextContent('없음');
  });

  it('재생해 본 적이 없으면 누르는 순간 무음을 잠깐 틀었다가 비워 두고, 한 번 풀었으면 다시 틀지 않는다', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const el = setup();
    await userEvent.click(screen.getByRole('button', { name: '마지막 답' }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(el.getAttribute('src')).toBeNull();
    // 무음은 재생 중으로 치지 않는다
    expect(nowPlaying()).toHaveTextContent('없음');

    await userEvent.click(screen.getByRole('button', { name: '마지막 답' }));
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('곡을 눌러 재생해 봤으면 소리를 풀 필요가 없다', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const el = setup();
    await userEvent.click(screen.getByRole('button', { name: '재생' }));
    expect(play).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: '마지막 답' }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(el.getAttribute('src')).toBe('/samples/happy-1.mp3');
  });
});
