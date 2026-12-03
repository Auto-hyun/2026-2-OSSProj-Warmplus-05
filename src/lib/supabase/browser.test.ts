import type { SupabaseClient } from '@supabase/supabase-js';
import { ensureUserId } from './browser';

describe('ensureUserId', () => {
  it('익명 계정을 만드는 중에 또 부르면 새로 만들지 않고 같은 계정을 기다린다 (좋아요 뒤 바로 편지 보내기)', async () => {
    let finish!: () => void;
    const signInAnonymously = vi.fn(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ data: { user: { id: 'u1' } }, error: null });
        }),
    );
    const supabase = { auth: { getSession: async () => ({ data: { session: null } }), signInAnonymously } } as unknown as SupabaseClient;

    const first = ensureUserId(supabase);
    const second = ensureUserId(supabase);
    await vi.waitFor(() => expect(signInAnonymously).toHaveBeenCalled());
    finish();

    expect(await Promise.all([first, second])).toEqual(['u1', 'u1']);
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
  });
});
