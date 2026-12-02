import { toast } from '@/components/ui/Toast';
import { letterPath } from '@/lib/letters';
import { shareLink } from '@/lib/share';

/** 편지 링크 보내기 (휴대폰은 공유 시트, 그 밖에는 복사) */
export async function shareLetter(id: string): Promise<void> {
  try {
    if ((await shareLink(new URL(letterPath(id), window.location.origin).href)) === 'copied') toast('링크를 복사했어요.');
  } catch {
    toast('링크를 복사하지 못했어요.', { tone: 'error' });
  }
}
