import { getTest, getTestResult } from '@/data/tests';
import { getWord } from '@/data/words';
import { knownSongAt } from '@/lib/music/pool';
import { songRequestFor } from '@/lib/music/prompt';
import type { SongRef } from '@/lib/songLikes';
import type { AppState, Song } from '@/lib/storage/types';

/** 마이페이지 '내 노래'에 보이는 곡: 저장한 곡만 */
export function savedSongs(state: AppState): Song[] {
  return state.songs.filter((s) => s.saved);
}

/** 글에 배경음악으로 붙일 수 있는 곡: 저장한 곡 + 방금 만든 결과 화면의 곡 */
export function pickableSongs(state: AppState): Song[] {
  const ids = state.outcome && 'songIds' in state.outcome ? state.outcome.songIds : [];
  return state.songs.filter((s) => s.saved || ids.includes(s.id));
}

/** 무엇으로 만든 노래인지: '감정: 슬픔·그리움' 또는 '유형: 예시 유형 A' */
export function sourceLabel(song: Song): string {
  if (song.source.kind === 'words') {
    return `감정: ${song.source.words.map((id) => getWord(id)?.label ?? id).join('·')}`;
  }
  const { testId, resultId } = song.source;
  const test = getTest(testId);
  const name = test && getTestResult(test, resultId)?.name;
  // 숲 개편(12/4) 전 테스트로 만든 노래는 유형을 더 찾을 수 없다
  return name ? `유형: ${name}` : '심리테스트로 만든 노래';
}

/**
 * 작곡할 때 붙은 이름: 고른 감정 단어(또는 테스트 유형)로 지은 이름이고, 한 번에 나온 두 번째 곡부터 ' #2'.
 * 내 노래에서 이름을 바꿔도 이 이름은 그대로다 (Music Top 10에는 이 이름으로 오른다)
 */
export function originalTitle(song: Song): string {
  const base = songRequestFor(song.source)?.title;
  if (!base) return song.title;
  // 샘플 곡 id는 '작업 id-곡 번호' (lib/music/sample.ts)
  const n = song.mode === 'sample' ? Number(/-(\d+)$/.exec(song.id)?.[1] ?? 1) : 1;
  return n > 1 ? `${base} #${n}` : base;
}

/** 내 노래의 하트: 곡 풀 노래와 실시간으로 만든 곡만. 처음 누르면 작곡 때 이름으로 Music Top 10에 올린다 */
export function ownSongRef(song: Song): SongRef | undefined {
  const known = knownSongAt(song.audioUrl);
  return known && { file: known.file, own: originalTitle(song) };
}

/** 글·편지에 붙은 노래의 하트: 올린 노래 id가 있고 곡 풀 노래나 실시간으로 만든 곡일 때만 */
export function sharedSongRef(id: string | null | undefined, url: string): SongRef | undefined {
  const known = knownSongAt(url);
  return id && known ? { id, file: known.file } : undefined;
}
