// @vitest-environment node
/**
 * 실제 Supabase(로컬 `supabase start`)에 붙여 보는 온기 우체국 편지 시험. 평소 `npm test`에서는 건너뛴다.
 * SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_KEY=<publishable key> npx vitest run lib/letters.integration
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { deleteLetter, listMyLetters, readLetter, sendLetter } from './letters';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_KEY;

const newClient = () => createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

describe.skipIf(!url || !key)('온기 우체국 편지 (Supabase 연결)', () => {
  // 건너뛸 때도 describe 본문은 실행되므로, 연결은 시험 직전에 만든다
  let writer: SupabaseClient;
  let other: SupabaseClient;
  let guest: SupabaseClient;
  beforeAll(() => {
    [writer, other, guest] = [newClient(), newClient(), newClient()];
  });

  it('익명 계정으로 보낸 편지를 링크를 가진 사람은 로그인 없이 읽는다', async () => {
    const sent = await sendLetter(writer, {
      to: ' 민지 ',
      from: ' 동현 ',
      content: ' 요즘 이 노래를 자주 들어\n같이 듣자 ',
      song: { title: '비 오는 밤', url: '/samples/sad-3.mp3', songId: null },
    });
    expect(sent).toMatchObject({ to: '민지', from: '동현', content: '요즘 이 노래를 자주 들어\n같이 듣자', song: { title: '비 오는 밤', url: '/samples/sad-3.mp3' } });

    expect(await readLetter(guest, sent.id)).toMatchObject({ id: sent.id, to: '민지', mine: false });
    expect(await readLetter(writer, sent.id)).toMatchObject({ id: sent.id, mine: true });
  });

  it('편지 목록은 보낸 사람만 본다', async () => {
    await sendLetter(other, { to: '수아', from: '현준', content: '안녕', song: null });
    const mine = await listMyLetters(writer);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((letter) => letter.from === '동현')).toBe(true);
    expect(await listMyLetters(guest)).toEqual([]);

    const { data, error } = await guest.from('letters').select('id');
    expect(error !== null || data?.length === 0).toBe(true);
  });

  it('남의 편지는 지울 수 없고, 지운 편지는 링크로도 읽을 수 없다', async () => {
    const [letter] = await listMyLetters(writer);
    await expect(deleteLetter(other, letter.id)).rejects.toThrow('편지를 지우지 못했어요.');
    expect(await readLetter(guest, letter.id)).not.toBeNull();

    await deleteLetter(writer, letter.id);
    expect(await readLetter(guest, letter.id)).toBeNull();
  });

  it('곡 풀 밖의 노래나 이름 없는 노래는 받지 않는다', async () => {
    await sendLetter(writer, { to: '민지', from: '동현', content: '시험', song: null });
    const base = { to_name: '민지', from_name: '동현', content: '시험' };
    expect((await writer.from('letters').insert({ ...base, song: 'evil-1', song_title: '곡' })).error).not.toBeNull();
    expect((await writer.from('letters').insert({ ...base, song: 'sad-3', song_title: null })).error).not.toBeNull();
  });

  it('없는 편지 id면 null', async () => {
    expect(await readLetter(guest, crypto.randomUUID())).toBeNull();
  });
});
