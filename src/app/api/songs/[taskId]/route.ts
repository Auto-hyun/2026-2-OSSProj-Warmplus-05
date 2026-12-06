import { LIVE_TIMEOUT_MS, liveSongKey, parseLiveTask } from '@/lib/music/live';
import { musicMode } from '@/lib/music/mode';
import { songBucket, storeSong } from '@/lib/music/persist';
import { getSampleTask, isSampleTaskId } from '@/lib/music/sample';
import { errorDetail, getSunoTask, type SunoStatus } from '@/lib/music/suno';
import { songLog } from '@/lib/music/taskLog';
import type { TaskStatus } from '@/lib/music/types';

/** 완성된 곡 파일을 받아 저장소로 옮기는 데 시간이 걸린다 */
export const maxDuration = 60;

const composing: TaskStatus = { state: 'composing' };

/**
 * 작곡 상태 확인: composing → done(곡 1개) 또는 failed.
 * 실시간 작곡은 완성된 곡을 우리 저장소로 옮겨서 주고, 실패하거나 5분이 지나도 못 받으면
 * 곡 풀 노래로 바꾸라고 답한다 (failed + fallback, 까닭은 작곡 기록에 남는다)
 */
export async function GET(_request: Request, ctx: RouteContext<'/api/songs/[taskId]'>) {
  const { taskId } = await ctx.params;
  if (isSampleTaskId(taskId)) return Response.json(getSampleTask(taskId));
  const task = parseLiveTask(taskId);
  if (!task) return Response.json({ error: '없는 작업이에요.' }, { status: 404 });

  const giveUp = (reason: string) => Response.json({ state: 'failed', reason, fallback: true } satisfies TaskStatus);
  if (musicMode() !== 'suno') return giveUp('실시간 작곡이 꺼져 있어요.');

  const log = songLog();
  const fail = async (reason: string, detail: string | null) => {
    await log.failed(task.providerId, reason, detail);
    return giveUp(reason);
  };
  // Suno에 먼저 물어본 뒤에 따진다: 맡겨 두고 오래 다른 앱에 있다 돌아와도 끝난 곡은 받는다
  const overdue = Date.now() - task.startedAt > LIVE_TIMEOUT_MS;

  let status: SunoStatus;
  try {
    status = await getSunoTask(task.providerId, process.env.SUNO_API_KEY!);
  } catch (error) {
    console.error('[songs] 작곡 상태 확인 실패', error);
    if (overdue) return fail('Suno에 작곡 상태를 물어보지 못했어요.', errorDetail(error));
    // 잠깐의 오류일 수 있으니 화면이 다음 확인 때 다시 묻게 한다
    return Response.json({ error: '작곡 상태를 확인하지 못했어요.' }, { status: 502 });
  }

  if (status.state === 'failed') return fail(status.reason, status.detail);
  if (status.state === 'done') {
    // 작곡 한 번에 1곡만 쓴다: Suno가 2곡을 줘도 첫 곡만 옮긴다
    const [first] = status.tracks;
    const stored = await storeSong(first, liveSongKey(task.mood, first.id), songBucket());
    if ('track' in stored) {
      await log.done(task.providerId);
      return Response.json({ state: 'done', tracks: [stored.track] } satisfies TaskStatus);
    }
    // 옮기지 못했으면 만드는 중으로 두고 다음 확인 때 다시 옮긴다
    if (overdue) return fail('완성한 곡을 저장소로 옮기지 못했어요.', stored.error);
    return Response.json(composing);
  }
  if (overdue) return fail('5분 안에 곡이 완성되지 않았어요.', null);
  return Response.json(composing);
}
