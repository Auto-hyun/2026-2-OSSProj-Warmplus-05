import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { XIcon } from '@phosphor-icons/react';
import type { AdminDashboard } from '@/lib/admin';
import { cn } from '@/lib/cn';
import { getTest } from '@/data/tests';
import { isMoodId, getMood } from '@/data/moods';
import { DASHBOARD_SQL } from './dashboardSql';

/** 이용 기록 이름 → 화면에 보일 말 (docs/data.md '이용 기록') */
const EVENT_LABEL: Record<string, string> = {
  page_view: '들어옴',
  login: '카카오 로그인',
  song_create: '노래 만들기',
  chat_send: '오목이 대화',
  test_complete: '심리테스트 완료',
  mood_record: '마음 날씨 기록',
  post_create: '글 쓰기',
  song_save: '노래 저장',
  song_like: '좋아요',
  letter_send: '편지 보내기',
};

const SONG_KIND_LABEL: Record<string, string> = {
  test: '테스트 결과로',
  words: '감정 단어로',
};

/** 관리자 화면의 대시보드 탭: 맨 위 회원가입한 사용자 수(카카오 회원 + 게스트, 팀원 계정 포함)와 팀 기기를 뺀 이용 숫자. 칸이나 카드를 누르면 그 숫자를 뽑는 SQL이 보인다 */
export function AdminDashboardView({ data }: { data: AdminDashboard }) {
  const { totals } = data;
  const maxDaily = Math.max(1, ...data.daily.map((d) => d.devices));
  const funnelTop = Math.max(1, ...data.funnel.map((f) => f.devices));

  return (
    <div className="space-y-4 pt-2">
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <Tile label="회원가입한 사용자" value={data.members} note={`카카오 ${data.kakaoMembers} · 게스트 ${data.guestMembers} · 오늘 가입 ${data.membersToday}`} sql={DASHBOARD_SQL.members} />
        </div>
        <Tile label="전체 기기" value={totals.devices} sql={DASHBOARD_SQL.devices} />
        <Tile label="오늘 온 기기" value={totals.today} sql={DASHBOARD_SQL.today} />
        <Tile label="둘러본 기기" value={totals.engaged} note={`첫 화면만 보고 나감 ${totals.devices - totals.engaged}`} sql={DASHBOARD_SQL.engaged} />
        <Tile label="다른 날 또 온 기기" value={totals.returning} note={percent(totals.returning, totals.devices)} sql={DASHBOARD_SQL.returning} />
      </div>

      <Card title="최근 14일 방문" sql={DASHBOARD_SQL.daily}>
        <ul className="space-y-1.5">
          {[...data.daily].reverse().map((d) => (
            <li key={d.day} className="flex items-center gap-2 text-xs">
              <span className="w-10 shrink-0 whitespace-nowrap text-taupe-500">{d.day.slice(5).replace('-', '/')}</span>
              <span className="relative h-4 flex-1 overflow-hidden rounded bg-cream">
                <span className="absolute inset-y-0 left-0 rounded bg-leaf-600/70" style={{ width: `${(d.devices / maxDaily) * 100}%` }} />
              </span>
              <span className="w-20 shrink-0 text-right whitespace-nowrap text-cocoa-900">
                {d.devices} <span className="text-taupe-500">(새 {d.newDevices})</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="단계별" sql={DASHBOARD_SQL.funnel}>
        <Bars
          rows={data.funnel.map((f) => ({
            key: f.name,
            label: EVENT_LABEL[f.name] ?? f.name,
            value: f.devices,
          }))}
          max={funnelTop}
          total={funnelTop}
        />
      </Card>

      <Card title="심리테스트 완료" sql={DASHBOARD_SQL.tests}>
        <Bars
          rows={data.tests.map((t) => ({
            key: String(t.id),
            label: (t.id && getTest(t.id)?.title) || t.id || '알 수 없음',
            value: t.count,
          }))}
        />
      </Card>

      <Card title="마음 날씨 기록" sql={DASHBOARD_SQL.moods}>
        <Bars
          rows={data.moods.map((m) => ({
            key: String(m.id),
            label: isMoodId(m.id) ? `${getMood(m.id).emoji} ${getMood(m.id).label}` : (m.id ?? '알 수 없음'),
            value: m.count,
          }))}
        />
      </Card>

      <Card title="노래 만들기 방법" sql={DASHBOARD_SQL.songKinds}>
        <Bars
          rows={data.songKinds.map((k) => ({
            key: String(k.id),
            label: SONG_KIND_LABEL[k.id ?? ''] ?? k.id ?? '알 수 없음',
            value: k.count,
          }))}
        />
      </Card>

      <Card title="많이 연 화면" sql={DASHBOARD_SQL.paths}>
        <Bars
          rows={data.paths.map((p) => ({
            key: p.path,
            label: p.path || '/',
            value: p.devices,
          }))}
        />
      </Card>
    </div>
  );
}

function percent(n: number, total: number) {
  return total ? `${Math.round((n / total) * 100)}%` : '0%';
}

/** 숫자 칸. sql을 주면 눌러서 그 숫자를 뽑는 SQL을 본다 */
export function Tile({ label, value, note, sql }: { label: string; value: number | string; note?: string; sql?: string }) {
  const [open, setOpen] = useState(false);
  const box = 'rounded-[20px] border border-cream-line bg-surface px-3.5 py-3';
  const body = (
    <>
      <span className="block text-xs text-taupe-500">{label}</span>
      <span className="mt-0.5 block text-2xl font-bold whitespace-nowrap text-cocoa-900">{value}</span>
      {note && <span className="block text-[11px] text-taupe-500">{note}</span>}
    </>
  );
  if (!sql) return <div className={box}>{body}</div>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(box, 'flex w-full flex-col text-left active:bg-cream')}>
        {body}
      </button>
      {open && <SqlSheet title={label} sql={sql} onClose={() => setOpen(false)} />}
    </>
  );
}

/** 카드. sql을 주면 카드 어디를 눌러도 그 숫자들을 뽑는 SQL을 본다 (키보드로는 제목 버튼) */
export function Card({ title, sql, children }: { title: string; sql?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section
      onClick={sql ? () => setOpen(true) : undefined}
      className={cn('rounded-[24px] border border-cream-line bg-surface p-4', sql && 'cursor-pointer active:bg-cream')}
    >
      <h2 className="mb-3 text-sm font-bold text-cocoa-900">{sql ? <button type="button" className="text-left">{title}</button> : title}</h2>
      {children}
      {open && sql && <SqlSheet title={title} sql={sql} onClose={() => setOpen(false)} />}
    </section>
  );
}

/** 숫자를 뽑는 SQL (Supabase SQL Editor에 그대로 붙여 돌릴 수 있다) */
function SqlSheet({ title, sql, onClose }: { title: string; sql: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // 시트는 body에 띄운다. 그래도 React 이벤트는 카드 쪽으로 올라가므로, 카드가 눌린 줄 알고 다시 열리지 않게 여기서 멈춘다
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${title} SQL`} className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-5" onClick={(e) => e.stopPropagation()}>
      <div aria-hidden onClick={onClose} className="absolute inset-0 touch-none bg-black/40" />
      <div className="relative max-h-[88dvh] w-full max-w-[480px] overflow-y-auto overscroll-contain rounded-t-[28px] bg-bg px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:rounded-[28px]">
        <div className="flex items-center justify-between gap-3 pl-1">
          <h2 className="text-lg font-bold text-cocoa-900">{title}</h2>
          <button type="button" aria-label="닫기" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-xl text-taupe-500 active:bg-black/5">
            <XIcon size={20} aria-hidden />
          </button>
        </div>
        <pre className="mt-2 overflow-x-auto rounded-2xl border border-cream-line bg-surface p-3 font-mono text-[11px] leading-relaxed text-cocoa-900">
          <code>{sql}</code>
        </pre>
      </div>
    </div>,
    document.body,
  );
}

/** 가로 막대 목록. total을 주면 값 옆에 비율도 쓴다 */
function Bars({ rows, max, total }: { rows: { key: string; label: string; value: number }[]; max?: number; total?: number }) {
  if (rows.length === 0) return <p className="text-xs text-taupe-500">아직 기록이 없어요.</p>;
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.key} className="text-xs">
          <p className="flex justify-between gap-2 text-cocoa-900">
            <span className="truncate">{r.label}</span>
            <span className="shrink-0 whitespace-nowrap">
              {r.value}
              {total !== undefined && <span className="text-taupe-500"> · {percent(r.value, total)}</span>}
            </span>
          </p>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-cream">
            <span className="block h-full rounded-full bg-leaf-600/70" style={{ width: `${(r.value / top) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
