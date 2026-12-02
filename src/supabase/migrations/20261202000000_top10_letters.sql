-- ─────────────────────────────────────────────────────────────
-- 1. Music Top 10: 곡 풀 노래의 좋아요
--    곡은 public/samples의 파일 이름(예: sad-3)으로 구분하고, 한 계정이 한 곡에 한 번만 누른다.
--    누가 눌렀는지는 본인만 보고, 순위(song_ranking)에는 곡별 개수만 나온다.
-- ─────────────────────────────────────────────────────────────

create table public.song_likes (
  song text not null check (song ~ '^(sad|stress|happy|calm|unease)-[1-9][0-9]?$'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (song, user_id)
);

create index song_likes_user_id_idx on public.song_likes (user_id);

alter table public.song_likes enable row level security;

create policy "내 좋아요만 본다" on public.song_likes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "내 계정으로만 누른다" on public.song_likes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "내 좋아요만 취소한다" on public.song_likes
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.song_likes from anon, authenticated;
grant select, delete on public.song_likes to authenticated;
grant insert (song) on public.song_likes to authenticated;

-- 좋아요가 많은 곡부터 (같으면 최근에 좋아요를 받은 곡부터)
create function public.song_ranking(max_count integer default 10)
returns table (song text, likes integer)
language sql
stable
security definer
set search_path = ''
as $$
  select l.song, count(*)::integer
  from public.song_likes l
  group by l.song
  order by count(*) desc, max(l.created_at) desc
  limit least(greatest(max_count, 1), 50);
$$;

revoke all on function public.song_ranking(integer) from public, anon, authenticated;
grant execute on function public.song_ranking(integer) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. 온기 우체국: 노래를 담은 편지
--    익명 계정으로도 보낸다. 받는 사람은 링크(편지 id)로 그 편지 하나만 읽고(read_letter),
--    편지 목록은 보낸 사람만 본다.
-- ─────────────────────────────────────────────────────────────

create table public.letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  to_name text not null check (char_length(to_name) between 1 and 12),
  from_name text not null check (char_length(from_name) between 1 and 12),
  content text not null check (char_length(content) between 1 and 1000),
  -- 같이 보내는 노래: 곡 풀 파일 이름과 보낸 사람이 붙인 노래 이름
  song text check (song ~ '^(sad|stress|happy|calm|unease)-[1-9][0-9]?$'),
  song_title text check (char_length(song_title) between 1 and 30),
  created_at timestamptz not null default now(),
  check ((song is null) = (song_title is null))
);

create index letters_user_id_created_at_idx on public.letters (user_id, created_at desc);

alter table public.letters enable row level security;

create policy "내가 보낸 편지만 본다" on public.letters
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "내 계정으로만 보낸다" on public.letters
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "내 편지만 지운다" on public.letters
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.letters from anon, authenticated;
grant select, delete on public.letters to authenticated;
grant insert (to_name, from_name, content, song, song_title) on public.letters to authenticated;

-- 링크로 편지 하나 읽기. mine: 지금 계정이 보낸 편지인지
create function public.read_letter(letter_id uuid)
returns table (id uuid, to_name text, from_name text, content text, song text, song_title text, created_at timestamptz, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.to_name, l.from_name, l.content, l.song, l.song_title, l.created_at, coalesce(l.user_id = (select auth.uid()), false)
  from public.letters l
  where l.id = letter_id;
$$;

revoke all on function public.read_letter(uuid) from public, anon, authenticated;
grant execute on function public.read_letter(uuid) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 3. 이용 기록 이름 추가: 좋아요(song_like), 편지 보내기(letter_send)
-- ─────────────────────────────────────────────────────────────

alter table public.events drop constraint events_name_check;
alter table public.events add constraint events_name_check check (
  name in ('page_view', 'test_complete', 'mood_record', 'song_create', 'song_save', 'post_create', 'chat_send', 'login', 'song_like', 'letter_send')
);
