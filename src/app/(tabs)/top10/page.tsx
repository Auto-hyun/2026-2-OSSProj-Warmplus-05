import { Suspense } from 'react';
import { Top10Screen } from '@/components/top10/Top10Screen';

export default function Top10Page() {
  return (
    // 순위 보기 탭(?view=)을 주소에서 읽는다
    <Suspense>
      <Top10Screen />
    </Suspense>
  );
}
