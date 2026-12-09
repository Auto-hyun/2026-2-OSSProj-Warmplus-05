import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resultFor } from '@/lib/tests';
import { MIND_AXES, TESTS } from './tests';
import { FAMILIES } from './music';
import { MOODS } from './moods';
import { styleCard } from './styles';

const FAMILY_IDS = Object.keys(FAMILIES);
const MOOD_IDS = MOODS.map((m) => m.id as string);

describe('마음 탐색 숲 시그니처 테스트 6개', () => {
  it('테스트 6개, id 중복 없음', () => {
    expect(TESTS.length).toBe(6);
    expect(new Set(TESTS.map((t) => t.id)).size).toBe(6);
  });

  for (const t of TESTS) {
    describe(t.id, () => {
      it('문항 8~10개 × 선택지 4개', () => {
        expect(t.questions.length).toBeGreaterThanOrEqual(8);
        expect(t.questions.length).toBeLessThanOrEqual(10);
        for (const q of t.questions) expect(q.choices.length).toBe(4);
      });

      it('결과 4개(a,b,c,d), 문항마다 네 유형이 하나씩', () => {
        expect(t.results.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
        for (const q of t.questions) {
          expect([...q.choices.map((c) => c.type)].sort()).toEqual(['a', 'b', 'c', 'd']);
        }
      });

      it('한 유형만 고르면 그 유형이 나온다 (모든 결과에 닿을 수 있다)', () => {
        for (const r of t.results) {
          const picks = t.questions.map((q) => q.choices.findIndex((c) => c.type === r.id));
          expect(resultFor(t, picks).id).toBe(r.id);
        }
      });

      it('결과 문구: 공감 포인트 3~4개, 처방, 궁합은 같은 테스트의 다른 유형', () => {
        const ids = t.results.map((r) => r.id);
        for (const r of t.results) {
          expect(r.name.length).toBeGreaterThan(0);
          expect(r.summary.length).toBeGreaterThan(0);
          expect(r.description.length).toBeGreaterThan(10);
          expect(r.traits.length).toBeGreaterThanOrEqual(3);
          expect(r.traits.length).toBeLessThanOrEqual(4);
          expect(r.tip.length).toBeGreaterThan(10);
          if (r.match) {
            expect(ids).toContain(r.match.good);
            expect(ids).toContain(r.match.bad);
            expect(r.match.good).not.toBe(r.id);
            expect(r.match.bad).not.toBe(r.id);
            expect(r.match.good).not.toBe(r.match.bad);
          }
        }
      });

      it('음악 갈래·mood 값 유효, 카드 그림 파일이 있다', () => {
        for (const r of t.results) {
          expect(FAMILY_IDS).toContain(r.music.family);
          expect(styleCard(r.music.card), `${r.name}의 스타일 카드 ${r.music.card}`).toBeDefined();
          if (r.mood) expect(MOOD_IDS).toContain(r.mood);
        }
        expect(t.thumb).toBe(`/village/tests/${t.id}.webp`);
        expect(existsSync(join(process.cwd(), 'public', t.thumb))).toBe(true);
        expect(['light', 'reflect']).toContain(t.category);
      });

      it('마음 오각형 점수: 결과마다 다섯 축 모두 0~100 정수', () => {
        for (const r of t.results) {
          expect(Object.keys(r.stats).sort()).toEqual(MIND_AXES.map((a) => a.id).sort());
          for (const v of Object.values(r.stats)) {
            expect(Number.isInteger(v)).toBe(true);
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(100);
          }
        }
      });

      it('마음 오각형 점수: 네 유형의 축별 평균이 같다 (이 테스트만으로 어느 축이 늘 높아지지 않게)', () => {
        const means = MIND_AXES.map(({ id }) => t.results.reduce((sum, r) => sum + r.stats[id], 0) / t.results.length);
        expect(Math.max(...means) - Math.min(...means)).toBeLessThanOrEqual(2);
      });
    });
  }
});
