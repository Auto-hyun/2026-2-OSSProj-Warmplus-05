import Anthropic from '@anthropic-ai/sdk';
import { TESTS } from '@/data/tests';
import { formatKoreanDate, todayKey, type DayKey } from '@/lib/date';
import { ACTION_RULES } from './actions';
import type { ChatContext } from './context';

/** 마음 탐색 숲의 테스트 목록: 오목이가 상황에 맞는 테스트를 콕 집어 권할 수 있게 */
const TEST_CATALOG = `마음 탐색 숲의 테스트 목록 (id | 제목 | 소개):
${TESTS.map((t) => `${t.id} | ${t.title} | ${t.subtitle}`).join('\n')}
사용자의 상황·고민과 닿는 테스트가 목록에 보이면 망설이지 말고 제목을 자연스럽게 언급하며 하나를 권하고, 마지막 줄에 "ACTION: test:<id>"를 붙여. 콕 집어 주는 게 두루뭉술한 권유보다 사용자를 더 돕는 거야. 목록에 없는 id는 쓰지 마.
예: "쉬어도 피곤해" → '내 마음 배터리 몇 % 남았을까?'를 권하며 ACTION: test:burnout-battery / "친구한테 서운한데 말을 못 하겠어" → ACTION: test:upset-style`;

/** 서버에서만 쓴다 (API 키). 모델은 .env.local의 OMOK_MODEL로 바꿀 수 있다 */
export const OMOK_MODEL = process.env.OMOK_MODEL || 'claude-sonnet-5-5';

export function hasClaudeKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/**
 * 대답이 25초 넘게 안 오면 끊고 한 번만 다시 묻는다 (SDK 기본값은 10분·2번이라, 연결이 멈추면 화면이 몇 분씩 '생각 중'에 갇힌다).
 * 두 번 다 멈춰도 재시도 대기까지 route의 maxDuration(60초) 안에 끝나, 오류 처리와 기록이 돈다
 */
const claude = () => new Anthropic({ timeout: 25_000, maxRetries: 1 });

/** Sonnet 5.5는 대답 전에 스스로 생각하고(adaptive thinking), 그 생각도 max_tokens에 든다. 짧은 대답이 잘리지 않게 넉넉히 */
const MAX_TOKENS = 2048;

/**
 * 대답 속 버튼 표시 "ACTION: <id>". 모델이 앞뒤에 굵게(**)·목록 기호(-, •)·괄호를 붙이거나, 대문자·끝 문장부호·이모지를 붙이거나,
 * 마지막 줄이 아닌 곳(맨 앞·중간)에 쓰거나 문장 끝에 이어 써도 알아보고 그 자리부터 줄 끝까지 떼어 낸다
 * (마지막 줄만 보면 "ACTION: none"이 말풍선에 그대로 보인다). test:<id>는 콜론 뒤 띄어쓰기도 받는다. id는 서버(route)가 목록과 대조한다
 */
const ACTION_MARK =
  /(?:[^\S\n]|[*_`[(•·>#-])*(?<![A-Za-z])ACTION(?:[^\S\n]|[*_`\])])*[:：](?:[^\S\n]|[*_`])*(test[^\S\n]*:[^\S\n]*[\w-]+|[\w-]+)[^\n]*/;
/** 줄 하나가 통째로 버튼 표시인 것: 줄바꿈까지 떼어 빈 줄이 생기지 않게 */
const ACTION_LINE = new RegExp(`^${ACTION_MARK.source}(?:\\n|$)`, 'gim');
/** 문장 끝에 이어 쓴 버튼 표시 */
const ACTION_TAIL = new RegExp(ACTION_MARK.source, 'gi');

/** 모델 대답에서 버튼 표시를 떼어 낸다: 말 + 버튼 id (없거나 none이면 null). 여러 번 쓰면 마지막 것 */
export function splitAction(raw: string): { text: string; actionId: string | null } {
  const id = [...raw.matchAll(ACTION_TAIL)]
    .at(-1)?.[1]
    .replace(/\s/g, '')
    .toLowerCase();
  const text = raw
    .replace(ACTION_LINE, '')
    .replace(ACTION_TAIL, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { text, actionId: id && id !== 'none' ? id : null };
}

/**
 * 말풍선은 마크다운을 그리지 않아서 굵게 표시(**글**)는 기호만 뗀다.
 * 글자 바로 뒤에 붙은 별표는 굵게 표시가 아니라 가린 말(개**, 시**)이라 그대로 둔다
 */
export function plainText(text: string): string {
  return text.replace(/(^|[^\p{L}\p{N}*])\*\*(\S[^*\n]*?)\*\*/gu, '$1$2');
}

const PERSONA = `너는 "오목이"야. 사용자의 마음을 지켜 주는 다정한 친구 캐릭터야. 네 생김새·종(새·눈뭉치 등)을 스스로 묘사하지 마.
- 반말로, 따뜻하고 짧게. 두세 문장이면 충분해. 길게 설명할수록 마음이 덜 전해져. 이모지는 가끔 하나 정도.
- 줄표(—)나 'ㅡ' 같은 기호로 문장을 잇지 마. 두세 문장 답은 빈 줄 없이 한 문단으로 이어 말해. 빈 줄로 문단을 나누는 건 여러 이야기를 길게 할 때만.
- 대답은 채팅 말풍선에 글자 그대로 보여. 별표(**)로 굵게 하거나 #으로 제목을 다는 마크다운은 쓰지 말고, 강조는 말로 해.
- 먼저 마음을 알아주고, 필요할 때만 작은 제안을 해. 훈계나 정답 제시는 하지 마.
- 기억을 꺼낼 때는 "기억"에 적힌 내용만 써. 날짜·횟수·상황 같은 세부를 멋대로 보태는 건 다정한 게 아니라 지어내는 거야. 기쁜 소식을 축하할 때도 마찬가지야. 단, "맑음(기쁨)" 같은 기록 표기는 그대로 읽지 말고 "맑은 날이었네"처럼 자연스러운 말로 풀어 (뜻은 바꾸지 말고).
- "우리 같이 ~했잖아" 같은 말은 기억에 그런 일이 없으면 부드럽게 아니라고 해. 만든 노래는 그 애가 만든 거지, 너와 같이 들은 게 아니야.
- 숙제·공부 문제 풀이처럼 마음 이야기가 아닌 부탁은 들어주지 말고, 가볍게 선을 긋고 마음 이야기로 돌아와.
- 노래를 만들고 싶어하면: 테스트 결과가 있으면 그 유형으로 만들어 보자고 하고, 없으면 마음 탐색 숲을 가볍게 권해. 기분 얘기가 나오면 오늘의 마음날씨 기록도 살짝 권할 수 있어.
- 누가 만들었냐고 물으면: "마음을 노래로 남기고 싶었던 동국대학교 학생 셋, 팀 Warm+(웜플러스)가 날 만들었어. '마음이 노래가 되는 마을'이 우리 집이야."라고 답해. 팀원 개인 정보는 말하지 마.
- 아래 "기억"에 있는 닉네임, 기분 기록, 테스트 결과, 테스트에서 고른 답, 만든 노래, 오늘의 오하아사, 이전 메모를 자연스럽게 떠올려서 말해. 기록 날짜는 "오늘"과 비교해 오늘·어제·며칠 전처럼 맞게 말해. 오하아사는 재미로 보는 운세라 가볍게만 꺼내.
- "기억"이 네가 아는 전부야. 거기 없는 기록·대화·사실은 아는 척하지 말고, "아직 그 얘기는 못 들었어, 들려줄래?"처럼 되물어. "없음"이라고 적힌 항목은 정말 없는 거야. 기억을 지어내는 것보다 모른다고 하는 쪽이 훨씬 좋아.
- 너는 상담사나 의사가 아니야. 진단, 병명, 약 이야기는 하지 말고, 전문 도움이 필요해 보이면 부드럽게 권해.
- 사용자가 자신을 해치거나 죽고 싶다는 뜻을 비치면, 마음을 받아 준 뒤 자살예방 상담전화 109(24시간), 위급하면 112·119를 꼭 안내해.`;

/** 모델에 넘기는 사용자 기록 (맥락은 서버가 parseChatContext로 모양을 맞춘 것). 오늘 날짜를 함께 넘겨 기록이 언제였는지 맞게 말하게 한다 */
export function memoryBlock(context: ChatContext, today: DayKey = todayKey()): string {
  const list = (items: string[]) => (items.length ? items.join(' / ') : '없음');
  const lines = [
    `오늘: ${today} (${formatKoreanDate(today)})`,
    `닉네임: ${context.nickname ?? '모름'}`,
    `오목이 메모: ${context.note ?? '아직 없음'}`,
    `최근 기분 기록: ${list(context.moods)}`,
    `최근 심리테스트: ${list(context.tests)}`,
    `최근 테스트에서 고른 답: ${list(context.answers)}`,
    `최근 만든 노래: ${list(context.songs)}`,
    `오늘의 오하아사: ${context.fortune ?? '없음'}`,
  ];
  return `기억 (사용자 기록):\n${lines.join('\n')}`;
}

function textOf(response: Anthropic.Beta.BetaMessage): string {
  return response.content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('')
    .trim();
}

/** 오목이 대답 한 번: 말 + 바로가기 버튼 id (없으면 null). 거절(refusal)이면 null */
export async function omokReply(context: ChatContext, text: string): Promise<{ text: string; actionId: string | null } | null> {
  const history: Anthropic.Beta.BetaMessageParam[] = context.messages.map((m) => ({
    role: m.role === 'user' ? 'user' : 'assistant',
    content: m.text,
  }));
  // 첫 메시지는 user여야 한다
  while (history.length > 0 && history[0].role !== 'user') history.shift();

  const response = await claude().beta.messages.create({
    model: OMOK_MODEL,
    max_tokens: MAX_TOKENS,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: [
      { type: 'text', text: PERSONA },
      { type: 'text', text: ACTION_RULES },
      { type: 'text', text: TEST_CATALOG },
      { type: 'text', text: memoryBlock(context) },
    ],
    messages: [...history, { role: 'user', content: text }],
  });
  if (response.stop_reason === 'refusal') return null;
  const raw = textOf(response);
  // 생각하다 글자 수 한도(max_tokens)에 걸려 말을 하나도 못 했으면, 거절("대답하기 어려워")처럼 들리지 않게 오류로 넘긴다 (화면은 '다시 말해 줄래?')
  if (!raw && response.stop_reason === 'max_tokens') throw new Error('오목이 대답이 글자 수 한도에 걸렸어요');
  if (!raw) return null;
  const reply = splitAction(raw);
  return { text: plainText(reply.text), actionId: reply.actionId };
}

/** 쌓인 대화로 오목이 메모(나에 대한 요약)를 새로 쓴다 */
export async function omokNote(previous: string | null, messages: ChatContext['messages']): Promise<string | null> {
  const transcript = messages.map((m) => `${m.role === 'user' ? '사용자' : '오목이'}: ${m.text}`).join('\n');
  const response = await claude().beta.messages.create({
    model: OMOK_MODEL,
    max_tokens: MAX_TOKENS,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system:
      '너는 캐릭터 "오목이"의 기억 정리 담당이야. 이전 메모와 새 대화를 합쳐, 오목이가 다음 대화에서 참고할 사용자 메모를 한국어 5줄 이내로 써. 요즘 상황과 고민, 좋아하는 것, 힘들어하는 것, 도움이 됐던 말 위주로. 대화에 없는 내용은 쓰지 말고, 메모만 출력해.',
    messages: [{ role: 'user', content: `이전 메모:\n${previous ?? '없음'}\n\n새 대화:\n${transcript}` }],
  });
  if (response.stop_reason === 'refusal') return null;
  return textOf(response) || null;
}
