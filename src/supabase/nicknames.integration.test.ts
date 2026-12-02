// @vitest-environment node
/**
 * 20261201235900_nicknames.sql 닉네임 명단(겹치는 이름 막기) 시험. 평소 `npm test`에서는 건너뛴다.
 * 로컬 `supabase start` 뒤:
 * SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_KEY=<publishable key> npx vitest run supabase/nicknames
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_KEY;

const newClient = () => createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

/** 카카오 회원 대신 이메일로 가입한 회원 (익명이 아닌 계정) */
async function member(): Promise<{ client: SupabaseClient; id: string }> {
  const client = newClient();
  const { data, error } = await client.auth.signUp({ email: `nick-${crypto.randomUUID()}@example.com`, password: 'password-1234' });
  if (error || !data.user) throw error ?? new Error('가입 실패');
  return { client, id: data.user.id };
}

async function anonymous(): Promise<{ client: SupabaseClient; id: string }> {
  const client = newClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw error ?? new Error('익명 로그인 실패');
  return { client, id: data.user.id };
}

/** 시험마다 처음 쓰는 이름 (로컬 DB에 앞선 시험의 이름이 남아 있어서) */
const freshName = () => `닉${crypto.randomUUID().slice(0, 8)}`;
const device = () => crypto.randomUUID();

async function claim(client: SupabaseClient, name: string, deviceKey: string) {
  const { data, error } = await client.rpc('claim_nickname', { p_name: name, p_device_key: deviceKey });
  if (error) throw error;
  return data as boolean;
}

async function taken(client: SupabaseClient, names: string[], deviceKey: string) {
  const { data, error } = await client.rpc('taken_nicknames', { p_names: names, p_device_key: deviceKey });
  if (error) throw error;
  return data as string[];
}

describe.skipIf(!url || !key)('닉네임 명단', () => {
  it('게스트: 아무도 안 쓰는 이름은 맡고, 다른 기기는 같은 이름을 맡지 못하며, 같은 기기는 다시 맡을 수 있다', async () => {
    const name = freshName();
    const [mine, other] = [device(), device()];

    expect(await claim(newClient(), name, mine)).toBe(true);
    expect(await claim(newClient(), name, other)).toBe(false);
    expect(await claim(newClient(), name, mine)).toBe(true);
  });

  it('대소문자와 앞뒤 공백만 다른 이름은 같은 이름이다', async () => {
    const tail = crypto.randomUUID().slice(0, 8);
    expect(await claim(newClient(), `Mo${tail}`, device())).toBe(true);
    expect(await claim(newClient(), `  mO${tail} `, device())).toBe(false);
  });

  it('이름을 바꿔도 전에 맡은 이름은 내 것으로 남는다 (이미 올린 글에 그 이름이 있어서)', async () => {
    const [first, second] = [freshName(), freshName()];
    const mine = device();

    expect(await claim(newClient(), first, mine)).toBe(true);
    expect(await claim(newClient(), second, mine)).toBe(true);
    expect(await claim(newClient(), first, device())).toBe(false);
    expect(await claim(newClient(), first, mine)).toBe(true);
  });

  it('게스트로 맡은 이름은 그 기기에서 로그인한 회원에게 넘어가고, 그 뒤로는 그 기기의 게스트도 쓰지 못한다', async () => {
    const name = freshName();
    const shared = device();
    const alice = await member();

    expect(await claim(newClient(), name, shared)).toBe(true);
    expect(await claim(alice.client, name, shared)).toBe(true);
    expect(await claim(newClient(), name, shared)).toBe(false);
  });

  it('회원은 다른 기기에서도 내 이름을 다시 맡고, 다른 회원은 맡지 못한다', async () => {
    const name = freshName();
    const [alice, bob] = await Promise.all([member(), member()]);

    expect(await claim(alice.client, name, device())).toBe(true);
    expect(await claim(alice.client, name, device())).toBe(true);
    expect(await claim(bob.client, name, device())).toBe(false);
  });

  it('다른 기기의 게스트가 맡은 이름은 회원이라도 맡지 못한다', async () => {
    const name = freshName();
    const alice = await member();

    expect(await claim(newClient(), name, device())).toBe(true);
    expect(await claim(alice.client, name, device())).toBe(false);
  });

  it('맡은 이름 확인: 다른 사람이 맡은 이름만 돌려준다 (내 이름, 아무도 안 쓰는 이름은 빼고)', async () => {
    const [mine, others, free] = [freshName(), freshName(), freshName()];
    const myDevice = device();
    await claim(newClient(), mine, myDevice);
    await claim(newClient(), others, device());

    expect(await taken(newClient(), [mine, others, free], myDevice)).toEqual([others]);
    expect(await taken(newClient(), [` ${others.toUpperCase()} `], myDevice)).toEqual([` ${others.toUpperCase()} `]);
  });

  it('1~12자가 아닌 이름은 맡지 못한다', async () => {
    await expect(claim(newClient(), '   ', device())).rejects.toBeTruthy();
    await expect(claim(newClient(), '열세글자가넘는아주긴닉네임', device())).rejects.toBeTruthy();
  });

  it('명단 표는 직접 읽거나 고치지 못한다 (함수로만)', async () => {
    const alice = await member();
    const read = await alice.client.from('nicknames').select('name');
    expect(read.error !== null || read.data?.length === 0).toBe(true);
    expect((await alice.client.from('nicknames').insert({ name: freshName(), user_id: alice.id })).error).not.toBeNull();
  });

  it('익명 계정(글쓰기용)이 있는 게스트도 기기 열쇠로 맡는다: 익명 계정이 바뀌어도 이 기기에서는 내 이름이다', async () => {
    const name = freshName();
    const myDevice = device();
    const [before, after] = [await anonymous(), await anonymous()];

    expect(await claim(before.client, name, myDevice)).toBe(true);
    expect(await claim(after.client, name, myDevice)).toBe(true);
    expect(await claim(newClient(), name, device())).toBe(false);
  });
});
