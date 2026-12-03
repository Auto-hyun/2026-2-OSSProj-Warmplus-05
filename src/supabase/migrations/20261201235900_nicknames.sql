-- ─────────────────────────────────────────────────────────────
-- 닉네임 명단: 다른 사람과 같은 닉네임을 쓰지 못하게, 이름마다 주인을 적어 둔다.
--   - 주인: 카카오 회원은 계정(user_id), 게스트는 기기마다 만든 무작위 열쇠(device_key).
--     게스트가 맡은 이름은 그 기기에서 카카오 로그인하면 계정으로 넘어간다
--   - 이름을 바꿔도 전에 맡은 이름은 풀지 않는다: 이미 올린 글에 그 이름이 남아 있어서
--   - 대소문자와 앞뒤 공백만 다른 이름은 같은 이름이다
--   - 표는 직접 읽고 쓰지 못하고 아래 두 함수로만 다룬다 (누가 어떤 이름의 주인인지는 보이지 않는다)
-- ─────────────────────────────────────────────────────────────

create table public.nicknames (
  -- 비교용 이름: 앞뒤 공백을 지우고 소문자로
  name text primary key,
  user_id uuid references auth.users (id) on delete cascade,
  device_key uuid,
  created_at timestamptz not null default now(),
  check (user_id is not null or device_key is not null)
);

create index nicknames_user_id_idx on public.nicknames (user_id);

alter table public.nicknames enable row level security;
revoke all on public.nicknames from anon, authenticated;

-- 이 이름을 내 이름으로 맡는다. 아무도 안 쓰거나 이미 내 이름이면 true, 다른 사람의 이름이면 false
create function public.claim_nickname(p_name text, p_device_key uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := lower(btrim(p_name));
  v_uid uuid := auth.uid();
  -- 계정으로 맡는 건 카카오 회원만. 게스트는 글쓰기용 익명 계정이 있어도 기기 열쇠로 맡는다
  v_member uuid := case when coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then null else auth.uid() end;
begin
  if p_device_key is null or char_length(btrim(p_name)) not between 1 and 12 then
    raise exception 'nickname must be 1-12 characters with a device key' using errcode = '22023';
  end if;

  insert into public.nicknames (name, user_id, device_key)
  values (v_name, v_member, p_device_key)
  on conflict (name) do nothing;
  if found then
    return true;
  end if;

  -- 이미 있는 이름: 내 것(내 계정, 또는 이 기기의 게스트 이름)일 때만 주인을 지금의 나로 고쳐 둔다.
  -- 그래서 게스트 이름은 이 기기에서 로그인한 카카오 계정으로 넘어가고,
  -- 예전에 익명 계정으로 글을 올린 이름(아래에서 올려 둔 이름)은 그 익명 계정이 맡으면 이 기기의 게스트 이름이 된다
  update public.nicknames
     set user_id = v_member, device_key = p_device_key
   where name = v_name
     and (user_id = v_uid or (user_id is null and device_key = p_device_key));
  return found;
end;
$$;

-- 이 이름들 가운데 다른 사람이 맡은 이름을 받은 그대로 돌려준다 (추천 닉네임 고르기). 한 번에 20개까지
create function public.taken_nicknames(p_names text[], p_device_key uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(u.n order by u.i), '{}')
  from unnest(p_names[1:20]) with ordinality as u (n, i)
  where exists (
    select 1
    from public.nicknames t
    where t.name = lower(btrim(u.n))
      and not coalesce(t.user_id = auth.uid() or (t.user_id is null and t.device_key = p_device_key), false)
  );
$$;

revoke execute on function public.claim_nickname(text, uuid) from public;
revoke execute on function public.taken_nicknames(text[], uuid) from public;
grant execute on function public.claim_nickname(text, uuid) to anon, authenticated;
grant execute on function public.taken_nicknames(text[], uuid) to anon, authenticated;

-- 이미 쓰고 있는 이름을 명단에 올려 둔다: 카카오 회원의 닉네임, 이야기 광장·자유게시판 글의 이름.
-- 여러 사람이 같은 이름을 썼으면 먼저 쓴 사람의 이름으로 한다
insert into public.nicknames (name, user_id, created_at)
select distinct on (lower(btrim(nickname))) lower(btrim(nickname)), user_id, used_at
from (
  select nickname, user_id, updated_at as used_at from public.profiles where nickname is not null
  union all
  select nickname, user_id, created_at from public.posts
  union all
  select nickname, user_id, created_at from public.free_posts
) as used
where btrim(nickname) <> ''
order by lower(btrim(nickname)), used_at;
