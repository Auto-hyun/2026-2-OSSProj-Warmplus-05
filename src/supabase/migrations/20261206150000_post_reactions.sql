-- ─────────────────────────────────────────────────────────────
-- 이야기 광장 글의 좋아요와 댓글 (오늘의 질문 posts / 자유게시판 free_posts)
--   - post_likes: 한 사람이 한 글에 한 번. 누가 눌렀는지는 본인만 보고, 글마다 개수만 post_reactions로 온다
--   - post_comments: 누구나 읽고, 내 계정으로만 쓴다. 내 댓글과 내 글에 달린 댓글은 지운다. 글을 지우면 같이 지워진다
-- ─────────────────────────────────────────────────────────────

create table public.post_likes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  free_post_id uuid references public.free_posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, free_post_id) = 1),
  unique (user_id, post_id),
  unique (user_id, free_post_id)
);

create index post_likes_post_id_idx on public.post_likes (post_id) where post_id is not null;
create index post_likes_free_post_id_idx on public.post_likes (free_post_id) where free_post_id is not null;

alter table public.post_likes enable row level security;

create policy "내 좋아요만 본다" on public.post_likes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "내 계정으로만 누른다" on public.post_likes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "내 좋아요만 취소한다" on public.post_likes
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.post_likes from anon, authenticated;
grant select, delete on public.post_likes to authenticated;
grant insert (post_id, free_post_id) on public.post_likes to authenticated;

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  free_post_id uuid references public.free_posts (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 12),
  content text not null check (char_length(content) between 1 and 300),
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, free_post_id) = 1)
);

create index post_comments_post_id_idx on public.post_comments (post_id, created_at) where post_id is not null;
create index post_comments_free_post_id_idx on public.post_comments (free_post_id, created_at) where free_post_id is not null;
create index post_comments_user_id_idx on public.post_comments (user_id);

alter table public.post_comments enable row level security;

create policy "댓글은 누구나 읽는다" on public.post_comments
  for select to anon, authenticated using (true);
create policy "내 계정으로만 댓글을 쓴다" on public.post_comments
  for insert to authenticated with check ((select auth.uid()) = user_id);
-- 글쓴이는 내 글에 달린 댓글도 지운다 (불편한 댓글을 신고 없이 바로 치울 수 있게)
create policy "내 댓글과 내 글에 달린 댓글을 지운다" on public.post_comments
  for delete to authenticated using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid()))
    or exists (select 1 from public.free_posts f where f.id = free_post_id and f.user_id = (select auth.uid()))
  );

-- 쓴 사람·시각은 서버가 정한다. 고치기는 막는다
revoke all on public.post_comments from anon, authenticated;
grant select on public.post_comments to anon, authenticated;
grant insert (post_id, free_post_id, nickname, content) on public.post_comments to authenticated;
grant delete on public.post_comments to authenticated;

-- 글마다 좋아요·댓글 개수와 지금 계정이 눌렀는지. p_board: 'posts' / 'free_posts'
create function public.post_reactions(p_board text, p_ids uuid[])
returns table (id uuid, likes integer, comments integer, liked boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id,
         (select count(*)::integer from public.post_likes l
           where (case when p_board = 'posts' then l.post_id else l.free_post_id end) = i.id),
         (select count(*)::integer from public.post_comments c
           where (case when p_board = 'posts' then c.post_id else c.free_post_id end) = i.id),
         exists (select 1 from public.post_likes l
                  where l.user_id = auth.uid()
                    and (case when p_board = 'posts' then l.post_id else l.free_post_id end) = i.id)
    from unnest(p_ids[1:100]) as i(id)
   where p_board in ('posts', 'free_posts');
$$;

revoke all on function public.post_reactions(text, uuid[]) from public, anon, authenticated;
grant execute on function public.post_reactions(text, uuid[]) to anon, authenticated;
