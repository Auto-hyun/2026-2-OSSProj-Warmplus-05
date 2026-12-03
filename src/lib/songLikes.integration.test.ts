// @vitest-environment node
/**
 * 실제 Supabase(로컬 `supabase start`)에 붙여 보는 좋아요·Music Top 10 시험. 평소 `npm test`에서는 건너뛴다.
 * SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_KEY=<publishable key> npx vitest run lib/songLikes.integration
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { likeSong, listMyLikes, songRanking, unlikeSong } from './songLikes';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_KEY;

const newClient = () => createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

/** 로그인하지 않은 사람이 보는 곡별 좋아요 수 (로컬 DB에 남은 예전 시험 기록과 상관없이 늘고 준 만큼만 본다) */
async function likesOf(song: string): Promise<number> {
  const { data, error } = await newClient().rpc('song_ranking', { max_count: 50 });
  if (error) throw error;
  return (data as { song: string; likes: number }[]).find((row) => row.song === song)?.likes ?? 0;
}

const userIdOf = async (client: SupabaseClient) => (await client.auth.getSession()).data.session!.user.id;

describe.skipIf(!url || !key)('좋아요와 Music Top 10 (Supabase 연결)', () => {
  // 건너뛸 때도 describe 본문은 실행되므로, 연결은 시험 직전에 만든다
  let alice: SupabaseClient;
  let bob: SupabaseClient;
  beforeAll(() => {
    [alice, bob] = [newClient(), newClient()];
  });

  it('로그인 없이(익명 계정으로) 누르고, 한 계정은 한 곡에 한 번만 센다', async () => {
    const before = await likesOf('sad-3');
    await likeSong(alice, 'sad-3');
    await likeSong(alice, 'sad-3');
    await likeSong(bob, 'sad-3');
    expect(await likesOf('sad-3')).toBe(before + 2);
    expect(await listMyLikes(alice)).toContain('sad-3');
    expect(await listMyLikes(newClient())).toEqual(new Set());
  });

  it('순위는 로그인하지 않은 사람도 보고, 좋아요가 많은 곡이 앞에 온다', async () => {
    await likeSong(alice, 'calm-5');
    await likeSong(bob, 'calm-5');
    await likeSong(alice, 'calm-6');
    const ranking = (await songRanking(newClient())).map((r) => r.song.file);
    if (ranking.includes('calm-6')) expect(ranking.indexOf('calm-5')).toBeLessThan(ranking.indexOf('calm-6'));
    expect(await likesOf('calm-5')).toBeGreaterThan(await likesOf('calm-6'));
  });

  it('다른 사람이 누구에게 좋아요를 눌렀는지 볼 수 없고, 남의 좋아요는 지우지 못한다', async () => {
    const aliceId = await userIdOf(alice);
    const seen = await bob.from('song_likes').select('song, user_id');
    expect(seen.data?.every((row) => row.user_id !== aliceId)).toBe(true);
    expect((await newClient().from('song_likes').select('song')).data ?? []).toEqual([]);

    const before = await likesOf('sad-3');
    await bob.from('song_likes').delete().eq('song', 'sad-3').eq('user_id', aliceId);
    expect(await likesOf('sad-3')).toBe(before);
  });

  it('곡 풀 모양이 아닌 곡 이름은 받지 않는다', async () => {
    await expect(likeSong(alice, 'evil-1')).rejects.toThrow('좋아요를 누르지 못했어요.');
  });

  it('좋아요를 취소하면 개수에서 빠진다', async () => {
    const before = await likesOf('sad-3');
    await unlikeSong(alice, 'sad-3');
    expect(await likesOf('sad-3')).toBe(before - 1);
    expect(await listMyLikes(alice)).not.toContain('sad-3');
  });
});
