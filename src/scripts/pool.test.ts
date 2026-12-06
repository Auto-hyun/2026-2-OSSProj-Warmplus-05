// @vitest-environment node
import { readFileSync } from 'node:fs';
import { STYLED_SONGS } from '@/data/styledSamples';
import { STYLE_CARDS } from '@/data/styles';
import { cardsToMake, makeCard, nextFiles, poolStyle, renderStyledSongs, type PoolDeps } from './pool';

const BASE = 'https://api.sunoapi.org/api/v1';
const JAZZ = STYLE_CARDS.sad.find((card) => card.id === 'sad-jazz')!;
/** 지금 곡 풀의 슬픔 곡 번호 */
const SAD_TAKEN = Array.from({ length: 16 }, (_, i) => `sad-${i + 1}`);

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
const t1 = { id: 't1', audio_url: 'https://cdn.suno.example/t1.mp3', duration: 120 };
const t2 = { id: 't2', audio_url: 'https://cdn.suno.example/t2.mp3', duration: 121 };

/**
 * 가짜 sunoapi.org와 곡 파일 서버. statuses: 작업을 조회할 때마다 차례로 주는 답 (마지막 것은 계속 준다, Error면 연결 실패).
 * 곡 파일의 내용은 그 곡의 주소다 (어느 곡을 어느 파일로 저장했는지 보려고). missing: 받을 수 없는(404) 곡 주소
 */
function fakeSuno(statuses: unknown[], missing: string[] = []) {
  const sent: { title: string; style: string }[] = [];
  let polls = 0;
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === `${BASE}/generate`) {
      sent.push(JSON.parse(init!.body as string));
      return json({ code: 200, data: { taskId: 'task-1' } });
    }
    if (url === `${BASE}/generate/record-info?taskId=task-1`) {
      const data = statuses[Math.min(polls++, statuses.length - 1)];
      if (data instanceof Error) throw data;
      return json({ code: 200, data });
    }
    if (missing.includes(url)) return new Response('not found', { status: 404 });
    if (url.startsWith('https://cdn.suno.example/')) return new Response(url);
    throw new Error(`모르는 주소: ${url}`);
  }) as typeof fetch;
  return { fetchImpl, sent, polls: () => polls };
}

/** 기다리지 않는 시계와, 저장한 곡을 적어 두는 가짜 저장 */
function fakeDeps(fetchImpl: typeof fetch) {
  let clock = 0;
  const saved = new Map<string, string>();
  const deps: PoolDeps = {
    apiKey: 'key',
    fetchImpl,
    now: () => clock,
    sleep: async (ms) => {
      clock += ms;
    },
    save: async (file, audio) => {
      saved.set(file, new TextDecoder().decode(audio));
    },
    log: () => {},
  };
  return { deps, saved, waited: () => clock };
}

describe('곡 풀에 넣을 카드 (cardsToMake)', () => {
  it('처음에는 감정 7가지의 카드 56장 전부, 감정 순서대로', () => {
    const cards = cardsToMake([]);
    expect(cards).toHaveLength(56);
    expect(cards[0]).toEqual({ mood: 'joy', card: STYLE_CARDS.joy[0] });
    expect(cards[8]).toEqual({ mood: 'flutter', card: STYLE_CARDS.flutter[0] });
    expect(cards[55].card.id).toBe('angry-flamenco');
  });

  it('곡이 하나라도 있는 카드는 건너뛴다 (중간에 멈췄다가 다시 실행하면 이어서 한다)', () => {
    const cards = cardsToMake([
      { file: 'happy-33', mood: 'joy', card: 'joy-funk' },
      { file: 'sad-17', mood: 'sad', card: 'sad-jazz' },
    ]);
    expect(cards).toHaveLength(54);
    expect(cards[0].card.id).toBe('joy-citypop');
    expect(cards.some(({ card }) => card.id === 'sad-jazz')).toBe(false);
  });
});

describe('Suno에 보낼 스타일 문장 (poolStyle)', () => {
  it('실시간 작곡과 같은 짜임이다: 가사 없는 연주곡 + 카드 + 변주', () => {
    // sad-jazz는 슬픔의 여섯 번째 카드라 여섯 번째 변주(v-arc)가 붙는다
    expect(poolStyle({ mood: 'sad', card: JAZZ })).toBe(
      'instrumental, no vocals, blue slow jazz ballad, muted trumpet, brushed drums, upright bass, smoky and wistful, around 60 BPM, energy rises toward the final section, then a quiet ending',
    );
  });

  it('한 감정의 카드 8장에는 서로 다른 변주가 붙는다', () => {
    const variations = STYLE_CARDS.angry.map((card) => poolStyle({ mood: 'angry', card }).replace(`instrumental, no vocals, ${card.style}, `, ''));
    expect(new Set(variations).size).toBe(8);
  });
});

describe('새 곡 파일 이름 (nextFiles)', () => {
  it('그 감정이 속한 갈래 이름으로, 지금까지 쓴 번호 다음부터 붙인다', () => {
    expect(nextFiles('sad', [...SAD_TAKEN, 'calm-26'], 2)).toEqual(['sad-17', 'sad-18']);
    // 기쁨·설렘 = happy, 평온·지침 = calm, 불안·화남 = stress
    expect(nextFiles('flutter', ['happy-32', 'happy-40', 'sad-16'], 1)).toEqual(['happy-41']);
    expect(nextFiles('tired', ['calm-26', 'stress-38'], 2)).toEqual(['calm-27', 'calm-28']);
    expect(nextFiles('angry', ['calm-26', 'stress-38'], 1)).toEqual(['stress-39']);
  });

  it('서버가 받는 곡 이름은 99번까지라, 넘으면 멈춘다', () => {
    expect(() => nextFiles('sad', ['sad-98'], 2)).toThrow('99번');
  });
});

describe('곡 목록 파일 쓰기 (renderStyledSongs)', () => {
  it('곡마다 한 줄씩, 어떤 카드인지 알아보게 카드 이름을 옆에 적는다', () => {
    const text = renderStyledSongs([
      { file: 'sad-17', mood: 'sad', card: 'sad-jazz' },
      { file: 'happy-33', mood: 'joy', card: 'joy-funk' },
    ]);
    expect(text).toContain("import type { StyledSong } from './samples';\n");
    expect(text).toContain(`export const STYLED_SONGS: readonly StyledSong[] = [
  { file: 'sad-17', mood: 'sad', card: 'sad-jazz' }, // 느린 재즈 발라드
  { file: 'happy-33', mood: 'joy', card: 'joy-funk' }, // 통통 튀는 펑크
];
`);
  });

  it('곡이 없으면 빈 목록', () => {
    expect(renderStyledSongs([])).toContain('export const STYLED_SONGS: readonly StyledSong[] = [];\n');
  });

  it('지금 data/styledSamples.ts는 이 함수가 쓴 그대로다 (손으로 고친 줄은 다음 실행 때 사라진다)', () => {
    expect(readFileSync('data/styledSamples.ts', 'utf8')).toBe(renderStyledSongs(STYLED_SONGS));
  });
});

describe('카드 한 장 작곡하기 (makeCard)', () => {
  it('카드 이름과 스타일 문장으로 맡기고, 두 곡이 다 되면 받아서 번호를 이어 저장한다', async () => {
    const suno = fakeSuno([{ status: 'PENDING' }, { status: 'FIRST_SUCCESS', response: { sunoData: [t1] } }, { status: 'SUCCESS', response: { sunoData: [t1, t2] } }]);
    const { deps, saved } = fakeDeps(suno.fetchImpl);

    const made = await makeCard({ mood: 'sad', card: JAZZ }, SAD_TAKEN, deps);

    expect(made).toEqual([
      { file: 'sad-17', mood: 'sad', card: 'sad-jazz' },
      { file: 'sad-18', mood: 'sad', card: 'sad-jazz' },
    ]);
    expect(Object.fromEntries(saved)).toEqual({ 'sad-17': 'https://cdn.suno.example/t1.mp3', 'sad-18': 'https://cdn.suno.example/t2.mp3' });
    expect(suno.sent).toHaveLength(1);
    expect(suno.sent[0]).toMatchObject({ title: '느린 재즈 발라드', style: poolStyle({ mood: 'sad', card: JAZZ }), instrumental: true });
  });

  it('둘째 곡이 3분이 지나도 안 나오면 첫 곡만 넣는다', async () => {
    const suno = fakeSuno([{ status: 'FIRST_SUCCESS', response: { sunoData: [t1, { id: 't2', audio_url: '' }] } }]);
    const { deps, saved, waited } = fakeDeps(suno.fetchImpl);

    const made = await makeCard({ mood: 'sad', card: JAZZ }, SAD_TAKEN, deps);

    expect(made).toEqual([{ file: 'sad-17', mood: 'sad', card: 'sad-jazz' }]);
    expect([...saved.keys()]).toEqual(['sad-17']);
    expect(waited()).toBeGreaterThanOrEqual(3 * 60_000);
    expect(waited()).toBeLessThan(4 * 60_000);
  });

  it('곡 하나를 받지 못하면 받은 곡만 넣고, 번호는 건너뛰지 않는다', async () => {
    const suno = fakeSuno([{ status: 'SUCCESS', response: { sunoData: [t1, t2] } }], ['https://cdn.suno.example/t1.mp3']);
    const { deps, saved } = fakeDeps(suno.fetchImpl);

    const made = await makeCard({ mood: 'sad', card: JAZZ }, SAD_TAKEN, deps);

    expect(made).toEqual([{ file: 'sad-17', mood: 'sad', card: 'sad-jazz' }]);
    expect(Object.fromEntries(saved)).toEqual({ 'sad-17': 'https://cdn.suno.example/t2.mp3' });
  });

  it('조회가 한 번 끊겨도 다시 물어본다 (이미 맡긴 작곡을 버리지 않는다)', async () => {
    const suno = fakeSuno([new TypeError('fetch failed'), { status: 'SUCCESS', response: { sunoData: [t1, t2] } }]);
    const { deps } = fakeDeps(suno.fetchImpl);

    expect(await makeCard({ mood: 'sad', card: JAZZ }, SAD_TAKEN, deps)).toHaveLength(2);
    expect(suno.sent).toHaveLength(1);
  });

  it('Suno가 실패했다고 하면 Suno가 알려 준 내용과 함께 멈추고 아무것도 저장하지 않는다', async () => {
    const suno = fakeSuno([{ status: 'GENERATE_AUDIO_FAILED', errorMessage: 'model busy' }]);
    const { deps, saved } = fakeDeps(suno.fetchImpl);

    await expect(makeCard({ mood: 'sad', card: JAZZ }, SAD_TAKEN, deps)).rejects.toThrow('느린 재즈 발라드: GENERATE_AUDIO_FAILED: model busy');
    expect(saved.size).toBe(0);
  });

  it('10분이 지나도 곡이 안 나오면 멈춘다', async () => {
    const suno = fakeSuno([{ status: 'PENDING' }]);
    const { deps, waited } = fakeDeps(suno.fetchImpl);

    await expect(makeCard({ mood: 'sad', card: JAZZ }, SAD_TAKEN, deps)).rejects.toThrow('느린 재즈 발라드: 10분이 지나도 곡이 나오지 않았어요');
    expect(waited()).toBeGreaterThanOrEqual(10 * 60_000);
  });

  it('받은 곡을 하나도 저장하지 못하면 실패다', async () => {
    const suno = fakeSuno([{ status: 'SUCCESS', response: { sunoData: [t1, t2] } }], [t1.audio_url, t2.audio_url]);
    const { deps } = fakeDeps(suno.fetchImpl);

    await expect(makeCard({ mood: 'sad', card: JAZZ }, SAD_TAKEN, deps)).rejects.toThrow('느린 재즈 발라드: 곡 파일을 받지 못했어요');
  });
});
