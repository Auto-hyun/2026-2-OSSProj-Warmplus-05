import type { StyledSong } from './samples';

/**
 * 스타일 카드(data/styles.ts)마다 작곡해 둔 곡 풀 노래: 어떤 감정의 어느 카드로 만든 곡인지.
 * `npm run samples:pool`(scripts/make-pool.ts)이 쓰는 파일이다. 손으로 줄을 더하지 않는다.
 * 곡을 빼려면 그 줄과 public/samples의 파일을 같이 지운다 (곡이 하나도 안 남은 카드는 다음 실행 때 다시 만든다)
 */
export const STYLED_SONGS: readonly StyledSong[] = [
  { file: 'happy-33', mood: 'joy', card: 'joy-funk' }, // 통통 튀는 펑크
  { file: 'happy-34', mood: 'joy', card: 'joy-funk' }, // 통통 튀는 펑크
  { file: 'happy-35', mood: 'joy', card: 'joy-citypop' }, // 시티팝 드라이브
  { file: 'happy-36', mood: 'joy', card: 'joy-citypop' }, // 시티팝 드라이브
  { file: 'happy-37', mood: 'joy', card: 'joy-ukulele' }, // 햇살 우쿨렐레
  { file: 'happy-38', mood: 'joy', card: 'joy-ukulele' }, // 햇살 우쿨렐레
  { file: 'happy-39', mood: 'joy', card: 'joy-brass' }, // 브라스 퍼레이드
  { file: 'happy-40', mood: 'joy', card: 'joy-brass' }, // 브라스 퍼레이드
  { file: 'happy-41', mood: 'joy', card: 'joy-piano-pop' }, // 신나는 피아노 팝
  { file: 'happy-42', mood: 'joy', card: 'joy-piano-pop' }, // 신나는 피아노 팝
  { file: 'happy-43', mood: 'joy', card: 'joy-disco' }, // 반짝이는 디스코
  { file: 'happy-44', mood: 'joy', card: 'joy-disco' }, // 반짝이는 디스코
  { file: 'happy-45', mood: 'joy', card: 'joy-bossa' }, // 바닷가 보사노바
  { file: 'happy-46', mood: 'joy', card: 'joy-bossa' }, // 바닷가 보사노바
  { file: 'happy-47', mood: 'joy', card: 'joy-chiptune' }, // 8비트 게임 음악
  { file: 'happy-48', mood: 'joy', card: 'joy-chiptune' }, // 8비트 게임 음악
  { file: 'happy-49', mood: 'flutter', card: 'flutter-synthpop' }, // 두근두근 신스팝
  { file: 'happy-50', mood: 'flutter', card: 'flutter-synthpop' }, // 두근두근 신스팝
  { file: 'happy-51', mood: 'flutter', card: 'flutter-indie' }, // 찰랑이는 인디 팝
  { file: 'happy-52', mood: 'flutter', card: 'flutter-indie' }, // 찰랑이는 인디 팝
  { file: 'happy-53', mood: 'flutter', card: 'flutter-waltz' }, // 동화 같은 왈츠
  { file: 'happy-54', mood: 'flutter', card: 'flutter-waltz' }, // 동화 같은 왈츠
  { file: 'happy-55', mood: 'flutter', card: 'flutter-rnb' }, // 달콤한 알앤비
  { file: 'happy-56', mood: 'flutter', card: 'flutter-rnb' }, // 달콤한 알앤비
  { file: 'happy-57', mood: 'flutter', card: 'flutter-bedroom' }, // 몽글몽글 베드룸 팝
  { file: 'happy-58', mood: 'flutter', card: 'flutter-bedroom' }, // 몽글몽글 베드룸 팝
  { file: 'happy-59', mood: 'flutter', card: 'flutter-swing' }, // 가벼운 스윙 재즈
  { file: 'happy-60', mood: 'flutter', card: 'flutter-swing' }, // 가벼운 스윙 재즈
  { file: 'happy-61', mood: 'flutter', card: 'flutter-futurebass' }, // 반짝이는 퓨처 베이스
  { file: 'happy-62', mood: 'flutter', card: 'flutter-futurebass' }, // 반짝이는 퓨처 베이스
  { file: 'happy-63', mood: 'flutter', card: 'flutter-harp' }, // 하프와 플루트
  { file: 'happy-64', mood: 'flutter', card: 'flutter-harp' }, // 하프와 플루트
  { file: 'calm-27', mood: 'calm', card: 'calm-ambient' }, // 넓은 앰비언트
  { file: 'calm-28', mood: 'calm', card: 'calm-ambient' }, // 넓은 앰비언트
  { file: 'calm-29', mood: 'calm', card: 'calm-lofi' }, // 포근한 로파이
  { file: 'calm-30', mood: 'calm', card: 'calm-lofi' }, // 포근한 로파이
  { file: 'calm-31', mood: 'calm', card: 'calm-guitar' }, // 통기타 독주
  { file: 'calm-32', mood: 'calm', card: 'calm-guitar' }, // 통기타 독주
  { file: 'calm-33', mood: 'calm', card: 'calm-newage' }, // 뉴에이지 피아노
  { file: 'calm-34', mood: 'calm', card: 'calm-newage' }, // 뉴에이지 피아노
  { file: 'calm-35', mood: 'calm', card: 'calm-jazz' }, // 늦은 밤 재즈 트리오
  { file: 'calm-36', mood: 'calm', card: 'calm-jazz' }, // 늦은 밤 재즈 트리오
  { file: 'calm-37', mood: 'calm', card: 'calm-handpan' }, // 핸드팬 명상
  { file: 'calm-38', mood: 'calm', card: 'calm-handpan' }, // 핸드팬 명상
  { file: 'calm-39', mood: 'calm', card: 'calm-chillhop' }, // 햇살 칠합
  { file: 'calm-40', mood: 'calm', card: 'calm-chillhop' }, // 햇살 칠합
  { file: 'calm-41', mood: 'calm', card: 'calm-kalimba' }, // 칼림바 자장가
  { file: 'calm-42', mood: 'calm', card: 'calm-kalimba' }, // 칼림바 자장가
  { file: 'calm-43', mood: 'tired', card: 'tired-felt' }, // 나직한 펠트 피아노
  { file: 'calm-44', mood: 'tired', card: 'tired-felt' }, // 나직한 펠트 피아노
  { file: 'calm-45', mood: 'tired', card: 'tired-lofi' }, // 졸린 로파이
  { file: 'calm-46', mood: 'tired', card: 'tired-lofi' }, // 졸린 로파이
  { file: 'calm-47', mood: 'tired', card: 'tired-drone' }, // 따뜻한 드론
  { file: 'calm-48', mood: 'tired', card: 'tired-drone' }, // 따뜻한 드론
  { file: 'calm-49', mood: 'tired', card: 'tired-bossa' }, // 느린 보사노바
  { file: 'calm-50', mood: 'tired', card: 'tired-bossa' }, // 느린 보사노바
  { file: 'calm-51', mood: 'tired', card: 'tired-dreampop' }, // 흐릿한 드림 팝
  { file: 'calm-52', mood: 'tired', card: 'tired-dreampop' }, // 흐릿한 드림 팝
  { file: 'calm-53', mood: 'tired', card: 'tired-lullaby' }, // 오르골 자장가
  { file: 'calm-54', mood: 'tired', card: 'tired-lullaby' }, // 오르골 자장가
  { file: 'calm-55', mood: 'tired', card: 'tired-rhodes' }, // 로즈 피아노 독주
  { file: 'calm-56', mood: 'tired', card: 'tired-rhodes' }, // 로즈 피아노 독주
  { file: 'calm-57', mood: 'tired', card: 'tired-rain' }, // 빗소리와 기타
  { file: 'calm-58', mood: 'tired', card: 'tired-rain' }, // 빗소리와 기타
  { file: 'sad-17', mood: 'sad', card: 'sad-piano' }, // 펠트 피아노 발라드
  { file: 'sad-18', mood: 'sad', card: 'sad-piano' }, // 펠트 피아노 발라드
  { file: 'sad-19', mood: 'sad', card: 'sad-cello' }, // 첼로와 현악
  { file: 'sad-20', mood: 'sad', card: 'sad-cello' }, // 첼로와 현악
  { file: 'sad-21', mood: 'sad', card: 'sad-lofi' }, // 빗소리 로파이
  { file: 'sad-22', mood: 'sad', card: 'sad-lofi' }, // 빗소리 로파이
  { file: 'sad-23', mood: 'sad', card: 'sad-guitar' }, // 쓸쓸한 통기타
  { file: 'sad-24', mood: 'sad', card: 'sad-guitar' }, // 쓸쓸한 통기타
  { file: 'sad-25', mood: 'sad', card: 'sad-musicbox' }, // 오르골 왈츠
  { file: 'sad-26', mood: 'sad', card: 'sad-musicbox' }, // 오르골 왈츠
  { file: 'sad-27', mood: 'sad', card: 'sad-jazz' }, // 느린 재즈 발라드
  { file: 'sad-28', mood: 'sad', card: 'sad-jazz' }, // 느린 재즈 발라드
  { file: 'sad-29', mood: 'sad', card: 'sad-postrock' }, // 포스트 록
  { file: 'sad-30', mood: 'sad', card: 'sad-postrock' }, // 포스트 록
  { file: 'sad-31', mood: 'sad', card: 'sad-synth' }, // 신스웨이브 발라드
  { file: 'sad-32', mood: 'sad', card: 'sad-synth' }, // 신스웨이브 발라드
  { file: 'stress-39', mood: 'anxious', card: 'anxious-breath' }, // 숨 고르는 앰비언트
  { file: 'stress-40', mood: 'anxious', card: 'anxious-breath' }, // 숨 고르는 앰비언트
  { file: 'stress-41', mood: 'anxious', card: 'anxious-downtempo' }, // 다운템포 일렉트로니카
  { file: 'stress-42', mood: 'anxious', card: 'anxious-downtempo' }, // 다운템포 일렉트로니카
  { file: 'stress-43', mood: 'anxious', card: 'anxious-minimal' }, // 미니멀 피아노와 마림바
  { file: 'stress-44', mood: 'anxious', card: 'anxious-minimal' }, // 미니멀 피아노와 마림바
  { file: 'stress-45', mood: 'anxious', card: 'anxious-folk' }, // 든든한 포크 기타
  { file: 'stress-46', mood: 'anxious', card: 'anxious-folk' }, // 든든한 포크 기타
  { file: 'stress-47', mood: 'anxious', card: 'anxious-triphop' }, // 트립합
  { file: 'stress-48', mood: 'anxious', card: 'anxious-triphop' }, // 트립합
  { file: 'stress-49', mood: 'anxious', card: 'anxious-strings' }, // 풀려 가는 현악 사중주
  { file: 'stress-50', mood: 'anxious', card: 'anxious-strings' }, // 풀려 가는 현악 사중주
  { file: 'stress-51', mood: 'anxious', card: 'anxious-house' }, // 밤 산책 로파이 하우스
  { file: 'stress-52', mood: 'anxious', card: 'anxious-house' }, // 밤 산책 로파이 하우스
  { file: 'stress-53', mood: 'anxious', card: 'anxious-ocean' }, // 파도와 앰비언트 기타
  { file: 'stress-54', mood: 'anxious', card: 'anxious-ocean' }, // 파도와 앰비언트 기타
  { file: 'stress-55', mood: 'angry', card: 'angry-rock' }, // 몰아치는 밴드 록
  { file: 'stress-56', mood: 'angry', card: 'angry-rock' }, // 몰아치는 밴드 록
  { file: 'stress-57', mood: 'angry', card: 'angry-boombap' }, // 묵직한 붐뱁 비트
  { file: 'stress-58', mood: 'angry', card: 'angry-boombap' }, // 묵직한 붐뱁 비트
  { file: 'stress-59', mood: 'angry', card: 'angry-taiko' }, // 타이코 북소리
  { file: 'stress-60', mood: 'angry', card: 'angry-taiko' }, // 타이코 북소리
  { file: 'stress-61', mood: 'angry', card: 'angry-dnb' }, // 드럼 앤 베이스
  { file: 'stress-62', mood: 'angry', card: 'angry-dnb' }, // 드럼 앤 베이스
  { file: 'stress-63', mood: 'angry', card: 'angry-punk' }, // 빠른 펑크 록
  { file: 'stress-64', mood: 'angry', card: 'angry-punk' }, // 빠른 펑크 록
  { file: 'stress-65', mood: 'angry', card: 'angry-electro' }, // 거친 일렉트로
  { file: 'stress-66', mood: 'angry', card: 'angry-electro' }, // 거친 일렉트로
  { file: 'stress-67', mood: 'angry', card: 'angry-blues' }, // 블루스 록
  { file: 'stress-68', mood: 'angry', card: 'angry-blues' }, // 블루스 록
  { file: 'stress-69', mood: 'angry', card: 'angry-flamenco' }, // 불같은 플라멩코
  { file: 'stress-70', mood: 'angry', card: 'angry-flamenco' }, // 불같은 플라멩코
];
