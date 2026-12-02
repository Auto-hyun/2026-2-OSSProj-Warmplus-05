import Anthropic from '@anthropic-ai/sdk';
import { getTest } from '@/data/tests';
import { getAction } from '@/lib/omok/actions';
import { hasClaudeKey, omokReply } from '@/lib/omok/claude';
import { cut, parseChatContext } from '@/lib/omok/context';
import { CRISIS_REPLY, isCrisis } from '@/lib/omok/safety';
import { createRateLimiter, fromOwnPage } from '@/lib/rate-limit';

/**
 * API 비용 때문에 IP 하나가 10분에 300번까지만. 학교 와이파이처럼 반 전체가 IP 하나를 나눠 쓰는 시연에서도
 * 한 사람이 열 마디쯤은 하게 넉넉히 둔다 (비용의 진짜 상한은 Anthropic 콘솔의 지출 한도)
 */
const allow = createRateLimiter(300, 10 * 60_000);

/** Claude를 25초씩 두 번까지 기다릴 수 있게 (lib/omok/claude.ts) */
export const maxDuration = 60;

/** 오목이 대답: { text, context } → { reply, crisis, mode }. API 키가 없으면 정해진 말(offline) */
export async function POST(request: Request) {
  if (!fromOwnPage(request)) return Response.json({ error: '이 주소로는 이야기할 수 없어요.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { text?: unknown; context?: unknown } | null;
  const text = typeof body?.text === 'string' ? cut(body.text.trim(), 500) : '';
  if (!text) return Response.json({ error: '할 말을 적어 줘.' }, { status: 400 });
  const context = parseChatContext(body?.context);

  // 위기 표현은 모델보다 먼저, 항상 같은 안내로
  if (isCrisis(text)) return Response.json({ reply: CRISIS_REPLY, crisis: true, mode: 'safety' });

  if (!hasClaudeKey()) {
    const today = context.moods[0];
    const reply = today
      ? `그랬구나. 최근 마음 날씨가 "${today.replace(/^\S+ /, '').replace(/ 메모:.*$/, '')}"이었지. 조금 더 이야기해 줄래?`
      : '그랬구나. 이야기해 줘서 고마워. 오늘 마음 날씨는 어땠어?';
    // 키가 없어도 버튼 흉내는 낸다 (간단한 단어 규칙)
    const action = /노래/.test(text)
      ? getAction(context.tests.length > 0 ? 'make-song-test' : 'do-test')
      : /심심|테스트/.test(text)
        ? getAction('do-test')
        : /오하아사|운세/.test(text)
          ? getAction('fortune')
          : null;
    return Response.json({ reply, crisis: false, mode: 'offline', action });
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (!allow(ip)) return Response.json({ error: '오늘 이야기를 많이 했네. 10분만 쉬었다가 다시 이야기하자.' }, { status: 429 });

  try {
    const result = await omokReply(context, text);
    // 특정 테스트 추천(test:<id>)은 숲의 실제 테스트인지 확인하고 그 테스트로 바로 가는 버튼을 만든다
    const picked = result?.actionId?.startsWith('test:') ? getTest(result.actionId.slice(5)) : undefined;
    const action = picked ? { id: `test:${picked.id}`, label: `'${picked.title}' 해보러 가기`, href: `/tests/${picked.id}` } : getAction(result?.actionId);
    return Response.json({
      // 모델이 ACTION 줄만 내면 글이 비어서(빈 말풍선) 이 말로 대신한다
      reply: result?.text || '음, 그 이야기는 내가 잘 대답하기 어려워. 다른 이야기도 들려줄래?',
      crisis: false,
      mode: 'claude',
      action,
    });
  } catch (error) {
    console.error('[chat] 오목이 대답 실패', error);
    // 키 안내는 개발 중에만: 배포에서 키가 막히면 사용자에게는 보통 안내만 보인다
    const reply =
      error instanceof Anthropic.AuthenticationError && process.env.NODE_ENV !== 'production'
        ? 'API 키가 맞지 않아. .env.local을 확인해 줘.'
        : error instanceof Anthropic.RateLimitError
          ? '지금 말이 너무 많이 몰렸어. 잠시 뒤에 다시 말해 줘.'
          : '잠깐 말을 놓쳤어. 다시 말해 줄래?';
    return Response.json({ error: reply }, { status: 502 });
  }
}
