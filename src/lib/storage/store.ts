import type { MoodId } from '@/data/moods';
import { todayKey } from '@/lib/date';
import type { Birth } from '@/lib/fortune';
import type { Track } from '@/lib/music/types';
import { createDefaultState } from './adapters';
import type { AppState, ChatMessage, ChatThread, MoodEntry, OmokNote, PendingSong, Records, StorageAdapter, TestAnswer } from './types';

export const NICKNAME_MAX = 12;
export const SONG_TITLE_MAX = 30;

/**
 * 이름 다듬기: 보이지 않는 글자(폭 없는 공백 등)를 지우고, 한글 조합 방식을 한 가지(NFC)로 맞춘 뒤 앞뒤 공백을 뺀다.
 * 겉보기에 같은 이름이 서로 다른 이름으로 맡아지지 않게 (예: 풀어 쓴 '오목이', 끝에 폭 없는 공백을 붙인 '오목이')
 */
export function cleanName(name: string): string {
  // 이모지를 잇는 글자(ZWJ, U+200D)는 남긴다: 지우면 👩‍💻 같은 이모지가 둘로 갈라진다
  return name.normalize('NFC').replace(/[\u200B\u200C\u200E\u200F\u2060\uFEFF]/g, '').trim();
}

/** 빈칸처럼 보이는 한글 채움 글자 (ㅤ 등): 이름에 쓰면 빈 이름처럼 보인다 */
const HANGUL_FILLER = /[\u115F\u1160\u3164\uFFA0]/;

/** 닉네임 규칙: 다듬은 뒤 1~12자, 빈칸처럼 보이는 글자는 안 된다 */
export function isNicknameValid(name: string): boolean {
  const clean = cleanName(name);
  const length = Array.from(clean).length;
  return length >= 1 && length <= NICKNAME_MAX && !HANGUL_FILLER.test(clean);
}

export type AppStore = {
  getState(): AppState;
  subscribe(listener: () => void): () => void;
  /** 1~12자. 앞뒤 공백은 지운다 */
  setNickname(name: string): { ok: boolean };
  setBirth(birth: Birth | null): void;
  meetOmok(): void;
  /** 결과에 감정(mood)이 있으면 오늘 기분으로도 기록한다. answers는 문항별로 고른 답 */
  saveTestResult(testId: string, resultId: string, mood?: MoodId, answers?: TestAnswer[]): void;
  /** 오늘(한국 날짜) 기분 기록. 같은 날 다시 하면 덮어쓴다 */
  recordMood(mood: MoodId, options?: { source?: MoodEntry['source']; testId?: string; note?: string }): void;
  /** 대화 한 줄 저장 (오래된 것이 앞에 쌓인다) */
  addChatMessage(message: Omit<ChatMessage, 'id' | 'at'>): ChatMessage;
  setOmokNote(note: Omit<OmokNote, 'updatedAt'>): void;
  /** 오목이가 나를 잊는다: 지금 대화, 지난 대화, 메모(기억)를 모두 지운다 */
  forgetOmok(): void;
  /** 새 대화: 지금 대화를 원문 그대로 지난 대화 목록에 넣고 빈 대화를 연다. 메모(기억)는 그대로 */
  startNewChat(): void;
  /** 지난 대화를 다시 열어 이어서 이야기한다 (지금 대화는 목록으로) */
  openChat(id: string): void;
  /** 지난 대화 하나를 지운다. 지금 대화 id면 지금 대화를 비운다 */
  deleteChat(id: string): void;
  addPending(pending: Omit<PendingSong, 'startedAt'>): void;
  /** 작곡 완료: 곡들을 내 노래에 넣고 결과로 보여 준다 */
  completePending(taskId: string, tracks: Track[]): void;
  failPending(taskId: string, reason: string): void;
  /** 기다리던 작업을 다른 작업으로 바꾼다: 실시간 작곡이 실패해 곡 풀 노래로 대신 받을 때 (제목·재료·맡긴 시각은 그대로) */
  swapPending(taskId: string, next: Pick<PendingSong, 'taskId' | 'mode'>): void;
  dismissOutcome(): void;
  removeSong(id: string): void;
  /** 내 노래 이름 바꾸기 (1~30자, 앞뒤 공백 제거) */
  renameSong(id: string, title: string): { ok: boolean };
  /** 마이페이지에 저장하기 / 저장 취소 */
  setSongSaved(id: string, saved: boolean): void;
  /** 카카오 회원: 계정과 맞춘 기록으로 바꿔 넣는다. 대화, 저장하기 전 곡, 작곡 중·작곡 결과는 그대로 */
  replaceRecords(records: Records): void;
  /** 카카오 회원 로그아웃·기록 지우기: 계정에 저장되는 기록을 이 기기에서 지운다 */
  clearRecords(): void;
};

export function createStore(adapter: StorageAdapter, clock: () => Date = () => new Date()): AppStore {
  let state = adapter.load() ?? createDefaultState();
  const listeners = new Set<() => void>();

  /** 지금 결과 화면의 곡 중 저장하지 않은 곡을 버린 목록 (결과를 닫거나 새로 만들 때) */
  function dropUnsavedOutcome(s: AppState): AppState['songs'] {
    const ids = s.outcome && 'songIds' in s.outcome ? s.outcome.songIds : [];
    return s.songs.filter((song) => song.saved || !ids.includes(song.id));
  }

  function set(next: AppState) {
    state = next;
    adapter.save(state);
    listeners.forEach((listener) => listener());
  }

  // 다른 탭에서 바꾼 기록을 받아온다. 안 그러면 이 탭의 옛 상태로 저장하면서 그 기록을 덮어쓴다
  adapter.subscribe?.(() => {
    const next = adapter.load();
    if (next) {
      state = next;
      listeners.forEach((listener) => listener());
    }
  });

  const now = () => clock().toISOString();

  /** 지금 대화를 지난 대화 한 칸으로 (id = 첫 줄 id) */
  const archived = (): ChatThread => ({
    id: state.chat.messages[0].id,
    messages: state.chat.messages,
    notedCount: state.chat.note?.messageCount ?? 0,
  });

  const recordMood: AppStore['recordMood'] = (mood, options = {}) => {
    const day = todayKey(clock());
    const note = options.note?.trim();
    const entry: MoodEntry = {
      day,
      mood,
      source: options.source ?? 'checkin',
      ...(options.testId ? { testId: options.testId } : {}),
      ...(note ? { note } : {}),
      at: now(),
    };
    set({ ...state, moods: [entry, ...state.moods.filter((m) => m.day !== day)] });
  };

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    setNickname(name) {
      if (!isNicknameValid(name)) return { ok: false };
      set({ ...state, profile: { ...state.profile, nickname: cleanName(name) } });
      return { ok: true };
    },

    setBirth(birth) {
      set({ ...state, profile: { ...state.profile, birth } });
    },

    meetOmok() {
      if (!state.profile.metOmok) set({ ...state, profile: { ...state.profile, metOmok: true } });
    },

    saveTestResult(testId, resultId, mood, answers) {
      set({ ...state, tests: [{ testId, resultId, at: now(), answers }, ...state.tests] });
      // 오늘 구슬이 아직 없을 때만 기록한다: 마음날씨로 고른 오늘 감정을 테스트가 덮어쓰지 않게
      if (mood && !state.moods.some((m) => m.day === todayKey())) recordMood(mood, { source: 'test', testId });
    },

    recordMood,

    addChatMessage(message) {
      const at = now();
      // id는 대화 목록 전체에서 겹치지 않게 (지난 대화 첫 줄 id가 그 대화의 id)
      const count = state.chat.messages.length + state.chat.archive.reduce((n, t) => n + t.messages.length, 0);
      const saved: ChatMessage = { ...message, id: `${at}-${count}`, at };
      set({ ...state, chat: { ...state.chat, messages: [...state.chat.messages, saved] } });
      return saved;
    },

    setOmokNote(note) {
      set({ ...state, chat: { ...state.chat, note: { ...note, updatedAt: now() } } });
    },

    startNewChat() {
      if (state.chat.messages.length === 0) return;
      // 메모가 정리한 줄 수는 지난 대화에 붙여 두고, 새 대화는 0부터 센다
      const archive = [archived(), ...state.chat.archive];
      const note = state.chat.note && { ...state.chat.note, messageCount: 0 };
      set({ ...state, chat: { messages: [], archive, note } });
    },

    openChat(id) {
      const target = state.chat.archive.find((t) => t.id === id);
      if (!target) return;
      const rest = state.chat.archive.filter((t) => t.id !== id);
      const archive = state.chat.messages.length > 0 ? [archived(), ...rest] : rest;
      const note = state.chat.note && { ...state.chat.note, messageCount: target.notedCount };
      set({ ...state, chat: { messages: target.messages, archive, note } });
    },

    deleteChat(id) {
      if (state.chat.messages[0]?.id === id) {
        const note = state.chat.note && { ...state.chat.note, messageCount: 0 };
        set({ ...state, chat: { ...state.chat, messages: [], note } });
        return;
      }
      set({ ...state, chat: { ...state.chat, archive: state.chat.archive.filter((t) => t.id !== id) } });
    },

    forgetOmok() {
      set({ ...state, chat: { messages: [], archive: [], note: null } });
    },

    addPending(pending) {
      set({ ...state, songs: dropUnsavedOutcome(state), pending: [...state.pending, { ...pending, startedAt: now() }], outcome: null });
    },

    completePending(taskId, tracks) {
      const pending = state.pending.find((p) => p.taskId === taskId);
      if (!pending) return;
      const createdAt = now();
      // 작곡 한 번에 1곡: Suno나 예전 샘플 작업처럼 2곡이 와도 첫 곡만 쓴다
      const songs = tracks.slice(0, 1).map((t) => ({
        id: t.id,
        title: pending.title,
        audioUrl: t.audioUrl,
        duration: t.duration,
        temporary: t.temporary,
        mode: pending.mode,
        source: pending.source,
        createdAt,
        saved: false,
      }));
      const fresh = songs.filter((s) => !state.songs.some((old) => old.id === s.id));
      // 같은 작업 완료가 다시 오면(다른 탭) 결과 화면은 그대로 둔다
      const kept = fresh.length === 0 ? state.songs : dropUnsavedOutcome(state);
      set({
        ...state,
        songs: [...fresh, ...kept],
        pending: state.pending.filter((p) => p.taskId !== taskId),
        outcome: { songIds: songs.map((s) => s.id) },
      });
    },

    failPending(taskId, reason) {
      if (!state.pending.some((p) => p.taskId === taskId)) return;
      set({ ...state, pending: state.pending.filter((p) => p.taskId !== taskId), outcome: { error: reason } });
    },

    swapPending(taskId, next) {
      if (!state.pending.some((p) => p.taskId === taskId)) return;
      set({ ...state, pending: state.pending.map((p) => (p.taskId === taskId ? { ...p, taskId: next.taskId, mode: next.mode } : p)) });
    },

    dismissOutcome() {
      set({ ...state, songs: dropUnsavedOutcome(state), outcome: null });
    },

    removeSong(id) {
      set({ ...state, songs: state.songs.filter((s) => s.id !== id) });
    },

    renameSong(id, title) {
      const trimmed = title.trim();
      const length = Array.from(trimmed).length;
      if (length < 1 || length > SONG_TITLE_MAX || !state.songs.some((s) => s.id === id)) return { ok: false };
      set({ ...state, songs: state.songs.map((s) => (s.id === id ? { ...s, title: trimmed } : s)) });
      return { ok: true };
    },

    setSongSaved(id, saved) {
      set({ ...state, songs: state.songs.map((s) => (s.id === id ? { ...s, saved } : s)) });
    },

    replaceRecords(records) {
      const savedIds = new Set(records.savedSongs.map((s) => s.id));
      const unsaved = state.songs.filter((s) => !s.saved && !savedIds.has(s.id));
      // 테스트에서 고른 답은 계정에 올리지 않고 이 기기에만 둔다 (대화처럼): 같은 테스트 기록(테스트·시각)에 다시 붙인다
      const answers = new Map(state.tests.map((t) => [`${t.testId}|${t.at}`, t.answers]));
      set({
        ...state,
        profile: { ...state.profile, nickname: records.profile.nickname, birth: records.profile.birth },
        moods: records.moods,
        tests: records.tests.map((t) => {
          const kept = t.answers ?? answers.get(`${t.testId}|${t.at}`);
          return kept ? { ...t, answers: kept } : t;
        }),
        songs: [...records.savedSongs, ...unsaved].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      });
    },

    clearRecords() {
      set({
        ...state,
        profile: { ...state.profile, nickname: null, birth: null },
        moods: [],
        tests: [],
        songs: state.songs.filter((s) => !s.saved),
      });
    },
  };
}
