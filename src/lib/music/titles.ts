import { SONG_TITLE_IDEAS, SONG_TITLE_WORD_IDEAS } from '@/data/songTitles';
import { getWord } from '@/data/words';
import { songRequestFor } from './prompt';
import type { SongSource } from './types';

/** 이 노래에 추천할 수 있는 이름 전부: 감정 갈래의 이름 + (감정 단어로 만들었으면) 처음 고른 단어로 지은 이름 */
export function songTitleIdeas(source: SongSource): string[] {
  const family = songRequestFor(source)?.family ?? 'calm';
  const word = source.kind === 'words' ? getWord(source.words[0] ?? '')?.label : undefined;
  return [...(word ? SONG_TITLE_WORD_IDEAS.map((idea) => idea(word)) : []), ...SONG_TITLE_IDEAS[family]];
}

/**
 * 노래 이름 추천: avoid(지금 이름, 이미 추천한 이름)에 없는 이름 하나를 무작위로.
 * 다 추천했으면 지금 이름(avoid[0])만 빼고 다시 고른다
 */
export function recommendSongTitle(source: SongSource, avoid: readonly string[], random: () => number = Math.random): string {
  const ideas = songTitleIdeas(source);
  const fresh = ideas.filter((title) => !avoid.includes(title));
  const pool = fresh.length > 0 ? fresh : ideas.filter((title) => title !== avoid[0]);
  return pool[Math.floor(random() * pool.length)];
}
