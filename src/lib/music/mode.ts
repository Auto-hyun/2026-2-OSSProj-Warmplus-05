import type { MusicMode } from './types';

/**
 * 실시간 작곡(suno)은 MUSIC_PROVIDER=suno, SUNO_API_KEY, 그리고 완성한 곡을 옮겨 둘 저장소 설정
 * (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY)이 다 있을 때만 한다. 하나라도 없으면 곡 풀에서 준다 (서버에서만).
 * 저장소가 없으면 맡기지 않는 까닭: Suno 쪽 파일은 2주쯤 뒤 사라져서, 옮겨 두지 못한 곡은 저장해도 끊긴다
 */
export function musicMode(): MusicMode {
  const { MUSIC_PROVIDER, SUNO_API_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  return MUSIC_PROVIDER === 'suno' && SUNO_API_KEY && NEXT_PUBLIC_SUPABASE_URL && SUPABASE_SECRET_KEY ? 'suno' : 'sample';
}
