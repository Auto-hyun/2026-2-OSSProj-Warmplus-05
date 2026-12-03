-- ─────────────────────────────────────────────────────────────
-- Music Top 10: 곡 풀 파일 대신 "누가 만든 어떤 노래"에 하트를 모은다
--   - shared_songs: 작곡가가 올린 노래. 계정마다 곡 풀 파일 하나에 한 줄이라, 같은 파일도 작곡가가 다르면 다른 노래다.
--     제목은 작곡할 때 붙은 이름(내 노래에서 이름을 바꿔도 그대로). 올리기는 share_song으로만 한다
--   - song_makers: 게스트(익명 계정)의 지금 닉네임. 회원은 계정 닉네임(profiles)이 먼저 보인다.
--     닉네임을 바꾸면 이름 한 줄만 고쳐서, 예전에 올린 노래에도 새 이름이 보인다
--   - shared_song_likes: 올린 노래의 좋아요. 순위(top_songs)에는 노래별 개수와 작곡가 이름만 나온다
--   예전 곡 파일 좋아요(song_likes, song_ranking)는 누구 노래에 누른 것인지 몰라 옮기지 않는다.
--   배포하는 동안 열려 있던 화면이 그대로 쓰도록 지우지 않고 두며, 새 코드는 쓰지 않는다
-- ─────────────────────────────────────────────────────────────

create table public.song_makers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 12),
  updated_at timestamptz not null default now()
);

alter table public.song_makers enable row level security;
revoke all on public.song_makers from anon, authenticated;

create table public.shared_songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  file text not null check (file ~ '^(sad|stress|happy|calm|unease)-[1-9][0-9]?$'),
  title text not null check (char_length(title) between 1 and 80),
  -- 게스트가 올린 노래: 그 기기의 열쇠(닉네임 명단과 같은 열쇠). 그 기기에서 카카오 로그인하면 회원 계정으로 옮긴다
  device_key uuid,
  created_at timestamptz not null default now(),
  unique (user_id, file)
);

create index shared_songs_device_key_idx on public.shared_songs (device_key) where device_key is not null;

alter table public.shared_songs enable row level security;

create policy "내가 올린 노래만 본다" on public.shared_songs
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.shared_songs from anon, authenticated;
grant select on public.shared_songs to authenticated;

create table public.shared_song_likes (
  song_id uuid not null references public.shared_songs (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (song_id, user_id)
);

create index shared_song_likes_user_id_idx on public.shared_song_likes (user_id);

alter table public.shared_song_likes enable row level security;

create policy "내 좋아요만 본다" on public.shared_song_likes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "내 계정으로만 누른다" on public.shared_song_likes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "내 좋아요만 취소한다" on public.shared_song_likes
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.shared_song_likes from anon, authenticated;
grant select, delete on public.shared_song_likes to authenticated;
grant insert (song_id) on public.shared_song_likes to authenticated;

-- 내 노래를 올린다 (이미 올린 곡 파일이면 그 노래의 제목만 맞춘다). 작곡가 이름도 지금 닉네임으로 맞추고, 올린 노래 id를 돌려준다
create function public.share_song(p_file text, p_title text, p_maker text, p_device_key uuid)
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

-- 닉네임을 바꾸면 내 작곡가 이름도 바꾼다 (올린 노래가 없으면 할 일이 없다)
create function public.rename_song_maker(p_name text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.song_makers
     set nickname = btrim(p_name), updated_at = now()
   where user_id = (select auth.uid());
$$;

-- 이 기기에서 게스트로 올린 노래를 지금 로그인한 회원 계정으로 옮기고, 옮긴 개수를 돌려준다.
-- 회원이 같은 곡 파일을 이미 올렸으면 그 노래는 게스트 계정에 두고 간다. 게스트 계정끼리 같은 곡이면 먼저 올린 것만 옮긴다
create function public.adopt_guest_songs(p_device_key uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_moved integer;
begin
  if v_uid is null or p_device_key is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    return 0;
  end if;

  -- 회원의 작곡가 이름이 아직 없으면 게스트 때 이름으로 둔다 (회원은 계정 닉네임이 먼저 보인다)
  insert into public.song_makers (user_id, nickname)
  select v_uid, m.nickname
  from public.shared_songs s
  join public.song_makers m on m.user_id = s.user_id
  where s.device_key = p_device_key
  order by s.created_at desc
  limit 1
  on conflict (user_id) do nothing;

  with movable as (
    select distinct on (s.file) s.id
    from public.shared_songs s
    join auth.users u on u.id = s.user_id and u.is_anonymous
    where s.device_key = p_device_key
      and not exists (select 1 from public.shared_songs t where t.user_id = v_uid and t.file = s.file)
    order by s.file, s.created_at
  )
  update public.shared_songs s
     set user_id = v_uid, device_key = null
    from movable
   where s.id = movable.id;
  get diagnostics v_moved = row_count;
  return v_moved;
end;
$$;

-- 하트를 받은 노래 전부, 많이 받은 노래부터 (같으면 최근에 받은 노래부터). mine: 지금 계정이 올린 노래인지
create function public.top_songs()
returns table (id uuid, file text, title text, maker text, likes integer, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.file, s.title, coalesce(p.nickname, m.nickname), count(*)::integer, coalesce(s.user_id = (select auth.uid()), false)
  from public.shared_song_likes l
  join public.shared_songs s on s.id = l.song_id
  left join public.profiles p on p.user_id = s.user_id
  left join public.song_makers m on m.user_id = s.user_id
  group by s.id, p.nickname, m.nickname
  order by count(*) desc, max(l.created_at) desc
  limit 1000;
$$;

revoke all on function public.share_song(text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.rename_song_maker(text) from public, anon, authenticated;
revoke all on function public.adopt_guest_songs(uuid) from public, anon, authenticated;
revoke all on function public.top_songs() from public, anon, authenticated;
grant execute on function public.share_song(text, text, text, uuid) to authenticated;
grant execute on function public.rename_song_maker(text) to authenticated;
grant execute on function public.adopt_guest_songs(uuid) to authenticated;
grant execute on function public.top_songs() to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 글·자유게시판 글·편지에 붙인 노래: 올린 노래 id (읽는 사람이 그 노래에 하트를 누른다)
-- ─────────────────────────────────────────────────────────────

alter table public.posts add column song_id uuid references public.shared_songs (id) on delete set null;
alter table public.free_posts add column song_id uuid references public.shared_songs (id) on delete set null;
alter table public.letters add column song_id uuid references public.shared_songs (id) on delete set null;

create index posts_song_id_idx on public.posts (song_id);
create index free_posts_song_id_idx on public.free_posts (song_id);
create index letters_song_id_idx on public.letters (song_id);

grant insert (song_id) on public.posts to authenticated;
grant insert (song_id) on public.free_posts to authenticated;
grant insert (song_id) on public.letters to authenticated;

-- 링크로 편지 하나 읽기: 같이 보낸 노래의 id를 더한다 (돌려주는 칸이 바뀌어 다시 만든다)
drop function public.read_letter(uuid);

create function public.read_letter(letter_id uuid)
returns table (id uuid, to_name text, from_name text, content text, song text, song_title text, song_id uuid, created_at timestamptz, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.to_name, l.from_name, l.content, l.song, l.song_title, l.song_id, l.created_at, coalesce(l.user_id = (select auth.uid()), false)
  from public.letters l
  where l.id = letter_id;
$$;

revoke all on function public.read_letter(uuid) from public, anon, authenticated;
grant execute on function public.read_letter(uuid) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 이미 올라온 글·편지의 노래: 글쓴이 계정이 올린 노래로 둔다.
-- 제목은 그 글에 붙은 노래 이름이고, 같은 사람의 같은 곡 파일이면 가장 먼저 붙인 이름으로 한다.
-- 작곡가 이름은 회원 닉네임, 없으면 가장 최근 글의 이름, 그것도 없으면 편지의 보내는 사람 이름
-- ─────────────────────────────────────────────────────────────

insert into public.shared_songs (user_id, file, title, created_at)
select distinct on (used.user_id, used.file) used.user_id, used.file, left(used.title, 80), used.created_at
from (
  select user_id, substring(bgm_url from '^/samples/((?:sad|stress|happy|calm|unease)-[1-9][0-9]?)\.mp3$') as file, btrim(bgm_title) as title, created_at
  from public.posts
  union all
  select user_id, substring(bgm_url from '^/samples/((?:sad|stress|happy|calm|unease)-[1-9][0-9]?)\.mp3$'), btrim(bgm_title), created_at
  from public.free_posts
  union all
  select user_id, song, btrim(song_title), created_at
  from public.letters
) as used
where used.file is not null and used.title <> ''
order by used.user_id, used.file, used.created_at;

update public.posts p
   set song_id = s.id
  from public.shared_songs s
 where s.user_id = p.user_id
   and s.file = substring(p.bgm_url from '^/samples/((?:sad|stress|happy|calm|unease)-[1-9][0-9]?)\.mp3$');

update public.free_posts p
   set song_id = s.id
  from public.shared_songs s
 where s.user_id = p.user_id
   and s.file = substring(p.bgm_url from '^/samples/((?:sad|stress|happy|calm|unease)-[1-9][0-9]?)\.mp3$');

update public.letters l
   set song_id = s.id
  from public.shared_songs s
 where s.user_id = l.user_id
   and s.file = l.song;

insert into public.song_makers (user_id, nickname, updated_at)
select distinct on (named.user_id) named.user_id, named.nickname, named.at
from (
  select user_id, btrim(nickname) as nickname, 0 as pick, updated_at as at from public.profiles where nickname is not null
  union all
  select user_id, btrim(nickname), 1, created_at from public.posts
  union all
  select user_id, btrim(nickname), 1, created_at from public.free_posts
  union all
  select user_id, btrim(from_name), 2, created_at from public.letters
) as named
where named.user_id in (select user_id from public.shared_songs)
  and char_length(named.nickname) between 1 and 12
order by named.user_id, named.pick, named.at desc;
