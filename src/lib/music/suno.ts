import { NEGATIVE_TAGS, SONG_SECONDS } from '@/data/music';
import type { Track } from './types';

/**
 * sunoapi.org(Suno 대행 API) 연결부. 서버에서만 쓴다 (API 키).
 * 문서: https://docs.sunoapi.org/suno-api/generate-music
 */
const BASE_URL = 'https://api.sunoapi.org/api/v1';
const MODEL = 'V6';

/** 응답 code별로 화면에 보여줄 말 */
const ERROR_REASONS: Record<number, string> = {
  401: 'Suno API 키가 올바르지 않아요.',
  405: '요청이 너무 많아요. 잠시 뒤에 다시 해 주세요.',
  413: '곡 설명이 너무 길어요.',
  429: 'Suno 크레딧이 부족해요. 충전한 뒤 다시 해 주세요.',
  430: '요청이 너무 많아요. 잠시 뒤에 다시 해 주세요.',
  455: 'Suno가 점검 중이에요. 잠시 뒤에 다시 해 주세요.',
};

export class SunoError extends Error {
  constructor(
    readonly code: number,
    message: string,
    /** Suno가 적어 준 까닭 (예: 키가 만료됨). 관리자 기록에만 남기고 화면에는 보내지 않는다 */
    readonly detail: string | null = null,
  ) {
    super(message);
  }
}

/** 작곡 기록(관리자 화면)에 남길 오류 내용: Suno가 답한 코드와 까닭, 아니면 오류 그대로 (연결 실패·시간 초과) */
export function errorDetail(error: unknown): string {
  if (!(error instanceof SunoError)) return String(error);
  return error.detail ? `Suno 응답 코드 ${error.code}: ${error.detail}` : `Suno 응답 코드 ${error.code}`;
}

type Fetch = typeof fetch;

async function call(path: string, apiKey: string, init: RequestInit, fetchImpl: Fetch): Promise<unknown> {
  const res = await fetchImpl(`${BASE_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json().catch(() => null)) as { code?: number; msg?: string; data?: unknown } | null;
  const code = body?.code ?? res.status;
  if (code !== 200) {
    const detail = typeof body?.msg === 'string' && body.msg ? body.msg.slice(0, 200) : null;
    throw new SunoError(code, ERROR_REASONS[code] ?? '작곡을 맡기지 못했어요. 잠시 뒤에 다시 해 주세요.', detail);
  }
  return body?.data;
}

/** 남은 크레딧. 곡 풀을 채우기 전에(scripts/make-pool.ts) 키가 살아 있는지도 이걸로 본다 */
export async function getSunoCredits(apiKey: string, fetchImpl: Fetch = fetch): Promise<number> {
  const data = await call('/generate/credit', apiKey, { method: 'GET' }, fetchImpl);
  if (typeof data !== 'number') throw new SunoError(500, '남은 크레딧을 읽지 못했어요.');
  return data;
}

/** 작곡을 맡기고 작업 번호(taskId)를 받는다. 가사 없는 연주곡으로 */
export async function createSunoTask(
  req: { title: string; style: string },
  apiKey: string,
  callBackUrl: string,
  fetchImpl: Fetch = fetch,
): Promise<string> {
  const data = await call(
    '/generate',
    apiKey,
    {
      method: 'POST',
      body: JSON.stringify({
        customMode: true,
        instrumental: true,
        model: MODEL,
        title: req.title,
        style: req.style,
        negativeTags: NEGATIVE_TAGS,
        duration: SONG_SECONDS,
        callBackUrl,
      }),
    },
    fetchImpl,
  );
  const taskId = (data as { taskId?: unknown } | undefined)?.taskId;
  if (typeof taskId !== 'string') throw new SunoError(500, '작곡을 맡기지 못했어요. 잠시 뒤에 다시 해 주세요.');
  return taskId;
}

/** Suno 작업 상태. detail: 실패했을 때 관리자 기록에 남길 Suno 쪽 상태·메시지 (화면에는 보내지 않는다) */
export type SunoStatus = { state: 'composing' } | { state: 'done'; tracks: Track[] } | { state: 'failed'; reason: string; detail: string };

const IN_PROGRESS = new Set(['PENDING', 'TEXT_SUCCESS', 'FIRST_SUCCESS']);
/** 곡을 받을 수 있는 상태. Suno는 한 번에 2곡을 만드는데 앱은 1곡만 써서, 첫 곡이 되면(FIRST_SUCCESS) 둘째를 기다리지 않는다 */
const HAS_SONG = new Set(['FIRST_SUCCESS', 'SUCCESS', 'CALLBACK_EXCEPTION']);

type RawTrack = Record<string, unknown>;

/** Suno 곡 정보. 문서는 audio_url처럼 밑줄 이름이지만 audioUrl로 오는 경우도 있어 둘 다 읽는다 */
function readTrack(raw: RawTrack): { id: string; audioUrl: string; duration: number | null } | null {
  const id = raw.id;
  const audioUrl = raw.audio_url ?? raw.audioUrl;
  if (typeof id !== 'string' || typeof audioUrl !== 'string' || !audioUrl.startsWith('https://')) return null;
  return { id, audioUrl, duration: typeof raw.duration === 'number' ? raw.duration : null };
}

/** 작업 조회 결과(data) → 상태. 완성된 곡은 아직 Suno 쪽 주소라 temporary */
export function parseSunoRecord(data: unknown): SunoStatus {
  const record = (data ?? {}) as { status?: unknown; response?: { sunoData?: unknown } | null; errorMessage?: unknown };
  const status = typeof record.status === 'string' ? record.status : 'PENDING';
  const rawTracks = Array.isArray(record.response?.sunoData) ? (record.response.sunoData as RawTrack[]) : [];
  const tracks = rawTracks.map(readTrack).filter((t) => t !== null);

  // 콜백 주소에 알리기만 실패한 것(CALLBACK_EXCEPTION)은 곡이 있으면 성공으로 본다 (개발 중 localhost는 Suno가 부를 수 없다)
  if (HAS_SONG.has(status) && tracks.length > 0) {
    return { state: 'done', tracks: tracks.map((t) => ({ ...t, temporary: true })) };
  }
  if (IN_PROGRESS.has(status)) return { state: 'composing' };
  const message = typeof record.errorMessage === 'string' && record.errorMessage ? record.errorMessage : HAS_SONG.has(status) ? '받을 곡 주소가 없음' : null;
  const detail = message ? `${status}: ${message}` : status;
  if (status === 'SENSITIVE_WORD_ERROR') return { state: 'failed', reason: '곡 설명에 쓸 수 없는 단어가 있었어요.', detail };
  return { state: 'failed', reason: '곡을 끝까지 만들지 못했어요.', detail };
}

export async function getSunoTask(taskId: string, apiKey: string, fetchImpl: Fetch = fetch): Promise<SunoStatus> {
  const data = await call(`/generate/record-info?taskId=${encodeURIComponent(taskId)}`, apiKey, { method: 'GET' }, fetchImpl);
  return parseSunoRecord(data);
}
