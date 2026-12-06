import { createClient } from '@supabase/supabase-js';
import type { Track } from './types';

/**
 * 완성된 Suno 곡을 Supabase 저장소(songs 버킷)로 옮긴다. 서버에서만 쓴다 (비밀 키).
 * Suno 쪽 파일은 2주쯤 뒤 지워지는데, 저장한 노래와 커뮤니티 배경음악은 그 뒤에도 들려야 하기 때문.
 */
export const SONG_BUCKET = 'songs';

/** 필요한 기능만 (테스트에서 가짜로 바꿔 끼운다) */
export type SongBucket = {
  exists(path: string): Promise<{ data: boolean }>;
  upload(path: string, body: ArrayBuffer, options: { contentType: string; upsert: boolean }): Promise<{ error: unknown }>;
  getPublicUrl(path: string): { data: { publicUrl: string } };
  /** 파일 목록 (폴더는 크기가 없다) */
  list(
    prefix: string,
    options: { limit: number; offset: number },
  ): Promise<{ data: { metadata: { size?: number } | null }[] | null; error: unknown }>;
};

/** 저장소 설정이 없으면 null */
export function songBucket(): SongBucket | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return supabase.storage.from(SONG_BUCKET) as unknown as SongBucket;
}

const SAFE_NAME = /^[A-Za-z0-9-]{1,120}$/;

/**
 * 저장소가 이만큼 차면 실시간 작곡을 멈춘다. Supabase 무료 요금제 저장 공간은 1GB인데,
 * 넘겨도 올리기가 막히지 않고 경고 메일·유예 기간 뒤 프로젝트 전체 요청이 402로 막히기 때문에 그보다 먼저 멈춘다
 */
export const STORAGE_STOP_BYTES = 900_000_000;

/**
 * 저장소에 쌓인 노래 파일 크기의 합 (바이트). 이 프로젝트의 버킷은 songs 하나이고 파일은 맨 위에만 둔다.
 * 읽지 못하면 null: 작곡을 막지는 않는다
 */
export async function storedBytes(bucket: SongBucket | null): Promise<number | null> {
  if (!bucket) return null;
  try {
    let total = 0;
    // 한 번에 주는 개수에 서버 상한이 있을 수 있어, 빈 목록이 올 때까지 이어서 받는다
    for (let offset = 0; ; ) {
      const { data, error } = await bucket.list('', { limit: 1000, offset });
      if (error) throw error;
      if (!data?.length) return total;
      for (const file of data) total += file.metadata?.size ?? 0;
      offset += data.length;
    }
  } catch (error) {
    console.error('[songs] 저장소 크기를 읽지 못했어요', error);
    return null;
  }
}

/**
 * 완성된 Suno 곡을 저장소에 {name}.mp3로 옮기고 저장소 주소의 곡을 돌려준다. 이미 옮긴 곡은 다시 받지 않는다.
 * 옮기지 못하면 그 까닭(error)만 돌려준다: Suno 쪽 주소는 2주쯤 뒤 사라져 저장한 노래가 끊기므로 그대로 쓰지 않는다
 */
export async function storeSong(
  track: Track,
  name: string,
  bucket: SongBucket | null,
  fetchImpl: typeof fetch = fetch,
): Promise<{ track: Track } | { error: string }> {
  if (!bucket) return { error: '저장소 설정이 없음' };
  if (!SAFE_NAME.test(name)) return { error: '쓸 수 없는 파일 이름' };
  const path = `${name}.mp3`;
  try {
    const { data: exists } = await bucket.exists(path);
    if (!exists) {
      const res = await fetchImpl(track.audioUrl, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`곡 파일을 받지 못함 (${res.status})`);
      const { error } = await bucket.upload(path, await res.arrayBuffer(), { contentType: 'audio/mpeg', upsert: true });
      if (error) throw error;
    }
    return { track: { ...track, audioUrl: bucket.getPublicUrl(path).data.publicUrl, temporary: false } };
  } catch (error) {
    console.error('[songs] 저장소로 옮기지 못했어요', error);
    return { error: error instanceof Error ? error.message : String(error) };
  }
}
