import type { Metadata, Viewport } from 'next';
import { Analytics } from '@vercel/analytics/next';
import { GoogleAnalytics } from '@next/third-parties/google';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './globals.css';
import { PageViews } from '@/components/analytics/PageViews';
import { AudioProvider } from '@/components/audio/AudioProvider';
import { SongWatcher } from '@/components/music/SongWatcher';
import { OnboardingGate } from '@/components/onboarding/OnboardingGate';
import { RecordSync } from '@/components/sync/RecordSync';
import { Toaster } from '@/components/ui/Toast';
import { GA_ID } from '@/lib/events';

export const metadata: Metadata = {
  title: '온사이드 아웃',
  description: '지금 내 마음을 노래로. 오목이가 감정에 맞는 곡을 만들어 주는 사운드 테라피 앱이에요.',
  // 홈 화면에 추가할 때 기본 이름 (안드로이드: application-name, iOS: apple-mobile-web-app-title)
  applicationName: '온사이드 아웃',
  // capable: false = 지금처럼 브라우저로 열기 (빼면 true가 되어 주소창 없는 앱 화면으로 열림)
  appleWebApp: { title: '온사이드 아웃', capable: false },
  // 카톡·인스타 등에 링크를 보낼 때 미리보기 제목과 설명. 그림은 app/opengraph-image.jpg (주소는 Vercel 배포 주소로 채워진다)
  openGraph: {
    title: '온사이드 아웃',
    description: '지금 내 마음을 노래로. 오목이가 감정에 맞는 곡을 만들어 주는 사운드 테라피 앱이에요.',
    siteName: '온사이드 아웃',
    locale: 'ko_KR',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FDFAF5',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full">
        <AudioProvider>
          {children}
          {/* 작곡을 맡겨 둔 곡이 있으면 어느 화면에 있든 완성됐는지 확인한다 */}
          <SongWatcher />
          {/* 이용 기록(KPI): 화면을 열 때마다 */}
          <PageViews />
          {/* 카카오 회원이면 기기 기록을 계정과 맞춘다 */}
          <RecordSync />
          {/* 처음 온 사람: 카카오 로그인(또는 게스트 로그인) → 닉네임. 다 하면 홈 사용 안내가 열린다 */}
          <OnboardingGate />
          <Toaster />
        </AudioProvider>
        {/* Vercel Web Analytics: 방문 수·페이지 조회 (Vercel 대시보드 Analytics 탭) */}
        <Analytics />
      </body>
      {/* 방문 통계 (Google Analytics 4): 배포본에서 측정 ID가 있을 때만 */}
      {GA_ID && <GoogleAnalytics gaId={GA_ID} />}
    </html>
  );
}
