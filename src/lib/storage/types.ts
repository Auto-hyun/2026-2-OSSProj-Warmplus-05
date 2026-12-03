import type { MoodId } from '@/data/moods';
import type { DayKey } from '@/lib/date';
import type { Birth } from '@/lib/fortune';
import type { MusicMode, SongSource } from '@/lib/music/types';

/** 심리테스트 기록. answers는 문항별로 고른 답 (오목이가 나를 알아 가는 재료) */
export type TestRecord = { testId: string; resultId: string; at: string; answers?: TestAnswer[] };
export type TestAnswer = { q: string; a: string };

/** 하루 하나의 기분 기록 (유리병 구슬). 같은 날 다시 기록하면 덮어쓴다 */
export type MoodEntry = {
  day: DayKey;
  mood: MoodId;
  /** daily: 오늘의 마음 날씨 테스트, checkin: 직접 고르기, test: 심리테스트 결과 */
  source: 'daily' | 'checkin' | 'test';
  /** 테스트에서 왔으면 테스트 id (daily는 그날 세트 id) */
  testId?: string;
  /** 한 줄 메모 (선택) */
  note?: string;
  at: string;
};

/** 오목이와 나눈 대화 한 줄 */
/** 오목이 말풍선에 붙는 바로가기 버튼 (서버가 목록에서 검증해 내려준 것) */
export type ChatAction = { label: string; href: string };
/** error = 대답을 못 받아 화면이 대신 띄운 안내 (오목이가 한 말이 아니라 모델·메모에 넘기지 않는다) */
export type ChatMessage = { id: string; role: 'user' | 'omok'; text: string; at: string; crisis?: boolean; action?: ChatAction; error?: boolean };

/** 대화가 쌓이면 오목이가 정리해 두는 나에 대한 메모. messageCount = 지금 대화 중 메모에 담은 줄 수 */
export type OmokNote = { summary: string; updatedAt: string; messageCount: number };

/** 지난 대화 하나 (원문 그대로 보관). notedCount = 그 대화 중 메모에 담은 줄 수 (다시 열면 이어서 정리) */
export type ChatThread = { id: string; messages: ChatMessage[]; notedCount: number };

/** 내가 만든 노래 (작곡 한 번에 2곡씩 생긴다) */
export type Song = {
  id: string;
  title: string;
  audioUrl: string;
  duration: number | null;
  /** Suno 쪽 주소라 2주쯤 뒤 사라지는 곡 */
  temporary: boolean;
  mode: MusicMode;
  source: SongSource;
  createdAt: string;
  /** 마이페이지에 저장한 곡. 작곡 직후엔 false이고, 저장하지 않은 곡은 결과를 닫으면 사라진다 */
  saved: boolean;
};

/** 작곡을 맡겨 두고 기다리는 중 */
export type PendingSong = {
  taskId: string;
  title: string;
  source: SongSource;
  mode: MusicMode;
  startedAt: string;
};

/** 노래 만들기 탭에 보여 줄 마지막 작곡 결과 (완성된 곡 또는 실패 이유). 확인하면 지운다 */
export type ComposeOutcome = { songIds: string[] } | { error: string };

/** 카카오로 로그인한 사람의 계정(Supabase)에도 저장하는 기록. 기기 상태(AppState)의 일부 */
export type Records = {
  profile: { nickname: string | null; birth: Birth | null };
  /** 최근 날이 앞 */
  moods: MoodEntry[];
  /** 최근 것이 앞 */
  tests: TestRecord[];
  /** 마이페이지에 저장한 노래만, 최근 것이 앞 */
  savedSongs: Song[];
};

/** 이 기기(브라우저)에 저장하는 것들. 커뮤니티 글은 Supabase에, 카카오 회원의 기록(Records)은 계정에도 */
export type AppState = {
  version: 1;
  profile: {
    /** 커뮤니티에 보이는 이름 */
    nickname: string | null;
    birth: Birth | null;
    /** 오목이와 처음 인사를 나눴는지 (첫 방문 인사가 달라진다) */
    metOmok: boolean;
  };
  /** 최근 것이 앞 */
  tests: TestRecord[];
  /** 최근 것이 앞 */
  songs: Song[];
  /** 하루 하나, 최근 날이 앞 */
  moods: MoodEntry[];
  /** 오목이 대화: 이 기기에만 저장. messages = 지금 대화(오래된 줄이 앞), archive = 지난 대화들(최근 대화가 앞) */
  chat: { messages: ChatMessage[]; archive: ChatThread[]; note: OmokNote | null };
  pending: PendingSong[];
  outcome: ComposeOutcome | null;
};

export type StorageAdapter = {
  load(): AppState | null;
  save(state: AppState): void;
  /** 다른 탭에서 바꾼 기록 알림 */
  subscribe?(onChange: () => void): () => void;
};
