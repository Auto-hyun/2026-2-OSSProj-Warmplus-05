// 시그니처 5: 내 인생 BGM 장르 (a 청량 시티팝 / b 로파이 카페 재즈 / c 새벽 감성 발라드 / d 질주하는 밴드 록).
// 예전 '내 인생 BGM 찾기'(life-bgm)와 유형별 음악 갈래가 같아서 id를 이어 쓴다
import type { PsychTest } from '../tests';

export const LIFE_BGM: PsychTest = {
  id: 'life-bgm',
  title: '내 인생 BGM 장르 테스트',
  subtitle: '내 일상에 배경음악이 깔린다면, 지금 흐르는 장르는?',
  emoji: '🎧',
  minutes: 3,
  tag: '결과로 노래 만들기',
  category: 'light',
  thumb: '/village/tests/life-bgm.webp',
  questions: [
    {
      text: '이어폰을 꼈다. 첫 곡으로 손이 가는 건?',
      choices: [
        { label: '가사가 마음을 콕 찌르는 발라드', type: 'c' },
        { label: '텐션 올라가는 청량한 곡', type: 'a' },
        { label: '전주부터 드럼이 쾅 터지는 곡', type: 'd' },
        { label: '가사 없는 잔잔한 연주곡', type: 'b' },
      ],
    },
    {
      text: '내 인생이 영화라면, 지금은 어떤 장면?',
      choices: [
        { label: '햇살 드는 카페에서 책 읽는 롱테이크', type: 'b' },
        { label: '결승선 직전 전력 질주하는 클라이맥스', type: 'd' },
        { label: '친구들과 바닷가로 달려가는 청춘 영화 오프닝', type: 'a' },
        { label: '창밖 비를 보며 회상하는 장면', type: 'c' },
      ],
    },
    {
      text: '노래방에 갔다. 나는?',
      choices: [
        { label: '고음 지르고 나서 개운해하는 사람', type: 'd' },
        { label: '2절부터 눈 감고 감정 몰입', type: 'c' },
        { label: '소파에 앉아 박수와 추임새 담당', type: 'b' },
        { label: '탬버린 들고 분위기 메이커', type: 'a' },
      ],
    },
    {
      text: '내 플레이리스트에 제목을 붙인다면?',
      choices: [
        { label: '〈등굣길 기분 업 ☀️〉', type: 'a' },
        { label: '〈무조건 볼륨 최대〉', type: 'd' },
        { label: '〈새벽 2시의 생각들〉', type: 'c' },
        { label: '〈일요일 오후 세 시〉', type: 'b' },
      ],
    },
    {
      text: '제일 좋아하는 날씨는?',
      choices: [
        { label: '살짝 흐리고 선선한 날', type: 'b' },
        { label: '구름 한 점 없이 쨍한 날', type: 'a' },
        { label: '비가 조용히 내리는 날', type: 'c' },
        { label: '천둥번개 치는 날 (은근 설렘)', type: 'd' },
      ],
    },
    {
      text: '공연을 보러 간다면 어디로?',
      choices: [
        { label: '스탠딩 록 공연장 맨 앞줄', type: 'd' },
        { label: '여름 페스티벌 잔디밭', type: 'a' },
        { label: '작은 재즈바 구석 자리', type: 'b' },
        { label: '조명 하나뿐인 어쿠스틱 소극장', type: 'c' },
      ],
    },
    {
      text: '혼자 있는 저녁, 나는 보통?',
      choices: [
        { label: '일기 쓰거나 지난 사진 넘겨 보기', type: 'c' },
        { label: '향초 켜고 조용히 차 마시기', type: 'b' },
        { label: '운동으로 땀 빼거나 게임 한 판 불태우기', type: 'd' },
        { label: '친구랑 영상통화 하면서 노래 따라 부르기', type: 'a' },
      ],
    },
    {
      text: '내 이어폰 볼륨은 보통?',
      choices: [
        { label: '최대. 세상 소리가 안 들리게', type: 'd' },
        { label: '배경처럼 작게', type: 'b' },
        { label: '신나게 흥얼거릴 만큼 적당히 크게', type: 'a' },
        { label: '가사가 또렷이 들릴 만큼', type: 'c' },
      ],
    },
    {
      text: '친구들이 말하는 나의 분위기는?',
      choices: [
        { label: '"너 은근 감성 있다"', type: 'c' },
        { label: '"너 하나에 꽂히면 아무도 못 말려"', type: 'd' },
        { label: '"너랑 있으면 편해"', type: 'b' },
        { label: '"너 있으면 분위기 산다"', type: 'a' },
      ],
    },
    {
      text: '오늘 하루의 엔딩 크레딧에 깔릴 노래는?',
      choices: [
        { label: '내일이 기대되는 밝은 엔딩곡', type: 'a' },
        { label: '쿠키 영상까지 다 보게 만드는 여운 긴 곡', type: 'c' },
        { label: '"다음 편에 계속" 같은 강렬한 곡', type: 'd' },
        { label: '하루를 툭 내려놓게 하는 편안한 곡', type: 'b' },
      ],
    },
  ],
  results: [
    {
      id: 'a',
      name: '청량 시티팝',
      emoji: '☀️',
      summary: '어딜 가든 뮤직비디오 주인공이 되는 타입',
      description:
        '네 일상엔 밝고 경쾌한 BGM이 깔려 있어. 평범한 등굣길도 뮤직비디오로 만들어 버리는 능력이 있지. 기분이 표정에 바로 드러나는 편이라 주변 분위기까지 올려 주는 사람이야. 오늘 하루에 제목을 붙인다면 분명 "여름의 시작" 같은 걸 거야.',
      traits: [
        '횡단보도 건널 때 괜히 슬로모션을 상상해 본 적 있다',
        '이어폰을 끼면 걸음이 리듬을 탄다',
        '좋은 노래를 찾으면 무조건 친구한테 공유한다',
      ],
      tip: '아침 준비할 때 들을 "출발 플리" 3곡을 정해 둬. 네 하루는 첫 곡이 분위기를 다 정하거든.',
      match: { good: 'd', bad: 'c' },
      music: { family: 'happy', style: 'city pop, sparkling synth, groovy bass, summer drive' },
      stats: { energy: 85, drive: 60, express: 75, feel: 35, ease: 55 },
    },
    {
      id: 'b',
      name: '로파이 카페 재즈',
      emoji: '☕',
      summary: '서두르지 않고 나만의 속도로 흘러가는 타입',
      description:
        '네 일상엔 잔잔한 로파이 비트가 흘러. 남들이 급하게 뛰어갈 때도 너는 너만의 템포를 지키는 사람이지. 그래서 같이 있으면 사람들이 편안해해. 다만 같은 템포에 너무 오래 머무르면 지루함이 찾아올 수 있으니, 가끔은 낯선 곡도 틀어 봐.',
      traits: [
        '카페 창가 자리 + 따뜻한 라떼 = 완벽한 하루',
        '가사 없는 음악을 틀어야 집중이 된다',
        '"너랑 있으면 편해"라는 말을 자주 듣는다',
      ],
      tip: '이번 주엔 안 가 본 길로 산책하면서 한 번도 안 들어 본 장르를 틀어 봐. 익숙한 템포에 새 악기 하나 더하는 느낌으로!',
      match: { good: 'c', bad: 'd' },
      music: { family: 'calm', style: 'lofi cafe jazz, soft brushes, mellow electric piano' },
      stats: { energy: 40, drive: 35, express: 40, feel: 55, ease: 95 },
    },
    {
      id: 'c',
      name: '새벽 감성 발라드',
      emoji: '🌙',
      summary: '마음에 여운이 오래 남는, 생각 깊은 타입',
      description:
        '네 일상엔 여운이 긴 발라드가 깔려 있어. 같은 장면도 남들보다 깊게 느끼고 오래 기억하는 사람이지. 그 감수성이 너의 가장 큰 매력이지만, 슬픈 곡만 반복 재생하다 보면 기분까지 가라앉을 수 있어. 발라드 다음 곡은 템포를 조금 올려 주자.',
      traits: [
        '새벽 2시에 플레이리스트 정리하는 게 취미',
        '가사가 내 얘기 같아서 멈칫한 적이 많다',
        '비 오는 날을 은근히 좋아한다',
      ],
      tip: '새벽 플리의 마지막 곡을 밝은 노래 하나로 바꿔 둬. 하루를 끝내는 곡이 다음 날 아침 기분을 정하거든.',
      match: { good: 'b', bad: 'a' },
      music: { family: 'sad', style: 'late night ballad, solo piano, soft rain, emotional strings' },
      stats: { energy: 25, drive: 35, express: 45, feel: 95, ease: 45 },
    },
    {
      id: 'd',
      name: '질주하는 밴드 록',
      emoji: '🎸',
      summary: '쌓인 건 볼륨 최대로 날려 버리는 타입',
      description:
        '네 일상엔 기타와 드럼이 터지는 록이 깔려 있어. 에너지가 많고, 답답한 건 못 참는 사람이지. 쌓인 감정을 음악으로 시원하게 날려 버리는 능력이 있어서 회복도 빨라. 다만 늘 최대 볼륨이면 귀도 마음도 지치니까, 가끔은 쉬어 가는 트랙도 넣자.',
      traits: [
        '스트레스 받으면 이어폰 볼륨부터 올린다',
        '노래방에선 고음 지르는 곡으로 시작한다',
        '드럼 소리를 들으면 심장이 같이 뛴다',
      ],
      tip: '답답한 날엔 제일 신나는 곡 하나 틀어 놓고 3분만 방에서 마음껏 몸을 흔들어 봐. 소리 지르는 대신 리듬으로 날리는 거야.',
      match: { good: 'a', bad: 'b' },
      music: { family: 'stress', style: 'band rock, driving guitars, powerful drums, open road' },
      stats: { energy: 70, drive: 90, express: 60, feel: 35, ease: 25 },
    },
  ],
};
