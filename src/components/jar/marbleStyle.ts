/** 구슬 filter. 1일차는 밀키 글라스(강한 반사광을 살짝 눌러 은은하게), 같은 감정이 연속될수록(step 1~3) 눈에 띄게 진하고 선명해진다 */
export function marbleFilter(step: number): string {
  if (step <= 0) return 'contrast(0.88) brightness(1.04)';
  return `contrast(${0.92 + 0.04 * step}) saturate(${1 + 0.6 * step}) brightness(${1 - 0.05 * step})`;
}
