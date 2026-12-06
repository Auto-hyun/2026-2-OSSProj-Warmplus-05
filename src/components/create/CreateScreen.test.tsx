import { render, screen } from '@testing-library/react';
import { CreateScreen } from './CreateScreen';

/** 주소의 ?뒤 (고른 방법 method=, 작곡 중·완성 view=song) */
let search = '';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
  usePathname: () => '/create',
}));

// 공방 첫 화면은 뒤로 가기가 곧 지도라 따로 두지 않는다. 방법을 고른 뒤(한 겹 더 들어온 화면)부터 오른쪽 위에 둔다
describe('음악 공방: 마음 마을 지도 버튼', () => {
  afterEach(() => {
    search = '';
  });

  const mapLink = () => screen.queryByRole('link', { name: '마음 마을 지도로 가기' });

  it('첫 화면에는 없다 (뒤로 가기가 지도로 간다)', () => {
    render(<CreateScreen />);
    expect(screen.getByRole('heading', { name: '음악 공방' })).toBeInTheDocument();
    expect(mapLink()).toBeNull();
  });

  it('방법을 고른 뒤 화면에는 있다', () => {
    search = 'method=words';
    render(<CreateScreen />);
    expect(screen.getByRole('heading', { name: '노래 만들기' })).toBeInTheDocument();
    expect(mapLink()).toHaveAttribute('href', '/map');
  });
});
