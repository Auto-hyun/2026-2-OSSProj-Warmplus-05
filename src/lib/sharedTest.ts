import { GUEST, ONBOARDED_KEY } from './onboarding';

/**
 * 공유 링크로 온 테스트 (/tests/아이디?shared=1).
 * 처음 온 사람도 첫 화면(로그인·닉네임) 없이 바로 테스트를 하고 결과와 노래까지 본다. 홈으로 들어갈 때 카카오로 로그인한다.
 * 문항을 넘기며 주소가 바뀌고(?result=) 카카오에 다녀와도 이어지게, 이 탭(sessionStorage)에 어떤 테스트로 왔는지 남긴다
 */
const KEY = 'omok:shared-test';

/** 게스트로 체험할 수 있는 테스트 하나 (내 인생 BGM 장르 테스트). 다른 테스트와 화면은 카카오로 로그인하고 쓴다 */
export const GUEST_TEST_ID = 'life-bgm';

/**
 * 첫 화면의 '게스트로 체험하기': 체험 테스트를 공유 링크로 온 것처럼 연다 (첫 화면이 가리지 않고, 결과와 노래 뒤 홈으로 들어갈 때 카카오 로그인).
 * 갈 주소를 돌려준다
 */
export function startGuestTrial(): string {
  try {
    sessionStorage.setItem(KEY, GUEST_TEST_ID);
  } catch {
    // 저장소를 못 쓰면 주소의 shared=1로 이어진다
  }
  return sharedTestUrl('', GUEST_TEST_ID);
}

/** 카카오로 처음 가입한 사람이 첫 화면 다음에 하는 첫 테스트 (이 탭에 남긴다) */
const FIRST_KEY = 'omok:first-test';

/**
 * 카카오로 처음 가입하고 닉네임을 정한 뒤: 홈 대신 체험 테스트(내 인생 BGM)를 한 번 하게 한다. 갈 주소를 돌려준다.
 * 공유 링크나 게스트 체험으로 이미 테스트를 하고 온 사람(이 탭에 기록)은 null (그대로 홈으로)
 */
export function startFirstTest(): string | null {
  try {
    if (sessionStorage.getItem(KEY) !== null) return null;
    sessionStorage.setItem(FIRST_KEY, GUEST_TEST_ID);
  } catch {
    return null;
  }
  return `/tests/${GUEST_TEST_ID}`;
}

/** 지금 테스트가 처음 가입한 사람의 첫 테스트인지: 결과 아래에 홈으로 가기를 둔다 */
export function isFirstTest(testId: string): boolean {
  try {
    return sessionStorage.getItem(FIRST_KEY) === testId;
  } catch {
    return false;
  }
}

/** 첫 테스트를 마치고 홈으로 갈 때 */
export function endFirstTest(): void {
  try {
    sessionStorage.removeItem(FIRST_KEY);
  } catch {}
}

/** 공유할 링크 */
export function sharedTestUrl(origin: string, testId: string): string {
  return `${origin}/tests/${testId}?shared=1`;
}

/** 지금 화면이 공유 링크로 온 테스트인지 (첫 화면이 가리지 않는다) */
export function isSharedTestVisit(pathname: string): boolean {
  const match = /^\/tests\/([^/]+)$/.exec(pathname);
  if (!match) return false;
  try {
    if (new URLSearchParams(window.location.search).get('shared') === '1') sessionStorage.setItem(KEY, match[1]);
    return sessionStorage.getItem(KEY) === match[1];
  } catch {
    return false;
  }
}

/**
 * 공유 링크(또는 게스트 체험)로 이 탭에 처음 온 사람인지: 링크로 테스트를 했고 아직 카카오로 앱을 시작하지 않았다.
 * 예전에 게스트로 시작한 기기도 처음 온 사람과 같다 (게스트는 체험 테스트만 쓴다)
 */
export function isSharedNewcomer(): boolean {
  try {
    const onboarded = localStorage.getItem(ONBOARDED_KEY);
    return sessionStorage.getItem(KEY) !== null && (onboarded === null || onboarded === GUEST);
  } catch {
    return false;
  }
}

/**
 * 첫 화면이 가리지 않는 곳: 공유 링크로 온 테스트, 그리고 링크로 온 사람이 결과로 맡긴 노래를 기다리는 공방
 * (닉네임은 그다음 앱의 다른 화면으로 갈 때 첫 화면이 묻는다)
 */
export function isSharedOpenPath(pathname: string): boolean {
  return isSharedTestVisit(pathname) || (pathname === '/create' && isSharedNewcomer());
}
