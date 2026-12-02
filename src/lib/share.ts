/** 링크 보내기: 공유 시트가 있는 기기(휴대폰)는 공유 시트로, 없거나 열지 못하면 링크를 복사한다 */
export async function shareLink(url: string): Promise<'shared' | 'copied' | 'canceled'> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'canceled';
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}
