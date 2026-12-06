import { render, screen, within } from '@testing-library/react';
import { TESTS } from '@/data/tests';
import { TestForest } from './TestForest';

describe('마음 탐색 숲', () => {
  it('분류 칩 없이 모든 테스트를 한 목록에 보여 준다', () => {
    render(<TestForest />);
    expect(screen.queryByRole('group', { name: '테스트 분류' })).not.toBeInTheDocument();
    const links = within(screen.getByRole('list')).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(TESTS.map((t) => `/tests/${t.id}`));
  });

  it('위쪽 숲 그림 옆에 내 마음 오각형을 보여 준다', () => {
    render(<TestForest />);
    expect(screen.getByRole('img', { name: /^내 마음 오각형: / })).toBeInTheDocument();
  });
});
