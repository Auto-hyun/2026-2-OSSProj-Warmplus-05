/** 불러오는 중: 모든 화면이 같은 모양(둥근 카드 자리가 은은하게 깜빡임)으로 기다린다 */
export function LoadingCards({ count = 3, label = '불러오는 중' }: { count?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-32 animate-pulse rounded-[24px] bg-line/60" />
      ))}
    </div>
  );
}

/** 화면 전체를 불러오는 동안 (주소 값을 읽는 Suspense의 대기 화면): 위 제목 자리를 비우고 카드 자리 */
export function LoadingScreen() {
  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+76px)]">
      <LoadingCards />
    </div>
  );
}
