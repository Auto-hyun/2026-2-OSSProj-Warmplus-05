import { getMood, isMoodId } from '@/data/moods';
import { STYLE_CARDS } from '@/data/styles';
import type { AdminSongTasks } from '@/lib/admin';
import { timeAgo } from '@/lib/date';
import type { MusicMode } from '@/lib/music/types';
import { Card, Tile } from './AdminDashboardView';

const CARD_LABEL = new Map(
  Object.values(STYLE_CARDS)
    .flat()
    .map((c) => [c.id, c.label]),
);
const KIND_LABEL = { words: '감정 단어', test: '심리테스트' } as const;
const STATE_LABEL = { composing: '만드는 중', done: '완성', failed: '실패 · 곡 풀 노래로 줌', left: '끝을 확인하지 못함' } as const;

const moodLabel = (id: string) => (isMoodId(id) ? `${getMood(id).emoji} ${getMood(id).label}` : id);
/** 스타일 카드 이름. 카드가 없으면: 심리테스트 노래는 유형에 적힌 음악으로 만들고, 감정 단어 노래는 카드를 고르기 전에 막힌 것이다 */
const cardLabel = (task: { kind: 'words' | 'test'; card: string | null }) =>
  task.card ? (CARD_LABEL.get(task.card) ?? task.card) : task.kind === 'test' ? '유형의 음악' : '스타일 고르기 전';

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes}분 ${seconds % 60}초` : `${seconds}초`;
}

/**
 * 관리자 화면의 작곡 탭: 실시간 작곡이 켜져 있는지, 얼마나 성공하고 실패했는지, 왜 실패했는지.
 * 실패한 작곡은 그 사람에게 곡 풀 노래를 대신 줬다. mode가 null이면 서버 설정을 알아내지 못한 것
 */
export function AdminSongsView({ data, mode }: { data: AdminSongTasks; mode: MusicMode | null }) {
  const { today, week } = data;
  const finished = week.done + week.failed;

  return (
    <div className="space-y-4 pt-2">
      {mode && (
        <div className="rounded-[20px] border border-cream-line bg-surface px-3.5 py-3">
          <p className="flex items-center gap-2 text-sm font-bold text-cocoa-900">
            <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${mode === 'suno' ? 'bg-leaf-600' : 'bg-taupe-500'}`} />
            <span>{mode === 'suno' ? '실시간 작곡 켜짐' : '실시간 작곡 꺼짐'}</span>
          </p>
          {mode === 'sample' && (
            <p className="mt-1.5 text-xs leading-relaxed text-taupe-500">
              지금은 곡 풀 노래만 줘요. 서버 환경 변수 MUSIC_PROVIDER=suno, SUNO_API_KEY, SUPABASE_SECRET_KEY가 모두 있어야 켜져요.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Tile label="오늘 맡긴 곡" value={today.total} note={`완성 ${today.done} · 만드는 중 ${today.composing}`} />
        <Tile label="오늘 실패" value={today.failed} note="곡 풀 노래로 대신 줌" />
        <Tile label="7일 성공률" value={finished ? `${Math.round((week.done / finished) * 100)}%` : '-'} note={`완성 ${week.done} · 실패 ${week.failed}`} />
        <Tile label="완성까지 평균" value={data.seconds === null ? '-' : duration(data.seconds)} note="최근 7일" />
      </div>

      <Card title="실패한 작곡">
        {data.failures.length === 0 ? (
          <p className="text-xs text-taupe-500">실패한 작곡이 없어요.</p>
        ) : (
          <ul className="space-y-3">
            {data.failures.map((f, i) => (
              <li key={f.at + i} className="text-xs">
                <p className="flex flex-wrap gap-x-1.5 text-taupe-500">
                  <time dateTime={f.at} className="whitespace-nowrap">
                    {timeAgo(f.at)}
                  </time>
                  <span className="whitespace-nowrap">· {moodLabel(f.mood)}</span>
                  <span className="whitespace-nowrap">· {KIND_LABEL[f.kind]}</span>
                  <span>
                    · <span>{cardLabel(f)}</span>
                  </span>
                </p>
                <p className="mt-1 text-[13px] font-semibold break-words text-cocoa-900">{f.reason ?? '까닭을 남기지 못했어요.'}</p>
                {f.detail && <p className="mt-0.5 break-words text-taupe-500">{f.detail}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="최근 작업">
        {data.recent.length === 0 ? (
          <p className="text-xs text-taupe-500">아직 실시간으로 만든 곡이 없어요.</p>
        ) : (
          <ul className="space-y-2">
            {data.recent.map((r, i) => (
              <li key={r.at + i} className="flex items-baseline justify-between gap-2 text-xs">
                <p className="min-w-0 text-cocoa-900">
                  <span className="whitespace-nowrap">{moodLabel(r.mood)}</span> <span className="text-taupe-500">·</span> <span>{cardLabel(r)}</span>
                </p>
                <p className={`shrink-0 whitespace-nowrap ${r.state === 'failed' ? 'font-semibold text-danger' : 'text-taupe-500'}`}>
                  {STATE_LABEL[r.state]}
                  {r.state === 'done' && r.seconds !== null && ` · ${duration(r.seconds)}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
