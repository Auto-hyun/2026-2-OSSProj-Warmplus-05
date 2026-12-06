// 시그니처 1: 스트레스 반응 유형 (a 폭주 기관차 / b 동굴 잠수 / c 보상 소비 / d 속앓이 곱씹기)
import type { PsychTest } from '../tests';

export const STRESS_TYPE: PsychTest = {
  id: 'stress-type',
  title: '나의 스트레스 반응 유형',
  subtitle: '멘탈이 털리는 순간, 숨겨 둔 진짜 내 모습이 나온다',
  emoji: '🔥',
  minutes: 3,
  tag: '공감 주의',
  category: 'reflect',
  thumb: '/village/tests/stress-type.webp',
  questions: [
    {
      text: '과제(일) 마감이 내일인데 아직 반도 못 했다. 지금 나는?',
      choices: [
        { label: '에너지 드링크 따고 밤샐 각오. 오늘 끝낸다', type: 'a' },
        { label: '편의점부터 간다. 당 없인 아무것도 못 해', type: 'c' },
        { label: '일단 폰 끄고 눕는다. 자고 일어나서 생각하자', type: 'b' },
        { label: '책상엔 앉았는데 "망하면 어떡하지"만 30분째', type: 'd' },
      ],
    },
    {
      text: '단톡방에 내 실수가 올라왔다. 그날 밤 나는?',
      choices: [
        { label: '누우면 그 장면이 자동 재생된다', type: 'd' },
        { label: '바로 수습 계획 세우고 실행. 해결해야 잠이 온다', type: 'a' },
        { label: '"오늘 같은 날은 먹어야 돼" 야식 주문 완료', type: 'c' },
        { label: '단톡방 알림 끄고 오늘은 세상과 단절', type: 'b' },
      ],
    },
    {
      text: '스트레스 받을 때 내 폰에 제일 오래 켜져 있는 앱은?',
      choices: [
        { label: '배달 앱, 쇼핑 앱 장바구니', type: 'c' },
        { label: '없음. 폰을 뒤집어 놓는다', type: 'b' },
        { label: '캘린더·할 일 앱. 계획을 다시 짠다', type: 'a' },
        { label: '메모장. 하고 싶은 말을 썼다 지웠다', type: 'd' },
      ],
    },
    {
      text: '친구가 "요즘 왜 이렇게 연락이 없어?"라고 묻는다. 사실은…',
      choices: [
        { label: '바빴어… 진짜 숨 쉴 틈도 없었어', type: 'a' },
        { label: '연락하려다가 "괜히 부담 주나" 싶어서 말았어', type: 'd' },
        { label: '동굴에 들어가 있었어. 이제 막 나왔어', type: 'b' },
        { label: '연락은 못 했는데 택배는 매일 받았어', type: 'c' },
      ],
    },
    {
      text: '스트레스가 몸으로 올 때 나는?',
      choices: [
        { label: '갑자기 단 거, 매운 게 미친 듯이 당긴다', type: 'c' },
        { label: '잠이 쏟아진다. 12시간도 잘 수 있다', type: 'b' },
        { label: '잠이 안 온다. 새벽까지 천장만 본다', type: 'd' },
        { label: '어깨가 돌처럼 굳고, 다 끝나면 꼭 몸살이 난다', type: 'a' },
      ],
    },
    {
      text: '누가 "스트레스 받을 땐 좀 쉬어"라고 하면 드는 생각은?',
      choices: [
        { label: '그래서 지금 쉬는 중이니까 아무도 날 찾지 마', type: 'b' },
        { label: '쉬면 일이 쌓이잖아… 그게 더 스트레스야', type: 'a' },
        { label: '쉬어도 머리가 계속 돌아가는 걸 어떡해', type: 'd' },
        { label: '쉬는 김에 맛있는 거 먹으러 가자는 거지?', type: 'c' },
      ],
    },
    {
      text: '시험(프로젝트)이 끝난 날 밤, 나는?',
      choices: [
        { label: '"그 문제 그렇게 쓸걸" 답을 다시 맞춰 본다', type: 'd' },
        { label: '고생한 나에게 선물. 오늘은 플렉스', type: 'c' },
        { label: '끝난 김에 밀린 다른 일까지 처리한다', type: 'a' },
        { label: '20시간 수면 예약. 깨우지 마세요', type: 'b' },
      ],
    },
    {
      text: '스트레스 받은 날, 내 방 상태는?',
      choices: [
        { label: '불 꺼진 방, 이불 속 동굴 완성', type: 'b' },
        { label: '오히려 청소를 한다. 정리하면 개운해서', type: 'a' },
        { label: '겉보기엔 멀쩡. 머릿속만 엉망', type: 'd' },
        { label: '택배 상자와 배달 용기가 쌓여 간다', type: 'c' },
      ],
    },
    {
      text: '힘들 때 친구가 해 주면 제일 고마운 건?',
      choices: [
        { label: '"맛있는 거 먹으러 가자!" 하고 불러 주기', type: 'c' },
        { label: '내 얘기를 끝까지 들어 주기', type: 'd' },
        { label: '일을 덜어 주거나 같이 해치워 주기', type: 'a' },
        { label: '아무것도 묻지 않고 기다려 주기', type: 'b' },
      ],
    },
    {
      text: '스트레스가 다 풀렸다는 신호는?',
      choices: [
        { label: '카톡 답장을 다시 하기 시작한다', type: 'b' },
        { label: '배달 앱 대신 냉장고 반찬을 꺼낸다', type: 'c' },
        { label: '할 일 목록에 남은 게 하나도 없다', type: 'a' },
        { label: '자기 전에 그 일이 더는 떠오르지 않는다', type: 'd' },
      ],
    },
  ],
  results: [
    {
      id: 'a',
      name: '폭주 기관차형',
      emoji: '🚂',
      summary: '스트레스를 받으면 오히려 더 달려서 끝내 버리는 타입',
      description:
        '스트레스를 연료로 쓰는 사람이야. 문제를 미뤄 두면 더 불안해서, 차라리 정면으로 달려가 끝내 버리지. 덕분에 결과는 잘 내지만 브레이크 없이 달리다 보니 마음보다 몸이 먼저 신호를 보내. 다 끝낸 뒤 갑자기 텅 빈 느낌이 온다면, 그게 바로 쉬라는 신호야.',
      traits: [
        '할 일 목록부터 쓰고, 하나씩 지울 때 숨통이 트인다',
        '"일단 끝내 놓고 쉬자"가 입버릇인데 끝나면 다음 일이 와 있다',
        '밤새 해치우고 다음 날 몸살 나는 게 국룰',
        '누가 "좀 쉬어"라고 하면 그게 더 스트레스',
      ],
      tip: '일정표에 "아무것도 안 하기 15분"을 진짜 일정처럼 적어 둬. 달리는 사람한테는 쉬는 것도 할 일 목록에 있어야 지켜지거든.',
      match: { good: 'c', bad: 'b' },
      music: { family: 'stress', style: 'driving drums, fast band rock, cathartic release' },
      stats: { energy: 80, drive: 95, express: 65, feel: 35, ease: 20 },
    },
    {
      id: 'b',
      name: '동굴 잠수형',
      emoji: '🐢',
      summary: '일단 세상과 연결을 끊고 혼자 회복하는 타입',
      description:
        '스트레스를 받으면 배터리를 아끼려고 전원을 꺼 버리는 타입이야. 사람이 싫어서가 아니라, 혼자 있어야 머리가 정리되거든. 다시 나타날 땐 꽤 멀쩡해져 있어서 주변은 "그동안 뭐 했어?" 하고 놀라지. 다만 잠수가 길어지면 걱정하는 사람이 생기니까, 동굴 문 앞에 쪽지 하나만 붙여 두자.',
      traits: [
        '힘들면 카톡 알림부터 끄고 이불 속으로 들어간다',
        '"괜찮아?" 연락이 와도 답장은 사흘 뒤',
        '실컷 자고 나면 아무 일 없던 듯 돌아온다',
        '잠수 중에도 사실 메시지는 다 읽고 있다',
      ],
      tip: '잠수하기 전에 딱 한 사람한테만 "나 며칠 조용히 충전하고 올게"라고 보내 둬. 걱정은 줄고, 혼자 있는 시간은 더 편해져.',
      match: { good: 'd', bad: 'a' },
      music: { family: 'calm', style: 'quiet room, soft ambient pads, slow and safe' },
      stats: { energy: 35, drive: 35, express: 45, feel: 60, ease: 90 },
    },
    {
      id: 'c',
      name: '보상 소비형',
      emoji: '🍗',
      summary: '"오늘 고생했으니까"로 맛있는 것과 장바구니에 위로받는 타입',
      description:
        '스트레스를 받으면 일단 나에게 선물부터 주는 타입이야. 맛있는 거 한 입, 귀여운 거 하나로 기분을 금방 끌어올리는 회복력이 장점이지. 다만 보상이 매번 같은 방식이면 지갑과 위장이 먼저 지쳐. 돈 안 드는 보상 메뉴도 몇 개 만들어 두면 훨씬 오래 가.',
      traits: [
        '스트레스 받은 날은 배달 앱 메뉴판을 정독한다',
        '장바구니에 담기만 해도 기분이 30% 회복된다',
        '"오늘 같은 날은 먹어야 돼"가 세상에서 제일 설득력 있는 말',
        '택배 뜯는 순간 그날의 고생을 잊는다',
      ],
      tip: '"돈 안 드는 보상" 3개를 메모장에 적어 둬. 좋아하는 노래 크게 틀기, 따뜻한 물로 오래 샤워하기 같은 거. 배달 앱 열기 전에 이 메모를 먼저 열어 보기!',
      match: { good: 'a', bad: 'd' },
      music: { family: 'happy', style: 'bouncy funk groove, cheerful brass, treat yourself' },
      stats: { energy: 70, drive: 50, express: 70, feel: 35, ease: 80 },
    },
    {
      id: 'd',
      name: '속앓이 곱씹기형',
      emoji: '🌀',
      summary: '겉은 멀쩡한데 속으로 같은 장면을 백 번 돌려 보는 타입',
      description:
        '스트레스를 밖으로 내보내지 않고 속에서 조용히 곱씹는 타입이야. 생각이 깊고 세심해서 같은 실수를 잘 안 하지만, 머릿속 재생 버튼이 잘 안 꺼지는 게 문제지. 생각은 머릿속에 있을 때 제일 크게 들려. 밖으로 꺼내 적는 순간, 생각보다 작다는 걸 알게 될 거야.',
      traits: [
        '누워서 낮에 한 말을 다시 재생하며 이불을 찬다',
        '"그때 이렇게 말할걸" 하고 대사를 혼자 고쳐 쓴다',
        '남들은 내가 스트레스 받은 줄도 모른다',
        '새벽 2시에 갑자기 5년 전 일이 떠오른다',
      ],
      tip: '자기 전에 머릿속에 맴도는 문장을 메모장에 그대로 적어 봐. 적은 건 내일의 나한테 맡기고, 오늘은 거기까지만.',
      match: { good: 'b', bad: 'c' },
      music: { family: 'sad', style: 'late night piano, soft rain, gentle strings' },
      stats: { energy: 35, drive: 40, express: 40, feel: 90, ease: 30 },
    },
  ],
};
