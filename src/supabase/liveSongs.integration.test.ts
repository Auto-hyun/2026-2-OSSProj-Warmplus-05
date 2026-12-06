// @vitest-environment node
/**
 * 20261206230000_live_songs.sql 시험: 실시간으로 만든 곡을 올리고(좋아요·순위), 편지와 글에 붙인다. 평소 `npm test`에서는 건너뛴다.
 * 로컬 `supabase start` 뒤:
 * SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_KEY=<publishable key> SUPABASE_TEST_SECRET=<secret key> npx vitest run supabase/liveSongs
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createPost } from '@/lib/community';
import { readLetter, sendLetter } from '@/lib/letters';
import { liveSongKey } from '@/lib/music/live';
import { songBucket, storeSong } from '@/lib/music/persist';
import { likeSong, shareSong, songRanking } from '@/lib/songLikes';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_KEY;
const secret = process.env.SUPABASE_TEST_SECRET;

const newClient = () => createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

describe.skipIf(!url || !key || !secret)('실시간으로 만든 곡: 올리기 · 좋아요 · 편지 · 글 (Supabase 연결)', () => {
  // 건너뛸 때도 describe 본문은 실행되므로, 연결은 시험 직전에 만든다
  let alice: SupabaseClient;
  let bob: SupabaseClient;
  /** 서버가 저장소에 옮겨 둔 실시간 곡 하나 (슬픔) */
  let song: { file: string; url: string };
  let sharedId: string;

  beforeAll(async () => {
    [alice, bob] = [newClient(), newClient()];
    // 서버(작곡 API)가 하는 일: Suno 곡 파일을 받아 songs 버킷에 {곡 이름}.mp3로 옮긴다
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', url!);
    vi.stubEnv('SUPABASE_SECRET_KEY', secret!);
    const trackId = crypto.randomUUID();
    const file = liveSongKey('sad', trackId);
    const sunoFile = async () => new Response(new Uint8Array([73, 68, 51, 4, 0, 0, 0, 0, 0, 0]), { headers: { 'Content-Type': 'audio/mpeg' } });
    const stored = await storeSong({ id: trackId, audioUrl: 'https://cdn.suno.example/a.mp3', duration: 120, temporary: true }, file, songBucket(), sunoFile);
    if (!('track' in stored)) throw new Error(`저장소에 올리지 못함: ${stored.error}`);
    song = { file, url: stored.track.audioUrl };
  });
  afterAll(() => vi.unstubAllEnvs());

  it('저장소에 옮긴 곡은 누구나 들을 수 있는 주소가 된다', async () => {
    expect(song.url).toBe(`${url}/storage/v1/object/public/songs/${song.file}.mp3`);
    expect((await fetch(song.url)).status).toBe(200);
  });

  it('실시간 곡을 올리고 좋아요를 받으면 순위에 저장소 주소와 곡 이름의 감정으로 나온다', async () => {
    sharedId = await shareSong(alice, song.file, '슬픔의 노래', '앨리스', crypto.randomUUID());
    await likeSong(bob, sharedId);

    const row = (await songRanking(newClient())).find((r) => r.id === sharedId);
    expect(row).toEqual({ id: sharedId, song: { file: song.file, url: song.url, mood: 'sad' }, title: '슬픔의 노래', maker: '앨리스', likes: 1, mine: false });
  });

  it('저장소에 없는 실시간 곡 이름으로는 올릴 수 없다 (없는 곡을 순위에 올리지 못하게)', async () => {
    const missing = liveSongKey('sad', crypto.randomUUID());
    await expect(shareSong(alice, missing, '없는 노래', '앨리스', crypto.randomUUID())).rejects.toThrow('노래를 올리지 못했어요.');
  });

  it('실시간 곡을 편지에 담아 보내면 받은 사람은 저장소 주소로 듣고, 그 노래에 하트를 누를 수 있다', async () => {
    const sent = await sendLetter(alice, { to: '밥', from: '앨리스', content: '내가 만든 노래야', song: { title: '비 갠 오후', url: song.url, songId: sharedId } });

    expect((await readLetter(bob, sent.id))?.song).toEqual({ title: '비 갠 오후', url: song.url, songId: sharedId });
  });

  it('글 배경음악으로 붙인 실시간 곡에도 올린 노래 id가 남는다', async () => {
    const post = await createPost(alice, { nickname: '앨리스', topic: '오늘 기분은?', content: '노래 만들었어요', bgm: { title: '비 갠 오후', url: song.url, songId: sharedId } });

    expect(post.bgm).toEqual({ title: '비 갠 오후', url: song.url, songId: sharedId });
  });

  it('내가 올리지 않은 곡의 id를 붙인 글은 노래 id 없이 저장된다', async () => {
    const post = await createPost(bob, { nickname: '밥', topic: '오늘 기분은?', content: '남의 노래', bgm: { title: '비 갠 오후', url: song.url, songId: sharedId } });

    expect(post.bgm).toEqual({ title: '비 갠 오후', url: song.url, songId: null });
  });
});
