/**
 * 마음 날씨 7종. 키링, 오늘 기분 기록, 마음 날씨 테스트 결과가 모두 이 목록을 쓴다.
 * color는 감정 색 (UI에서 그림으로 바꿔도 id는 유지).
 */
export type MoodId = 'joy' | 'flutter' | 'calm' | 'tired' | 'sad' | 'anxious' | 'angry';

/** keyring: 키링 그림 (public/keyrings, 330×608, 고리 꼭대기가 위 가운데) */
export type Mood = { id: MoodId; label: string; weather: string; emoji: string; color: string; keyring: string };

export const MOODS: readonly Mood[] = [
  { id: 'joy', label: '기쁨', weather: '맑음', emoji: '☀️', color: '#F7D749', keyring: '/keyrings/joy.webp' },
  { id: 'flutter', label: '설렘', weather: '봄바람', emoji: '🌤️', color: '#F4A7B9', keyring: '/keyrings/flutter.webp' },
  { id: 'calm', label: '평온', weather: '잔잔한 구름', emoji: '🌥️', color: '#A8D5BA', keyring: '/keyrings/calm.webp' },
  { id: 'tired', label: '지침', weather: '안개', emoji: '🌫️', color: '#B8B2A7', keyring: '/keyrings/tired.webp' },
  { id: 'sad', label: '슬픔', weather: '비', emoji: '🌧️', color: '#8FA9D6', keyring: '/keyrings/sad.webp' },
  { id: 'anxious', label: '불안', weather: '바람 부는 날', emoji: '🌪️', color: '#B59FD6', keyring: '/keyrings/anxious.webp' },
  { id: 'angry', label: '화남', weather: '천둥번개', emoji: '⛈️', color: '#E07A5F', keyring: '/keyrings/angry.webp' },
];

export function isMoodId(v: unknown): v is MoodId {
  return MOODS.some((m) => m.id === v);
}

export function getMood(id: MoodId): Mood {
  return MOODS.find((m) => m.id === id)!;
}
