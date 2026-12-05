/** 링크 보내기: 공유 시트가 있는 기기(휴대폰)는 공유 시트로, 없거나 열지 못하면 링크를 복사한다. text는 공유창에 링크와 함께 붙는 한마디 */
export async function shareLink(url: string, text?: string): Promise<'shared' | 'copied' | 'canceled'> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(text ? { text, url } : { url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'canceled';
    }
  }
  await navigator.clipboard.writeText(text ? `${text}
${url}` : url);
  return 'copied';
}
