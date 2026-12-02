import { render, screen } from '@testing-library/react';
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
});
