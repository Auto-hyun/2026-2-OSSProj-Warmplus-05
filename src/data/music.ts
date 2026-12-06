import type { MoodId } from './moods';

/**
 * 감정 갈래 4가지: 노래를 맡는 감정 친구와 칩·카드 색을 정한다.
 * 곡의 뼈대(악기·장르·빠르기)는 감정 7가지마다 여러 장 둔 스타일 카드(data/styles.ts)에서 뽑는다.
 * 감정을 억지로 바꾸지 않고 맞춰 준다: 슬플 땐 슬픈 곡, 스트레스엔 풀리는 곡, 행복할 땐 행복한 곡.
 */
export type MoodFamily = 'sad' | 'stress' | 'happy' | 'calm';

export type FamilyInfo = {
  id: MoodFamily;
  /** 갈래 이름 (심리테스트 결과 카드에 보인다) */
  label: string;
  /** 칩·카드 배경색 */
  tint: string;
};

export const FAMILIES: Record<MoodFamily, FamilyInfo> = {
  sad: { id: 'sad', label: '가라앉은 마음', tint: '#E4EAF6' },
  stress: { id: 'stress', label: '복잡한 마음', tint: '#ECE6F6' },
  happy: { id: 'happy', label: '들뜬 마음', tint: '#FFF0D9' },
  calm: { id: 'calm', label: '잔잔한 마음', tint: '#E6F2E6' },
};

/** 감정이 적히지 않은 심리테스트 유형의 노래는 갈래에 맞는 이 감정으로 본다 (구슬 색, 대신 줄 곡 풀 노래) */
export const MOOD_OF_FAMILY: Record<MoodFamily, MoodId> = { sad: 'sad', stress: 'anxious', happy: 'joy', calm: 'calm' };

/** 감정 7가지가 속한 갈래 (곡 풀에서 갈래로 곡을 고를 때, 곡 풀에 넣을 새 곡의 파일 이름을 지을 때) */
export const FAMILY_OF_MOOD: Record<MoodId, MoodFamily> = { joy: 'happy', flutter: 'happy', calm: 'calm', tired: 'calm', sad: 'sad', anxious: 'stress', angry: 'stress' };

/** 모든 곡에 공통으로 붙는 말: 가사 없는 연주곡 (장르는 스타일 카드가 정한다) */
export const BASE_STYLE = 'instrumental, no vocals';
/** 곡에 들어가지 않았으면 하는 것 */
export const NEGATIVE_TAGS = 'vocals, singing, lyrics, rap, spoken word, harsh noise';
/** 곡 길이(초). Suno V6는 10~360초 */
export const SONG_SECONDS = 120;
