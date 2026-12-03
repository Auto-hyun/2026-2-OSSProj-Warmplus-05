import type { Metadata } from 'next';
import { AdminScreen } from '@/components/admin/AdminScreen';
import { MobileShell } from '@/components/layout/MobileShell';

/** 숨은 관리자 화면: 검색에 나오지 않게 한다 (입구는 마음 마을의 큰 돌) */
export const metadata: Metadata = { title: '관리자 · 온사이드 아웃', robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <MobileShell>
      <AdminScreen />
    </MobileShell>
  );
}
