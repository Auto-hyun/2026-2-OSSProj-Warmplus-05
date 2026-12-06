import type { StyledSong } from './samples';

/**
 * 스타일 카드(data/styles.ts)마다 작곡해 둔 곡 풀 노래: 어떤 감정의 어느 카드로 만든 곡인지.
 * `npm run samples:pool`(scripts/make-pool.ts)이 쓰는 파일이다. 손으로 줄을 더하지 않는다.
 * 곡을 빼려면 그 줄과 public/samples의 파일을 같이 지운다 (곡이 하나도 안 남은 카드는 다음 실행 때 다시 만든다)
 */
export const STYLED_SONGS: readonly StyledSong[] = [];
