import { Activity, act } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { TESTS } from '@/data/tests';
import { getBrowserStore } from '@/lib/storage/useApp';
import { TestScreen } from './TestScreen';

const replace = vi.fn();
/** 주소의 ?뒤 (결과 다시 보기는 result=) */
let search = '';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, back: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
  usePathname: () => '/tests/x',
}));
vi.mock('@/lib/events', () => ({ track: vi.fn() }));

const test = TESTS[0];
const choices = () => screen.getAllByRole('radio');
const progress = () => screen.getByRole('progressbar').getAttribute('aria-valuenow');

/** 시작하고 앞 문항들을 첫 번째 답으로 넘긴다 */
function answerUntil(questionIndex: number) {
  fireEvent.click(screen.getByRole('button', { name: '테스트 시작하기' }));
  for (let i = 0; i < questionIndex; i++) {
    fireEvent.click(choices()[0]);
    act(() => vi.advanceTimersByTime(200));
  }
}

// 답을 고르면 160ms 뒤 다음 문항으로 넘어간다. 그 사이 뒤로 가거나 화면을 떠나면 넘기기를 취소해야 한다
describe('심리테스트: 답을 고른 직후 뒤로·떠나기', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    replace.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('고르자마자 뒤로를 누르면 앞 문항에 머문다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(2);
    expect(progress()).toBe('3');
    fireEvent.click(choices()[2]);
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    act(() => vi.advanceTimersByTime(200));
    expect(progress()).toBe('2');
  });

  it('마지막 문항에서 고르자마자 뒤로를 누르면 결과를 저장하지 않는다', () => {
    const before = getBrowserStore().getState().tests.length;
    render(<TestScreen testId={test.id} />);
    answerUntil(test.questions.length - 1);
    fireEvent.click(choices()[3]);
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    act(() => vi.advanceTimersByTime(200));
    expect(replace).not.toHaveBeenCalled();
    expect(getBrowserStore().getState().tests.length).toBe(before);
  });

  it('고르자마자 이전 문항 버튼을 눌러도 앞 문항에 머문다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(2);
    fireEvent.click(choices()[2]);
    fireEvent.click(screen.getByRole('button', { name: '이전 문항' }));
    act(() => vi.advanceTimersByTime(200));
    expect(progress()).toBe('2');
  });

  it('고르자마자 다른 화면으로 가면(숨김) 결과 화면으로 끌고 오지 않고, 돌아와서 다시 고를 수 있다', () => {
    const ui = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <TestScreen testId={test.id} />
      </Activity>
    );
    const { rerender } = render(ui('visible'));
    answerUntil(test.questions.length - 1);
    fireEvent.click(choices()[3]);
    rerender(ui('hidden'));
    act(() => vi.advanceTimersByTime(200));
    expect(replace).not.toHaveBeenCalled();

    rerender(ui('visible'));
    fireEvent.click(choices()[0]);
    act(() => vi.advanceTimersByTime(200));
    expect(replace).toHaveBeenCalledTimes(1);
  });
});

describe('심리테스트: 이전·다음 문항 버튼과 진행 바', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    replace.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  const prevButton = () => screen.getByRole('button', { name: '이전 문항' });
  const nextButton = () => screen.getByRole('button', { name: /다음 문항|결과 보기/ });

  it('첫 문항에선 이전 문항이, 답하지 않은 문항에선 다음 문항이 꺼져 있다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(0);
    expect(prevButton()).toBeDisabled();
    expect(nextButton()).toBeDisabled();
  });

  it('이전 문항으로 가면 고른 답이 보이고, 다음 문항으로 답해 둔 곳까지 다시 간다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(3);
    expect(progress()).toBe('4');
    fireEvent.click(prevButton());
    fireEvent.click(prevButton());
    expect(progress()).toBe('2');
    expect(choices()[0]).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(nextButton());
    fireEvent.click(nextButton());
    expect(progress()).toBe('4');
    // 아직 답하지 않은 문항에서는 더 못 간다
    expect(nextButton()).toBeDisabled();
  });

  it('이전 문항에서 답을 바꾸면 바뀐 답으로 결과가 나온다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(test.questions.length - 1);
    fireEvent.click(prevButton());
    // 마지막 바로 앞 문항의 답을 바꾸면 자동으로 마지막 문항으로 간다
    fireEvent.click(choices()[1]);
    act(() => vi.advanceTimersByTime(200));
    expect(progress()).toBe(String(test.questions.length));
    fireEvent.click(choices()[0]);
    act(() => vi.advanceTimersByTime(200));
    expect(replace).toHaveBeenCalledTimes(1);
    const saved = getBrowserStore().getState().tests[0];
    const q = test.questions[test.questions.length - 2];
    expect(saved.answers?.[test.questions.length - 2]).toEqual({ q: q.text, a: q.choices[1].label });
  });

  it('맨 위 제목은 숲 이름이 아니라 테스트 이름', () => {
    render(<TestScreen testId={test.id} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(test.title);
    answerUntil(0);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(test.title);
  });

  it('진행 바에 문항마다 멈추는 동그라미가 있다', () => {
    render(<TestScreen testId={test.id} />);
    answerUntil(0);
    expect(screen.getByRole('progressbar').querySelectorAll('span')).toHaveLength(test.questions.length);
  });
});

// 숲 → 테스트 → 문항 → 결과로 깊이 들어와도 뒤로를 여러 번 누르지 않고 마음 마을로 바로 간다
describe('심리테스트: 마음 마을 지도 버튼', () => {
  afterEach(() => {
    search = '';
  });

  const mapLink = () => screen.getByRole('link', { name: '마음 마을 지도로 가기' });

  it('시작 화면과 문항 화면 오른쪽 위에 있다', () => {
    render(<TestScreen testId={test.id} />);
    expect(mapLink()).toHaveAttribute('href', '/map');
    answerUntil(0);
    expect(mapLink()).toHaveAttribute('href', '/map');
  });

  it('결과 화면에도 있다', () => {
    search = `result=${test.results[0].id}`;
    render(<TestScreen testId={test.id} />);
    expect(screen.getByRole('button', { name: '이 유형으로 노래 만들기' })).toBeInTheDocument();
    expect(mapLink()).toHaveAttribute('href', '/map');
  });
});
