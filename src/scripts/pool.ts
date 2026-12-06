import { execFile } from 'node:child_process';
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { MOODS, type MoodId } from '@/data/moods';
import { BASE_STYLE, FAMILY_OF_MOOD } from '@/data/music';
import type { StyledSong } from '@/data/samples';
import { STYLE_CARDS, VARIATIONS, type StyleCard } from '@/data/styles';
import { createSunoTask, getSunoTask } from '@/lib/music/suno';
import type { Track } from '@/lib/music/types';

/**
 * 곡 풀 다시 채우기에 쓰는 것들 (실행은 scripts/make-pool.ts).
 * 스타일 카드(data/styles.ts) 한 장마다 Suno에 한 번 작곡을 맡기면 2곡이 나온다: 감정마다 카드 8장 × 2곡 = 16곡
 */
export type PoolCard = { mood: MoodId; card: StyleCard };

const POLL_MS = 10_000;
/** 카드 한 장의 곡을 기다리는 시간 */
const GIVE_UP_MS = 10 * 60_000;
/** 첫 곡이 나온 뒤 둘째 곡을 더 기다리는 시간 */
const SECOND_WAIT_MS = 3 * 60_000;
/** 서버(좋아요·편지)가 받는 곡 풀 파일 이름은 {갈래}-1 ~ {갈래}-99 */
const MAX_NUMBER = 99;
// 콜백은 쓰지 않고 직접 확인하지만, sunoapi.org가 주소를 꼭 받아서 아무 주소나 넣는다
const CALLBACK = 'https://example.com/suno-callback';

/** 아직 곡이 하나도 없는 카드, 감정 순서대로 */
export function cardsToMake(done: readonly StyledSong[]): PoolCard[] {
  const made = new Set(done.map((song) => song.card));
  return MOODS.flatMap(({ id }) => STYLE_CARDS[id].filter((card) => !made.has(card.id)).map((card) => ({ mood: id, card })));
}

/** Suno에 보낼 스타일 문장: 실시간 작곡(lib/music/style.ts)과 같은 짜임. 한 감정의 카드마다 다른 변주가 붙는다 */
export function poolStyle({ mood, card }: PoolCard): string {
  const index = STYLE_CARDS[mood].findIndex((c) => c.id === card.id);
  return [BASE_STYLE, card.style, VARIATIONS[index % VARIATIONS.length].style].join(', ');
}

/** 새 곡 파일 이름: 그 감정이 속한 갈래 이름 뒤에, 지금까지 쓴 번호(taken) 다음부터 */
export function nextFiles(mood: MoodId, taken: Iterable<string>, count: number): string[] {
  const prefix = FAMILY_OF_MOOD[mood];
  const numbered = new RegExp(`^${prefix}-(\\d+)$`);
  const used = [...taken].flatMap((file) => numbered.exec(file)?.[1] ?? []).map(Number);
  const first = Math.max(0, ...used) + 1;
  if (first + count - 1 > MAX_NUMBER) throw new Error(`${prefix} 곡은 ${MAX_NUMBER}번까지만 만들 수 있어요 (서버가 받는 곡 이름).`);
  return Array.from({ length: count }, (_, i) => `${prefix}-${first + i}`);
}

/** data/styledSamples.ts에 쓸 내용 */
export function renderStyledSongs(songs: readonly StyledSong[]): string {
  const label = (song: StyledSong) => STYLE_CARDS[song.mood].find((card) => card.id === song.card)?.label ?? '';
  const lines = songs.map((song) => `  { file: '${song.file}', mood: '${song.mood}', card: '${song.card}' }, // ${label(song)}\n`);
  return `import type { StyledSong } from './samples';

/**
 * 스타일 카드(data/styles.ts)마다 작곡해 둔 곡 풀 노래: 어떤 감정의 어느 카드로 만든 곡인지.
 * \`npm run samples:pool\`(scripts/make-pool.ts)이 쓰는 파일이다. 손으로 줄을 더하지 않는다.
 * 곡을 빼려면 그 줄과 public/samples의 파일을 같이 지운다 (곡이 하나도 안 남은 카드는 다음 실행 때 다시 만든다)
 */
export const STYLED_SONGS: readonly StyledSong[] = [${lines.length > 0 ? `\n${lines.join('')}` : ''}];
`;
}

/** 바깥과 닿는 것들: 실행할 때는 진짜(scripts/make-pool.ts), 시험에서는 가짜를 넣는다 */
export type PoolDeps = {
  apiKey: string;
  fetchImpl: typeof fetch;
  now(): number;
  sleep(ms: number): Promise<void>;
  /** 받은 곡을 곡 풀 폴더에 {file}.mp3로 저장한다 */
  save(file: string, audio: Uint8Array): Promise<void>;
  log(line: string): void;
};

/** 곡이 나올 때까지 기다린다: 두 곡이 다 나오면 바로, 첫 곡만 나오면 조금 더 기다렸다가 돌려준다 */
async function waitForTracks(taskId: string, label: string, deps: PoolDeps): Promise<Track[]> {
  const started = deps.now();
  let tracks: Track[] = [];
  let firstAt: number | null = null;
  while (deps.now() - started < GIVE_UP_MS) {
    await deps.sleep(POLL_MS);
    let status;
    try {
      status = await getSunoTask(taskId, deps.apiKey, deps.fetchImpl);
    } catch (error) {
      // 이미 맡긴(크레딧을 쓴) 작곡이라, 조회가 끊겨도 버리지 않고 다시 물어본다
      deps.log(`  조회가 끊겨서 다시 물어봐요 (${String(error)})`);
      continue;
    }
    if (status.state === 'failed') throw new Error(`${label}: ${status.detail}`);
    if (status.state !== 'done') continue;
    tracks = status.tracks;
    firstAt ??= deps.now();
    if (tracks.length >= 2 || deps.now() - firstAt >= SECOND_WAIT_MS) return tracks;
  }
  if (tracks.length === 0) throw new Error(`${label}: 10분이 지나도 곡이 나오지 않았어요 (Suno 작업 ${taskId})`);
  return tracks;
}

/**
 * 카드 한 장: 작곡을 맡기고, 나온 곡(2곡까지)을 받아 저장한 뒤, 곡 목록에 적을 줄을 돌려준다.
 * taken: 지금 곡 목록의 파일 이름 (새 곡은 그다음 번호를 받는다). 받지 못한 곡은 건너뛰고, 하나도 못 받으면 실패다
 */
export async function makeCard(target: PoolCard, taken: Iterable<string>, deps: PoolDeps): Promise<StyledSong[]> {
  const { mood, card } = target;
  const used = [...taken];
  const taskId = await createSunoTask({ title: card.label, style: poolStyle(target) }, deps.apiKey, CALLBACK, deps.fetchImpl);
  deps.log(`  작곡을 맡겼어요 (Suno 작업 ${taskId})`);
  const tracks = await waitForTracks(taskId, card.label, deps);

  const made: StyledSong[] = [];
  for (const track of tracks.slice(0, 2)) {
    try {
      const res = await deps.fetchImpl(track.audioUrl, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`응답 ${res.status}`);
      const [file] = nextFiles(mood, [...used, ...made.map((song) => song.file)], 1);
      await deps.save(file, new Uint8Array(await res.arrayBuffer()));
      made.push({ file, mood, card: card.id });
    } catch (error) {
      deps.log(`  곡 하나를 넣지 못했어요: ${track.audioUrl} (${String(error)})`);
    }
  }
  if (made.length === 0) throw new Error(`${card.label}: 곡 파일을 받지 못했어요 (Suno 작업 ${taskId})`);
  return made;
}

const run = promisify(execFile);

/** ffmpeg가 없으면 크레딧을 쓰기 전에 멈춘다 */
export async function checkFfmpeg(): Promise<void> {
  await run('ffmpeg', ['-version']).catch(() => {
    throw new Error('ffmpeg가 있어야 해요 (곡 파일을 곡 풀 크기로 줄일 때 써요). 맥: brew install ffmpeg');
  });
}

/** 받은 곡을 곡 풀의 다른 곡과 같은 128kbps mp3로 다시 만들어(2분에 2MB쯤) dir/{file}.mp3에 둔다 */
export async function saveMp3(dir: string, file: string, audio: Uint8Array): Promise<void> {
  const work = await mkdtemp(join(tmpdir(), 'omok-pool-'));
  try {
    const raw = join(work, 'in.mp3');
    const out = join(work, 'out.mp3');
    await writeFile(raw, audio);
    await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', raw, '-vn', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', out]);
    await copyFile(out, join(dir, `${file}.mp3`));
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
