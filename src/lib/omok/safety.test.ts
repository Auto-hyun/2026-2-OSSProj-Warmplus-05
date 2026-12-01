import { isCrisis } from './safety';

describe('위기 표현 감지', () => {
  it('위기 표현을 찾는다', () => {
    expect(isCrisis('요즘 그냥 죽고 싶어')).toBe(true);
    expect(isCrisis('다 사라지고싶다')).toBe(true);
  });
  it('일상 표현은 넘긴다', () => {
    expect(isCrisis('배고파 죽겠어')).toBe(false);
    expect(isCrisis('오늘 좀 지쳤어')).toBe(false);
    expect(isCrisis('축구하다 자살골 넣었어')).toBe(false);
  });
  it.each(['그냥 죽어버릴까', '확 죽어 버릴래', '죽어버렸으면 좋겠어', '옥상에서 뛰어내릴까 봐', '뛰어내려 버릴 거야', '살고 싶지 않아'])(
    '끝 글자가 바뀌는 말도 찾는다: %s',
    (text) => {
      expect(isCrisis(text)).toBe(true);
    },
  );
});
