-- ─────────────────────────────────────────────────────────────
-- 댓글 신고와 댓글 좋아요
--   - 댓글도 글처럼 신고한다 (report_post의 게시판 'comments'). 처리하지 않은 신고가 3건 모이면 가리고,
--     가린 댓글은 쓴 사람에게만 보인다. 관리자 화면에도 댓글이 올라온다
--   - post_comment_likes: 한 사람이 한 댓글에 한 번. 누가 눌렀는지는 본인만 본다
--   - 댓글 목록은 post_comment_list로 읽는다 (좋아요 수, 내가 눌렀는지, 내 댓글인지, 글쓴이 댓글인지)
--   - post_reactions가 카드에 돌아가며 보여 줄 댓글(좋아요 많은 순서로 5개, 앞부분 80자)도 같이 준다
-- ─────────────────────────────────────────────────────────────

-- 1. 가린 댓글: 쓴 사람 말고는 볼 수 없다
alter table public.post_comments add column hidden_at timestamptz;

drop policy "댓글은 누구나 읽는다" on public.post_comments;
create policy "댓글은 누구나 읽고, 가린 댓글은 쓴 사람만" on public.post_comments
  for select to anon, authenticated using (hidden_at is null or (select auth.uid()) = user_id);

-- 2. 댓글 신고: reports에 댓글 칸을 더한다 (한 사람이 한 댓글에 한 번)
alter table public.reports add column comment_id uuid references public.post_comments (id) on delete cascade;
alter table public.reports drop constraint reports_check;
alter table public.reports add constraint reports_target_check check (num_nonnulls(post_id, free_post_id, comment_id) = 1);
alter table public.reports add constraint reports_reporter_id_comment_id_key unique (reporter_id, comment_id);
create index reports_comment_id_idx on public.reports (comment_id) where comment_id is not null;

-- 글·댓글을 신고한다. p_board: 'posts' / 'free_posts' / 'comments' (p_post_id는 그 글 또는 댓글 id)
-- 'reported' 접수 / 'hidden' 접수했고 신고가 3건 모여 가렸다 / 'already' 이미 신고함 / 'own' 내 것 / 'missing' 없는 글·댓글
create or replace function public.report_post(p_board text, p_post_id uuid, p_reason text, p_memo text default null)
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
  elsif p_board = 'comments' then
    select user_id, hidden_at into v_owner, v_hidden from public.post_comments where id = p_post_id for update;
  else
    raise exception 'unknown board' using errcode = '22023';
  end if;

  if v_owner is null then
    return 'missing';
  end if;
  if v_owner = v_uid then
    return 'own';
  end if;

  insert into public.reports (reporter_id, post_id, free_post_id, comment_id, reason, memo)
  values (
    v_uid,
    case when p_board = 'posts' then p_post_id end,
    case when p_board = 'free_posts' then p_post_id end,
    case when p_board = 'comments' then p_post_id end,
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
   where resolved_at is null and (post_id = p_post_id or free_post_id = p_post_id or comment_id = p_post_id);
  if v_open < 3 then
    return 'reported';
  end if;

  if p_board = 'posts' then
    update public.posts set hidden_at = now() where id = p_post_id;
  elsif p_board = 'free_posts' then
    update public.free_posts set hidden_at = now() where id = p_post_id;
  else
    update public.post_comments set hidden_at = now() where id = p_post_id;
  end if;
  return 'hidden';
end;
$$;

revoke all on function public.report_post(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.report_post(text, uuid, text, text) to authenticated;

-- 관리자 화면 목록: 처리하지 않은 신고가 있는 글과 댓글. 가린 것이 먼저, 그다음 최근에 신고된 순.
-- 댓글은 어느 글에 달렸는지(parent: 자유게시판 글 제목 또는 오늘의 질문 글 앞부분)도 준다
create or replace function public.admin_report_queue(p_password text)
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
      select coalesce(r.post_id, r.free_post_id, r.comment_id) as id,
             jsonb_agg(jsonb_build_object('reason', r.reason, 'memo', r.memo, 'createdAt', r.created_at) order by r.created_at) as reports,
             max(r.created_at) as last_at
        from public.reports r
       where r.resolved_at is null
       group by 1
    ), items as (
      select 'posts' as board, p.id, p.nickname, null::text as title, p.topic, null::text as parent, p.content, p.created_at, p.hidden_at, o.reports, o.last_at
        from open_reports o
        join public.posts p on p.id = o.id
      union all
      select 'free_posts', f.id, f.nickname, f.title, null, null, f.content, f.created_at, f.hidden_at, o.reports, o.last_at
        from open_reports o
        join public.free_posts f on f.id = o.id
      union all
      select 'comments', c.id, c.nickname, null, null, coalesce(cf.title, left(cp.content, 60)), c.content, c.created_at, c.hidden_at, o.reports, o.last_at
        from open_reports o
        join public.post_comments c on c.id = o.id
        left join public.posts cp on cp.id = c.post_id
        left join public.free_posts cf on cf.id = c.free_post_id
    )
    select coalesce(
             jsonb_agg(
               jsonb_build_object(
                 'board', i.board, 'id', i.id, 'nickname', i.nickname, 'title', i.title, 'topic', i.topic, 'parent', i.parent,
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

-- 신고 처리: 'keep' 문제없음 (신고를 처리한 것으로 두고, 가렸던 것이면 다시 보인다) / 'delete' 지운다 (신고도 같이 지워진다)
create or replace function public.admin_resolve_report(p_password text, p_board text, p_post_id uuid, p_action text)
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
  if coalesce(p_board, '') not in ('posts', 'free_posts', 'comments') or coalesce(p_action, '') not in ('keep', 'delete') then
    raise exception 'bad request' using errcode = '22023';
  end if;

  if p_action = 'keep' then
    update public.reports
       set resolved_at = now()
     where resolved_at is null and (post_id = p_post_id or free_post_id = p_post_id or comment_id = p_post_id);
    if p_board = 'posts' then
      update public.posts set hidden_at = null where id = p_post_id;
    elsif p_board = 'free_posts' then
      update public.free_posts set hidden_at = null where id = p_post_id;
    else
      update public.post_comments set hidden_at = null where id = p_post_id;
    end if;
  elsif p_board = 'posts' then
    delete from public.posts where id = p_post_id;
  elsif p_board = 'free_posts' then
    delete from public.free_posts where id = p_post_id;
  else
    delete from public.post_comments where id = p_post_id;
  end if;

  return jsonb_build_object('status', 'ok');
end;
$$;

revoke all on function public.admin_resolve_report(text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_resolve_report(text, text, uuid, text) to anon, authenticated;

-- 3. 댓글 좋아요
create table public.post_comment_likes (
  comment_id uuid not null references public.post_comments (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create index post_comment_likes_user_id_idx on public.post_comment_likes (user_id);

alter table public.post_comment_likes enable row level security;

create policy "내 좋아요만 본다" on public.post_comment_likes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "내 계정으로만 누른다" on public.post_comment_likes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "내 좋아요만 취소한다" on public.post_comment_likes
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.post_comment_likes from anon, authenticated;
grant select, delete on public.post_comment_likes to authenticated;
grant insert (comment_id) on public.post_comment_likes to authenticated;

-- 4. 글의 댓글 목록, 오래된 것부터 200개. 가린 댓글은 쓴 사람에게만, 가린 글의 댓글은 글쓴이에게만.
-- 누가 썼는지는 계정 번호 대신 내 댓글인지(mine)와 글쓴이 댓글인지(by_author)만 준다
create function public.post_comment_list(p_board text, p_post_id uuid)
returns table (id uuid, nickname text, content text, created_at timestamptz, likes integer, liked boolean, mine boolean, by_author boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with post as (
    select p.user_id, p.hidden_at from public.posts p where p_board = 'posts' and p.id = p_post_id
    union all
    select f.user_id, f.hidden_at from public.free_posts f where p_board = 'free_posts' and f.id = p_post_id
  )
  select c.id, c.nickname, c.content, c.created_at,
         (select count(*)::integer from public.post_comment_likes l where l.comment_id = c.id),
         exists (select 1 from public.post_comment_likes l where l.comment_id = c.id and l.user_id = auth.uid()),
         coalesce(c.user_id = auth.uid(), false),
         c.user_id = post.user_id
    from public.post_comments c, post
   where (case when p_board = 'posts' then c.post_id else c.free_post_id end) = p_post_id
     and (c.hidden_at is null or c.user_id = auth.uid())
     and (post.hidden_at is null or post.user_id = auth.uid())
   order by c.created_at
   limit 200;
$$;

revoke all on function public.post_comment_list(text, uuid) from public, anon, authenticated;
grant execute on function public.post_comment_list(text, uuid) to anon, authenticated;

-- 5. 글마다 좋아요·댓글 수, 지금 계정이 좋아요했는지, 카드에 돌아가며 보여 줄 댓글(좋아요 많은 순서로 5개).
-- 가린 댓글은 세지도 보여 주지도 않는다. 돌려주는 칸이 늘어서 지우고 다시 만든다
drop function public.post_reactions(text, uuid[]);
create function public.post_reactions(p_board text, p_ids uuid[])
returns table (id uuid, likes integer, comments integer, liked boolean, previews jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id,
         (select count(*)::integer from public.post_likes l
           where (case when p_board = 'posts' then l.post_id else l.free_post_id end) = i.id),
         (select count(*)::integer from public.post_comments c
           where (case when p_board = 'posts' then c.post_id else c.free_post_id end) = i.id
             and c.hidden_at is null),
         exists (select 1 from public.post_likes l
                  where l.user_id = auth.uid()
                    and (case when p_board = 'posts' then l.post_id else l.free_post_id end) = i.id),
         coalesce((
           select jsonb_agg(jsonb_build_object('id', t.id, 'nickname', t.nickname, 'content', t.content) order by t.likes desc, t.created_at)
             from (
               select c.id, c.nickname, left(c.content, 80) as content, c.created_at,
                      (select count(*) from public.post_comment_likes cl where cl.comment_id = c.id) as likes
                 from public.post_comments c
                where (case when p_board = 'posts' then c.post_id else c.free_post_id end) = i.id
                  and c.hidden_at is null
                order by likes desc, c.created_at
                limit 5
             ) t
         ), '[]'::jsonb)
    from unnest(p_ids[1:100]) as i(id)
   where p_board in ('posts', 'free_posts');
$$;

revoke all on function public.post_reactions(text, uuid[]) from public, anon, authenticated;
grant execute on function public.post_reactions(text, uuid[]) to anon, authenticated;
