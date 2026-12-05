import { ONBOARDED_KEY } from './onboarding';

/**
 * 공유 링크로 온 테스트 (/tests/아이디?shared=1).
 * 처음 온 사람도 첫 화면(로그인·닉네임) 없이 바로 테스트를 하고, 결과를 보기 전에 카카오로 가입한다.
 * 문항을 넘기며 주소가 바뀌고(?result=) 카카오에 다녀와도 이어지게, 이 탭(sessionStorage)에 어떤 테스트로 왔는지 남긴다
 */
const KEY = 'omok:shared-test';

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

/** 공유 링크로 이 탭에 처음 온 사람인지: 링크로 테스트를 했고 아직 이 기기에서 앱을 시작하지 않았다(닉네임 전) */
export function isSharedNewcomer(): boolean {
  try {
    return sessionStorage.getItem(KEY) !== null && localStorage.getItem(ONBOARDED_KEY) === null;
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
