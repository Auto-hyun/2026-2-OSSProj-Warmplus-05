import { act, renderHook } from '@testing-library/react';
import { useToday } from './useToday';

describe('오늘 날짜 (useToday)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('화면을 켜 둔 채 자정을 넘기면 1분 안에 오늘이 바뀐다 (오늘의 질문이 어제 것으로 남지 않게)', () => {
    vi.setSystemTime(new Date('2026-12-01T23:59:30+09:00'));
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe('2026-12-01');

    act(() => void vi.advanceTimersByTime(60_000));
    expect(result.current).toBe('2026-12-02');
  });

  it('다른 앱에 갔다가 돌아오면 바로 다시 읽는다', () => {
    vi.setSystemTime(new Date('2026-12-01T23:00:00+09:00'));
    const { result } = renderHook(() => useToday());

    vi.setSystemTime(new Date('2026-12-02T08:00:00+09:00'));
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(result.current).toBe('2026-12-02');
  });
});
