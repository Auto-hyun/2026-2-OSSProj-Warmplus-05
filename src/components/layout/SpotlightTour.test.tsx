import { act, fireEvent, render, screen } from '@testing-library/react';
import { setGatePhase } from '@/lib/onboarding';
import { SpotlightTour } from './SpotlightTour';

const STEPS = [{ target: 'body', title: '하나', desc: '설명' }];
const KEY = 'tour-test';

const tour = (replay = 0) => <SpotlightTour steps={STEPS} storageKey={KEY} replay={replay} />;

describe('사용 안내 (스포트라이트)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    setGatePhase('checking');
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('첫 화면(로그인·닉네임)이 끝나기 전에는 저절로 열리지 않고, 끝나면 연다', () => {
    render(tour());
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    act(() => setGatePhase('done'));
    act(() => vi.advanceTimersByTime(700));
    expect(screen.getByRole('dialog', { name: '사용 안내: 하나' })).toBeInTheDocument();
  });

  it('저절로 열리는 순간 본 것으로 남겨, 도중에 앱을 닫아도 다시 저절로 열리지 않는다', () => {
    setGatePhase('done');
    const { unmount } = render(tour());
    act(() => vi.advanceTimersByTime(700));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(localStorage.getItem(KEY)).toBe('1');

    unmount();
    render(tour());
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('본 적 있으면 저절로 열리지 않지만 ? 버튼(replay)으로는 다시 연다', () => {
    localStorage.setItem(KEY, '1');
    setGatePhase('done');
    const { rerender } = render(tour());
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(tour(1));
    expect(screen.getByRole('dialog', { name: '사용 안내: 하나' })).toBeInTheDocument();
  });

  it('두 번째 단계부터 이전 버튼으로 앞 단계로 돌아간다', () => {
    localStorage.setItem(KEY, '1');
    setGatePhase('done');
    const steps = [
      { target: 'body', title: '하나', desc: '설명' },
      { target: 'body', title: '둘', desc: '설명' },
    ];
    render(<SpotlightTour steps={steps} storageKey={KEY} replay={1} />);
    act(() => vi.advanceTimersByTime(700));
    expect(screen.queryByRole('button', { name: '이전' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다음' }));
    expect(screen.getByRole('dialog', { name: '사용 안내: 둘' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '이전' }));
    expect(screen.getByRole('dialog', { name: '사용 안내: 하나' })).toBeInTheDocument();
  });
});
