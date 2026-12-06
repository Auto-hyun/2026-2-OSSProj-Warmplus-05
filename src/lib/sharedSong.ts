import { getTest, getTestResult, type PsychTest, type TestResult } from '@/data/tests';
import { liveSongOf } from '@/lib/music/live';
import { knownSongAt } from '@/lib/music/pool';
import type { Song } from '@/lib/storage/types';

/**
 * 테스트 결과로 만든 노래를 링크로 보내기 (/song?t=테스트&r=결과&a=곡&n=제목).
 * 받은 사람은 결과 카드를 보고 노래를 들은 뒤 같은 테스트를 해 볼 수 있다 (components/song/SharedSongScreen).
 * 곡은 누구나 들을 수 있는 것만 싣는다: 곡 풀(/samples/*.mp3)과 실시간으로 만들어 저장소에 옮겨 둔 곡 (곡 이름 live-…)
 */
const TITLE_MAX = 40;

/** 이 노래를 공유할 수 있는지: 테스트 결과로 만든 곡 풀 노래나 실시간으로 만든 곡 */
export function canShareSong(song: Song): boolean {
  return song.source.kind === 'test' && knownSongAt(song.audioUrl) !== undefined;
}

export function sharedSongUrl(origin: string, song: Song): string | null {
  const file = knownSongAt(song.audioUrl)?.file;
  if (song.source.kind !== 'test' || !file) return null;
  const params = new URLSearchParams({ t: song.source.testId, r: song.source.resultId, a: file, n: song.title.slice(0, TITLE_MAX) });
  return `${origin}/song?${params}`;
}

export type SharedSong = { test: PsychTest; result: TestResult; audioUrl: string; title: string };

/** 주소에서 읽는다. 테스트·결과·곡 이름이 맞지 않으면 null */
export function readSharedSong(params: URLSearchParams): SharedSong | null {
  const test = getTest(params.get('t') ?? '');
  const result = test && getTestResult(test, params.get('r') ?? '');
  const file = params.get('a') ?? '';
  if (!test || !result || !/^[\w-]+$/.test(file)) return null;
  // live-…는 실시간으로 만든 곡의 이름이다 (저장소 주소로 듣는다). 그 밖에는 곡 풀 파일 이름
  const audioUrl = file.startsWith('live-') ? liveSongOf(file)?.url : `/samples/${file}.mp3`;
  if (!audioUrl) return null;
  const title = (params.get('n') ?? '').trim().slice(0, TITLE_MAX) || `${result.name}의 노래`;
  return { test, result, audioUrl, title };
}
