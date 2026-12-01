/** 키링 filter: 같은 감정이 연속될수록(step 1~3) 털 색이 눈에 띄게 짙고 선명해진다. 1일차는 그림 그대로 */
export function keyringFilter(step: number): string {
  if (step <= 0) return '';
  return `saturate(${1 + 0.35 * step}) brightness(${1 - 0.03 * step})`;
}
