import { render, screen } from '@testing-library/react';
import type { PendingSong } from '@/lib/storage/types';
import { Composing } from './Composing';

const pending = (mode: PendingSong['mode']): PendingSong => ({
  taskId: 'task-1',
  title: '비 온 뒤의 산책',
  source: { kind: 'words', words: ['sadness'] },
  mode,
  startedAt: new Date().toISOString(),
});

describe('Composing (작곡을 기다리는 화면)', () => {
  it('실시간 작곡은 실제로 걸리는 시간(20~50초)에 맞춰 1분쯤 걸린다고 알린다', () => {
    render(<Composing pending={pending('suno')} />);
    expect(screen.getByText('1분쯤 걸려요. 다른 탭에 다녀와도 돼요.')).toBeInTheDocument();
  });

  it('곡 풀 노래는 잠깐이면 된다고 알린다', () => {
    render(<Composing pending={pending('sample')} />);
    expect(screen.getByText('잠깐이면 돼요.')).toBeInTheDocument();
  });
});
