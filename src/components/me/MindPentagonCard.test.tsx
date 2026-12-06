import { render, screen, within } from '@testing-library/react';
import { getTest, getTestResult, MIND_AXES, TESTS } from '@/data/tests';
import { getBrowserStore } from '@/lib/storage/useApp';
import { MindPentagonCard } from './MindPentagonCard';

const store = getBrowserStore();

describe('내 기록: 내 마음 오각형 카드', () => {
  beforeEach(() => {
    localStorage.clear();
    store.clearRecords();
  });

  it('축마다 이름·점수 막대를 보여 주고, 테스트 몇 개를 반영했는지 알린다', () => {
    store.saveTestResult('stress-type', 'a');
    render(<MindPentagonCard />);
    const stats = getTestResult(getTest('stress-type')!, 'a')!.stats;
    expect(screen.getByText(`테스트 1/${TESTS.length}개 반영`)).toBeInTheDocument();
    const rows = within(screen.getByRole('list', { name: '축별 점수' })).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual(MIND_AXES.map((a) => `${a.label}${stats[a.id]}`));
  });

  it('테스트 결과가 없으면 빈 오각형과 테스트 하러 가기 링크', () => {
    render(<MindPentagonCard />);
    expect(screen.getByRole('img', { name: '내 마음 오각형: 아직 테스트 결과가 없어요' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '축별 점수' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '테스트 하러 가기' })).toHaveAttribute('href', '/tests');
  });
});
