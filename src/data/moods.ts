/**
 * 마음 날씨 7종. 유리병 구슬, 오늘 기분 기록, 마음 날씨 테스트 결과가 모두 이 목록을 쓴다.
 * color는 구슬 색 (UI에서 그림으로 바꿔도 id는 유지).
 */
export type MoodId = 'joy' | 'flutter' | 'calm' | 'tired' | 'sad' | 'anxious' | 'angry';

/** marble: 구슬 그림 (public/marbles). 청록(m8)은 아직 안 쓰는 여분 */
export type Mood = { id: MoodId; label: string; weather: string; emoji: string; color: string; marble: string };

export const MOODS: readonly Mood[] = [
  { id: 'joy', label: '기쁨', weather: '맑음', emoji: '☀️', color: '#F7D749', marble: '/marbles/m2.webp' },
  { id: 'flutter', label: '설렘', weather: '봄바람', emoji: '🌤️', color: '#F4A7B9', marble: '/marbles/m7.webp' },
  { id: 'calm', label: '평온', weather: '잔잔한 구름', emoji: '🌥️', color: '#A8D5BA', marble: '/marbles/m3.webp' },
  { id: 'tired', label: '지침', weather: '안개', emoji: '🌫️', color: '#B8B2A7', marble: '/marbles/m9.webp' },
  { id: 'sad', label: '슬픔', weather: '비', emoji: '🌧️', color: '#8FA9D6', marble: '/marbles/m5.webp' },
  { id: 'anxious', label: '불안', weather: '바람 부는 날', emoji: '🌪️', color: '#B59FD6', marble: '/marbles/m4.webp' },
  { id: 'angry', label: '화남', weather: '천둥번개', emoji: '⛈️', color: '#E07A5F', marble: '/marbles/m6.webp' },
];

export function isMoodId(v: unknown): v is MoodId {
  return MOODS.some((m) => m.id === v);
}

export function getMood(id: MoodId): Mood {
  return MOODS.find((m) => m.id === id)!;
}
