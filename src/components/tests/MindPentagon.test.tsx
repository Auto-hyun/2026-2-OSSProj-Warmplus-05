import { render, screen } from '@testing-library/react';
import { MIND_AXES } from '@/data/tests';
import { MindPentagon } from './MindPentagon';

describe('마음 오각형 그림', () => {
  it('다섯 축 이름을 그리고, 점수는 그림 설명으로 읽어 준다', () => {
    render(<MindPentagon stats={{ energy: 72, drive: 55, express: 40, feel: 90, ease: 18 }} />);
    expect(screen.getByRole('img', { name: '내 마음 오각형: 에너지 72, 실행력 55, 표현력 40, 감수성 90, 여유 18' })).toBeInTheDocument();
    for (const { label } of MIND_AXES) expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('모든 축이 100점이면 점수 모양이 바깥 테두리와 같다', () => {
    const { container } = render(<MindPentagon stats={{ energy: 100, drive: 100, express: 100, feel: 100, ease: 100 }} />);
    const shapes = [...container.querySelectorAll('polygon')].map((p) => p.getAttribute('points'));
    // 눈금 오각형 3개(안→바깥) 다음이 점수 모양
    expect(shapes).toHaveLength(4);
    expect(shapes[3]).toBe(shapes[2]);
  });

  it('점수가 없으면 눈금만 그리고 비어 있다고 알린다', () => {
    const { container } = render(<MindPentagon stats={null} />);
    expect(screen.getByRole('img', { name: '내 마음 오각형: 아직 테스트 결과가 없어요' })).toBeInTheDocument();
    expect(container.querySelectorAll('polygon')).toHaveLength(3);
  });
});
