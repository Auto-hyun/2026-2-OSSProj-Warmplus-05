import { recentStyles, rememberStyle, type StylePick } from './style';
import type { MusicMode, SongSource, TaskStatus } from './types';

async function readError(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
  return typeof body?.error === 'string' ? body.error : fallback;
}

/** 이 기기에서 최근에 받은 스타일 카드·변주 (lib/music/style.ts). 같은 스타일이 연달아 나오지 않게 서버에 같이 보낸다 */
const STYLES_KEY = 'omok:recent-styles';

function readRecentStyles(): string[] {
  try {
    return recentStyles(JSON.parse(localStorage.getItem(STYLES_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

/**
 * 작곡 맡기기 (브라우저 → /api/songs). owned: 이미 가진 곡 주소 (같은 곡 풀 노래를 다시 받지 않게).
 * fallback: 실시간 작곡이 실패해서 곡 풀 노래로 대신 받을 때
 */
export async function startSong(
  source: SongSource,
  owned: string[] = [],
  options: { fallback?: boolean } = {},
): Promise<{ taskId: string; mode: MusicMode }> {
  const recent = readRecentStyles();
  const res = await fetch('/api/songs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source, exclude: owned, recent, ...(options.fallback ? { fallback: true } : {}) }),
  });
  if (!res.ok) throw new Error(await readError(res, '작곡을 맡기지 못했어요. 잠시 뒤에 다시 해 주세요.'));
  const { taskId, mode, style } = (await res.json()) as { taskId: string; mode: MusicMode; style?: Pick<StylePick, 'card' | 'variation'> };
  if (style) {
    try {
      localStorage.setItem(STYLES_KEY, JSON.stringify(rememberStyle(recent, style)));
    } catch {}
  }
  return { taskId, mode };
}

/** 작곡 상태 확인. 네트워크 오류는 그대로 던진다 (다음 확인 때 다시 시도) */
export async function checkSong(taskId: string): Promise<TaskStatus> {
  const res = await fetch(`/api/songs/${encodeURIComponent(taskId)}`, { cache: 'no-store' });
  if (res.status === 404) return { state: 'failed', reason: '작곡 작업을 찾지 못했어요.' };
  if (!res.ok) throw new Error(await readError(res, '작곡 상태를 확인하지 못했어요.'));
  return res.json();
}
