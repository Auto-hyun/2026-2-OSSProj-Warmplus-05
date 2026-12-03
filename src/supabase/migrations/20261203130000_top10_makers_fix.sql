-- ─────────────────────────────────────────────────────────────
-- Music Top 10 고침 (20261203100000_top10_makers 뒤에 리뷰에서 나온 것)
--   1. 편지에서 옮긴 노래: 편지는 보낸 사람과 링크를 받은 사람만 보는데, 옮길 때 가져온 노래 이름(보낸 사람이 붙인 이름)과
--      보내는 사람 이름이 하트 하나로 순위에 공개될 수 있었다. 글에도 붙인 노래는 글의 노래 이름으로 바꾸고, 편지에만 붙인 노래는 지운다
--   2. 글·편지의 song_id는 글쓴이가 올린, 그 글의 곡 파일 노래일 때만 남긴다 (다른 노래로 하트를 돌리지 못하게). 맞지 않으면 비운다
--   3. 게스트 노래를 회원 계정으로 옮길 때 게스트가 그 노래에 누른 하트도 옮긴다 (같은 사람의 하트가 두 번 세지지 않게)
-- ─────────────────────────────────────────────────────────────

-- 1. 편지에서 옮긴 노래는 게스트 열쇠가 없고, 만든 시각이 그 편지의 시각과 같다 (20261203100000의 옮기기)
update public.shared_songs s
   set title = left(p.title, 80)
  from (
    select distinct on (used.user_id, used.file) used.user_id, used.file, btrim(used.bgm_title) as title
    from (
      select user_id, substring(bgm_url from '^/samples/((?:sad|stress|happy|calm|unease)-[1-9][0-9]?)\.mp3$') as file, bgm_title, created_at
      from public.posts
      union all
      select user_id, substring(bgm_url from '^/samples/((?:sad|stress|happy|calm|unease)-[1-9][0-9]?)\.mp3$'), bgm_title, created_at
      from public.free_posts
    ) as used
    where used.file is not null and btrim(used.bgm_title) <> ''
    order by used.user_id, used.file, used.created_at
  ) as p
 where p.user_id = s.user_id
   and p.file = s.file
   and s.device_key is null
   and exists (select 1 from public.letters l where l.user_id = s.user_id and l.song = s.file and l.created_at = s.created_at);

delete from public.shared_songs s
 where s.device_key is null
   and exists (select 1 from public.letters l where l.user_id = s.user_id and l.song = s.file and l.created_at = s.created_at)
   and not exists (select 1 from public.posts p where p.song_id = s.id)
   and not exists (select 1 from public.free_posts p where p.song_id = s.id);

-- 노래가 남지 않은 작곡가 이름(편지의 보내는 사람 이름으로 정한 것 포함)은 지운다. 노래를 다시 올리면 지금 닉네임으로 생긴다
delete from public.song_makers m
 where not exists (select 1 from public.shared_songs s where s.user_id = m.user_id);

-- 2. 글·편지를 쓸 때 붙인 노래 id 확인
create function public.check_song_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(new);
  -- 편지는 song 칸, 글은 배경음악 주소에서 곡 파일 이름을 읽는다
  v_file text := coalesce(v_row ->> 'song', substring(v_row ->> 'bgm_url' from '^/samples/((?:sad|stress|happy|calm|unease)-[1-9][0-9]?)\.mp3$'));
begin
  if new.song_id is not null and not exists (
    select 1 from public.shared_songs s where s.id = new.song_id and s.user_id = new.user_id and s.file = v_file
  ) then
    new.song_id := null;
  end if;
  return new;
end;
$$;

revoke all on function public.check_song_id() from public, anon, authenticated;

create trigger check_song_id before insert on public.posts
  for each row execute function public.check_song_id();
create trigger check_song_id before insert on public.free_posts
  for each row execute function public.check_song_id();
create trigger check_song_id before insert on public.letters
  for each row execute function public.check_song_id();

-- 3. 옮기기: 노래와 함께 게스트가 그 노래에 누른 하트도 회원의 하트로 (회원이 이미 눌렀으면 그대로)
create or replace function public.adopt_guest_songs(p_device_key uuid)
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
    select distinct on (s.file) s.id, s.user_id as guest
    from public.shared_songs s
    join auth.users u on u.id = s.user_id and u.is_anonymous
    where s.device_key = p_device_key
      and not exists (select 1 from public.shared_songs t where t.user_id = v_uid and t.file = s.file)
    order by s.file, s.created_at
  ),
  moved as (
    update public.shared_songs s
       set user_id = v_uid, device_key = null
      from movable
     where s.id = movable.id
    returning s.id, movable.guest
  ),
  hearts as (
    update public.shared_song_likes k
       set user_id = v_uid
      from moved
     where k.song_id = moved.id
       and k.user_id = moved.guest
       and not exists (select 1 from public.shared_song_likes t where t.song_id = moved.id and t.user_id = v_uid)
    returning k.song_id
  )
  select count(*) into v_moved from moved;
  return v_moved;
end;
$$;
