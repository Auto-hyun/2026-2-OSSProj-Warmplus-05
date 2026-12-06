-- 실시간 작곡 (Suno로 그 자리에서 만드는 노래)
--   1. 작곡 기록(song_tasks)과 관리자 화면(/admin)의 작곡 탭: 성공·실패 수와 실패한 까닭을 본다
--   2. 실시간으로 만든 곡도 곡 풀 노래처럼 올리고(좋아요·순위), 글과 편지에 붙일 수 있게 한다
-- 실시간 곡의 이름은 live-{감정}-{Suno 곡 id}이고, 서버가 저장소(songs 버킷)에 {이름}.mp3로 옮겨 둔 곡이다 (lib/music/live.ts)

-- ─────────────────────────────────────────────────────────────
-- 1. 작곡 기록
--    작곡 API(app/api/songs)가 비밀 키로 남긴다. 누가 만들었는지는 남기지 않는다 (계정·기기·IP 없음).
--    실패한 작곡은 곡 풀 노래로 대신 줬다는 뜻이다
-- ─────────────────────────────────────────────────────────────

create table public.song_tasks (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Suno 작업 번호. Suno에 맡기지도 못한 것은 null
  task_id text unique,
  -- 무엇으로 만들었는지: 감정 단어 / 심리테스트 유형
  kind text not null check (kind in ('words', 'test')),
  mood text not null check (mood in ('joy', 'flutter', 'calm', 'tired', 'sad', 'anxious', 'angry')),
  -- 고른 스타일 카드·변주와 Suno에 보낸 스타일 문장 (data/styles.ts). 심리테스트 노래는 카드가 없다
  card text,
  variation text,
  style text,
  status text not null check (status in ('composing', 'done', 'failed')),
  -- 실패한 까닭과 Suno·저장소가 알려 준 내용
  reason text,
  detail text
);

create index song_tasks_created_at_idx on public.song_tasks (created_at desc);

-- 정책을 두지 않는다: 서버(비밀 키)만 쓰고, 관리자 화면은 admin_song_tasks()로 읽는다
alter table public.song_tasks enable row level security;
revoke all on public.song_tasks from anon, authenticated;
grant select, insert, update on public.song_tasks to service_role;

-- 관리자 화면의 작곡 탭. 비밀번호 확인은 신고 처리와 같은 private.admin_check (20261203120000_reports.sql).
-- 날짜는 한국 시간으로 자른다. left: 맡긴 지 10분이 넘도록 만드는 중인 작업 (화면을 닫아 끝을 확인하지 못했다)
create function public.admin_song_tasks(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text := private.admin_check(p_password);
begin
  if v_status <> 'ok' then
    return jsonb_build_object('status', v_status);
  end if;

  return (
    with t as (
      select s.id, s.created_at, s.kind, s.mood, s.card, s.variation, s.reason, s.detail,
             (s.created_at at time zone 'Asia/Seoul')::date as day,
             case when s.status = 'composing' and s.created_at < now() - interval '10 minutes' then 'left' else s.status end as state,
             round(extract(epoch from s.finished_at - s.created_at))::integer as seconds
        from public.song_tasks s
    ), today as (
      select (now() at time zone 'Asia/Seoul')::date as d
    ), spans as (
      select 'today' as span, d as since from today
      union all
      select 'week', d - 6 from today
    ), counts as (
      select spans.span,
             jsonb_build_object(
               'total', count(t.id),
               'done', count(t.id) filter (where t.state = 'done'),
               'failed', count(t.id) filter (where t.state = 'failed'),
               'composing', count(t.id) filter (where t.state = 'composing'),
               'left', count(t.id) filter (where t.state = 'left')
             ) as n
        from spans left join t on t.day >= spans.since
       group by spans.span
    )
    select jsonb_build_object(
      'status', 'ok',
      'today', (select n from counts where span = 'today'),
      'week', (select n from counts where span = 'week'),
      'seconds', (select round(avg(t.seconds))::integer from t, today where t.state = 'done' and t.day >= today.d - 6),
      'failures', (
        select coalesce(jsonb_agg(jsonb_build_object('at', f.created_at, 'kind', f.kind, 'mood', f.mood, 'card', f.card, 'reason', f.reason, 'detail', f.detail) order by f.created_at desc, f.id desc), '[]')
          from (select * from t where t.state = 'failed' order by t.created_at desc, t.id desc limit 30) f
      ),
      'recent', (
        select coalesce(jsonb_agg(jsonb_build_object('at', r.created_at, 'kind', r.kind, 'mood', r.mood, 'card', r.card, 'variation', r.variation, 'state', r.state, 'seconds', r.seconds) order by r.created_at desc, r.id desc), '[]')
          from (select * from t order by t.created_at desc, t.id desc limit 20) r
      )
    )
  );
end;
$$;

revoke all on function public.admin_song_tasks(text) from public, anon, authenticated;
grant execute on function public.admin_song_tasks(text) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. 실시간으로 만든 곡을 올리고(좋아요·순위), 글과 편지에 붙인다
--    곡 파일 이름 자리에 곡 풀 이름(sad-3)과 함께 실시간 곡 이름(live-sad-{곡 id})도 받는다
-- ─────────────────────────────────────────────────────────────

alter table public.shared_songs drop constraint shared_songs_file_check;
alter table public.shared_songs add constraint shared_songs_file_check
  check (file ~ '^((sad|stress|happy|calm|unease)-[1-9][0-9]?|live-(joy|flutter|calm|tired|sad|anxious|angry)-[A-Za-z0-9-]{1,64})$');

alter table public.letters drop constraint letters_song_check;
alter table public.letters add constraint letters_song_check
  check (song ~ '^((sad|stress|happy|calm|unease)-[1-9][0-9]?|live-(joy|flutter|calm|tired|sad|anxious|angry)-[A-Za-z0-9-]{1,64})$');

-- 내 노래를 올린다 (20261203100000_top10_makers.sql과 같고, 실시간 곡 확인만 더했다).
-- 실시간 곡은 서버가 저장소에 옮겨 둔 곡만 받는다: 없는 곡 이름으로 순위에 올릴 수 없게
create or replace function public.share_song(p_file text, p_title text, p_maker text, p_device_key uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_guest boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if p_file like 'live-%' and not exists (
    select 1 from storage.objects o where o.bucket_id = 'songs' and o.name = p_file || '.mp3'
  ) then
    raise exception 'unknown song' using errcode = '22023';
  end if;

  insert into public.song_makers (user_id, nickname)
  values (v_uid, btrim(p_maker))
  on conflict (user_id) do update set nickname = excluded.nickname, updated_at = now();

  insert into public.shared_songs (user_id, file, title, device_key)
  values (v_uid, p_file, btrim(p_title), case when v_guest then p_device_key end)
  on conflict (user_id, file) do update
    set title = excluded.title,
        device_key = coalesce(excluded.device_key, public.shared_songs.device_key)
  returning id into v_id;
  return v_id;
end;
$$;

-- 글·편지를 쓸 때 붙인 노래 id 확인 (20261203130000_top10_makers_fix.sql과 같고, 실시간 곡 주소를 더 읽는다)
create or replace function public.check_song_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(new);
  -- 편지는 song 칸, 글은 배경음악 주소에서 곡 파일 이름을 읽는다 (곡 풀 주소 또는 저장소의 실시간 곡 주소)
  v_file text := coalesce(
    v_row ->> 'song',
    substring(v_row ->> 'bgm_url' from '^/samples/((?:sad|stress|happy|calm|unease)-[1-9][0-9]?)\.mp3$'),
    substring(v_row ->> 'bgm_url' from '/storage/v1/object/public/songs/(live-(?:joy|flutter|calm|tired|sad|anxious|angry)-[A-Za-z0-9-]{1,64})\.mp3$')
  );
begin
  if new.song_id is not null and not exists (
    select 1 from public.shared_songs s where s.id = new.song_id and s.user_id = new.user_id and s.file = v_file
  ) then
    new.song_id := null;
  end if;
  return new;
end;
$$;
