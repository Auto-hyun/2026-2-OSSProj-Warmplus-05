/** 지도 안 장소 화면들: 왼쪽 위 뒤로 가기가 지도로 이어져 하단 탭 바가 없다 (재생 구슬·떠 있는 버튼도 화면 맨 아래 쪽에 둔다) */
export const MAP_PLACES = ['/create', '/community', '/tests', '/top10', '/post-office'];

/** 하단 바를 숨기는 화면: 지도와 지도 속 장소. 재생 구슬(MiniPlayer)도 이걸 보고 자리를 잡는다 */
export function hidesTabBar(pathname: string): boolean {
  return pathname === '/map' || MAP_PLACES.includes(pathname);
}
