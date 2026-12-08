import type { AdminDashboard } from '@/lib/admin';
import { getTest } from '@/data/tests';
import { isMoodId, getMood } from '@/data/moods';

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

/** 관리자 화면의 대시보드 탭: 맨 위 회원가입한 사용자 수(카카오 회원 + 게스트, 팀원 계정 포함)와 팀 기기를 뺀 이용 숫자 */
export function AdminDashboardView({ data }: { data: AdminDashboard }) {
  const { totals } = data;
  const maxDaily = Math.max(1, ...data.daily.map((d) => d.devices));
  const funnelTop = Math.max(1, ...data.funnel.map((f) => f.devices));

  return (
    <div className="space-y-4 pt-2">
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <Tile label="회원가입한 사용자" value={data.members} note={`카카오 ${data.kakaoMembers} · 게스트 ${data.guestMembers} · 오늘 가입 ${data.membersToday}`} />
        </div>
        <Tile label="전체 기기" value={totals.devices} />
        <Tile label="오늘 온 기기" value={totals.today} />
        <Tile label="둘러본 기기" value={totals.engaged} note={`첫 화면만 보고 나감 ${totals.devices - totals.engaged}`} />
        <Tile label="다른 날 또 온 기기" value={totals.returning} note={percent(totals.returning, totals.devices)} />
      </div>

      <Card title="최근 14일 방문">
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

      <Card title="단계별">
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

      <Card title="심리테스트 완료">
        <Bars
          rows={data.tests.map((t) => ({
            key: String(t.id),
            label: (t.id && getTest(t.id)?.title) || t.id || '알 수 없음',
            value: t.count,
          }))}
        />
      </Card>

      <Card title="마음 날씨 기록">
        <Bars
          rows={data.moods.map((m) => ({
            key: String(m.id),
            label: isMoodId(m.id) ? `${getMood(m.id).emoji} ${getMood(m.id).label}` : (m.id ?? '알 수 없음'),
            value: m.count,
          }))}
        />
      </Card>

      <Card title="노래 만들기 방법">
        <Bars
          rows={data.songKinds.map((k) => ({
            key: String(k.id),
            label: SONG_KIND_LABEL[k.id ?? ''] ?? k.id ?? '알 수 없음',
            value: k.count,
          }))}
        />
      </Card>

      <Card title="많이 연 화면">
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

export function Tile({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="rounded-[20px] border border-cream-line bg-surface px-3.5 py-3">
      <p className="text-xs text-taupe-500">{label}</p>
      <p className="mt-0.5 text-2xl font-bold whitespace-nowrap text-cocoa-900">{value}</p>
      {note && <p className="text-[11px] text-taupe-500">{note}</p>}
    </div>
  );
}

export function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[24px] border border-cream-line bg-surface p-4">
      <h2 className="mb-3 text-sm font-bold text-cocoa-900">{title}</h2>
      {children}
    </section>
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
