// @vitest-environment node
/**
 * 실제 Supabase(로컬 `supabase start`)에 붙여 보는 올린 노래·좋아요·Music Top 10 시험. 평소 `npm test`에서는 건너뛴다.
 * SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_KEY=<publishable key> npx vitest run lib/songLikes.integration
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createPost, deletePost, listPosts } from './community';
import { createFreePost, deleteFreePost, listFreePosts } from './freeBoard';
import { deleteLetter, readLetter, sendLetter } from './letters';
import { adoptGuestSongs, likeSong, listMyLikes, listMySharedSongs, renameSongMaker, shareSong, songRanking, unlikeSong } from './songLikes';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_KEY;

const newClient = () => createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

/** 카카오 회원 대신 이메일로 가입한 회원 (익명이 아닌 계정) */
async function member(): Promise<{ client: SupabaseClient; id: string }> {
  const client = newClient();
  const { data, error } = await client.auth.signUp({ email: `top10-${crypto.randomUUID()}@example.com`, password: 'password-1234' });
  if (error || !data.user) throw error ?? new Error('가입 실패');
  return { client, id: data.user.id };
}

/** 로그인하지 않은 사람이 보는 순위에서 이 노래 (로컬 DB에 앞선 시험의 노래가 남아 있어서 id로 찾는다) */
const rowOf = async (id: string) => (await songRanking(newClient())).find((row) => row.id === id);

describe.skipIf(!url || !key)('올린 노래와 Music Top 10 (Supabase 연결)', () => {
  // 건너뛸 때도 describe 본문은 실행되므로, 연결은 시험 직전에 만든다
  let alice: SupabaseClient;
  let bob: SupabaseClient;
  const aliceDevice = crypto.randomUUID();
  const bobDevice = crypto.randomUUID();
  beforeAll(() => {
    [alice, bob] = [newClient(), newClient()];
  });

  it('내 노래를 올리면 작곡 때 제목과 작곡가 이름으로 순위에 오르고, 같은 곡 파일을 다시 올리면 같은 노래다', async () => {
    const id = await shareSong(alice, 'sad-3', '우울의 노래', '앨리스', aliceDevice);
    expect(await shareSong(alice, 'sad-3', '우울과 외로움의 노래', '앨리스', aliceDevice)).toBe(id);
    await likeSong(bob, id);
    expect(await rowOf(id)).toMatchObject({ title: '우울과 외로움의 노래', maker: '앨리스', likes: 1, mine: false, song: expect.objectContaining({ file: 'sad-3' }) });
    expect((await listMySharedSongs(alice)).get('sad-3')).toBe(id);
    expect(await listMySharedSongs(newClient())).toEqual(new Map());
  });

  it('같은 곡 파일도 작곡가가 다르면 다른 노래로 세고, 하트가 많은 노래가 앞에 온다', async () => {
    const mine = await shareSong(alice, 'calm-5', '평온의 노래', '앨리스', aliceDevice);
    const theirs = await shareSong(bob, 'calm-5', '평온과 안도의 노래', '밥', bobDevice);
    expect(mine).not.toBe(theirs);
    await likeSong(alice, mine);
    await likeSong(bob, mine);
    await likeSong(alice, theirs);
    const ids = (await songRanking(newClient())).map((row) => row.id);
    expect(ids.indexOf(mine)).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf(mine)).toBeLessThan(ids.indexOf(theirs));
    // mine: 지금 계정이 올린 노래인지
    expect((await songRanking(alice)).find((row) => row.id === mine)?.mine).toBe(true);
    expect((await songRanking(bob)).find((row) => row.id === mine)?.mine).toBe(false);
  });

  it('게스트가 닉네임을 바꾸면 예전에 올린 노래의 작곡가 이름도 바뀐다', async () => {
    const id = await shareSong(alice, 'happy-1', '행복의 노래', '앨리스', aliceDevice);
    await likeSong(alice, id);
    await renameSongMaker(alice, '새 앨리스');
    expect((await rowOf(id))?.maker).toBe('새 앨리스');
    // 계정이 없으면 아무것도 하지 않는다 (익명 계정을 새로 만들지 않는다)
    const nobody = newClient();
    await renameSongMaker(nobody, '아무개');
    expect((await nobody.auth.getSession()).data.session).toBeNull();
  });

  it('회원의 작곡가 이름은 계정 닉네임(profiles)을 따른다', async () => {
    const m = await member();
    await m.client.from('profiles').upsert({ user_id: m.id, nickname: '회원이름' });
    const id = await shareSong(m.client, 'happy-2', '행복의 노래', '다른기기이름', crypto.randomUUID());
    await likeSong(m.client, id);
    expect((await rowOf(id))?.maker).toBe('회원이름');
    await m.client.from('profiles').update({ nickname: '바뀐이름' }).eq('user_id', m.id);
    expect((await rowOf(id))?.maker).toBe('바뀐이름');
  });

  it('하트는 한 계정이 한 노래에 한 번만 세고, 취소하면 빠지며, 남의 하트와 남이 올린 노래 목록은 보이지 않는다', async () => {
    const id = await shareSong(alice, 'happy-3', '행복의 노래 #2', '새 앨리스', aliceDevice);
    await likeSong(bob, id);
    await likeSong(bob, id);
    expect((await rowOf(id))?.likes).toBe(1);
    expect(await listMyLikes(bob)).toContain(id);
    expect(await listMyLikes(newClient())).toEqual(new Set());

    const aliceId = (await alice.auth.getSession()).data.session!.user.id;
    expect((await bob.from('shared_songs').select('id, user_id')).data?.every((row) => row.user_id !== aliceId)).toBe(true);
    expect((await newClient().from('shared_songs').select('id')).data ?? []).toEqual([]);
    expect((await newClient().from('song_makers').select('nickname')).data ?? []).toEqual([]);
    await alice.from('shared_song_likes').delete().eq('song_id', id);
    expect((await rowOf(id))?.likes).toBe(1);

    await unlikeSong(bob, id);
    expect(await rowOf(id)).toBeUndefined();
    expect(await listMyLikes(bob)).not.toContain(id);
  });

  it('곡 풀 모양이 아닌 곡 파일은 올리지 못한다', async () => {
    await expect(shareSong(alice, 'evil-1', '수상한 노래', '앨리스', aliceDevice)).rejects.toThrow('노래를 올리지 못했어요.');
  });

  it('게스트 때 올린 노래는 같은 기기에서 회원으로 로그인하면 회원 노래로 옮기고, 회원에게 이미 있는 곡 파일은 두고 간다', async () => {
    const device = crypto.randomUUID();
    const guest = newClient();
    const moved = await shareSong(guest, 'sad-5', '우울의 노래', '게스트', device);
    const left = await shareSong(guest, 'sad-6', '우울의 노래 #2', '게스트', device);
    await likeSong(guest, moved);
    // 로그아웃 뒤 같은 기기에서 다시 게스트가 되어 같은 곡을 올린 경우: 하나만 옮긴다
    const guestAgain = newClient();
    await shareSong(guestAgain, 'sad-5', '우울의 노래', '게스트', device);
    const m = await member();
    const memberSad6 = await shareSong(m.client, 'sad-6', '우울과 지침의 노래', '회원', crypto.randomUUID());

    expect(await adoptGuestSongs(guest, device)).toBe(0);
    expect(await adoptGuestSongs(m.client, device)).toBe(1);
    const owned = await listMySharedSongs(m.client);
    expect(owned.get('sad-5')).toBe(moved);
    expect(owned.get('sad-6')).toBe(memberSad6);
    expect((await listMySharedSongs(guest)).get('sad-6')).toBe(left);
    expect(await rowOf(moved)).toMatchObject({ likes: 1, maker: '회원' });
    expect((await songRanking(m.client)).find((row) => row.id === moved)?.mine).toBe(true);
    // 게스트 때 누른 하트도 회원의 하트가 되어, 다시 눌러도 같은 사람의 하트는 하나다
    expect(await listMyLikes(m.client)).toContain(moved);
    await likeSong(m.client, moved);
    expect((await rowOf(moved))?.likes).toBe(1);
    // 다시 불러도 더 옮길 것이 없다
    expect(await adoptGuestSongs(m.client, device)).toBe(0);
  });

  it('글·자유게시판 글·편지에 붙인 노래는 올린 노래 id로 이어져서, 읽는 사람이 그 노래에 하트를 누를 수 있다', async () => {
    const writer = newClient();
    const id = await shareSong(writer, 'calm-7', '평온의 노래', '글쓴이', crypto.randomUUID());
    const bgm = { title: '내가 바꾼 이름', url: '/samples/calm-7.mp3', songId: id };

    const post = await createPost(writer, { nickname: '글쓴이', topic: null, content: '노래 같이 들어요', bgm });
    expect((await listPosts(newClient())).find((p) => p.id === post.id)?.bgm).toEqual(bgm);
    const free = await createFreePost(writer, { nickname: '글쓴이', title: '노래', content: '같이 들어요', bgm });
    expect((await listFreePosts(newClient())).find((p) => p.id === free.id)?.bgm).toEqual(bgm);
    const letter = await sendLetter(writer, { to: '친구', from: '글쓴이', content: '들어 봐', song: bgm });
    expect((await readLetter(newClient(), letter.id))?.song).toEqual(bgm);

    await likeSong(bob, id);
    expect((await rowOf(id))?.title).toBe('평온의 노래');

    await deletePost(writer, post.id);
    await deleteFreePost(writer, free.id);
    await deleteLetter(writer, letter.id);
  });

  it('글·편지에는 글쓴이가 올린, 그 곡 파일의 노래 id만 남는다 (다른 노래로 하트를 돌리지 못한다)', async () => {
    const writer = newClient();
    const other = newClient();
    const mine = await shareSong(writer, 'calm-8', '평온의 노래', '글쓴이', crypto.randomUUID());
    const mySad = await shareSong(writer, 'sad-8', '우울의 노래', '글쓴이', crypto.randomUUID());
    const theirs = await shareSong(other, 'calm-8', '평온과 안도의 노래', '다른 사람', crypto.randomUUID());
    const url = '/samples/calm-8.mp3';

    const kept = await createPost(writer, { nickname: '글쓴이', topic: null, content: '내 노래', bgm: { title: '평온', url, songId: mine } });
    const someoneElses = await createPost(writer, { nickname: '글쓴이', topic: null, content: '남의 노래', bgm: { title: '평온', url, songId: theirs } });
    const otherFile = await createFreePost(writer, { nickname: '글쓴이', title: '다른 곡', content: '곡 파일이 다른 노래', bgm: { title: '평온', url, songId: mySad } });
    const letter = await sendLetter(writer, { to: '친구', from: '글쓴이', content: '들어 봐', song: { title: '평온', url, songId: theirs } });
    expect(kept.bgm?.songId).toBe(mine);
    expect(someoneElses.bgm?.songId).toBeNull();
    expect(otherFile.bgm?.songId).toBeNull();
    expect(letter.song?.songId).toBeNull();

    await deletePost(writer, kept.id);
    await deletePost(writer, someoneElses.id);
    await deleteFreePost(writer, otherFile.id);
    await deleteLetter(writer, letter.id);
  });
});
