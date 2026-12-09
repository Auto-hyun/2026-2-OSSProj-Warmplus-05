import type { MoodId } from '@/data/moods';
import type { MoodFamily } from '@/data/music';

/** 무엇으로 노래를 만들었는지: 심리테스트 유형 또는 고른 감정 단어 */
export type SongSource = { kind: 'test'; testId: string; resultId: string } | { kind: 'words'; words: string[] };

/** 작곡을 맡길 내용: 제목과 감정, 곡에 담을 느낌. Suno에 보낼 스타일 문장은 lib/music/style.ts가 여기서 고른다 */
export type SongRequest = {
  title: string;
  family: MoodFamily;
  /** 7가지 감정: 이 감정의 스타일 카드에서 곡의 뼈대를 뽑는다 */
  mood: MoodId;
  /** 곡의 뼈대로 쓸 음악 (심리테스트 유형에 정해 둔 스타일 카드의 문장). null이면 감정의 스타일 카드에서 뽑는다 */
  theme: string | null;
  /** 뼈대에 더하는 느낌 (고른 감정 단어마다 하나) */
  nuance: string[];
};

/** 'sample': 미리 만들어 둔 곡 풀에서 골라 준다 / 'suno': sunoapi.org로 그 자리에서 작곡한다 (실시간 작곡) */
export type MusicMode = 'sample' | 'suno';

export type Track = {
  id: string;
  audioUrl: string;
  /** 초. 모르면 null */
  duration: number | null;
  /** 우리 저장소로 옮기지 못한 Suno 파일: 2주쯤 뒤 사라진다 */
  temporary: boolean;
};

export type TaskStatus =
  | { state: 'composing' }
  | { state: 'done'; tracks: Track[] }
  /** fallback: 실시간 작곡이 실패했으니 곡 풀 노래로 대신 받으라는 뜻 (화면은 실패로 끝내지 않고 다시 맡긴다) */
  | { state: 'failed'; reason: string; fallback?: boolean };
