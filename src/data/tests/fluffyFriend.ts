// 시그니처 6: 나랑 닮은 털뭉치 친구 (a 햇살 노랑이 / b 뭉게 초록이 / c 빗방울 파랑이 / d 회오리 보라).
// 결과 화면 그림이 음악 갈래의 친구(FAMILY_FRIEND)라서 유형마다 그 친구의 갈래를 쓴다. 예전과 id·유형이 같다
import type { PsychTest } from '../tests';

export const FLUFFY_FRIEND: PsychTest = {
  id: 'fluffy-friend',
  title: '나랑 닮은 털뭉치 친구는?',
  subtitle: '오목이네 마을 친구들 중, 나랑 제일 닮은 친구를 찾아 줄게',
  emoji: '🧶',
  minutes: 3,
  tag: '마을 친구 찾기',
  category: 'light',
  thumb: '/village/tests/fluffy-friend.webp',
  questions: [
    {
      text: '오목이네 마을에 처음 놀러 갔다. 제일 먼저 하는 일은?',
      choices: [
        { label: '지도를 펴고 가 볼 곳을 전부 체크', type: 'd' },
        { label: '광장에 가서 처음 보는 친구들한테 인사', type: 'a' },
        { label: '호숫가에 앉아 물결 바라보기', type: 'c' },
        { label: '나무 그늘 벤치에 앉아 느긋하게 마을 구경', type: 'b' },
      ],
    },
    {
      text: '마을 축제 준비! 내가 맡고 싶은 역할은?',
      choices: [
        { label: '간식 테이블. 다들 편하게 먹고 가게', type: 'b' },
        { label: '총괄 기획. 처음부터 끝까지 내가 짠다', type: 'd' },
        { label: '사회자. 무대는 내 거', type: 'a' },
        { label: '방명록 꾸미기. 오늘을 기록으로 남기고 싶어', type: 'c' },
      ],
    },
    {
      text: '친구가 울면서 전화했다. 나는?',
      choices: [
        { label: '같이 울컥해서 같이 운다', type: 'c' },
        { label: '"지금 갈게! 맛있는 거 사 갈게"', type: 'a' },
        { label: '"무슨 일인데? 어떻게 해결하지?"', type: 'd' },
        { label: '"응, 천천히 말해. 다 들을게"', type: 'b' },
      ],
    },
    {
      text: '나의 주말 일정표는?',
      choices: [
        { label: '아무 계획 없음이 계획', type: 'b' },
        { label: '혼자 영화 보고, 산책하고, 일기 쓰기', type: 'c' },
        { label: '토요일도 약속, 일요일도 약속', type: 'a' },
        { label: '배우는 것, 만드는 것으로 꽉 차 있다', type: 'd' },
      ],
    },
    {
      text: '단체 사진 찍을 때 나는?',
      choices: [
        { label: '"한 장 더! 이번엔 점프!" 감독 모드', type: 'd' },
        { label: '사진보다 이 순간을 눈에 담는 중', type: 'c' },
        { label: '어디든 좋아. 비는 자리에 쏙', type: 'b' },
        { label: '맨 앞 가운데, 브이 대신 웃긴 포즈', type: 'a' },
      ],
    },
    {
      text: '나를 제일 속상하게 하는 건?',
      choices: [
        { label: '분위기가 싸해지는 것', type: 'a' },
        { label: '거의 없다. 웬만하면 넘어간다', type: 'b' },
        { label: '일이 계획대로 안 될 때', type: 'd' },
        { label: '내 마음을 몰라줄 때', type: 'c' },
      ],
    },
    {
      text: '오목이가 선물을 준다면 받고 싶은 건?',
      choices: [
        { label: '예쁜 일기장과 만년필', type: 'c' },
        { label: '헤드폰과 작업용 노트', type: 'd' },
        { label: '푹신한 쿠션과 담요', type: 'b' },
        { label: '다 같이 깔고 앉을 커다란 돗자리', type: 'a' },
      ],
    },
    {
      text: '밤에 잠들기 전 나는?',
      choices: [
        { label: '눕자마자 3초 컷', type: 'b' },
        { label: '친구랑 통화하다 잠든다', type: 'a' },
        { label: '내일 할 일 정리하다 아이디어가 떠올라 다시 일어난다', type: 'd' },
        { label: '오늘 있었던 일을 곱씹으며 천천히 잠든다', type: 'c' },
      ],
    },
    {
      text: '친구들이 나를 부르는 별명은?',
      choices: [
        { label: '갓생러', type: 'd' },
        { label: '감성 장인', type: 'c' },
        { label: '인간 비타민', type: 'a' },
        { label: '인간 쿠션', type: 'b' },
      ],
    },
    {
      text: '마을에 내 집을 짓는다면?',
      choices: [
        { label: '큰 나무 아래 해먹 걸린 집', type: 'b' },
        { label: '광장 바로 옆, 늘 문 열어 둔 집', type: 'a' },
        { label: '호숫가, 창이 큰 작은 오두막', type: 'c' },
        { label: '전망대 꼭대기, 작업실 딸린 집', type: 'd' },
      ],
    },
  ],
  results: [
    {
      id: 'a',
      name: '햇살 노랑이',
      emoji: '🌻',
      summary: '있기만 해도 주변이 환해지는 분위기 메이커',
      description:
        '노랑이는 마을에서 제일 먼저 인사하는 친구야. 너도 그렇지? 별일 없어도 사람들을 웃게 만들고, 어색한 분위기를 못 참고 먼저 말을 거는 사람. 다만 늘 밝아야 한다는 부담에 힘든 날에도 웃고 있을 때가 있어. 노랑이도 가끔은 구름 뒤에서 쉬어 간대.',
      traits: [
        '단톡방이 조용하면 먼저 말을 건다',
        '웃음소리가 커서 멀리서도 내가 온 걸 안다',
        '처음 보는 사람과도 5분이면 친해진다',
      ],
      tip: '오늘은 분위기 메이커 역할을 잠깐 내려놓고, "나 오늘은 좀 조용히 있을래"라고 말해 봐. 그래도 다들 너를 좋아해.',
      match: { good: 'b', bad: 'c' },
      music: { family: 'happy', style: 'sunny ukulele, handclaps, warm and bouncy' },
      stats: { energy: 85, drive: 55, express: 95, feel: 45, ease: 50 },
    },
    {
      id: 'b',
      name: '뭉게 초록이',
      emoji: '🌿',
      summary: '곁에만 있어도 마음이 편해지는 쿠션 같은 친구',
      description:
        '초록이는 마을의 나무 그늘 같은 친구야. 너도 큰 소리를 내지 않아도 사람들이 자꾸 곁에 머물고 싶어 하는 사람이지. 웬만한 일엔 흔들리지 않는 게 장점이지만, 남에게 맞춰 주다 보면 정작 네가 원하는 걸 놓칠 때가 있어.',
      traits: [
        '친구들 고민 상담 1순위',
        '"아무 데나 괜찮아"가 진심인 사람',
        '마지막으로 화낸 게 언제인지 기억이 안 난다',
      ],
      tip: '이번 주엔 메뉴든 장소든 하나는 꼭 "나는 이게 좋아"라고 먼저 골라 봐. 초록이의 취향을 궁금해하는 사람도 많아.',
      match: { good: 'c', bad: 'd' },
      music: { family: 'calm', style: 'forest breeze, soft piano, gentle and spacious' },
      stats: { energy: 45, drive: 35, express: 50, feel: 50, ease: 95 },
    },
    {
      id: 'c',
      name: '빗방울 파랑이',
      emoji: '💧',
      summary: '마음이 깊고 여운이 긴 감성 담당',
      description:
        '파랑이는 비 오는 날을 좋아하는 친구야. 너도 남들보다 조금 더 깊게 느끼고, 오래 기억하는 사람이지. 그래서 누구보다 다른 사람 마음을 잘 알아주지만, 정작 네 마음은 혼자 오래 품고 있을 때가 많아.',
      traits: [
        '영화 엔딩 크레딧까지 다 보고 일어난다',
        '친구의 작은 표정 변화도 금방 알아챈다',
        '오래된 사진이나 편지를 못 버린다',
      ],
      tip: '요즘 마음에 오래 남아 있는 장면 하나를 오목이한테 들려줘. 말로 꺼내면 파랑이 마음도 한결 가벼워져.',
      match: { good: 'b', bad: 'a' },
      music: { family: 'sad', style: 'raindrops on window, soft piano, warm cello' },
      stats: { energy: 25, drive: 35, express: 35, feel: 95, ease: 50 },
    },
    {
      id: 'd',
      name: '회오리 보라',
      emoji: '🌀',
      summary: '머리도 몸도 쉬지 않고 도는 열정 가득 친구',
      description:
        '보라는 마을에서 제일 바쁜 친구야. 헤드폰을 끼고 늘 뭔가를 만들고 있지. 너도 하고 싶은 게 많고, 머릿속이 늘 돌아가는 사람이야. 그 에너지로 많은 걸 이뤄 내지만, 회오리가 너무 오래 돌면 어지러워지는 법. 가끔은 회전을 멈추는 시간이 필요해.',
      traits: [
        '브라우저 탭 20개, 할 일 5개를 동시에 띄워 둔다',
        '아이디어는 샤워할 때 제일 많이 떠오른다',
        '쉬는 날에도 뭔가를 배우거나 만들고 있다',
      ],
      tip: '오늘 밤엔 폰을 다른 방에 두고 10분만 아무것도 안 해 봐. 보라도 회오리를 멈춰야 다음 바람을 탈 수 있거든.',
      match: { good: 'a', bad: 'b' },
      music: { family: 'stress', style: 'whirlwind synth, steady drums, focused and driving' },
      stats: { energy: 65, drive: 95, express: 40, feel: 30, ease: 25 },
    },
  ],
};
