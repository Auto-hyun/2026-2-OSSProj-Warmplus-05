import { MOODS, type MoodId } from '@/data/moods';

/**
 * 실시간 작곡(Suno) 한 건의 작업 번호와, 그렇게 만든 곡의 이름.
 * 서버는 작업을 따로 기억하지 않고 작업 번호에 맡긴 시각과 감정을 담아 둔다 (시간 제한과 곡 이름에 쓴다)
 */

/** 이만큼 지나도 곡을 못 받으면 실패로 보고 곡 풀 노래를 대신 준다 */
export const LIVE_TIMEOUT_MS = 5 * 60_000;

const MOOD = MOODS.map((m) => m.id).join('|');
/** 작업 번호: live-{맡긴 시각 13자리}-{감정}-{Suno 작업 번호} */
const TASK_ID = new RegExp(`^live-(\\d{13})-(${MOOD})-([A-Za-z0-9_-]{1,100})$`);
/** 곡 이름: live-{감정}-{Suno 곡 id} */
const SONG_KEY = new RegExp(`^live-(${MOOD})-[A-Za-z0-9-]{1,64}$`);

export function createLiveTask(providerId: string, mood: MoodId, now: number = Date.now()): string {
  return `live-${now}-${mood}-${providerId}`;
}

export function parseLiveTask(taskId: string): { startedAt: number; mood: MoodId; providerId: string } | null {
  const match = TASK_ID.exec(taskId);
  return match && { startedAt: Number(match[1]), mood: match[2] as MoodId, providerId: match[3] };
}

/**
 * 실시간으로 만든 곡의 이름. 저장소(songs 버킷)의 파일 이름({이름}.mp3)이고,
 * 좋아요·순위·편지에서 이 곡을 가리키는 값이다 (곡 풀 노래의 'sad-3' 자리)
 */
export function liveSongKey(mood: MoodId, trackId: string): string {
  return `live-${mood}-${trackId}`;
}

export type LiveSong = { file: string; url: string; mood: MoodId };

/** 저장소(songs 버킷) 공개 주소의 앞부분. 저장소 주소 설정이 없으면 null */
function bucketBase(): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  return base ? `${base}/storage/v1/object/public/songs/` : null;
}

/** 곡 이름으로 찾기. 실시간 곡 이름이 아니면 undefined */
export function liveSongOf(file: string): LiveSong | undefined {
  const base = bucketBase();
  const match = SONG_KEY.exec(file);
  if (!base || !match) return undefined;
  return { file, url: `${base}${file}.mp3`, mood: match[1] as MoodId };
}

/** 곡 주소로 찾기. 우리 저장소의 실시간 곡 주소가 아니면 undefined */
export function liveSongAt(url: string): LiveSong | undefined {
  const base = bucketBase();
  if (!base || !url.startsWith(base) || !url.endsWith('.mp3')) return undefined;
  return liveSongOf(url.slice(base.length, -'.mp3'.length));
}
