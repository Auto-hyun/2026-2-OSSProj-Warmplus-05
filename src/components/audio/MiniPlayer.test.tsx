import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AudioProvider, useAudio } from './AudioProvider';
import { MiniPlayer } from './MiniPlayer';

// Supabase가 없으면 좋아요 하트는 숨는다 (하트는 Music Top 10 시험에서 본다)
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => null }));
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

/** 우울의 노래(sad-3): 슬픔 구슬(m5) */
const SONG = { title: '비 오는 밤', url: '/samples/sad-3.mp3' };

function Songs() {
  const { toggle } = useAudio();
  return (
    <button type="button" onClick={() => toggle(SONG)}>
      노래 틀기
    </button>
  );
}

function renderPlayer() {
  render(
    <AudioProvider>
      <p>홈 화면</p>
      <Songs />
      <MiniPlayer above="tabs" />
    </AudioProvider>,
  );
}

describe('재생 구슬', () => {
  beforeEach(() => {
    // jsdom은 소리를 내지 못해서, 재생·일시정지 신호만 흉내 낸다
    let paused = true;
    vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(() => paused);
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
      paused = false;
      this.dispatchEvent(new Event('play'));
      return Promise.resolve();
    });
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
      paused = true;
      this.dispatchEvent(new Event('pause'));
    });
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('곡이 나오면 곡 감정 색 구슬만 돌고, 누르면 길어져 멈추거나 끌 수 있다', async () => {
    renderPlayer();
    expect(screen.queryByRole('button', { name: /비 오는 밤/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '노래 틀기' }));
    const marble = screen.getByRole('button', { name: '비 오는 밤 재생 중' });
    expect(marble).toHaveAttribute('aria-expanded', 'false');
    const img = marble.querySelector('img')!;
    expect(img.getAttribute('src')).toContain('m5.webp');
    expect(img.style.animationPlayState).toBe('running');
    // 접혀 있을 때는 구슬만: 멈춤·끄기는 아직 누를 수 없다
    expect(screen.queryByRole('button', { name: '비 오는 밤 일시정지' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '재생 끄기' })).not.toBeInTheDocument();

    await userEvent.click(marble);
    expect(marble).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByRole('button', { name: '비 오는 밤 일시정지' }));
    // 멈추면 구슬도 그 자리에 선다
    expect(marble).toHaveAccessibleName('비 오는 밤 일시정지됨');
    expect(img.style.animationPlayState).toBe('paused');

    await userEvent.click(screen.getByRole('button', { name: '재생 끄기' }));
    expect(screen.queryByRole('button', { name: /비 오는 밤/ })).not.toBeInTheDocument();
  });

  it('실시간으로 만든 곡은 곡 이름에 담긴 감정의 구슬이 돈다 (화남: m6)', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
    function LiveSong() {
      const { toggle } = useAudio();
      const url = 'https://abc.supabase.co/storage/v1/object/public/songs/live-angry-3f2a-77b1.mp3';
      return (
        <button type="button" onClick={() => toggle({ title: '화가 난 날', url })}>
          실시간 곡 틀기
        </button>
      );
    }
    render(
      <AudioProvider>
        <LiveSong />
        <MiniPlayer above="tabs" />
      </AudioProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: '실시간 곡 틀기' }));
    expect(screen.getByRole('button', { name: '화가 난 날 재생 중' }).querySelector('img')!.getAttribute('src')).toContain('m6.webp');
    vi.unstubAllEnvs();
  });

  it('펼친 채로 바깥을 누르면 다시 구슬만 남고, 끈 뒤 다음 곡도 접힌 구슬로 시작한다', async () => {
    renderPlayer();
    await userEvent.click(screen.getByRole('button', { name: '노래 틀기' }));
    await userEvent.click(screen.getByRole('button', { name: '비 오는 밤 재생 중' }));
    expect(screen.getByRole('button', { name: '재생 끄기' })).toBeInTheDocument();

    await userEvent.click(screen.getByText('홈 화면'));
    expect(screen.getByRole('button', { name: '비 오는 밤 재생 중' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: '재생 끄기' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '비 오는 밤 재생 중' }));
    await userEvent.click(screen.getByRole('button', { name: '재생 끄기' }));
    await userEvent.click(screen.getByRole('button', { name: '노래 틀기' }));
    expect(screen.getByRole('button', { name: '비 오는 밤 재생 중' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('구슬을 끌면 아래 가운데에 쓰레기통이 나오고, 쓰레기통에 놓으면 재생이 꺼진다', async () => {
    renderPlayer();
    await userEvent.click(screen.getByRole('button', { name: '노래 틀기' }));
    const marble = screen.getByRole('button', { name: '비 오는 밤 재생 중' });
    // 쓰레기통은 (200, 760) 가운데에 있다고 친다
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(172, 732, 56, 56));

    // 조금 움직인 건 끌기가 아니다
    fireEvent.pointerDown(marble, { clientX: 340, clientY: 600 });
    fireEvent.pointerMove(marble, { clientX: 342, clientY: 601 });
    expect(screen.queryByRole('img', { name: /재생 끄기/ })).not.toBeInTheDocument();

    fireEvent.pointerMove(marble, { clientX: 300, clientY: 680 });
    expect(screen.getByRole('img', { name: '여기에 놓으면 재생 끄기' })).toBeInTheDocument();
    fireEvent.pointerMove(marble, { clientX: 205, clientY: 755 });
    expect(screen.getByRole('img', { name: '놓으면 재생 끄기' })).toBeInTheDocument();
    fireEvent.pointerUp(marble, { clientX: 205, clientY: 755 });

    expect(screen.queryByRole('button', { name: /비 오는 밤/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /재생 끄기/ })).not.toBeInTheDocument();
  });

  it('쓰레기통 밖에 놓으면 구슬은 그 자리로 옮겨지고, 끌기는 누르기로 치지 않는다', async () => {
    renderPlayer();
    await userEvent.click(screen.getByRole('button', { name: '노래 틀기' }));
    const marble = screen.getByRole('button', { name: '비 오는 밤 재생 중' });

    // 오른쪽 아래(위쪽 600px)에서 왼쪽 위로 200px 끌어 올린다
    fireEvent.pointerDown(marble, { clientX: 340, clientY: 620 });
    fireEvent.pointerMove(marble, { clientX: 100, clientY: 420 });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(60, 400, 56, 56));
    fireEvent.pointerUp(marble, { clientX: 100, clientY: 420 });
    fireEvent.click(marble);

    expect(marble).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('img', { name: /재생 끄기/ })).not.toBeInTheDocument();
    // 놓은 높이에 남고, 화면 왼쪽 절반에 놓았으니 왼쪽 가장자리로 붙어 오른쪽으로 펼쳐진다
    const pill = marble.parentElement!;
    expect(pill.style.translate).toBe('0px -200px');
    expect(pill).toHaveClass('flex-row-reverse');
    expect(pill.parentElement).toHaveClass('justify-start');

    // 화면 위쪽(80px)보다 높이는 못 올린다
    fireEvent.pointerDown(marble, { clientX: 100, clientY: 420 });
    fireEvent.pointerMove(marble, { clientX: 100, clientY: 20 });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(60, 0, 56, 56));
    fireEvent.pointerUp(marble, { clientX: 100, clientY: 20 });
    expect(pill.style.translate).toBe('0px -520px');

    // 끈 뒤 그냥 누르면 다시 펼쳐진다
    await userEvent.click(marble);
    expect(marble).toHaveAttribute('aria-expanded', 'true');
  });

  it('화면이 바뀌어(회전·탭 바 있는 화면) 올려 둔 구슬이 위로 밀려나면 화면 위쪽 80px 아래로 다시 맞춘다', () => {
    vi.useFakeTimers();
    try {
      renderPlayer();
      fireEvent.click(screen.getByRole('button', { name: '노래 틀기' }));
      const marble = screen.getByRole('button', { name: '비 오는 밤 재생 중' });
      const pill = marble.parentElement!;

      // 400px 끌어 올려 놓았다 (구슬 위쪽 200px)
      fireEvent.pointerDown(marble, { clientX: 340, clientY: 620 });
      fireEvent.pointerMove(marble, { clientX: 340, clientY: 220 });
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, 200, 56, 56));
      fireEvent.pointerUp(marble, { clientX: 340, clientY: 220 });
      expect(pill.style.translate).toBe('0px -400px');

      // 가로로 돌려 화면이 짧아지니 구슬 위쪽이 화면 밖(-100px)으로 밀려났다
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, -100, 56, 56));
      fireEvent(window, new Event('resize'));
      act(() => void vi.advanceTimersByTime(400));
      expect(pill.style.translate).toBe('0px -220px');
    } finally {
      vi.useRealTimers();
    }
  });

  it('구슬을 길게 눌러도 휴대폰 그림 메뉴가 뜨지 않는다 (끌기가 끊기지 않게)', async () => {
    renderPlayer();
    await userEvent.click(screen.getByRole('button', { name: '노래 틀기' }));
    const marble = screen.getByRole('button', { name: '비 오는 밤 재생 중' });
    expect(fireEvent.contextMenu(marble)).toBe(false);
  });
});
