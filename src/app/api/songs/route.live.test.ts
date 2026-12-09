import { STYLE_CARDS, styleCard, VARIATIONS } from '@/data/styles';
import { createLiveTask } from '@/lib/music/live';
import type { SongBucket } from '@/lib/music/persist';
import { GET } from './[taskId]/route';
import { GET as GET_MODE, POST } from './route';

/** 작곡 기록(song_tasks 테이블) 대신: 무엇을 남기려 했는지만 본다 */
const log = vi.hoisted(() => ({
  started: vi.fn(async () => {}),
  rejected: vi.fn(async () => {}),
  done: vi.fn(async () => {}),
  failed: vi.fn(async () => {}),
}));
/** Supabase 저장소(songs 버킷) 대신 */
const storage = vi.hoisted(() => ({
  uploadError: null as Error | null,
  uploaded: [] as string[],
  /** 이미 쌓인 파일들 (크기만) */
  files: [] as { metadata: { size: number } }[],
  listError: null as Error | null,
}));

vi.mock('@/lib/music/taskLog', () => ({ songLog: () => log }));
vi.mock('@/lib/music/persist', async (importOriginal) => {
  const bucket: SongBucket = {
    exists: async () => ({ data: false }),
    upload: async (path) => {
      if (!storage.uploadError) storage.uploaded.push(path);
      return { error: storage.uploadError };
    },
    getPublicUrl: (path) => ({ data: { publicUrl: `https://abc.supabase.co/storage/v1/object/public/songs/${path}` } }),
    list: async (_prefix, { limit, offset }) =>
      storage.listError ? { data: null, error: storage.listError } : { data: storage.files.slice(offset, offset + limit), error: null },
  };
  return { ...(await importOriginal<typeof import('@/lib/music/persist')>()), songBucket: () => bucket };
});

/** sunoapi.org와 Suno 파일 서버 대신 */
const suno = {
  /** 작곡을 맡길 때(/generate)의 응답 */
  create: {} as unknown,
  /** 작업 조회(/generate/record-info) 응답의 data */
  record: {} as unknown,
  /** 연결이 안 되는 상태 */
  down: false,
  /** 작곡을 맡기며 보낸 본문들 */
  sent: [] as { title: string; style: string }[],
};

async function fakeFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = String(input);
  if (suno.down) throw new TypeError('fetch failed');
  if (url === 'https://api.sunoapi.org/api/v1/generate') {
    suno.sent.push(JSON.parse(init!.body as string));
    return Response.json(suno.create);
  }
  if (url === 'https://api.sunoapi.org/api/v1/generate/record-info?taskId=task-1') return Response.json({ code: 200, data: suno.record });
  if (url.startsWith('https://cdn.suno.example/')) return new Response(new Uint8Array([1, 2, 3]));
  throw new Error(`뜻밖의 요청: ${url}`);
}

let visitors = 0;
/** 요청 제한은 IP마다 세므로 테스트마다 다른 사람인 것으로 한다 */
function post(body: unknown, ip = `10.0.0.${++visitors}`) {
  return POST(new Request('http://localhost/api/songs', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify(body) }));
}

function get(taskId: string) {
  return GET(new Request(`http://localhost/api/songs/${taskId}`), { params: Promise.resolve({ taskId }) });
}

const sadness = { kind: 'words' as const, words: ['sadness'] };
/** 슬픔 카드와 변주를 이것만 빼고 다 받아 본 사람: 다음 곡은 이 카드와 변주로 정해진다 */
const allBut = (card: string, variation: string) => [
  ...STYLE_CARDS.sad.map((c) => c.id).filter((id) => id !== card),
  ...VARIATIONS.map((v) => v.id).filter((id) => id !== variation),
];

beforeEach(() => {
  vi.stubEnv('MUSIC_PROVIDER', 'suno');
  vi.stubEnv('SUNO_API_KEY', 'suno-key');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://abc.supabase.co');
  vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.assign(suno, { create: { code: 200, msg: 'success', data: { taskId: 'task-1' } }, record: { status: 'PENDING' }, down: false, sent: [] });
  Object.assign(storage, { uploadError: null, uploaded: [], files: [], listError: null });
  Object.values(log).forEach((fn) => fn.mockClear());
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('실시간 작곡 맡기기 (POST /api/songs)', () => {
  it('Suno에 맡기고, 맡긴 시각과 감정을 담은 작업 번호와 이번에 고른 스타일을 준다', async () => {
    const res = await post({ source: sadness, recent: allBut('sad-jazz', 'v-duo') });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      taskId: expect.stringMatching(/^live-\d{13}-sad-task-1$/),
      mode: 'suno',
      style: { card: 'sad-jazz', variation: 'v-duo' },
    });
    expect(suno.sent).toMatchObject([
      {
        title: '슬픔의 노래',
        instrumental: true,
        style:
          'instrumental, no vocals, blue slow jazz ballad, muted trumpet, brushed drums, upright bass, smoky and wistful, around 60 BPM, sorrowful, call and response between two lead instruments',
      },
    ]);
  });

  it('맡긴 작업을 기록한다: 무엇으로 만든 어떤 감정의 곡인지, 어떤 스타일로 맡겼는지', async () => {
    await post({ source: sadness, recent: allBut('sad-jazz', 'v-duo') });

    expect(log.started).toHaveBeenCalledWith({
      taskId: 'task-1',
      kind: 'words',
      mood: 'sad',
      card: 'sad-jazz',
      variation: 'v-duo',
      style: expect.stringContaining('blue slow jazz ballad'),
    });
  });

  it('심리테스트 노래는 카드를 뽑지 않고 유형에 정해 둔 카드의 문장으로 맡긴다', async () => {
    const recent = VARIATIONS.map((v) => v.id).filter((id) => id !== 'v-tape');
    const body = await (await post({ source: { kind: 'test', testId: 'stress-type', resultId: 'a' }, recent })).json();

    expect(body.style).toEqual({ card: null, variation: 'v-tape' });
    expect(body.taskId).toMatch(/^live-\d{13}-anxious-task-1$/);
    expect(suno.sent[0].style).toBe(`instrumental, no vocals, ${styleCard('angry-punk')!.style}, warm analog tape texture`);
  });

  it('Suno가 받지 않으면(크레딧 부족) 실패로 답하지 않고 곡 풀 노래를 주고, 까닭을 기록한다', async () => {
    suno.create = { code: 429, msg: 'Insufficient credits' };

    const res = await post({ source: sadness });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ taskId: expect.stringMatching(/^sample-sad-\d+-\d{13}$/), mode: 'sample' });
    expect(log.rejected).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'words', mood: 'sad', reason: 'Suno 크레딧이 부족해요. 충전한 뒤 다시 해 주세요.', detail: 'Suno 응답 코드 429: Insufficient credits' }),
    );
    expect(log.started).not.toHaveBeenCalled();
  });

  it('Suno에 연결하지 못해도 곡 풀 노래를 주고 기록한다', async () => {
    suno.down = true;

    const body = await (await post({ source: sadness })).json();

    expect(body.mode).toBe('sample');
    expect(log.rejected).toHaveBeenCalledWith(expect.objectContaining({ reason: 'Suno에 연결하지 못했어요.', detail: 'TypeError: fetch failed' }));
  });

  it('한 사람이 10분에 6곡을 넘기면 Suno에 맡기지 않고 곡 풀 노래를 주고 기록한다', async () => {
    for (let i = 0; i < 6; i++) expect((await (await post({ source: sadness }, '10.9.9.9')).json()).mode).toBe('suno');

    const seventh = await (await post({ source: sadness }, '10.9.9.9')).json();

    expect(seventh.mode).toBe('sample');
    expect(suno.sent).toHaveLength(6);
    expect(log.rejected).toHaveBeenCalledWith(expect.objectContaining({ kind: 'words', mood: 'sad', reason: '한 사람이 10분에 6곡 넘게 만들었어요.' }));
  });

  it('저장소가 900MB까지 차면 Suno에 맡기지 않고 곡 풀 노래를 주고 기록한다 (무료 1GB를 넘기면 프로젝트 전체가 막힐 수 있다)', async () => {
    storage.files = [{ metadata: { size: 600_000_000 } }, { metadata: { size: 300_000_000 } }];

    const body = await (await post({ source: sadness })).json();

    expect(body.mode).toBe('sample');
    expect(suno.sent).toEqual([]);
    expect(log.rejected).toHaveBeenCalledWith({
      kind: 'words',
      mood: 'sad',
      card: null,
      variation: null,
      style: null,
      reason: '저장 공간이 900MB까지 차서 실시간 작곡을 멈췄어요.',
      detail: '지금 900MB 사용 중 (무료 요금제 1GB)',
    });
  });

  it('900MB 아래면 그대로 Suno에 맡긴다', async () => {
    storage.files = [{ metadata: { size: 899_999_999 } }];
    expect((await (await post({ source: sadness })).json()).mode).toBe('suno');
  });

  it('저장소 크기를 읽지 못해도 작곡은 막지 않는다', async () => {
    storage.listError = new Error('storage down');
    expect((await (await post({ source: sadness })).json()).mode).toBe('suno');
    expect(log.rejected).not.toHaveBeenCalled();
  });

  it('곡 풀 노래로 대신 받겠다고 하면(fallback) Suno에 맡기지 않고, 기다리지 않아도 되는 곡 풀 노래를 준다', async () => {
    const { taskId, mode } = await (await post({ source: sadness, fallback: true })).json();

    expect(mode).toBe('sample');
    expect(suno.sent).toEqual([]);
    expect(await (await get(taskId)).json()).toMatchObject({ state: 'done', tracks: [{ audioUrl: expect.stringMatching(/^\/samples\/sad-\d+\.mp3$/) }] });
  });

  it('잘못된 재료는 Suno에 맡기지 않고 400', async () => {
    expect((await post({ source: { kind: 'words', words: ['nope'] } })).status).toBe(400);
    expect(suno.sent).toEqual([]);
  });

  it('완성한 곡을 옮겨 둘 저장소 키가 없으면 실시간 작곡을 하지 않는다 (Suno 쪽 파일은 2주 뒤 사라진다)', async () => {
    vi.stubEnv('SUPABASE_SECRET_KEY', '');

    const body = await (await post({ source: sadness })).json();

    expect(body.mode).toBe('sample');
    expect(suno.sent).toEqual([]);
  });
});

describe('실시간 작곡 확인 (GET /api/songs/[taskId])', () => {
  /** 1분 전에 맡긴 작업 */
  const fresh = () => createLiveTask('task-1', 'sad', Date.now() - 60_000);
  /** 6분 전에 맡긴 작업 (기다리는 시간 5분을 넘겼다) */
  const overdue = () => createLiveTask('task-1', 'sad', Date.now() - 6 * 60_000);
  const finished = {
    status: 'SUCCESS',
    response: {
      sunoData: [
        { id: 't1', audio_url: 'https://cdn.suno.example/t1.mp3', duration: 118.5 },
        { id: 't2', audio_url: 'https://cdn.suno.example/t2.mp3', duration: 120 },
      ],
    },
  };

  it('아직 만드는 중이면 composing', async () => {
    suno.record = { status: 'TEXT_SUCCESS' };
    expect(await (await get(fresh())).json()).toEqual({ state: 'composing' });
  });

  it('완성되면 첫 곡을 감정이 담긴 이름으로 우리 저장소에 옮겨서 주고, 완성을 기록한다', async () => {
    suno.record = finished;

    expect(await (await get(fresh())).json()).toEqual({
      state: 'done',
      tracks: [{ id: 't1', audioUrl: 'https://abc.supabase.co/storage/v1/object/public/songs/live-sad-t1.mp3', duration: 118.5, temporary: false }],
    });
    expect(storage.uploaded).toEqual(['live-sad-t1.mp3']);
    expect(log.done).toHaveBeenCalledWith('task-1');
  });

  it('Suno가 곡을 만들지 못하면 곡 풀 노래로 바꾸라고 알리고, 까닭을 기록한다', async () => {
    suno.record = { status: 'GENERATE_AUDIO_FAILED', errorMessage: 'model busy' };

    expect(await (await get(fresh())).json()).toEqual({ state: 'failed', reason: '곡을 끝까지 만들지 못했어요.', fallback: true });
    expect(log.failed).toHaveBeenCalledWith('task-1', '곡을 끝까지 만들지 못했어요.', 'GENERATE_AUDIO_FAILED: model busy');
  });

  it('5분이 지나도 만드는 중이면 실패로 보고 곡 풀 노래로 바꾸라고 알린다', async () => {
    suno.record = { status: 'TEXT_SUCCESS' };

    expect(await (await get(overdue())).json()).toEqual({ state: 'failed', reason: '5분 안에 곡이 완성되지 않았어요.', fallback: true });
    expect(log.failed).toHaveBeenCalledWith('task-1', '5분 안에 곡이 완성되지 않았어요.', null);
  });

  it('5분이 지났어도 완성돼 있으면 곡을 준다 (맡겨 두고 다른 앱에 다녀온 사람)', async () => {
    suno.record = finished;

    expect((await (await get(overdue())).json()).state).toBe('done');
    expect(log.failed).not.toHaveBeenCalled();
  });

  it('완성된 곡을 저장소로 옮기지 못하면 만드는 중이라고 답해, 다음 확인 때 다시 옮긴다', async () => {
    suno.record = finished;
    storage.uploadError = new Error('quota exceeded');

    expect(await (await get(fresh())).json()).toEqual({ state: 'composing' });
    expect(log.done).not.toHaveBeenCalled();
    expect(log.failed).not.toHaveBeenCalled();
  });

  it('5분이 지나도 저장소로 옮기지 못하면 실패로 보고, 저장소가 알려 준 까닭을 기록한다', async () => {
    suno.record = finished;
    storage.uploadError = new Error('quota exceeded');

    expect(await (await get(overdue())).json()).toMatchObject({ state: 'failed', fallback: true });
    expect(log.failed).toHaveBeenCalledWith('task-1', '완성한 곡을 저장소로 옮기지 못했어요.', 'quota exceeded');
  });

  it('Suno에 물어보지 못하면 502로 답해, 화면이 다음 확인 때 다시 묻게 한다', async () => {
    suno.down = true;

    expect((await get(fresh())).status).toBe(502);
    expect(log.failed).not.toHaveBeenCalled();
  });

  it('5분이 지나도 Suno에 물어보지 못하면 실패로 본다', async () => {
    suno.down = true;

    expect(await (await get(overdue())).json()).toMatchObject({ state: 'failed', fallback: true });
    expect(log.failed).toHaveBeenCalledWith('task-1', 'Suno에 작곡 상태를 물어보지 못했어요.', 'TypeError: fetch failed');
  });

  it('실시간 작곡을 끈 뒤에 온 실시간 작업 확인은 Suno에 묻지 않고 곡 풀 노래로 바꾸라고 알린다', async () => {
    vi.stubEnv('MUSIC_PROVIDER', '');

    expect(await (await get(fresh())).json()).toMatchObject({ state: 'failed', fallback: true });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('모르는 작업 번호는 404', async () => {
    expect((await get('task-1')).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('지금 모드 알려 주기 (GET /api/songs, 관리자 화면이 본다)', () => {
  const mode = async () => (await GET_MODE(new Request('http://localhost/api/songs'))).json();

  it('실시간 작곡이 켜져 있으면 suno', async () => {
    expect(await mode()).toEqual({ mode: 'suno' });
  });

  it('설정이 하나라도 빠지면 sample (곡 풀)', async () => {
    vi.stubEnv('SUNO_API_KEY', '');
    expect(await mode()).toEqual({ mode: 'sample' });
  });
});
