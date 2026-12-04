import { isMoodId } from '@/data/moods';
import { isValidDayKey } from '@/lib/date';
import type { Birth } from '@/lib/fortune';
import { isSongSource } from '@/lib/music/prompt';
import type { AppState, ChatMessage, ChatThread, ComposeOutcome, MoodEntry, OmokNote, PendingSong, Song, StorageAdapter, TestRecord } from './types';

export const STORAGE_KEY = 'omok:v1';
export const BACKUP_KEY = 'omok:v1:backup';

export function createDefaultState(): AppState {
  return {
    version: 1,
    profile: { nickname: null, birth: null, metOmok: false },
    tests: [],
    songs: [],
    moods: [],
    chat: { messages: [], archive: [], note: null },
    pending: [],
    outcome: null,
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const isString = (v: unknown): v is string => typeof v === 'string';
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function parseBirth(v: unknown): Birth | null {
  if (!isObject(v) || !isString(v.date) || !isValidDayKey(v.date)) return null;
  return { date: v.date, time: isString(v.time) && TIME.test(v.time) ? v.time : null };
}

function isTestRecord(v: unknown): v is TestRecord {
  return isObject(v) && isString(v.testId) && isString(v.resultId) && isString(v.at);
}

function isMoodEntry(v: unknown): v is MoodEntry {
  return (
    isObject(v) &&
    isString(v.day) &&
    isValidDayKey(v.day) &&
    isMoodId(v.mood) &&
    (v.source === 'daily' || v.source === 'checkin' || v.source === 'test') &&
    (v.testId === undefined || isString(v.testId)) &&
    (v.note === undefined || isString(v.note)) &&
    isString(v.at)
  );
}

function isChatMessage(v: unknown): v is ChatMessage {
  return (
    isObject(v) &&
    isString(v.id) &&
    (v.role === 'user' || v.role === 'omok') &&
    isString(v.text) &&
    isString(v.at) &&
    (v.crisis === undefined || typeof v.crisis === 'boolean')
  );
}

function parseThread(v: unknown): ChatThread | null {
  if (!isObject(v) || !isString(v.id)) return null;
  const messages = listOf(v.messages, isChatMessage);
  if (messages.length === 0) return null;
  return { id: v.id, messages, notedCount: typeof v.notedCount === 'number' ? v.notedCount : 0 };
}

function parseNote(v: unknown): OmokNote | null {
  if (!isObject(v) || !isString(v.summary) || !isString(v.updatedAt) || typeof v.messageCount !== 'number') return null;
  return { summary: v.summary, updatedAt: v.updatedAt, messageCount: v.messageCount };
}

function isMode(v: unknown): v is Song['mode'] {
  return v === 'sample' || v === 'suno';
}

function isSong(v: unknown): v is Song {
  return (
    isObject(v) &&
    isString(v.id) &&
    isString(v.title) &&
    isString(v.audioUrl) &&
    (v.duration === null || typeof v.duration === 'number') &&
    typeof v.temporary === 'boolean' &&
    isMode(v.mode) &&
    isSongSource(v.source) &&
    isString(v.createdAt)
  );
}

function isPending(v: unknown): v is PendingSong {
  return isObject(v) && isString(v.taskId) && isString(v.title) && isSongSource(v.source) && isMode(v.mode) && isString(v.startedAt);
}

function parseOutcome(v: unknown): ComposeOutcome | null {
  if (!isObject(v)) return null;
  if (Array.isArray(v.songIds) && v.songIds.every(isString)) return { songIds: v.songIds };
  if (isString(v.error)) return { error: v.error };
  return null;
}

const listOf = <T>(v: unknown, check: (item: unknown) => item is T): T[] => (Array.isArray(v) ? v.filter(check) : []);

/** 저장된 문자열 → 상태. 뼈대가 망가졌으면 null(백업 후 새로 시작), 잘못된 항목은 그것만 버린다 */
export function parseState(raw: string | null): AppState | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(data) || data.version !== 1 || !isObject(data.profile)) return null;
  const { profile } = data;
  const outcome = parseOutcome(data.outcome);
  // 작곡 한 번에 2곡씩 만들던 때의 결과: 첫 곡만 결과로 남기고, 그 결과에서 저장하지 않은 나머지 곡은 버린다
  const extra = outcome && 'songIds' in outcome ? outcome.songIds.slice(1) : [];
  return {
    version: 1,
    profile: {
      nickname: isString(profile.nickname) ? profile.nickname : null,
      birth: parseBirth(profile.birth),
      metOmok: profile.metOmok === true,
    },
    tests: listOf(data.tests, isTestRecord),
    // 저장 버튼 이전에 만든 곡에는 saved가 없다 → 저장된 곡으로 본다
    songs: listOf(data.songs, isSong)
      .map((s) => ({ ...s, saved: (s as { saved?: unknown }).saved !== false }))
      .filter((s) => s.saved || !extra.includes(s.id)),
    // 유리병 이전에 저장된 기록에는 moods가 없다 → 빈 목록
    moods: listOf(data.moods, isMoodEntry),
    chat: {
      messages: isObject(data.chat) ? listOf(data.chat.messages, isChatMessage) : [],
      // 대화 목록 이전에 저장된 기록에는 archive가 없다 → 빈 목록
      archive: isObject(data.chat) && Array.isArray(data.chat.archive) ? data.chat.archive.map(parseThread).filter((t) => t !== null) : [],
      note: isObject(data.chat) ? parseNote(data.chat.note) : null,
    },
    pending: listOf(data.pending, isPending),
    outcome: outcome && 'songIds' in outcome ? { songIds: outcome.songIds.slice(0, 1) } : outcome,
  };
}

/** localStorage를 쓸 수 없으면(사생활 보호 모드 등) null */
export function createLocalStorageAdapter(storage?: Storage): StorageAdapter | null {
  let target: Storage | undefined = storage;
  try {
    target ??= globalThis.localStorage;
    if (!target) return null;
    target.setItem('omok:probe', '1');
    target.removeItem('omok:probe');
  } catch {
    return null;
  }
  const s = target;
  return {
    load() {
      const raw = s.getItem(STORAGE_KEY);
      const state = parseState(raw);
      if (raw !== null && state === null) {
        try {
          s.setItem(BACKUP_KEY, raw);
        } catch {
          // 백업도 못 하면 그대로 기본 상태로 시작한다
        }
      }
      return state;
    },
    save(state) {
      try {
        s.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // 용량 초과 등은 무시: 화면의 상태는 유지된다
      }
    },
    subscribe(onChange) {
      // storage 이벤트는 다른 탭이 값을 바꿨을 때만 온다
      const handler = (e: StorageEvent) => {
        if (e.key === STORAGE_KEY) onChange();
      };
      window.addEventListener('storage', handler);
      return () => window.removeEventListener('storage', handler);
    },
  };
}

/** 저장되지 않는 메모리 어댑터 (localStorage를 못 쓸 때, 테스트) */
export function createMemoryAdapter(initial: AppState | null = null): StorageAdapter {
  let current = initial;
  return {
    load: () => current,
    save(state) {
      current = state;
    },
  };
}
