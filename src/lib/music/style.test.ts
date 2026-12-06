import { MOODS } from '@/data/moods';
import { BASE_STYLE } from '@/data/music';
import { STYLE_CARDS, VARIATIONS } from '@/data/styles';
import { TESTS } from '@/data/tests';
import { WORDS } from '@/data/words';
import { songRequestFor } from './prompt';
import { pickStyle, RECENT_MAX, recentStyles, rememberStyle } from './style';

const sadIds = STYLE_CARDS.sad.map((c) => c.id);
const variationIds = VARIATIONS.map((v) => v.id);
/** 이것 하나만 남기고 다 받아 본 것으로 만든다 */
const allBut = (ids: string[], keep: string) => ids.filter((id) => id !== keep);

describe('스타일 카드 목록 (data/styles.ts)', () => {
  const cards = MOODS.flatMap((m) => STYLE_CARDS[m.id]);

  it('카드와 변주의 id는 서로 겹치지 않는다 (최근에 받은 목록을 id로 적는다)', () => {
    const ids = [...cards.map((c) => c.id), ...variationIds];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('카드 이름은 서로 겹치지 않는다 (곡 풀 노래 이름에 쓴다)', () => {
    expect(new Set(cards.map((c) => c.label)).size).toBe(cards.length);
  });

  it('감정마다 카드가 여러 장이다 (한 장뿐이면 늘 같은 곡이 나온다)', () => {
    for (const mood of MOODS) expect(STYLE_CARDS[mood.id].length, mood.label).toBeGreaterThanOrEqual(2);
  });

  it('기기에 적어 두는 최근 목록에 카드와 변주가 다 들어간다 (모자라면 받아 본 카드를 잊어 다시 뽑는다)', () => {
    expect(RECENT_MAX).toBeGreaterThanOrEqual(cards.length + VARIATIONS.length);
  });

  it('가장 긴 조합도 Suno 스타일 길이 제한(1000자) 안이다', () => {
    const longest = (texts: string[], n = 1) => [...texts].sort((a, b) => b.length - a.length).slice(0, n);
    const leads = [...cards.map((c) => c.style), ...TESTS.flatMap((t) => t.results.map((r) => r.music.style))];
    const parts = [BASE_STYLE, ...longest(leads), ...longest(WORDS.map((w) => w.style), 3), ...longest(VARIATIONS.map((v) => v.style))];
    expect(parts.join(', ').length).toBeLessThanOrEqual(1000);
  });
});

describe('pickStyle (Suno에 보낼 스타일 문장 고르기)', () => {
  const sad = songRequestFor({ kind: 'words', words: ['sadness', 'longing'] })!;

  it('감정 단어: 그 감정의 카드 한 장에 단어 느낌과 변주를 차례로 붙인다', () => {
    const card = STYLE_CARDS.sad[2];
    const variation = VARIATIONS[1];
    const pick = pickStyle(sad, [...allBut(sadIds, card.id), ...allBut(variationIds, variation.id)]);
    expect(pick).toEqual({
      card: card.id,
      variation: variation.id,
      style: `instrumental, no vocals, ${card.style}, sorrowful, nostalgic, longing, ${variation.style}`,
    });
  });

  it('안 받아 본 카드가 남아 있으면 받아 본 카드는 다시 나오지 않는다', () => {
    const recent = sadIds.slice(0, 5);
    for (let i = 0; i < 50; i++) expect(recent).not.toContain(pickStyle(sad, recent).card);
  });

  it('카드를 다 받아 봤으면 가장 오래전에 받은 카드가 나온다 (최근 것이 앞)', () => {
    const recent = [...sadIds.slice(3), ...sadIds.slice(0, 3)];
    for (let i = 0; i < 20; i++) expect(pickStyle(sad, recent).card).toBe(sadIds[2]);
  });

  it('변주도 받아 본 것은 빼고, 다 받아 봤으면 가장 오래된 것', () => {
    expect(pickStyle(sad, allBut(variationIds, 'v-tape')).variation).toBe('v-tape');
    expect(pickStyle(sad, [...variationIds].reverse()).variation).toBe(variationIds[0]);
  });

  it('처음 만드는 사람에게는 그 감정의 카드가 골고루 나온다', () => {
    const seen = new Set(Array.from({ length: 400 }, () => pickStyle(sad, []).card));
    expect(seen).toEqual(new Set(sadIds));
  });

  it('여러 감정을 섞어 고르면 가장 많이 고른 감정의 카드', () => {
    const mixed = songRequestFor({ kind: 'words', words: ['tired', 'anger', 'annoyed'] })!;
    const angry = STYLE_CARDS.angry.map((c) => c.id);
    for (let i = 0; i < 20; i++) expect(angry).toContain(pickStyle(mixed, []).card);
  });

  it('심리테스트 유형: 카드 대신 유형에 적힌 음악을 쓰고 변주만 바꾼다', () => {
    const req = songRequestFor({ kind: 'test', testId: 'stress-type', resultId: 'd' })!;
    const pick = pickStyle(req, allBut(variationIds, VARIATIONS[0].id));
    expect(pick).toEqual({
      card: null,
      variation: VARIATIONS[0].id,
      style: `instrumental, no vocals, late night piano, soft rain, gentle strings, ${VARIATIONS[0].style}`,
    });
  });
});

describe('recentStyles (화면이 보낸 최근 목록 읽기)', () => {
  it('글자만 받고, 목록이 아니면 빈 목록으로 본다', () => {
    expect(recentStyles(['sad-lofi', 3, null, 'v-tape'])).toEqual(['sad-lofi', 'v-tape']);
    expect(recentStyles('sad-lofi')).toEqual([]);
    expect(recentStyles(undefined)).toEqual([]);
  });

  it('64개까지만 받는다', () => {
    expect(recentStyles(Array.from({ length: 100 }, (_, i) => `x-${i}`))).toHaveLength(64);
  });
});

describe('rememberStyle (이번에 받은 카드·변주 적어 두기)', () => {
  it('이번 것을 맨 앞에 적고, 전에 적힌 같은 것은 지운다', () => {
    expect(rememberStyle(['sad-lofi', 'v-tape', 'sad-piano'], { card: 'sad-piano', variation: 'v-duo' })).toEqual(['sad-piano', 'v-duo', 'sad-lofi', 'v-tape']);
  });

  it('심리테스트 노래는 카드가 없어 변주만 적는다', () => {
    expect(rememberStyle(['sad-lofi'], { card: null, variation: 'v-duo' })).toEqual(['v-duo', 'sad-lofi']);
  });

  it('64개를 넘으면 가장 오래된 것부터 버린다', () => {
    const full = Array.from({ length: 64 }, (_, i) => `x-${i}`);
    const next = rememberStyle(full, { card: 'sad-piano', variation: 'v-duo' });
    expect(next).toHaveLength(64);
    expect(next.slice(0, 3)).toEqual(['sad-piano', 'v-duo', 'x-0']);
    expect(next).not.toContain('x-63');
  });
});
