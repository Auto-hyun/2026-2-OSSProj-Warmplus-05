import { createLiveTask } from '@/lib/music/live';
import { musicMode } from '@/lib/music/mode';
import { songBucket, STORAGE_STOP_BYTES, storedBytes } from '@/lib/music/persist';
import { isSongSource, songRequestFor } from '@/lib/music/prompt';
import { createSampleTask, ownedSampleFiles, pickSampleSong, SAMPLE_DELAY_MS, sampleCandidates } from '@/lib/music/sample';
import { pickStyle, recentStyles } from '@/lib/music/style';
import { createSunoTask, errorDetail, SunoError } from '@/lib/music/suno';
import { songLog } from '@/lib/music/taskLog';
import { createRateLimiter } from '@/lib/rate-limit';

/** 실제 작곡은 크레딧이 들어서, 한 사람(IP)이 10분에 6번까지만. 넘으면 곡 풀 노래를 준다 */
const allow = createRateLimiter(6, 10 * 60_000);

/** 지금 모드: 관리자 화면이 실시간 작곡이 켜져 있는지 본다 */
export async function GET(request: Request) {
  // 요청을 읽어야 배포할 때 미리 만들어 두지 않는다 (cacheComponents): 요청마다 지금 서버 설정으로 답한다
  void request.headers;
  return Response.json({ mode: musicMode() });
}

/**
 * 작곡 맡기기: { source, exclude?, recent?, fallback? } → { taskId, mode, style? }.
 * 실시간 작곡이 켜져 있으면 Suno에 맡기고, 맡기지 못하면 실패로 답하지 않고 곡 풀 노래를 준다 (까닭은 작곡 기록에 남는다).
 * exclude: 이미 가진 곡 주소 (곡 풀에서 되도록 빼고 고른다) / recent: 최근에 받은 스타일 카드·변주 (피해서 고른다) /
 * fallback: 실시간 작곡이 실패해서 곡 풀 노래로 대신 받는 요청 / style: 이번에 고른 카드·변주 (화면이 기기에 적어 둔다)
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { source?: unknown; exclude?: unknown; recent?: unknown; fallback?: unknown } | null;
  const source = isSongSource(body?.source) ? body.source : null;
  const req = source && songRequestFor(source);
  if (!source || !req) return Response.json({ error: '노래 재료가 올바르지 않아요.' }, { status: 400 });

  /** 곡 풀에서 고른 노래. ready: 이미 기다린 사람이라 바로 받게 한다 */
  const fromPool = (ready = false) => {
    const file = pickSampleSong(sampleCandidates(source), ownedSampleFiles(body?.exclude));
    return Response.json({ taskId: createSampleTask(file, Date.now() - (ready ? SAMPLE_DELAY_MS : 0)), mode: 'sample' });
  };

  if (body?.fallback === true) return fromPool(true);
  if (musicMode() === 'sample') return fromPool();

  const log = songLog();
  const info = { kind: source.kind, mood: req.mood };
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (!allow(ip)) {
    await log.rejected({ ...info, card: null, variation: null, style: null, reason: '한 사람이 10분에 6곡 넘게 만들었어요.', detail: null });
    return fromPool();
  }

  const used = await storedBytes(songBucket());
  if (used !== null && used >= STORAGE_STOP_BYTES) {
    const mb = (bytes: number) => `${Math.round(bytes / 1_000_000)}MB`;
    await log.rejected({
      ...info,
      card: null,
      variation: null,
      style: null,
      reason: `저장 공간이 ${mb(STORAGE_STOP_BYTES)}까지 차서 실시간 작곡을 멈췄어요.`,
      detail: `지금 ${mb(used)} 사용 중 (무료 요금제 1GB)`,
    });
    return fromPool();
  }

  const pick = pickStyle(req, recentStyles(body?.recent));
  try {
    const callBackUrl = new URL('/api/suno/callback', request.url).toString();
    const providerId = await createSunoTask({ title: req.title, style: pick.style }, process.env.SUNO_API_KEY!, callBackUrl);
    await log.started({ ...info, ...pick, taskId: providerId });
    return Response.json({ taskId: createLiveTask(providerId, req.mood), mode: 'suno', style: { card: pick.card, variation: pick.variation } });
  } catch (error) {
    console.error('[songs] 작곡 요청 실패', error);
    const reason = error instanceof SunoError ? error.message : 'Suno에 연결하지 못했어요.';
    await log.rejected({ ...info, ...pick, reason, detail: errorDetail(error) });
    return fromPool();
  }
}
