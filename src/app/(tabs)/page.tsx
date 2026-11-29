import type { Viewport } from 'next';
import { HomeScreen } from '@/components/home/HomeScreen';

/** 휴대폰 브라우저 위쪽 바를 오목이네 방 색(OmokRoom 바탕색)으로 맞춰 화면과 이어지게 */
export const viewport: Viewport = { themeColor: '#d99c67' };

export default function HomePage() {
  return <HomeScreen />;
}
