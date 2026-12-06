import { startSong } from './client';

const STYLES_KEY = 'omok:recent-styles';
const words = { kind: 'words' as const, words: ['sadness'] };

function serverReplies(body: unknown, status = 200) {
  const fetchImpl = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchImpl);
  return { sent: () => JSON.parse(fetchImpl.mock.calls[0][1].body as string) };
}

describe('startSong (작곡 맡기기)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('이 기기에서 최근에 받은 스타일 카드·변주를 같이 보낸다 (같은 스타일이 또 나오지 않게)', async () => {
    localStorage.setItem(STYLES_KEY, JSON.stringify(['sad-lofi', 'v-tape']));
    const server = serverReplies({ taskId: 'live-1800000000000-sad-task-1', mode: 'suno', style: { card: 'sad-piano', variation: 'v-duo' } });

    await expect(startSong(words, ['/samples/sad-1.mp3'])).resolves.toEqual({ taskId: 'live-1800000000000-sad-task-1', mode: 'suno' });

    expect(server.sent()).toEqual({ source: words, exclude: ['/samples/sad-1.mp3'], recent: ['sad-lofi', 'v-tape'] });
  });

  it('이번에 받은 카드와 변주를 기기에 적어 둔다 (최근 것이 앞)', async () => {
    localStorage.setItem(STYLES_KEY, JSON.stringify(['sad-lofi', 'v-tape']));
    serverReplies({ taskId: 'live-1800000000000-sad-task-1', mode: 'suno', style: { card: 'sad-piano', variation: 'v-duo' } });

    await startSong(words);

    expect(JSON.parse(localStorage.getItem(STYLES_KEY)!)).toEqual(['sad-piano', 'v-duo', 'sad-lofi', 'v-tape']);
  });

  it('곡 풀 노래를 받으면(고른 스타일이 없다) 적어 둔 목록은 그대로다', async () => {
    localStorage.setItem(STYLES_KEY, JSON.stringify(['sad-lofi', 'v-tape']));
    serverReplies({ taskId: 'sample-sad-3-1800000000000', mode: 'sample' });

    await startSong(words);

    expect(JSON.parse(localStorage.getItem(STYLES_KEY)!)).toEqual(['sad-lofi', 'v-tape']);
  });

  it('적어 둔 목록이 깨져 있으면 빈 목록으로 보낸다', async () => {
    localStorage.setItem(STYLES_KEY, '{oops');
    const server = serverReplies({ taskId: 'sample-sad-3-1800000000000', mode: 'sample' });

    await startSong(words);

    expect(server.sent().recent).toEqual([]);
  });

  it('곡 풀 노래로 대신 받을 때는 fallback을 붙여 보낸다', async () => {
    const server = serverReplies({ taskId: 'sample-sad-3-1800000000000', mode: 'sample' });

    await startSong(words, [], { fallback: true });

    expect(server.sent()).toEqual({ source: words, exclude: [], recent: [], fallback: true });
  });

  it('서버가 받지 않으면 서버가 준 말로 실패한다', async () => {
    serverReplies({ error: '노래 재료가 올바르지 않아요.' }, 400);
    await expect(startSong(words)).rejects.toThrow('노래 재료가 올바르지 않아요.');
  });
});
