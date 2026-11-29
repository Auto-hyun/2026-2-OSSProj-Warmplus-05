import type { Viewport } from 'next';
import { MapScreen } from '@/components/map/MapScreen';
import { SKY } from '@/components/map/village';

/** 휴대폰 브라우저 위쪽 바를 지도 하늘색으로 맞춰 화면과 이어지게 */
export const viewport: Viewport = { themeColor: SKY };

export default function MapPage() {
  return <MapScreen />;
}
