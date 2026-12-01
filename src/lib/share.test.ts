import { shareLink } from './share';

const URL_ = 'https://example.com/letter/1';

describe('shareLink', () => {
  const writeText = vi.fn(async () => {});

  beforeEach(() => {
    writeText.mockClear();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'share');
  });

  it('공유 시트가 있으면 공유 시트로 보낸다', async () => {
    const share = vi.fn(async () => {});
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    expect(await shareLink(URL_)).toBe('shared');
    expect(share).toHaveBeenCalledWith({ url: URL_ });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('공유 시트를 닫으면 아무것도 하지 않는다', async () => {
    Object.defineProperty(navigator, 'share', { value: vi.fn(async () => Promise.reject(new DOMException('', 'AbortError'))), configurable: true });
    expect(await shareLink(URL_)).toBe('canceled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('공유 시트가 없거나 열리지 않으면 링크를 복사한다', async () => {
    expect(await shareLink(URL_)).toBe('copied');
    Object.defineProperty(navigator, 'share', { value: vi.fn(async () => Promise.reject(new DOMException('', 'NotAllowedError'))), configurable: true });
    expect(await shareLink(URL_)).toBe('copied');
    expect(writeText).toHaveBeenCalledTimes(2);
  });
});
