/**
 * 곡 풀 다시 채우기: 스타일 카드(data/styles.ts)마다 Suno에 한 번씩 작곡을 맡겨, 나온 곡(카드마다 2곡)을
 * public/samples에 넣고 data/styledSamples.ts에 적는다. 이미 곡이 있는 카드는 건너뛰어서, 멈췄다가 다시 실행하면 이어서 한다.
 * 크레딧이 든다: 카드 한 장에 12크레딧쯤, 56장 전부면 670크레딧쯤.
 *
 * 실행: npm run samples:pool          남은 카드 전부
 *       npm run samples:pool -- 1     남은 카드 중 1장만 (크레딧과 걸리는 시간을 먼저 재 볼 때)
 * 준비: .env.local의 SUNO_API_KEY (sunoapi.org에서 발급), ffmpeg
 * 끝나면: 새 곡을 들어 본다 (목소리가 들어갔거나 감정과 안 맞는 곡은 data/styledSamples.ts의 줄과 파일을 같이 지운다).
 *        `npm test`가 목록과 파일이 맞는지 본다
 */
import { writeFile } from 'node:fs/promises';
import { SAMPLE_SONGS } from '@/data/samples';
import { STYLED_SONGS } from '@/data/styledSamples';
import { getSunoCredits, SunoError } from '@/lib/music/suno';
import { cardsToMake, checkFfmpeg, makeCard, renderStyledSongs, saveMp3, type PoolDeps } from './pool';

/** 이 응답이 오면 다음 카드도 똑같이 막힌다: 키가 틀렸거나 만료됨(401), 크레딧 없음(429) */
const STOP_CODES = [401, 429];

async function main() {
  const apiKey = process.env.SUNO_API_KEY;
  if (!apiKey) throw new Error('.env.local에 SUNO_API_KEY를 넣어 주세요.');
  const limit = process.argv[2] === undefined ? Infinity : Number(process.argv[2]);
  if (!(limit >= 1)) throw new Error('몇 장을 만들지는 1 이상의 숫자로 적어 주세요. 예: npm run samples:pool -- 1');

  const songs = [...STYLED_SONGS];
  const todo = cardsToMake(songs).slice(0, limit);
  if (todo.length === 0) {
    console.log('모든 카드에 곡이 있어요. 만들 것이 없어요.');
    return;
  }
  await checkFfmpeg();
  const before = await getSunoCredits(apiKey);
  console.log(`남은 크레딧 ${before}. 카드 ${todo.length}장을 만들어요 (한 장에 12크레딧쯤).`);

  const deps: PoolDeps = {
    apiKey,
    fetchImpl: fetch,
    now: Date.now,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    save: (file, audio) => saveMp3('public/samples', file, audio),
    log: console.log,
  };
  const failed: string[] = [];
  for (const [i, target] of todo.entries()) {
    console.log(`[${i + 1}/${todo.length}] ${target.card.label} (${target.card.id})`);
    try {
      const made = await makeCard(
        target,
        [...SAMPLE_SONGS, ...songs].map((song) => song.file),
        deps,
      );
      songs.push(...made);
      // 카드 한 장이 끝날 때마다 적는다: 중간에 멈춰도 만든 곡은 목록에 남는다
      await writeFile('data/styledSamples.ts', renderStyledSongs(songs));
      console.log(`  넣었어요: ${made.map((song) => `public/samples/${song.file}.mp3`).join(', ')}`);
    } catch (error) {
      if (error instanceof SunoError && STOP_CODES.includes(error.code)) throw error;
      console.error(`  실패: ${error instanceof Error ? error.message : String(error)}`);
      failed.push(target.card.label);
    }
  }

  const after = await getSunoCredits(apiKey).catch(() => null);
  console.log(`끝. 곡 풀의 스타일 카드 곡은 이제 ${songs.length}곡이에요.${after === null ? '' : ` 쓴 크레딧 ${before - after}, 남은 크레딧 ${after}.`}`);
  if (failed.length > 0) {
    console.error(`만들지 못한 카드 ${failed.length}장: ${failed.join(', ')}. 다시 실행하면 이 카드들만 다시 해요.`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof SunoError && error.detail ? `${error.message} (${error.detail})` : error instanceof Error ? error.message : error);
  process.exit(1);
});
