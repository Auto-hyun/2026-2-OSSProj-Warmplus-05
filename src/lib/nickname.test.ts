import type { SupabaseClient } from '@supabase/supabase-js';
import { NICKNAME_ADJECTIVES, NICKNAME_NOUNS } from '@/data/nicknames';
import { getBrowserStore } from '@/lib/storage/useApp';
import { ANSWER_MS, claimNickname, NICKNAME_KEY, recommendNicknames, saveNickname, takenNicknames } from './nickname';

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;

/** rpc만 쓰는 가짜 Supabase. 서버 함수가 돌려줄 값을 정한다 */
function fakeSupabase(rpc: Rpc) {
  const spy = vi.fn(rpc);
  return { client: { rpc: spy } as unknown as SupabaseClient, rpc: spy };
}

const answers = (data: unknown) => fakeSupabase(async () => ({ data, error: null }));
const fails = () => fakeSupabase(async () => ({ data: null, error: { message: 'network' } }));

const store = getBrowserStore();

beforeEach(() => {
  localStorage.clear();
  store.clearRecords();
});

describe('claimNickname: 이름을 내 이름으로 맡기', () => {
  it('서버가 맡겨 주면 ok, 다른 사람의 이름이면 taken', async () => {
    expect(await claimNickname(answers(true).client, '동글이')).toBe('ok');
    expect(await claimNickname(answers(false).client, '동글이')).toBe('taken');
  });

  it('앞뒤 공백을 지운 이름과 이 기기의 열쇠로 맡는다', async () => {
    const { client, rpc } = answers(true);
    await claimNickname(client, '  동글이 ');

    expect(rpc).toHaveBeenCalledWith('claim_nickname', { p_name: '동글이', p_device_key: localStorage.getItem(NICKNAME_KEY) });
    expect(localStorage.getItem(NICKNAME_KEY)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('겉보기에 같은 이름은 같은 이름으로 맡는다 (풀어 쓴 한글, 폭 없는 공백)', async () => {
    const { client, rpc } = answers(true);
    await claimNickname(client, '오목이'.normalize('NFD'));
    await claimNickname(client, '오목이​');
    expect(rpc.mock.calls.map(([, args]) => args.p_name)).toEqual(['오목이', '오목이']);
  });

  it('기기 열쇠는 한 번 만들어 두고 계속 같은 것을 쓴다', async () => {
    const { client, rpc } = answers(true);
    await claimNickname(client, '동글이');
    await claimNickname(client, '몽글이');

    const keys = rpc.mock.calls.map(([, args]) => args.p_device_key);
    expect(keys[0]).toBe(keys[1]);
  });

  it('서버 오류나 네트워크 문제로 확인하지 못하면 unknown', async () => {
    expect(await claimNickname(fails().client, '동글이')).toBe('unknown');
    const broken = fakeSupabase(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await claimNickname(broken.client, '동글이')).toBe('unknown');
  });

  it('약한 네트워크에서 답이 오지 않으면 오래 기다리지 않고 unknown (첫 화면·글쓰기가 멈춰 있지 않게)', async () => {
    vi.useFakeTimers();
    try {
      const silent = fakeSupabase(() => new Promise(() => {}));
      const result = claimNickname(silent.client, '동글이');
      await vi.advanceTimersByTimeAsync(ANSWER_MS);
      expect(await result).toBe('unknown');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('takenNicknames: 다른 사람이 맡은 이름 고르기', () => {
  it('서버가 돌려준 이름만 고른다', async () => {
    const { client, rpc } = answers(['몽글이']);
    expect(await takenNicknames(client, ['동글이', '몽글이'])).toEqual(new Set(['몽글이']));
    expect(rpc).toHaveBeenCalledWith('taken_nicknames', { p_names: ['동글이', '몽글이'], p_device_key: localStorage.getItem(NICKNAME_KEY) });
  });

  it('확인하지 못하면 아무것도 고르지 않는다', async () => {
    expect(await takenNicknames(fails().client, ['동글이'])).toEqual(new Set());
  });
});

describe('recommendNicknames: 추천 닉네임', () => {
  it('서로 다른 이름을 원하는 수만큼 만든다', () => {
    for (const seed of [1, 2, 3, 42, 2026]) {
      const names = recommendNicknames(9, seed);
      expect(names).toHaveLength(9);
      expect(new Set(names).size).toBe(9);
    }
  });

  it('추천마다 다른 이름이 나온다', () => {
    expect(recommendNicknames(3, 1)).not.toEqual(recommendNicknames(3, 2));
  });

  it('어떤 꾸밈말과 낱말을 이어도 닉네임 규칙(12자)을 넘지 않는다', () => {
    for (const adjective of NICKNAME_ADJECTIVES) {
      for (const noun of NICKNAME_NOUNS) expect(Array.from(`${adjective} ${noun}`).length).toBeLessThanOrEqual(12);
    }
  });
});

describe('saveNickname: 이름을 맡고 내 이름으로 저장', () => {
  it('1~12자가 아니면 서버에 묻지 않고 invalid', async () => {
    const { client, rpc } = answers(true);
    expect(await saveNickname(client, store, '   ')).toBe('invalid');
    expect(await saveNickname(client, store, '열세글자가넘는아주긴닉네임')).toBe('invalid');
    expect(rpc).not.toHaveBeenCalled();
    expect(store.getState().profile.nickname).toBeNull();
  });

  it('다른 사람이 쓰는 이름이면 저장하지 않는다', async () => {
    expect(await saveNickname(answers(false).client, store, '동글이')).toBe('taken');
    expect(store.getState().profile.nickname).toBeNull();
  });

  it('맡으면 내 이름으로 저장한다', async () => {
    expect(await saveNickname(answers(true).client, store, ' 동글이 ')).toBe('ok');
    expect(store.getState().profile.nickname).toBe('동글이');
  });

  it('확인하지 못하면 막지 않고 저장한다 (글을 올릴 때 다시 확인한다)', async () => {
    expect(await saveNickname(fails().client, store, '동글이')).toBe('ok');
    expect(store.getState().profile.nickname).toBe('동글이');
  });

  it('Supabase가 없으면(로컬 개발) 겹칠 사람이 없어 그대로 저장한다', async () => {
    expect(await saveNickname(null, store, '동글이')).toBe('ok');
    expect(store.getState().profile.nickname).toBe('동글이');
  });

  /** 계정(세션)이 있거나 없는 가짜 Supabase */
  function withSession(session: { user: { id: string } } | null) {
    const { client, rpc } = answers(true);
    const signInAnonymously = vi.fn();
    Object.assign(client, { auth: { getSession: async () => ({ data: { session } }), signInAnonymously } });
    return { client, rpc, signInAnonymously };
  }

  it('Music Top 10에 올린 노래의 작곡가 이름도 바꾼 이름으로 바꾼다', async () => {
    const { client, rpc } = withSession({ user: { id: 'user-1' } });
    expect(await saveNickname(client, store, ' 동글이 ')).toBe('ok');
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledWith('rename_song_maker', { p_name: '동글이' }));
  });

  it('계정이 없으면 올린 노래도 없어서 작곡가 이름은 건드리지 않고, 익명 계정을 만들지 않는다', async () => {
    const { client, rpc, signInAnonymously } = withSession(null);
    expect(await saveNickname(client, store, '동글이')).toBe('ok');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(rpc.mock.calls.map(([fn]) => fn)).toEqual(['claim_nickname']);
    expect(signInAnonymously).not.toHaveBeenCalled();
  });
});
