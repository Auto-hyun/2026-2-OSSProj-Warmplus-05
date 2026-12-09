import type { MoodId } from './moods';
import type { MoodFamily } from './music';
import { STRESS_TYPE } from './tests/stressType';
import { BURNOUT_BATTERY } from './tests/burnoutBattery';
import { COMFORT_LANGUAGE } from './tests/comfortLanguage';
import { UPSET_STYLE } from './tests/upsetStyle';
import { LIFE_BGM } from './tests/lifeBgm';
import { FLUFFY_FRIEND } from './tests/fluffyFriend';

/** 마음 오각형의 다섯 축 (위에서 시계 방향). 결과 유형마다 축별 점수(stats)를 두고 lib/mindStats가 테스트마다 최근 결과를 평균한다 */
export type MindAxis = 'energy' | 'drive' | 'express' | 'feel' | 'ease';
export type MindStats = Record<MindAxis, number>;
export const MIND_AXES: readonly { id: MindAxis; label: string }[] = [
  { id: 'energy', label: '에너지' },
  { id: 'drive', label: '실행력' },
  { id: 'express', label: '표현력' },
  { id: 'feel', label: '감수성' },
  { id: 'ease', label: '여유' },
];

/**
 * 심리테스트: 마음 탐색 숲의 시그니처 테스트 6개. 테스트 하나가 tests/ 폴더의 파일 하나이고 여기서 합친다.
 * 새 테스트는 같은 모양으로 만들어 파일을 더하고 TESTS에 넣는다.
 */
export type TestResult = {
  id: string;
  name: string;
  emoji: string;
  summary: string;
  description: string;
  /** 결과 화면 '이런 모습 있지?': 이 유형이면 바로 끄덕일 구체적인 모습 3~4개 */
  traits: string[];
  /** 결과 화면 '오목이의 처방': 오늘 바로 해 볼 수 있는 한 가지 */
  tip: string;
  /** 잘 맞는 유형·안 맞는 유형 (같은 테스트의 결과 id). 단계형 테스트(배터리)처럼 궁합이 어색하면 없다 */
  match?: { good: string; bad: string };
  /** 이 유형으로 노래를 만들 때 쓰는 음악: 감정 갈래 + 곡의 뼈대로 쓸 스타일 카드 id (data/styles.ts, 곡 풀로 들어 보고 고른 프롬프트) */
  music: { family: MoodFamily; card: string };
  /** 마음 오각형 점수: 이 유형이 다섯 축에서 각각 몇 점인지 (0~100). 한 테스트 안 네 유형의 축별 평균은 같게 맞춘다 (tests.validate가 검사) */
  stats: MindStats;
  /** 이 결과를 오늘 기분(유리병 구슬)으로도 기록할 때의 감정. 없으면 기록 안 함 */
  mood?: MoodId;
};

export type TestQuestion = {
  text: string;
  /** 고르면 type 유형에 1점 */
  choices: { label: string; type: string }[];
};

/** 마음 테스트 숲 목록의 분류: 가볍게 / 나를 돌아보기 */
export type TestCategory = 'light' | 'reflect';

export type PsychTest = {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  /** 목록 카드: 걸리는 시간(분), 한 줄 꼬리표, 분류, 썸네일 그림 경로 */
  minutes: number;
  tag: string;
  category: TestCategory;
  thumb: string;
  questions: TestQuestion[];
  /** 점수가 같으면 앞에 있는 유형이 결과가 된다 */
  results: TestResult[];
};

export const TESTS: readonly PsychTest[] = [STRESS_TYPE, BURNOUT_BATTERY, COMFORT_LANGUAGE, UPSET_STYLE, LIFE_BGM, FLUFFY_FRIEND];

/** 시안에는 있지만 문항이 아직 없는 테스트. 목록에 '준비 중'으로만 보인다 */
export const UPCOMING_TESTS: readonly Pick<PsychTest, 'title' | 'minutes' | 'tag' | 'category' | 'thumb'>[] = [];

export function getTest(id: string): PsychTest | undefined {
  return TESTS.find((t) => t.id === id);
}

export function getTestResult(test: PsychTest, resultId: string): TestResult | undefined {
  return test.results.find((r) => r.id === resultId);
}
