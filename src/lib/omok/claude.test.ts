import { memoryBlock, omokReply, plainText, splitAction } from './claude';

// Claude API 대신 테스트가 정한 응답을 돌려준다
const sdk = vi.hoisted(() => ({ response: {} as unknown }));
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    beta = { messages: { create: async () => sdk.response } };
  },
}));

describe('대답 끝의 버튼 표시(ACTION) 떼기', () => {
  it.each([
    ['그랬구나.\nACTION: do-test', 'do-test'],
    ['그랬구나.\n**ACTION: do-test**', 'do-test'],
    ['그랬구나.\nAction: Fortune', 'fortune'],
    ['그랬구나.\nACTION: test:my-rest 🌱', 'test:my-rest'],
    ['그랬구나.\n\nACTION: none.', null],
    ['그랬구나.\nACTION: NONE  \n', null],
  ])('%j → 말만 남기고 id는 %s', (raw, id) => {
    expect(splitAction(raw)).toEqual({ text: '그랬구나.', actionId: id });
  });

  it('버튼 표시가 없으면 말 그대로 둔다', () => {
    expect(splitAction('오늘 ACTION 영화 봤어?')).toEqual({ text: '오늘 ACTION 영화 봤어?', actionId: null });
  });

  it.each([
    ['ACTION: none\n그랬구나.', null],
    ['그랬구나.\nACTION: do-test\n오늘도 수고했어.', 'do-test'],
    ['그랬구나.\n**ACTION:** do-test', 'do-test'],
    ['그랬구나.\n- ACTION: fortune', 'fortune'],
  ])('맨 끝 줄이 아니거나 모양이 달라도 버튼 표시 줄은 말풍선에 남기지 않는다: %j', (raw, id) => {
    const { text, actionId } = splitAction(raw);
    expect(text).not.toMatch(/ACTION/i);
    expect(text).toContain('그랬구나.');
    expect(actionId).toBe(id);
  });

  it('줄을 떼어 낸 자리에 빈 줄이 겹겹이 남지 않는다', () => {
    expect(splitAction('그랬구나.\n\nACTION: none\n\n오늘도 수고했어.').text).toBe('그랬구나.\n\n오늘도 수고했어.');
    expect(splitAction('그랬구나.\nACTION: do-test\n오늘도 수고했어.').text).toBe('그랬구나.\n오늘도 수고했어.');
  });

  it.each([
    ['그랬구나.\n**ACTION**: do-test', '그랬구나.', 'do-test'],
    ['그랬구나. 오늘도 수고했어. ACTION: none', '그랬구나. 오늘도 수고했어.', null],
    ['그랬구나.\n• ACTION: none', '그랬구나.', null],
    ['그랬구나.\n[ACTION: none]', '그랬구나.', null],
    ['그랬구나.\nACTION: test: stress-type', '그랬구나.', 'test:stress-type'],
  ])('꾸밈 기호를 붙이거나 문장 끝에 이어 써도 알아본다: %j', (raw, text, id) => {
    expect(splitAction(raw)).toEqual({ text, actionId: id });
  });

  it('ACTION이 다른 낱말 속에 있으면 버튼 표시가 아니다', () => {
    expect(splitAction('transaction: 1234 같은 거 말하는 거야?')).toEqual({ text: 'transaction: 1234 같은 거 말하는 거야?', actionId: null });
  });
});

describe('말풍선에 마크다운 기호가 보이지 않게', () => {
  it('굵게 표시(**)는 기호만 뗀다', () => {
    expect(plainText("'**내 마음 배터리 몇 % 남았을까?**' 해 볼래?")).toBe("'내 마음 배터리 몇 % 남았을까?' 해 볼래?");
    expect(plainText('지금은 **휴식**이 필요해')).toBe('지금은 휴식이 필요해');
  });

  it('짝이 없는 별표나 다른 글은 그대로 둔다', () => {
    expect(plainText('별 다섯 개 ★★★★★, 2*3=6')).toBe('별 다섯 개 ★★★★★, 2*3=6');
  });

  it('별표로 가린 말(개**, 시**)은 굵게 표시로 보지 않는다', () => {
    expect(plainText('팀장이 개**야, 진짜 시**')).toBe('팀장이 개**야, 진짜 시**');
  });
});

describe('오목이 대답 (모델 응답 읽기)', () => {
  const context = { note: null, nickname: null, moods: [], tests: [], answers: [], songs: [], fortune: null, messages: [] };

  it('굵게 표시와 버튼 줄을 떼고 돌려준다', async () => {
    sdk.response = { stop_reason: 'end_turn', content: [{ type: 'text', text: '지금은 **휴식**이 필요해.\nACTION: do-test' }] };
    expect(await omokReply(context, '피곤해')).toEqual({ text: '지금은 휴식이 필요해.', actionId: 'do-test' });
  });

  it('생각하다 글자 수 한도에 걸려 말이 하나도 없으면, 거절처럼 들리는 말 대신 오류로 넘긴다 (화면은 다시 말해 달라고 한다)', async () => {
    sdk.response = { stop_reason: 'max_tokens', content: [{ type: 'thinking', thinking: '', signature: '' }] };
    await expect(omokReply(context, '안녕')).rejects.toThrow();
  });

  it('거절(refusal)이면 null', async () => {
    sdk.response = { stop_reason: 'refusal', content: [] };
    expect(await omokReply(context, '안녕')).toBeNull();
  });
});

describe('오목이 기억 (모델에 넘기는 사용자 기록)', () => {
  it('닉네임·만든 노래·오늘의 오하아사를 넘긴다', () => {
    const block = memoryBlock({
      note: null,
      nickname: '동글이',
      moods: [],
      tests: [],
      answers: [],
      songs: ['2026-11-17 노래 만들기 (감정: 슬픔) · 저장 안 함'],
      fortune: '물병자리 3위(좋은 날)',
      messages: [],
    });
    expect(block).toContain('닉네임: 동글이');
    expect(block).toContain('최근 만든 노래: 2026-11-17 노래 만들기 (감정: 슬픔) · 저장 안 함');
    expect(block).toContain('오늘의 오하아사: 물병자리 3위(좋은 날)');
  });

  it('오늘 날짜를 넘겨서 기록이 언제였는지(오늘·어제) 맞게 말할 수 있다', () => {
    const block = memoryBlock({ note: null, nickname: null, moods: ['2026-11-18 비(슬픔)'], tests: [], answers: [], songs: [], fortune: null, messages: [] }, '2026-11-18');
    expect(block).toContain('오늘: 2026-11-18 (11월 18일 수요일)');
  });

  it('기록이 없으면 없다고 넘긴다', () => {
    const block = memoryBlock({ note: null, nickname: null, moods: [], tests: [], answers: [], songs: [], fortune: null, messages: [] });
    expect(block).toContain('닉네임: 모름');
    expect(block).toContain('최근 만든 노래: 없음');
    expect(block).toContain('오늘의 오하아사: 없음');
  });
});
