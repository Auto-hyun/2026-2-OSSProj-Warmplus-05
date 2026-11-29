import { justArrivedInVillage, markVillageArrival } from './village';

describe('지도 도착 효과 (justArrivedInVillage)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('전환을 거치지 않았으면 시계를 읽지 않는다 (빌드 때 미리 그리는 지도 화면에서 Date.now()를 읽으면 빌드가 멈춘다)', () => {
    vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('미리 그리기 중에는 Date.now()를 읽을 수 없다');
    });
    expect(justArrivedInVillage()).toBe(false);
  });

  it('전환이 끝난 뒤 1.5초 동안만 막 도착한 것으로 본다', () => {
    vi.useFakeTimers();
    markVillageArrival();
    expect(justArrivedInVillage()).toBe(true);
    vi.advanceTimersByTime(1500);
    expect(justArrivedInVillage()).toBe(false);
  });
});
