import { composeProgress } from './ResultSong';

// 작곡이 얼마나 됐는지는 알 수 없어서, 맡긴 뒤 지난 시간으로 어림한다
describe('작곡 어림 진행도', () => {
  it('0%에서 시작해 보통 걸리는 시간(실시간 45초, 곡 풀 5초)에 90% 가까이 온다', () => {
    expect(composeProgress(0, 'suno')).toBe(0);
    expect(composeProgress(45_000, 'suno')).toBe(89);
    expect(composeProgress(5000, 'sample')).toBe(89);
  });

  it('계속 오르기만 하고, 다 되기 전에는 99%를 넘지 않는다', () => {
    const steps = Array.from({ length: 200 }, (_, i) => composeProgress(i * 3000, 'suno'));
    expect(steps.every((p, i) => i === 0 || p >= steps[i - 1])).toBe(true);
    expect(Math.max(...steps)).toBe(99);
    expect(composeProgress(10 * 60_000, 'suno')).toBe(99);
  });

  it('시계가 어긋나 맡긴 시각이 앞이어도 0%', () => {
    expect(composeProgress(-2000, 'suno')).toBe(0);
  });
});
