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
  it.each(['죽 고 싶 어', '이제 그만 살고 싶어', '그냥 없어지고 싶어', '죽고만 싶다', '삶을 끝내고 싶어', '투신하고 싶어'])(
    '띄어 쓰거나 다르게 말해도 찾는다: %s',
    (text) => {
      expect(isCrisis(text)).toBe(true);
    },
  );
  it.each([
    '옷 그만 사고 싶어',
    '과제 끝내고 싶어',
    '그 사람한테 목매고 싶지 않아',
    '성적에 목매달고 있어',
    '배고파서 냉장고 뒤지고 싶다',
    // 띄어쓰기를 지우면 앞뒤 낱말이 붙어 위기 낱말이 생기는 말
    '혼자 살아서 좀 외로워',
    '자취하면서 혼자 살고 있어',
    '과자 살래',
    '친구가 같이 놀자 해서 나갔어',
    '자 해보자',
    '친구 말투 신경 쓰여',
  ])(
    '비슷하지만 일상인 말은 넘긴다: %s',
    (text) => {
      expect(isCrisis(text)).toBe(false);
    },
  );
});
