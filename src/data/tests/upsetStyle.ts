// 시그니처 4: 서운할 때 감정 표현 유형 (a 직진 고백 / b 참다가 폭발 / c 눈치 게임 / d 혼자 삭이는 금고)
import type { PsychTest } from '../tests';

export const UPSET_STYLE: PsychTest = {
  id: 'upset-style',
  title: '서운할 때 나는 어떤 타입?',
  subtitle: '"아니 괜찮아"의 진짜 뜻, 이번에 들켜 보자',
  emoji: '🥺',
  minutes: 3,
  tag: '우정·연애',
  category: 'light',
  thumb: '/village/tests/upset-style.webp',
  questions: [
    {
      text: '친구가 약속에 30분 늦었는데 사과가 대충이다. 나는?',
      choices: [
        { label: '"괜찮아" 하고 넘기는데, 이런 게 쌓이면 언젠가 터진다', type: 'b' },
        { label: '말은 안 하는데 그날 리액션이 확 줄어든다', type: 'c' },
        { label: '"30분은 좀 아니지~" 웃으면서 바로 말한다', type: 'a' },
        { label: '그냥 넘기고, 다음 약속을 덜 잡게 된다', type: 'd' },
      ],
    },
    {
      text: '나만 빼고 약속을 잡은 걸 알았다',
      choices: [
        { label: '단톡방에서 조용해진다. 알아채 주길 바라면서', type: 'c' },
        { label: '"나는 왜 안 불렀어?" 바로 물어본다', type: 'a' },
        { label: '그럴 수도 있지… 하고 혼자 정리한다', type: 'd' },
        { label: '한 번은 참는다. 근데 두 번째면 얘기가 다르다', type: 'b' },
      ],
    },
    {
      text: '서운할 때 내 카톡 스타일은?',
      choices: [
        { label: '답장은 하는데 먼저 연락은 안 한다', type: 'd' },
        { label: '평소처럼 보내다가 어느 날 장문이 나간다', type: 'b' },
        { label: '평소랑 똑같다. 할 말은 말로 하니까', type: 'a' },
        { label: '"ㅇㅇ" "그래" 단답에 이모티콘 실종', type: 'c' },
      ],
    },
    {
      text: '"너 혹시 나한테 서운한 거 있어?"라고 물으면?',
      choices: [
        { label: '"응, 사실 그거 좀 서운했어" 바로 말한다', type: 'a' },
        { label: '"아니 괜찮아" (안 괜찮음. 한 번 더 물어봐 주길 바람)', type: 'c' },
        { label: '"아니 없어" (진짜 말할 생각 없음)', type: 'd' },
        { label: '"아니 없어"… 했다가 나중에 한꺼번에 다 말한다', type: 'b' },
      ],
    },
    {
      text: '서운한 마음이 제일 오래 가는 건 언제?',
      choices: [
        { label: '티를 냈는데 상대가 끝까지 모를 때', type: 'c' },
        { label: '오래 가진 않는다. 그냥 마음이 조금 멀어질 뿐', type: 'd' },
        { label: '참다가 터뜨린 뒤, 내가 너무했나 싶을 때', type: 'b' },
        { label: '말했는데 상대가 대수롭지 않게 넘길 때', type: 'a' },
      ],
    },
    {
      text: '친구(연인)와 다툰 다음 날, 나는?',
      choices: [
        { label: '어제 너무 퍼부었나 싶어 이불을 찬다', type: 'b' },
        { label: '먼저 "어제 얘기 마저 하자"라고 연락한다', type: 'a' },
        { label: '아무 일 없었던 것처럼 행동한다', type: 'd' },
        { label: '상대가 먼저 연락하나 폰만 본다', type: 'c' },
      ],
    },
    {
      text: '내 서운함 그릇은?',
      choices: [
        { label: '투명한 유리컵. 차오르는 게 겉으로 다 보인다', type: 'c' },
        { label: '큰 항아리. 넘칠 때까지 모르다가 한 번에 쏟아진다', type: 'b' },
        { label: '바닥 없는 우물. 어디로 흘러가는지 나도 모른다', type: 'd' },
        { label: '작은 컵. 차면 바로바로 비운다', type: 'a' },
      ],
    },
    {
      text: '친구가 내 생일을 까먹었다',
      choices: [
        { label: '"야! 내 생일 어제였거든!" 바로 말하고 웃어넘긴다', type: 'a' },
        { label: '"그럴 수 있지" 하고 나도 기대를 조금 내려놓는다', type: 'd' },
        { label: '프로필 사진을 생일 케이크로 슬쩍 바꿔 둔다', type: 'c' },
        { label: '괜찮은 척하다가 몇 달 뒤 싸울 때 튀어나온다', type: 'b' },
      ],
    },
    {
      text: '서운함을 바로 말 못 하는 진짜 이유는?',
      choices: [
        { label: '이 정도로 말하면 쪼잔해 보일까 봐', type: 'b' },
        { label: '말해도 달라지지 않을 것 같아서', type: 'd' },
        { label: '말 안 해도 알아줬으면 해서', type: 'c' },
        { label: '없다. 말 못 할 이유가 뭐가 있어?', type: 'a' },
      ],
    },
    {
      text: '서운함이 풀리는 순간은?',
      choices: [
        { label: '상대가 먼저 알아채고 물어봐 줄 때', type: 'c' },
        { label: '실컷 쏟아 내고 진심 어린 사과를 받을 때', type: 'b' },
        { label: '말하고 사과받으면 그 자리에서 끝', type: 'a' },
        { label: '시간이 지나면 저절로… 아니면 그냥 멀어진다', type: 'd' },
      ],
    },
  ],
  results: [
    {
      id: 'a',
      name: '직진 고백형',
      emoji: '🚀',
      summary: '서운한 건 그날 바로, 말로 꺼내야 풀리는 타입',
      description:
        '너는 서운함을 쌓아 두지 않는 사람이야. 말해야 풀리고, 말하고 나면 진짜로 끝이지. 관계를 오래 건강하게 지키는 최고의 습관이지만, 상대에 따라선 "갑자기?" 하고 당황할 수도 있어. 타이밍과 말투만 살짝 고르면 완벽해.',
      traits: [
        '"나 아까 그거 좀 서운했어"를 그날 안에 말한다',
        '말하고 나면 진짜 깔끔하게 잊는다',
        '돌려 말하는 사람이 제일 답답하다',
      ],
      tip: '서운함을 말할 땐 "너는 왜 그래?" 대신 "나는 이래서 서운했어"로 시작해 봐. 같은 말도 싸움이 아니라 대화가 돼.',
      match: { good: 'c', bad: 'd' },
      music: { family: 'happy', style: 'honest and clear, bright piano pop, light and open' },
      stats: { energy: 70, drive: 75, express: 95, feel: 30, ease: 65 },
    },
    {
      id: 'b',
      name: '참다가 폭발형',
      emoji: '🌋',
      summary: '참고 참다가 어느 날 한 번에 터지는 타입',
      description:
        '너는 웬만한 서운함은 꾹 참는 착한 사람이야. 문제는 참은 만큼 쌓인다는 거지. 상대는 그동안 몰랐으니 갑자기 터진 너를 보고 놀라고, 너는 "그동안 참았는데!" 하고 더 서운해져. 작은 서운함을 작을 때 말하는 연습이 필요해.',
      traits: [
        '처음엔 "괜찮아" 하고 넘긴다. 두 번째도. 세 번째도…',
        '터질 땐 석 달 전 일까지 같이 소환된다',
        '터지고 나면 "내가 너무했나" 하고 혼자 후회한다',
      ],
      tip: '서운함에 점수를 매겨 봐. 10점 만점에 3점일 때 말하기! "이 정도로 말하긴 좀…" 싶은 바로 그때가 말할 타이밍이야.',
      match: { good: 'a', bad: 'd' },
      music: { family: 'stress', style: 'pressure building then release, big drums, cathartic' },
      stats: { energy: 60, drive: 55, express: 55, feel: 70, ease: 30 },
    },
    {
      id: 'c',
      name: '눈치 게임형',
      emoji: '🕵️',
      summary: '말은 안 하지만 온몸으로 티를 내는 타입',
      description:
        '너는 서운함을 말 대신 분위기로 보내는 사람이야. 이모티콘이 사라지고, 답장이 느려지고, 말끝이 짧아지지. 눈치 빠른 사람은 알아채지만, 대부분은 "왜 저러지?" 하고 헷갈려. 알아주길 기다리는 시간만큼 너만 더 서운해지니까, 힌트 대신 정답을 알려 주자.',
      traits: [
        '서운하면 답장이 "ㅇㅇ", "그래"로 짧아진다',
        '"무슨 일 있어?"에 "아니 괜찮아"라고 답한다 (안 괜찮음)',
        '상대가 알아서 눈치채 주길 바란다',
      ],
      tip: '"아니 괜찮아" 대신 "사실 좀 서운했는데, 얘기해도 돼?"라고 딱 한 번만 말해 봐. 생각보다 상대는 정말 몰랐던 경우가 훨씬 많아.',
      match: { good: 'a', bad: 'b' },
      music: { family: 'calm', style: 'unspoken feelings, soft muted keys, quiet afternoon' },
      stats: { energy: 50, drive: 40, express: 45, feel: 60, ease: 55 },
    },
    {
      id: 'd',
      name: '혼자 삭이는 금고형',
      emoji: '🔒',
      summary: '서운함을 혼자 소화하고 조용히 거리를 두는 타입',
      description:
        '너는 서운함을 마음속 금고에 넣고 혼자 소화하는 사람이야. 싸우는 게 싫고, 굳이 분위기를 깨고 싶지 않아서지. 덕분에 겉으로는 늘 평화롭지만, 금고가 꽉 차면 어느 날 조용히 관계에서 한 발 물러나 버려. 상대는 이유도 모른 채 멀어지게 되고.',
      traits: [
        '서운한 일이 있어도 상대는 끝까지 모른다',
        '말하는 대신 마음속 거리를 한 칸 넓힌다',
        '"말해 봤자 뭐 해" 하고 혼자 정리하는 게 편하다',
      ],
      tip: '정말 소중한 사람한테만큼은 금고를 한 번 열어 봐. "그때 사실 좀 서운했어"라고 지나간 일처럼 가볍게 꺼내는 것부터 시작해도 충분해.',
      match: { good: 'c', bad: 'a' },
      music: { family: 'sad', style: 'locked heart, lonely cello, slow and gentle' },
      stats: { energy: 40, drive: 50, express: 25, feel: 60, ease: 70 },
    },
  ],
};
