/**
 * 간단한 요청 횟수 제한 (서버 한 대의 메모리 안에서만 센다).
 * 배포 서버가 여러 대로 나뉘면 정확하지 않지만, 누군가 작곡 버튼을 마구 눌러 크레딧을 다 쓰는 것은 막는다.
 */
/**
 * 우리 화면이 보낸 요청인지: JSON으로, 같은 사이트에서 온 것만 받는다.
 * 다른 사이트가 방문자 브라우저로 몰래 부르면(API 비용 폭주) JSON 요청이라 브라우저가 먼저 묻는 단계(CORS)에서 막히고,
 * Sec-Fetch-Site로 한 번 더 거른다 (이 머리글이 없는 옛 브라우저·서버 요청은 통과)
 */
export function fromOwnPage(request: Request): boolean {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const site = request.headers.get('sec-fetch-site');
  return type === 'application/json' && (site === null || site === 'same-origin');
}

export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return function allow(key: string, now: number = Date.now()): boolean {
    const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
    const ok = recent.length < limit;
    if (ok) recent.push(now);
    hits.set(key, recent);
    return ok;
  };
}
