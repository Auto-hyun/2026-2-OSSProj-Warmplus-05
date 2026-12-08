// 시그니처 2: 번아웃 배터리 (단계형: a 풀충전 100% → b 절전 모드 → c 저전력 경고 → d 완전 방전).
// 답마다 한 단계에 1점, 같으면 앞(덜 지친 쪽) 단계가 나온다
import type { PsychTest } from '../tests';

export const BURNOUT_BATTERY: PsychTest = {
  id: 'burnout-battery',
  title: '내 마음 배터리 몇 % 남았을까?',
  subtitle: '쉬어도 피곤하다면, 번아웃 배터리부터 확인해 보자',
  emoji: '🔋',
  minutes: 3,
  tag: '번아웃 자가진단',
  category: 'reflect',
  thumb: '/village/tests/burnout-battery.webp',
  questions: [
    {
      text: '알람이 울렸다. 눈 뜨자마자 드는 생각은?',
      choices: [
        { label: '5분만… 아니야, 일어나자', type: 'b' },
        { label: '오, 잘 잤다! 오늘 뭐 하지', type: 'a' },
        { label: '오늘도 버텨야 하는구나', type: 'd' },
        { label: '벌써? 방금 잠든 것 같은데', type: 'c' },
      ],
    },
    {
      text: '친구가 "이번 주말에 놀자!"라고 한다',
      choices: [
        { label: '일단 "좋아"라고 하고 취소할 핑계를 생각한다', type: 'c' },
        { label: '답장할 기운이 없어서 읽고 미뤄 둔다', type: 'd' },
        { label: '좋아! 어디 갈지 내가 찾아볼게', type: 'a' },
        { label: '토요일은 좋고, 일요일은 쉴래', type: 'b' },
      ],
    },
    {
      text: '원래 좋아하던 취미(게임·드라마·운동), 요즘은?',
      choices: [
        { label: '시간 가는 줄 모르고 한다', type: 'a' },
        { label: '할 시간은 있는데 시작할 기운이 없다', type: 'c' },
        { label: '하긴 하는데 예전만큼 자주는 아니다', type: 'b' },
        { label: '내가 뭘 좋아했는지도 가물가물하다', type: 'd' },
      ],
    },
    {
      text: '주말 이틀을 푹 쉬었다. 월요일 아침 컨디션은?',
      choices: [
        { label: '쉬었는데 왜 더 피곤하지?', type: 'c' },
        { label: '그럭저럭 괜찮다', type: 'b' },
        { label: '주말이 있긴 했나 싶다', type: 'd' },
        { label: '개운! 이번 주도 해 보자', type: 'a' },
      ],
    },
    {
      text: '해야 할 일 목록을 보면 드는 기분은?',
      choices: [
        { label: '목록을 안 열어 본 지 오래됐다', type: 'd' },
        { label: '하나씩 지우는 재미가 있다', type: 'a' },
        { label: '많긴 한데 순서대로 하면 된다', type: 'b' },
        { label: '보기만 해도 숨이 막혀서 바로 닫는다', type: 'c' },
      ],
    },
    {
      text: '누가 사소한 부탁을 했다. 내 반응은?',
      choices: [
        { label: '내 일 먼저 끝내고 해 줄게', type: 'b' },
        { label: '거절할 힘도 없어서 그냥 한다… 그리고 더 지친다', type: 'd' },
        { label: '그 정도야 뭐! 바로 해 준다', type: 'a' },
        { label: '나도 모르게 짜증이 확 올라온다', type: 'c' },
      ],
    },
    {
      text: '요즘 내 밥 패턴은?',
      choices: [
        { label: '대충 때우거나 한 끼씩 건너뛴다', type: 'c' },
        { label: '규칙적이진 않아도 챙겨 먹는다', type: 'b' },
        { label: '맛있는 거 찾아 먹는 재미가 있다', type: 'a' },
        { label: '먹는 것도 귀찮아서 배고픈지도 모르겠다', type: 'd' },
      ],
    },
    {
      text: '하루 중 제일 행복한 순간은?',
      choices: [
        { label: '잘 모르겠다. 딱히 없는 것 같다', type: 'd' },
        { label: '폰 보면서 아무 생각 안 할 때', type: 'c' },
        { label: '하루 곳곳에 행복 포인트가 있다', type: 'a' },
        { label: '저녁에 씻고 누웠을 때', type: 'b' },
      ],
    },
    {
      text: '"요즘 어때?"라는 질문에 내 대답은?',
      choices: [
        { label: '"그냥 그래, 무난해"', type: 'b' },
        { label: '"응 괜찮아" (안 괜찮음)', type: 'd' },
        { label: '"좀 바빠… 정신이 없어"', type: 'c' },
        { label: '"완전 좋아! 들어 봐"', type: 'a' },
      ],
    },
    {
      text: '지금 당장 일주일 휴가가 생긴다면?',
      choices: [
        { label: '휴가가 생겨도 제대로 쉴 수 있을지 모르겠다', type: 'd' },
        { label: '반은 놀고 반은 쉬고', type: 'b' },
        { label: '여행 계획부터 세운다. 벌써 설렌다', type: 'a' },
        { label: '일단 3일은 잠만 잘 것 같다', type: 'c' },
      ],
    },
  ],
  results: [
    {
      id: 'a',
      name: '풀충전 100%',
      emoji: '🔋',
      summary: '에너지가 넘쳐서 남한테 나눠 줄 수도 있는 상태',
      description:
        '지금 마음 배터리가 꽉 찼어. 하고 싶은 게 많고 몸도 잘 따라 주는 시기지. 이럴 때 조심할 건 딱 하나, 에너지가 넘친다고 일정을 꽉꽉 채우는 거야. 풀충전일 때 쉬는 습관을 만들어 두면 배터리가 훨씬 오래 가.',
      traits: [
        '알람 한 번에 일어난다 (가끔은 알람보다 먼저)',
        '새 약속, 새 일이 귀찮기보다 설렌다',
        '"요즘 좋아 보인다"는 말을 자주 듣는다',
      ],
      tip: '좋은 날의 기분을 노래 한 곡으로 남겨 둬. 배터리가 떨어지는 날 꺼내 들으면 보조배터리가 돼 줄 거야.',
      music: { family: 'happy', style: 'fully charged, bright synth, sunny morning energy' },
      stats: { energy: 95, drive: 65, express: 60, feel: 50, ease: 60 },
      mood: 'joy',
    },
    {
      id: 'b',
      name: '절전 모드 60%',
      emoji: '🔅',
      summary: '버틸 만하지만 슬슬 에너지를 아껴 쓰기 시작한 상태',
      description:
        '아직 괜찮지만 몸이 알아서 에너지를 아끼기 시작했어. 꼭 필요한 데만 전원을 쓰는 절전 모드지. 지금 쉬어 두면 금방 다시 차오르는 단계라, 이때 챙기는 휴식이 가성비가 제일 좋아.',
      traits: [
        '약속이 취소되면 살짝 기쁘다',
        '주말 중 하루는 무조건 집에 있어야 한다',
        '해야 할 일은 하는데, 하고 싶은 일은 자꾸 미뤄진다',
      ],
      tip: '이번 주에 "아무 약속 없는 저녁" 하루를 미리 비워 둬. 절전 모드일 때 한 번 쉬는 게, 방전된 뒤 일주일 쉬는 것보다 나아.',
      music: { family: 'calm', style: 'power saving mode, soft lofi, slow warm pads' },
      stats: { energy: 70, drive: 55, express: 55, feel: 55, ease: 55 },
      mood: 'calm',
    },
    {
      id: 'c',
      name: '저전력 경고 20%',
      emoji: '🪫',
      summary: '빨간불이 깜빡이기 시작한 상태',
      description:
        '배터리에 빨간불이 들어왔어. 쉬어도 피곤한 건 게을러서가 아니라, 충전되는 것보다 쓰는 게 더 많아서야. 지금은 더 잘하려고 애쓰기보다 새는 에너지를 막는 게 먼저야. 해야 할 일 중에 안 해도 되는 걸 하나만 지워 보자.',
      traits: [
        '주말 내내 쉬었는데 월요일 아침이 더 피곤하다',
        '좋아하던 것도 귀찮아서 미뤄 둔다',
        '사소한 말에 예전보다 쉽게 욱하거나 울컥한다',
      ],
      tip: '오늘 할 일 목록에서 하나를 과감히 지워 봐. 그리고 그 시간에 15분 낮잠이나 산책. 빨간불일 땐 "더하기"보다 "빼기"가 충전이야.',
      music: { family: 'calm', style: 'low battery, gentle recharge, slow breathing ambient' },
      stats: { energy: 35, drive: 50, express: 55, feel: 55, ease: 50 },
      mood: 'tired',
    },
    {
      id: 'd',
      name: '완전 방전 0%',
      emoji: '💤',
      summary: '전원이 꺼지기 직전, 지금은 충전이 무엇보다 먼저인 상태',
      description:
        '마음 배터리가 바닥났어. 의지가 약해서가 아니라, 그동안 정말 많이 버텨 왔다는 뜻이야. 방전된 폰은 충전기에 꽂아 두는 수밖에 없듯이, 지금 너한테 필요한 것도 노력이 아니라 회복이야. 이런 상태가 2주 넘게 이어지면 학교 상담센터나 믿을 만한 사람에게 꼭 이야기해 줘.',
      traits: [
        '한 것도 없는데 지친다',
        '답장할 메시지가 쌓여 있는데 열어 보기조차 싫다',
        '"다 그만두고 싶다"는 생각이 자주 든다',
      ],
      tip: '오늘은 "해야 할 일" 대신 "안 해도 되는 일"을 정하는 날이야. 그리고 믿을 만한 한 사람에게 "나 요즘 좀 지쳤어" 한 줄만 보내 보자.',
      music: { family: 'sad', style: 'deep rest, warm blanket piano, very slow and tender' },
      stats: { energy: 20, drive: 50, express: 50, feel: 60, ease: 55 },
      mood: 'tired',
    },
  ],
};
