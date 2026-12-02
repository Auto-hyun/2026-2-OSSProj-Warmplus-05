import { omokReply } from '@/lib/omok/claude';
import { POST } from './route';

vi.mock('@/lib/omok/claude', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/omok/claude')>()),
  omokReply: vi.fn(),
}));

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request('http://localhost/api/chat', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.1', ...headers },
    }),
  );
}

describe('오목이 대답 API (우리 화면이 보낸 요청만)', () => {
  it('다른 사이트가 부르거나 JSON이 아닌 요청은 받지 않는다 (API 비용 폭주 막기)', async () => {
    expect((await post({ text: '안녕' }, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await post({ text: '안녕' }, { 'content-type': 'text/plain' })).status).toBe(403);
    expect((await post({ text: '안녕' }, { 'sec-fetch-site': 'same-origin' })).status).not.toBe(403);
  });
});

describe('오목이 대답 API (API 키가 없을 때)', () => {
  beforeEach(() => vi.stubEnv('ANTHROPIC_API_KEY', ''));
  afterEach(() => vi.unstubAllEnvs());

  it('맥락 모양이 이상해도 오류 없이 정해진 말로 답한다', async () => {
    const res = await post({ text: '안녕', context: { moods: [123, { day: 1 }], tests: '테스트', messages: [{ role: 'admin', text: 'x' }] } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ crisis: false, mode: 'offline' });
  });

  it('최근 마음 날씨가 있으면 정해진 말에 넣는다', async () => {
    const res = await post({ text: '안녕', context: { moods: ['2026-11-17 비(슬픔) 메모: 시험 망침'] } });
    expect((await res.json()).reply).toContain('비(슬픔)');
  });
});

describe('오목이 대답 API (Claude)', () => {
  beforeEach(() => vi.stubEnv('ANTHROPIC_API_KEY', 'test-key'));
  afterEach(() => vi.unstubAllEnvs());

  it('모델이 버튼 줄(ACTION)만 내서 글이 비면 빈 말풍선 대신 정해진 말로 답한다', async () => {
    vi.mocked(omokReply).mockResolvedValue({ text: '', actionId: 'do-test' });
    const data = await (await post({ text: '심심해' })).json();
    expect(data).toMatchObject({ mode: 'claude', crisis: false });
    expect(data.reply).toBeTruthy();
  });
});
