import type { MoodId } from '@/data/moods';
import { SAMPLE_SONGS } from '@/data/samples';
import { STYLED_SONGS } from '@/data/styledSamples';
import { STYLE_CARDS } from '@/data/styles';
import { getWord, type EmotionWord } from '@/data/words';
import { liveSongAt, liveSongOf } from './live';
import { wordsTitle } from './prompt';
import { dominantMood, SAMPLE_URL, WORD_POOLS } from './sample';

/**
 * 곡 풀(public/samples)의 곡 하나. 같은 곡을 사람마다 다른 이름으로 저장하므로,
 * 순위처럼 여러 사람이 같이 보는 곳에서는 만든 감정 단어로 지은 이 이름을 쓴다 (예: '우울의 노래 2').
 * 스타일 카드로 만든 곡은 카드 이름으로 부른다 (예: '느린 재즈 발라드 1')
 */
export type PoolSong = { file: string; url: string; title: string; mood: MoodId };

const POOL = new Map<string, PoolSong>();
const counts = new Map<string, number>();

/** name: 같은 이름의 곡끼리 번호를 매긴다 */
function add(file: string, name: string, mood: MoodId) {
  const n = (counts.get(name) ?? 0) + 1;
  counts.set(name, n);
  POOL.set(file, { file, url: `/samples/${file}.mp3`, title: `${name} ${n}`, mood });
}

const addWords = (file: string, words: EmotionWord[]) => add(file, wordsTitle(words.map((w) => w.label)), dominantMood(words.map((w) => w.mood)));
const known = (ids: string[]) => ids.map(getWord).filter((w): w is EmotionWord => w !== undefined);

for (const song of SAMPLE_SONGS) addWords(song.file, known([song.word]));
for (const song of STYLED_SONGS) add(song.file, STYLE_CARDS[song.mood].find((card) => card.id === song.card)?.label ?? song.card, song.mood);
for (const pool of WORD_POOLS) for (const file of pool.files) addWords(file, known(pool.words));

/** 파일 이름(예: sad-3)으로 찾기. 곡 풀에 없으면 undefined */
export function poolSong(file: string): PoolSong | undefined {
  return POOL.get(file);
}

/** 곡 주소(/samples/sad-3.mp3)로 찾기. 곡 풀 밖의 주소면 undefined */
export function poolSongAt(url: string): PoolSong | undefined {
  const file = SAMPLE_URL.exec(url)?.[1];
  return file ? POOL.get(file) : undefined;
}

/**
 * 좋아요·순위·글·편지에서 가리킬 수 있는 곡: 곡 풀 노래이거나, 실시간으로 만들어 저장소에 옮겨 둔 곡 (lib/music/live.ts).
 * file이 서버(shared_songs.file, letters.song)에 남는 값이다: 곡 풀은 'sad-3', 실시간 곡은 'live-sad-{곡 id}'
 */
export type KnownSong = { file: string; url: string; mood: MoodId };

/** 서버에 남은 값(file)으로 찾기. 모르는 곡이면 undefined */
export function knownSong(file: string): KnownSong | undefined {
  return POOL.get(file) ?? liveSongOf(file);
}

/** 곡 주소로 찾기. 곡 풀도 저장소의 실시간 곡도 아니면 undefined */
export function knownSongAt(url: string): KnownSong | undefined {
  return poolSongAt(url) ?? liveSongAt(url);
}

/**
 * 우리 노래 주소인지: 곡 풀 노래이거나, 이 서비스 저장소(songs 버킷, lib/music/persist.ts)에 옮겨 둔 노래.
 * 글의 배경음악 주소는 누구나 Supabase API로 아무 주소나 넣을 수 있어서, 다른 사이트 주소는 재생하지 않는다
 */
export function isOurSongUrl(url: string): boolean {
  if (poolSongAt(url)) return true;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  return !!base && url.startsWith(`${base}/storage/v1/object/public/songs/`);
}
