-- ─────────────────────────────────────────────────────────────
-- 이야기 광장 신고와 숨은 관리자 화면(/admin)
--   - reports: 글 신고 (오늘의 질문 posts / 자유게시판 free_posts). 한 사람이 한 글에 한 번만.
--     신고는 report_post로만 하고, 처리하지 않은 신고가 3건 모이면 그 글을 바로 가린다(hidden_at)
--   - 가린 글은 글쓴이에게만 보인다 (자기 글은 언제든 지울 수 있게)
--   - 관리자 화면은 비밀번호로 연다. 비밀번호는 팀이 SQL Editor에서 정하고(admin_set_password), 해시만 저장한다.
--     10분 안에 5번 틀리면 10분 동안 잠근다 (admin_set_password로 다시 정하면 바로 풀린다)
-- ─────────────────────────────────────────────────────────────

-- 1. 가린 글: 글쓴이 말고는 볼 수 없다
alter table public.posts add column hidden_at timestamptz;
alter table public.free_posts add column hidden_at timestamptz;

drop policy "글은 누구나 읽을 수 있다" on public.posts;
create policy "글은 누구나 읽고, 가린 글은 글쓴이만" on public.posts
  for select to anon, authenticated using (hidden_at is null or (select auth.uid()) = user_id);

drop policy "글은 누구나 읽을 수 있다" on public.free_posts;
create policy "글은 누구나 읽고, 가린 글은 글쓴이만" on public.free_posts
  for select to anon, authenticated using (hidden_at is null or (select auth.uid()) = user_id);

-- 2. 신고: 직접 읽고 쓰지 못하고 report_post로만 남긴다 (신고한 사람은 관리자 화면에도 나오지 않는다)
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  free_post_id uuid references public.free_posts (id) on delete cascade,
  -- 부적절한 닉네임 / 부적절한 글 / 광고·도배 / 개인정보 노출 / 기타 (src/lib/reports.ts와 같다)
  reason text not null check (reason in ('nickname', 'content', 'spam', 'privacy', 'etc')),
  memo text check (char_length(memo) <= 300),
  created_at timestamptz not null default now(),
  -- 관리자가 '문제없음'으로 처리한 시각. 처리한 신고는 다시 세지 않고, 같은 사람이 같은 글을 또 신고하지도 못한다
  resolved_at timestamptz,
  check (num_nonnulls(post_id, free_post_id) = 1),
  unique (reporter_id, post_id),
  unique (reporter_id, free_post_id)
);

create index reports_post_id_idx on public.reports (post_id) where post_id is not null;
create index reports_free_post_id_idx on public.reports (free_post_id) where free_post_id is not null;

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

-- 글을 신고한다: 'reported' 접수 / 'hidden' 접수했고 신고가 3건 모여 글을 가렸다 / 'already' 이미 신고함 / 'own' 내 글 / 'missing' 없는 글
create function public.report_post(p_board text, p_post_id uuid, p_reason text, p_memo text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_hidden timestamptz;
  v_open integer;
begin
  if v_uid is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;

  -- 같은 글에 신고가 동시에 들어와도 차례로 센다 (글 줄을 잠근다)
  if p_board = 'posts' then
    select user_id, hidden_at into v_owner, v_hidden from public.posts where id = p_post_id for update;
  elsif p_board = 'free_posts' then
    select user_id, hidden_at into v_owner, v_hidden from public.free_posts where id = p_post_id for update;
  else
    raise exception 'unknown board' using errcode = '22023';
  end if;

  if v_owner is null then
    return 'missing';
  end if;
  if v_owner = v_uid then
    return 'own';
  end if;

  insert into public.reports (reporter_id, post_id, free_post_id, reason, memo)
  values (
    v_uid,
    case when p_board = 'posts' then p_post_id end,
    case when p_board = 'free_posts' then p_post_id end,
    p_reason,
    nullif(btrim(left(p_memo, 300)), '')
  )
  on conflict do nothing;
  if not found then
    return 'already';
  end if;
  if v_hidden is not null then
    return 'reported';
  end if;

  select count(*) into v_open
    from public.reports
   where resolved_at is null and (post_id = p_post_id or free_post_id = p_post_id);
  if v_open < 3 then
    return 'reported';
  end if;

  if p_board = 'posts' then
    update public.posts set hidden_at = now() where id = p_post_id;
  else
    update public.free_posts set hidden_at = now() where id = p_post_id;
  end if;
  return 'hidden';
end;
$$;

revoke all on function public.report_post(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.report_post(text, uuid, text, text) to authenticated;

-- 3. 관리자 비밀번호: API로 열리지 않는 private 스키마에 해시와 틀린 기록만 둔다
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.admin_settings (
  id boolean primary key default true check (id),
  password_hash text not null,
  updated_at timestamptz not null default now()
);

create table private.admin_failures (
  at timestamptz not null default now()
);

-- 비밀번호 확인: 'ok' / 'wrong' / 'locked' (10분 안에 5번 틀림) / 'unset' (아직 안 정함).
-- 틀린 기록이 남아야 하므로 오류를 던지지 않고 상태를 돌려준다 (오류를 던지면 기록까지 되돌아간다)
create function private.admin_check(p_password text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_hash text;
begin
  select password_hash into v_hash from private.admin_settings;
  if v_hash is null then
    return 'unset';
  end if;

  delete from private.admin_failures where at < now() - interval '1 day';
  if (select count(*) from private.admin_failures where at > now() - interval '10 minutes') >= 5 then
    return 'locked';
  end if;

  if extensions.crypt(coalesce(p_password, ''), v_hash) = v_hash then
    return 'ok';
  end if;
  insert into private.admin_failures default values;
  return 'wrong';
end;
$$;

revoke all on function private.admin_check(text) from public;

-- 팀이 SQL Editor에서 비밀번호를 정한다: select admin_set_password('비밀번호');  다시 부르면 바뀌고, 잠김도 풀린다
create function public.admin_set_password(p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if char_length(coalesce(p_password, '')) < 4 then
    raise exception 'password must be at least 4 characters' using errcode = '22023';
  end if;
  insert into private.admin_settings (id, password_hash)
  values (true, extensions.crypt(p_password, extensions.gen_salt('bf')))
  on conflict (id) do update set password_hash = excluded.password_hash, updated_at = now();
  -- API로 부를 때는 WHERE 없는 DELETE가 막혀 있다 (Supabase safeupdate)
  delete from private.admin_failures where true;
end;
$$;

revoke all on function public.admin_set_password(text) from public, anon, authenticated;
grant execute on function public.admin_set_password(text) to service_role;

-- 관리자 화면 목록: 처리하지 않은 신고가 있는 글. 가린 글이 먼저, 그다음 최근에 신고된 순
create function public.admin_report_queue(p_password text)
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

  return jsonb_build_object('status', 'ok', 'items', (
    with open_reports as (
      select coalesce(r.post_id, r.free_post_id) as id,
             jsonb_agg(jsonb_build_object('reason', r.reason, 'memo', r.memo, 'createdAt', r.created_at) order by r.created_at) as reports,
             max(r.created_at) as last_at
        from public.reports r
       where r.resolved_at is null
       group by 1
    ), items as (
      select 'posts' as board, p.id, p.nickname, null::text as title, p.topic, p.content, p.created_at, p.hidden_at, o.reports, o.last_at
        from open_reports o
        join public.posts p on p.id = o.id
      union all
      select 'free_posts', f.id, f.nickname, f.title, null, f.content, f.created_at, f.hidden_at, o.reports, o.last_at
        from open_reports o
        join public.free_posts f on f.id = o.id
    )
    select coalesce(
             jsonb_agg(
               jsonb_build_object(
                 'board', i.board, 'id', i.id, 'nickname', i.nickname, 'title', i.title, 'topic', i.topic,
                 'content', i.content, 'createdAt', i.created_at, 'hiddenAt', i.hidden_at, 'reports', i.reports
               )
               order by i.hidden_at is null, i.last_at desc
             ),
             '[]'::jsonb
           )
      from items i
  ));
end;
$$;

revoke all on function public.admin_report_queue(text) from public, anon, authenticated;
grant execute on function public.admin_report_queue(text) to anon, authenticated;

-- 신고 처리: 'keep' 문제없음 (신고를 처리한 것으로 두고, 가렸던 글이면 다시 보인다) / 'delete' 글을 지운다 (신고도 같이 지워진다)
create function public.admin_resolve_report(p_password text, p_board text, p_post_id uuid, p_action text)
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
  if coalesce(p_board, '') not in ('posts', 'free_posts') or coalesce(p_action, '') not in ('keep', 'delete') then
    raise exception 'bad request' using errcode = '22023';
  end if;

  if p_action = 'keep' then
    update public.reports
       set resolved_at = now()
     where resolved_at is null and (post_id = p_post_id or free_post_id = p_post_id);
    if p_board = 'posts' then
      update public.posts set hidden_at = null where id = p_post_id;
    else
      update public.free_posts set hidden_at = null where id = p_post_id;
    end if;
  elsif p_board = 'posts' then
    delete from public.posts where id = p_post_id;
  else
    delete from public.free_posts where id = p_post_id;
  end if;

  return jsonb_build_object('status', 'ok');
end;
$$;

revoke all on function public.admin_resolve_report(text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_resolve_report(text, text, uuid, text) to anon, authenticated;
