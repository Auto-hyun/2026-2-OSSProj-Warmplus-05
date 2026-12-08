// 시그니처 3: 위로 언어 (a 말 한마디 / b 곁에 있어 주기 / c 해결사 / d 혼자 둬 주기).
// 예전 '나의 위로 취향'(comfort-taste)과 유형 순서가 같아서 id를 이어 쓴다: 지난 기록도 같은 유형으로 보인다
import type { PsychTest } from '../tests';

export const COMFORT_LANGUAGE: PsychTest = {
  id: 'comfort-taste',
  title: '나의 위로 언어 테스트',
  subtitle: '힘들 때 듣고 싶은 말은 사람마다 달라. 나는 어떤 위로에 녹을까?',
  emoji: '🫂',
  minutes: 3,
  tag: '친구랑 같이 해 보기',
  category: 'light',
  thumb: '/village/tests/comfort-taste.webp',
  questions: [
    {
      text: '시험(면접)을 망쳤다. 친구가 해 줬으면 하는 건?',
      choices: [
        { label: '말없이 와서 떡볶이 같이 먹어 주기', type: 'b' },
        { label: '"진짜 고생 많았어. 너 열심히 한 거 내가 알아"', type: 'a' },
        { label: '오늘은 그냥 연락 없이 두기', type: 'd' },
        { label: '"다음엔 이렇게 해 보자" 같이 전략 짜 주기', type: 'c' },
      ],
    },
    {
      text: '울적한 날 밤, 친구한테 카톡이 왔다. 제일 반가운 메시지는?',
      choices: [
        { label: '"그 일 내가 알아봤는데, 이렇게 하면 될 것 같아"', type: 'c' },
        { label: '"답장 안 해도 돼, 푹 쉬어"', type: 'd' },
        { label: '"오늘 많이 힘들었지? 너 진짜 잘 버티고 있어"', type: 'a' },
        { label: '"지금 나와! 집 앞이야"', type: 'b' },
      ],
    },
    {
      text: '하소연하는데 친구가 이러면 서운하다',
      choices: [
        { label: '공감만 하고 아무 방법도 안 알려 줄 때', type: 'c' },
        { label: '"그럴 수도 있지" 하고 대충 넘길 때', type: 'a' },
        { label: '바쁘다고 나중에 얘기하자고 할 때', type: 'b' },
        { label: '내가 말하기도 전에 꼬치꼬치 캐물을 때', type: 'd' },
      ],
    },
    {
      text: '친구가 힘들다고 연락했다. 나도 모르게 하는 행동은?',
      choices: [
        { label: '"얘기하고 싶을 때 말해" 하고 기다린다', type: 'd' },
        { label: '"어디야? 내가 갈게"', type: 'b' },
        { label: '긴 답장을 정성껏 쓴다', type: 'a' },
        { label: '검색해서 해결 방법부터 보내 준다', type: 'c' },
      ],
    },
    {
      text: '위로받은 기억 중 가장 오래 남은 건?',
      choices: [
        { label: '누군가 써 준 손편지 속 한 문장', type: 'a' },
        { label: '내가 못 하던 걸 대신 해결해 준 사람', type: 'c' },
        { label: '아무 말 없이 옆에 앉아 있던 친구', type: 'b' },
        { label: '내가 먼저 말할 때까지 연락 없이 기다려 준 사람', type: 'd' },
      ],
    },
    {
      text: '아파서 누워 있을 때 제일 고마운 사람은?',
      choices: [
        { label: '찾아와서 옆에 있어 주는 사람', type: 'b' },
        { label: '푹 자게 조용히 해 주는 사람', type: 'd' },
        { label: '병원 예약하고 약까지 챙겨 주는 사람', type: 'c' },
        { label: '"많이 아파? 무리하지 마" 걱정해 주는 사람', type: 'a' },
      ],
    },
    {
      text: '힘든 일이 생기면 나는 보통',
      choices: [
        { label: '어떻게 해결할지 정해져야 잠이 온다', type: 'c' },
        { label: '누군가에게 털어놓아야 마음이 풀린다', type: 'a' },
        { label: '혼자 정리가 끝나야 말을 꺼낼 수 있다', type: 'd' },
        { label: '누구든 곁에 있으면 버틸 만하다', type: 'b' },
      ],
    },
    {
      text: '생일 선물로 제일 좋은 건?',
      choices: [
        { label: '같이 보낸 하루 그 자체', type: 'b' },
        { label: '정성 가득한 손편지', type: 'a' },
        { label: '"혼자 푹 쉬어" 하고 보내 준 쉼 선물', type: 'd' },
        { label: '마침 딱 필요했던 실용템', type: 'c' },
      ],
    },
    {
      text: '"힘내!"라는 말을 들으면?',
      choices: [
        { label: '조용히 혼자 힘낼게…', type: 'd' },
        { label: '말보다 옆에 있어 주면 좋겠다', type: 'b' },
        { label: '고맙지만 내 마음을 알아준 건 아닌 것 같아 아쉽다', type: 'a' },
        { label: '힘낼 방법을 같이 알려 주면 좋겠다', type: 'c' },
      ],
    },
    {
      text: '고민 상담하기 제일 편한 곳은?',
      choices: [
        { label: '노트 펴 놓은 카페 테이블', type: 'c' },
        { label: '새벽의 긴 카톡창', type: 'a' },
        { label: '그냥 내 방. 혼자 생각할래', type: 'd' },
        { label: '같이 걷는 밤 산책길', type: 'b' },
      ],
    },
  ],
  results: [
    {
      id: 'a',
      name: '말 한마디형',
      emoji: '💬',
      summary: '"고생했어" 한마디에 마음이 사르르 녹는 타입',
      description:
        '너한테 위로는 "말"로 완성돼. 해결책이나 선물보다, 내 마음을 정확히 알아봐 주는 문장 하나가 제일 오래 남지. 그래서 대충 던진 "힘내!"에는 오히려 서운해지기도 해. 아마 너도 다른 사람한테 다정한 말을 잘 건네는 사람일 거야.',
      traits: [
        '"힘내"보다 "많이 힘들었지"가 백 배 더 위로된다',
        '받은 위로 카톡을 캡처해서 저장해 둔다',
        '내 마음을 정확히 말로 짚어 주면 울컥한다',
      ],
      tip: '친한 친구한테 "나는 힘들 때 해결책보다 \'고생했다\'는 말이 제일 좋더라"라고 미리 알려 줘. 위로도 취향을 알아야 잘 줄 수 있거든.',
      match: { good: 'b', bad: 'c' },
      music: { family: 'sad', style: 'warm words, gentle piano ballad, tender strings' },
      stats: { energy: 55, drive: 45, express: 90, feel: 70, ease: 40 },
    },
    {
      id: 'b',
      name: '곁에 있어 주기형',
      emoji: '🫂',
      summary: '말 없어도 옆에 있어 주는 온기가 최고의 위로인 타입',
      description:
        '너한테 위로는 "함께 있는 시간"이야. 꼭 무슨 말을 하지 않아도, 옆에서 같이 걷고 같이 먹어 주는 사람이 있으면 마음이 풀리지. 혼자 있으면 생각이 커지지만, 누군가 곁에 있으면 같은 고민도 작아 보이거든.',
      traits: [
        '말로 하는 위로보다 같이 밥 먹어 주는 게 더 좋다',
        '친구 집에서 각자 폰만 해도 위로가 된다',
        '전화보다 "나 지금 갈게"가 제일 감동',
      ],
      tip: '힘든 날엔 "얘기 좀 들어 줘" 대신 "그냥 같이 있을래?"라고 말해 봐. 너한테 필요한 건 대화보다 곁이라는 걸 친구도 알게 될 거야.',
      match: { good: 'a', bad: 'd' },
      music: { family: 'calm', style: 'side by side, soft acoustic guitar, cozy evening' },
      stats: { energy: 50, drive: 40, express: 55, feel: 85, ease: 55 },
    },
    {
      id: 'c',
      name: '해결사형',
      emoji: '🛠️',
      summary: '진짜 도움이 되는 행동 하나가 백 마디 말보다 위로인 타입',
      description:
        '너한테 위로는 "문제가 실제로 가벼워지는 것"이야. 마음을 알아주는 것도 좋지만, 결국 상황이 나아져야 속이 풀리지. 그래서 같이 방법을 찾아 주는 친구, 할 일을 하나 덜어 주는 친구가 제일 고마워. 다만 해결이 안 되는 일도 있으니, 그럴 땐 그냥 들어 주는 위로도 받아 줘.',
      traits: [
        '하소연하다가 결국 "그래서 어떻게 하지?"로 끝난다',
        '공감만 계속 들으면 오히려 답답하다',
        '같이 방법을 찾아 주거나 기프티콘을 보내 주면 감동한다',
      ],
      tip: '고민을 털어놓을 때 처음부터 "같이 방법 좀 찾아 줘"라고 말해 봐. 상대가 공감만 하다 끝나는 일이 확 줄어들 거야.',
      match: { good: 'd', bad: 'a' },
      music: { family: 'happy', style: 'problem solved, upbeat acoustic, light and hopeful' },
      stats: { energy: 65, drive: 90, express: 45, feel: 30, ease: 35 },
    },
    {
      id: 'd',
      name: '혼자 둬 주기형',
      emoji: '🚪',
      summary: '일단 혼자 정리할 시간을 주는 게 최고의 배려인 타입',
      description:
        '너한테 위로는 "기다려 주는 것"이야. 힘든 일이 생기면 일단 혼자 정리할 시간이 필요하고, 정리가 끝나야 말이 나와. 그래서 섣불리 다가오는 위로보다 "필요하면 말해" 하고 문을 열어 두는 사람이 제일 고맙지. 다만 혼자 너무 오래 버티지는 말기!',
      traits: [
        '힘들 때 "괜찮아?" 연락이 오면 고마우면서도 부담스럽다',
        '다 정리하고 나서야 "사실 그때 힘들었어"라고 말한다',
        '내가 먼저 말을 꺼낼 때까지 기다려 주는 게 최고의 위로',
      ],
      tip: '친구한테 "나는 힘들면 좀 조용해지는데, 너 싫어서가 아니야"라고 미리 말해 둬. 그 한마디면 서로 오해할 일이 확 줄어.',
      match: { good: 'c', bad: 'b' },
      music: { family: 'stress', style: 'headphones on, lofi beats, rain outside, slowly unwinding' },
      stats: { energy: 50, drive: 45, express: 30, feel: 35, ease: 90 },
    },
  ],
};
