import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePathname } from 'next/navigation';
import { NICKNAME_TAKEN } from '@/lib/nickname';
import { getGatePhase, ONBOARDED_KEY, setGatePhase, TOUR_KEYS } from '@/lib/onboarding';
import { getBrowserStore } from '@/lib/storage/useApp';
import { finishKakaoLogin } from '@/lib/supabase/kakao';
import { OnboardingGate } from './OnboardingGate';

const supabase = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('@/lib/supabase/useSupabase', () => ({ useSupabase: () => supabase.current }));
const push = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: vi.fn(), useRouter: () => ({ push }) }));
vi.mock('@/lib/supabase/kakao', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase/kakao')>()),
  finishKakaoLogin: vi.fn(),
}));
// 계정 닉네임 확인은 기다렸다 다시 하지 않고 한 번만
vi.mock('@/lib/recordSync', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/recordSync')>()),
  retry: (task: () => Promise<unknown>) => task(),
}));

type User = { id: string; is_anonymous: boolean; identities?: { provider: string; identity_data: Record<string, unknown> }[] };
type AuthCallback = (event: string, session: { user: User } | null) => void;

const KAKAO_USER: User = { id: 'u1', is_anonymous: false, identities: [{ provider: 'kakao', identity_data: { name: '포근한 하루' } }] };
const NOT_MOVED = '로그인 전에 이 기기에서 쓴 글은 카카오 계정으로 옮겨지지 않아요.';

/** 닉네임 명단에서 다른 사람이 맡은 이름: 이름 목록, 또는 서버에 보낸 이름 가운데 고르는 함수 */
type Taken = string[] | ((sent: string[]) => string[]);

/** 로그인 상태(구독하면 곧바로 알림)와 계정에 저장된 닉네임, 닉네임 명단을 정할 수 있는 가짜 Supabase */
function fakeSupabase(user: User | null, account: { nickname?: string | null; error?: boolean } = {}, taken: Taken = []) {
  let callback: AuthCallback = () => {};
  const maybeSingle = vi.fn(async () =>
    account.error ? { data: null, error: { message: '네트워크 오류' } } : { data: account.nickname ? { nickname: account.nickname } : null, error: null },
  );
  const takenOf = (sent: string[]) => (typeof taken === 'function' ? taken(sent) : sent.filter((name) => taken.includes(name)));
  const rpc = vi.fn(async (fn: string, args: { p_name?: string; p_names?: string[] }) =>
    fn === 'claim_nickname' ? { data: takenOf([args.p_name!]).length === 0, error: null } : { data: takenOf(args.p_names!), error: null },
  );
  const client = {
    rpc,
    auth: {
      onAuthStateChange: (cb: AuthCallback) => {
        callback = cb;
        setTimeout(() => cb('INITIAL_SESSION', user ? { user } : null), 0);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
      signInWithOAuth: vi.fn(async () => ({ data: {}, error: null })),
    },
    from: vi.fn(() => ({ select: () => ({ maybeSingle }) })),
  };
  supabase.current = client;
  return { client, maybeSingle, rpc, emit: (event: string, next: User | null) => callback(event, next ? { user: next } : null) };
}

const store = getBrowserStore();

describe('첫 화면: 카카오 로그인 · 게스트 체험 · 닉네임', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    push.mockReset();
    store.clearRecords();
    setGatePhase('checking');
    vi.mocked(usePathname).mockReturnValue('/');
    vi.mocked(finishKakaoLogin).mockReset().mockResolvedValue('none');
  });

  it('처음 온 손님에게 카카오 로그인과 게스트 체험을 보여 준다', async () => {
    fakeSupabase(null);
    render(<OnboardingGate />);

    expect(await screen.findByRole('button', { name: '카카오 로그인' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '게스트로 체험하기' })).toBeInTheDocument();
    expect(getGatePhase()).toBe('login');
  });

  it('카카오 로그인을 누르면 로그인 뒤 지금 화면으로 돌아오게 카카오 로그인을 시작한다', async () => {
    const { client } = fakeSupabase(null);
    render(<OnboardingGate />);

    await userEvent.click(await screen.findByRole('button', { name: '카카오 로그인' }));
    expect(client.auth.signInWithOAuth).toHaveBeenCalledWith({ provider: 'kakao', options: { redirectTo: `${window.location.origin}/` } });
  });

  it('게스트로 체험하기: 닉네임 없이 체험 테스트(내 인생 BGM)로 바로 가고, 이 기기를 시작한 것으로 남기지 않는다', async () => {
    fakeSupabase(null);
    render(<OnboardingGate />);

    await userEvent.click(await screen.findByRole('button', { name: '게스트로 체험하기' }));
    expect(push).toHaveBeenCalledWith('/tests/life-bgm?shared=1');
    expect(sessionStorage.getItem('omok:shared-test')).toBe('life-bgm');
    expect(localStorage.getItem(ONBOARDED_KEY)).toBeNull();
    expect(screen.queryByRole('textbox', { name: '닉네임' })).not.toBeInTheDocument();
  });

  it('닉네임이 비어 있으면 들어가지 않고 알려 준다', async () => {
    fakeSupabase(KAKAO_USER);
    render(<OnboardingGate />);

    const input = await screen.findByRole('textbox', { name: '닉네임' });
    await userEvent.clear(input);
    await userEvent.type(input, '   ');
    await userEvent.click(screen.getByRole('button', { name: '시작하기' }));

    expect(screen.getByText('이름은 1~12자로 적어 주세요.')).toBeInTheDocument();
    expect(getGatePhase()).toBe('nickname');
    expect(localStorage.getItem(ONBOARDED_KEY)).toBeNull();
  });

  it('다른 사람이 쓰는 이름이면 들어가지 않고 알려 준다', async () => {
    fakeSupabase(KAKAO_USER, {}, ['동글이']);
    render(<OnboardingGate />);

    const input = await screen.findByRole('textbox', { name: '닉네임' });
    await userEvent.clear(input);
    await userEvent.type(input, '동글이');
    await userEvent.click(screen.getByRole('button', { name: '시작하기' }));

    expect(await screen.findByText(NICKNAME_TAKEN)).toBeInTheDocument();
    expect(getGatePhase()).toBe('nickname');
    expect(store.getState().profile.nickname).toBeNull();
    expect(localStorage.getItem(ONBOARDED_KEY)).toBeNull();
  });

  it('추천받기를 누르면 추천 닉네임 3개가 보이고, 하나를 고르면 이름 칸에 들어간다', async () => {
    fakeSupabase(KAKAO_USER);
    render(<OnboardingGate />);

    await userEvent.click(await screen.findByRole('button', { name: '추천받기' }));
    const picks = within(await screen.findByRole('group', { name: '추천 닉네임' })).getAllByRole('button');
    expect(picks).toHaveLength(3);

    await userEvent.click(picks[1]);
    expect(screen.getByRole('textbox', { name: '닉네임' })).toHaveValue(picks[1].textContent);
  });

  it('추천 닉네임에는 다른 사람이 쓰는 이름이 나오지 않는다', async () => {
    // 서버에 물어본 이름 가운데 마지막 3개만 빼고 모두 다른 사람이 쓰는 이름
    const { rpc } = fakeSupabase(KAKAO_USER, {}, (sent) => sent.slice(0, -3));
    render(<OnboardingGate />);

    await userEvent.click(await screen.findByRole('button', { name: '추천받기' }));
    const picks = within(await screen.findByRole('group', { name: '추천 닉네임' })).getAllByRole('button');

    const asked = rpc.mock.calls.find(([fn]) => fn === 'taken_nicknames')![1].p_names!;
    expect(asked.length).toBeGreaterThan(3);
    expect(picks.map((pick) => pick.textContent)).toEqual(asked.slice(-3));
  });

  it('예전에 게스트로 시작한 기기도 첫 화면이 다시 뜬다 (게스트는 체험 테스트만 쓴다)', async () => {
    localStorage.setItem(ONBOARDED_KEY, 'guest');
    fakeSupabase(null);
    render(<OnboardingGate />);

    expect(await screen.findByRole('button', { name: '카카오 로그인' })).toBeInTheDocument();
    expect(getGatePhase()).toBe('login');
  });

  it('게스트 체험 중인 체험 테스트 화면은 덮지 않는다', async () => {
    sessionStorage.setItem('omok:shared-test', 'life-bgm');
    vi.mocked(usePathname).mockReturnValue('/tests/life-bgm');
    fakeSupabase(null);
    render(<OnboardingGate />);

    await waitFor(() => expect(getGatePhase()).toBe('login'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('카카오로 처음 가입: 카카오 닉네임을 채워 둔 닉네임 화면을 거쳐 들어가고, 사용 안내는 볼 수 있게 남겨 둔다', async () => {
    fakeSupabase(KAKAO_USER, { nickname: null });
    render(<OnboardingGate />);

    expect(await screen.findByRole('textbox', { name: '닉네임' })).toHaveValue('포근한 하루');
    await userEvent.click(screen.getByRole('button', { name: '시작하기' }));

    expect(store.getState().profile.nickname).toBe('포근한 하루');
    expect(localStorage.getItem(ONBOARDED_KEY)).toBe('u1');
    expect(localStorage.getItem(TOUR_KEYS.home)).toBeNull();
    expect(getGatePhase()).toBe('done');
    // 홈 대신 체험 테스트를 한 번 한다
    expect(push).toHaveBeenCalledWith('/tests/life-bgm');
    expect(sessionStorage.getItem('omok:first-test')).toBe('life-bgm');
  });

  it('공유 링크·게스트 체험으로 테스트를 하고 와서 카카오로 처음 가입하면, 닉네임을 정하고 그대로 홈으로 간다', async () => {
    sessionStorage.setItem('omok:shared-test', 'life-bgm');
    fakeSupabase(KAKAO_USER, { nickname: null });
    render(<OnboardingGate />);

    await userEvent.click(await screen.findByRole('button', { name: '시작하기' }));
    expect(getGatePhase()).toBe('done');
    expect(push).not.toHaveBeenCalled();
  });

  it('카카오 닉네임이 12자보다 길면 12자까지만 채워 둔다', async () => {
    const longName: User = { ...KAKAO_USER, identities: [{ provider: 'kakao', identity_data: { name: '아주아주아주아주긴카카오닉네임' } }] };
    fakeSupabase(longName, { nickname: null });
    render(<OnboardingGate />);

    expect(await screen.findByRole('textbox', { name: '닉네임' })).toHaveValue('아주아주아주아주긴카카오');
  });

  it('이미 시작한 카카오 계정(계정에 닉네임 있음)은 새 기기에서도 닉네임·사용 안내 없이 바로 들어간다', async () => {
    fakeSupabase(KAKAO_USER, { nickname: '동현' });
    render(<OnboardingGate />);

    await waitFor(() => expect(getGatePhase()).toBe('done'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem(TOUR_KEYS.home)).toBe('1');
    expect(localStorage.getItem(TOUR_KEYS.map)).toBe('1');
    expect(localStorage.getItem(ONBOARDED_KEY)).toBe('u1');
  });

  it('게스트로 쓰던 기기에서 새 카카오 계정으로 로그인하면 기기 닉네임을 계정으로 맡아 그대로 쓰고 바로 들어간다', async () => {
    store.setNickname('동글이');
    localStorage.setItem(ONBOARDED_KEY, 'guest');
    const { rpc } = fakeSupabase(KAKAO_USER, { nickname: null });
    render(<OnboardingGate />);

    await waitFor(() => expect(getGatePhase()).toBe('done'));
    expect(screen.queryByRole('textbox', { name: '닉네임' })).not.toBeInTheDocument();
    expect(localStorage.getItem(ONBOARDED_KEY)).toBe('u1');
    // 이 기기에서 게스트로 맡아 둔 이름을 카카오 계정으로 옮긴다
    expect(rpc).toHaveBeenCalledWith('claim_nickname', expect.objectContaining({ p_name: '동글이' }));
  });

  it('게스트로 쓰던 이름을 그사이 다른 사람이 맡았으면, 카카오 로그인 뒤 새 이름을 정하고 들어간다', async () => {
    store.setNickname('동글이');
    localStorage.setItem(ONBOARDED_KEY, 'guest');
    fakeSupabase(KAKAO_USER, { nickname: null }, ['동글이']);
    render(<OnboardingGate />);

    const input = await screen.findByRole('textbox', { name: '닉네임' });
    expect(input).toHaveValue('동글이');
    expect(screen.getByRole('alert')).toHaveTextContent(NICKNAME_TAKEN);

    await userEvent.clear(input);
    await userEvent.type(input, '몽글이');
    await userEvent.click(screen.getByRole('button', { name: '시작하기' }));

    await waitFor(() => expect(getGatePhase()).toBe('done'));
    expect(store.getState().profile.nickname).toBe('몽글이');
    expect(localStorage.getItem(ONBOARDED_KEY)).toBe('u1');
  });

  it('기록 맞추기가 게스트 닉네임을 계정에 먼저 올렸어도, 그 이름을 다른 사람이 맡았으면 새 이름을 정한다', async () => {
    store.setNickname('보송이');
    localStorage.setItem(ONBOARDED_KEY, 'guest');
    fakeSupabase(KAKAO_USER, { nickname: '보송이' }, ['보송이']);
    render(<OnboardingGate />);

    const input = await screen.findByRole('textbox', { name: '닉네임' });
    expect(input).toHaveValue('보송이');
    expect(screen.getByRole('alert')).toHaveTextContent(NICKNAME_TAKEN);
  });

  it('기록 맞추기가 게스트 닉네임을 계정에 먼저 올렸으면, 이 기기에서 맡아 둔 그 이름을 계정으로 옮기고 바로 들어간다', async () => {
    store.setNickname('보송이');
    localStorage.setItem(ONBOARDED_KEY, 'guest');
    const { rpc } = fakeSupabase(KAKAO_USER, { nickname: '보송이' });
    render(<OnboardingGate />);

    await waitFor(() => expect(getGatePhase()).toBe('done'));
    expect(rpc).toHaveBeenCalledWith('claim_nickname', expect.objectContaining({ p_name: '보송이' }));
    expect(localStorage.getItem(ONBOARDED_KEY)).toBe('u1');
  });

  it('이 기기에서 이미 시작한 회원은 계정을 다시 묻지 않는다', async () => {
    localStorage.setItem(ONBOARDED_KEY, 'u1');
    const { maybeSingle } = fakeSupabase(KAKAO_USER, { nickname: '동현' });
    render(<OnboardingGate />);

    await waitFor(() => expect(getGatePhase()).toBe('done'));
    expect(maybeSingle).not.toHaveBeenCalled();
  });

  it('로그인 갱신이 잠깐 실패해 세션을 못 받아도(네트워크), 이 기기에서 시작한 회원은 첫 화면으로 막지 않는다', async () => {
    // 만료된 토큰을 새로 받지 못하면 Supabase는 세션을 지우지 않고 INITIAL_SESSION을 null로 보낸다
    localStorage.setItem(ONBOARDED_KEY, 'u1');
    fakeSupabase(null);
    render(<OnboardingGate />);

    await waitFor(() => expect(getGatePhase()).toBe('done'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem(ONBOARDED_KEY)).toBe('u1');
  });

  it.each(['/privacy', '/letter'])('%s(개인정보 처리방침, 링크로 받은 편지)는 덮지 않는다', async (path) => {
    vi.mocked(usePathname).mockReturnValue(path);
    fakeSupabase(null);
    render(<OnboardingGate />);

    await waitFor(() => expect(getGatePhase()).toBe('login'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('계정 닉네임을 확인하지 못하면 막지 않고, 다음에 열 때 다시 확인한다', async () => {
    fakeSupabase(KAKAO_USER, { error: true });
    render(<OnboardingGate />);

    await waitFor(() => expect(getGatePhase()).toBe('done'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem(ONBOARDED_KEY)).toBeNull();
  });

  it('닉네임을 쓰는 중에 같은 회원의 로그인 알림이 다시 와도 쓰던 이름이 그대로다', async () => {
    const { emit, maybeSingle } = fakeSupabase(KAKAO_USER, { nickname: null });
    render(<OnboardingGate />);

    const input = await screen.findByRole('textbox', { name: '닉네임' });
    await userEvent.clear(input);
    await userEvent.type(input, '새 이름');
    emit('TOKEN_REFRESHED', KAKAO_USER);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(screen.getByRole('textbox', { name: '닉네임' })).toHaveValue('새 이름');
    expect(maybeSingle).toHaveBeenCalledTimes(1);
  });

  it('카카오 로그인을 취소하고 돌아오면 첫 화면에 알려 준다', async () => {
    vi.mocked(finishKakaoLogin).mockResolvedValue('canceled');
    fakeSupabase(null);
    render(<OnboardingGate />);

    expect(await screen.findByText('카카오 로그인을 취소했어요.')).toBeInTheDocument();
  });

  it('익명으로 글을 쓴 적이 있으면 글이 카카오 계정으로 옮겨지지 않는다고 알린다', async () => {
    fakeSupabase({ id: 'a1', is_anonymous: true, identities: [] });
    render(<OnboardingGate />);

    expect(await screen.findByText(NOT_MOVED)).toBeInTheDocument();
  });

  it('Supabase 설정이 없으면(로컬 개발) 첫 화면 없이 바로 들어간다', async () => {
    supabase.current = null;
    render(<OnboardingGate />);

    await waitFor(() => expect(getGatePhase()).toBe('done'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
