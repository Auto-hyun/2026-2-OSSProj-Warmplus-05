import type { MoodId } from '@/data/moods';
import { SAMPLE_SONGS } from '@/data/samples';
import { getWord, type EmotionWord } from '@/data/words';
import { wordsTitle } from './prompt';
import { dominantMood, SAMPLE_URL, WORD_POOLS } from './sample';

/**
 * 곡 풀(public/samples)의 곡 하나. 같은 곡을 사람마다 다른 이름으로 저장하므로,
 * 순위처럼 여러 사람이 같이 보는 곳에서는 만든 감정 단어로 지은 이 이름을 쓴다 (예: '우울의 노래 2')
 */
export type PoolSong = { file: string; url: string; title: string; mood: MoodId };

const POOL = new Map<string, PoolSong>();
const counts = new Map<string, number>();

function add(file: string, words: EmotionWord[]) {
  const name = wordsTitle(words.map((w) => w.label));
  const n = (counts.get(name) ?? 0) + 1;
  counts.set(name, n);
  POOL.set(file, { file, url: `/samples/${file}.mp3`, title: `${name} ${n}`, mood: dominantMood(words.map((w) => w.mood)) });
}

const known = (ids: string[]) => ids.map(getWord).filter((w): w is EmotionWord => w !== undefined);

for (const song of SAMPLE_SONGS) add(song.file, known([song.word]));
for (const pool of WORD_POOLS) for (const file of pool.files) add(file, known(pool.words));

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
 * 우리 노래 주소인지: 곡 풀 노래이거나, 이 서비스 저장소(songs 버킷, lib/music/persist.ts)에 옮겨 둔 노래.
 * 글의 배경음악 주소는 누구나 Supabase API로 아무 주소나 넣을 수 있어서, 다른 사이트 주소는 재생하지 않는다
 */
export function isOurSongUrl(url: string): boolean {
  if (poolSongAt(url)) return true;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  return !!base && url.startsWith(`${base}/storage/v1/object/public/songs/`);
}
